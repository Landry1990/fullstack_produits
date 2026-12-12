from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response

from ...audit_helpers import log_audit
from ...cache_utils import SearchCache
from ...models import AuditLog, Produit, StockLot
from ...serializers_optimized import ProduitListSerializer
from ...sudo_utils import validate_sudo_mode
from django.db.models import Prefetch, Q
from django.db.models.functions import Upper


class ProduitBulkMixin:
    """Mixin pour les opérations en masse sur les produits."""

    @action(detail=False, methods=['post'])
    def bulk_refresh(self, request):
        product_ids = request.data.get('ids', [])
        if not product_ids:
            return Response({'detail': 'Liste d\'IDs requise'}, status=status.HTTP_400_BAD_REQUEST)
        
        produits = Produit.objects.filter(id__in=product_ids).only(
            'id', 'name', 'stock', 'selling_price', 'cip1', 'is_active', 'type_produit'
        )
        
        data = []
        for p in produits:
            data.append({
                'id': p.id,
                'name': p.name,
                'stock': p.stock,
                'selling_price': str(p.selling_price),
                'cip1': p.cip1,
                'is_active': p.is_active,
                'is_service': p.is_service
            })
            
        return Response(data)

    @action(detail=False, methods=['post'], url_path='bulk-detail')
    def bulk_detail(self, request):
        """Retourne le serializer détail complet pour une liste d'IDs (évite N requêtes GET produits/{id}/)."""
        product_ids = request.data.get('ids', [])
        if not product_ids:
            return Response({'detail': 'Liste d\'IDs requise'}, status=status.HTTP_400_BAD_REQUEST)
        if len(product_ids) > 200:
            return Response({'detail': 'Trop d\'IDs (max 200).'}, status=status.HTTP_400_BAD_REQUEST)

        # StockLotSerializer lit produit.name et fournisseur.name :
        # select_related dans le Prefetch évite 2 requêtes par lot sérialisé.
        produits = (
            self.get_queryset()
            .filter(id__in=product_ids)
            .prefetch_related(
                Prefetch(
                    'stock_lots',
                    queryset=StockLot.objects.select_related('produit', 'fournisseur'),
                ),
                'promotions',
            )
        )
        serializer = self.detail_serializer_class(produits, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path='bulk-by-ids')
    def bulk_by_ids(self, request):
        product_ids = request.data.get('ids', [])
        if not product_ids:
            return Response({'detail': 'Liste d\'IDs requise'}, status=status.HTTP_400_BAD_REQUEST)

        produits = self.get_queryset().filter(id__in=product_ids)
        serializer = ProduitListSerializer(produits, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='recent')
    def recent_products(self, request):
        """Retourne plusieurs produits par IDs en une seule requête (produits récents)."""
        ids_param = request.query_params.get('ids', '')
        if not ids_param:
            return Response([])

        try:
            product_ids = [int(x) for x in ids_param.split(',') if x]
        except ValueError:
            return Response({'detail': 'IDs invalides'}, status=status.HTTP_400_BAD_REQUEST)

        if not product_ids:
            return Response([])

        produits = self.get_queryset().filter(id__in=product_ids)
        serializer = ProduitListSerializer(produits, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path='by-cips')
    def by_cips(self, request):
        cips = request.data.get('cips', [])
        if not cips or not isinstance(cips, list):
            return Response({'detail': 'Liste de CIPs requise'}, status=status.HTTP_400_BAD_REQUEST)

        # Normaliser les CIPs reçus
        normalized_cips = []
        numeric_cips = []
        for cip in cips:
            if not cip:
                continue
            norm = str(cip).strip().upper().replace(' ', '').replace('-', '').replace('.', '')
            if norm:
                normalized_cips.append(norm)
                numeric = norm.lstrip('0')
                if numeric:
                    numeric_cips.append(numeric)

        if not normalized_cips:
            return Response([])

        # 8 listes IN au lieu de ~8 OR iexact/= par CIP : avec un CSV de
        # ~1500 lignes, l'ancienne approche générait ~12 000 clauses OR et
        # explosait le temps de planification Postgres. Sémantique identique :
        # __iexact sur valeur déjà upper == Upper(colonne) IN (...).
        q = Q()
        if normalized_cips:
            q |= (Q(_cip1_u__in=normalized_cips) | Q(_cip2_u__in=normalized_cips)
                  | Q(_cip3_u__in=normalized_cips) | Q(_cip4_u__in=normalized_cips))
        if numeric_cips:
            q |= (Q(cip1__in=numeric_cips) | Q(cip2__in=numeric_cips)
                  | Q(cip3__in=numeric_cips) | Q(cip4__in=numeric_cips))

        produits = self.get_queryset().annotate(
            _cip1_u=Upper('cip1'), _cip2_u=Upper('cip2'),
            _cip3_u=Upper('cip3'), _cip4_u=Upper('cip4'),
        ).filter(q)
        serializer = ProduitListSerializer(produits, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=False, methods=['post'])
    @transaction.atomic
    def bulk_toggle_public(self, request):
        ids = request.data.get('ids', [])
        target_status = request.data.get('target_status')
        
        if not ids or not isinstance(ids, list):
            return Response({'detail': 'Liste d\'IDs invalide ou vide.'}, status=status.HTTP_400_BAD_REQUEST)
            
        if target_status is None:
             return Response({'detail': 'target_status est requis (true/false).'}, status=status.HTTP_400_BAD_REQUEST)
             
        is_public = bool(target_status)
        
        updated_count = Produit.objects.filter(id__in=ids).update(is_public=is_public)
        SearchCache.invalidate_all_products()

        log_audit(
            user=request.user, action=AuditLog.Action.UPDATE,
            model_name='Produit', object_id='BULK',
            description=f"Mise à jour groupée de la visibilité publique : {updated_count} produit(s) → {'public' if is_public else 'privé'}",
            details={'ids': ids, 'is_public': is_public, 'updated_count': updated_count},
            request=request
        )
        return Response({
            'status': 'success',
            'updated_count': updated_count,
            'message': f"{updated_count} produits mis à jour."
        })

    @action(detail=False, methods=['post'], url_path='bulk-categorize')
    def bulk_categorize(self, request):
        ids = request.data.get('ids', [])
        cat_type = request.data.get('category_type')
        cat_id = request.data.get('category_id')

        if not ids or not isinstance(ids, list):
            return Response({'detail': 'Liste d\'IDs invalide ou vide.'}, status=status.HTTP_400_BAD_REQUEST)

        valid_types = {
            'rayon': 'rayon_id',
            'forme': 'forme_id',
            'groupe': 'groupe_id'
        }

        if cat_type not in valid_types:
            return Response({'detail': f'Type de catégorie invalide. Valeurs possibles: {", ".join(valid_types.keys())}'}, status=status.HTTP_400_BAD_REQUEST)

        field_name = valid_types[cat_type]
        
        try:
            with transaction.atomic():
                updated_count = Produit.objects.filter(id__in=ids).update(**{field_name: cat_id})
                SearchCache.invalidate_all_products()
                
                log_audit(
                    user=request.user,
                    action=AuditLog.Action.UPDATE,
                    model_name='Produit',
                    object_id=0,
                    description=f"Mise à jour massive ({cat_type}) pour {updated_count} produits.",
                    details={'ids': ids, 'category_type': cat_type, 'category_id': cat_id},
                    request=request
                )

                return Response({
                    'status': 'success',
                    'updated_count': updated_count,
                    'message': f'{updated_count} produits mis à jour avec succès.'
                })
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=False, methods=['post'])
    def bulk_delete(self, request):
        validation_user, error_res = validate_sudo_mode(request, permission_attr='can_delete_product')
        if error_res:
            return error_res
        ids = request.data.get('ids', [])
        if not ids:
            return Response({'detail': 'Aucun ID fourni.'}, status=400)
            
        try:
            produits = Produit.objects.filter(id__in=ids)
            count = produits.count()
            
            with transaction.atomic():
                produits.update(is_active=False, deleted_at=timezone.now(), deleted_by=validation_user or request.user)

                # Optional: suffix name for Corbeille
                for p in produits:
                    suffix = " (Produit Supprimé)"
                    if suffix not in p.name:
                        p.name = f"{p.name}{suffix}"
                        p.save(update_fields=['name'])

                log_audit(
                    user=request.user,
                    action=AuditLog.Action.DELETE,
                    model_name='Produit',
                    object_id='BULK',
                    description=f"Suppression groupée (mise en corbeille) de {count} produits",
                    details={'ids': ids},
                    request=request
                )

            SearchCache.invalidate_all_products()
            
            return Response({
                'status': 'success',
                'deleted_count': count,
                'soft_deleted_count': count,
                'deleted_ids': [],
                'soft_deleted_ids': ids,
                'message': f'{count} produits mis en corbeille avec succès.'
            })
        except Exception as e:
            return Response({'error': str(e)}, status=500)
