
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import (
    Case,
    DecimalField,
    F,
    Prefetch,
    Q,
    Sum,
    Value,
    When,
)
from django.db.models.functions import Coalesce
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ...audit_helpers import log_audit
from ...idempotency import idempotent_action
from ...models import (
    AuditLog,
    Inventaire,
    LigneInventaire,
    Produit,
    StockLot,
)
from ...pagination import StandardResultsSetPagination
from ...search_mixins import MultiTermSearchMixin
from ...serializers import (
    InventaireSerializer,
    LigneInventaireSerializer,
    LigneInventaireUpdateSerializer,
)
from ...serializers_optimized import InventaireListSerializer
from ...utils.validation import parse_id
from .inventaire import (
    audit_discrepancies,
    bulk_delete_lignes_inventaire,
    bulk_lignes_inventaire,
    generate_ecarts_pdf,
    generate_etat_pdf,
    generate_listing_excel,
    get_inventaire_stats,
    get_print_data,
    import_csv_inventaire,
    lock_inventaire_for_write,
    merge_duplicate_lines,
    merge_inventaires,
    validate_inventaire,
)


class InventaireViewSet(MultiTermSearchMixin, viewsets.ModelViewSet):
    queryset = Inventaire.objects.all().order_by('-date')
    serializer_class = InventaireSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]

    filterset_fields = {
        'status': ['exact', 'in'],
        'created_by': ['exact'],
        'date': ['exact', 'gte', 'lte'],
    }
    search_fields = ['description', 'status']
    ordering_fields = ['date', 'status', 'total_ecart_valeur', 'total_ecart_quantite']

    def get_serializer_class(self):
        if self.action == 'list':
            return InventaireListSerializer
        return InventaireSerializer

    def get_queryset(self):
        queryset = super().get_queryset().filter(is_active=True)
        if self.request.query_params.get('inventory_client') not in ('pda-v1', 'web-v1'):
            queryset = queryset.filter(blind_counting=False)

        if self.action in ['retrieve', 'update', 'partial_update']:
            # InventaireSerializer itère obj.lignes + ligne.produit/stock_lot
            # (nested LigneInventaireSerializer et get_total_*) — sans prefetch
            # c'est un N+1 par ligne d'inventaire.
            queryset = queryset.prefetch_related(
                Prefetch(
                    'lignes',
                    queryset=LigneInventaire.objects.select_related(
                        'produit', 'produit__rayon', 'produit__forme', 'stock_lot'
                    ),
                )
            )

        if self.action == 'list':
            from django.db.models import OuterRef, Subquery
            
            # Price expression: use product's current PMP, fallback to cost_price
            line_price_expr = Case(
                When(produit__pmp__gt=0, then=F('produit__pmp')),
                default=F('produit__cost_price'),
                output_field=DecimalField()
            )
            
            # Sous-requête de base optimisée (utilise inventaire_id=OuterRef('pk'))
            base_subquery = LigneInventaire.objects.filter(
                inventaire_id=OuterRef('pk')
            )
            
            # Utilisation de Subquery pour la stabilité des calculs complexes
            queryset = queryset.annotate(
                total_valeur_theorique=Coalesce(
                    Subquery(
                        base_subquery.annotate(
                            val=F('stock_theorique') * line_price_expr
                        ).values('inventaire_id').annotate(
                            total=Sum('val')
                        ).values('total')[:1],
                        output_field=DecimalField()
                    ),
                    Value(0, output_field=DecimalField())
                ),
                total_valeur_physique=Coalesce(
                    Subquery(
                        base_subquery.annotate(
                            val=F('quantite_physique') * line_price_expr
                        ).values('inventaire_id').annotate(
                            total=Sum('val')
                        ).values('total')[:1],
                        output_field=DecimalField()
                    ),
                    Value(0, output_field=DecimalField())
                ),
                total_ecart_valeur=Coalesce(
                    Subquery(
                        base_subquery.annotate(
                            val=F('ecart') * line_price_expr
                        ).values('inventaire_id').annotate(
                            total=Sum('val')
                        ).values('total')[:1],
                        output_field=DecimalField()
                    ),
                    Value(0, output_field=DecimalField())
                ),
                total_ecart_quantite=Coalesce(
                    Subquery(
                        base_subquery.values('inventaire_id').annotate(
                            total=Sum('ecart')
                        ).values('total')[:1],
                        output_field=DecimalField()
                    ),
                    Value(0, output_field=DecimalField())
                ),
            ).select_related('created_by')
            
        return queryset



    def perform_create(self, serializer):
        inventaire = serializer.save(created_by=self.request.user)
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.INVENTORY_CREATE,
            model_name='Inventaire',
            object_id=inventaire.id,
            description=f"Création de l'inventaire #{inventaire.id} — {inventaire.description or inventaire.inventory_type}",
            details={
                'description': inventaire.description,
                'inventory_type': inventaire.inventory_type,
            },
            request=self.request,
        )

    def perform_destroy(self, instance):
        from django.utils import timezone
        # Tracé avant le soft-delete (un inventaire supprimé emporte ses lignes)
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.DELETE,
            model_name='Inventaire',
            object_id=instance.id,
            description=f"Suppression de l'inventaire #{instance.id} — {instance.description or ''}",
            details={
                'status': instance.status,
                'nb_lignes': instance.lignes.count(),
            },
            request=self.request,
        )
        instance.is_active = False
        instance.deleted_by = self.request.user
        instance.deleted_at = timezone.now()
        instance.save(update_fields=['is_active', 'deleted_by', 'deleted_at'])

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def pre_populate(self, request, pk=None):
        """
        Pré-remplit l'inventaire avec les produits d'une catégorie (rayon, groupe, forme).
        """
        inventaire = self.get_object()
        inventaire, reject = lock_inventaire_for_write(inventaire.pk)
        if reject:
            return reject

        rayon_id = request.data.get('rayon_id')
        groupe_id = request.data.get('groupe_id')
        forme_id = request.data.get('forme_id')
        
        # Filtrer les produits (les services n'ont pas de stock à inventorier)
        filters = Q(is_active=True, type_produit='PRODUIT')
        if rayon_id:
            filters &= Q(rayon_id=rayon_id)
        if groupe_id:
            filters &= Q(groupe_id=groupe_id)
        if forme_id:
            filters &= Q(forme_id=forme_id)
            
        # Prefetch filtré : un `produit.stock_lots.filter(...)` dans la boucle
        # ignorerait le cache du prefetch et refaireait une requête par produit (N+1).
        products = Produit.objects.filter(filters).prefetch_related(
            Prefetch(
                'stock_lots',
                queryset=StockLot.objects.filter(
                    Q(quantity_remaining__gt=0) | Q(quantity_reserved__gt=0)
                ),
            )
        )

        lignes_a_creer = []
        for produit in products:
            if produit.use_lot_management:
                lots = produit.stock_lots.all()
                for lot in lots:
                    # Déterminer le stock théorique selon le type d'inventaire
                    stock_th = lot.quantity_remaining
                    if inventaire.inventory_type == Inventaire.TypeStock.RESERVE:
                        stock_th = lot.quantity_reserved
                    elif inventaire.inventory_type == Inventaire.TypeStock.GLOBAL:
                        stock_th = lot.quantity_remaining + lot.quantity_reserved
                        
                    lignes_a_creer.append(LigneInventaire(
                        inventaire=inventaire,
                        produit=produit,
                        stock_lot=lot,
                        stock_theorique=stock_th,
                        quantite_physique=stock_th, # Par défaut, on suppose que le stock est correct
                        ecart=0,
                        pmp_snapshot=produit.pmp or produit.cost_price or 0
                    ))
            else:
                stock_th = produit.stock
                if inventaire.inventory_type == Inventaire.TypeStock.RESERVE:
                    stock_th = produit.stock_reserve
                elif inventaire.inventory_type == Inventaire.TypeStock.GLOBAL:
                    stock_th = produit.total_stock
                    
                lignes_a_creer.append(LigneInventaire(
                    inventaire=inventaire,
                    produit=produit,
                    stock_theorique=stock_th,
                    quantite_physique=stock_th,
                    ecart=0,
                    pmp_snapshot=produit.pmp or produit.cost_price or 0
                ))
        
        lignes_filtered = []
        if lignes_a_creer:
            # On évite les doublons si déjà cliqué
            existing_prod_ids = set(inventaire.lignes.values_list('produit_id', flat=True))
            lignes_filtered = [l for l in lignes_a_creer if l.produit_id not in existing_prod_ids]
            LigneInventaire.objects.bulk_create(lignes_filtered)

        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='Inventaire',
            object_id=inventaire.id,
            description=f"Pré-remplissage de l'inventaire #{inventaire.id} — {len(lignes_filtered)} lignes créées",
            details={
                'lignes_creees': len(lignes_filtered),
                'rayon_id': rayon_id,
                'groupe_id': groupe_id,
                'forme_id': forme_id,
            },
            request=request,
        )

        return Response({'status': 'Pre-population terminee', 'count': len(lignes_a_creer)})

    @action(detail=True, methods=['post'])
    @transaction.atomic
    @idempotent_action
    def validate(self, request, pk=None):
        """
        Validation de l'inventaire avec support des lots.
        Support du mode SUDO (validated_by_id).
        """
        inventaire = self.get_object()
        return validate_inventaire(inventaire, request)


    @action(detail=True, methods=['get', 'post'], url_path='lignes')
    @transaction.atomic
    def lignes(self, request, pk=None):
        """
        GET: Liste les lignes d'un inventaire.
        POST: Ajoute une nouvelle ligne à l'inventaire.
        URL: /api/inventaires/{id}/lignes/
        """
        inventaire = self.get_object()
        
        if request.method == 'GET':
            lignes_objs = inventaire.lignes.select_related('produit__rayon', 'produit__forme', 'stock_lot').all()
            # AUTO-REPAIR: Fix potentially missing ecarts or pmp_snapshots (refactoring casualty)
            # bulk_update pour éviter le N+1 (un save() par ligne)
            needs_repair = []
            for l in lignes_objs:
                expected_ecart = l.quantite_physique - l.stock_theorique
                needs_save = False
                if l.ecart != expected_ecart:
                    l.ecart = expected_ecart
                    needs_save = True
                if (not l.pmp_snapshot or l.pmp_snapshot == 0) and l.produit:
                    l.pmp_snapshot = l.produit.pmp or l.produit.cost_price or 0
                    needs_save = True
                if needs_save:
                    needs_repair.append(l)
            if needs_repair:
                LigneInventaire.objects.bulk_update(needs_repair, ['ecart', 'pmp_snapshot'])
            
            serializer = LigneInventaireSerializer(lignes_objs, many=True)
            return Response(serializer.data)
        
        elif request.method == 'POST':
            inventaire, reject = lock_inventaire_for_write(inventaire.pk)
            if reject:
                return reject
            try:
                data = request.data.copy()
                data['inventaire'] = inventaire.id
                # Traçage : l'ajout de ligne peut créer un StockLot « à la volée »
                nouveau_lot_id = None

                # Garde-fou : 'produit' est requis dans tous les modes
                # (sinon KeyError plus bas → 500 au lieu de 400).
                if not data.get('produit'):
                    return Response(
                        {'error': 'Le champ produit est requis.'},
                        status=status.HTTP_400_BAD_REQUEST
                    )

                if data.get('stock_lot'):
                    lot = StockLot.objects.get(id=data['stock_lot'])
                    data['stock_theorique'] = lot.quantity_remaining
                    if 'quantite_physique' not in data:
                        data['quantite_physique'] = lot.quantity_remaining
                
                elif data.get('lot_numero'):
                    # Mode NOUVEAU LOT ou LOT PAR NUMERO
                    lot_num = data.get('lot_numero')
                    lot_exp = data.get('lot_expiration') # Optional
                    produit_id = data.get('produit')
                    
                    produit = Produit.objects.get(id=produit_id)
                    # Chercher si le lot existe déjà pour ce produit
                    existing_lot = StockLot.objects.filter(produit=produit, lot=lot_num).first()
                    
                    if existing_lot:
                        # Utiliser le lot existant
                        data['stock_lot'] = existing_lot.id
                        data['stock_theorique'] = existing_lot.quantity_remaining
                    else:
                        # Créer un nouveau lot (vide par défaut)
                        new_lot = StockLot.objects.create(
                            produit=produit,
                            lot=lot_num,
                            date_expiration=lot_exp if lot_exp else None,
                            quantity_remaining=0, # Stock théorique 0 car nouveau
                            quantity_initial=0,
                            price_cost=produit.cost_price,
                            selling_price=produit.selling_price,
                            date_reception=timezone.now()
                        )
                        data['stock_lot'] = new_lot.id
                        data['stock_theorique'] = 0
                        nouveau_lot_id = new_lot.id
                    
                    if 'quantite_physique' not in data:
                        data['quantite_physique'] = data.get('quantite_comptee', 0)

                else:
                    # Mode PRODUIT GLOBAL: Utiliser le stock total
                    produit = Produit.objects.get(id=data['produit'])
                    if 'stock_theorique' not in data:
                        data['stock_theorique'] = produit.stock
                    if 'quantite_physique' not in data:
                        data['quantite_physique'] = data.get('quantite_comptee', produit.stock)
                
                # --- UPSERT / MERGE LOGIC ---
                # Vérifier si le produit gère par lot
                produit_obj = Produit.objects.get(id=data['produit'])
                stock_lot_id = data.get('stock_lot')

                # Si le produit gère par lot, un lot doit obligatoirement être spécifié
                # Sinon on risque de fusionner des lignes qui représentent des lots différents
                if produit_obj.use_lot_management and not stock_lot_id:
                    return Response(
                        {'error': 'Ce produit gère par lot — veuillez spécifier un lot avant de l\'ajouter à l\'inventaire.'},
                        status=status.HTTP_400_BAD_REQUEST
                    )

                # Chercher si une ligne existe déjà pour cet inventaire, produit et lot
                existing_ligne = LigneInventaire.objects.filter(
                    inventaire=inventaire,
                    produit_id=data.get('produit'),
                    stock_lot_id=stock_lot_id
                ).first()

                if existing_ligne:
                    # Fusionner : on ajoute la quantité physique
                    # On recalcule l'écart par rapport au théorique initial
                    new_qte = data.get('quantite_physique', data.get('quantite_comptee', 0))
                    try:
                        if isinstance(new_qte, bool) or (isinstance(new_qte, float) and not new_qte.is_integer()):
                            raise ValueError
                        new_qte = int(new_qte)
                    except (TypeError, ValueError, OverflowError):
                        return Response(
                            {'error': 'La quantité physique doit être un nombre entier.'},
                            status=status.HTTP_400_BAD_REQUEST
                        )
                    if new_qte < 0:
                        return Response(
                            {'error': 'La quantité physique ne peut pas être négative.'},
                            status=status.HTTP_400_BAD_REQUEST
                        )
                    existing_ligne.quantite_physique += new_qte
                    existing_ligne.is_counted = True
                    existing_ligne.save() # Le ecart est calculé dans save() du modèle

                    log_audit(
                        user=request.user,
                        action=AuditLog.Action.UPDATE,
                        model_name='LigneInventaire',
                        object_id=existing_ligne.id,
                        description=f"Fusion ligne inventaire #{existing_ligne.id} — +{new_qte} unité(s) comptée(s) (inventaire #{inventaire.id})",
                        details={
                            'inventaire_id': inventaire.id,
                            'produit_id': existing_ligne.produit_id,
                            'quantite_ajoutee': new_qte,
                        },
                        request=request,
                    )
                    serializer = LigneInventaireSerializer(existing_ligne)
                    return Response(serializer.data, status=status.HTTP_200_OK)

                # Sinon, création normale
                serializer = LigneInventaireSerializer(data=data)
                if serializer.is_valid():
                    ligne = serializer.save(is_counted=True)
                    log_audit(
                        user=request.user,
                        action=AuditLog.Action.CREATE,
                        model_name='LigneInventaire',
                        object_id=ligne.id,
                        description=f"Ajout ligne inventaire #{ligne.id} (inventaire #{inventaire.id})",
                        details={
                            'inventaire_id': inventaire.id,
                            'produit_id': ligne.produit_id,
                            'stock_lot_id': ligne.stock_lot_id,
                            'nouveau_lot_id': nouveau_lot_id,
                        },
                        request=request,
                    )
                    return Response(serializer.data, status=status.HTTP_201_CREATED)
                return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
                
            except (StockLot.DoesNotExist, Produit.DoesNotExist) as e:
                transaction.set_rollback(True)
                return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)
            except (ValueError, TypeError) as e:
                # ex: id produit/lot non numérique ('abc') → 400 au lieu de 500
                transaction.set_rollback(True)
                return Response({'error': f'Valeur invalide: {e!s}'}, status=status.HTTP_400_BAD_REQUEST)
            except ValidationError as e:
                transaction.set_rollback(True)
                return Response({'error': f"Erreur de validation: {e!s}"}, status=status.HTTP_400_BAD_REQUEST)
            except IntegrityError as e:
                transaction.set_rollback(True)
                return Response({'error': f"Erreur d'intégrité (doublon probable): {e!s}"}, status=status.HTTP_409_CONFLICT)
            except Exception as e:
                transaction.set_rollback(True)
                return Response({'error': f'Erreur interne: {e!s}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=['post'], url_path='lignes/bulk-delete')
    @transaction.atomic
    def bulk_delete_lignes(self, request, pk=None):
        """
        Suppression groupée de lignes d'inventaire.
        """
        inventaire = self.get_object()
        inventaire, reject = lock_inventaire_for_write(inventaire.pk)
        if reject:
            return reject
        ids = request.data.get('ids', [])
        return bulk_delete_lignes_inventaire(inventaire, ids, request.user, request)

    @action(detail=True, methods=['post'], url_path='lignes/bulk')
    @transaction.atomic
    @idempotent_action
    def bulk_lignes(self, request, pk=None):
        """
        Import en masse de lignes d'inventaire optimisé (Réduction N+1).
        Idempotent via header Idempotency-Key : un retry réseau (coupure
        après traitement mais avant réponse) rejoue la réponse cachée
        au lieu de doubler les quantités.
        """
        inventaire = self.get_object()
        inventaire, reject = lock_inventaire_for_write(inventaire.pk)
        if reject:
            return reject
        lignes_data = request.data.get('lignes', [])
        response = bulk_lignes_inventaire(inventaire, lignes_data)
        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='Inventaire',
            object_id=inventaire.id,
            description=f"Import groupé de {len(lignes_data)} lignes dans l'inventaire #{inventaire.id}",
            details={'nb_lignes': len(lignes_data)},
            request=request,
        )
        return response

    @action(detail=True, methods=['post'], url_path='import-csv')
    @transaction.atomic
    def import_csv(self, request, pk=None):
        """
        Importe des lignes d'inventaire depuis un fichier CSV.
        Format attendu: cip;quantite (cip obligatoire, quantite obligatoire)
        """
        inventaire = self.get_object()
        inventaire, reject = lock_inventaire_for_write(inventaire.pk)
        if reject:
            return reject

        if 'file' not in request.FILES:
            return Response({'error': 'Aucun fichier fourni.'}, status=status.HTTP_400_BAD_REQUEST)

        response = import_csv_inventaire(inventaire, request.FILES['file'])
        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='Inventaire',
            object_id=inventaire.id,
            description=f"Import CSV de lignes dans l'inventaire #{inventaire.id} — {request.FILES['file'].name}",
            details={'filename': request.FILES['file'].name},
            request=request,
        )
        return response

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def merge(self, request, pk=None):
        """
        Fusionne un autre inventaire (source) dans l'inventaire actuel (cible).
        L'inventaire source est ensuite supprimé.
        """
        target_inventaire = self.get_object()
        source_id = request.data.get('source_inventaire_id')
        return merge_inventaires(target_inventaire, source_id, request.user, request)

    @action(detail=True, methods=['post'], url_path='merge-duplicates')
    @transaction.atomic
    def merge_duplicates(self, request, pk=None):
        """
        Fusionne les lignes en doublon au sein du même inventaire.
        Doublon défini par : même produit et même lot (ou pas de lot).
        """
        inventaire = self.get_object()
        inventaire, reject = lock_inventaire_for_write(inventaire.pk)
        if reject:
            return reject
        response = merge_duplicate_lines(inventaire)
        log_audit(
            user=request.user,
            action=AuditLog.Action.OTHER,
            model_name='Inventaire',
            object_id=inventaire.id,
            description=f"Fusion des lignes en doublon de l'inventaire #{inventaire.id}",
            request=request,
        )
        return response

    @action(detail=True, methods=['post'])
    def lock(self, request, pk=None):
        """
        Acquiert le verrou pessimiste sur cet inventaire.
        Retourne 200 si acquis, 423 si déjà verrouillé.
        """
        if not str(pk).isdigit() or int(pk) <= 0:
            return Response({'detail': 'PK invalide.'}, status=status.HTTP_404_NOT_FOUND)
        lock_key = f"doc_lock:inventaire:{pk}"
        username = request.user.username
        acquired = cache.add(lock_key, username, timeout=30)
        if acquired:
            return Response({'locked': True, 'holder': username})
        holder = cache.get(lock_key)
        if holder == username:
            cache.set(lock_key, username, timeout=30)
            return Response({'locked': True, 'holder': username})
        return Response(
            {'locked': False, 'holder': holder, 'detail': f'Inventaire verrouillé par {holder}.'},
            status=status.HTTP_423_LOCKED
        )

    @action(detail=True, methods=['post'])
    def unlock(self, request, pk=None):
        """
        Libère le verrou si l'utilisateur courant en est le détenteur.
        """
        if not str(pk).isdigit() or int(pk) <= 0:
            return Response({'detail': 'PK invalide.'}, status=status.HTTP_404_NOT_FOUND)
        lock_key = f"doc_lock:inventaire:{pk}"
        username = request.user.username
        holder = cache.get(lock_key)
        if holder == username:
            cache.delete(lock_key)
            return Response({'released': True})
        if holder is None:
            return Response({'released': True})
        return Response(
            {'released': False, 'detail': f'Vous ne détenez pas le verrou (détenteur: {holder}).'},
            status=status.HTTP_403_FORBIDDEN
        )

    @action(detail=True, methods=['get'])
    def check_lock(self, request, pk=None):
        """
        Vérifie l'état du verrou sur cet inventaire.
        """
        if not str(pk).isdigit() or int(pk) <= 0:
            return Response({'detail': 'PK invalide.'}, status=status.HTTP_404_NOT_FOUND)
        lock_key = f"doc_lock:inventaire:{pk}"
        holder = cache.get(lock_key)
        return Response({
            'locked': holder is not None,
            'holder': holder,
            'is_mine': holder == request.user.username,
        })

    @action(detail=True, methods=['get'])
    def stats(self, request, pk=None):
        """
        Retourne les statistiques de l'inventaire pour l'onglet Analyse.
        """
        inventaire = self.get_object()
        return get_inventaire_stats(inventaire)

    @action(detail=False, methods=['get'])
    def audit_discrepancies(self, request):
        """
        Audit global des écarts sur tous les inventaires validés.
        """
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')
        return audit_discrepancies(start_date, end_date)

    @action(detail=True, methods=['get'])
    def imprimer_ecarts(self, request, pk=None):
        """
        Génère un PDF listant uniquement les écarts.
        """
        inventaire = self.get_object()
        log_audit(
            user=request.user,
            action=AuditLog.Action.EXPORT,
            model_name='Inventaire',
            object_id=inventaire.id,
            description=f"Export PDF écarts de l'inventaire #{inventaire.id}",
            request=request,
        )
        return generate_ecarts_pdf(inventaire)

    @action(detail=True, methods=['get'])
    def print_data(self, request, pk=None):
        """
        Retourne les données structurées pour l'impression frontend (React).
        Supporte les feuilles de saisie et les rapports d'écarts.
        """
        inventaire = self.get_object()
        group_by = request.query_params.get('group_by', 'rayon')
        is_report = (
            request.query_params.get('report', '0') == '1'
            or inventaire.status == Inventaire.Status.VALIDEE
        )
        data = get_print_data(inventaire, group_by=group_by, is_report=is_report)
        return Response(data)

    @action(detail=True, methods=['get'])
    def imprimer_etat(self, request, pk=None):
        """
        Génère un PDF de l'état d'inventaire groupé par rayon.
        """
        inventaire = self.get_object()
        log_audit(
            user=request.user,
            action=AuditLog.Action.EXPORT,
            model_name='Inventaire',
            object_id=inventaire.id,
            description=f"Export PDF état de l'inventaire #{inventaire.id}",
            request=request,
        )
        return generate_etat_pdf(inventaire)

    @action(detail=False, methods=['get'], url_path='listing-json')
    def listing_json(self, request):
        """
        Retourne les données du listing de stock en JSON plat (pour export côté client).
        Paramètres identiques à listing-excel.
        """
        from .inventaire.listing_excel import (
            _get_rows_from_inventaire,
            _get_rows_from_stock,
        )

        group_by = request.query_params.get('group_by', 'rayon')
        stock_filter = request.query_params.get('stock_filter', 'tous')
        filter_id_str = request.query_params.get('filter_id')
        inventaire_id_str = request.query_params.get('inventaire_id')

        # IDs invalides → 400 (un filtre silencieusement supprimé = résultats trompeurs)
        filter_id = parse_id(filter_id_str, field='filter_id', required=False)
        inventaire_id = parse_id(inventaire_id_str, field='inventaire_id', required=False)

        if inventaire_id:
            grouped = _get_rows_from_inventaire(inventaire_id, group_by, stock_filter, filter_id)
        else:
            grouped = _get_rows_from_stock(group_by, stock_filter, filter_id)

        rows = []
        for group_name, group_rows in grouped.items():
            for r in group_rows:
                rows.append({**r, 'groupe': group_name})

        return Response(rows)

    @action(detail=False, methods=['get'], url_path='listing-excel')
    def listing_excel(self, request):
        """
        Génère un fichier Excel configurable du listing de stock.
        Paramètres :
          - group_by       : rayon | forme | groupe | fournisseur
          - stock_filter   : tous | zero | non_zero | negatif
          - filter_id      : id de l'entité de regroupement (optionnel)
          - inventaire_id  : id d'un inventaire précis (optionnel)
          - blind          : true pour un listing à l'aveugle (sans stock théorique)
          - stock_location : tous | rayon | reserve (filtre par emplacement de stock)
        """
        group_by = request.query_params.get('group_by', 'rayon')
        stock_filter = request.query_params.get('stock_filter', 'tous')
        filter_id_str = request.query_params.get('filter_id')
        inventaire_id_str = request.query_params.get('inventaire_id')
        blind = request.query_params.get('blind', 'false').lower() in ('true', '1', 'yes')
        stock_location = request.query_params.get('stock_location', 'tous')

        # IDs invalides → 400 (un filtre silencieusement supprimé = résultats trompeurs)
        filter_id = parse_id(filter_id_str, field='filter_id', required=False)
        inventaire_id = parse_id(inventaire_id_str, field='inventaire_id', required=False)

        log_audit(
            user=request.user,
            action=AuditLog.Action.EXPORT,
            model_name='Inventaire',
            object_id=inventaire_id or 0,
            description="Export Excel listing de stock",
            details={
                'group_by': group_by,
                'stock_filter': stock_filter,
                'filter_id': filter_id,
                'inventaire_id': inventaire_id,
                'blind': blind,
                'stock_location': stock_location,
            },
            request=request,
        )

        return generate_listing_excel(
            group_by=group_by,
            stock_filter=stock_filter,
            filter_id=filter_id,
            inventaire_id=inventaire_id,
            blind=blind,
            stock_location=stock_location,
        )


