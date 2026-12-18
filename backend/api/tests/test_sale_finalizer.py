"""
Tests pour SaleFinalizer — finalisation d'une vente (facture, produits, promis, ordonnancier).
Purement additif : aucun impact sur le code existant.
"""
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.test import TestCase

from api.models import (
    Facture,
    FactureProduit,
    FactureProduitAllocation,
    MouvementStock,
    Ordonnancier,
    PosteCaisse,
    PosteVente,
    Produit,
    Promis,
    StockLot,
    Caisse as CaisseModel,
)
from api.services.sale_finalizer import SaleFinalizer

User = get_user_model()


class TestSaleFinalizerValidateProducts(TestCase):

    def _create_user_and_product(self):
        user = User.objects.create_user(username="seller", password="testpass123")
        produit = Produit.objects.create(
            name="Paracétamol 500mg",
            selling_price=Decimal("500"),
            stock=100,
        )
        return user, produit

    def test_validate_products_valid(self):
        """Produits valides — ne lève pas d'erreur."""
        user, produit = self._create_user_and_product()
        produits_data = [
            {"produit": produit.id, "quantity": 2, "selling_price": "500"},
        ]
        SaleFinalizer._validate_products(produits_data)

    def test_validate_products_empty_list(self):
        """Liste vide de produits — ne lève pas (la vérification est dans finalize_sale)."""
        # _validate_products ne vérifie pas la vacuité, c'est finalize_sale qui le fait
        SaleFinalizer._validate_products([])

    def test_validate_products_nonexistent_product(self):
        """Produit inexistant — lève ValueError."""
        produits_data = [
            {"produit": 99999, "quantity": 1, "selling_price": "100"},
        ]
        with self.assertRaisesRegex(ValueError, "Produit introuvable"):
            SaleFinalizer._validate_products(produits_data)

    def test_validate_products_invalid_price(self):
        """Prix invalide — lève ValueError."""
        user, produit = self._create_user_and_product()
        produits_data = [
            {"produit": produit.id, "quantity": 1, "selling_price": "not-a-number"},
        ]
        with self.assertRaisesRegex(ValueError, "Prix de vente invalide"):
            SaleFinalizer._validate_products(produits_data)

    def test_validate_products_price_too_high(self):
        """Prix abusif (>= 10 milliards) — lève ValueError."""
        user, produit = self._create_user_and_product()
        produits_data = [
            {"produit": produit.id, "quantity": 1, "selling_price": "10000000000"},
        ]
        with self.assertRaisesRegex(ValueError, "hors limites"):
            SaleFinalizer._validate_products(produits_data)

    def test_validate_products_invalid_quantity(self):
        """Quantité invalide — lève ValueError."""
        user, produit = self._create_user_and_product()
        produits_data = [
            {"produit": produit.id, "quantity": "abc", "selling_price": "500"},
        ]
        with self.assertRaisesRegex(ValueError, "Quantité invalide"):
            SaleFinalizer._validate_products(produits_data)


