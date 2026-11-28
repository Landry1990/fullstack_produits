from datetime import datetime
from io import BytesIO
from unittest.mock import patch

import openpyxl
from django.test import TestCase
from reportlab.platypus import Paragraph
from rest_framework.test import APITestCase

from api.models import InvoiceSettings, PharmacySettings, Promis, StockAdjustment
from api.pdf_utils import number_to_english, number_to_french, number_to_words
from api.services.invoice_pdf import generate_invoice_pdf
from api.utils_doclang import (
    DOC_STRINGS,
    T,
    facture_status_label,
    format_doc_date,
    get_document_language,
    payment_mode_label,
    promis_status_label,
)
from api.views.rapports.excel_general import build_rapport_general_excel

from .factories import TestDataFactory


class DocumentLanguageHelperTests(TestCase):
    def test_pharmacy_locale_controls_document_language(self):
        settings = PharmacySettings.objects.create(locale='en-US')
        self.assertEqual(get_document_language(), 'en')

        settings.locale = 'fr-FR'
        settings.save(update_fields=['locale'])
        self.assertEqual(get_document_language(), 'fr')

    def test_missing_settings_falls_back_to_french(self):
        self.assertEqual(get_document_language(), 'fr')

    def test_translation_catalogs_have_identical_keys(self):
        self.assertSetEqual(set(DOC_STRINGS['fr']), set(DOC_STRINGS['en']))

    def test_translation_and_unknown_key_fallbacks(self):
        self.assertEqual(T('en', 'col_produit'), 'Product')
        self.assertEqual(T('fr', 'col_produit'), 'Produit')
        self.assertEqual(T('en', 'unknown_document_key'), 'unknown_document_key')
        self.assertEqual(T('de', 'col_produit'), 'Produit')

    def test_payment_mode_labels_follow_document_language(self):
        self.assertEqual(payment_mode_label('especes', 'en'), 'Cash')
        self.assertEqual(payment_mode_label('especes', 'fr'), 'Espèces')
        self.assertEqual(payment_mode_label('retenue', 'en'), 'Payroll deduction')
        self.assertEqual(payment_mode_label('mode_personnalise', 'en'), 'Mode Personnalise')

    def test_document_dates_follow_selected_language(self):
        value = datetime(2026, 9, 22, 14, 35)
        self.assertEqual(format_doc_date(value, 'fr'), '22/09/2026')
        self.assertEqual(format_doc_date(value, 'en'), '09/22/2026')
        self.assertEqual(format_doc_date(value, 'en', with_time=True), '09/22/2026 14:35')


