"""Permissions tarif produit + throttle verify-password.

Audit sécurité 2026-12-02 :
- `ProduitViewSet.perform_update` n'avait aucun contrôle d'autorisation :
  n'importe quel compte actif pouvait PATCH selling_price/cost_price/public_price
  (la permission can_modify_price ne couvrait que l'override en ligne de vente).
- `verify-password` n'avait aucun throttle : un token volé offrait un oracle
  illimité pour bruteforcer le mot de passe du compte (réutilisable ensuite
  comme sudo_password sur les actions sensibles).
"""
from django.core.cache import cache
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from api.models import Produit

from .factories import TestDataFactory


class ProductPricePermissionTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.seller = TestDataFactory.create_user(username='price-seller')
        cls.manager = TestDataFactory.create_user(username='price-manager')
        cls.manager.profile.can_modify_price = True
        cls.manager.profile.save(update_fields=['can_modify_price'])
        cls.produit = Produit.objects.create(
            name='Produit prix test',
            cost_price=100,
            selling_price=150,
            public_price=160,
            stock=10,
            cip1='9999001',
        )

    def setUp(self):
        # La fenêtre « session sudo » et le throttle vivent dans le cache :
        # sans reset, un test pollue le suivant.
        cache.clear()
        self.url = reverse('produit-detail', args=[self.produit.pk])

    def test_seller_cannot_change_selling_price(self):
        self.client.force_authenticate(user=self.seller)
        response = self.client.patch(self.url, {'selling_price': 1}, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.selling_price, 150)

    def test_seller_cannot_change_cost_or_public_price(self):
        self.client.force_authenticate(user=self.seller)
        for field in ('cost_price', 'public_price'):
            response = self.client.patch(self.url, {field: 1}, format='json')
            self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN, field)

    def test_seller_can_still_edit_non_price_fields(self):
        """Le garde-fou ne doit pas bloquer les éditions hors tarifs."""
        self.client.force_authenticate(user=self.seller)
        response = self.client.patch(self.url, {'name': 'Renommé'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.name, 'RENOMMÉ')

    def test_same_price_does_not_trigger_permission(self):
        """Un PATCH renvoyant le prix inchangé ne déclenche pas le contrôle."""
        self.client.force_authenticate(user=self.seller)
        response = self.client.patch(
            self.url, {'selling_price': 150, 'name': 'Autre nom'}, format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_manager_with_permission_can_change_price(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.patch(self.url, {'selling_price': 200}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.selling_price, 200)

    def test_sudo_validation_by_authorized_third_party(self):
        """Un vendeur peut modifier le prix si un tiers autorisé valide."""
        self.client.force_authenticate(user=self.seller)
        response = self.client.patch(self.url, {
            'selling_price': 175,
            'validated_by_id': self.manager.id,
            'sudo_password': 'testpass123',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.selling_price, 175)


class VerifyPasswordThrottleTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = TestDataFactory.create_user(username='vp-user')
        self.client.force_authenticate(user=self.user)
        self.url = reverse('verify-password')

    def test_verify_password_is_throttled(self):
        """Après `password_change` (5/min), les tentatives doivent répondre 429."""
        for i in range(5):
            response = self.client.post(self.url, {'password': f'wrong{i}'}, format='json')
            self.assertIn(
                response.status_code,
                (status.HTTP_403_FORBIDDEN, status.HTTP_400_BAD_REQUEST),
                f'tentative {i + 1}',
            )
        response = self.client.post(self.url, {'password': 'wrong6'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
