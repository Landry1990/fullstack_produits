"""
Billing-related models: Facture, FactureProduit, Caisse, etc.
"""
from decimal import ROUND_HALF_UP, Decimal
from typing import TYPE_CHECKING

from django.contrib.auth.models import User
from django.contrib.postgres.indexes import GinIndex
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models, transaction
from django.db.models import DecimalField, F, Q, Sum
from django.db.models.signals import post_delete, post_save, pre_save
from django.dispatch import receiver
from django.utils import timezone


class PosteCaisse(models.Model):
    """Représente une caisse physique (matériel)."""
    nom = models.CharField(max_length=100, unique=True)
    code = models.SlugField(max_length=50, unique=True, help_text="Code court pour identification (ex: CAISSE-01)")
    actif = models.BooleanField(
        default=True,
        help_text="False = caisse désactivée (masquée à l'ouverture, historique conservé)"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Caisse"
        verbose_name_plural = "Caisses"
        ordering = ['nom']

    def __str__(self):
        return self.nom


class PosteVente(models.Model):
    """Représente un point de vente. Peut être une définition (créée depuis les paramètres)
    ou une session active (quand un vendeur l'ouvre)."""
    nom = models.CharField(max_length=100, default='Point de vente', help_text="Nom du point de vente")
    caisse = models.ForeignKey(
        PosteCaisse, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='postes_vente'
    )
    vendeur = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='postes_vente'
    )
    fond_de_caisse = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True,
        validators=[MinValueValidator(Decimal('0'))],
        help_text="Fond de caisse initial saisi à l'ouverture"
    )
    date_ouverture = models.DateTimeField(null=True, blank=True)
    date_fermeture = models.DateTimeField(null=True, blank=True)
    montant_total_encaisse = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True,
        validators=[MinValueValidator(Decimal('0'))]
    )
    est_actif = models.BooleanField(default=False)
    mode_pos = models.BooleanField(
        default=False,
        help_text="True si ouvert depuis la Facturation (point de vente), "
                  "False si ouvert depuis la Caisse Centrale (caisse physique)"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Poste de Vente"
        verbose_name_plural = "Postes de Vente"
        ordering = ['-date_ouverture']
        indexes = [
            # Perf (migration 0262) — index créé en CONCURRENTLY
            models.Index(fields=['est_actif'], name='postevente_actif_idx'),
        ]
        constraints = [
            # Une seule session active par caisse physique : backstop DB à la
            # race check-then-act de PosteVenteViewSet.ouvrir (l'ouverture
            # verrouille aussi la ligne PosteCaisse).
            models.UniqueConstraint(
                fields=['caisse'],
                condition=Q(est_actif=True),
                name='unique_active_poste_par_caisse',
            ),
        ]

    def __str__(self):
        vendeur_nom = self.vendeur.get_full_name() or self.vendeur.username if self.vendeur else 'Non assigné'
        return f"{self.nom} — {vendeur_nom}"


class SessionCaisse(models.Model):
    """Session d'ouverture/fermeture d'un poste de caisse (obsolète, conservé pour historique)."""
    poste = models.ForeignKey(
        PosteCaisse, on_delete=models.CASCADE, related_name='sessions'
    )
    ouvert_par = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='sessions_caisses'
    )
    fond_de_caisse = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True,
        validators=[MinValueValidator(Decimal('0'))]
    )
    date_ouverture = models.DateTimeField(default=timezone.now)
    date_fermeture = models.DateTimeField(null=True, blank=True)
    montant_total_encaisse = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True,
        validators=[MinValueValidator(Decimal('0'))]
    )
    est_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Session de Caisse (historique)"
        verbose_name_plural = "Sessions de Caisse (historique)"
        ordering = ['-date_ouverture']
        managed = False

    def __str__(self):
        return f"Session {self.poste.nom} — {self.ouvert_par} ({self.date_ouverture.strftime('%d/%m %H:%M')})"


