"""Tests de concurrence et d'idempotence sur la caisse (Phase 1 audit robustesse).

Couvre :
- double clôture concurrente → une seule ClotureCaisse
- clôture rejetée (409) → AUCUN mouvement manuel écrit (bug de commit fantôme)
- retry même Idempotency-Key → résultat mis en cache, pas de doublon
- mouvement manuel rétroactif daté end_date → non recompté à la clôture suivante
- deux encaissements concurrents de la même facture → pas de surpaiement
- deux ouvertures concurrentes d'une même caisse → un seul PosteVente actif

TransactionTestCase (et non TestCase) : chaque thread a sa propre connexion DB
et doit voir les données commitées — une transaction enveloppante les rendrait
invisibles (ou bloquerait le select_for_update).
"""
import threading
from decimal import Decimal

from django.contrib.auth.models import User
from django.db import connections
from django.db.models import Sum
from django.test import TransactionTestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from api.models import Caisse, ClotureCaisse, Facture, MouvementCaisse, PosteCaisse, PosteVente

LOCMEM_CACHES = {
    'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}
}


def _truncate_all_tables():
    """TransactionTestCase vide la base par TRUNCATE — or api_sessioncaisse
    est unmanaged (managed=False) : absente du flush standard, mais sa FK vers
    auth_user fait échouer TRUNCATE auth_user sur Postgres. On refait le flush
    en incluant la table unmanaged, puis on réémet post_migrate comme le
    flush standard (pattern repris de test_sale_double_finalization)."""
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


