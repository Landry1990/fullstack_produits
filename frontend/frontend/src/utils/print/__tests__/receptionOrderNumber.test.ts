import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import i18next from 'i18next';
import frPrinting from '../../../../public/locales/fr/printing.json';
import enPrinting from '../../../../public/locales/en/printing.json';

vi.unmock('jspdf');
vi.unmock('jspdf-autotable');

import { setDocumentLanguage } from '../../documentLang';
import { buildReceptionPrintHtml } from '../printHelpers';
import { generateReceptionPdfDraft } from '../receptionPdfDraft';
import type { Commande } from '../../../types';

const commande: Commande = {
  id: 123,
  fournisseur: 1,
  numero_facture: '00-452-33',
  date: '2026-12-12',
  status: 'CLOT',
  status_display: 'Clôturée',
  total: '0',
  produits: [],
};

beforeAll(async () => {
  await i18next.init({
    lng: 'fr',
    fallbackLng: 'fr',
    resources: { fr: { printing: frPrinting }, en: { printing: enPrinting } },
  });
});

afterEach(() => {
  setDocumentLanguage('fr-FR');
  vi.restoreAllMocks();
});

describe('numéro de commande sur le bon de réception', () => {
  it.each([
    ['fr-FR', 'N° commande'],
    ['en-US', 'Order No.'],
  ])('affiche le numéro sous la référence dans le HTML (%s)', (language, label) => {
    setDocumentLanguage(language);
    const html = buildReceptionPrintHtml(commande, {});
    const document = new DOMParser().parseFromString(html, 'text/html');
    const reference = document.querySelector('.doc-ref');
    expect(reference?.textContent).toContain('00-452-33');
    expect(reference?.nextElementSibling?.textContent).toBe(`${label} : 123`);
  });

  it.each([
    ['fr-FR', 'N° commande'],
    ['en-US', 'Order No.'],
  ])('dessine le numéro sous la référence dans le PDF (%s)', (language, label) => {
    setDocumentLanguage(language);
    const doc = generateReceptionPdfDraft(commande, {});
    const output = doc.output();
    expect(output).toContain(`${label} : 123)`);
    expect(output.indexOf('00-452-33)')).toBeLessThan(output.indexOf(' : 123)'));
  });
});