class Facture(models.Model):
    """
    Model representing a sales invoice.
    
    Optimistic Locking:
    - Utilise le champ 'version' pour éviter les conflits concurrents
    - La méthode update_with_optimistic_lock est disponible via OptimisticLockingMixin
    - Appeler depuis optimistic_locking.py: Facture.update_with_optimistic_lock(...)
    """
    class Status(models.TextChoices):
        BROUILLON = 'BROU', 'Brouillon'
        PROFORMA = 'PROF', 'Proforma'
        VALIDEE = 'VAL', 'Validée'
        PAYEE = 'PAY', 'Payée'
        ANNULEE = 'ANN', 'Annulée'

    id = models.AutoField(primary_key=True)
    client = models.ForeignKey('Client', on_delete=models.PROTECT, null=True, blank=True, db_index=True)
    client_name_override = models.CharField(max_length=100, blank=True, null=True)
    ayant_droit = models.ForeignKey(
        'AyantDroit', on_delete=models.SET_NULL, null=True, blank=True, 
        related_name='factures'
    )
    numero_facture = models.CharField(max_length=100, blank=True, null=True, unique=True)
    date = models.DateTimeField(auto_now_add=True)
    poste_caisse = models.ForeignKey(
        'PosteCaisse', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='factures_assignees', db_index=True,
        help_text="Caisse physique auquel cette facture est assignée"
    )
    poste_vente = models.ForeignKey(
        'PosteVente', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='factures', db_index=True,
        help_text="Poste de vente (session) ayant généré cette facture"
    )
    status = models.CharField(
        max_length=4,
        choices=Status.choices,
        default=Status.BROUILLON,
    )
    is_active = models.BooleanField(default=True)
    deleted_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='deleted_factures', help_text="Utilisateur ayant supprimé cette facture"
    )
    deleted_at = models.DateTimeField(null=True, blank=True, help_text="Date/heure de la suppression")
    remise = models.DecimalField(
        max_digits=12, decimal_places=2, default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0'))]
    )
    tva = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal('19.25'),
        validators=[MinValueValidator(Decimal('0')), MaxValueValidator(Decimal('100'))]
    )
    notes = models.TextField(blank=True, null=True)
    date_annulation = models.DateTimeField(null=True, blank=True)
    date_document = models.DateTimeField(null=True, blank=True, help_text="Date affichée sur les documents (si différente de la date de création)")
    
    points_fidelite_gagnes = models.IntegerField(default=0, validators=[MinValueValidator(0)])
    points_fidelite_utilises = models.IntegerField(default=0, validators=[MinValueValidator(0)])
    montant_fidelite = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0'))]
    )

    part_client = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True,
        validators=[MinValueValidator(Decimal('0'))],
        help_text="Part à payer par le client (Tiers Payant)"
    )
    
    created_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, db_index=True,
        related_name='factures_created',
        help_text="Utilisateur qui a créé la facture"
    )
    
    # Optimistic Locking - évite les verrous pessimistes (select_for_update)
    version = models.IntegerField(
        default=1,
        help_text="Version pour optimistic locking (concurrency control)"
    )
    
    total_ht = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    total_tva = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    total_ttc = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    arrondi_5f = models.BooleanField(default=True)
    ecart_arrondi = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    ticket_session = models.IntegerField(null=True, blank=True, help_text="Numéro de ticket pour la session du jour")
    montant_verse = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True, default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0'))],
        help_text="Montant total reçu du client (pour ticket de caisse)"
    )
    montant_rendu = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True, default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0'))],
        help_text="Monnaie rendue au client (pour ticket de caisse)"
    )

    validated_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='factures_validated',
        help_text="Utilisateur qui a validé la facture"
    )

    remise_validated_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='remises_validated',
        help_text="Utilisateur qui a validé la remise (si différent du validateur de la vente)"
    )

    prix_validated_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='prix_validated',
        help_text="Utilisateur qui a autorisé la modification de prix (si différent du validateur de la vente)"
    )

    cancelled_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='factures_cancelled',
        help_text="Utilisateur qui a annulé la facture"
    )

    if TYPE_CHECKING:
        paiements: models.Manager['Caisse']
        produits: models.Manager['FactureProduit']

    def __str__(self):
        return f"Facture {self.numero_facture or self.id}"
    
    def calculate_totals(self, save=True):
        """Calcule les totaux HT, TVA et TTC avec une seule requête d'agrégation (haute performance)."""
        from django.db.models import ExpressionWrapper
        
        # Agrégation SQL de base pour les totaux bruts des lignes
        # On calcule le TTC de chaque ligne directement en SQL : quantite * (prix_vente - remise_ligne)
        stats = self.produits.aggregate(
            ttc_brut=Sum(
                ExpressionWrapper(
                    F('quantity') * (F('selling_price') - F('discount')),
                    output_field=DecimalField()
                )
            ),
            # Pour la TVA et le HT, on fait une estimation agrégée ou on traite les taux distincts si nécessaire.
            # Ici, on simplifie pour le total TTC qui est le plus critique.
        )
        
        total_ttc_brut = stats['ttc_brut'] or Decimal('0.00')
        
        # Calcul de la répartition TVA (on garde la boucle ici mais optimisée avec values() pour éviter de charger les objets)
        total_ht = Decimal('0.00')
        total_tva = Decimal('0.00')

        lignes_data = self.produits.values('quantity', 'selling_price', 'discount', 'tva')
        for ligne in lignes_data:
            ht, tva = self._compute_line_tva(
                ligne['quantity'], ligne['selling_price'], ligne['discount'], ligne['tva']
            )
            total_ht += ht
            total_tva += tva

        # Application de la remise globale au prorata
        remise_globale = Decimal(str(self.remise))
        # Arrondi du TTC net à l'entier pour le FCFA (pas de décimales)
        total_ttc_net = (total_ttc_brut - remise_globale).quantize(Decimal(1), rounding=ROUND_HALF_UP)

        if total_ttc_brut > 0:
            ratio = total_ttc_net / total_ttc_brut
            # Arrondi du HT au prorata à l'entier
            self.total_ht = (total_ht * ratio).quantize(Decimal(1), rounding=ROUND_HALF_UP)
            # La TVA est la différence pour garantir HT + TVA = TTC
            self.total_tva = total_ttc_net - self.total_ht
        else:
            self.total_ht = Decimal('0.00')
            self.total_tva = Decimal('0.00')

        self.total_ttc = total_ttc_net
        
        # Tiers Payant
        if self.client and self.client.taux_couverture > 0:
            taux_client = Decimal('100.00') - self.client.taux_couverture
            self.part_client = (self.total_ttc * max(taux_client, Decimal(0)) / Decimal('100.00')).quantize(Decimal('0.01'))
        else:
            self.part_client = self.total_ttc

        self.ecart_arrondi = Decimal('0.00')
        if self.arrondi_5f and self.part_client > 0:
            part_arrondie = (self.part_client / Decimal('5')).quantize(Decimal('1'), rounding=ROUND_HALF_UP) * Decimal('5')
            self.ecart_arrondi = part_arrondie - self.part_client
            self.part_client = part_arrondie
            self.total_ttc += self.ecart_arrondi

        if save:
            # Crucial: update_fields évite de déclencher post_save inutilement sur d'autres colonnes
            self.save(update_fields=['total_ht', 'total_tva', 'total_ttc', 'part_client', 'ecart_arrondi'])

    def _compute_line_tva(self, quantity, selling_price, discount, tva_taux):
        """Calcule le HT et TVA d'une ligne (méthode partagée entre calculate_totals et get_tva_analysis)."""
        ttc_ligne = Decimal(str(quantity)) * (selling_price - discount)
        if ttc_ligne > 0 and tva_taux > 0:
            ht = (ttc_ligne / (1 + tva_taux / Decimal('100.00'))).quantize(Decimal(1), rounding=ROUND_HALF_UP)
            tva = ttc_ligne - ht
        else:
            ht = ttc_ligne if ttc_ligne > 0 else Decimal('0.00')
            tva = Decimal('0.00')
        return ht, tva

    def get_tva_analysis(self):
        """Calcule la répartition par taux de TVA (optimisé avec values())."""
        analysis = {}

        for ligne in self.produits.values('quantity', 'selling_price', 'discount', 'tva'):
            taux = ligne['tva']
            if taux not in analysis:
                analysis[taux] = {'base_ht': Decimal('0.00'), 'montant_tva': Decimal('0.00')}

            ht_ligne, tva_ligne = self._compute_line_tva(
                ligne['quantity'], ligne['selling_price'], ligne['discount'], taux
            )
            analysis[taux]['base_ht'] += ht_ligne
            analysis[taux]['montant_tva'] += tva_ligne

        total_ttc_brut = sum(data['base_ht'] + data['montant_tva'] for data in analysis.values())

        if total_ttc_brut > 0 and self.remise > 0:
            total_ttc_net = total_ttc_brut - self.remise
            ratio = total_ttc_net / total_ttc_brut

            for taux, data in analysis.items():
                data['montant_tva'] = (data['montant_tva'] * ratio).quantize(Decimal(1), rounding=ROUND_HALF_UP)
                data['base_ht'] = (data['base_ht'] * ratio).quantize(Decimal(1), rounding=ROUND_HALF_UP)

        return analysis

    @classmethod
    def update_with_optimistic_lock(cls, pk, expected_version, update_func, max_retries=3):
        """
        Mise à jour avec Optimistic Locking (sans select_for_update).
        
        Args:
            pk: ID de la facture
            expected_version: Version attendue
            update_func: Fonction de mise à jour (reçoit l'instance)
            max_retries: Nombre max de tentatives
        
        Returns:
            Tuple (facture, None) ou (None, ConcurrentModificationError)
        """
        import time

        from django.db import transaction

        from ..optimistic_locking import ConcurrentModificationError
        
        for attempt in range(max_retries):
            try:
                with transaction.atomic():
                    facture = cls.objects.get(pk=pk)
                    
                    if facture.version != expected_version:
                        error = ConcurrentModificationError(
                            'Facture', pk, expected_version, facture.version
                        )
                        if attempt == max_retries - 1:
                            return None, error
                        time.sleep(0.1 * (2 ** attempt))
                        expected_version = cls.objects.get(pk=pk).version
                        continue
                    
                    # Appliquer les modifications
                    update_func(facture)
                    
                    # Incrémenter la version
                    facture.version += 1
                    facture.save(update_fields=['version'])
                    
                    return facture, None
                    
            except cls.DoesNotExist:
                raise
        
        return None, ConcurrentModificationError('Facture', pk, expected_version, -1)

    class Meta:
        indexes = [
            models.Index(fields=['status']),
            models.Index(fields=['client', 'status']),
            models.Index(fields=['-date']),
            models.Index(fields=['is_active', 'status', '-date']),
            GinIndex(fields=['numero_facture'], name='facture_num_trgm_idx', opclasses=['gin_trgm_ops']),
            # P2: index composites pour les requêtes fréquentes
            models.Index(fields=['poste_caisse', 'status', '-date'], name='facture_poste_status_idx'),
            models.Index(fields=['created_by', '-date'], name='facture_creator_date_idx'),
            # Perf (migration 0262) — index partiel créé en CONCURRENTLY
            models.Index(
                fields=['date_annulation'],
                condition=models.Q(date_annulation__isnull=False),
                name='facture_date_annul_idx',
            ),
        ]