class TestSaleFinalizerValidatePosteVente(TestCase):

    def test_validate_poste_vente_no_active_poste(self):
        """Aucun poste de vente actif — lève ValueError."""
        user = User.objects.create_user(username="lonely", password="testpass123")
        with self.assertRaisesRegex(ValueError, "aucun point de vente"):
            SaleFinalizer._validate_poste_vente(user, None, centralized=False)

    def test_validate_poste_vente_inactive_id(self):
        """Poste de vente inactif — lève ValueError."""
        user = User.objects.create_user(username="seller", password="testpass123")
        poste = PosteVente.objects.create(
            vendeur=user,
            nom="Test",
            est_actif=False,
            mode_pos=False,
        )
        with self.assertRaisesRegex(ValueError, "pas actif"):
            SaleFinalizer._validate_poste_vente(user, poste.id, centralized=False)

    def test_validate_poste_vente_wrong_user_non_centralized(self):
        """Poste sans caisse en mode non-centralisé : partageable — un POS
        est un comptoir collectif (user1 ouvre, user2/3/4 facturent, le
        sudo identifie le validateur)."""
        owner = User.objects.create_user(username="owner", password="testpass123")
        other = User.objects.create_user(username="other", password="testpass123")
        poste = PosteVente.objects.create(
            vendeur=owner,
            nom="Test",
            est_actif=True,
            mode_pos=False,
        )
        result = SaleFinalizer._validate_poste_vente(other, poste.id, centralized=False)
        assert result is not None
        assert result.id == poste.id

    def test_validate_poste_vente_foreign_caisse_poste_non_centralized(self):
        """Non-centralisé : le poste rattaché à la caisse d'un autre vendeur
        reste refusé (caisse physique = tiroir de la caissière)."""
        caissiere = User.objects.create_user(username="caissiere-nc", password="testpass123")
        vendeur = User.objects.create_user(username="vendeur-nc", password="testpass123")
        caisse = PosteCaisse.objects.create(nom="Caisse NC", code="C-NC")
        poste = PosteVente.objects.create(
            vendeur=caissiere,
            nom="Poste Caisse NC",
            est_actif=True,
            mode_pos=False,
            caisse=caisse,
        )
        with self.assertRaisesRegex(ValueError, "rattaché à la caisse"):
            SaleFinalizer._validate_poste_vente(vendeur, poste.id, centralized=False)

    def test_validate_poste_vente_superuser_bypass(self):
        """Superuser peut utiliser le poste d'un autre vendeur."""
        owner = User.objects.create_user(username="owner", password="testpass123")
        admin = User.objects.create_superuser(username="admin", password="adminpass123", email="admin@test.com")
        poste = PosteVente.objects.create(
            vendeur=owner,
            nom="Test",
            est_actif=True,
            mode_pos=False,
        )
        result = SaleFinalizer._validate_poste_vente(admin, poste.id, centralized=False)
        assert result is not None
        assert result.id == poste.id

    def test_validate_poste_vente_centralized_mode(self):
        """En mode centralisé, n'importe quel vendeur peut utiliser un poste POS
        pur (poste de comptoir partagé entre vendeurs)."""
        owner = User.objects.create_user(username="owner", password="testpass123")
        other = User.objects.create_user(username="other", password="testpass123")
        poste = PosteVente.objects.create(
            vendeur=owner,
            nom="Test",
            est_actif=True,
            mode_pos=True,
        )
        result = SaleFinalizer._validate_poste_vente(other, poste.id, centralized=True)
        assert result is not None
        assert result.id == poste.id

    def test_validate_poste_vente_centralized_foreign_caisse_poste(self):
        """Centralisé : un POS ne peut pas se greffer sur le poste de la
        caisse centrale d'un autre vendeur (mélange des totaux)."""
        caissiere = User.objects.create_user(username="caissiere", password="testpass123")
        vendeur = User.objects.create_user(username="vendeur", password="testpass123")
        caisse = PosteCaisse.objects.create(nom="Caisse 1", code="C1")
        poste = PosteVente.objects.create(
            vendeur=caissiere,
            nom="Caisse 1",
            est_actif=True,
            mode_pos=False,
            caisse=caisse,
        )
        with self.assertRaisesRegex(ValueError, "rattaché à la caisse"):
            SaleFinalizer._validate_poste_vente(vendeur, poste.id, centralized=True)

    def test_validate_poste_vente_centralized_own_caisse_poste(self):
        """Centralisé : la caissière peut vendre sur son propre poste de caisse."""
        caissiere = User.objects.create_user(username="caissiere", password="testpass123")
        caisse = PosteCaisse.objects.create(nom="Caisse 1", code="C1")
        poste = PosteVente.objects.create(
            vendeur=caissiere,
            nom="Caisse 1",
            est_actif=True,
            mode_pos=False,
            caisse=caisse,
        )
        result = SaleFinalizer._validate_poste_vente(caissiere, poste.id, centralized=True)
        assert result is not None
        assert result.id == poste.id


