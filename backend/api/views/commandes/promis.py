import io
import logging

from django.db import models, transaction
from django.http import HttpResponse
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ...audit_helpers import log_audit
from ...idempotency import idempotent_action
from ...models import (
    AuditLog,
    FactureProduit,
    FactureProduitAllocation,
    MouvementStock,
    Produit,
    Promis,
    StockLot,
    StockObligation,
)
from ...pagination import StandardResultsSetPagination
from ...search_mixins import MultiTermSearchMixin
from ...serializers import PromisSerializer
from ...sudo_utils import validate_sudo_mode
from ...services.realtime import notify_stock_changed
from ...services.stock_obligation_service import StockObligationService
from ...utils.validation import parse_id

logger = logging.getLogger(__name__)


class PromisViewSet(MultiTermSearchMixin, viewsets.ModelViewSet):
    """
    API endpoint for managing Promis (products promised to clients).
    """
    queryset = Promis.objects.filter(is_active=True).select_related('client', 'produit', 'facture', 'created_by')
    serializer_class = PromisSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination
    http_method_names = ['get', 'post', 'head', 'options']
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['status', 'client', 'produit']
    search_fields = ['client_name', 'client_phone', 'produit__name', 'notes']
    ordering_fields = ['date_promis', 'status']
    ordering = ['-date_promis']

    def _create_obligation(self, promis, quantity, location, user, stock_applied=True, facture_produit=None):
        obligation = StockObligationService.create_for_promis(
            promis,
            facture_produit=facture_produit,
            quantity=quantity,
            user=user,
            stock_applied=stock_applied,
            stock_location=location,
        )
        if facture_produit:
            FactureProduitAllocation.objects.create(
                facture_produit=facture_produit,
                stock_obligation=obligation,
                is_pending=True,
                quantity=quantity,
                cost_price=obligation.cost_price,
                selling_price=obligation.selling_price,
            )
        return obligation

    def _get_or_create_for_facture(self, validated_data):
        """
        Le SaleValidator a déjà créé les promis d'une vente. L'appel API reste
        idempotent pour éviter un doublon (ex. retry caisse/web/mobile).
        """
        facture_id = validated_data.get('facture').id if validated_data.get('facture') else None
        produit = validated_data.get('produit')
        produit_id = produit.id if produit else None
        if produit is not None and produit.is_service:
            raise ValueError(
                f"« {produit.name} » est un service : un service ne peut pas être mis en promis."
            )
        existing = Promis.objects.select_for_update().filter(
            facture_id=facture_id,
            produit_id=produit_id,
            status=Promis.Status.EN_ATTENTE,
            is_active=True,
        ).first()
        if existing:
            # Backfill idempotent : le promis a déjà été créé par le
            # SaleFinalizer — compléter les infos client si elles manquent.
            update_fields = []
            for field in ('client_name', 'client_phone', 'client'):
                incoming = validated_data.get(field)
                if incoming and not getattr(existing, field if field != 'client' else 'client_id'):
                    setattr(existing, field, incoming)
                    update_fields.append(field)
            if update_fields:
                existing.save(update_fields=update_fields)
            return existing, False

        promis = Promis.objects.create(**validated_data)
        if facture_id and produit_id:
            has_obligation = StockObligation.objects.filter(
                promis=promis,
                status=StockObligation.Status.EN_ATTENTE,
            ).exists()
            if not has_obligation:
                facture_produit = FactureProduit.objects.filter(
                    facture_id=facture_id,
                    produit_id=produit_id,
                ).order_by('id').first()
                # Compatibilité : un promis ajouté à une ancienne facture n'a pas
                # encore été sorti du stock à la validation. Il sera décrémenté
                # lors de sa résolution.
                self._create_obligation(
                    promis,
                    promis.quantite,
                    StockObligation.StockLocation.RAYON,
                    promis.created_by,
                    stock_applied=False,
                    facture_produit=facture_produit,
                )
        return promis, True

    def _reserve_stock_for_promis(self, promis):
        """Réserve le stock pour un promis créé hors facture."""
        if promis.quantite is None or promis.quantite <= 0:
            raise ValueError(
                f"Quantité de promis invalide ({promis.quantite}) : doit être strictement positive."
            )
        if not promis.produit_id:
            return

        produit = Produit.objects.select_for_update().get(pk=promis.produit_id)
        StockObligationService.reapply_pending_obligations([produit.id])
        produit.refresh_from_db(fields=['stock', 'stock_reserve'])
        if produit.use_lot_management:
            location = (
                StockObligation.StockLocation.RESERVE
                if produit.has_reserve_storage
                else StockObligation.StockLocation.RAYON
            )
            sellable_available = (
                produit.stock_reserve if produit.has_reserve_storage else produit.stock
            ) or 0
            if sellable_available < promis.quantite:
                raise ValueError(
                    f"Stock insuffisant pour réserver {promis.quantite} unité(s) de {produit.name}. "
                    f"Stock vendable disponible: {sellable_available}."
                )
            self._create_obligation(
                promis,
                promis.quantite,
                location,
                promis.created_by,
                stock_applied=True,
            )
            if produit.has_reserve_storage:
                produit.stock_reserve = (produit.stock_reserve or 0) - promis.quantite
            else:
                produit.stock -= promis.quantite
            produit.version += 1
            produit.save(update_fields=['stock', 'stock_reserve', 'version'])
            notify_stock_changed([produit.id])
            MouvementStock.objects.create(
                produit=produit,
                type_mouvement=MouvementStock.TypeMouvement.SORTIE,
                quantite=-promis.quantite,
                stock_apres=produit.total_stock,
                user=promis.created_by,
                description=f"Réservation promis #{promis.id} (Client: {promis.client_display})"
            )
            return

        rayon_disponible = max(0, produit.stock)
        reserve_disponible = max(0, produit.stock_reserve or 0)
        total_available = rayon_disponible + reserve_disponible
        if total_available < promis.quantite:
            raise ValueError(
                f"Stock insuffisant pour réserver {promis.quantite} unité(s) de {produit.name}. "
                f"Stock vendable total: {total_available}."
            )

        from_rayon = min(rayon_disponible, promis.quantite)
        from_reserve = promis.quantite - from_rayon
        if from_rayon > 0:
            self._create_obligation(
                promis, from_rayon,
                StockObligation.StockLocation.RAYON,
                promis.created_by,
                stock_applied=True,
            )
            produit.stock -= from_rayon
        if from_reserve > 0:
            self._create_obligation(
                promis, from_reserve,
                StockObligation.StockLocation.RESERVE,
                promis.created_by,
                stock_applied=True,
            )
            produit.stock_reserve = (produit.stock_reserve or 0) - from_reserve
        produit.version += 1
        produit.save(update_fields=['stock', 'stock_reserve', 'version'])
        notify_stock_changed([produit.id])

        MouvementStock.objects.create(
            produit=produit,
            type_mouvement=MouvementStock.TypeMouvement.SORTIE,
            quantite=-promis.quantite,
            stock_apres=produit.total_stock,
            user=promis.created_by,
            description=f"Réservation stock - Promis #{promis.id} (Client: {promis.client_display})"
        )

    @transaction.atomic
    def perform_create(self, serializer):
        validated_data = dict(serializer.validated_data)
        validated_data['created_by'] = self.request.user
        promis, created = self._get_or_create_for_facture(validated_data)
        if created and not promis.facture_id:
            self._reserve_stock_for_promis(promis)
        serializer.instance = promis
        if created:
            log_audit(
                user=self.request.user,
                action=AuditLog.Action.CREATE,
                model_name='Promis',
                object_id=promis.id,
                description=f"Création du promis #{promis.id} — {promis.produit.name if promis.produit else 'Produit'} x{promis.quantite} ({promis.client_display})",
                details={
                    'produit_id': promis.produit_id,
                    'quantite': promis.quantite,
                    'facture_id': promis.facture_id,
                    'stock_reserve': not promis.facture_id,
                },
                request=self.request,
            )
        return promis

    @idempotent_action
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            self.perform_create(serializer)
        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    @action(detail=False, methods=['post'])
    @transaction.atomic
    def bulk_create(self, request):
        """Crée plusieurs promis en une seule requête (réservation de stock par item)."""
        items = request.data if isinstance(request.data, list) else request.data.get('items')
        if not isinstance(items, list) or not items:
            return Response({'detail': "Une liste d'items est requise."}, status=status.HTTP_400_BAD_REQUEST)
        if len(items) > 200:
            return Response({'detail': 'Trop de promis (max 200).'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = self.get_serializer(data=items, many=True)
        serializer.is_valid(raise_exception=True)
        created = []
        try:
            for validated in serializer.validated_data:
                validated = dict(validated)
                validated['created_by'] = request.user
                promis, was_created = self._get_or_create_for_facture(validated)
                if was_created and not promis.facture_id:
                    self._reserve_stock_for_promis(promis)
                created.append(promis)
        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        log_audit(
            user=request.user,
            action=AuditLog.Action.CREATE,
            model_name='Promis',
            object_id='BULK',
            description=f"Création groupée de {len(created)} promis (stock réservé)",
            details={
                'ids': [p.id for p in created],
                'quantites': {str(p.id): p.quantite for p in created},
            },
            request=request,
        )
        return Response(self.get_serializer(created, many=True).data, status=status.HTTP_201_CREATED)

    @transaction.atomic
    def perform_destroy(self, instance):
        from django.utils import timezone
        # Tracé avant le soft-delete (quantité + client du promis supprimé)
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.DELETE,
            model_name='Promis',
            object_id=instance.id,
            description=f"Suppression du promis #{instance.id} — {instance.client_display}",
            details={
                'produit_id': instance.produit_id,
                'quantite': instance.quantite,
                'status': instance.status,
            },
            request=self.request,
        )
        instance.is_active = False
        instance.deleted_by = self.request.user
        instance.deleted_at = timezone.now()
        instance.save(update_fields=['is_active', 'deleted_by', 'deleted_at'])

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def delivrer(self, request, pk=None):
        """
        Marquer un promis comme délivré.
        """
        promis = self.get_object()
        
        if promis.status == Promis.Status.DELIVRE:
            return Response({'detail': 'Ce promis est déjà marqué comme délivré.'}, status=status.HTTP_400_BAD_REQUEST)
        
        if promis.status == Promis.Status.ANNULE:
            return Response({'detail': 'Impossible de délivrer un promis annulé.'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            StockObligationService.resolve_for_promis(promis, user=request.user)
        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)

        notify_stock_changed([promis.produit_id])
        promis.refresh_from_db()
        log_audit(
            user=request.user,
            action=AuditLog.Action.UPDATE,
            model_name='Promis',
            object_id=promis.id,
            description=f"Promis #{promis.id} délivré — {promis.client_display}",
            details={
                'produit_id': promis.produit_id,
                'quantite': promis.quantite,
            },
            request=request,
        )
        return Response({
            'detail': f'Promis #{promis.id} marqué comme délivré.',
            'promis': PromisSerializer(promis).data
        })

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def annuler_et_reintegrer(self, request, pk=None):
        """
        Annuler un promis et réintégrer le stock.
        Crée un mouvement de stock de type RETOUR (affiché en vert dans les stats).
        """
        validation_user, error_res = validate_sudo_mode(request, permission_attr='can_cancel_promis')
        if error_res:
            return error_res
        # parse_id lève ValidationError (400) : pk='abc' lèverait ValueError
        # dans le filtre ORM → 500. DoesNotExist → 404 explicite.
        try:
            promis = Promis.objects.select_for_update().get(pk=parse_id(pk, field='pk'))
        except Promis.DoesNotExist:
            return Response({'detail': 'Promis introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        if promis.status == Promis.Status.ANNULE:
            return Response({'detail': 'Ce promis est déjà annulé.'}, status=status.HTTP_400_BAD_REQUEST)

        if promis.status == Promis.Status.PRET:
            return Response({'detail': 'Impossible d\'annuler un promis prêt à retirer — le stock de couverture est déjà consommé. Utilisez le flux avoir/remboursement.'}, status=status.HTTP_400_BAD_REQUEST)

        if promis.status == Promis.Status.DELIVRE:
            return Response({'detail': 'Impossible d\'annuler un promis déjà délivré.'}, status=status.HTTP_400_BAD_REQUEST)

        # 1. Annuler les obligations restantes et réintégrer leur effet stock
        produit = Produit.objects.select_for_update().get(pk=promis.produit_id) if promis.produit_id else None
        stock_reintegre = StockObligationService.cancel_for_promis(promis, user=request.user)
        if produit:
            produit.refresh_from_db(fields=['stock', 'stock_reserve'])

        # 2. Mouvement de traçabilité
        final_stock = produit.total_stock if produit else 0
        MouvementStock.objects.create(
            produit=produit,
            type_mouvement=(
                MouvementStock.TypeMouvement.RETOUR
                if stock_reintegre > 0
                else MouvementStock.TypeMouvement.AJUSTEMENT
            ),
            quantite=stock_reintegre,
            stock_apres=final_stock,
            user=request.user,
            description=f"Annulation promis #{promis.id} (Client: {promis.client_display})"
        )

        # 3. Mettre à jour le statut du promis
        promis.status = Promis.Status.ANNULE
        promis.notes = f"{promis.notes}\n[Annulé le {timezone.now().strftime('%d/%m/%Y %H:%M')} par {request.user.username}]".strip()
        promis.save(update_fields=['status', 'notes'])

        notify_stock_changed([promis.produit_id])
        log_audit(
            user=request.user,
            action=AuditLog.Action.STOCK_ADJUST,
            model_name='Promis',
            object_id=promis.id,
            description=f"Annulation du promis #{promis.id} — réintégration de {stock_reintegre} unité(s) en stock",
            details={
                'produit_id': promis.produit_id,
                'produit_nom': produit.name if produit else None,
                'quantite_reintegree': stock_reintegre,
                'client': promis.client_display,
            },
            request=request,
        )
        return Response({
            'detail': f'Promis #{promis.id} annulé. {stock_reintegre} unité(s) réintégrée(s) au stock de {produit.name if produit else "Produit inconnu"}.',
            'promis': PromisSerializer(promis).data,
            'nouveau_stock': final_stock
        })

    @action(detail=False, methods=['post'])
    @transaction.atomic
    def bulk_delivrer(self, request):
        """
        Marquer plusieurs promis comme délivrés.
        Payload: { "ids": [1, 2, 3] }
        """
        ids = request.data.get('ids', [])
        if not ids:
            return Response({'detail': 'Aucun ID fourni.'}, status=status.HTTP_400_BAD_REQUEST)
        
        promis_list = list(Promis.objects.select_for_update().filter(
            id__in=ids,
            status__in=(Promis.Status.EN_ATTENTE, Promis.Status.PRET),
        ).order_by('id'))
        count = len(promis_list)

        if count == 0:
            return Response({'detail': 'Aucun promis en attente trouvé.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            for promis in promis_list:
                StockObligationService.resolve_for_promis(promis, user=request.user)
        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)

        notify_stock_changed(promis.produit_id for promis in promis_list)
        log_audit(
            user=request.user,
            action=AuditLog.Action.UPDATE,
            model_name='Promis',
            object_id='BULK',
            description=f"Livraison groupée de {count} promis",
            details={'ids': [p.id for p in promis_list], 'count': count},
            request=request,
        )
        return Response({
            'detail': f'{count} promis marqué(s) comme délivré(s).',
            'count': count
        })

    @action(detail=True, methods=['post'])
    def client_informe(self, request, pk=None):
        """
        Marque que le client a été informé que son produit est arrivé.
        Traçabilité uniquement — le promis reste PRET jusqu'au retrait.
        """
        promis = self.get_object()
        if promis.status != Promis.Status.PRET:
            return Response(
                {'detail': "Ce promis n'est pas prêt à retirer."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        promis.client_informe_par = request.user
        promis.client_informe_le = timezone.now()
        promis.save(update_fields=['client_informe_par', 'client_informe_le'])
        log_audit(
            user=request.user,
            action=AuditLog.Action.UPDATE,
            model_name='Promis',
            object_id=promis.id,
            description=f"Client informé pour le promis #{promis.id} — {promis.client_display}",
            details={'produit_id': promis.produit_id},
            request=request,
        )
        return Response({'promis': PromisSerializer(promis).data})

    @action(detail=False, methods=['post'])
    @transaction.atomic
    def bulk_annuler(self, request):
        """
        Annuler plusieurs promis et réintégrer le stock.
        Payload: { "ids": [1, 2, 3] }
        """
        validation_user, error_res = validate_sudo_mode(request, permission_attr='can_cancel_promis')
        if error_res:
            return error_res
        ids = request.data.get('ids', [])
        if not ids:
            return Response({'detail': 'Aucun ID fourni.'}, status=status.HTTP_400_BAD_REQUEST)

        promis_list = list(Promis.objects.filter(
            id__in=ids,
            status=Promis.Status.EN_ATTENTE
        ).select_for_update())

        count = len(promis_list)
        if count == 0:
            return Response({'detail': 'Aucun promis en attente trouvé.'}, status=status.HTTP_400_BAD_REQUEST)

        # Lock products in deterministic order to avoid deadlocks
        product_ids = sorted({promis.produit_id for promis in promis_list if promis.produit_id})
        locked_products = {p.id: p for p in Produit.objects.filter(id__in=product_ids).select_for_update().order_by('id')} if product_ids else {}

        reintegrated = []
        mouvements_to_create = []

        for promis in promis_list:
            produit = locked_products.get(promis.produit_id) if promis.produit_id else None
            stock_reintegre = StockObligationService.cancel_for_promis(promis, user=request.user)
            if produit:
                produit.refresh_from_db(fields=['stock', 'stock_reserve'])

            mouvements_to_create.append(MouvementStock(
                produit=produit,
                type_mouvement=(
                    MouvementStock.TypeMouvement.RETOUR
                    if stock_reintegre > 0
                    else MouvementStock.TypeMouvement.AJUSTEMENT
                ),
                quantite=stock_reintegre,
                stock_apres=produit.total_stock if produit else 0,
                user=request.user,
                description=f"Annulation promis #{promis.id} (Client: {promis.client_display})"
            ))

            reintegrated.append({
                'id': promis.id,
                'produit': produit.name if produit else 'Produit inconnu',
                'quantite': stock_reintegre
            })

        # Bulk create mouvements (1 query instead of N)
        if mouvements_to_create:
            MouvementStock.objects.bulk_create(mouvements_to_create, batch_size=100)

        # Bulk update status
        Promis.objects.filter(id__in=ids).update(
            status=Promis.Status.ANNULE,
            notes=models.F('notes')  # Can't easily append in bulk, so just mark as cancelled
        )

        notify_stock_changed(product_ids)
        log_audit(
            user=request.user,
            action=AuditLog.Action.STOCK_ADJUST,
            model_name='Promis',
            object_id='BULK',
            description=f"Annulation groupée de {count} promis — réintégration du stock",
            details={
                'ids': [p.id for p in promis_list],
                'count': count,
                'reintegrated': reintegrated,
            },
            request=request,
        )
        return Response({
            'detail': f'{count} promis annulé(s) et stock réintégré.',
            'count': count,
            'reintegrated': reintegrated
        })

    @action(detail=True, methods=['get'])
    def imprimer_ticket(self, request, pk=None):
        """
        Génère un ticket PDF 80mm x 80mm en double (pharmacie + client).
        """
        from ...utils_doclang import T, format_doc_date, get_document_language, promis_status_label

        lang = get_document_language()
        promis = self.get_object()
        
        # Taille ticket 80mm x 80mm (environ 227 x 227 points)
        ticket_width = 227
        ticket_height = 227
        
        buffer = io.BytesIO()
        from reportlab.pdfgen import canvas as pdf_canvas
        c = pdf_canvas.Canvas(buffer, pagesize=(ticket_width, ticket_height * 2 + 20))
        
        def draw_ticket(y_offset, title):
            # Titre
            c.setFont("Helvetica-Bold", 10)
            c.drawCentredString(ticket_width / 2, y_offset + ticket_height - 15, T(lang, 'prm_ticket_title'))
            c.setFont("Helvetica", 8)
            c.drawCentredString(ticket_width / 2, y_offset + ticket_height - 28, f"({title})")

            # Ligne séparatrice
            c.line(10, y_offset + ticket_height - 35, ticket_width - 10, y_offset + ticket_height - 35)

            # Date
            c.setFont("Helvetica", 8)
            date_str = format_doc_date(promis.date_promis, lang, with_time=True)
            c.drawString(10, y_offset + ticket_height - 50, f"{T(lang, 'col_date')}: {date_str}")
            c.drawRightString(ticket_width - 10, y_offset + ticket_height - 50, f"N° {promis.id}")

            # Client
            c.setFont("Helvetica-Bold", 9)
            c.drawString(10, y_offset + ticket_height - 70, T(lang, 'prm_client'))
            c.setFont("Helvetica", 9)
            client_name = promis.client_display[:25] if len(promis.client_display) > 25 else promis.client_display
            c.drawString(50, y_offset + ticket_height - 70, client_name)

            # Téléphone
            c.setFont("Helvetica", 8)
            phone = promis.client_phone_display or "N/A"
            c.drawString(10, y_offset + ticket_height - 85, T(lang, 'prm_tel', v=phone))

            # Ligne séparatrice
            c.line(10, y_offset + ticket_height - 95, ticket_width - 10, y_offset + ticket_height - 95)

            # Produit
            c.setFont("Helvetica-Bold", 9)
            c.drawString(10, y_offset + ticket_height - 110, T(lang, 'prm_produit'))

            c.setFont("Helvetica", 9)
            produit_name = promis.produit.name[:30] if len(promis.produit.name) > 30 else promis.produit.name
            c.drawString(10, y_offset + ticket_height - 125, produit_name)

            # Quantité
            c.setFont("Helvetica-Bold", 12)
            c.drawCentredString(ticket_width / 2, y_offset + ticket_height - 150, T(lang, 'prm_quantite', n=promis.quantite))

            # Ligne séparatrice
            c.line(10, y_offset + ticket_height - 165, ticket_width - 10, y_offset + ticket_height - 165)

            # Message
            c.setFont("Helvetica-Oblique", 7)
            c.drawCentredString(ticket_width / 2, y_offset + ticket_height - 180, T(lang, 'prm_keep1'))
            c.drawCentredString(ticket_width / 2, y_offset + ticket_height - 190, T(lang, 'prm_keep2'))

            # Statut
            c.setFont("Helvetica-Bold", 8)
            c.drawCentredString(ticket_width / 2, y_offset + ticket_height - 210, T(lang, 'prm_statut', s=promis_status_label(promis, lang)))

            # Cadre
            c.rect(5, y_offset + 5, ticket_width - 10, ticket_height - 10)

        # Dessiner le ticket pharmacie (en haut)
        draw_ticket(ticket_height + 10, T(lang, 'prm_copy_pharmacy'))

        # Ligne de découpe
        c.setDash(3, 3)
        c.line(0, ticket_height + 5, ticket_width, ticket_height + 5)
        c.setDash()
        c.setFont("Helvetica", 6)
        c.drawCentredString(ticket_width / 2, ticket_height + 7, T(lang, 'prm_cut'))

        # Dessiner le ticket client (en bas)
        draw_ticket(0, T(lang, 'prm_copy_client'))
        
        c.showPage()
        c.save()

        buffer.seek(0)
        log_audit(
            user=request.user,
            action=AuditLog.Action.EXPORT,
            model_name='Promis',
            object_id=promis.id,
            description=f"Export PDF ticket promis #{promis.id} — {promis.client_display}",
            details={'client': promis.client_display},
            request=request,
        )
        response = HttpResponse(buffer, content_type='application/pdf')
        response['Content-Disposition'] = f'inline; filename="ticket_promis_{promis.id}.pdf"'
        return response

    @action(detail=False, methods=['post'])
    def imprimer_ticket_groupe(self, request):
        """
        Génère un ticket unique pour une liste de Promis.
        Attend un payload JSON: { "ids": [1, 2, 3] }
        """
        from ...utils_doclang import T, format_doc_date, get_document_language

        lang = get_document_language()
        promis_ids = request.data.get('ids', [])
        if not promis_ids:
            return Response({'detail': 'Aucun ID fourni.'}, status=status.HTTP_400_BAD_REQUEST)

        promis_list = Promis.objects.filter(id__in=promis_ids).select_related('client', 'produit', 'facture')
        if not promis_list.exists():
            return Response({'detail': 'Aucun Promis trouvé.'}, status=status.HTTP_404_NOT_FOUND)

        # On suppose que tous les promis sont pour le même client
        first_promis = promis_list.first()
        client = first_promis.client
        client_name = first_promis.client_name or (client.name if client else T(lang, 'client_inconnu'))
        client_phone = first_promis.client_phone or (client.phone if client else "")

        # Génération du PDF (Ticket 80mm)
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import mm
        from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
        from reportlab.platypus import (
            Paragraph,
            SimpleDocTemplate,
            Spacer,
            Table,
            TableStyle,
        )
        
        # Dimensions 80mm
        ticket_width = 80 * mm
        ticket_height = 200 * mm 
        
        response = HttpResponse(content_type='application/pdf')
        response['Content-Disposition'] = f'inline; filename="ticket_promis_groupe_{first_promis.id}.pdf"'

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=(ticket_width, ticket_height),
                                rightMargin=2*mm, leftMargin=2*mm,
                                topMargin=2*mm, bottomMargin=2*mm)

        styles = getSampleStyleSheet()
        style_normal = styles["Normal"]
        style_center = ParagraphStyle('Center', parent=styles['Normal'], alignment=1) # 1=Center

        elements = []

        # En-tête
        elements.append(Paragraph("<b>Djadeu Pharmacy</b>", style_center))
        elements.append(Paragraph(T(lang, 'prm_group_title'), style_center))
        elements.append(Spacer(1, 2*mm))

        elements.append(Paragraph(f"{T(lang, 'col_client')}: {client_name}", style_normal))
        if client_phone:
            elements.append(Paragraph(T(lang, 'prm_tel', v=client_phone), style_normal))

        elements.append(Paragraph(f"{T(lang, 'col_date')}: {format_doc_date(first_promis.date_promis, lang, with_time=True)}", style_normal))
        elements.append(Spacer(1, 2*mm))

        # Tableau des produits promis
        data = [[T(lang, 'col_produit'), T(lang, 'col_qte')]]
        for promis in promis_list:
            data.append([
                Paragraph(promis.produit.name, style_normal),
                str(promis.quantite)
            ])

        table = Table(data, colWidths=[55*mm, 15*mm])
        table.setStyle(TableStyle([
            ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('ALIGN', (1, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ]))
        elements.append(table)

        elements.append(Spacer(1, 5*mm))
        elements.append(Paragraph(T(lang, 'prm_keep_group'), style_center))
        
        doc.build(elements)
        pdf = buffer.getvalue()
        buffer.close()
        response.write(pdf)
        log_audit(
            user=request.user,
            action=AuditLog.Action.EXPORT,
            model_name='Promis',
            object_id='BULK',
            description=f"Export PDF ticket groupé de {len(promis_ids)} promis — {client_name}",
            details={'ids': promis_ids, 'client': client_name},
            request=request,
        )
        return response

    @action(detail=False, methods=['get'])
    def disponibles(self, request):
        """
        Retourne les promis en attente dont le produit est maintenant disponible en stock.
        Utile pour les alertes Dashboard et la page Promis.
        """
        # Promis en attente avec suffisamment de stock physique pour le reste dû.
        promis_disponibles = Promis.objects.filter(
            status=Promis.Status.EN_ATTENTE,
            is_active=True,
            produit__isnull=False,
        ).select_related('client', 'produit', 'facture').order_by('-date_promis')

        # Sérialiser
        data = []
        for p in promis_disponibles:
            reste = p.quantite_restante
            produit = p.produit
            if reste <= 0 or not produit:
                continue
            if produit.use_lot_management:
                lot_field = 'quantity_reserved' if produit.has_reserve_storage else 'quantity_remaining'
                stock_physique = StockLot.objects.filter(produit=produit).aggregate(
                    total=models.Sum(lot_field)
                )['total'] or 0
            else:
                location = (
                    StockObligation.StockLocation.RESERVE
                    if produit.has_reserve_storage
                    else StockObligation.StockLocation.RAYON
                )
                accounting_stock = (
                    produit.stock_reserve if produit.has_reserve_storage else produit.stock
                ) or 0
                stock_physique = accounting_stock + StockObligationService.pending_quantity(
                    produit.id, location=location, stock_applied=True
                )
            if stock_physique < reste:
                continue

            data.append({
                'id': p.id,
                'client': p.client_display,
                'client_phone': p.client_phone_display,
                'produit_id': produit.id,
                'produit_nom': produit.name,
                'quantite': reste,
                'stock_actuel': stock_physique,
                'date_promis': p.date_promis.isoformat(),
                'jours_attente': (timezone.now() - p.date_promis).days
            })
        
        return Response({
            'count': len(data),
            'promis_disponibles': data
        })