class LigneInventaireViewSet(viewsets.ModelViewSet):
    # produit/produit__rayon/stock_lot : lus par LigneInventaireSerializer
    # (produit_nom, produit_cip, produit_rayon, lot_*) — N+1 sans select_related.
    queryset = LigneInventaire.objects.select_related(
        'produit', 'produit__rayon', 'produit__forme', 'stock_lot'
    ).order_by('id')
    serializer_class = LigneInventaireSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination
    filter_backends = (DjangoFilterBackend,)
    filterset_fields = ['inventaire']

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.request.query_params.get('inventory_client') not in ('pda-v1', 'web-v1'):
            queryset = queryset.filter(inventaire__blind_counting=False)
        return queryset

    def get_serializer_class(self):
        # En mise à jour, seule la quantité physique comptée est modifiable
        if self.action in ('update', 'partial_update'):
            return LigneInventaireUpdateSerializer
        return super().get_serializer_class()

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        """
        Gestion de la création de ligne d'inventaire.
        Si stock_lot est fourni, utilise la quantité du lot comme stock_theorique.
        Sinon, utilise le stock global du produit (backward compatibility).
        """
        data = request.data.copy()

        # Verrou + garde VALIDEE sur l'inventaire parent : une ligne ne doit
        # jamais être écrite pendant/après la validation.
        try:
            parent_id = int(data.get('inventaire'))
        except (TypeError, ValueError):
            parent_id = None
        if parent_id is not None:
            try:
                _parent, reject = lock_inventaire_for_write(parent_id)
                if _parent and _parent.blind_counting and request.query_params.get('inventory_client') not in ('pda-v1', 'web-v1'):
                    return Response(
                        {'detail': "Mettez à jour l'application pour cet inventaire à l'aveugle."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
            except Inventaire.DoesNotExist:
                reject = None  # le serializer produira l'erreur FK appropriée
            if reject:
                return reject

        # Traçage : la création de ligne peut créer un StockLot « à la volée »
        nouveau_lot_id = None
        
        if data.get('stock_lot'):
            # Mode LOT EXISTANT: Utiliser l'ID du lot fourni
            try:
                lot = StockLot.objects.select_related('produit').get(id=data['stock_lot'])
                if lot.produit and lot.produit.is_service:
                    return Response(
                        {'error': f"« {lot.produit.name} » est un service : non concerné par l'inventaire physique."},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                data['stock_theorique'] = lot.quantity_remaining
                if 'quantite_physique' not in data:
                    data['quantite_physique'] = lot.quantity_remaining
            except StockLot.DoesNotExist:
                return Response({'error': 'Lot non trouvé'}, status=status.HTTP_400_BAD_REQUEST)
        
        elif data.get('lot_numero'):
            # Mode NOUVEAU LOT ou LOT PAR NUMERO
            lot_num = data.get('lot_numero')
            lot_exp = data.get('lot_expiration') # Optional
            produit_id = data.get('produit')
            
            try:
                produit = Produit.objects.get(id=produit_id)
            except Produit.DoesNotExist:
                return Response({'error': 'Produit non trouvé'}, status=status.HTTP_400_BAD_REQUEST)
            if produit.is_service:
                return Response(
                    {'error': f"« {produit.name} » est un service : non concerné par l'inventaire physique."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Chercher si le lot existe déjà pour ce produit
            existing_lot = StockLot.objects.filter(produit=produit, lot=lot_num).first()
            
            if existing_lot:
                # Utiliser le lot existant
                data['stock_lot'] = existing_lot.id
                data['stock_theorique'] = existing_lot.quantity_remaining
            else:
                # Créer un nouveau lot (vide par défaut)
                new_lot: StockLot = StockLot.objects.create(
                    produit=produit,
                    lot=lot_num,
                    date_expiration=lot_exp if lot_exp else None,
                    quantity_remaining=0, # Stock théorique 0 car nouveau
                    quantity_initial=0,
                    price_cost=produit.cost_price,
                    selling_price=produit.selling_price,
                    date_reception=timezone.now()
                )
                data['stock_lot'] = new_lot.id
                data['stock_theorique'] = 0
                nouveau_lot_id = new_lot.id
            
            if 'quantite_physique' not in data:
                 data['quantite_physique'] = 0 # Default if not provided
                 
        else:
            # Mode PRODUIT GLOBAL: Utiliser le stock total
            # KeyError 'produit' → 500 : champ requis, 400 explicite si absent.
            produit_id = data.get('produit')
            if not produit_id:
                return Response({'error': 'Le champ produit est requis.'}, status=status.HTTP_400_BAD_REQUEST)
            try:
                produit = Produit.objects.get(id=produit_id)
                if produit.is_service:
                    return Response(
                        {'error': f"« {produit.name} » est un service : non concerné par l'inventaire physique."},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                if 'stock_theorique' not in data:
                    data['stock_theorique'] = produit.stock
                if 'quantite_physique' not in data:
                    data['quantite_physique'] = produit.stock
            except Produit.DoesNotExist:
                return Response({'error': 'Produit non trouvé'}, status=status.HTTP_400_BAD_REQUEST)
        
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        log_audit(
            user=request.user,
            action=AuditLog.Action.CREATE,
            model_name='LigneInventaire',
            object_id=serializer.instance.id,
            description=f"Ajout ligne inventaire #{serializer.instance.id} — {serializer.instance.produit.name if serializer.instance.produit else 'Produit'}",
            details={
                'inventaire_id': serializer.instance.inventaire_id,
                'produit_id': serializer.instance.produit_id,
                'stock_lot_id': serializer.instance.stock_lot_id,
                'nouveau_lot_id': nouveau_lot_id,
            },
            request=request,
        )
        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    @transaction.atomic
    def perform_update(self, serializer):
        _parent, reject = lock_inventaire_for_write(serializer.instance.inventaire_id)
        if reject:
            raise DRFValidationError(reject.data)
        fields = sorted(serializer.validated_data.keys())
        # Une quantité écrite (PATCH web/PDA) = ligne réellement comptée.
        # Un PATCH portant sur d'autres champs ne change pas le flag
        # (jamais repasser False : une ligne comptée le reste).
        if 'quantite_physique' in serializer.validated_data:
            ligne = serializer.save(is_counted=True)
        else:
            ligne = serializer.save()
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.UPDATE,
            model_name='LigneInventaire',
            object_id=ligne.id,
            description=f"Modification ligne inventaire #{ligne.id} — quantité comptée {ligne.quantite_physique} (écart {ligne.ecart})",
            details={
                'fields': fields,
                'inventaire_id': ligne.inventaire_id,
                'produit_id': ligne.produit_id,
            },
            request=self.request,
        )

    @transaction.atomic
    def perform_destroy(self, instance):
        _parent, reject = lock_inventaire_for_write(instance.inventaire_id)
        if reject:
            raise DRFValidationError(reject.data)
        # Tracé avant suppression (produit + quantités de la ligne détruite)
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.DELETE,
            model_name='LigneInventaire',
            object_id=instance.id,
            description=f"Suppression ligne inventaire #{instance.id} — {instance.produit.name if instance.produit else 'Produit'}",
            details={
                'inventaire_id': instance.inventaire_id,
                'produit_id': instance.produit_id,
                'stock_lot_id': instance.stock_lot_id,
            },
            request=self.request,
        )
        super().perform_destroy(instance)

    def perform_create(self, serializer):
        # Capture theoretical stock at time of creation
        produit = serializer.validated_data['produit']
        if produit and produit.is_service:
            raise DRFValidationError(
                f"« {produit.name} » est un service : non concerné par l'inventaire physique."
            )
        if 'stock_theorique' not in serializer.validated_data:
            serializer.save(stock_theorique=produit.stock, is_counted=True)
        else:
            serializer.save(is_counted=True)