class TestSaleFinalizerCreateFactureProduits(TestCase):

    def test_create_facture_produits_basic(self):
        """Création de lignes FactureProduit en bulk."""
        user = User.objects.create_user(username="seller", password="testpass123")
        produit = Produit.objects.create(
            name="Ibuprofène 400mg",
            selling_price=Decimal("800"),
            stock=50,
        )
        facture = Facture.objects.create(
            created_by=user,
            validated_by=user,
            status=Facture.Status.BROUILLON,
        )
        produits_data = [
            {"produit": produit.id, "quantity": 3, "selling_price": "800", "discount": "0", "tva": "0"},
            {"produit": produit.id, "quantity": 2, "selling_price": "800", "discount": "50", "tva": "0"},
        ]

        SaleFinalizer._create_facture_produits(facture, produits_data)

        lines = FactureProduit.objects.filter(facture=facture).order_by("id")
        assert lines.count() == 2
        assert lines[0].quantity == 3
        assert lines[0].selling_price == Decimal("800.00")
        assert lines[1].quantity == 2
        assert lines[1].discount == Decimal("50.00")


class TestSaleFinalizerHandlePromis(TestCase):

    def test_handle_promis_creates_entries(self):
        """Les produits marqués is_promis créent des entrées Promis."""
        user = User.objects.create_user(username="seller", password="testpass123")
        produit = Produit.objects.create(
            name="Médicament Promis",
            selling_price=Decimal("1000"),
            stock=10,
        )
        facture = Facture.objects.create(
            created_by=user,
            validated_by=user,
            status=Facture.Status.BROUILLON,
        )
        produits_data = [
            {"produit": produit.id, "quantity": 5, "is_promis": True, "promis_quantity": 5, "promis_phone": "690000000"},
            {"produit": produit.id, "quantity": 1, "is_promis": False, "promis_quantity": 0},
        ]

        SaleFinalizer._handle_promis(facture, produits_data, client_id=None, client_name_override="Client Test", validation_user=user)

        promis = Promis.objects.filter(facture=facture)
        assert promis.count() == 1
        assert promis[0].quantite == 5
        assert promis[0].client_phone == "690000000"

    def test_handle_promis_no_promis_products(self):
        """Aucun produit promis — aucune entrée créée."""
        user = User.objects.create_user(username="seller", password="testpass123")
        produit = Produit.objects.create(
            name="Normal Product",
            selling_price=Decimal("500"),
            stock=10,
        )
        facture = Facture.objects.create(
            created_by=user,
            validated_by=user,
            status=Facture.Status.BROUILLON,
        )
        produits_data = [
            {"produit": produit.id, "is_promis": False, "promis_quantity": 0},
        ]

        SaleFinalizer._handle_promis(facture, produits_data, client_id=None, client_name_override="", validation_user=user)

        assert Promis.objects.filter(facture=facture).count() == 0


class TestSaleFinalizerHandleOrdonnancier(TestCase):

    def test_handle_ordonnancier_creates_entry(self):
        """Création d'un ordonnancier avec ses lignes."""
        user = User.objects.create_user(username="seller", password="testpass123")
        produit = Produit.objects.create(
            name="Amoxicilline 500mg",
            selling_price=Decimal("1200"),
            stock=20,
        )
        facture = Facture.objects.create(
            created_by=user,
            validated_by=user,
            status=Facture.Status.BROUILLON,
        )
        ordonnance_data = {
            "patient_nom": "Jean Dupont",
            "prescripteur_nom": "Dr. Martin",
            "lignes": [
                {"produit_id": produit.id, "produit_nom": "Amoxicilline 500mg", "quantite": 3},
                {"produit_id": produit.id, "produit_nom": "Amoxicilline 500mg", "quantite": 2},
            ],
        }

        SaleFinalizer._handle_ordonnancier(ordonnance_data, facture, user, image_file=None)

        ordonnanciers = Ordonnancier.objects.filter(facture=facture)
        assert ordonnanciers.count() == 1
        assert ordonnanciers[0].patient_nom == "Jean Dupont"
        assert ordonnanciers[0].prescripteur_nom == "Dr. Martin"
        assert ordonnanciers[0].lignes.count() == 2


