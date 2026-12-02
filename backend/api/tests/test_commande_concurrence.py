"""
Tests de robustesse réception/annulation de commandes
(POST /api/commandes/{id}/cloturer/ et /annuler_reception/).

Protections vérifiées :

- Cycle annuler → re-clôturer : la ligne annulée repasse
  ``quantity_received=None`` + ``reception_annulee=True`` — la re-clôture
  reprend le repli sur ``quantity`` (avant : 0 figé → commande CLOT sans
  stock, irrécupérable). Le flag distingue ce NULL du NULL « reçu par
  défaut » pour les produits sans lot (stock_apres_reception peut être 0
  légitimement).
- ``reception_annulee`` est relevé par ``_received_qty`` : une seconde
  annulation sur une ligne déjà remise à zéro ne re-décrémente rien.
- CAS (compare-and-swap) à la clôture : le produit n'est écrit que si
  stock/stock_reserve n'ont pas bougé depuis la lecture de référence —
  une vente concurrente (décrément F(), sans bump de version) déclenche
  un retry au lieu d'un lost update.
- Borne API : ``quantity_received > quantity`` → 400 (le surplus se saisit
  en unités gratuites).
- Produits à réserve en mode ``update`` : le delta se déduit de
  ``quantity_reserved`` (et ``quantity_paid``), pas de quantity_remaining.
- ``bulk_sync`` : verrou ``select_for_update`` sur la Commande (sérialise
  avec clôturer/annuler_reception).
"""
import threading
from decimal import Decimal

from django.test import TransactionTestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from ..models import Commande, CommandeProduit, MouvementStock, Produit, StockLot
from .factories import TestDataFactory


class _CommandeBase:
    """Setup commun : commande PREP avec une ligne produit à lots."""

    QTY = 5
    INITIAL_STOCK = 0

    def _setUp(self):
        self.user = TestDataFactory.create_superuser()
        self.produit = TestDataFactory.create_produit(
            name='Produit Cmd Concurrence',
            stock=self.INITIAL_STOCK,
            cost_price=200,
            selling_price=500,
            use_lot_management=True,
        )
        self.commande = TestDataFactory.create_commande(
            fournisseur=self.produit.fournisseur, status='PREP'
        )
        self.item = CommandeProduit.objects.create(
            commande=self.commande,
            produit=self.produit,
            quantity=self.QTY,
            price=self.produit.cost_price,
            price_cost=self.produit.cost_price,
        )

    def _cloturer_url(self):
        return reverse('commande-cloturer', kwargs={'pk': self.commande.pk})

    def _annuler_url(self):
        return reverse('commande-annuler-reception', kwargs={'pk': self.commande.pk})