class DocumentGenerationSmokeTests(TestCase):
    def setUp(self):
        PharmacySettings.objects.create(
            pharmacy_name='Test Pharmacy',
            address='Test Address',
            city='Douala',
            phone='600000000',
            locale='en-US',
        )

    def test_general_excel_uses_pharmacy_locale_by_default(self):
        response = build_rapport_general_excel(
            datetime(2026, 9, 1),
            datetime(2026, 9, 30),
            'September 2026',
        )

        self.assertEqual(response.status_code, 200)
        workbook = openpyxl.load_workbook(BytesIO(response.content), read_only=True)
        self.assertIn('Summary', workbook.sheetnames)
        self.assertIn('Sales & Margins', workbook.sheetnames)
        self.assertNotIn('Synthèse', workbook.sheetnames)

        summary = workbook['Summary']
        visible_values = {
            value
            for row in summary.iter_rows(min_row=1, max_row=15, values_only=True)
            for value in row
            if isinstance(value, str)
        }
        self.assertIn('Indicator', visible_values)
        self.assertTrue(any('MONTHLY SUMMARY' in value for value in visible_values))

    @patch('api.services.invoice_pdf.valider_licence_systeme', return_value=(False, None, None))
    def test_invoice_pdf_includes_post_box_and_city(self, _mock_licence):
        pharmacy = PharmacySettings.objects.get(pk=1)
        pharmacy.post_box = '1234 & 56'
        pharmacy.city = 'Yaoundé'
        pharmacy.save()
        facture = TestDataFactory.create_facture(total_ttc=1000)
        settings = InvoiceSettings.objects.create(company_name='Test Pharmacy', company_address='Test Address')
        for lang, label in [('fr', 'BP'), ('en', 'PO Box')]:
            for layout in ['split', 'left', 'center', 'right']:
                with self.subTest(lang=lang, layout=layout):
                    settings.header_layout = layout
                    with patch('api.services.invoice_pdf.Paragraph', wraps=Paragraph) as paragraph:
                        pdf = generate_invoice_pdf(facture, settings, lang=lang).getvalue()
                    self.assertTrue(pdf.startswith(b'%PDF'))
                    self.assertTrue(any(
                        f'{label}: 1234 &amp; 56 — Yaoundé' in call.args[0]
                        for call in paragraph.call_args_list
                    ))

    @patch('api.services.invoice_pdf.valider_licence_systeme', return_value=(False, None, None))
    def test_invoice_pdf_uses_pharmacy_locale_by_default(self, _mock_licence):
        facture = TestDataFactory.create_facture(total_ttc=1000)
        invoice_settings = InvoiceSettings.objects.create(
            company_name='Test Pharmacy',
            company_address='Test Address',
        )

        with patch('api.services.invoice_pdf.Paragraph', wraps=Paragraph) as paragraph:
            pdf = generate_invoice_pdf(facture, invoice_settings).getvalue()

        texts = [str(call.args[0]) for call in paragraph.call_args_list if call.args]
        self.assertGreater(len(pdf), 500)
        self.assertTrue(pdf.startswith(b'%PDF'))
        self.assertTrue(any('<b>INVOICE</b>' in text for text in texts))
        self.assertTrue(any('Invoice No.:' in text for text in texts))
        self.assertTrue(any('<b>Description</b>' in text for text in texts))
        self.assertFalse(any('<b>FACTURE</b>' in text for text in texts))


class NumberToWordsTests(TestCase):
    def test_french_behavior_is_preserved(self):
        self.assertEqual(number_to_words(0, 'fr'), 'Zéro')
        self.assertEqual(number_to_words(1234, 'fr'), number_to_french(1234))
        self.assertIn('Francs CFA', number_to_french(1500))
        self.assertEqual(number_to_french(1500), 'Mille cinq cents Francs CFA')

    def test_english_amount_in_words(self):
        self.assertEqual(number_to_words(0, 'en'), 'Zero')
        self.assertEqual(number_to_english(1500), 'One thousand five hundred CFA Francs')
        self.assertEqual(
            number_to_english(1234),
            'One thousand two hundred thirty-four CFA Francs',
        )
        self.assertEqual(number_to_english(2000000), 'Two million CFA Francs')
        self.assertEqual(number_to_english(21), 'Twenty-one CFA Francs')
        self.assertEqual(number_to_english(115), 'One hundred fifteen CFA Francs')

    def test_facture_print_serializer_total_lettres_follows_locale(self):
        from api.serializers.billing import FacturePrintSerializer

        PharmacySettings.objects.create(locale='en-US')
        facture = TestDataFactory.create_facture(total_ttc=1500)
        data = FacturePrintSerializer(facture).data
        self.assertEqual(data['total_lettres'], 'One thousand five hundred CFA Francs')

        settings = PharmacySettings.objects.get()
        settings.locale = 'fr-FR'
        settings.save(update_fields=['locale'])
        data = FacturePrintSerializer(facture).data
        self.assertEqual(data['total_lettres'], number_to_french(1500))


