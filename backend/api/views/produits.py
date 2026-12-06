from django.db import transaction
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.db.models import (
    CharField,
    Count,
    DecimalField,
    Exists,
    F,
    IntegerField,
    Min,
    OuterRef,
    Prefetch,
    Q,
    Subquery,
    Sum,
)
from django.db.models.functions import Coalesce
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from ..cache_mixins import CachedSearchMixin
from ..cache_utils import SearchCache
from ..centralized_configs import (
    BaseViewSetConfig,
    CommonOrderingFields,
    CommonSearchFields,
)
from ..audit_helpers import log_audit
from ..models import AuditLog, CommandeProduit, Produit, Promis, StockLot, StockObligation
from ..product_pharma_service import get_product_pharma_data
from ..search_mixins import MultiTermSearchMixin
from ..serializer_mixins import OptimizedSerializerMixin
from ..serializers import ProduitSerializer, ProduitUpdateSerializer
from ..serializers_optimized import ProduitDetailSerializer, ProduitListSerializer
from ..sudo_utils import validate_sudo_mode
from ..utils.validation import parse_decimal, parse_id

# Imports des mixins modulaires
from .produit_actions import (
    ProduitBulkMixin,
    ProduitExportMixin,
    ProduitStatsMixin,
    ProduitStatusMixin,
    ProduitStockMixin,
)