class FactureProduit(models.Model):
    """Model representing a product in an invoice."""
    id = models.AutoField(primary_key=True)
    produit = models.ForeignKey('Produit', on_delete=models.SET_NULL, null=True, blank=True)
    produit_nom = models.CharField(max_length=150, blank=True, null=True, help_text="Nom du produit sauvegardé")
    facture = models.ForeignKey(Facture, on_delete=models.CASCADE, related_name='produits')
    quantity = models.IntegerField()
    free_quantity = models.IntegerField(
        default=0, validators=[MinValueValidator(0)],
        help_text="Unités gratuites (Promotion)"
    )
    selling_price = models.DecimalField(
        max_digits=10, decimal_places=2,
        validators=[MinValueValidator(Decimal('0'))]
    )
    discount = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0'))],
        help_text="Montant de la remise unitaire"
    )
    tva = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0')), MaxValueValidator(Decimal('100'))],
        help_text="TVA applicable à cette ligne"
    )
    treatment_duration_days = models.IntegerField(
        null=True, blank=True,
        validators=[MinValueValidator(1)],
        help_text="Durée du traitement en jours pour ce produit (pour rappels chroniques)"
    )
    lot = models.CharField(max_length=20, blank=True, null=True)
    stock_lot = models.ForeignKey(
        'StockLot', on_delete=models.SET_NULL, null=True, blank=True, db_index=True,
        help_text="Lot spécifique choisi manuellement"
    )
    stock_lot_id: int | None
    date_expiration = models.DateField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Ligne de facture {self.id}"

    class Meta:
        indexes = [
            # (produit) et (facture) seuls : couverts par les index FK auto
            # (api_factureproduit_produit_id_*, api_factureproduit_facture_id_*)
            models.Index(fields=['facture', 'produit']),
            # Perf (migration 0262) — index créé en CONCURRENTLY
            models.Index(fields=['created_at'], name='factureproduit_created_idx'),
        ]


