import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import i18next from 'i18next';

import frCommon from '../../../public/locales/fr/common.json';
import frPrinting from '../../../public/locales/fr/printing.json';
import enCommon from '../../../public/locales/en/common.json';
import enPrinting from '../../../public/locales/en/printing.json';
import type { CouponMonnaie, Facture, PharmacySettings, TicketCaisse } from '../../types';
import { setDocumentLanguage } from '../documentLang';
import { translateCouponStatus, translatePromisStatus } from '../documentStatus';
import { buildCouponEscpos } from './couponEscpos';
import { buildTicketEscpos } from './ticketEscpos';

const settings: PharmacySettings = {
  pharmacy_name: 'Pharmacie Test',
  address: '123 rue principale',
  post_box: '1234',
  city: 'Douala',
  phone: '600000000',
  email: 'test@example.com',
  ticket_paper_width: 80,
  ticket_footer_message: '',
};

const facture: Facture = {
  id: 12,
  client: 0,
  numero_facture: 'F-2026-0012',
  date: '2026-11-28T10:30:00Z',
  status: 'PAY',
  status_display: 'Payée',
  total_ht: '1000',
  remise: '0',
  tva: '0',
  total_tva: '0',
  total_ttc: '1000',
  montant_paye: '1000',
  produits: [
    {
      id: 1,
      produit: 99,
      produit_nom: 'Paracétamol 500 mg',
      quantity: 2,
      selling_price: '500',
    },
  ],
  created_by_name: 'vendeur',
};

const ticket: TicketCaisse = {
  id: 34,
  facture,
  facture_numero: 'F-2026-0012',
  mode_paiement: 'especes',
  montant: '1000',
  reference: null,
  statut: 'VALIDE',
  date_paiement: '2026-11-28T10:30:00Z',
  user_details: { id: 1, username: 'caissier' },
  paiements_details: [{ mode: 'especes', montant: 1000 }],
};

beforeAll(async () => {
  await i18next.init({
    lng: 'fr',
    fallbackLng: 'fr',
    resources: {
      fr: { common: frCommon, printing: frPrinting },
      en: { common: enCommon, printing: enPrinting },
    },
  });
});

afterEach(() => setDocumentLanguage('fr-FR'));

describe('buildTicketEscpos document language', () => {
  it('génère le ticket en anglais quand la langue documentaire est en-US', () => {
    setDocumentLanguage('en-US');

    const output = buildTicketEscpos(ticket, settings);

    expect(output).toContain('PO Box: 1234');
    expect(output).toContain('Ticket No.');
    expect(output).toContain('CUSTOMER');
    expect(output).toContain('NET TO PAY (CFA)');
    expect(output).toContain('Cash');
    expect(output).not.toContain('Ticket N°');
    expect(output).not.toContain('NET À PAYER');
  });

  it('rebascule en français quand la langue documentaire redevient fr-FR', () => {
    setDocumentLanguage('en-US');
    buildTicketEscpos(ticket, settings);

    setDocumentLanguage('fr-FR');
    const output = buildTicketEscpos(ticket, settings);

    expect(output).toContain('BP: 1234');
    expect(output).toContain('Ticket N°');
    expect(output).toContain('NET À PAYER (CFA)');
    expect(output).not.toContain('NET TO PAY (CFA)');
  });
});

describe('document status translations', () => {
  it('traduit les statuts promis et coupon selon la langue documentaire', () => {
    const enT = i18next.getFixedT('en', 'printing');
    const frT = i18next.getFixedT('fr', 'printing');

    expect(translatePromisStatus('PRET', enT, 'Prêt à retirer')).toBe('Ready for pickup');
    expect(translatePromisStatus('DEL', enT, 'Délivré')).toBe('Delivered');
    expect(translateCouponStatus('ACTIF', enT, 'Actif')).toBe('Active');
    expect(translateCouponStatus('EXPIRE', enT, 'Expiré')).toBe('Expired');

    expect(translatePromisStatus('PRET', frT, 'Ready for pickup')).toBe('Prêt à retirer');
    expect(translateCouponStatus('ACTIF', frT, 'Active')).toBe('Actif');
  });

  it('imprime le statut du coupon ESC/POS en anglais quand la langue documentaire est en-US', () => {
    setDocumentLanguage('en-US');
    const coupon: CouponMonnaie = {
      id: 1,
      numero: 'CP-001',
      montant: '500',
      status: 'ACTIF',
      status_display: 'Actif',
      date_creation: '2026-11-28T10:30:00Z',
    };

    const output = buildCouponEscpos(coupon, settings);

    expect(output).toContain('Active');
    expect(output).not.toContain('Actif');
  });
});
