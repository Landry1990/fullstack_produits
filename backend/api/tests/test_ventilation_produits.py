"""
Tests du rapport « Ventilation des Produits »
(/api/rapports/ventilation_produits/).
"""
from datetime import datetime
from decimal import Decimal

from django.contrib.auth.models import User
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from ..models import Facture, FactureProduit, FactureProduitAllocation, Produit, StockLot

URL = '/api/rapports/ventilation_produits/'


def _rows(res):
    return res.data['results'] if isinstance(res.data, dict) else res.data


class VentilationProduitsTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_superuser(username='admin_vp', password='x')
        self.client.force_authenticate(user=self.user)

        self.produit = Produit.objects.create(
            name="Doliprane", cip1="V001", selling_price=Decimal('100'),
            cost_price=Decimal('60'), pmp=Decimal('60'), tva=Decimal('0'),
            stock=8, stock_reserve=2, rotation_moyenne=Decimal('5.50'),
        )
        self.lot = StockLot.objects.create(
            produit=self.produit, lot="LOT-V", quantity_initial=100,
            quantity_remaining=90, price_cost=Decimal('60'),
            date_reception=timezone.now(),
        )
        # Produit jamais vendu : ne doit pas apparaître.
        self.produit_muet = Produit.objects.create(
            name="Jamais vendu", cip1="V002", selling_price=Decimal('50'),
            cost_price=Decimal('30'), stock=12,
        )

    def _vendre(self, produit, date, quantite, ug=0):
        # Facture.date est auto_now_add : la date est posée via update().
        facture = Facture.objects.create(status=Facture.Status.PAYEE)
        Facture.objects.filter(pk=facture.pk).update(date=date)
        facture.refresh_from_db()
        fp = FactureProduit.objects.create(
            facture=facture, produit=produit, quantity=quantite,
            selling_price=Decimal('100'), tva=Decimal('0'),
        )
        FactureProduitAllocation.objects.create(
            facture_produit=fp, stock_lot=self.lot, quantity=quantite,
            quantity_free=ug, cost_price=Decimal('60'), selling_price=Decimal('100'),
        )
        return facture

    # ── Validation des paramètres ────────────────────────────────────────

    def test_mois_debut_requis(self):
        self.assertEqual(self.client.get(URL).status_code, 400)
        self.assertEqual(self.client.get(URL, {'mois_debut': 'abc'}).status_code, 400)
        self.assertEqual(self.client.get(URL, {'mois_debut': '2026-13'}).status_code, 400)
        self.assertEqual(self.client.get(URL, {'mois_debut': '2026-00'}).status_code, 400)
        self.assertEqual(self.client.get(URL, {'mois_debut': '2026-1'}).status_code, 400)

    def test_nb_mois_borne_1_a_12(self):
        base = {'mois_debut': '2026-01'}
        self.assertEqual(self.client.get(URL, {**base, 'nb_mois': '13'}).status_code, 400)
        self.assertEqual(self.client.get(URL, {**base, 'nb_mois': '0'}).status_code, 400)
        self.assertEqual(self.client.get(URL, {**base, 'nb_mois': '1.5'}).status_code, 400)
        self.assertEqual(self.client.get(URL, {**base, 'nb_mois': 'abc'}).status_code, 400)
        self.assertEqual(self.client.get(URL, {**base, 'nb_mois': '1'}).status_code, 200)
        self.assertEqual(self.client.get(URL, {**base, 'nb_mois': '12'}).status_code, 200)

    # ── Ventilation par mois ─────────────────────────────────────────────

    def test_ventilation_par_mois_avec_ug(self):
        # 5 vendues + 2 UG en janvier, 3 en mars, rien en février.
        self._vendre(self.produit, datetime(2026, 1, 15, 10, 0), 5, ug=2)
        self._vendre(self.produit, datetime(2026, 3, 20, 14, 0), 3)

        res = self.client.get(URL, {'mois_debut': '2026-01', 'nb_mois': '3'})
        self.assertEqual(res.status_code, 200)
        rows = _rows(res)
        self.assertEqual(len(rows), 1)

        row = rows[0]
        self.assertEqual(row['id'], self.produit.id)
        self.assertEqual(row['code'], self.produit.id)
        self.assertEqual(row['name'], 'Doliprane')
        self.assertEqual(row['2026-01'], 7)   # 5 vendues + 2 UG
        self.assertEqual(row['2026-02'], 0)
        self.assertEqual(row['2026-03'], 3)
        self.assertEqual(row['qte_total'], 10)
        self.assertEqual(row['rotation'], 5.5)
        self.produit.refresh_from_db()
        self.assertEqual(row['stock'], self.produit.total_stock)  # instantané rayon + réserve

    def test_periode_12_mois_a_cheval_sur_annees(self):
        self._vendre(self.produit, datetime(2025, 12, 10, 9, 0), 4)
        self._vendre(self.produit, datetime(2026, 11, 30, 23, 0), 6)
        # Hors période (décembre 2026) : ne doit pas compter.
        self._vendre(self.produit, datetime(2026, 12, 1, 0, 30), 9)

        res = self.client.get(URL, {'mois_debut': '2025-12', 'nb_mois': '12'})
        self.assertEqual(res.status_code, 200)
        rows = _rows(res)
        self.assertEqual(len(rows), 1)
        row = rows[0]
        self.assertEqual(row['2025-12'], 4)
        self.assertEqual(row['2026-11'], 6)
        self.assertNotIn('2026-12', row)
        self.assertEqual(row['qte_total'], 10)

    def test_produits_non_vendus_exclus_et_ligne_hors_periode(self):
        self._vendre(self.produit, datetime(2026, 5, 5, 12, 0), 2)

        res = self.client.get(URL, {'mois_debut': '2026-05', 'nb_mois': '1'})
        rows = _rows(res)
        self.assertEqual([r['id'] for r in rows], [self.produit.id])
        self.assertNotIn(self.produit_muet.id, [r['id'] for r in rows])

    def test_dernier_achat_et_vente(self):
        self.produit.dernier_achat = datetime(2026, 2, 10).date()
        self.produit.dernier_vente = datetime(2026, 3, 15).date()
        self.produit.save(update_fields=['dernier_achat', 'dernier_vente'])
        self._vendre(self.produit, datetime(2026, 3, 15, 11, 0), 1)

        res = self.client.get(URL, {'mois_debut': '2026-03', 'nb_mois': '1'})
        row = _rows(res)[0]
        self.assertEqual(row['dernier_achat'], '2026-02-10')
        self.assertEqual(row['dernier_vente'], '2026-03-15')

    def test_aucune_vente(self):
        res = self.client.get(URL, {'mois_debut': '2020-01', 'nb_mois': '6'})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(_rows(res), [])

    def test_facture_annulee_exclue(self):
        annulee = Facture.objects.create(status=Facture.Status.PAYEE, is_active=False)
        Facture.objects.filter(pk=annulee.pk).update(date=datetime(2026, 4, 10, 10, 0))
        fp = FactureProduit.objects.create(
            facture=annulee, produit=self.produit, quantity=7,
            selling_price=Decimal('100'), tva=Decimal('0'),
        )
        FactureProduitAllocation.objects.create(
            facture_produit=fp, stock_lot=self.lot, quantity=7,
            cost_price=Decimal('60'), selling_price=Decimal('100'),
        )

        res = self.client.get(URL, {'mois_debut': '2026-04', 'nb_mois': '1'})
        self.assertEqual(_rows(res), [])