class FactureProduitAllocation(models.Model):
    """Traçabilité: enregistre quelle part d'une vente provient de quel lot."""
    id: int
    facture_produit = models.ForeignKey(
        'FactureProduit', on_delete=models.CASCADE, related_name='allocations'
    )
    stock_lot = models.ForeignKey('StockLot', on_delete=models.PROTECT, null=True, blank=True)
    quantity = models.IntegerField(
        validators=[MinValueValidator(0)],
        help_text="Quantité prélevée de ce lot"
    )
    quantity_free = models.IntegerField(
        default=0,
        validators=[MinValueValidator(0)],
        help_text="Part de la quantité prélevée sur les unités gratuites (UG) du lot"
    )
    stock_obligation = models.ForeignKey(
        'StockObligation', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='allocations',
        help_text="Dette de stock associée à une quantité non encore couverte"
    )
    resolved_commande = models.ForeignKey(
        'Commande', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='resolved_stock_allocations',
        help_text="Commande de réception qui a couvert cette dette"
    )
    is_pending = models.BooleanField(
        default=False,
        help_text="Quantité facturée mais non encore rattachée à un stock physique"
    )
    cost_price = models.DecimalField(
        max_digits=10, decimal_places=2,
        validators=[MinValueValidator(Decimal('0'))],
        help_text="Prix d'achat du lot"
    )
    selling_price = models.DecimalField(
        max_digits=10, decimal_places=2,
        validators=[MinValueValidator(Decimal('0'))],
        help_text="Prix de vente"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            # Perf (migration 0262) — index créé en CONCURRENTLY
            models.Index(fields=['created_at'], name='fpalloc_created_idx'),
        ]

    def __str__(self):
        lot_display = self.stock_lot.id if self.stock_lot_id else 'non alloué'
        return f"Allocation {self.id} - {self.quantity} unités du lot {lot_display}"
    
    @property
    def margin(self):
        """Calcule la marge brute HT pour cette allocation."""
        item = self.facture_produit
        tva = Decimal(str(item.tva or 0))
        # Prix net TTC unitaire
        pu_ttc = item.selling_price - item.discount
        # Conversion HT
        pu_ht = pu_ttc / (1 + tva / 100)
        return (pu_ht - self.cost_price) * self.quantity
    
    @property
    def revenue(self):
        """Calcule le CA HT pour cette allocation."""
        item = self.facture_produit
        tva = Decimal(str(item.tva or 0))
        pu_ttc = item.selling_price - item.discount
        pu_ht = pu_ttc / (1 + tva / 100)
        return pu_ht * self.quantity


