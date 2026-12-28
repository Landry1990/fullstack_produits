"""
Serializers pour l'inventaire, les avoirs, et les mouvements de stock.
"""
from django.db.models import Sum
from rest_framework import serializers

from ..models import (
    Avoir,
    HistoriqueTransformation,
    Inventaire,
    LigneAvoir,
    LigneInventaire,
    MouvementStock,
    RelationTransformation,
    StockAdjustment,
    StockObligation,
)


class LigneInventaireSerializer(serializers.ModelSerializer):
    produit_nom = serializers.SerializerMethodField()
    produit_cip = serializers.CharField(source='produit.cip1', read_only=True)
    produit_rayon = serializers.CharField(source='produit.rayon.name', read_only=True)
    produit_forme = serializers.CharField(source='produit.forme.nom', read_only=True, allow_null=True)
    produit_description = serializers.CharField(source='produit.description', read_only=True)
    produit_cost_price = serializers.DecimalField(source='produit.cost_price', max_digits=10, decimal_places=2, read_only=True)
    produit_pmp = serializers.DecimalField(source='produit.pmp', max_digits=10, decimal_places=2, read_only=True)

    # Champs pour la gestion des lots
    lot_numero = serializers.CharField(source='stock_lot.lot', read_only=True, allow_null=True)
    lot_expiration = serializers.DateField(source='stock_lot.date_expiration', read_only=True, allow_null=True)
    lot_quantity_remaining = serializers.IntegerField(source='stock_lot.quantity_remaining', read_only=True, allow_null=True)

    # Obligations de stock en attente (dette persistée après comptage physique)
    pending_promis = serializers.SerializerMethodField()
    pending_force = serializers.SerializerMethodField()

    class Meta:
        model = LigneInventaire
        fields = '__all__'
        # is_counted est posé côté serveur (True dès qu'une quantité est
        # écrite) — jamais accepté depuis le payload client.
        read_only_fields = ['is_counted']

    def validate_quantite_physique(self, value):
        if value is None or value < 0:
            raise serializers.ValidationError("La quantité physique ne peut pas être négative.")
        return value

    def get_produit_nom(self, obj):
        return obj.produit.name if obj.produit else obj.produit_nom

    def get_pending_promis(self, obj):
        return self._pending_obligations(obj, StockObligation.TypeObligation.PROMIS)

    def get_pending_force(self, obj):
        return self._pending_obligations(obj, StockObligation.TypeObligation.FORCE)

    def _pending_obligations(self, obj, obligation_type):
        if not obj.produit_id:
            return 0
        obligations_map = self._get_obligations_map(obj.produit_id)
        return obligations_map.get(obj.produit_id, {}).get(obligation_type, 0)

    def _get_obligations_map(self, produit_id):
        parent = self.parent
        if isinstance(parent, serializers.ListSerializer) and parent.instance is not None:
            obligations_map = getattr(parent, '_obligations_map', None)
            if obligations_map is None:
                produit_ids = [ligne.produit_id for ligne in parent.instance if ligne.produit_id]
                obligations_map = self._aggregate_obligations(produit_ids)
                parent._obligations_map = obligations_map
            return obligations_map
        return self._aggregate_obligations([produit_id])

    @staticmethod
    def _aggregate_obligations(produit_ids):
        rows = (
            StockObligation.objects
            .filter(
                produit_id__in=produit_ids,
                status=StockObligation.Status.EN_ATTENTE,
                quantity_remaining__gt=0,
            )
            .values('produit_id', 'type')
            .annotate(total=Sum('quantity_remaining'))
        )
        obligations_map = {}
        for row in rows:
            obligations_map.setdefault(row['produit_id'], {})[row['type']] = row['total']
        return obligations_map


class LigneInventaireUpdateSerializer(LigneInventaireSerializer):
    """Mise à jour d'une ligne d'inventaire : seule la quantité physique est modifiable."""

    class Meta(LigneInventaireSerializer.Meta):
        read_only_fields = [
            'inventaire', 'produit', 'produit_nom', 'stock_lot',
            'stock_theorique', 'ecart', 'pmp_snapshot'
        ]