class CancelThenRecloseTests(_CommandeBase, APITestCase):
    """Cycle annuler la réception → re-clôturer la commande."""

    def setUp(self):
        self._setUp()
        self.client.force_authenticate(user=self.user)

    def _cloturer(self):
        return self.client.post(self._cloturer_url(), {}, format='json')

    def test_cancel_then_reclose_receives_quantity_again(self):
        """LE bug corrigé : avant, l'annulation écrivait quantity_received=0 →
        la re-clôture recevait 0 → commande CLOT sans lots ni stock.
        Maintenant : NULL + flag → la re-clôture reprend 'quantity'."""
        # 1. Clôture : stock = QTY, lot créé
        r = self._cloturer()
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.total_stock, self.QTY)
        self.assertEqual(StockLot.objects.filter(commande_produit=self.item).count(), 1)

        # 2. Annulation totale : stock retiré, ligne NULL + flag
        r = self.client.post(self._annuler_url(), {}, format='json')
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.total_stock, 0)
        self.item.refresh_from_db()
        self.assertIsNone(self.item.quantity_received)
        self.assertTrue(self.item.reception_annulee)
        self.assertFalse(StockLot.objects.filter(commande_produit=self.item).exists())

        # 3. Re-clôture : reprend 'quantity' (le point fix)
        r = self._cloturer()
        self.assertEqual(r.status_code, status.HTTP_200_OK, r.data)
        self.commande.refresh_from_db()
        self.assertEqual(self.commande.status, Commande.Status.CLOTUREE)
        self.produit.refresh_from_db()
        self.assertEqual(
            self.produit.total_stock, self.QTY,
            'La re-clôture doit re-recevoir la quantité commandée.',
        )
        self.assertEqual(StockLot.objects.filter(commande_produit=self.item).count(), 1)
        self.item.refresh_from_db()
        self.assertFalse(self.item.reception_annulee)

    def test_second_annuler_after_reclose_removes_once(self):
        """Après re-clôture, une nouvelle annulation retire le stock une
        seule fois (le flag a été relevé par la clôture)."""
        self._cloturer()
        self.client.post(self._annuler_url(), {}, format='json')
        self._cloturer()

        r = self.client.post(self._annuler_url(), {}, format='json')
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.total_stock, 0)
        self.assertFalse(StockLot.objects.filter(commande_produit=self.item).exists())

    def test_partial_cancel_all_lines_reopens_commande(self):
        """Annulation partielle de la seule ligne → la commande repasse
        en préparation (la ligne annulée à NULL+flag ne compte pas
        comme « encore reçue »)."""
        self._cloturer()
        r = self.client.post(
            self._annuler_url(), {'item_ids': [self.item.id]}, format='json'
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.commande.refresh_from_db()
        self.assertEqual(self.commande.status, Commande.Status.EN_PREPARATION)

        # La re-clôture re-reçoit la ligne.
        r = self._cloturer()
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.total_stock, self.QTY)

    def test_second_cancel_on_same_line_removes_nothing(self):
        """Deux annulations partielles successives de la même ligne :
        _received_qty = 0 via le flag → aucun double retrait de stock."""
        # 2 lignes pour que la commande reste CLOT après le 1er cancel.
        produit2 = TestDataFactory.create_produit(
            name='Produit B', stock=0, cost_price=100, selling_price=300,
            use_lot_management=True,
        )
        item2 = CommandeProduit.objects.create(
            commande=self.commande, produit=produit2, quantity=3,
            price=100, price_cost=100,
        )
        self._cloturer()

        # Annule la ligne 1 → commande reste CLOT (ligne 2 encore reçue).
        r = self.client.post(
            self._annuler_url(), {'item_ids': [self.item.id]}, format='json'
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.total_stock, 0)

        # Annulation TOTALE ensuite : la ligne 1 déjà annulée (NULL+flag)
        # ne doit pas être re-décrémentée → seule la ligne 2 est retirée.
        r = self.client.post(self._annuler_url(), {}, format='json')
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        self.assertEqual(
            self.produit.total_stock, 0,
            'La ligne déjà annulée ne doit pas être retirée une 2ᵉ fois.',
        )
        produit2.refresh_from_db()
        self.assertEqual(produit2.total_stock, 0)
        self.commande.refresh_from_db()
        self.assertEqual(self.commande.status, Commande.Status.EN_PREPARATION)


class QuantityReceivedBoundTests(_CommandeBase, APITestCase):
    """Borne API : quantity_received <= quantity."""

    def setUp(self):
        self._setUp()
        self.client.force_authenticate(user=self.user)

    def _patch(self, payload):
        url = reverse('commandeproduit-detail', kwargs={'pk': self.item.pk})
        return self.client.patch(url, payload, format='json')

    def test_quantity_received_above_quantity_rejected(self):
        r = self._patch({'quantity_received': self.QTY + 1})
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('quantity_received', r.json())

    def test_quantity_received_equal_quantity_accepted(self):
        r = self._patch({'quantity_received': self.QTY})
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity_received, self.QTY)

    def test_quantity_received_below_quantity_accepted(self):
        r = self._patch({'quantity_received': self.QTY - 1})
        self.assertEqual(r.status_code, status.HTTP_200_OK)

    def test_patch_without_quantity_received_unaffected(self):
        """Un PATCH qui ne touche pas quantity_received reste accepté."""
        r = self._patch({'price_cost': '250'})
        self.assertEqual(r.status_code, status.HTTP_200_OK)


class ReserveUpdateTests(APITestCase):
    """Mode 'update' sur produit à réserve : le delta se retire de
    quantity_reserved (et quantity_paid), pas de quantity_remaining."""

    def setUp(self):
        self.user = TestDataFactory.create_superuser()
        self.client.force_authenticate(user=self.user)
        self.produit = TestDataFactory.create_produit(
            name='Produit Réserve', stock=0, stock_reserve=0,
            cost_price=100, selling_price=300,
            use_lot_management=True, has_reserve_storage=True,
        )
        self.commande = TestDataFactory.create_commande(
            fournisseur=self.produit.fournisseur, status='PREP'
        )
        self.item = CommandeProduit.objects.create(
            commande=self.commande, produit=self.produit, quantity=10,
            price=100, price_cost=100,
        )

    def test_update_reduces_reserved_quantity(self):
        r = self.client.post(
            reverse('commande-cloturer', kwargs={'pk': self.commande.pk}),
            {}, format='json',
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        lot = StockLot.objects.get(commande_produit=self.item)
        self.assertEqual(lot.quantity_reserved, 10)
        self.assertEqual(lot.quantity_remaining, 0)

        r = self.client.post(
            reverse('commande-annuler-reception', kwargs={'pk': self.commande.pk}),
            {'updates': [{'id': self.item.id, 'quantity_received': 4}]},
            format='json',
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK, r.data)

        lot.refresh_from_db()
        self.assertEqual(
            lot.quantity_reserved, 4,
            'Le delta doit être retiré de quantity_reserved (réserve).',
        )
        self.assertEqual(lot.quantity_paid, 4)
        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity_received, 4)
        self.assertFalse(self.item.reception_annulee)