class RelevePaiement(models.Model):
    """Regroupe plusieurs paiements de factures effectués en une seule opération (bulk).

    Sert aussi à suivre les relevés créanciers émis (« transmis pour règlement ») :
    statut EMIS → PARTIEL → SOLDE selon les encaissements recouvrement rattachés.
    """
    class Statut(models.TextChoices):
        EMIS = 'EMIS', 'Émis'
        PARTIEL = 'PARTIEL', 'Réglé partiellement'
        SOLDE = 'SOLDE', 'Soldé'

    id = models.AutoField(primary_key=True)
    client = models.ForeignKey('Client', on_delete=models.PROTECT, related_name='releves')
    generated_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    total_amount = models.DecimalField(
        max_digits=12, decimal_places=2,
        validators=[MinValueValidator(Decimal('0'))]
    )
    reference = models.CharField(max_length=50, unique=True, help_text="Ex: REL-20231212-001")
    # Suivi des relevés émis : défaut SOLDE car les lignes existantes sont des
    # regroupements de paiements déjà effectués (bulk_paiement historique).
    statut = models.CharField(
        max_length=10, choices=Statut.choices, default=Statut.SOLDE, db_index=True
    )
    montant_du = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True,
        validators=[MinValueValidator(Decimal('0'))],
        help_text="Total dû au moment de l'émission du relevé (null = règlement groupé historique)"
    )
    factures = models.ManyToManyField(
        'Facture', blank=True, related_name='releves_emis',
        help_text="Factures couvertes par le relevé émis (snapshot à l'émission)"
    )
    date_debut = models.DateField(null=True, blank=True)
    date_fin = models.DateField(null=True, blank=True)

    def __str__(self):
        return f"Relevé {self.reference} - {self.client.name} ({self.total_amount})"

    class Meta:
        ordering = ['-created_at']


