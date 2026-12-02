"""Tests Phase 4 (audit robustesse — inventaire) :

1. Toute écriture de ligne sur un inventaire VALIDEE → 400
   (lignes POST, lignes/bulk, bulk-delete, import-csv, merge,
   merge-duplicates, pre_populate, LigneInventaireViewSet c/u/d).
2. Fusion : EN_COURS exigé des deux côtés, stock_theorique NON sommé
   (référence système, pas un comptage), source soft-deletée.
3. Bulk `mode: 'replace'` : la saisie web est absolue, pas additive.
4. Concurrence : une écriture bloquée par le verrou Inventaire pendant
   une validation voit VALIDEE au déblocage → rejetée (TransactionTestCase).
"""
import threading

from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection, connections, transaction
from django.test import TestCase, TransactionTestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from api.models import Inventaire, LigneInventaire
from api.tests.factories import TestDataFactory


def _truncate_all_tables():
    """TransactionTestCase vide la base par TRUNCATE — or api_sessioncaisse
    est unmanaged (managed=False) : absente du flush standard, mais sa FK vers
    auth_user fait échouer TRUNCATE auth_user sur Postgres. On refait le flush
    en incluant la table unmanaged, puis on réémet post_migrate comme le
    flush standard (pattern repris de test_cloture_concurrence)."""
    from django.core.management.sql import emit_post_migrate_signal

    tables = set(connection.introspection.django_table_names(only_existing=True))
    tables.add('api_sessioncaisse')
    with connection.cursor() as cursor:
        cursor.execute(
            'TRUNCATE {} CASCADE'.format(
                ', '.join(connection.ops.quote_name(t) for t in sorted(tables))
            )
        )
    emit_post_migrate_signal(verbosity=0, interactive=False, db='default')