class InventaireSerializer(serializers.ModelSerializer):
    lignes = LigneInventaireSerializer(many=True, read_only=True)
    created_by_name = serializers.CharField(source='created_by.username', read_only=True)

    total_valeur_theorique = serializers.SerializerMethodField()
    total_valeur_physique = serializers.SerializerMethodField()
    total_ecart_valeur = serializers.SerializerMethodField()

    class Meta:
        model = Inventaire
        fields = '__all__'
        read_only_fields = [
            'is_active', 'created_at', 'updated_at', 'reference', 'status',
            'validated_by', 'version', 'created_by', 'deleted_by', 'deleted_at'
        ]

    def validate_blind_counting(self, value):
        if self.instance and value != self.instance.blind_counting:
            raise serializers.ValidationError(
                "Le mode de comptage est fixé à la création de l'inventaire."
            )
        request = self.context.get('request')
        if value and (not request or request.query_params.get('inventory_client') not in ('pda-v1', 'web-v1')):
            raise serializers.ValidationError(
                "Mettez à jour l'application pour utiliser le comptage à l'aveugle."
            )
        return value

    def get_total_valeur_theorique(self, obj):
        return sum(
            (ligne.stock_theorique * (ligne.produit.pmp or ligne.produit.cost_price or 0))
            for ligne in obj.lignes.all()
        )

    def get_total_valeur_physique(self, obj):
        return sum(
            (ligne.quantite_physique * (ligne.produit.pmp or ligne.produit.cost_price or 0))
            for ligne in obj.lignes.all()
        )

    def get_total_ecart_valeur(self, obj):
        return sum(
            (ligne.ecart * (ligne.produit.pmp or ligne.produit.cost_price or 0))
            for ligne in obj.lignes.all()
        )


class LigneAvoirSerializer(serializers.ModelSerializer):
    produit_nom = serializers.SerializerMethodField()
    produit_cip = serializers.CharField(source='produit.cip1', read_only=True)
    total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    lot_numero = serializers.CharField(source='stock_lot.lot', read_only=True, allow_null=True)
    lot_expiration = serializers.DateField(source='stock_lot.date_expiration', read_only=True, allow_null=True)
    lot_quantity_remaining = serializers.IntegerField(source='stock_lot.quantity_remaining', read_only=True, allow_null=True)

    class Meta:
        model = LigneAvoir
        fields = '__all__'
        read_only_fields = ['total']

    def validate_quantity(self, value):
        if value is None or value <= 0:
            raise serializers.ValidationError("La quantité doit être un entier strictement positif.")
        return value

    def get_produit_nom(self, obj):
        return obj.produit.name if obj.produit else obj.produit_nom


class LigneAvoirUpdateSerializer(LigneAvoirSerializer):
    """Mise à jour d'une ligne d'avoir : seule la clôture administrative est modifiable."""

    class Meta(LigneAvoirSerializer.Meta):
        read_only_fields = [
            'avoir', 'produit', 'produit_nom', 'stock_lot', 'quantity',
            'price', 'lot', 'date_expiration', 'motif', 'total'
        ]


class AvoirSerializer(serializers.ModelSerializer):
    produits = LigneAvoirSerializer(many=True, read_only=True)
    fournisseur_name = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()
    validated_by_name = serializers.SerializerMethodField()
    total_ht = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    type_avoir_display = serializers.CharField(source='get_type_avoir_display', read_only=True)

    class Meta:
        model = Avoir
        fields = '__all__'
        read_only_fields = [
            'numero', 'date', 'created_at', 'updated_at', 'total_ht',
            'status', 'validated_by', 'created_by',
            'stock_decharge', 'stock_decharge_at', 'stock_decharge_by',
            'is_active', 'deleted_by', 'deleted_at'
        ]

    def get_fournisseur_name(self, obj):
        return obj.fournisseur.name if obj.fournisseur else obj.fournisseur_nom

    def get_created_by_name(self, obj):
        if obj.created_by:
            return obj.created_by.get_full_name() or obj.created_by.username
        return ''

    def get_validated_by_name(self, obj):
        if obj.validated_by:
            return obj.validated_by.get_full_name() or obj.validated_by.username
        return ''


class MouvementStockSerializer(serializers.ModelSerializer):
    user_nom = serializers.CharField(source='user.username', read_only=True)
    produit_nom = serializers.SerializerMethodField()

    class Meta:
        model = MouvementStock
        fields = '__all__'

    def get_produit_nom(self, obj):
        return obj.produit.name if obj.produit else obj.produit_nom