class DocumentStatusTranslationTests(APITestCase):
    def setUp(self):
        PharmacySettings.objects.create(
            pharmacy_name='Test Pharmacy',
            address='Test Address',
            city='Douala',
            phone='600000000',
            locale='en-US',
        )

    def test_facture_status_label_translations(self):
        facture = TestDataFactory.create_facture(status='VAL')
        self.assertEqual(facture_status_label(facture, 'en'), 'Validated')
        self.assertEqual(facture_status_label(facture, 'fr'), 'Validée')
        facture.status = 'PAY'
        self.assertEqual(facture_status_label(facture, 'en'), 'Paid')
        facture.status = 'ANN'
        self.assertEqual(facture_status_label(facture, 'fr'), 'Annulée')

    def test_promis_status_label_translations(self):
        produit = TestDataFactory.create_produit()
        promis = Promis.objects.create(produit=produit, quantite=2, client_name='Test')
        self.assertEqual(promis_status_label(promis, 'en'), 'Pending')
        self.assertEqual(promis_status_label(promis, 'fr'), 'En attente')
        promis.status = Promis.Status.PRET
        self.assertEqual(promis_status_label(promis, 'en'), 'Ready for pickup')
        promis.status = Promis.Status.DELIVRE
        self.assertEqual(promis_status_label(promis, 'fr'), 'Délivré')
        promis.status = Promis.Status.ANNULE
        self.assertEqual(promis_status_label(promis, 'en'), 'Cancelled')

    @patch('api.services.invoice_pdf.valider_licence_systeme', return_value=(False, None, None))
    def test_invoice_pdf_status_in_english(self, _mock_licence):
        facture = TestDataFactory.create_facture(status='VAL', total_ttc=1000)
        settings = InvoiceSettings.objects.create(
            company_name='Test Pharmacy', company_address='Test Address',
        )
        with patch('api.services.invoice_pdf.Paragraph', wraps=Paragraph) as paragraph:
            pdf = generate_invoice_pdf(facture, settings, lang='en').getvalue()
        texts = [str(call.args[0]) for call in paragraph.call_args_list if call.args]
        self.assertTrue(pdf.startswith(b'%PDF'))
        self.assertTrue(any('Validated' in text for text in texts))
        self.assertFalse(any('Validée' in text for text in texts))

    @patch('api.services.invoice_pdf.valider_licence_systeme', return_value=(False, None, None))
    def test_invoice_pdf_status_in_french_unchanged(self, _mock_licence):
        facture = TestDataFactory.create_facture(status='VAL', total_ttc=1000)
        settings = InvoiceSettings.objects.create(
            company_name='Test Pharmacy', company_address='Test Address',
        )
        with patch('api.services.invoice_pdf.Paragraph', wraps=Paragraph) as paragraph:
            generate_invoice_pdf(facture, settings, lang='fr')
        texts = [str(call.args[0]) for call in paragraph.call_args_list if call.args]
        self.assertTrue(any('Validée' in text for text in texts))

    def test_promis_ticket_pdf_uses_english_status(self):
        from django.urls import reverse

        user = TestDataFactory.create_superuser()
        produit = TestDataFactory.create_produit()
        promis = Promis.objects.create(produit=produit, quantite=2, client_name='Test')
        self.client.force_authenticate(user=user)
        url = reverse('promis-imprimer-ticket', kwargs={'pk': promis.pk})
        with patch('api.utils_doclang.promis_status_label', wraps=promis_status_label) as label:
            response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Content-Type'], 'application/pdf')
        content = b''.join(response.streaming_content) if hasattr(response, 'streaming_content') else response.content
        self.assertTrue(content.startswith(b'%PDF'))
        # Le libellé documentaire est produit en anglais (ticket imprimé en double).
        self.assertEqual(len(label.call_args_list), 2)
        self.assertTrue(all(call.args[1] == 'en' for call in label.call_args_list))