class TestSaleFinalizerFinalizeSale(TestCase):

    def test_finalize_sale_empty_products_raises(self):
        """Finalisation avec liste de produits vide — lève ValueError."""
        user = User.objects.create_user(username="seller", password="testpass123")
        with self.assertRaisesRegex(ValueError, "vide"):
            SaleFinalizer.finalize_sale(user, {"produits": []}, centralized=False)

    def test_finalize_sale_no_poste_vente_raises(self):
        """Finalisation sans poste de vente actif — lève ValueError."""
        user = User.objects.create_user(username="seller", password="testpass123")
        produit = Produit.objects.create(
            name="Test Product",
            selling_price=Decimal("500"),
            stock=10,
        )
        data = {
            "produits": [{"produit": produit.id, "quantity": 1, "selling_price": "500"}],
        }
        with self.assertRaisesRegex(ValueError, "point de vente"):
            SaleFinalizer.finalize_sale(user, data, centralized=False)

    def test_finalize_sale_centralized_no_caisse_raises(self):
        """Mode centralisé sans caisse ouverte — lève ValueError."""
        user = User.objects.create_user(username="seller", password="testpass123")
        produit = Produit.objects.create(
            name="Test Product",
            selling_price=Decimal("500"),
            stock=10,
        )
        PosteVente.objects.create(
            vendeur=user,
            nom="POS Test",
            est_actif=True,
            mode_pos=True,
            caisse=None,
        )
        data = {
            "produits": [{"produit": produit.id, "quantity": 1, "selling_price": "500"}],
            "poste_vente_id": None,
        }
        with self.assertRaisesRegex(ValueError, "point de caisse"):
            SaleFinalizer.finalize_sale(user, data, centralized=True)

    def test_finalize_sale_centralized_rattache_facture_a_la_caisse_ouverte(self):
        """Vente centralisée depuis un poste POS (caisse=None) : la facture
        doit porter poste_caisse de la caisse ouverte — sinon elle est filtrée
        hors de la file caisse, la notif WS est ignorée et le paiement est
        exclu des totaux/clôture par caisse."""
        user = User.objects.create_user(username="seller-pos", password="testpass123")
        caissier = User.objects.create_user(username="caissier", password="testpass123")
        produit = Produit.objects.create(
            name="Test Product",
            selling_price=Decimal("500"),
            stock=10,
        )
        from datetime import date, datetime, timedelta
        StockLot.objects.create(
            produit=produit,
            lot="LOT-CENT-TEST",
            quantity_initial=50,
            quantity_remaining=50,
            price_cost=Decimal("200"),
            selling_price=Decimal("500"),
            date_reception=datetime(2026, 1, 1),
            date_expiration=date.today() + timedelta(days=365),
        )
        # Poste POS du vendeur mobile : pas de caisse rattachée.
        poste_pos = PosteVente.objects.create(
            vendeur=user,
            nom="POS Mobile",
            est_actif=True,
            mode_pos=True,
            caisse=None,
        )
        # Caisse ouverte par le caissier.
        caisse = PosteCaisse.objects.create(nom="Caisse Test", code="C-CENT-01")
        PosteVente.objects.create(
            vendeur=caissier,
            nom="Poste Caisse Test",
            est_actif=True,
            mode_pos=False,
            caisse=caisse,
        )
        data = {
            "client": None,
            "client_name_override": "Client Test",
            "remise": "0",
            "produits": [{"produit": produit.id, "quantity": 1, "selling_price": "500", "discount": "0", "tva": "0"}],
            "paiements": [],
            "poste_vente_id": poste_pos.id,
        }
        facture = SaleFinalizer.finalize_sale(user, data, centralized=True)
        assert facture is not None
        assert facture.poste_caisse_id == caisse.id
        assert facture.poste_vente_id == poste_pos.id

    def test_finalize_sale_centralized_poste_caisse_id_choisit_la_caisse(self):
        """Multi-caisses : poste_caisse_id explicite route la facture vers
        la caisse choisie, pas vers la caisse ouverte le plus récemment."""
        user = User.objects.create_user(username="seller-choice", password="testpass123")
        caissier = User.objects.create_user(username="caissier-choice", password="testpass123")
        produit = Produit.objects.create(
            name="Test Product", selling_price=Decimal("500"), stock=10,
        )
        from datetime import date, datetime, timedelta
        StockLot.objects.create(
            produit=produit, lot="LOT-CHOIX-TEST", quantity_initial=50,
            quantity_remaining=50, price_cost=Decimal("200"),
            selling_price=Decimal("500"), date_reception=datetime(2026, 1, 1),
            date_expiration=date.today() + timedelta(days=365),
        )
        poste_pos = PosteVente.objects.create(
            vendeur=user, nom="POS Mobile Choix", est_actif=True,
            mode_pos=True, caisse=None,
        )
        from django.utils import timezone
        # Caisse A ouverte en premier, caisse B ensuite — sans choix, le
        # fallback historique (ordering -date_ouverture) prendrait B.
        caisse_a = PosteCaisse.objects.create(nom="Caisse A", code="C-CHOIX-A")
        PosteVente.objects.create(
            vendeur=caissier, nom="Poste Caisse A", est_actif=True,
            mode_pos=False, caisse=caisse_a,
            date_ouverture=timezone.now() - timedelta(hours=1),
        )
        caisse_b = PosteCaisse.objects.create(nom="Caisse B", code="C-CHOIX-B")
        PosteVente.objects.create(
            vendeur=caissier, nom="Poste Caisse B", est_actif=True,
            mode_pos=False, caisse=caisse_b,
            date_ouverture=timezone.now(),
        )
        data = {
            "client": None, "client_name_override": "Client Choix", "remise": "0",
            "produits": [{"produit": produit.id, "quantity": 1, "selling_price": "500", "discount": "0", "tva": "0"}],
            "paiements": [], "poste_vente_id": poste_pos.id,
            "poste_caisse_id": caisse_a.id,
        }
        facture = SaleFinalizer.finalize_sale(user, data, centralized=True)
        assert facture.poste_caisse_id == caisse_a.id
        assert facture.poste_vente_id == poste_pos.id

    def test_finalize_sale_centralized_poste_caisse_id_fermee_refuse(self):
        """poste_caisse_id pointant vers une caisse sans poste ouvert → 400."""
        user = User.objects.create_user(username="seller-closed", password="testpass123")
        caissier = User.objects.create_user(username="caissier-closed", password="testpass123")
        produit = Produit.objects.create(
            name="Test Product", selling_price=Decimal("500"), stock=10,
        )
        from datetime import date, datetime, timedelta
        StockLot.objects.create(
            produit=produit, lot="LOT-CLOSED-TEST", quantity_initial=50,
            quantity_remaining=50, price_cost=Decimal("200"),
            selling_price=Decimal("500"), date_reception=datetime(2026, 1, 1),
            date_expiration=date.today() + timedelta(days=365),
        )
        poste_pos = PosteVente.objects.create(
            vendeur=user, nom="POS Mobile Closed", est_actif=True,
            mode_pos=True, caisse=None,
        )
        caisse_ouverte = PosteCaisse.objects.create(nom="Caisse Ouverte", code="C-OPEN-01")
        PosteVente.objects.create(
            vendeur=caissier, nom="Poste Caisse Open", est_actif=True,
            mode_pos=False, caisse=caisse_ouverte,
        )
        caisse_fermee = PosteCaisse.objects.create(nom="Caisse Fermée", code="C-CLOSED-01")
        data = {
            "client": None, "remise": "0",
            "produits": [{"produit": produit.id, "quantity": 1, "selling_price": "500", "discount": "0", "tva": "0"}],
            "paiements": [], "poste_vente_id": poste_pos.id,
            "poste_caisse_id": caisse_fermee.id,
        }
        with self.assertRaisesRegex(ValueError, "point de caisse"):
            SaleFinalizer.finalize_sale(user, data, centralized=True)

    def test_finalize_sale_non_centralized_garde_poste_caisse_du_poste(self):
        """Vente directe (non centralisée) : poste_caisse reste celui du poste
        du vendeur — le fix centralisé ne doit pas le perturber."""
        user = User.objects.create_user(username="seller-direct", password="testpass123")
        produit = Produit.objects.create(
            name="Test Product",
            selling_price=Decimal("500"),
            stock=10,
        )
        from datetime import date, datetime, timedelta
        StockLot.objects.create(
            produit=produit,
            lot="LOT-DIRECT-TEST",
            quantity_initial=50,
            quantity_remaining=50,
            price_cost=Decimal("200"),
            selling_price=Decimal("500"),
            date_reception=datetime(2026, 1, 1),
            date_expiration=date.today() + timedelta(days=365),
        )
        caisse = PosteCaisse.objects.create(nom="Caisse Direct", code="C-DIR-01")
        poste = PosteVente.objects.create(
            vendeur=user,
            nom="Poste Direct",
            est_actif=True,
            mode_pos=False,
            caisse=caisse,
        )
        data = {
            "client": None,
            "client_name_override": "Client Direct",
            "remise": "0",
            "produits": [{"produit": produit.id, "quantity": 1, "selling_price": "500", "discount": "0", "tva": "0"}],
            "paiements": [{"mode": "especes", "montant": "500"}],
            "poste_vente_id": poste.id,
        }
        facture = SaleFinalizer.finalize_sale(user, data, centralized=False)
        assert facture.poste_caisse_id == caisse.id

    def _make_caisse_ouverte(self, vendeur, nom, code, hours_ago=0):
        """Helper : caisse physique + poste ouvert rattaché."""
        from datetime import timedelta
        from django.utils import timezone
        caisse = PosteCaisse.objects.create(nom=nom, code=code)
        PosteVente.objects.create(
            vendeur=vendeur, nom=f"Poste {nom}", est_actif=True,
            mode_pos=False, caisse=caisse,
            date_ouverture=timezone.now() - timedelta(hours=hours_ago),
        )
        return caisse

    def test_finalize_sale_centralized_multicaisses_sans_choix_refuse(self):
        """Multi-caisses sans poste_caisse_id explicite (poste POS vendeur) :
        refus — le fallback « dernière caisse ouverte » routait la vente sur
        une caisse arbitraire, invisible pour la caissière visée."""
        from datetime import date, datetime, timedelta
        user = User.objects.create_user(username="seller-multi", password="testpass123")
        caissier = User.objects.create_user(username="caissier-multi", password="testpass123")
        produit = Produit.objects.create(
            name="Test Product", selling_price=Decimal("500"), stock=10,
        )
        StockLot.objects.create(
            produit=produit, lot="LOT-MULTI-TEST", quantity_initial=50,
            quantity_remaining=50, price_cost=Decimal("200"),
            selling_price=Decimal("500"), date_reception=datetime(2026, 1, 1),
            date_expiration=date.today() + timedelta(days=365),
        )
        poste_pos = PosteVente.objects.create(
            vendeur=user, nom="POS Multi", est_actif=True,
            mode_pos=True, caisse=None,
        )
        self._make_caisse_ouverte(caissier, "Caisse A", "C-MULTI-A", hours_ago=1)
        self._make_caisse_ouverte(caissier, "Caisse B", "C-MULTI-B", hours_ago=0)
        data = {
            "client": None, "remise": "0",
            "produits": [{"produit": produit.id, "quantity": 1, "selling_price": "500", "discount": "0", "tva": "0"}],
            "paiements": [], "poste_vente_id": poste_pos.id,
        }
        with self.assertRaisesRegex(ValueError, "Plusieurs caisses"):
            SaleFinalizer.finalize_sale(user, data, centralized=True)
        assert Facture.objects.count() == 0

    def test_finalize_sale_centralized_multicaisses_poste_caissiere_resout(self):
        """Multi-caisses : la caissière vend depuis SON poste rattaché à sa
        caisse → la caisse du poste prime (pas besoin de poste_caisse_id)."""
        from datetime import date, datetime, timedelta
        caissiere = User.objects.create_user(username="caissiere-propre", password="testpass123")
        autre = User.objects.create_user(username="caissier-autre", password="testpass123")
        produit = Produit.objects.create(
            name="Test Product", selling_price=Decimal("500"), stock=10,
        )
        StockLot.objects.create(
            produit=produit, lot="LOT-PROPRE-TEST", quantity_initial=50,
            quantity_remaining=50, price_cost=Decimal("200"),
            selling_price=Decimal("500"), date_reception=datetime(2026, 1, 1),
            date_expiration=date.today() + timedelta(days=365),
        )
        caisse_a = PosteCaisse.objects.create(nom="Caisse A", code="C-PROPRE-A")
        poste_caissiere = PosteVente.objects.create(
            vendeur=caissiere, nom="Poste Caissière", est_actif=True,
            mode_pos=False, caisse=caisse_a,
        )
        self._make_caisse_ouverte(autre, "Caisse B", "C-PROPRE-B")
        data = {
            "client": None, "remise": "0",
            "produits": [{"produit": produit.id, "quantity": 1, "selling_price": "500", "discount": "0", "tva": "0"}],
            "paiements": [], "poste_vente_id": poste_caissiere.id,
        }
        facture = SaleFinalizer.finalize_sale(caissiere, data, centralized=True)
        assert facture.poste_caisse_id == caisse_a.id
        assert facture.poste_vente_id == poste_caissiere.id

    def test_finalize_sale_centralized_flux_web_vendeur(self):
        """Flux web corrigé : poste_vente_id = poste du vendeur +
        poste_caisse_id = caisse choisie → facture attribuée au vendeur ET
        routée vers la bonne caisse, même pour un non-superuser."""
        from datetime import date, datetime, timedelta
        vendeur = User.objects.create_user(username="vendeur-web", password="testpass123")
        caissier = User.objects.create_user(username="caissier-web", password="testpass123")
        produit = Produit.objects.create(
            name="Test Product", selling_price=Decimal("500"), stock=10,
        )
        StockLot.objects.create(
            produit=produit, lot="LOT-WEB-TEST", quantity_initial=50,
            quantity_remaining=50, price_cost=Decimal("200"),
            selling_price=Decimal("500"), date_reception=datetime(2026, 1, 1),
            date_expiration=date.today() + timedelta(days=365),
        )
        poste_vendeur = PosteVente.objects.create(
            vendeur=vendeur, nom="POS Vendeur Web", est_actif=True,
            mode_pos=True, caisse=None,
        )
        caisse = self._make_caisse_ouverte(caissier, "Caisse Web", "C-WEB-01")
        data = {
            "client": None, "remise": "0",
            "produits": [{"produit": produit.id, "quantity": 1, "selling_price": "500", "discount": "0", "tva": "0"}],
            "paiements": [],
            "poste_vente_id": poste_vendeur.id,
            "poste_caisse_id": caisse.id,
        }
        facture = SaleFinalizer.finalize_sale(vendeur, data, centralized=True)
        assert facture.poste_caisse_id == caisse.id
        assert facture.poste_vente_id == poste_vendeur.id