class StockAdjustmentSerializer(serializers.ModelSerializer):
    """Serializer pour les ajustements de stock avec traçabilité"""
    user_name = serializers.SerializerMethodField()
    username = serializers.CharField(source='user.username', read_only=True)
    produit_name = serializers.SerializerMethodField()
    produit_cip = serializers.CharField(source='produit.cip1', read_only=True)
    reason_type_display = serializers.SerializerMethodField()
    lot_id = serializers.IntegerField(source='stock_lot.id', read_only=True, allow_null=True)
    lot_number = serializers.CharField(source='stock_lot.lot', read_only=True, allow_null=True)
    lot_expiration = serializers.DateField(source='stock_lot.date_expiration', read_only=True, allow_null=True)
    lot_quantity_remaining = serializers.IntegerField(source='stock_lot.quantity_remaining', read_only=True, allow_null=True)
    valorisation = serializers.SerializerMethodField()
    restored = serializers.BooleanField(read_only=True, default=False)

    class Meta:
        model = StockAdjustment
        fields = [
            'id', 'produit', 'produit_name', 'produit_cip',
            'stock_lot', 'lot_id', 'lot_number', 'lot_expiration', 'lot_quantity_remaining',
            'user', 'user_name', 'username',
            'quantity_before', 'quantity_after', 'quantity_change',
            'reserve_before', 'reserve_after', 'reserve_change',
            'valorisation',
            'reason_type', 'reason_type_display', 'reason_detail', 'restored',
            'created_at'
        ]
        read_only_fields = ['id', 'user', 'created_at', 'quantity_change']

    def get_reason_type_display(self, obj):
        # Essayer d'abord les choix standards du modèle
        standard_label = dict(obj.ReasonType.choices).get(obj.reason_type)
        if standard_label:
            return standard_label

        # Sinon chercher dans les options de configuration.
        # Mémoïsation par code sur le serializer (partagé entre les lignes
        # quand many=True) — sinon 1 requête par ligne à motif custom (N+1).
        from ..models import ConfigurationOption
        cache = getattr(self, '_custom_reason_cache', None)
        if cache is None:
            cache = self._custom_reason_cache = {}
        if obj.reason_type not in cache:
            config_opt = ConfigurationOption.objects.filter(
                type=ConfigurationOption.Type.STOCK_ADJUSTMENT_REASON,
                code=obj.reason_type
            ).first()
            cache[obj.reason_type] = config_opt.label if config_opt else obj.reason_type

        return cache[obj.reason_type]

    def get_valorisation(self, obj):
        if obj.stock_lot:
            val = abs(obj.quantity_change) * (obj.stock_lot.price_cost or 0)
            return float(val)
        return 0

    def get_produit_name(self, obj):
        return obj.produit.name if obj.produit else obj.produit_nom

    def get_user_name(self, obj):
        if obj.user:
            full_name = f"{obj.user.first_name} {obj.user.last_name}".strip()
            return full_name or obj.user.username
        return ''


class RelationTransformationSerializer(serializers.ModelSerializer):
    produit_source_nom = serializers.CharField(source='produit_source.name', read_only=True)
    produit_destination_nom = serializers.CharField(source='produit_destination.name', read_only=True)
    produit_source_stock = serializers.IntegerField(source='produit_source.stock', read_only=True)
    produit_source_use_lot_management = serializers.BooleanField(
        source='produit_source.use_lot_management', read_only=True
    )

    class Meta:
        model = RelationTransformation
        fields = '__all__'

    def validate_ratio(self, value):
        if value is None or not value.is_finite() or value <= 0:
            raise serializers.ValidationError("Le ratio de transformation doit être strictement positif.")
        return value


class HistoriqueTransformationSerializer(serializers.ModelSerializer):
    user_nom = serializers.CharField(source='user.username', read_only=True)
    produit_source_nom = serializers.SerializerMethodField()
    produit_destination_nom = serializers.SerializerMethodField()

    class Meta:
        model = HistoriqueTransformation
        fields = '__all__'

    def get_produit_source_nom(self, obj):
        return obj.produit_source.name if obj.produit_source else obj.produit_source_nom

    def get_produit_destination_nom(self, obj):
        return obj.produit_destination.name if obj.produit_destination else obj.produit_destination_nom