class DocumentExportLanguageTests(APITestCase):
    def setUp(self):
        PharmacySettings.objects.create(
            pharmacy_name='Test Pharmacy',
            address='Test Address',
            city='Douala',
            phone='600000000',
            locale='en-US',
        )
        self.user = TestDataFactory.create_superuser()
        self.client.force_authenticate(user=self.user)

    @staticmethod
    def _response_workbook(response):
        content = b''.join(response.streaming_content) if hasattr(response, 'streaming_content') else response.content
        return openpyxl.load_workbook(BytesIO(content), read_only=True)

    def test_stock_adjustments_export_in_english(self):
        from django.urls import reverse

        produit = TestDataFactory.create_produit()
        StockAdjustment.objects.create(
            produit=produit,
            user=self.user,
            quantity_before=10,
            quantity_after=8,
            quantity_change=-2,
            reason_type=StockAdjustment.ReasonType.PERIME,
        )
        response = self.client.get(reverse('stockadjustment-export-excel'))
        self.assertEqual(response.status_code, 200)
        workbook = self._response_workbook(response)
        sheet = workbook.active
        self.assertEqual(sheet.title, 'Stock Adjustments')
        values = {
            value
            for row in sheet.iter_rows(values_only=True)
            for value in row
            if isinstance(value, str)
        }
        self.assertIn('Qty Change', values)
        self.assertIn('Valuation', values)
        self.assertIn('Stock Adjustments Log', values)
        self.assertIn('Expired', values)
        self.assertNotIn('Périmé', values)
        workbook.close()

    def test_stock_adjustments_export_in_french_by_default(self):
        from django.urls import reverse

        settings = PharmacySettings.objects.get()
        settings.locale = 'fr-FR'
        settings.save(update_fields=['locale'])
        produit = TestDataFactory.create_produit()
        StockAdjustment.objects.create(
            produit=produit,
            user=self.user,
            quantity_before=10,
            quantity_after=8,
            quantity_change=-2,
            reason_type=StockAdjustment.ReasonType.PERIME,
        )
        response = self.client.get(reverse('stockadjustment-export-excel'))
        self.assertEqual(response.status_code, 200)
        workbook = self._response_workbook(response)
        values = {
            value
            for row in workbook.active.iter_rows(values_only=True)
            for value in row
            if isinstance(value, str)
        }
        self.assertIn('Périmé', values)
        self.assertIn('Journal des Ajustements de Stock', values)
        workbook.close()

    def test_historique_ventes_export_in_english(self):
        from django.urls import reverse

        TestDataFactory.create_facture(status='VAL', total_ttc=1000)
        response = self.client.get(reverse('historiqueventes-exporter-excel'))
        self.assertEqual(response.status_code, 200)
        workbook = self._response_workbook(response)
        sheet = workbook.active
        self.assertEqual(sheet.title, 'Sales History')
        header = [cell.value for cell in next(sheet.iter_rows(min_row=1, max_row=1))]
        self.assertIn('Sales', header)
        self.assertIn('Revenue incl. tax', header)
        self.assertIn('Cash', header)
        self.assertNotIn('Ventes', header)
        workbook.close()

    def test_comptable_csv_export_translates_status_and_payment_mode(self):
        from django.urls import reverse

        facture = TestDataFactory.create_facture(status='VAL', total_ttc=1000)
        TestDataFactory.create_caisse(facture, 1000, mode_paiement='especes', user=self.user)
        today = datetime.now().date()
        response = self.client.get(reverse('rapports-export-comptable-csv'), {
            'date_debut': today.replace(day=1).isoformat(),
            'date_fin': today.isoformat(),
        })
        self.assertEqual(response.status_code, 200)
        content = response.content.decode('utf-8-sig')
        self.assertIn('Cash', content)
        self.assertIn('Validated', content)
        self.assertNotIn('Espèces', content)
        self.assertNotIn('Validée', content)

    def test_livre_caisse_export_in_english(self):
        from django.urls import reverse

        facture = TestDataFactory.create_facture(status='VAL', total_ttc=1000)
        TestDataFactory.create_caisse(facture, 1000, mode_paiement='especes', user=self.user)
        today = datetime.now().date()
        response = self.client.get(reverse('rapports-livre-caisse-excel'), {
            'date_debut': today.replace(day=1).isoformat(),
            'date_fin': today.isoformat(),
        })
        self.assertEqual(response.status_code, 200)
        workbook = self._response_workbook(response)
        self.assertIn('Cash Book', workbook.sheetnames)
        self.assertIn('Operation details', workbook.sheetnames)
        values = {
            value
            for sheet in workbook.worksheets
            for row in sheet.iter_rows(values_only=True)
            for value in row
            if isinstance(value, str)
        }
        self.assertIn('Cash', values)
        self.assertIn('Sale', values)
        self.assertIn('Credit', values)
        self.assertIn('GRAND TOTAL', values)
        self.assertNotIn('Espèces', values)
        self.assertNotIn('Vente', values)
        workbook.close()