class Caisse(models.Model):
    """Model representing payments."""
    id: int
    MODES_PAIEMENT = [
        ('especes', 'Espèces'),
        ('cheque', 'Chèque'),
        ('carte', 'Carte'),
        ('virement', 'Virement'),
        ('om', 'Orange Money'),
        ('momo', 'Mobile Money'),
        ('coupon', 'Coupon'),
        ('en_compte', 'En compte'),
        ('depot', 'Dépôt/Acompte'),
        ('recouvrement', 'Recouvrement'),
        ('retenue', 'Retenue sur salaire'),
    ]
    
    STATUTS = [
        ('en_attente', 'En attente'),
        ('completee', 'Complétée'),
        ('annulee', 'Annulée'),
    ]
    
    facture = models.ForeignKey(Facture, on_delete=models.CASCADE, related_name='paiements', db_index=True)
    mode_paiement = models.CharField(max_length=50)
    montant = models.DecimalField(max_digits=10, decimal_places=2)
    reference = models.CharField(max_length=100, blank=True, null=True)
    statut = models.CharField(max_length=20, choices=STATUTS, default='en_attente')
    date_paiement = models.DateTimeField(auto_now_add=True)
    user = models.ForeignKey(
        User, on_delete=models.PROTECT, null=True, blank=True, db_index=True,
        related_name='transactions_caisse'
    )
    releve = models.ForeignKey(
        RelevePaiement, on_delete=models.SET_NULL, null=True, blank=True, db_index=True,
        related_name='paiements_caisse'
    )
    part_patient = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True, 
        help_text="Part payée par le patient (tiers payant)"
    )
    part_assurance = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True, 
        help_text="Part prise en charge par l'assurance"
    )
    
    def get_mode_paiement_display(self) -> str:
        """Label lisible : modes fixes + modes personnalisés (PharmacySettings)."""
        builtin = dict(self.MODES_PAIEMENT).get(self.mode_paiement)
        if builtin:
            return builtin
        try:
            from .settings import PharmacySettings
            settings = PharmacySettings.objects.filter(pk=1).only('custom_payment_modes').first()
            for mode in (settings.custom_payment_modes if settings else []) or []:
                if mode.get('value') == self.mode_paiement:
                    return mode.get('label') or self.mode_paiement
        except Exception:
            pass
        return self.mode_paiement or ''
    
    def __str__(self):
        return f"Paiement {self.id} - {self.montant} F - {self.get_mode_paiement_display()}"
    
    class Meta:
        ordering = ['-date_paiement']
        indexes = [
            models.Index(fields=['statut']),
            models.Index(fields=['facture', 'statut']),
            # (-date_paiement) seul : préfixe de (-date_paiement, statut)
            models.Index(fields=['mode_paiement', 'statut']),
            models.Index(fields=['-date_paiement', 'statut']),
        ]


class ClotureCaisse(models.Model):
    """Model representing a cash register closure."""
    date = models.DateTimeField(default=timezone.now)
    montant_reel = models.DecimalField(
        max_digits=12, decimal_places=2,
        validators=[MinValueValidator(Decimal('0'))],
        help_text="Montant réellement compté en caisse"
    )
    montant_theorique = models.DecimalField(
        max_digits=12, decimal_places=2, 
        help_text="Montant théorique calculé"
    )
    ecart_caisse = models.DecimalField(
        max_digits=12, decimal_places=2, default=0, 
        help_text="Écart entre réel et théorique"
    )
    
    total_ventes = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_entrees = models.DecimalField(
        max_digits=12, decimal_places=2, default=0,
        validators=[MinValueValidator(Decimal('0'))],
        help_text="Entrées de caisse hors ventes"
    )
    total_sorties = models.DecimalField(
        max_digits=12, decimal_places=2, default=0,
        validators=[MinValueValidator(Decimal('0'))],
        help_text="Sorties de caisse"
    )
    details_paiement = models.JSONField(
        default=dict, blank=True, 
        help_text="Détails par mode de paiement"
    )
    billetage = models.JSONField(
        default=dict, blank=True,
        help_text="Détail du billetage (coupures comptées) à la clôture"
    )
    
    date_debut = models.DateTimeField(null=True, blank=True, help_text="Début de la période de clôture")
    date_fin = models.DateTimeField(null=True, blank=True, help_text="Fin de la période de clôture")
    
    user = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, 
        related_name='clotures_caisse',
        help_text="Le caissier dont la caisse est clôturée"
    )
    cloture_par = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, 
        related_name='clotures_effectuees',
        help_text="L'utilisateur (admin) ayant effectué la clôture"
    )
    observation = models.TextField(blank=True, null=True, help_text="Notes ou observations sur la clôture")
    ventes_snapshot = models.JSONField(
        null=True, blank=True, default=None,
        help_text="Archive figée du relevé des ventes à la clôture (ventes, lignes produits, totaux) — réimpressions fidèles"
    )
    poste_caisse = models.ForeignKey(
        'PosteCaisse', on_delete=models.SET_NULL, null=True, blank=True, 
        related_name='clotures',
        help_text="Le poste de caisse physique associé"
    )
    
    class Meta:
        ordering = ['-date']
        verbose_name = "Clôture de caisse"
        verbose_name_plural = "Clôtures de caisse"
        indexes = [
            # Perf (migration 0262) — index créé en CONCURRENTLY
            models.Index(fields=['date'], name='cloturecaisse_date_idx'),
        ]
    
    def __str__(self):
        return f"Clôture du {self.date.strftime('%d/%m/%Y %H:%M')} - Écart: {self.ecart_caisse} F"


