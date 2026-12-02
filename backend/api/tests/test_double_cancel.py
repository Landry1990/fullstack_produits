"""
Tests de robustesse annulation / modification de vente
(POST /api/factures/{id}/annuler/ et /modifier/).

Protections vérifiées :

- ``select_for_update`` sur la Facture en entrée de ``cancel_invoice`` /
  ``modify_sale`` : deux appels concurrents sont sérialisés — le second
  relit le statut APRÈS le verrou (déjà ANNULEE → rejet propre) au lieu de
  restaurer le stock une seconde fois.
- ``@idempotent_action`` sur les actions : un retry réseau portant la même
  clé rejoue la réponse d'origine (pas de 400 "déjà annulée" bloquant).
- Re-check ANNULEE **sous le verrou** dans ``_cap_montant`` (caisse) :
  une annulation committée entre le check non verrouillé et l'acquisition
  du verrou ne laisse plus passer un paiement 'completee'.

CACHES est forcé en LocMemCache : sans REDIS_URL le cache par défaut est
DummyCache (add() → True sans persistance), ce qui désactiverait la
déduplication d'idempotence et rendrait le test dépendant de l'env.
"""
import threading
from decimal import Decimal

from django.test import TransactionTestCase, override_settings
from django.db import transaction
from django.urls import reverse
from rest_framework import status
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.test import APIClient, APITestCase

from ..models import Caisse, Facture, FactureProduit, MouvementStock
from .factories import TestDataFactory

LOCMEM_CACHES = {
    'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}
}


class _DoubleCancelBase:
    """Setup commun : une facture VAL déjà « vendue » (stock décrémenté)."""

    QUANTITY = 5
    INITIAL_STOCK = 50

    def _setUp(self):
        self.user = TestDataFactory.create_superuser()
        # Stock déjà décrémenté par la vente : reste INITIAL_STOCK - QUANTITY
        self.produit = TestDataFactory.create_produit(
            name='Produit Double Annulation',
            stock=self.INITIAL_STOCK - self.QUANTITY,
            cost_price=200,
            selling_price=500,
        )
        self.client_obj = TestDataFactory.create_client(name='Client DoubleCancel')
        self.session = TestDataFactory.create_session_caisse(user=self.user)
        self.facture = TestDataFactory.create_facture(
            client=self.client_obj,
            status=Facture.Status.VALIDEE,
            total_ttc=Decimal(str(self.QUANTITY * 500)),
        )
        FactureProduit.objects.create(
            facture=self.facture,
            produit=self.produit,
            quantity=self.QUANTITY,
            selling_price=Decimal('500'),
            discount=Decimal('0'),
            tva=Decimal('0'),
        )

    def _annuler_url(self):
        return reverse('facture-annuler', kwargs={'pk': self.facture.pk})

    def _modifier_payload(self, quantity):
        return {
            'produits': [{
                'produit': self.produit.id,
                'quantity': quantity,
                'selling_price': '500',
                'discount': '0',
                'tva': 0,
            }],
            'remise': '0',
        }

    def _restored_stock(self):
        return self.INITIAL_STOCK  # stock après une seule restauration


