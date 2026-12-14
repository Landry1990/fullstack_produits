from copy import deepcopy
from unittest.mock import patch

from django.core.cache import cache
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from api.audit_helpers import log_audit
from api.models import AuditLog, ClotureCaisse, Commande, PharmacySettings, PosteCaisse, PosteVente

from .factories import TestDataFactory


class CashClosurePermissionTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.viewer = TestDataFactory.create_user(username='closure-viewer')
        cls.other = TestDataFactory.create_user(username='closure-other')
        cls.admin = TestDataFactory.create_superuser(username='closure-admin')
        cls.own_closure = ClotureCaisse.objects.create(user=cls.viewer, montant_reel=0, montant_theorique=0)
        cls.other_closure = ClotureCaisse.objects.create(user=cls.other, montant_reel=0, montant_theorique=0)

    def setUp(self):
        self.client.force_authenticate(user=self.viewer)

    def test_cash_and_staff_permissions_do_not_grant_closure_delegation(self):
        self.viewer.is_staff = True
        self.viewer.save(update_fields=['is_staff'])
        profile = self.viewer.profile
        profile.can_cash_out = profile.can_view_cash_sessions = profile.can_view_cash_totals = True
        profile.save(update_fields=['can_cash_out', 'can_view_cash_sessions', 'can_view_cash_totals'])
        for target in (self.viewer, self.other):
            with self.subTest(target=target.pk):
                response = self.client.post(reverse('caisse-cloturer'), {
                    'user_id': target.pk, 'montant_reel': 0, 'is_superuser': True,
                    'validated_by_id': self.admin.pk,
                }, format='json')
                self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(ClotureCaisse.objects.count(), 2)

    def closing_payload(self):
        return {
            'user_id': self.other.pk, 'montant_reel': 100,
            'mouvements_manuels': [{'type': 'ENTREE', 'montant': 100, 'motif': 'Fond de caisse test'}],
        }

    def test_superuser_can_close_another_users_cash_register(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.post(reverse('caisse-cloturer'), self.closing_payload(), format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual(ClotureCaisse.objects.count(), 3)
        self.assertEqual(ClotureCaisse.objects.latest('pk').cloture_par_id, self.admin.pk)

    def test_named_delegate_can_close_and_revocation_takes_effect_immediately(self):
        profile = self.viewer.profile
        profile.can_close_cash = True
        profile.save(update_fields=['can_close_cash'])
        response = self.client.post(reverse('caisse-cloturer'), self.closing_payload(), format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        closure = ClotureCaisse.objects.latest('pk')
        self.assertEqual(closure.cloture_par_id, self.viewer.pk)
        self.assertEqual(closure.user_id, self.other.pk)
        profile.can_close_cash = False
        profile.save(update_fields=['can_close_cash'])
        self.assertEqual(self.client.post(reverse('caisse-cloturer'), self.closing_payload(), format='json').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(ClotureCaisse.objects.count(), 3)

    def test_only_superuser_can_grant_and_revoke_delegation_via_user_api(self):
        self.client.force_authenticate(user=self.admin)
        url = reverse('user-detail', args=[self.viewer.pk])
        response = self.client.patch(url, {'profile': {'can_close_cash': True}}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.viewer.refresh_from_db()
        self.assertTrue(self.viewer.profile.can_close_cash)
        self.viewer.is_staff = True
        self.viewer.save(update_fields=['is_staff'])
        self.client.force_authenticate(user=self.viewer)
        response = self.client.patch(url, {'profile': {'can_close_cash': False}}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.viewer.refresh_from_db()
        self.assertTrue(self.viewer.profile.can_close_cash)
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.patch(url, {'profile': {'can_close_cash': False}}, format='json').status_code, status.HTTP_200_OK)
        self.viewer.refresh_from_db()
        self.assertFalse(self.viewer.profile.can_close_cash)
        self.client.force_authenticate(user=self.viewer)
        self.assertEqual(self.client.patch(url, {'profile': {'can_close_cash': True}}, format='json').status_code, status.HTTP_400_BAD_REQUEST)
        self.viewer.refresh_from_db()
        self.assertFalse(self.viewer.profile.can_close_cash)

    def test_delegation_cannot_be_applied_to_a_role_or_smuggled_in_derogations(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.post(reverse('user-apply-to-role'), {
            'role': 'VENDEUR', 'profile': {'can_close_cash': True},
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        response = self.client.patch(reverse('user-detail', args=[self.viewer.pk]), {
            'profile': {'derogations': {'can_close_cash': True}},
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.viewer.refresh_from_db()
        self.assertFalse(self.viewer.profile.can_close_cash)

    def test_user_only_sees_own_closures_and_cannot_request_anothers_report(self):
        response = self.client.get(reverse('cloturecaisse-list'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 1)
        for route in ('cloturecaisse-detail', 'cloturecaisse-ventes'):
            with self.subTest(route=route):
                self.assertEqual(self.client.get(reverse(route, args=[self.other_closure.pk])).status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get(reverse('cloturecaisse-ventes', args=[self.own_closure.pk])).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(reverse('cloturecaisse-list'), {'user_id': self.other.pk}).data['count'], 0)

    def test_totals_permission_is_required_for_all_closure_read_routes(self):
        profile = self.viewer.profile
        profile.can_view_cash_totals = False
        profile.can_view_cash_sessions = True
        profile.save(update_fields=['can_view_cash_totals', 'can_view_cash_sessions'])
        urls = [reverse('cloturecaisse-list'), reverse('cloturecaisse-performances-caissiers')]
        urls.extend(reverse(route, args=[self.own_closure.pk]) for route in ('cloturecaisse-detail', 'cloturecaisse-ventes'))
        for url in urls:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, status.HTTP_403_FORBIDDEN)

    def test_session_permission_allows_cross_cashier_read_but_not_closure(self):
        profile = self.viewer.profile
        profile.can_view_cash_sessions = True
        profile.save(update_fields=['can_view_cash_sessions'])
        self.assertEqual(self.client.get(reverse('cloturecaisse-list')).data['count'], 2)
        self.assertEqual(self.client.get(reverse('cloturecaisse-ventes', args=[self.other_closure.pk])).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.post(reverse('caisse-cloturer'), {'user_id': self.other.pk, 'montant_reel': 0}, format='json').status_code, status.HTTP_403_FORBIDDEN)

    def test_performance_aggregation_obeys_the_same_cashier_scope(self):
        response = self.client.get(reverse('cloturecaisse-performances-caissiers'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([row['user_id'] for row in response.data], [self.viewer.pk])
        self.assertEqual(self.client.get(reverse('cloturecaisse-performances-caissiers'), {'user_id': self.other.pk}).data, [])


class SudoVerificationThrottleTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.operator = TestDataFactory.create_user(username='sudo-throttle-operator')
        cls.other = TestDataFactory.create_user(username='sudo-throttle-other')
        cls.admin = TestDataFactory.create_superuser(username='sudo-throttle-admin', password='SudoTestPass99')

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.client.force_authenticate(user=self.operator)
        self.url = reverse('user-verify-password')

    def verify(self, password='incorrect', ip='192.0.2.21'):
        return self.client.post(self.url, {'password': password}, format='json',
                                REMOTE_ADDR=ip, HTTP_X_FORWARDED_FOR=ip)

    def test_connected_user_is_limited_even_when_ip_changes(self):
        for index in range(5):
            self.assertEqual(self.verify(ip=f'192.0.2.{index + 30}').status_code, 403)
        response = self.verify('SudoTestPass99', ip='192.0.2.99')
        self.assertEqual(response.status_code, 429)
        self.assertGreater(int(response['Retry-After']), 0)

    def test_switching_users_does_not_bypass_ip_limit(self):
        for _ in range(5):
            self.assertEqual(self.verify().status_code, 403)
        self.client.force_authenticate(user=self.other)
        self.assertEqual(self.verify('SudoTestPass99').status_code, 429)

    def test_another_user_on_another_ip_can_still_validate(self):
        for _ in range(5):
            self.verify()
        self.client.force_authenticate(user=self.other)
        response = self.verify('SudoTestPass99', ip='192.0.2.22')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['user']['id'], self.admin.pk)

    def test_validation_resumes_after_rate_limit_window(self):
        with patch('rest_framework.throttling.SimpleRateThrottle.timer', return_value=1000):
            for _ in range(5):
                self.verify()
            self.assertEqual(self.verify().status_code, 429)
        with patch('rest_framework.throttling.SimpleRateThrottle.timer', return_value=1061):
            self.assertEqual(self.verify('SudoTestPass99').status_code, 200)


class OrderDeletionPermissionTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.operator = TestDataFactory.create_user(username='order-delete-operator')
        cls.admin = TestDataFactory.create_superuser(username='order-delete-admin', password='DeleteTestPass99')
        cls.supplier = TestDataFactory.create_fournisseur()

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.client.force_authenticate(user=self.operator)

    def delete_order(self, mode, **credentials):
        order = TestDataFactory.create_commande(fournisseur=self.supplier, status=Commande.Status.EN_PREPARATION)
        if mode == 'single':
            response = self.client.delete(reverse('commande-detail', args=[order.pk]), credentials, format='json')
        elif mode == 'bulk':
            response = self.client.post(reverse('commande-bulk-delete'), {'ids': [order.pk], **credentials}, format='json')
        else:
            target = TestDataFactory.create_commande(fournisseur=self.supplier, status=Commande.Status.EN_PREPARATION)
            response = self.client.post(reverse('commande-merge', args=[target.pk]),
                                        {'source_commande_id': order.pk, **credentials}, format='json')
        return order, response

    def assert_order_untouched(self, order):
        self.assertTrue(Commande.objects.filter(pk=order.pk).exists())
        order.refresh_from_db()
        self.assertTrue(order.is_active)
        self.assertIsNone(order.deleted_by_id)
        self.assertIsNone(order.deleted_at)

    def test_ordinary_user_cannot_delete_single_order(self):
        order, response = self.delete_order('single')
        self.assertEqual(response.status_code, 403)
        self.assert_order_untouched(order)

    def test_ordinary_user_cannot_bulk_delete_orders(self):
        order, response = self.delete_order('bulk')
        self.assertEqual(response.status_code, 403)
        self.assert_order_untouched(order)

    def test_ordinary_user_cannot_delete_order_through_merge(self):
        order, response = self.delete_order('merge')
        self.assertEqual(response.status_code, 403)
        self.assert_order_untouched(order)

    def test_permission_holder_can_delete_on_all_paths(self):
        profile = self.operator.profile
        profile.can_delete_commande = True
        profile.save(update_fields=['can_delete_commande'])
        for mode, expected in (('single', 204), ('bulk', 200), ('merge', 200)):
            with self.subTest(mode=mode):
                order, response = self.delete_order(mode)
                self.assertEqual(response.status_code, expected, response.data)
                if mode != 'merge':
                    order.refresh_from_db()
                    self.assertFalse(order.is_active)
                    self.assertEqual(order.deleted_by_id, self.operator.pk)
                else:
                    self.assertFalse(Commande.objects.filter(pk=order.pk).exists())

    def test_superuser_can_delete_on_all_paths(self):
        self.client.force_authenticate(user=self.admin)
        for mode, expected in (('single', 204), ('bulk', 200), ('merge', 200)):
            with self.subTest(mode=mode):
                _, response = self.delete_order(mode)
                self.assertEqual(response.status_code, expected, response.data)

    def test_valid_sudo_can_delete_and_records_validator(self):
        for mode, expected in (('single', 204), ('bulk', 200), ('merge', 200)):
            with self.subTest(mode=mode):
                order, response = self.delete_order(mode, validated_by_id=self.admin.pk, sudo_password='DeleteTestPass99')
                self.assertEqual(response.status_code, expected, response.data)
                if mode != 'merge':
                    order.refresh_from_db()
                    self.assertEqual(order.deleted_by_id, self.admin.pk)

    def test_validator_id_without_password_cannot_delete(self):
        for mode in ('single', 'bulk', 'merge'):
            with self.subTest(mode=mode):
                order, response = self.delete_order(mode, validated_by_id=self.admin.pk)
                self.assertIn(response.status_code, (400, 403))
                self.assert_order_untouched(order)

    def test_wrong_sudo_password_cannot_delete(self):
        for mode in ('single', 'bulk', 'merge'):
            with self.subTest(mode=mode):
                order, response = self.delete_order(mode, validated_by_id=self.admin.pk, sudo_password='incorrect')
                self.assertEqual(response.status_code, 403)
                self.assert_order_untouched(order)


class AuditSecretRedactionTests(APITestCase):
    def test_helper_redacts_nested_credentials_without_mutating_input(self):
        details = {
            'city': 'Yaoundé',
            'telegram_bot_token': 'fake-telegram-value',
            'whatsapp_access_token': 'fake-whatsapp-value',
            'cloud_backup_access_key': 'fake-access-value',
            'cloud_backup_secret_key': 'fake-secret-value',
            'sudo': {'sudo_password': 'fake-sudo-value', 'validated_by_id': 123},
            'items': [{'Authorization': 'fake-header-value', 'amount': 42},
                      {'apiKey': 'fake-api-value', 'password': 'fake-password-value'}],
        }
        original = deepcopy(details)
        entry = log_audit(None, AuditLog.Action.UPDATE, 'PharmacySettings', 1, 'Test de filtrage', details)
        self.assertIsNotNone(entry)
        entry.refresh_from_db()
        self.assertEqual(entry.details, {
            'city': 'Yaoundé',
            'telegram_bot_token': '[REDACTED]',
            'whatsapp_access_token': '[REDACTED]',
            'cloud_backup_access_key': '[REDACTED]',
            'cloud_backup_secret_key': '[REDACTED]',
            'sudo': {'sudo_password': '[REDACTED]', 'validated_by_id': 123},
            'items': [{'Authorization': '[REDACTED]', 'amount': 42},
                      {'apiKey': '[REDACTED]', 'password': '[REDACTED]'}],
        })
        self.assertEqual(details, original)

    def test_settings_update_does_not_copy_stored_secrets_into_audit(self):
        admin = TestDataFactory.create_superuser(username='audit-settings-admin')
        self.client.force_authenticate(user=admin)
        PharmacySettings.objects.update_or_create(pk=1, defaults={
            'telegram_bot_token': 'fake-stored-telegram',
            'whatsapp_access_token': 'fake-stored-whatsapp',
            'cloud_backup_access_key': 'fake-stored-access',
            'cloud_backup_secret_key': 'fake-stored-secret',
        })
        response = self.client.put(reverse('pharmacy-settings'), {'city': 'Douala'}, format='json')
        self.assertEqual(response.status_code, 200)
        entry = AuditLog.objects.filter(model_name='PharmacySettings', action=AuditLog.Action.UPDATE).latest('pk')
        for field in ('telegram_bot_token', 'whatsapp_access_token', 'cloud_backup_access_key', 'cloud_backup_secret_key'):
            with self.subTest(field=field):
                self.assertEqual(entry.details[field], '[REDACTED]')
        self.assertEqual(entry.details['city'], 'Douala')
        settings = PharmacySettings.objects.get(pk=1)
        self.assertEqual(settings.telegram_bot_token, 'fake-stored-telegram')
        self.assertEqual(response.data['telegram_bot_token'], 'fake-stored-telegram')


class SettingsPermissionTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = TestDataFactory.create_user(username='settings-user')
        self.admin = TestDataFactory.create_superuser(username='settings-admin')

    def tearDown(self):
        cache.clear()

    def test_invoice_settings_read_requires_authentication_even_after_cache_prime(self):
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.get(reverse('invoice-settings')).status_code, status.HTTP_200_OK)

        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(reverse('invoice-settings')).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_regular_user_can_read_but_cannot_update_invoice_settings(self):
        self.client.force_authenticate(user=self.user)
        self.assertEqual(self.client.get(reverse('invoice-settings')).status_code, status.HTTP_200_OK)

        response = self.client.put(
            reverse('invoice-settings'),
            {'centralized_cash_register': False},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_update_invoice_settings(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.put(
            reverse('invoice-settings'),
            {'centralized_cash_register': False},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data['centralized_cash_register'])

    def test_pharmacy_settings_read_requires_authentication_even_after_cache_prime(self):
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.get(reverse('pharmacy-settings')).status_code, status.HTTP_200_OK)

        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(reverse('pharmacy-settings')).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_regular_user_can_read_but_cannot_update_pharmacy_settings(self):
        PharmacySettings.objects.get_or_create(pk=1)
        self.client.force_authenticate(user=self.user)
        self.assertEqual(self.client.get(reverse('pharmacy-settings')).status_code, status.HTTP_200_OK)

        response = self.client.put(
            reverse('pharmacy-settings'),
            {'pharmacy_name': 'Modification interdite'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_update_pharmacy_settings(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.put(
            reverse('pharmacy-settings'),
            {'city': 'Yaoundé'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['city'], 'Yaoundé')


class CashRegisterAdministrationPermissionTests(APITestCase):
    def setUp(self):
        self.owner = TestDataFactory.create_user(username='register-owner')
        self.other = TestDataFactory.create_user(username='register-other')
        self.admin = TestDataFactory.create_superuser(username='register-admin')

    def test_regular_user_can_list_but_cannot_create_physical_register(self):
        PosteCaisse.objects.create(nom='Caisse existante', code='EXISTANTE')
        self.client.force_authenticate(user=self.owner)
        self.assertEqual(self.client.get(reverse('postecaisse-list')).status_code, status.HTTP_200_OK)

        response = self.client.post(
            reverse('postecaisse-list'),
            {'nom': 'Caisse interdite', 'code': 'INTERDITE'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_create_physical_register(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.post(
            reverse('postecaisse-list'),
            {'nom': 'Caisse autorisée', 'code': 'AUTORISEE'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_regular_user_cannot_create_or_delete_register_definition(self):
        poste = PosteVente.objects.create(nom='Définition POS', est_actif=False)
        self.client.force_authenticate(user=self.owner)

        create_response = self.client.post(
            reverse('postevente-list'),
            {'nom': 'POS interdit'},
            format='json',
        )
        delete_response = self.client.delete(reverse('postevente-detail', kwargs={'pk': poste.pk}))

        self.assertEqual(create_response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(delete_response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(PosteVente.objects.filter(pk=poste.pk).exists())

    def test_user_can_activate_available_register_for_self(self):
        poste = PosteVente.objects.create(nom='POS disponible', est_actif=False)
        self.client.force_authenticate(user=self.owner)

        response = self.client.post(reverse('postevente-activer', kwargs={'pk': poste.pk}), {}, format='json')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        poste.refresh_from_db()
        self.assertEqual(poste.vendeur, self.owner)
        self.assertTrue(poste.est_actif)

    def test_user_cannot_close_another_users_register(self):
        poste = PosteVente.objects.create(
            nom='POS propriétaire',
            vendeur=self.owner,
            est_actif=True,
            mode_pos=True,
        )
        self.client.force_authenticate(user=self.other)

        response = self.client.post(reverse('postevente-fermer', kwargs={'pk': poste.pk}), {}, format='json')

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        poste.refresh_from_db()
        self.assertTrue(poste.est_actif)

    def test_owner_can_close_own_empty_register(self):
        poste = PosteVente.objects.create(
            nom='POS du propriétaire',
            vendeur=self.owner,
            est_actif=True,
            mode_pos=True,
        )
        self.client.force_authenticate(user=self.owner)

        response = self.client.post(reverse('postevente-fermer', kwargs={'pk': poste.pk}), {}, format='json')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        poste.refresh_from_db()
        self.assertFalse(poste.est_actif)

    def test_cannot_activate_poste_linked_to_physical_caisse(self):
        """Un poste rattaché à une caisse s'ouvre via `ouvrir`, jamais via `activer` (POS)."""
        caisse = PosteCaisse.objects.create(nom='Caisse A', code='CA-A')
        poste = PosteVente.objects.create(nom='Poste caisse A', caisse=caisse, est_actif=False)
        self.client.force_authenticate(user=self.owner)

        response = self.client.post(reverse('postevente-activer', kwargs={'pk': poste.pk}), {}, format='json')

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        poste.refresh_from_db()
        self.assertFalse(poste.est_actif)
        self.assertIsNotNone(poste.caisse_id)

    def test_disponibles_includes_own_closed_poste_excludes_others(self):
        """Les postes fermés du user restent réactivables (épinglage appareil) ;
        ceux des autres vendeurs et les postes liés à une caisse sont exclus."""
        own_closed = PosteVente.objects.create(nom='Mon poste fermé', vendeur=self.owner, est_actif=False)
        other_closed = PosteVente.objects.create(nom='Poste autre vendeur', vendeur=self.other, est_actif=False)
        libre = PosteVente.objects.create(nom='Définition libre', est_actif=False)
        caisse = PosteCaisse.objects.create(nom='Caisse B', code='CA-B')
        PosteVente.objects.create(nom='Poste caisse B', caisse=caisse, est_actif=False)
        self.client.force_authenticate(user=self.owner)

        response = self.client.get(reverse('postevente-disponibles'))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        ids = {p['id'] for p in response.data}
        self.assertIn(own_closed.id, ids)
        self.assertIn(libre.id, ids)
        self.assertNotIn(other_closed.id, ids)


class AdministrativeEndpointPermissionTests(APITestCase):
    def setUp(self):
        self.user = TestDataFactory.create_user(username='ordinary-user')
        self.admin = TestDataFactory.create_superuser(username='ordinary-admin')

    def test_regular_user_cannot_access_recycle_bin(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get(reverse('corbeille-list'))
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_restore_soft_deleted_product(self):
        product = TestDataFactory.create_produit(name='Produit à restaurer')
        product.is_active = False
        product.save(update_fields=['is_active'])
        self.client.force_authenticate(user=self.admin)

        response = self.client.post(
            reverse('corbeille-restore'),
            {'model': 'produit', 'ids': [product.id]},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        product.refresh_from_db()
        self.assertTrue(product.is_active)

    def test_admin_can_permanently_delete_soft_deleted_product(self):
        product = TestDataFactory.create_produit(name='Produit à supprimer définitivement')
        product.is_active = False
        product.save(update_fields=['is_active'])
        self.client.force_authenticate(user=self.admin)

        response = self.client.post(
            reverse('corbeille-purge'),
            {'model': 'produit', 'ids': [product.id]},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(type(product).objects.filter(pk=product.pk).exists())

    def test_recycle_bin_never_permanently_deletes_superuser(self):
        protected_admin = TestDataFactory.create_superuser(username='protected-superuser')
        protected_admin.is_active = False
        protected_admin.save(update_fields=['is_active'])
        self.client.force_authenticate(user=self.admin)

        response = self.client.post(
            reverse('corbeille-purge'),
            {'model': 'user', 'ids': [protected_admin.id]},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(type(protected_admin).objects.filter(pk=protected_admin.pk).exists())

    def test_regular_user_cannot_access_system_admin(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get(reverse('system-admin-status'))
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_regular_user_cannot_list_or_create_backups(self):
        self.client.force_authenticate(user=self.user)
        self.assertEqual(self.client.get(reverse('backup-list')).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.post(reverse('backup-create'), {}, format='json').status_code, status.HTTP_403_FORBIDDEN)