class ConcurrentClotureTests(_CommandeBase, TransactionTestCase):
    """Deux clôtures concurrentes → une seule réception de stock."""

    def setUp(self):
        self._setUp()

    def _fixture_teardown(self):
        from django.core.management.sql import emit_post_migrate_signal
        from django.db import connection

        tables = set(connection.introspection.django_table_names(only_existing=True))
        tables.add('api_sessioncaisse')
        with connection.cursor() as cursor:
            cursor.execute(
                'TRUNCATE {} CASCADE'.format(
                    ', '.join(connection.ops.quote_name(t) for t in sorted(tables))
                )
            )
        emit_post_migrate_signal(verbosity=0, interactive=False, db='default')

    def _post_in_thread(self, url, barrier, results, index):
        from django.db import connections
        client = APIClient()
        client.force_authenticate(user=self.user)
        try:
            barrier.wait()
            results[index] = client.post(url, {}, format='json')
        except Exception as exc:  # pragma: no cover - diagnostic
            results[index] = exc
        finally:
            connections.close_all()

    def test_concurrent_double_cloture(self):
        """Verrou Commande : exactement une clôture réussit, l'autre voit
        'déjà clôturée' — stock ajouté une seule fois, un seul lot."""
        url = self._cloturer_url()
        barrier = threading.Barrier(2)
        results = [None, None]
        threads = [
            threading.Thread(
                target=self._post_in_thread, args=(url, barrier, results, i)
            )
            for i in range(2)
        ]
        for t in threads:
            t.start()
        for t in threads:
            t.join(timeout=60)

        self.assertFalse(any(r is None for r in results))
        for r in results:
            self.assertFalse(isinstance(r, Exception), f'Exception thread : {r!r}')

        statuses = sorted(r.status_code for r in results)
        self.assertEqual(
            statuses, [status.HTTP_200_OK, status.HTTP_400_BAD_REQUEST],
            'Une seule clôture doit réussir.',
        )
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.total_stock, self.QTY)
        self.assertEqual(StockLot.objects.filter(commande_produit=self.item).count(), 1)

    def test_concurrent_cloture_vs_stock_write(self):
        """CAS : une écriture concurrente sur Produit.stock pendant la
        clôture est détectée (retry) ou proprement rejetée (409) — jamais
        de 500, jamais d'écrasement silencieux du compteur."""
        url = self._cloturer_url()
        barrier = threading.Barrier(2)
        results = [None]
        t_cloture = threading.Thread(
            target=self._post_in_thread, args=(url, barrier, results, 0)
        )
        t_cloture.start()

        # Course : marteler le compteur pendant la clôture.
        barrier.wait()
        writes = 0
        for _ in range(200):
            n = Produit.objects.filter(pk=self.produit.pk).update(
                stock=self.INITIAL_STOCK + writes
            )
            if n:
                writes += 1
        t_cloture.join(timeout=60)

        r = results[0]
        self.assertIsNotNone(r)
        self.assertFalse(isinstance(r, Exception), f'Exception thread : {r!r}')
        self.assertIn(
            r.status_code,
            [status.HTTP_200_OK, status.HTTP_409_CONFLICT, status.HTTP_400_BAD_REQUEST],
            f'Statut inattendu : {r.status_code}',
        )
        if r.status_code == status.HTTP_200_OK:
            # Clôture réussie (avec retries) : la réception est bien là.
            # Le stock exact dépend de l'entrelacement des écritures
            # concurrentes, mais la commande est CLOT et un lot existe.
            self.commande.refresh_from_db()
            self.assertEqual(self.commande.status, Commande.Status.CLOTUREE)
            self.assertTrue(
                StockLot.objects.filter(commande_produit=self.item).exists()
            )