@override_settings(CACHES=LOCMEM_CACHES)
class ClotureCaisseConcurrenceTest(TransactionTestCase):
    def _fixture_teardown(self):
        _truncate_all_tables()

    def setUp(self):
        self.admin = User.objects.create_superuser(
            username='admin_clo', password='password', email='admin_clo@test.com'
        )
        self.caissier = User.objects.create_user(
            username='caissier_clo', password='password', email='caissier_clo@test.com'
        )

    def _client(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def _paiement_especes(self, user, montant=Decimal('1000.00')):
        facture = Facture.objects.create(
            total_ttc=montant, status=Facture.Status.PAYEE, created_by=user
        )
        Caisse.objects.create(
            facture=facture, montant=montant, mode_paiement='especes',
            statut='completee', user=user
        )
        return facture

    def test_double_cloture_concurrente_un_seul_enregistrement(self):
        """Deux POST /cloturer concurrents sur le même caissier → exactement
        une ClotureCaisse : le verrou sur le caissier sérialise les appels, le
        second est dédoublonné (409 période recouverte ou 400 aucun mouvement
        selon l'entrelacement)."""
        self._paiement_especes(self.caissier)
        barrier = threading.Barrier(2)
        results = []

        def cloturer():
            client = self._client(self.admin)
            try:
                barrier.wait()
                resp = client.post('/api/caisse/cloturer/', {
                    'montant_reel': '1000',
                    'user_id': self.caissier.id,
                }, format='json')
                results.append(resp.status_code)
            finally:
                connections.close_all()

        threads = [threading.Thread(target=cloturer) for _ in range(2)]
        for t in threads:
            t.start()
        for t in threads:
            t.join(timeout=60)
            self.assertFalse(t.is_alive(), 'Un thread clôture est resté bloqué')

        self.assertEqual(
            ClotureCaisse.objects.filter(user=self.caissier).count(), 1,
            f"Une seule clôture attendue, statuts obtenus : {results}"
        )
        self.assertEqual(results.count(200), 1, f"Un seul succès attendu : {results}")
        # Le perdant est dédoublonné soit par le check de période (409),
        # soit par "aucun mouvement" (400) selon l'entrelacement.
        self.assertIn(results[0] if results[0] != 200 else results[1], (400, 409))

    def test_cloture_dupliquee_409_sans_ecriture_fantome(self):
        """Regression : le 409 'période déjà clôturée' ne doit PAS commiter
        les mouvements manuels de la requête rejetée."""
        self._paiement_especes(self.caissier)
        client = self._client(self.admin)
        hier = timezone.now() - timezone.timedelta(days=1)

        resp1 = client.post('/api/caisse/cloturer/', {
            'montant_reel': '1000', 'user_id': self.caissier.id,
        }, format='json')
        self.assertEqual(resp1.status_code, 200)

        # date_debut explicite hier → recouvre la période déjà clôturée → 409.
        resp2 = client.post('/api/caisse/cloturer/', {
            'montant_reel': '1000',
            'user_id': self.caissier.id,
            'date_debut': hier.isoformat(),
            'mouvements_manuels': [
                {'motif': 'Sortie fantôme', 'montant': '200', 'type': 'SORTIE'}
            ],
        }, format='json')
        self.assertEqual(resp2.status_code, 409)
        self.assertEqual(
            MouvementCaisse.objects.filter(user=self.caissier).count(), 0,
            'Le 409 a commité un mouvement fantôme'
        )

    def test_idempotency_key_rejouee_retourne_resultat_cache(self):
        """Un retry avec la même Idempotency-Key renvoie le résultat mis en
        cache sans recréer clôture ni mouvements."""
        self._paiement_especes(self.caissier)
        client = self._client(self.admin)
        payload = {
            'montant_reel': '1000',
            'user_id': self.caissier.id,
            'mouvements_manuels': [
                {'motif': 'Sortie clôture', 'montant': '100', 'type': 'SORTIE'}
            ],
        }
        headers = {'HTTP_IDEMPOTENCY_KEY': 'cle-retry-cloture-1'}

        resp1 = client.post('/api/caisse/cloturer/', payload, format='json', **headers)
        self.assertEqual(resp1.status_code, 200, resp1.data)
        resp2 = client.post('/api/caisse/cloturer/', payload, format='json', **headers)
        self.assertEqual(resp2.status_code, 200)
        self.assertEqual(resp2.data['cloture']['id'], resp1.data['cloture']['id'])

        self.assertEqual(ClotureCaisse.objects.filter(user=self.caissier).count(), 1)
        self.assertEqual(MouvementCaisse.objects.filter(user=self.caissier).count(), 1)

    def test_mouvement_manuel_date_retroactive_non_recompte(self):
        """Un mouvement manuel saisi à la clôture est daté end_date (pas
        'maintenant') → la clôture suivante ne le recompte pas."""
        hier = timezone.now() - timezone.timedelta(days=1)
        hier_debut = hier.replace(hour=0, minute=0, second=0)
        hier_fin = hier.replace(hour=23, minute=59, second=59)
        self._paiement_especes(self.caissier)
        client = self._client(self.admin)

        # Clôture rétroactive sur hier avec une sortie manuelle.
        resp = client.post('/api/caisse/cloturer/', {
            'montant_reel': '1000',
            'user_id': self.caissier.id,
            'date_debut': hier_debut.isoformat(),
            'date_fin': hier_fin.isoformat(),
            'mouvements_manuels': [
                {'motif': 'Sortie hier', 'montant': '200', 'type': 'SORTIE'}
            ],
        }, format='json')
        self.assertEqual(resp.status_code, 200, resp.data)

        mouvement = MouvementCaisse.objects.get(motif='Sortie hier')
        self.assertLessEqual(
            mouvement.date, hier_fin,
            'Le mouvement manuel doit être daté dans la période clôturée'
        )

        # Un paiement aujourd'hui pour que la nouvelle clôture ait du contenu.
        # Sa période repart de date_fin d'hier → la sortie rétroactive n'est
        # pas recomptée dans ses totaux.
        self._paiement_especes(self.caissier, montant=Decimal('500.00'))
        resp2 = client.post('/api/caisse/cloturer/', {
            'montant_reel': '1500', 'user_id': self.caissier.id,
        }, format='json')
        self.assertEqual(resp2.status_code, 200, resp2.data)
        cloture2 = ClotureCaisse.objects.filter(user=self.caissier).order_by('-date').first()
        self.assertEqual(
            cloture2.total_sorties, Decimal('0'),
            "La sortie rétroactive d'hier a été recomptée dans la clôture d'aujourd'hui"
        )


@override_settings(CACHES=LOCMEM_CACHES)
class EncaissementConcurrenceTest(TransactionTestCase):
    """Concurrence des encaissements : le cap du reste à payer sous verrou
    facture doit empêcher le surpaiement inter-postes."""

    def _fixture_teardown(self):
        _truncate_all_tables()

    def setUp(self):
        self.admin = User.objects.create_superuser(
            username='admin_enc', password='password', email='admin_enc@test.com'
        )
        self.caissier = User.objects.create_superuser(
            username='caissier_enc', password='password', email='caissier_enc@test.com'
        )
        # Poste actif requis par _check_poste_vente.
        PosteVente.objects.create(
            nom='PV-TEST', vendeur=self.caissier, est_actif=True, mode_pos=True
        )
        self.facture = Facture.objects.create(
            total_ttc=Decimal('1000.00'),
            status=Facture.Status.VALIDEE,
            created_by=self.caissier,
        )

    def _client(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def test_deux_encaissements_concurrents_pas_de_surpaiement(self):
        """Deux POST /caisse/bulk_create/ concurrents de 1000 F chacun sur une
        facture de 1000 F → total encaissé == 1000 F max (le second est cappé
        au reste, donc 0 → rejeté par le montant > 0)."""
        barrier = threading.Barrier(2)
        results = []

        def payer():
            client = self._client(self.caissier)
            try:
                barrier.wait()
                resp = client.post('/api/caisse/bulk_create/', {
                    'items': [{
                        'facture': self.facture.id,
                        'mode_paiement': 'especes',
                        'montant': '1000',
                        'statut': 'completee',
                    }],
                }, format='json')
                results.append(resp.status_code)
            finally:
                connections.close_all()

        threads = [threading.Thread(target=payer) for _ in range(2)]
        for t in threads:
            t.start()
        for t in threads:
            t.join(timeout=60)
            self.assertFalse(t.is_alive(), 'Un thread encaissement est resté bloqué')

        total = Caisse.objects.filter(
            facture=self.facture, statut='completee'
        ).exclude(mode_paiement__in=['en_compte']).aggregate(
            s=Sum('montant')
        )['s'] or Decimal(0)
        self.assertLessEqual(
            total, Decimal('1000.00'),
            f'Surpaiement détecté : {total} encaissé pour une facture de 1000 (statuts : {results})'
        )

    def test_ouverture_caisse_concurrente_un_seul_poste_actif(self):
        """Deux POST /postes-vente/{caisse}/ouvrir/ concurrents → un seul
        PosteVente actif sur la caisse (verrou + index unique partiel)."""
        caisse = PosteCaisse.objects.create(nom='Caisse Test', code='CAISSE-T')
        barrier = threading.Barrier(2)
        results = []

        def ouvrir():
            client = self._client(self.admin)
            try:
                barrier.wait()
                resp = client.post(f'/api/postes-ventes/{caisse.id}/ouvrir/', {
                    'fond_de_caisse': '100'
                }, format='json')
                results.append(resp.status_code)
            finally:
                connections.close_all()

        threads = [threading.Thread(target=ouvrir) for _ in range(2)]
        for t in threads:
            t.start()
        for t in threads:
            t.join(timeout=60)
            self.assertFalse(t.is_alive(), 'Un thread ouverture est resté bloqué')

        actifs = PosteVente.objects.filter(caisse=caisse, est_actif=True).count()
        self.assertEqual(
            actifs, 1,
            f"Deux sessions actives sur la même caisse (statuts : {results})"
        )