@override_settings(CACHES=LOCMEM_CACHES)
class DoubleCancelSequentialTests(_DoubleCancelBase, APITestCase):
    """Version séquentielle — déterministe."""

    def setUp(self):
        self._setUp()
        self.client.force_authenticate(user=self.user)

    def test_double_annuler_second_is_rejected_stock_restored_once(self):
        """Deux annulations de suite : la 2ᵉ voit ANNULEE sous le verrou →
        400, stock restauré une seule fois, un seul lot de mouvements."""
        url = self._annuler_url()

        r1 = self.client.post(url, {'motif': 'Erreur de saisie'}, format='json')
        self.assertEqual(r1.status_code, status.HTTP_200_OK)

        r2 = self.client.post(url, {'motif': 'Erreur de saisie'}, format='json')
        self.assertEqual(r2.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('déjà annulée', r2.json()['detail'])

        self.facture.refresh_from_db()
        self.assertEqual(self.facture.status, Facture.Status.ANNULEE)

        self.produit.refresh_from_db()
        self.assertEqual(
            self.produit.stock,
            self._restored_stock(),
            'Le stock doit être restauré une seule fois.',
        )
        retours = sum(
            MouvementStock.objects
            .filter(facture=self.facture, produit=self.produit)
            .values_list('quantite', flat=True)
        )
        self.assertEqual(retours, self.QUANTITY)

    def test_annuler_same_idempotency_key_replays_response(self):
        """Même payload + même clé : la 2ᵉ requête rejoue la réponse d'origine
        (200) au lieu d'échouer sur « déjà annulée » — couvre le retry réseau
        dont le 1er appel avait en fait réussi côté serveur."""
        url = self._annuler_url()
        payload = {'motif': 'Test', 'idempotency_key': 'cancel-seq-0001'}

        r1 = self.client.post(url, payload, format='json')
        self.assertEqual(r1.status_code, status.HTTP_200_OK)

        r2 = self.client.post(url, payload, format='json')
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        self.assertEqual(r2.json(), r1.json())

        self.produit.refresh_from_db()
        self.assertEqual(self.produit.stock, self._restored_stock())

    def test_double_modifier_same_key_single_adjustment(self):
        """Deux /modifier/ identiques (même clé) : le 2ᵉ rejoue la réponse —
        un seul Caisse d'ajustement, une seule restauration/ré-allocation."""
        # Un paiement existant déclenche la création d'un ajustement Caisse
        # (différence de total) — c'est l'effet observable du double appel.
        Caisse.objects.create(
            facture=self.facture,
            mode_paiement='especes',
            montant=Decimal('2500'),
            statut='completee',
            user=self.user,
        )
        url = reverse('facture-modifier', kwargs={'pk': self.facture.pk})
        payload = self._modifier_payload(quantity=2)
        payload['idempotency_key'] = 'modify-seq-0001'

        r1 = self.client.post(url, payload, format='json')
        self.assertEqual(r1.status_code, status.HTTP_200_OK, r1.json())

        r2 = self.client.post(url, payload, format='json')
        self.assertEqual(r2.status_code, status.HTTP_200_OK)

        ajustements = Caisse.objects.filter(
            facture=self.facture,
            reference__startswith='Ajustement modification',
        )
        self.assertEqual(
            ajustements.count(), 1,
            'Un seul ajustement de paiement ne doit être créé.',
        )
        # 2500 → 1000 = -1500 (remboursement de la différence).
        self.assertEqual(ajustements.get().montant, Decimal('-1500'))

        self.produit.refresh_from_db()
        # 45 → +5 restaurés → -2 ré-alloués = 48
        self.assertEqual(self.produit.stock, self.INITIAL_STOCK - 2)


@override_settings(CACHES=LOCMEM_CACHES)
class DoubleCancelConcurrentTests(_DoubleCancelBase, TransactionTestCase):
    """Version concurrente — 2 threads sur la même facture.

    TransactionTestCase : chaque thread a sa propre connexion DB et doit
    voir les données commitées (verrous select_for_update réels).
    """

    def setUp(self):
        self._setUp()

    def _fixture_teardown(self):
        # api_sessioncaisse est unmanaged (managed=False) : FK vers auth_user
        # qui fait échouer le TRUNCATE standard sur Postgres.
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

    def _post_in_thread(self, url, payload, barrier, results, index):
        """Worker : POST depuis un client/thread dédié."""
        from django.db import connections
        client = APIClient()
        client.force_authenticate(user=self.user)
        try:
            barrier.wait()
            results[index] = client.post(url, payload, format='json')
        except Exception as exc:  # pragma: no cover - diagnostic
            results[index] = exc
        finally:
            connections.close_all()

    def test_concurrent_double_annuler(self):
        """Deux annulations quasi-simultanées : exactement une réussit (200),
        l'autre échoue proprement (400 « déjà annulée ») — le stock n'est
        restauré qu'une fois, jamais deux."""
        url = self._annuler_url()
        barrier = threading.Barrier(2)
        results = [None, None]
        threads = [
            threading.Thread(
                target=self._post_in_thread,
                args=(url, {'motif': f'Test {i}'}, barrier, results, i),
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
            'Une seule annulation doit réussir.',
        )

        self.facture.refresh_from_db()
        self.assertEqual(self.facture.status, Facture.Status.ANNULEE)

        self.produit.refresh_from_db()
        self.assertEqual(
            self.produit.stock, self._restored_stock(),
            'Double restauration = stock gonflé : la course doit être perdue.',
        )

    def test_concurrent_annuler_vs_encaisser(self):
        """Course annulation ↔ encaissement : jamais de 500. Si le paiement
        perd la course (annulation commitée avant), il DOIT être rejeté
        (400) — jamais un 'completee' écrit après l'annulation."""
        cancel_url = self._annuler_url()
        pay_url = reverse('caisse-bulk-create')
        pay_payload = {
            'items': [{
                'facture': self.facture.id,
                'mode_paiement': 'especes',
                'montant': '2500',
                'statut': 'completee',
            }],
        }

        barrier = threading.Barrier(2)
        results = [None, None]
        t_cancel = threading.Thread(
            target=self._post_in_thread,
            args=(cancel_url, {'motif': 'Annulation'}, barrier, results, 0),
        )
        t_pay = threading.Thread(
            target=self._post_in_thread,
            args=(pay_url, pay_payload, barrier, results, 1),
        )
        for t in (t_cancel, t_pay):
            t.start()
        for t in (t_cancel, t_pay):
            t.join(timeout=60)

        self.assertFalse(any(r is None for r in results))
        for r in results:
            self.assertFalse(isinstance(r, Exception), f'Exception thread : {r!r}')
            self.assertNotEqual(r.status_code, 500)

        r_cancel, r_pay = results
        self.assertEqual(r_cancel.status_code, status.HTTP_200_OK)

        self.facture.refresh_from_db()
        self.assertEqual(self.facture.status, Facture.Status.ANNULEE)

        if r_pay.status_code != status.HTTP_201_CREATED:
            # Le paiement a perdu la course : rejet attendu, aucun enregistré.
            self.assertEqual(r_pay.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertFalse(
                Caisse.objects.filter(facture=self.facture, statut='completee').exists(),
                'Un paiement completee ne doit pas survivre sur une facture ANNULEE.',
            )
        # Si le paiement a gagné le verrou en premier, l'encaissement puis
        # l'annulation sont tous deux légitimes (flux avoir existant) :
        # le seul invariant interdit est couvert ci-dessus.


class CapMontantUnderLockTests(APITestCase):
    """``_cap_montant`` doit refuser une facture annulée/inactive SOUS le
    verrou — pas seulement via le check non verrouillé en amont."""

    def setUp(self):
        self.user = TestDataFactory.create_superuser()

    def test_cap_montant_rejects_cancelled_invoice_under_lock(self):
        from ..views.ventes.caisse import CaisseViewSet

        facture = TestDataFactory.create_facture(
            status=Facture.Status.ANNULEE,
            total_ttc=Decimal('1000.00'),
        )
        view = CaisseViewSet()

        with transaction.atomic():
            with self.assertRaises(DRFValidationError):
                view._cap_montant({
                    'facture': facture.id,
                    'mode_paiement': 'especes',
                    'montant': '1000',
                })

    def test_cap_montant_rejects_inactive_invoice_under_lock(self):
        from ..views.ventes.caisse import CaisseViewSet

        facture = TestDataFactory.create_facture(
            status=Facture.Status.VALIDEE,
            total_ttc=Decimal('1000.00'),
        )
        facture.is_active = False
        facture.save(update_fields=['is_active'])

        view = CaisseViewSet()
        with transaction.atomic():
            with self.assertRaises(DRFValidationError):
                view._cap_montant({
                    'facture': facture.id,
                    'mode_paiement': 'especes',
                    'montant': '1000',
                })
