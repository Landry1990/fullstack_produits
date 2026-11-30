"""
Tests du précompte sur les règlements fournisseurs.
- Précompte = montant × taux_precompte du fournisseur (2% par défaut)
- Calculé dynamiquement, exposé par le serializer
- total_precompte agrégé dans /totaux et /recap_journalier sur la période filtrée
"""
import datetime
from decimal import Decimal

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from ..models import PaiementFournisseur
from .factories import TestDataFactory


class PaiementPrecompteTestCase(APITestCase):

    def setUp(self):
        self.user = TestDataFactory.create_superuser()
        self.client.force_authenticate(user=self.user)
        self.fournisseur = TestDataFactory.create_fournisseur(
            name='Grossiste Précompte',
            email='grossiste.precompte@test.com',
            phone='09765432100',
        )

    def _create_paiement(self, montant, fournisseur=None, date_paiement=None):
        kwargs = {}
        if date_paiement is not None:
            kwargs['date_paiement'] = date_paiement
        return PaiementFournisseur.objects.create(
            fournisseur=fournisseur or self.fournisseur,
            montant=Decimal(str(montant)),
            mode_paiement='VIR',
            **kwargs,
        )

    def test_precompte_defaut_2_pourcent(self):
        """Par défaut (taux 2%), un règlement de 100 000 porte un précompte de 2 000."""
        paiement = self._create_paiement(100000)
        self.assertEqual(paiement.taux_precompte, Decimal('2.00'))
        self.assertEqual(paiement.precompte, Decimal('2000.00'))

    def test_precompte_taux_personnalise(self):
        """Le taux est modifiable par fournisseur (ex: 5%)."""
        self.fournisseur.taux_precompte = Decimal('5.00')
        self.fournisseur.save()
        paiement = self._create_paiement(100000)
        self.assertEqual(paiement.precompte, Decimal('5000.00'))

    def test_precompte_taux_zero(self):
        """Un taux de 0 désactive le précompte."""
        self.fournisseur.taux_precompte = Decimal('0')
        self.fournisseur.save()
        paiement = self._create_paiement(100000)
        self.assertEqual(paiement.precompte, Decimal(0))

    def test_serializer_expose_precompte(self):
        """La réponse API expose precompte (entier arrondi) et taux_precompte."""
        self._create_paiement(100000)
        url = reverse('paiementfournisseur-list')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        item = response.data['results'][0]
        self.assertEqual(item['precompte'], 2000)
        self.assertEqual(item['taux_precompte'], 2.0)

    def test_totaux_inclut_total_precompte_sur_periode(self):
        """L'endpoint totaux agrège le précompte sur les filtres actifs (dates)."""
        today = datetime.date.today()
        self._create_paiement(100000, date_paiement=today)
        # Fournisseur à taux personnalisé
        f2 = TestDataFactory.create_fournisseur(
            name='Fournisseur Taux 5',
            email='taux5@test.com',
            phone='09765432111',
            taux_precompte=Decimal('5.00'),
        )
        self._create_paiement(20000, fournisseur=f2, date_paiement=today)
        # Paiement hors période (mois précédent)
        self._create_paiement(50000, date_paiement=today - datetime.timedelta(days=45))

        url = reverse('paiementfournisseur-totaux')
        response = self.client.get(url, {
            'date_debut': today.isoformat(),
            'date_fin': today.isoformat(),
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # 2000 (2% de 100 000) + 1000 (5% de 20 000), hors 1000 du paiement ancien
        self.assertEqual(response.data['total_montant'], 120000.0)
        self.assertEqual(response.data['total_precompte'], 3000.0)
        self.assertEqual(response.data['count'], 2)

    def test_recap_journalier_inclut_total_precompte(self):
        """Le récapitulatif journalier remonte aussi le précompte par ligne."""
        today = datetime.date.today()
        self._create_paiement(100000, date_paiement=today)
        url = reverse('paiementfournisseur-recap-journalier')
        response = self.client.get(url, {
            'date_debut': today.isoformat(),
            'date_fin': today.isoformat(),
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(Decimal(str(response.data[0]['total_precompte'])), Decimal('2000'))