class ProduitViewSet(
    BaseViewSetConfig,
    CachedSearchMixin, 
    MultiTermSearchMixin, 
    OptimizedSerializerMixin, 
    ProduitStatsMixin,
    ProduitStockMixin,
    ProduitExportMixin,
    ProduitBulkMixin,
    ProduitStatusMixin,
    viewsets.ModelViewSet
):
    """
    API endpoint for products with optimizations:
    - Automatic caching for search queries (TTL: 5 minutes)
    - Optimized serializers for list vs detail views
    - Multi-term AND search (e.g., "doli 500" finds products with both terms)
    - SQL annotations for stock value and expiring dates (avoids N+1 queries)
    """
    
    # Explicitement autoriser toutes les méthodes CRUD
    http_method_names = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options']
    
    queryset = Produit.objects.select_related('rayon', 'rayon__parent', 'fournisseur', 'forme', 'groupe').order_by('name')
    serializer_class = ProduitSerializer
    list_serializer_class = ProduitListSerializer
    detail_serializer_class = ProduitDetailSerializer
    update_serializer_class = ProduitUpdateSerializer
    filter_backends = [filters.OrderingFilter]
    ordering_fields = CommonOrderingFields.product_ordering()
    search_fields = CommonSearchFields.product_fields()

    def get_queryset(self):
        queryset = super().get_queryset()
        
        # OPTIMISATION: Annotations SQL pour éviter les requêtes N+1
        # Calcul de la valeur du stock (somme des lots * prix ou stock * cost_price)
        valeur_stock_lots = StockLot.objects.filter(
            produit=OuterRef('pk'),
            quantity_remaining__gt=0
        ).values('produit').annotate(
            total=Sum(F('quantity_remaining') * F('price_cost'), output_field=DecimalField())
        ).values('total')
        
        # Date d'expiration la plus proche parmi les lots actifs
        next_expiring_lots = StockLot.objects.filter(
            produit=OuterRef('pk'),
            quantity_remaining__gt=0,
            date_expiration__isnull=False
        ).values('produit').annotate(
            min_date=Min('date_expiration')
        ).values('min_date')
        
        queryset = queryset.annotate(
            # Valeur stock calculée en SQL
            valeur_stock_calc=Coalesce(
                Subquery(valeur_stock_lots),
                F('stock') * F('cost_price'),
                output_field=DecimalField()
            ),
            # Date d'expiration la plus proche
            next_expiring_calc=Subquery(next_expiring_lots, output_field=CharField())
        )
        
        # OPTIMISATION: Prefetch des lots actifs pour éviter N+1 dans get_stock_lots
        # Seulement pour les actions qui ont besoin des lots (retrieve, pas list)
        # select_related('produit', 'fournisseur') : StockLotSerializer lit
        # produit.name et fournisseur.name — sinon 2 requêtes par lot.
        if self.action in ['retrieve', 'update', 'partial_update']:
            queryset = queryset.prefetch_related(
                Prefetch(
                    'stock_lots',
                    queryset=StockLot.objects.filter(quantity_remaining__gt=0)
                        .select_related('produit', 'fournisseur')
                        .order_by('date_expiration'),
                    to_attr='active_lots'
                )
            )
        
        # Annotation pour le nombre de promis actifs
        promis_subquery = Promis.objects.filter(
            produit=OuterRef('pk'),
            status='ATT'
        ).values('produit').annotate(count=Count('id')).values('count')
        
        queryset = queryset.annotate(
            active_promis_count=Coalesce(Subquery(promis_subquery), 0, output_field=IntegerField())
        )

        # Vente forcée en attente de couverture (dette FORCE sans fiche Promis)
        queryset = queryset.annotate(
            has_pending_force=Exists(
                StockObligation.objects.filter(
                    produit=OuterRef('pk'),
                    status=StockObligation.Status.EN_ATTENTE,
                    type=StockObligation.TypeObligation.FORCE,
                    quantity_remaining__gt=0,
                )
            )
        )
        
        # Par défaut, ne montrer que les produits actifs (sauf si include_inactive=true)
        # Comparaison explicite : la chaîne 'false' est truthy et désactiverait le filtre.
        include_inactive = self.request.query_params.get('include_inactive', '').lower() == 'true'
        if not include_inactive:
            queryset = queryset.filter(is_active=True)

        # Vitrine en ligne : produits actifs et publiés uniquement
        if self.request.query_params.get('is_public', '').lower() == 'true':
            queryset = queryset.filter(is_active=True, is_public=True)
            
        # Filtrage manuel (ex: rapports, alertes)
        type_produit = self.request.query_params.get('type_produit')
        if type_produit in ('PRODUIT', 'SERVICE'):
            queryset = queryset.filter(type_produit=type_produit)

        has_reserve = self.request.query_params.get('has_reserve_storage')
        if has_reserve is not None:
            queryset = queryset.filter(has_reserve_storage=(has_reserve.lower() == 'true'))

        needs_reappro = self.request.query_params.get('needs_reappro')
        if needs_reappro is not None and needs_reappro.lower() == 'true':
            queryset = queryset.filter(
                has_reserve_storage=True,
                stock__lte=F('min_rayon'),
                stock_reserve__gt=0
            )

        # Filtres numériques : valeur invalide → 400 au lieu d'être ignorée
        # silencieusement (résultats non filtrés trompeurs).
        stock_lt = self.request.query_params.get('stock_lt')
        if stock_lt is not None:
            queryset = queryset.filter(stock__lt=float(parse_decimal(stock_lt, field='stock_lt')))

        stock_lte = self.request.query_params.get('stock__lte')
        if stock_lte is not None:
            queryset = queryset.filter(stock__lte=float(parse_decimal(stock_lte, field='stock__lte')))

        stock_gt = self.request.query_params.get('stock_gt')
        if stock_gt is not None:
            queryset = queryset.filter(stock__gt=float(parse_decimal(stock_gt, field='stock_gt')))

        rotation_gte = self.request.query_params.get('rotation_moyenne__gte')
        if rotation_gte is not None:
            queryset = queryset.filter(rotation_moyenne__gte=float(parse_decimal(rotation_gte, field='rotation_moyenne__gte')))

        rotation_gt = self.request.query_params.get('rotation_moyenne__gt')
        if rotation_gt is not None:
            queryset = queryset.filter(rotation_moyenne__gt=float(parse_decimal(rotation_gt, field='rotation_moyenne__gt')))

        # Rapport "produits non vendus" : rotation_moyenne <= seuil envoyé (défaut 0)
        rotation_lte = self.request.query_params.get('rotation_moyenne')
        if rotation_lte is not None:
            queryset = queryset.filter(rotation_moyenne__lte=float(parse_decimal(rotation_lte, field='rotation_moyenne')))

        tva_gt = self.request.query_params.get('tva_gt')
        if tva_gt is not None:
            queryset = queryset.filter(tva__gt=float(parse_decimal(tva_gt, field='tva_gt')))

        rayon_id = self.request.query_params.get('rayon')
        if rayon_id is not None:
            rid = parse_id(rayon_id, field='rayon')
            # include_children=1 → inclut les produits des sous-rayons (parent uniquement),
            # cohérent avec imprimer_etat_stock et etat_inventaire.
            if self.request.query_params.get('include_children', '').lower() in ('1', 'true', 'yes'):
                queryset = queryset.filter(Q(rayon_id=rid) | Q(rayon__parent_id=rid))
            else:
                queryset = queryset.filter(rayon_id=rid)

        forme_id = self.request.query_params.get('forme')
        if forme_id is not None:
             queryset = queryset.filter(forme_id=parse_id(forme_id, field='forme'))

        # Filtrage par DCI / Substance
        substance_id = self.request.query_params.get('substances')
        if substance_id:
            substance_id = parse_id(substance_id, field='substances')
            queryset = queryset.filter(Q(substances__id=substance_id) | Q(dci_reference_id=substance_id)).distinct()

        dci_id = self.request.query_params.get('dci_reference')
        if dci_id:
            queryset = queryset.filter(dci_reference_id=parse_id(dci_id, field='dci_reference'))

        fournisseur_id = self.request.query_params.get('fournisseur')
        if fournisseur_id is not None:
             queryset = queryset.filter(fournisseur_id=parse_id(fournisseur_id, field='fournisseur'))

        groupe_id = self.request.query_params.get('groupe')
        if groupe_id is not None:
             queryset = queryset.filter(groupe_id=parse_id(groupe_id, field='groupe'))

        # Sync incrémentale PDA : produits modifiés depuis un curseur ISO 8601.
        # Attention : le stock seul ne bump pas updated_at (save(update_fields)),
        # le rafraîchissement du stock passe par l'action `stocks`.
        updated_since = self.request.query_params.get('updated_since')
        if updated_since is not None:
            dt = parse_datetime(updated_since)
            if dt is None:
                raise ValidationError({'updated_since': 'Format de date invalide (ISO 8601 attendu).'})
            if timezone.is_naive(dt):
                dt = timezone.make_aware(dt, timezone.get_current_timezone())
            queryset = queryset.filter(updated_at__gte=dt)
             
        for_inventory = self.request.query_params.get('for_inventory', 'false').lower() == 'true'
        if for_inventory:
             queryset = queryset.filter(is_active=True).exclude(name__icontains="X -")

        only_in_stock = self.request.query_params.get('only_in_stock', 'false').lower() == 'true'
        if only_in_stock:
             queryset = queryset.filter(stock__gt=0)

        if self.request.query_params.get('latest_supplier') == 'true':
            # Subquery to get the supplier name from the latest order containing this product
            latest_cp_subquery = CommandeProduit.objects.filter(
                produit=OuterRef('pk'),
                commande__fournisseur__isnull=False
            ).order_by('-commande__date', '-id').values('commande__fournisseur__name')[:1]
            
            queryset = queryset.annotate(
                latest_fournisseur_name=Subquery(latest_cp_subquery, output_field=CharField())
            )
             
        return queryset

    @transaction.atomic
    def perform_create(self, serializer):
        produit = serializer.save()
        SearchCache.invalidate_all_products()
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.CREATE,
            model_name='Produit',
            object_id=produit.id,
            description=f"Création du produit « {produit.name} »",
            details={
                'name': produit.name,
                'type_produit': produit.type_produit,
                'selling_price': str(produit.selling_price),
            },
            request=self.request,
        )

    @transaction.atomic
    def perform_update(self, serializer):
        old_selling = serializer.instance.selling_price
        old_cost = serializer.instance.cost_price
        old_public = serializer.instance.public_price
        # can_modify_price s'applique aussi à la fiche produit : sans ce contrôle,
        # n'importe quel compte actif modifiait les tarifs du catalogue (la
        # permission ne couvrait que l'override en ligne de vente). Aucun
        # identifiant sudo → request.user : un user ayant la permission passe
        # directement, les autres ont besoin d'un validateur tiers.
        price_change = (
            ('selling_price' in serializer.validated_data
             and serializer.validated_data['selling_price'] != old_selling)
            or ('cost_price' in serializer.validated_data
                and serializer.validated_data['cost_price'] != old_cost)
            or ('public_price' in serializer.validated_data
                and serializer.validated_data['public_price'] != old_public)
        )
        if price_change:
            _validation_user, error_res = validate_sudo_mode(
                self.request, permission_attr='can_modify_price'
            )
            if error_res:
                raise PermissionDenied(error_res.data.get('detail', 'Permission refusée.'))
        old_expire = serializer.instance.expire_date
        produit = serializer.save()
        SearchCache.invalidate_all_products()

        fields = sorted(serializer.validated_data.keys())
        price_changed = (
            ('selling_price' in serializer.validated_data and produit.selling_price != old_selling)
            or ('cost_price' in serializer.validated_data and produit.cost_price != old_cost)
        )
        details = {'fields': fields}
        # Propagation de la date de péremption : le statut « périmé » est
        # calculé sur StockLot.date_expiration, pas sur Produit.expire_date.
        # Corriger la fiche produit met donc à jour les lots qui affichaient
        # la même (ancienne) date — saisie erronée à la réception.
        if 'expire_date' in serializer.validated_data and old_expire and produit.expire_date != old_expire:
            lots_to_fix = StockLot.objects.filter(produit=produit, date_expiration=old_expire)
            lot_ids = list(lots_to_fix.values_list('id', flat=True))
            details['lots_expire_date_updated'] = lots_to_fix.update(date_expiration=produit.expire_date)
            # La ligne de commande d'origine porte sa propre date_expiration
            # (détail de commande) : corriger la même saisie erronée.
            details['commandes_expire_date_updated'] = CommandeProduit.objects.filter(
                stock_lot__id__in=lot_ids
            ).update(date_expiration=produit.expire_date)
        if price_changed:
            details.update({
                'old_selling_price': str(old_selling),
                'new_selling_price': str(produit.selling_price),
                'old_cost_price': str(old_cost),
                'new_cost_price': str(produit.cost_price),
            })
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.PRICE_CHANGE if price_changed else AuditLog.Action.UPDATE,
            model_name='Produit',
            object_id=produit.id,
            description=(
                f"Changement de prix du produit « {produit.name} »"
                if price_changed else f"Modification du produit « {produit.name} »"
            ),
            details=details,
            request=self.request,
        )

    @transaction.atomic
    def perform_destroy(self, instance):
        # La permission can_delete_product n'était vérifiée que côté client :
        # un appel API direct contournait le bloc. Sans credentials sudo, le
        # contrôle porte sur request.user (la modale mot de passe reste côté UX).
        validation_user, error_res = validate_sudo_mode(self.request, permission_attr='can_delete_product')
        if error_res:
            raise PermissionDenied(error_res.data.get('detail', 'Permission refusée.'))
        from django.utils import timezone
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.DELETE,
            model_name='Produit',
            object_id=instance.id,
            description=f"Suppression (corbeille) du produit « {instance.name} »",
            details={'name': instance.name},
            request=self.request,
        )
        instance.is_active = False
        instance.deleted_by = validation_user or self.request.user
        instance.deleted_at = timezone.now()
        suffix = " (Produit Supprimé)"
        if suffix not in instance.name:
            instance.name = f"{instance.name}{suffix}"
        instance.save(update_fields=['is_active', 'name', 'deleted_by', 'deleted_at'])
        SearchCache.invalidate_all_products()

    @action(detail=True, methods=['get'])
    def substituts(self, request, pk=None):
        """
        Retourne les produits substituables : partage au moins une substance,
        stock > 0, actif. Utilise toutes les substances liées (M2M), pas seulement dci_reference.
        """
        from django.db.models import Q

        from ..serializers_optimized import ProduitListSerializer

        produit = self.get_object()
        substances = list(produit.substances.all())

        if not substances:
            dci = produit.dci_reference
            if not dci:
                return Response({'substituts': [], 'dci': None, 'message': 'Aucune DCI définie pour ce produit.'})
            substances = [dci]

        substance_ids = [s.id for s in substances]
        qs = Produit.objects.filter(
            Q(substances__id__in=substance_ids) | Q(dci_reference_id__in=substance_ids),
            is_active=True,
            stock__gt=0
        ).exclude(pk=produit.pk).select_related('rayon', 'fournisseur', 'forme').distinct().order_by('selling_price')

        serializer = ProduitListSerializer(qs, many=True, context={'request': request})

        # DCI affichée : la substance avec le plus de produits liés (plus pertinente cliniquement)
        # ou le dci_reference s'il existe
        primary_dci = produit.dci_reference
        if primary_dci and primary_dci.id in substance_ids:
            dci_name = primary_dci.nom
        else:
            dci_name = substances[0].nom if substances else None

        return Response({
            'substituts': serializer.data,
            'dci': dci_name,
            'dcis': [s.nom for s in substances],
            'count': qs.count()
        })

    @action(detail=True, methods=['get'])
    def pharma_data(self, request, pk=None):
        """
        Retourne les données médicamenteuses MQ (posologie, interactions,
        principes actifs, classes thérapeutiques, génériques) pour un produit.
        """
        produit = self.get_object()
        data = get_product_pharma_data(produit)
        if data is None:
            return Response(
                {'error': 'Données MQ non disponibles (dci/export introuvable).'},
                status=status.HTTP_404_NOT_FOUND
            )
        return Response(data)

    @action(detail=False, methods=['get'])
    def sans_dci(self, request):
        """
        Retourne les produits actifs sans DCI de référence (pour maintenance).
        """
        from ..serializers_optimized import ProduitListSerializer
        qs = Produit.objects.filter(dci_reference__isnull=True, is_active=True).order_by('name')[:50]
        serializer = ProduitListSerializer(qs, many=True, context={'request': request})
        return Response({'produits': serializer.data, 'count': qs.count()})

    @action(detail=False, methods=['get'])
    def stocks(self, request):
        """
        Snapshot ultra-léger {id, stock, stock_reserve} des produits actifs,
        pour la sync incrémentale du catalogue PDA.

        Bypass volontaire de get_queryset()/serializer (annotations lourdes
        inutiles ici). `server_time` sert de curseur de sync fiable — l'horloge
        du PDA n'est pas digne de confiance.
        """
        rows = list(
            Produit.objects
            .filter(is_active=True)
            .values('id', 'stock', 'stock_reserve')
            .order_by('id')
        )
        return Response({
            'stocks': rows,
            'server_time': timezone.now().isoformat(),
        })
