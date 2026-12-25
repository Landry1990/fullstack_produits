import logging

from django.core.cache import cache
from django.db import transaction
from django.db.models import Count, DecimalField, F, OuterRef, Subquery, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ...audit_helpers import log_audit
from ...cache_mixins import SimpleListCacheMixin
from ...models import (
    AuditLog,
    Commande,
    CommandeProduit,
    FactureProduitAllocation,
    PaiementFournisseur,
    StockLot,
)
from ...pagination import StandardResultsSetPagination
from ...search_mixins import MultiTermSearchMixin
from ...serializer_mixins import OptimizedSerializerMixin
from ...serializers import CommandeSerializer
from ...serializers_optimized import (
    CommandeDetailSerializer,
    CommandeListSerializer,
    CommandeOmnisearchSerializer,
)
from ...sudo_utils import validate_sudo_mode
from ...utils.validation import parse_id
from .bulk_actions_mixin import CommandeBulkActionsMixin
from .cloture_mixin import CommandeClotureMixin

logger = logging.getLogger(__name__)
business_logger = logging.getLogger('api.business')

class CommandeViewSet(
    CommandeClotureMixin,
    CommandeBulkActionsMixin,
    SimpleListCacheMixin,
    MultiTermSearchMixin,
    OptimizedSerializerMixin,
    viewsets.ModelViewSet,
):
    """
    API endpoint for commands with optimized serializers.
    - List view: Lightweight serializer (no products loaded)
    - Detail view: Complete serializer with all products
    - List cached for 120s — commands change less frequently than invoices
    """
    cache_prefix = 'commandes'
    cache_ttl = 120  # 2 minutes

    # Base queryset — each aggregate uses an isolated Subquery to avoid the
    # cartesian product that occurs when annotating across multiple FK relations
    # (produits × paiements) in a single .annotate() call.
    queryset = Commande.objects.select_related('fournisseur', 'closed_by') \
        .annotate(
            total_annotated=Coalesce(
                Subquery(
                    CommandeProduit.objects.filter(commande=OuterRef('pk'))
                    .values('commande')
                    .annotate(s=Sum(F('quantity') * F('price'), output_field=DecimalField()))
                    .values('s')[:1]
                ),
                Value(0, output_field=DecimalField())
            ),
            montant_paye_annotated=Coalesce(
                Subquery(
                    PaiementFournisseur.objects.filter(commande=OuterRef('pk'))
                    .values('commande')
                    .annotate(s=Sum('montant', output_field=DecimalField()))
                    .values('s')[:1]
                ),
                Value(0, output_field=DecimalField())
            ),
            items_count=Coalesce(
                Subquery(
                    CommandeProduit.objects.filter(commande=OuterRef('pk'))
                    .values('commande')
                    .annotate(c=Count('id'))
                    .values('c')[:1]
                ),
                Value(0)
            ),
            total_tva_annotated=Coalesce(
                Subquery(
                    CommandeProduit.objects.filter(commande=OuterRef('pk'))
                    .values('commande')
                    .annotate(s=Sum(F('quantity') * F('price') * F('tva') / 100, output_field=DecimalField()))
                    .values('s')[:1]
                ),
                Value(0, output_field=DecimalField())
            ),
        ).order_by('-date')
        
    serializer_class = CommandeSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['type', 'status', 'fournisseur']
    search_fields = ['id', 'fournisseur__name', 'numero_facture', 'fournisseur_nom']
    # Tous les termes en __icontains : on cherche "cameroun" dans
    # "LABOREX CAMEROUN", pas seulement le début du nom.
    search_all_icontains = True
    ordering_fields = ['date', 'status']
    
    def get_serializer_class(self):
        if self.request.query_params.get('layout') == 'omnisearch':  # type: ignore
            return CommandeOmnisearchSerializer
        return super().get_serializer_class()

    # Serializers optimisés
    list_serializer_class = CommandeListSerializer
    detail_serializer_class = CommandeDetailSerializer

    def get_queryset(self):
        """
        Override to add prefetch_related only for detail views or omnisearch.
        List view doesn't need product data unless omnisearch is active.
        """
        qs = super().get_queryset().filter(is_active=True)
        
        # Le paramètre 'omnisearch' ou l'action détermine si on affiche la liste des produits
        is_omnisearch = self.request.query_params.get('layout') == 'omnisearch'  # type: ignore
        
        # Only prefetch products for detail views or omnisearch
        if self.action in ['retrieve', 'update', 'partial_update'] or is_omnisearch:
            qs = qs.prefetch_related(
                'produits__produit',
                'produits__produit__rayon',
                'produits__produit__forme',
                'produits__commande__fournisseur',
                'produits__stock_lot'  # Fix: Empêche N+1 sur instance.stock_lot.first()
            )
        
        return qs

    def list(self, request, *args, **kwargs):
        """
        Retourne la liste paginée avec des compteurs par statut indépendants de la pagination.
        Cache de 120s via SimpleListCacheMixin.
        """
        from ...cache_utils import cache_get_or_wait

        cache_key = self._build_cache_key(request)
        guard = cache_get_or_wait(cache_key, self.cache_ttl)
        if guard.hit:
            response = Response(guard.data)
            response['X-Cache-Hit'] = 'true'
            return response

        queryset = self.filter_queryset(self.get_queryset())

        # Les compteurs par statut doivent ignorer le filtre 'status' (sinon
        # sélectionner "Préparation" met les autres compteurs à 0), mais garder
        # les autres filtres (type, fournisseur, is_active).
        counts_qs = Commande.objects.filter(is_active=True)
        type_param = request.query_params.get('type')
        if type_param:
            counts_qs = counts_qs.filter(type=type_param)
        fournisseur_param = request.query_params.get('fournisseur')
        if fournisseur_param:
            counts_qs = counts_qs.filter(fournisseur=parse_id(fournisseur_param, field='fournisseur'))
        status_counts = dict(
            counts_qs.values('status').annotate(count=Count('id')).values_list('status', 'count')
        )
        for s in [Commande.Status.EN_PREPARATION, Commande.Status.EN_ATTENTE, Commande.Status.CLOTUREE]:
            if s.value not in status_counts:
                status_counts[s.value] = 0

        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            response = self.get_paginated_response(serializer.data)
            response.data['status_counts'] = status_counts
        else:
            serializer = self.get_serializer(queryset, many=True)
            response = Response({
                'results': serializer.data,
                'status_counts': status_counts,
            })

        guard.publish(response.data)
        response['X-Cache-Hit'] = 'false'
        return response




    def perform_create(self, serializer):
        commande = serializer.save()
        # Invalider le cache liste : sans ça, une commande créée restait
        # invisible dans la liste jusqu'au TTL (120s) — update/destroy le
        # faisaient déjà, pas create.
        self._invalidate_cache()
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.CREATE,
            model_name='Commande',
            object_id=commande.id,
            description=f"Création de la commande #{commande.id} — {commande.fournisseur.name if commande.fournisseur else (commande.fournisseur_nom or 'Sans fournisseur')}",
            details={
                'numero_facture': commande.numero_facture,
                'fournisseur_id': commande.fournisseur_id,
                'type': commande.type,
            },
            request=self.request,
        )

    def perform_update(self, serializer):
        with transaction.atomic():
            # Verrouiller la commande pour éviter un lost update concurrent avec
            # cloturer/annuler_reception. Une requête PATCH peut lire l'ancien
            # statut, attendre le verrou, puis écraser le nouveau statut CLOT.
            commande = Commande.objects.select_for_update().get(pk=serializer.instance.pk)
            if commande.status == Commande.Status.CLOTUREE:
                from rest_framework.exceptions import ValidationError
                raise ValidationError(
                    "Une commande clôturée ne peut plus être modifiée. "
                    "Utilisez l'action d'annulation de réception pour la rouvrir."
                )
            # Re-attacher l'instance verrouillée au serializer pour que save()
            # ne réécrive pas une version obsolète en mémoire.
            serializer.instance = commande
            commande = serializer.save()
            # Pas de log « Modification » ici : chaque ajout de produit ou
            # sauvegarde automatique du brouillon déclenchait une ligne UPDATE
            # qui noyait le journal. Restent tracés : création, clôture/
            # annulation de réception et suppression de la commande.
        # Invalider le cache liste des commandes pour que le changement de statut/
        # montant soit visible immédiatement dans la liste.
        self._invalidate_cache()

    def _check_delete_permission(self, request):
        validation_user, error_response = validate_sudo_mode(request, permission_attr='can_delete_commande')
        if error_response:
            raise PermissionDenied(error_response.data.get('detail', 'Permission refusée.'))
        return validation_user

    def perform_destroy(self, instance):
        validation_user = self._check_delete_permission(self.request)
        # Vérification manuelle avant soft delete
        lots = StockLot.objects.filter(commande_produit__commande=instance)
        if FactureProduitAllocation.objects.filter(stock_lot__in=lots).exists():
             from rest_framework.exceptions import ValidationError
             raise ValidationError("Impossible de supprimer : Des lots de cette commande ont déjà été vendus ou utilisés.")

        # Tracé avant le soft-delete (statut + fournisseur de la commande)
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.DELETE,
            model_name='Commande',
            object_id=instance.id,
            description=f"Suppression de la commande #{instance.id} ({instance.numero_facture or 'sans n°'})",
            details={
                'numero_facture': instance.numero_facture,
                'status': instance.status,
                'fournisseur_id': instance.fournisseur_id,
            },
            request=self.request,
        )

        with transaction.atomic():
            instance.is_active = False
            instance.deleted_by = validation_user
            instance.deleted_at = timezone.now()
            instance.save(update_fields=['is_active', 'deleted_by', 'deleted_at'])
            self._invalidate_cache()


    @action(detail=True, methods=['post'])
    def lock(self, request, pk=None):
        """
        Acquiert le verrou pessimiste sur cette commande.
        Retourne 200 si acquis, 423 si déjà verrouillé par quelqu'un d'autre.
        """
        if not str(pk).isdigit() or int(pk) <= 0:
            return Response({'detail': 'PK invalide.'}, status=status.HTTP_404_NOT_FOUND)
        lock_key = f"doc_lock:commande:{pk}"
        username = request.user.username
        acquired = cache.add(lock_key, username, timeout=30)
        if acquired:
            return Response({'locked': True, 'holder': username})
        holder = cache.get(lock_key)
        if holder == username:
            cache.set(lock_key, username, timeout=30)
            return Response({'locked': True, 'holder': username})
        return Response(
            {'locked': False, 'holder': holder, 'detail': f'Commande verrouillée par {holder}.'},
            status=status.HTTP_423_LOCKED
        )

    @action(detail=True, methods=['post'])
    def unlock(self, request, pk=None):
        """
        Libère le verrou si l'utilisateur courant en est le détenteur.
        """
        if not str(pk).isdigit() or int(pk) <= 0:
            return Response({'detail': 'PK invalide.'}, status=status.HTTP_404_NOT_FOUND)
        lock_key = f"doc_lock:commande:{pk}"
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
        Vérifie l'état du verrou sur cette commande.
        """
        if not str(pk).isdigit() or int(pk) <= 0:
            return Response({'detail': 'PK invalide.'}, status=status.HTTP_404_NOT_FOUND)
        lock_key = f"doc_lock:commande:{pk}"
        holder = cache.get(lock_key)
        return Response({
            'locked': holder is not None,
            'holder': holder,
            'is_mine': holder == request.user.username,
        })
