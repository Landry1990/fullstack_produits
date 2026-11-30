"""
Tests de la vitrine en ligne (gestion des produits publiés).
- La liste produits expose is_public / public_price (contrat utilisé par Vitrine.tsx)
- PATCH public_price persiste (régression : le champ avait été retiré du modèle
  par la migration 0074, le PATCH était silencieusement ignoré)
- toggle_public / bulk_toggle_public modifient is_public
"""
from decimal import Decimal

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .factories import TestDataFactory


class VitrineTestCase(APITestCase):

    def setUp(self):
        self.user = TestDataFactory.create_superuser()
        self.client.force_authenticate(user=self.user)
        self.produit = TestDataFactory.create_produit(
            name='Produit Vitrine', stock=50, selling_price=1500,
            is_public=False, public_price=None,
        )

    def test_list_expose_is_public_et_public_price(self):
        """Le serializer de liste renvoie is_public et public_price."""
        response = self.client.get(reverse('produit-list'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        item = next(p for p in response.data['results'] if p['id'] == self.produit.id)
        self.assertIn('is_public', item)
        self.assertIn('public_price', item)
        self.assertFalse(item['is_public'])
        self.assertIsNone(item['public_price'])

    def test_patch_public_price_persiste(self):
        """PATCH public_price enregistre réellement la valeur."""
        response = self.client.patch(
            reverse('produit-detail', args=[self.produit.id]),
            {'public_price': '1200.50'}, format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        self.assertEqual(self.produit.public_price, Decimal('1200.50'))

    def test_patch_public_price_null(self):
        """public_price accepte null (retour au prix de vente côté affichage)."""
        self.produit.public_price = Decimal('999')
        self.produit.save(update_fields=['public_price'])
        response = self.client.patch(
            reverse('produit-detail', args=[self.produit.id]),
            {'public_price': None}, format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        self.assertIsNone(self.produit.public_price)

    def test_toggle_public(self):
        response = self.client.post(reverse('produit-toggle-public', args=[self.produit.id]))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        self.assertTrue(self.produit.is_public)

    def test_bulk_toggle_public(self):
        autre = TestDataFactory.create_produit(name='Produit Vitrine 2')
        response = self.client.post(
            reverse('produit-bulk-toggle-public'),
            {'ids': [self.produit.id, autre.id], 'target_status': True},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.produit.refresh_from_db()
        autre.refresh_from_db()
        self.assertTrue(self.produit.is_public)
        self.assertTrue(autre.is_public)

    def test_filtre_is_public(self):
        """?is_public=true ne retourne que les produits publiés."""
        self.produit.is_public = True
        self.produit.save(update_fields=['is_public'])
        prive = TestDataFactory.create_produit(name='Produit Privé')
        response = self.client.get(reverse('produit-list'), {'is_public': 'true'})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        ids = {p['id'] for p in response.data['results']}
        self.assertIn(self.produit.id, ids)
        self.assertNotIn(prive.id, ids)