class TestSaleFinalizerMultiLotPayload(TestCase):
    """Tests pour la finalisation d'une vente multi-lots."""

    def test_finalize_sale_multi_lot_creates_lignes_and_movements(self):
        """
        Payload multi-lots : une entree par lot avec lot_id, quantite, prix_unitaire.
        On verifie la creation de LigneFacture + MouvementStock SORTIE par lot.
        """
        from datetime import datetime, date

        user = User.objects.create_user(username="seller", password="testpass123")
        produit = Produit.objects.create(
            name="Doliprane 1000mg",
            selling_price=Decimal("500"),
            stock=50,
            use_lot_management=True,
        )
        # Creer 2 lots
        from datetime import timedelta
        today = date.today()
        lot1 = StockLot.objects.create(
            produit=produit,
            lot="LOT-FIN-1",
            quantity_initial=30,
            quantity_remaining=30,
            price_cost=Decimal("200"),
            selling_price=Decimal("500"),
            date_reception=datetime(2025, 1, 1),
            date_expiration=today + timedelta(days=30),
        )
        lot2 = StockLot.objects.create(
            produit=produit,
            lot="LOT-FIN-2",
            quantity_initial=20,
            quantity_remaining=20,
            price_cost=Decimal("220"),
            selling_price=Decimal("500"),
            date_reception=datetime(2025, 2, 1),
            date_expiration=today + timedelta(days=365),
        )
        produit.refresh_from_db()

        # Creer un poste de caisse + poste de vente actif
        poste_caisse = PosteCaisse.objects.create(nom="Caisse Test", code="C-TEST-01")
        PosteVente.objects.create(
            vendeur=user,
            nom="POS Multi-Lot",
            est_actif=True,
            mode_pos=False,
            caisse=poste_caisse,
        )

        # Payload multi-lots : une entree par lot
        data = {
            "client": None,
            "client_name_override": "Client Multi-Lot",
            "remise": "0",
            "produits": [
                {
                    "produit": produit.id,
                    "quantity": 3,
                    "selling_price": "500",
                    "discount": "0",
                    "tva": "0",
                    "lot_id": lot1.id,
                },
                {
                    "produit": produit.id,
                    "quantity": 2,
                    "selling_price": "500",
                    "discount": "0",
                    "tva": "0",
                    "lot_id": lot2.id,
                },
            ],
            "paiements": [{"mode": "especes", "montant": "2500"}],
            "centralized_cash_register": False,
        }

        facture = SaleFinalizer.finalize_sale(user, data, centralized=False)

        # Verifier que la facture est creee et validee
        assert facture is not None
        assert facture.status in [Facture.Status.VALIDEE, Facture.Status.PAYEE]

        # Verifier que 2 LigneFacture sont creees avec stock_lot differents
        lines = FactureProduit.objects.filter(facture=facture).order_by("id")
        assert lines.count() == 2, "2 LigneFacture doivent etre creees (une par lot)"
        assert lines[0].stock_lot_id == lot1.id
        assert lines[1].stock_lot_id == lot2.id
        assert lines[0].quantity == 3
        assert lines[1].quantity == 2

        # Verifier que les allocations sont creees pour chaque lot
        allocations = FactureProduitAllocation.objects.filter(
            facture_produit__facture=facture
        )
        assert allocations.count() == 2
        alloc_lot_ids = set(allocations.values_list("stock_lot_id", flat=True))
        assert alloc_lot_ids == {lot1.id, lot2.id}

        # Verifier que les MouvementStock SORTIE sont crees
        mouvements = MouvementStock.objects.filter(facture=facture)
        assert mouvements.count() >= 2, (
            "Au moins 2 mouvements de stock SORTIE doivent etre crees (un par lot)"
        )
        for mvt in mouvements:
            assert mvt.type_mouvement == MouvementStock.TypeMouvement.SORTIE
            assert mvt.quantite < 0  # les sorties sont negatives

        # Verifier que les lots ont ete decrements
        lot1.refresh_from_db()
        lot2.refresh_from_db()
        assert lot1.quantity_remaining == 27  # 30 - 3
        assert lot2.quantity_remaining == 18  # 20 - 2