class InventaireValidatedWritesTest(TestCase):
    """Tous les endpoints d'écriture doivent rejeter un inventaire VALIDEE."""

    def setUp(self):
        self.client = APIClient()
        self.factory = TestDataFactory()
        self.user = self.factory.create_superuser(
            username='admin_inv_writes', password='password'
        )
        self.client.force_authenticate(user=self.user)
        self.fournisseur = self.factory.create_fournisseur(
            name='F-InvW', email='finvw@test.com', phone='111111111'
        )
        self.produit = self.factory.create_produit(
            name='ProdInvW', stock=20, use_lot_management=False,
            fournisseur=self.fournisseur,
        )
        self.inventaire = Inventaire.objects.create(
            description='Inv validé', status=Inventaire.Status.VALIDEE,
            created_by=self.user,
        )
        self.ligne = LigneInventaire.objects.create(
            inventaire=self.inventaire, produit=self.produit,
            stock_theorique=20, quantite_physique=20, ecart=0,
        )

    # --- Endpoints InventaireViewSet ---

    def test_post_ligne_rejected_on_validated(self):
        res = self.client.post(
            reverse('inventaire-lignes', args=[self.inventaire.id]),
            {'produit': self.produit.id, 'quantite_physique': 5},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.inventaire.lignes.count(), 1)

    def test_get_lignes_still_allowed_on_validated(self):
        res = self.client.get(reverse('inventaire-lignes', args=[self.inventaire.id]))
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_bulk_lignes_rejected_on_validated(self):
        res = self.client.post(
            reverse('inventaire-bulk-lignes', args=[self.inventaire.id]),
            {'lignes': [{'produit': self.produit.id, 'quantite_physique': 5}]},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_bulk_delete_rejected_on_validated(self):
        res = self.client.post(
            reverse('inventaire-bulk-delete-lignes', args=[self.inventaire.id]),
            {'ids': [self.ligne.id]},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(LigneInventaire.objects.filter(id=self.ligne.id).exists())

    def test_import_csv_rejected_on_validated(self):
        csv_file = SimpleUploadedFile(
            'inv.csv', b'cip;quantite\n123;5\n', content_type='text/csv'
        )
        res = self.client.post(
            reverse('inventaire-import-csv', args=[self.inventaire.id]),
            {'file': csv_file},
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_pre_populate_rejected_on_validated(self):
        res = self.client.post(
            reverse('inventaire-pre-populate', args=[self.inventaire.id]),
            {},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_merge_duplicates_rejected_on_validated(self):
        res = self.client.post(
            reverse('inventaire-merge-duplicates', args=[self.inventaire.id]),
            {},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_merge_target_validated_rejected(self):
        source = Inventaire.objects.create(description='Source', created_by=self.user)
        res = self.client.post(
            reverse('inventaire-merge', args=[self.inventaire.id]),
            {'source_inventaire_id': source.id},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        source.refresh_from_db()
        self.assertTrue(source.is_active)

    def test_merge_source_validated_rejected(self):
        target = Inventaire.objects.create(description='Cible', created_by=self.user)
        res = self.client.post(
            reverse('inventaire-merge', args=[target.id]),
            {'source_inventaire_id': self.inventaire.id},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.inventaire.refresh_from_db()
        self.assertTrue(self.inventaire.is_active)

    # --- LigneInventaireViewSet (chemin PDA / PATCH web) ---

    def test_create_ligne_rejected_on_validated(self):
        res = self.client.post(
            reverse('ligneinventaire-list'),
            {'inventaire': self.inventaire.id, 'produit': self.produit.id,
             'quantite_physique': 3},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.inventaire.lignes.count(), 1)

    def test_patch_ligne_rejected_on_validated(self):
        res = self.client.patch(
            reverse('ligneinventaire-detail', args=[self.ligne.id]),
            {'quantite_physique': 99},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.ligne.refresh_from_db()
        self.assertEqual(self.ligne.quantite_physique, 20)

    def test_delete_ligne_rejected_on_validated(self):
        res = self.client.delete(
            reverse('ligneinventaire-detail', args=[self.ligne.id]),
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(LigneInventaire.objects.filter(id=self.ligne.id).exists())


class InventaireMergeTest(TestCase):
    """Sémantique de fusion : quantités physiques sommées, théorique conservé,
    source soft-deletée."""

    def setUp(self):
        self.client = APIClient()
        self.factory = TestDataFactory()
        self.user = self.factory.create_superuser(
            username='admin_inv_merge', password='password'
        )
        self.client.force_authenticate(user=self.user)
        self.fournisseur = self.factory.create_fournisseur(
            name='F-Merge', email='fmerge@test.com', phone='222222222'
        )
        self.produit = self.factory.create_produit(
            name='ProdMerge', stock=10, use_lot_management=False,
            fournisseur=self.fournisseur,
        )

    def test_merge_two_en_cours_sums_physical_not_theoretical(self):
        target = Inventaire.objects.create(description='Cible', created_by=self.user)
        source = Inventaire.objects.create(description='Source', created_by=self.user)
        LigneInventaire.objects.create(
            inventaire=target, produit=self.produit,
            stock_theorique=10, quantite_physique=8, ecart=-2,
        )
        LigneInventaire.objects.create(
            inventaire=source, produit=self.produit,
            stock_theorique=10, quantite_physique=5, ecart=-5,
        )

        res = self.client.post(
            reverse('inventaire-merge', args=[target.id]),
            {'source_inventaire_id': source.id},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK, res.data)

        ligne = target.lignes.get(produit=self.produit)
        # Comptages physiques sommés, mais stock_theorique NON doublé :
        # c'est la même référence système pour les deux comptages.
        self.assertEqual(ligne.quantite_physique, 13)
        self.assertEqual(ligne.stock_theorique, 10)
        self.assertEqual(ligne.ecart, 3)

        # Source soft-deletée (traçabilité conservée, pas de delete dur).
        source.refresh_from_db()
        self.assertFalse(source.is_active)
        self.assertEqual(source.deleted_by, self.user)

    def test_merge_source_not_found(self):
        target = Inventaire.objects.create(description='Cible', created_by=self.user)
        res = self.client.post(
            reverse('inventaire-merge', args=[target.id]),
            {'source_inventaire_id': 999999},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)


class InventaireBulkReplaceTest(TestCase):
    """mode 'replace' : la saisie web est absolue — un envoi rejoué ne
    doit pas sur-compter (le mode 'add' historique le faisait)."""

    def setUp(self):
        self.client = APIClient()
        self.factory = TestDataFactory()
        self.user = self.factory.create_superuser(
            username='admin_inv_repl', password='password'
        )
        self.client.force_authenticate(user=self.user)
        self.produit = self.factory.create_produit(
            name='ProdRepl', stock=20, use_lot_management=False,
        )
        self.inventaire = Inventaire.objects.create(
            description='Inv en cours', created_by=self.user,
        )
        self.ligne = LigneInventaire.objects.create(
            inventaire=self.inventaire, produit=self.produit,
            stock_theorique=20, quantite_physique=5, ecart=-15,
        )
        self.url = reverse('inventaire-bulk-lignes', args=[self.inventaire.id])

    def test_replace_mode_replaces_not_adds(self):
        payload = {'lignes': [{
            'produit': self.produit.id,
            'quantite_physique': 3,
            'mode': 'replace',
        }]}
        res = self.client.post(self.url, payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.ligne.refresh_from_db()
        self.assertEqual(self.ligne.quantite_physique, 3)

    def test_add_mode_still_adds(self):
        payload = {'lignes': [{
            'produit': self.produit.id,
            'quantite_physique': 3,
            'mode': 'add',
        }]}
        res = self.client.post(self.url, payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.ligne.refresh_from_db()
        self.assertEqual(self.ligne.quantite_physique, 8)


class InventaireWriteDuringValidateTest(TransactionTestCase):
    """Une écriture de ligne qui attend le verrou Inventaire pendant une
    validation voit le statut VALIDEE au déblocage → 400, pas d'écriture
    sur un inventaire clos."""

    def _fixture_teardown(self):
        _truncate_all_tables()

    def setUp(self):
        self.factory = TestDataFactory()
        self.user = self.factory.create_superuser(
            username='admin_inv_race', password='password'
        )
        self.produit = self.factory.create_produit(
            name='ProdRace', stock=20, use_lot_management=False,
        )
        self.inventaire = Inventaire.objects.create(
            description='Inv race', created_by=self.user,
        )
        LigneInventaire.objects.create(
            inventaire=self.inventaire, produit=self.produit,
            stock_theorique=20, quantite_physique=20, ecart=0,
        )

    def test_ligne_write_blocked_by_lock_then_rejected(self):
        url = reverse('inventaire-lignes', args=[self.inventaire.id])
        results = []

        def writer():
            client = APIClient()
            client.force_authenticate(user=self.user)
            try:
                resp = client.post(url, {
                    'produit': self.produit.id, 'quantite_physique': 5,
                }, format='json')
                results.append(resp.status_code)
            finally:
                connections.close_all()

        # Le thread principal détient le verrou Inventaire : l'écriture
        # concurrente attend, puis voit VALIDEE au déblocage.
        with transaction.atomic():
            Inventaire.objects.select_for_update().get(pk=self.inventaire.pk)
            t = threading.Thread(target=writer)
            t.start()
            t.join(timeout=5)
            self.inventaire.status = Inventaire.Status.VALIDEE
            self.inventaire.save(update_fields=['status'])

        t.join(timeout=30)
        self.assertFalse(t.is_alive(), 'Le writer est resté bloqué')
        self.assertEqual(results, [status.HTTP_400_BAD_REQUEST])
        # Aucune ligne ajoutée après validation.
        self.assertEqual(self.inventaire.lignes.count(), 1)