class ComptaExportLanguageTests(TestCase):
    def setUp(self):
        PharmacySettings.objects.create(
            pharmacy_name='Test Pharmacy',
            address='Test Address',
            city='Douala',
            phone='600000000',
            locale='en-US',
        )

    @staticmethod
    def _balance_data():
        return {
            'comptes': [],
            'totaux': {
                'ouverture_debit': 0, 'ouverture_credit': 0,
                'mouvement_debit': 0, 'mouvement_credit': 0,
                'cloture_debit': 0, 'cloture_credit': 0,
            },
        }

    def test_balance_export_structure_in_english(self):
        from api.services.compta_exports import build_compta_export

        response = build_compta_export('balance', 'excel', self._balance_data(), None, None)
        workbook = openpyxl.load_workbook(BytesIO(response.content), read_only=True)
        sheet = workbook.active
        values = {
            value
            for row in sheet.iter_rows(values_only=True)
            for value in row
            if isinstance(value, str)
        }
        self.assertIn('Trial balance', values)
        self.assertIn('Account No.', values)
        self.assertIn('Opening Debit', values)
        self.assertIn('Closing Credit', values)
        self.assertIn('TOTALS', values)
        self.assertTrue(any(value.startswith('Period:') for value in values))
        self.assertNotIn('Balance des comptes', values)
        workbook.close()

    def test_balance_export_structure_in_french_by_default(self):
        from api.services.compta_exports import build_compta_export

        settings = PharmacySettings.objects.get()
        settings.locale = 'fr-FR'
        settings.save(update_fields=['locale'])
        response = build_compta_export('balance', 'excel', self._balance_data(), None, None)
        workbook = openpyxl.load_workbook(BytesIO(response.content), read_only=True)
        values = {
            value
            for row in workbook.active.iter_rows(values_only=True)
            for value in row
            if isinstance(value, str)
        }
        self.assertIn('Balance des comptes', values)
        self.assertIn('Ouv. Débit', values)
        self.assertIn('TOTAUX', values)
        workbook.close()

    def test_liasse_export_structure_in_english(self):
        from api.services.compta_exports import build_compta_export

        data = {
            'actif': [{'ref': 'BA', 'libelle': 'Stocks et encours', 'montant': 0}],
            'passif': [{'ref': 'CA', 'libelle': 'Capital', 'montant': 0}],
            'resultat': [{'ref': 'TA', 'libelle': 'Ventes de marchandises', 'montant': 0}],
            'totaux': {'total_actif': 0, 'total_passif': 0, 'resultat_net': 0},
        }
        response = build_compta_export('liasse', 'excel', data, None, None)
        workbook = openpyxl.load_workbook(BytesIO(response.content), read_only=True)
        self.assertIn('BALANCE SHEET — ASSETS', workbook.sheetnames)
        self.assertIn('INCOME STATEMENT', workbook.sheetnames)
        sheet = workbook[workbook.sheetnames[0]]
        values = {
            value
            for row in sheet.iter_rows(values_only=True)
            for value in row
            if isinstance(value, str)
        }
        self.assertIn('TOTAL ASSETS', values)
        self.assertIn('Amount', values)
        # La nomenclature SYSCOHADA (libellés des lignes) reste en français.
        self.assertIn('Stocks et encours', values)
        workbook.close()

    def test_fec_export_is_normed_and_unchanged(self):
        from api.services.compta_exports import FEC_COLUMNS, build_compta_export

        response = build_compta_export('fec', 'excel', {'lignes': []}, None, None)
        first_line = response.content.decode('utf-8').splitlines()[0]
        self.assertEqual(first_line, '|'.join(FEC_COLUMNS))