class CouponMonnaie(models.Model):
    """Coupon de monnaie pour gérer le manque de pièces."""
    class Status(models.TextChoices):
        ACTIF = 'ACTIF', 'Actif'
        UTILISE = 'UTILISE', 'Utilisé'
        EXPIRE = 'EXPIRE', 'Expiré'
        ANNULE = 'ANNULE', 'Annulé'
    
    numero = models.CharField(max_length=50, unique=True, editable=False)
    montant = models.DecimalField(
        max_digits=10, decimal_places=0,
        validators=[MinValueValidator(Decimal('1'))]
    )
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ACTIF)
    date_creation = models.DateTimeField(auto_now_add=True)
    date_utilisation = models.DateTimeField(null=True, blank=True)
    
    cree_par = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name='coupons_crees'
    )
    utilise_par = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name='coupons_utilises'
    )
    facture_origine = models.ForeignKey(
        'Facture', on_delete=models.SET_NULL, null=True, blank=True, related_name='coupons_generes'
    )
    facture_utilisation = models.ForeignKey(
        'Facture', on_delete=models.SET_NULL, null=True, blank=True, related_name='coupons_utilises'
    )
    
    notes = models.TextField(blank=True, null=True)
    
    class Meta:
        verbose_name = "Coupon Monnaie"
        verbose_name_plural = "Coupons Monnaie"
        ordering = ['-date_creation']
    
    def __str__(self):
        return f"Coupon #{self.numero} - {self.montant} F"
    
    def save(self, *args, **kwargs):
        if not self.numero:
            last = CouponMonnaie.objects.order_by('-id').first()
            if last and last.numero:
                try:
                    next_num = int(last.numero) + 1
                except ValueError:
                    next_num = 1
            else:
                next_num = 1
            self.numero = str(next_num).zfill(4)
        super().save(*args, **kwargs)


class Promis(models.Model):
    """Model representing a product promised to a client."""
    id: int
    class Status(models.TextChoices):
        EN_ATTENTE = 'ATT', 'En attente'
        PRET = 'PRET', 'Prêt à retirer'
        DELIVRE = 'DEL', 'Délivré'
        ANNULE = 'ANN', 'Annulé'

    facture = models.ForeignKey(
        'Facture', on_delete=models.SET_NULL, related_name='promis', null=True, blank=True
    )
    client = models.ForeignKey(
        'Client', on_delete=models.SET_NULL, null=True, blank=True, related_name='promis'
    )
    client_name = models.CharField(max_length=100, blank=True, help_text="Nom du client (pour clients de passage)")
    client_phone = models.CharField(max_length=20, blank=True, help_text="Téléphone du client")
    produit = models.ForeignKey(
        'Produit', on_delete=models.SET_NULL, null=True, blank=True, related_name='promis'
    )
    produit_nom = models.CharField(max_length=150, blank=True, null=True, help_text="Nom du produit sauvegardé")
    quantite = models.IntegerField(
        validators=[MinValueValidator(1)],
        help_text="Quantité promise au client"
    )
    quantite_livree = models.IntegerField(
        default=0, validators=[MinValueValidator(0)],
        help_text="Part du promis déjà couverte par du stock"
    )
    status = models.CharField(max_length=4, choices=Status.choices, default=Status.EN_ATTENTE)
    date_promis = models.DateTimeField(auto_now_add=True, help_text="Date de la promesse")
    date_livraison = models.DateTimeField(null=True, blank=True, help_text="Date de livraison effective")
    notes = models.TextField(blank=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    client_informe_par = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='promis_informes', help_text="Qui a informé le client de la disponibilité"
    )
    client_informe_le = models.DateTimeField(null=True, blank=True, help_text="Date/heure d'information du client")
    is_active = models.BooleanField(default=True, help_text="Promis actif (non supprimé dans la corbeille)")
    deleted_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='deleted_promis', help_text="Utilisateur ayant supprimé ce promis"
    )
    deleted_at = models.DateTimeField(null=True, blank=True, help_text="Date/heure de la suppression")
    
    class Meta:
        ordering = ['-date_promis']
        verbose_name = 'Promis'
        verbose_name_plural = 'Promis'
        indexes = [
            # Perf (migration 0262) — index créés en CONCURRENTLY
            models.Index(fields=['status', 'is_active'], name='promis_status_active_idx'),
            models.Index(fields=['date_promis'], name='promis_date_idx'),
        ]

    def __str__(self):
        client_display = self.client.name if self.client else self.client_name or 'Client inconnu'
        produit_name = self.produit.name if self.produit else self.produit_nom or 'Produit inconnu'
        return f"Promis #{self.id} - {produit_name} x{self.quantite} pour {client_display}"

    @property
    def quantite_restante(self):
        return max(0, (self.quantite or 0) - (self.quantite_livree or 0))

    @property
    def client_display(self):
        return self.client_name or (self.client.name if self.client else 'Client de passage')

    @property
    def client_phone_display(self):
        return self.client_phone or (self.client.phone if self.client else '') or ''

    @property
    def produit_name(self):
        return self.produit.name if self.produit else ''


