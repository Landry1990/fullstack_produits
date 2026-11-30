from django.db import transaction
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ..audit_helpers import log_audit
from ..idempotency import idempotent_action
from ..models import AuditLog, PaiementFournisseur
from ..utils.validation import parse_date_param, parse_id
from ..pagination import StandardResultsSetPagination
from ..serializers import PaiementFournisseurSerializer


class PaiementFournisseurViewSet(viewsets.ModelViewSet):
    """API endpoint for supplier payments."""
    queryset = PaiementFournisseur.objects.all().select_related('fournisseur', 'commande', 'created_by')
    serializer_class = PaiementFournisseurSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination
    http_method_names = ['get', 'post', 'delete', 'head', 'options']
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['fournisseur', 'commande', 'mode_paiement']
    search_fields = ['reference', 'fournisseur__name', 'notes']
    ordering_fields = ['date_paiement', 'created_at', 'montant']
    ordering = ['-date_paiement', '-created_at']

    def get_queryset(self):
        queryset = super().get_queryset()
        # Date invalide → 400 au lieu d'une chaîne brute en filtre (500 ou filtre incohérent)
        date_debut = parse_date_param(self.request.query_params.get('date_debut'), field='date_debut')
        date_fin = parse_date_param(self.request.query_params.get('date_fin'), field='date_fin')
        if date_debut:
            queryset = queryset.filter(date_paiement__gte=date_debut)
        if date_fin:
            queryset = queryset.filter(date_paiement__lte=date_fin)
        return queryset

    @idempotent_action
    @transaction.atomic
    def create(self, request, *args, **kwargs):
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        paiement = serializer.save(created_by=self.request.user)
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.CREATE,
            model_name='PaiementFournisseur',
            object_id=paiement.pk,
            description=f"Création paiement fournisseur #{paiement.pk} — {paiement.montant} ({paiement.mode_paiement})",
            details={
                'montant': str(paiement.montant),
                'mode_paiement': paiement.mode_paiement,
                'fournisseur_id': paiement.fournisseur_id,
                'reference': paiement.reference,
            },
            request=self.request,
        )

    @action(detail=False, methods=['get'])
    def par_fournisseur(self, request):
        """Récupère les paiements d'un fournisseur spécifique."""
        fournisseur_id = request.query_params.get('fournisseur_id')
        if not fournisseur_id:
            return Response({"error": "fournisseur_id est requis"}, status=status.HTTP_400_BAD_REQUEST)
        fournisseur_id = parse_id(fournisseur_id, field='fournisseur_id')

        paiements = self.queryset.filter(fournisseur_id=fournisseur_id)
        serializer = self.get_serializer(paiements, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def totaux(self, request):
        """
        Retourne le total des paiements correspondant aux filtres actifs
        (fournisseur, mode_paiement, dates, search) indépendamment de la pagination.
        """
        from decimal import Decimal

        from django.db.models import Count, DecimalField, F, Sum, Value
        from django.db.models.functions import Coalesce

        qs = self.filter_queryset(self.get_queryset())
        totals = qs.aggregate(
            total_montant=Coalesce(Sum('montant'), Value(Decimal('0'), output_field=DecimalField())),
            total_precompte=Coalesce(
                Sum(F('montant') * F('fournisseur__taux_precompte') / Value(Decimal('100'))),
                Value(Decimal('0'), output_field=DecimalField()),
            ),
            count=Count('id'),
        )
        return Response({
            'total_montant': float(totals['total_montant']),
            'total_precompte': float(totals['total_precompte']),
            'count': totals['count'],
        })

    @action(detail=False, methods=['get'])
    def recap_journalier(self, request):
        """
        Génère un récapitulatif des paiements par date et fournisseur.
        """
        date_debut = parse_date_param(request.query_params.get('date_debut'), field='date_debut')
        date_fin = parse_date_param(request.query_params.get('date_fin'), field='date_fin')

        query = PaiementFournisseur.objects.all().select_related('fournisseur')
        
        if date_debut:
            query = query.filter(date_paiement__gte=date_debut)
        if date_fin:
            query = query.filter(date_paiement__lte=date_fin)
            
        from decimal import Decimal

        from django.db.models import F, Sum, Value
        from django.db.models.functions import TruncDate

        recap = query.annotate(
            jour=TruncDate('date_paiement')
        ).values(
            'jour', 'fournisseur__name', 'mode_paiement', 'reference'
        ).annotate(
            total_montant=Sum('montant'),
            total_precompte=Sum(F('montant') * F('fournisseur__taux_precompte') / Value(Decimal('100'))),
        ).order_by('-jour', 'fournisseur__name')

        data = []
        for item in recap:
            data.append({
                'date': item['jour'],
                'fournisseur': item['fournisseur__name'],
                'mode_paiement': item['mode_paiement'],
                'reference': item['reference'] or '-',
                'total_montant': item['total_montant'],
                'total_precompte': item['total_precompte']
            })

        return Response(data)

    @transaction.atomic
    def perform_update(self, serializer):
        paiement = serializer.save()
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.UPDATE,
            model_name='PaiementFournisseur',
            object_id=paiement.pk,
            description=f"Modification paiement fournisseur #{paiement.pk} — {paiement.montant} ({paiement.mode_paiement})",
            details={
                'montant': str(paiement.montant),
                'mode_paiement': paiement.mode_paiement,
                'fournisseur_id': paiement.fournisseur_id,
                'fields': sorted(serializer.validated_data.keys()),
            },
            request=self.request,
        )

    @transaction.atomic
    def perform_destroy(self, instance):
        # Tracé AVANT suppression : un paiement supprimé = mouvement d'argent perdu
        log_audit(
            user=self.request.user,
            action=AuditLog.Action.DELETE,
            model_name='PaiementFournisseur',
            object_id=instance.pk,
            description=f"Suppression paiement fournisseur #{instance.pk} — {instance.montant} ({instance.mode_paiement})",
            details={
                'montant': str(instance.montant),
                'mode_paiement': instance.mode_paiement,
                'fournisseur_id': instance.fournisseur_id,
                'reference': instance.reference,
            },
            request=self.request,
        )
        instance.delete()