# ============== SIGNALS ==============

@receiver(pre_save, sender=FactureProduit)
def copy_tva_from_product(sender, instance, **kwargs):
    """Copie automatiquement la TVA du produit vers la ligne de facture."""
    if instance.produit and instance.tva == Decimal('0.00'):
        instance.tva = instance.produit.tva


@receiver(post_save, sender=FactureProduit)
@receiver(post_delete, sender=FactureProduit)
def update_facture_totals_on_line_change(sender, instance, **kwargs):
    if instance.facture:
        instance.facture.calculate_totals()


@receiver(post_save, sender=Facture)
def update_facture_totals_on_change(sender, instance, created, **kwargs):
    # Guard against recursive signal: calculate_totals(save=True) triggers post_save again
    if getattr(instance, '_skip_recalculate', False):
        return
    update_fields = kwargs.get('update_fields')
    if update_fields and ('total_ht' in update_fields or 'total_ttc' in update_fields):
        return
    if not created:
        instance._skip_recalculate = True
        try:
            instance.calculate_totals(save=True)
        finally:
            instance._skip_recalculate = False


class DocumentCounter(models.Model):
    """Compteur de numérotation par type de document (DEV, FAC, …).

    Les devis et les factures ont chacun leur propre séquence : un devis ne
    consomme pas de numéro de facture (pas de trou dans la numérotation FAC
    si le client ne revient jamais), et un devis converti tardivement prend
    le prochain numéro FAC — l'ordre des numéros reste chronologique.
    """
    name = models.CharField(max_length=20, primary_key=True)
    value = models.PositiveIntegerField(default=0)

    class Meta:
        verbose_name = "Compteur de documents"

    def __str__(self):
        return f"{self.name}={self.value}"


def next_document_number(prefix: str) -> str:
    """Incrémente atomiquement le compteur `prefix` et retourne le numéro
    formaté (ex: DEV-000042).

    La ligne compteur est verrouillée (select_for_update) : deux appels
    concurrents sont sérialisés — pas de doublon (renforcé par
    numero_facture unique=True). Les lignes 'DEV'/'FAC' sont créées et
    amorcées sur le max existant par la migration de création du modèle.
    """
    with transaction.atomic():
        counter = DocumentCounter.objects.select_for_update().get(name=prefix)
        counter.value += 1
        counter.save(update_fields=['value'])
    return f"{prefix}-{counter.value:06d}"


@receiver(post_save, sender=Facture)
def auto_generate_devis_number(sender, instance, created, **kwargs):
    """
    Génère automatiquement un numéro DEV-XXXXXX pour les devis (statut PROF)
    qui n'ont pas encore de numéro de facture. La séquence DEV- est propre
    aux devis et indépendante de l'id / de la séquence FAC-.
    Couvre tous les chemins de création (API directe, SaleFinalizer, etc.).
    """
    if created and instance.status == Facture.Status.PROFORMA and not instance.numero_facture:
        numero = next_document_number('DEV')
        # Update direct pour éviter de re-déclencher les signaux post_save
        Facture.objects.filter(id=instance.id).update(numero_facture=numero)
        instance.numero_facture = numero


