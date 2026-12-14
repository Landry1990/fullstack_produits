import i18next from 'i18next';
import DOMPurify from 'dompurify';
import { formatDateTime } from '../dateUtils';
import { formatNumber } from '../formatters';
import { logger } from '../logger';
import { getDocumentLanguage, getDocumentLocale } from '../documentLang';
import type { Commande, CommandeProduit } from '../../types';
import { getProduitId, getProduitName } from '../../types/inventory';

/**
 * Utilitaires d'assistance pour l'impression
 */

/**
 * Écrit du contenu HTML dans une fenêtre d'impression sans utiliser document.write().
 * Utilise DOMParser pour analyser le HTML de manière sûre, puis innerHTML pour
 * l'injecter. Les scripts inline sont ré-exécutés manuellement car innerHTML
 * n'exécute pas les scripts.
 */
export function writePrintDocument(win: Window, html: string): void {
  const parsed = new DOMParser().parseFromString(html, 'text/html');

  win.document.head.innerHTML = parsed.head.innerHTML;
  win.document.body.innerHTML = parsed.body.innerHTML;
  win.document.title = parsed.title;

  const scripts = win.document.querySelectorAll('script');
  scripts.forEach(oldScript => {
    const newScript = win.document.createElement('script');
    if (oldScript.src) {
      newScript.src = oldScript.src;
    } else {
      newScript.textContent = oldScript.textContent;
    }
    oldScript.parentNode?.replaceChild(newScript, oldScript);
  });
}

/**
 * Échappe les caractères HTML spéciaux dans une chaîne provenant de la base de données.
 * Empêche l'injection HTML/XSS dans les templates d'impression.
 */
export function escHtml(value: unknown): string {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

/**
 * Formate un nombre en format monétaire pour l'impression.
 * Par défaut : locale du document (PharmacySettings.locale), pas celle de l'UI.
 */
export function formatMoney(value: number | string, locale?: string): string {
  const num = Math.round(parseFloat(String(value)));
  return formatNumber(num, 0, locale ?? getDocumentLocale());
}

/**
 * Formate une date pour l'impression (inclut l'heure par défaut).
 * Par défaut : locale du document (PharmacySettings.locale), pas celle de l'UI.
 */
export function formatDateFr(dateString: string, locale?: string): string {
  if (!dateString) return '';
  return formatDateTime(dateString, locale ?? getDocumentLocale());
}

/**
 * Génère une ligne de détail pour impression HTML
 */
function _printRow(label: string, value: string): string {
  return `
    <div class="print-row">
      <span>${label}</span>
      <span>${value}</span>
    </div>
  `;
}

/**
 * Génère un séparateur horizontal pour impression HTML
 */
function _printDivider(): string {
  return '<div class="print-divider"></div>';
}

/**
 * Génère une ligne de total pour impression HTML
 */
function _printTotal(label: string, value: string): string {
  return `
    <div class="print-row print-total">
      <span>${label}</span>
      <span>${value}</span>
    </div>
  `;
}

/**
 * Retourne le libellé d'un mode de paiement dans la langue du document
 * (PharmacySettings.locale), pas celle de l'interface.
 */
export function getModeLabel(mode: string): string {
  const docLang = getDocumentLanguage();
  const docT = i18next.getFixedT(docLang);

  const keys: Record<string, string> = {
    especes: 'common:payment_modes.cash',
    cheque: 'common:payment_modes.check',
    carte: 'common:payment_modes.card',
    virement: 'common:payment_modes.transfer',
    om: 'common:payment_modes.orange_money',
    momo: 'common:payment_modes.mobile_money',
    coupon: 'common:payment_modes.coupon',
    en_compte: 'common:payment_modes.recouvrement',
    recouvrement: 'common:payment_modes.recouvrement',
    retenue: 'common:payment_modes.retenue'
  };

  const key = keys[mode];
  if (key && i18next.exists(key, { lng: docLang })) {
    return docT(key);
  }

  const fallbacksFr: Record<string, string> = {
    especes: 'Espèces',
    cheque: 'Chèque',
    carte: 'Carte',
    virement: 'Virement',
    om: 'Orange Money',
    momo: 'Mobile Money',
    coupon: 'Coupon de Monnaie',
    en_compte: 'En Compte'
  };
  const fallbacksEn: Record<string, string> = {
    especes: 'Cash',
    cheque: 'Check',
    carte: 'Card',
    virement: 'Transfer',
    om: 'Orange Money',
    momo: 'Mobile Money',
    coupon: 'Money Coupon',
    en_compte: 'On Account'
  };
  const fallbacks = docLang === 'en' ? fallbacksEn : fallbacksFr;
  return fallbacks[mode] || mode?.toUpperCase() || 'N/A';
}

/**
 * Imprime un ticket de caisse dans une iframe invisible.
 * Évite le blocage des popups par le navigateur (window.open).
 */
export function printTicketInIframe(ticketWidth: number, content: string, styleTags: string, onError?: () => void): void {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    try {
        const html = buildTicketPrintHtml(ticketWidth, content, styleTags);
        const doc = iframe.contentDocument || iframe.contentWindow?.document;
        if (!doc) {
            throw new Error('Impossible d\'accéder au document de l\'iframe');
        }

        doc.open();
        doc.write(html);
        doc.close();

        // Déclencher l'impression une fois le contenu chargé
        const attemptPrint = () => {
            const win = iframe.contentWindow;
            if (win) {
                win.focus();
                win.print();
            }
        };

        if (doc.readyState === 'complete') {
            setTimeout(attemptPrint, 500);
        } else {
            const onLoad = () => {
                setTimeout(attemptPrint, 500);
                doc.removeEventListener('readystatechange', onLoad);
            };
            doc.addEventListener('readystatechange', onLoad);
        }

        // Nettoyer l'iframe après un délai
        setTimeout(() => {
            iframe.parentNode?.removeChild(iframe);
        }, 30000);
    } catch (err) {
        logger.error('Erreur impression iframe:', err);
        iframe.parentNode?.removeChild(iframe);
        onError?.();
    }
}

/**
 * Imprime un document HTML complet (déjà construit, avec son propre @page)
 * dans une iframe invisible. Évite le blocage des popups (window.open).
 */
export function printHtmlInIframe(html: string, onError?: () => void): void {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    try {
        const doc = iframe.contentDocument || iframe.contentWindow?.document;
        if (!doc) {
            throw new Error('Impossible d\'accéder au document de l\'iframe');
        }

        doc.open();
        doc.write(html);
        doc.close();

        // Le document gère lui-même l'appel à window.print() via son script inline.
        // Nettoyer l'iframe après un délai
        setTimeout(() => {
            iframe.parentNode?.removeChild(iframe);
        }, 30000);
    } catch (err) {
        logger.error('Erreur impression iframe:', err);
        iframe.parentNode?.removeChild(iframe);
        onError?.();
    }
}

/**
 * Génère le document HTML complet pour l'impression d'un ticket de caisse.
 */
export function buildTicketPrintHtml(ticketWidth: number, content: string, styleTags: string): string {
  const safeContent = DOMPurify.sanitize(content, { RETURN_TRUSTED_TYPE: false })
  const safeStyleTags = DOMPurify.sanitize(styleTags, {
    ALLOWED_TAGS: ['style', 'link'],
    ALLOWED_ATTR: ['rel', 'href', 'type', 'media'],
    // Sans FORCE_BODY, DOMPurify parse en mode document : les <link>/<style> sont
    // déplacés dans <head> et le fragment renvoyé ressort vide — tout le CSS est perdu.
    FORCE_BODY: true,
    RETURN_TRUSTED_TYPE: false,
  })
  const docLang = getDocumentLanguage();
  const docT = i18next.getFixedT(docLang, 'printing');

  return `<!DOCTYPE html>
<html lang="${docLang}">
<head>
  <title>${escHtml(docT('document.ticket_title'))}</title>
  <base href="${window.location.origin}/">
  <!-- Polices système uniquement : évite tout appel réseau (Google Fonts) pour fonctionner offline. -->
  ${safeStyleTags}
  <style>
    * {
      box-sizing: border-box; margin: 0; padding: 0;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      text-rendering: optimizeLegibility;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    svg * { shape-rendering: crispEdges; }
    @media print {
      @page { 
        size: ${ticketWidth}mm auto; 
        margin: 0; 
      }
      html, body { 
        width: ${ticketWidth}mm !important;
        margin: 0 !important; 
        padding: 0 !important; 
        background: white !important;
        color: black !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
    html, body {
      width: ${ticketWidth}mm;
      max-width: ${ticketWidth}mm;
      margin: 0 auto;
      padding: 0;
      background: white !important;
      color: black !important;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif;
      overflow: hidden;
    }
    #print-root {
      width: ${ticketWidth}mm;
      max-width: ${ticketWidth}mm;
      overflow: hidden;
    }
    #ticket-preview {
      width: ${ticketWidth}mm !important;
      max-width: ${ticketWidth}mm !important;
      min-width: 0 !important;
      margin: 0 !important;
      /* Marges élargies : les imprimantes thermiques ont ~3-4mm de bord
         non imprimable de chaque côté — sans cela, la colonne des montants
         (alignée à droite) est rognée. */
      padding: 2mm 4mm 4mm 3mm !important;
      background: white !important;
      color: black !important;
      box-shadow: none !important;
      outline: none !important;
      overflow: hidden;
      word-break: break-word;
      overflow-wrap: break-word;
      /* Police monospace : reproduit le rendu de la police bitmap ESC/POS
         des imprimantes thermiques (caractères à chasse fixe, ticket "machine"). */
      font-family: 'Courier New', 'Lucida Console', ui-monospace, monospace !important;
      font-size: 13px;
      line-height: 1.55;
      letter-spacing: 0.2px;
    }
    #ticket-preview * {
      font-family: inherit !important;
    }
    /* Rythme "aéré" : reproduit l'espacement du ticket ESC/POS (sauts de ligne
       entre sections, air entre les produits, blanc avant la coupe). */
    #ticket-preview * {
      color: black !important;
    }
    #ticket-preview .mb-1 { margin-bottom: 5px !important; }
    #ticket-preview .mb-2 { margin-bottom: 10px !important; }
    #ticket-preview .mb-3 { margin-bottom: 12px !important; }
    #ticket-preview .my-2 { margin-top: 10px !important; margin-bottom: 10px !important; }
    #ticket-preview .mt-1 { margin-top: 5px !important; }
    #ticket-preview .mt-2 { margin-top: 10px !important; }
    #ticket-preview .mt-3 { margin-top: 12px !important; }
    #ticket-preview .mt-4 { margin-top: 14px !important; }
    #ticket-preview .mt-5 { margin-top: 16px !important; }
    #ticket-preview .pt-1 { padding-top: 5px !important; }
    #ticket-preview .pt-2 { padding-top: 10px !important; }
    #ticket-preview .pt-3 { padding-top: 12px !important; }
    #ticket-preview .pb-2 { padding-bottom: 10px !important; }
    #ticket-preview td.py-1 { padding-top: 6px !important; padding-bottom: 6px !important; }
    #ticket-preview .leading-tight { line-height: 1.5 !important; }
    /* Total net à payer : mis en avant comme le double-size ESC/POS.
       On cible la ligne border-y (pas la ligne "en lettres" qui est border-b). */
    #ticket-preview [class~="py-1.5"][class~="border-y"] {
      padding-top: 8px !important;
      padding-bottom: 8px !important;
      font-size: 16px !important;
    }
    /* Blanc avant la "coupe" : équivalent du feed(3) ESC/POS. */
    #ticket-preview::after { content: ''; display: block; height: 7mm; }
    /* Impression thermique 203 dpi : les traits fins (font-weight < 600)
       ressortent gris/effacés. On force du semibold partout pour obtenir
       des traits épais et un noir net, comme les tickets des autres caisses. */
    #ticket-preview :where(p, span, td, th, div, h1, h2, h3, h4, h5, a, li, strong, b, em) {
      font-weight: 600 !important;
    }
    #ticket-preview table { table-layout: fixed; width: 100% !important; }
    #ticket-preview td, #ticket-preview th { overflow: hidden; text-overflow: ellipsis; }
    /* Rehausse les tailles de police trop petites pour l'impression thermique
       (text-micro=9px, text-caption=10px, [8px] pour les prix unitaires). */
    #ticket-preview .text-micro { font-size: 12px !important; }
    #ticket-preview .text-caption { font-size: 13px !important; }
    #ticket-preview .text-xs { font-size: 12.5px !important; }
    #ticket-preview .text-sm { font-size: 15px !important; }
    #ticket-preview .text-base { font-size: 16px !important; }
    #ticket-preview [class*="text-[8px]"] { font-size: 11px !important; }
  </style>
</head>
<body>
  <div id="print-root">
    ${safeContent}
  </div>
  <script>
    window.onload = () => {
        const doPrint = () => {
            window.print();
            window.close();
        };
        if (document.fonts) {
            document.fonts.ready.then(() => {
                setTimeout(doPrint, 500);
            });
        } else {
            setTimeout(doPrint, 1500);
        }
    };
  </script>
</body>
</html>`
}

export function computeReceptionTotals(produits: CommandeProduit[]) {
  let totalHT = 0;
  let totalTVA = 0;
  let totalLignes = 0;
  let totalUnites = 0;
  let totalGratuites = 0;
  let totalMarge = 0;

  for (const p of produits) {
    const qty = p.quantity || 0;
    const free = p.unites_gratuites || 0;
    const totalQty = qty + free;
    const priceCost = parseFloat(String(p.price_cost || p.price || 0));
    const tva = parseFloat(String(p.tva || 0));
    const sellingPrice = parseFloat(String(p.selling_price || 0));
    const lineHT = priceCost * totalQty;
    const lineTVA = lineHT * (tva / 100);

    totalHT += lineHT;
    totalTVA += lineTVA;
    totalLignes += 1;
    totalUnites += totalQty;
    totalGratuites += free;
    // Marge = (prix de vente HT - prix d'achat) * quantité payée
    const sellingHT = sellingPrice / (1 + tva / 100);
    totalMarge += (sellingHT - priceCost) * qty;
  }

  return { totalHT, totalTVA, totalLignes, totalUnites, totalGratuites, totalMarge };
}

export type ReceptionGroupBy = 'none' | 'alpha' | 'rayon' | 'forme';

/**
 * Génère le document HTML complet pour l'impression d'un bon de réception.
 */
export function buildReceptionPrintHtml(commande: Commande, companyInfo: { name?: string; address?: string; tel?: string; niu?: string; rc?: string }, mode: 'normal' | 'inkless' = 'inkless', groupBy: ReceptionGroupBy = 'none'): string {
  const docLang = getDocumentLanguage();
  const docLocale = getDocumentLocale();
  const docT = i18next.getFixedT(docLang, 'printing');
  const produits = (commande.produits || []) as CommandeProduit[];
  const { totalHT, totalTVA, totalLignes, totalUnites, totalGratuites, totalMarge } = computeReceptionTotals(produits);
  const isInkless = mode === 'inkless';
  const primaryColor = isInkless ? '#334155' : '#0f172a';
  const lightColor = isInkless ? '#94a3b8' : '#64748b';
  const headerBorder = isInkless ? '1px dashed #94a3b8' : '2px solid #0f172a';
  const tableHeaderBg = isInkless ? 'transparent' : '#f1f5f9';
  const tableBorder = isInkless ? '1px dashed #cbd5e1' : '2px solid #0f172a';
  const rowBorder = isInkless ? '1px dotted #cbd5e1' : '1px solid #e2e8f0';
  const totalsBorder = isInkless ? '1px dashed #94a3b8' : '2px solid #0f172a';
  const totalsBorderTop = isInkless ? '1px dashed #94a3b8' : '1px solid #0f172a';
  const totalTTC = totalHT + totalTVA;

  const companyName = escHtml(companyInfo.name || '');
  const companyAddress = escHtml(companyInfo.address || '');
  const companyTel = escHtml(companyInfo.tel || '');
  const companyNiu = escHtml(companyInfo.niu || '');
  const companyRc = escHtml(companyInfo.rc || '');

  const fournisseurName = escHtml(commande.fournisseur_nom || 'N/A');
  const ref = escHtml(commande.numero_facture || `CMD-${commande.id}`);
  const dateImpression = new Date().toLocaleDateString(docLocale, { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + new Date().toLocaleTimeString(docLocale, { hour: '2-digit', minute: '2-digit' });
  const cloturePar = escHtml(commande.closed_by_name || docT('reception.system_admin'));

  const nomOf = (p: CommandeProduit) => p.produit_nom || getProduitName(p.produit) || '';

  const rowFor = (p: CommandeProduit) => {
    const nom = escHtml(nomOf(p) || docT('reception.product_fallback', { id: p.produit }));
    const lot = escHtml(p.lot || '');
    const exp = p.date_expiration ? new Date(p.date_expiration).toLocaleDateString(docLocale, { month: '2-digit', year: 'numeric' }).replace('/', '/') : '';
    // On affiche l'ID produit (court) plutôt que le CIP1 (13 chiffres)
    // qui débordait sur la colonne « Stock avant ».
    const productId = getProduitId(p.produit);
    const cip = escHtml(String(productId ?? ''));
    const qty = p.quantity || 0;
    const free = p.unites_gratuites || 0;
    // Stock après (référence) = snapshot enregistré à la clôture ;
    // fallback stock courant pour les commandes non clôturées.
    const stockApresReception = p.produit_stock_apres_reception ?? p.produit_stock ?? 0;
    // Stock antérieur = vrai stock avant réception (dernier
    // MouvementStock avant clôture — un négatif DOIT apparaître) ;
    // fallback déduit de l'après si aucun mouvement antérieur.
    const stockAvant = p.produit_stock_avant_reception ?? (stockApresReception - (qty + free));
    // Formule du bon : stock antérieur + qté reçue + UG = stock actuel.
    const stockApres = stockAvant + qty + free;
    const lotInfo = lot ? `${docT('reception.lot')}: ${lot}${exp ? ` | ${docT('reception.exp')}: ${exp}` : ''}` : '';
    const paHT = parseFloat(String(p.price_cost || p.price || 0));
    const totalLine = paHT * (qty + free);

    return `
      <tr>
        <td>
          <div class="product-name" title="${nom}">${nom}</div>
          ${lotInfo ? `<div class="product-lot" title="${lotInfo}">${lotInfo}</div>` : ''}
        </td>
        <td class="text-center" style="letter-spacing: 0; padding-left: 2px; padding-right: 2px;">${cip}</td>
        <td class="text-center">${stockAvant}</td>
        <td class="text-center">${qty}</td>
        <td class="text-center">${free}</td>
        <td class="text-center">${stockApres}</td>
        <td class="text-right">${formatMoney(paHT)}</td>
        <td class="text-right">${formatMoney(totalLine)}</td>
      </tr>
    `;
  };

  let rowsHtml = '';
  if (groupBy === 'rayon' || groupBy === 'forme') {
    const groups = new Map<string | null, CommandeProduit[]>();
    for (const p of produits) {
      const key = (groupBy === 'rayon' ? p.produit_rayon : p.produit_forme) || null;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(p);
    }
    const sortedKeys = [...groups.keys()].sort((a, b) => {
      if (a === null) return 1;
      if (b === null) return -1;
      return a.localeCompare(b, docLocale);
    });
    const groupLabel = docT(groupBy === 'rayon' ? 'reception.group_rayon' : 'reception.group_forme');
    const noGroupLabel = docT(groupBy === 'rayon' ? 'reception.no_rayon' : 'reception.no_forme');
    rowsHtml = sortedKeys.map((key) => {
      const items = (groups.get(key) ?? []).slice().sort((a, b) => nomOf(a).localeCompare(nomOf(b), docLocale));
      const header = `<tr class="group-row"><td colspan="8">${escHtml(groupLabel)} : ${key ? escHtml(key) : escHtml(noGroupLabel)}</td></tr>`;
      return header + items.map(rowFor).join('');
    }).join('');
  } else {
    const sorted = groupBy === 'alpha'
      ? produits.slice().sort((a, b) => nomOf(a).localeCompare(nomOf(b), docLocale))
      : produits;
    rowsHtml = sorted.map(rowFor).join('');
  }

  return `<!DOCTYPE html>
<html lang="${docLang}">
<head>
  <title>${escHtml(docT('reception.doc_title_numbered', { id: commande.id }))}</title>
  <base href="${window.location.origin}/">
  <style>
    @page { size: A4; margin: 12mm 10mm 15mm 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif; font-size: 10pt; color: ${primaryColor}; background: #fff; line-height: 1.4; }
    .page { width: 100%; max-width: 180mm; margin: 0 auto; }
    
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: ${headerBorder}; padding-bottom: 8px; margin-bottom: 8px; }
    .company-info .name { font-size: 16pt; font-weight: 700; color: ${primaryColor}; text-transform: uppercase; }
    .company-info .meta { font-size: 9pt; color: ${lightColor}; margin-top: 4px; }
    .doc-type { border: ${totalsBorder}; padding: 8px 20px; font-size: 13pt; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; text-align: center; }
    .doc-ref { text-align: right; font-size: 9pt; color: ${lightColor}; margin-top: 6px; }
    
    .info-grid { display: flex; justify-content: space-between; gap: 20px; margin-bottom: 8px; }
    .info-box { flex: 1; }
    .info-box h3 { font-size: 8pt; text-transform: uppercase; color: ${lightColor}; margin-bottom: 4px; letter-spacing: 0.5px; }
    .info-box .value { font-size: 11pt; font-weight: 600; color: ${primaryColor}; }
    .info-box .sub { font-size: 9pt; color: ${lightColor}; margin-top: 2px; }
    
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 9pt; table-layout: fixed; line-height: 1.2; }
    th { background: ${tableHeaderBg}; color: ${primaryColor}; font-weight: 600; text-transform: uppercase; font-size: 8pt; padding: 5px 6px; border-top: ${tableBorder}; border-bottom: ${tableBorder}; text-align: left; white-space: nowrap; }
    td { padding: 4px 6px; border-bottom: ${rowBorder}; vertical-align: middle; white-space: nowrap; }
    .product-name { font-weight: 500; color: ${primaryColor}; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .product-lot { margin-top: 0; font-size: 7pt; line-height: 1.15; color: ${lightColor}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    tr.group-row td { padding: 4px 6px; font-size: 7.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: ${primaryColor}; background: ${tableHeaderBg}; border-bottom: ${rowBorder}; }
    .text-right { text-align: right; }
    .text-center { text-align: center; }
    
    .summary { margin-top: 12px; display: flex; justify-content: space-between; align-items: center; }
    .summary-left { font-size: 9pt; color: ${lightColor}; }
    .summary-left span { display: inline-block; margin-right: 16px; }
    .totals-box { padding: 8px 16px; display: flex; align-items: center; gap: 18px; }
    .totals-box .cell { display: flex; flex-direction: column; align-items: flex-end; }
    .totals-box .cell .lbl { font-size: 7pt; text-transform: uppercase; letter-spacing: 0.5px; color: ${lightColor}; }
    .totals-box .cell .val { font-size: 10pt; font-weight: 700; color: ${primaryColor}; }
    .totals-box .cell.total { padding-left: 18px; border-left: ${totalsBorderTop}; }
    .totals-box .cell.total .val { font-size: 13pt; }
    .totals-box .cell.margin { padding-left: 18px; border-left: ${totalsBorderTop}; }
    .totals-box .cell.margin .val { color: ${isInkless ? '#16a34a' : '#15803d'}; }
    
    .footer-note { margin-top: 20px; font-size: 8pt; color: ${lightColor}; font-style: italic; border-top: ${rowBorder}; padding-top: 8px; }
    .print-footer { margin-top: 30px; text-align: center; font-size: 7pt; color: ${lightColor}; }
    
    @media print {
      html, body { background: white !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .no-print { display: none !important; }
      thead { display: table-header-group; }
      tr, td { break-inside: avoid; page-break-inside: avoid; }
      tr.group-row { break-after: avoid; page-break-after: avoid; }
      .summary, .footer-note, .print-footer { break-inside: avoid; page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="header">
      <div class="company-info">
        <div class="name">${companyName}</div>
        <div class="meta">${companyAddress}${companyAddress ? '<br/>' : ''}${docT('reception.tel')}: ${companyTel}${companyTel ? '' : ''}${companyNiu || companyRc ? '<br/>' : ''}${companyNiu ? `NIU: ${companyNiu}` : ''}${companyNiu && companyRc ? ' | ' : ''}${companyRc ? `RC: ${companyRc}` : ''}</div>
      </div>
      <div style="text-align: right;">
        <div class="doc-type">${docT('reception.doc_title')}</div>
        <div class="doc-ref">${docT('reception.ref')}: ${ref}</div>
        <div class="doc-ref">${docT('reception.order_number')} : ${commande.id}</div>
      </div>
    </div>

    <div class="info-grid">
      <div class="info-box">
        <h3>${docT('reception.supplier')}</h3>
        <div class="value">${fournisseurName}</div>
      </div>
      <div class="info-box" style="text-align: right;">
        <h3>${docT('reception.details')}</h3>
        <div class="sub"><b>${docT('reception.printed_on')}:</b> ${dateImpression}</div>
        <div class="sub"><b>${docT('reception.closed_by')}:</b> ${cloturePar}</div>
      </div>
    </div>

    <table>
      <colgroup>
        <col style="width: 42.5%">
        <col style="width: 9.5%">
        <col style="width: 6.5%">
        <col style="width: 6%">
        <col style="width: 6%">
        <col style="width: 7%">
        <col style="width: 10%">
        <col style="width: 12.5%">
      </colgroup>
      <thead>
        <tr>
          <th>${docT('reception.col_product')}</th>
          <th class="text-center">ID</th>
          <th class="text-center">${docT('reception.col_stock_before')}</th>
          <th class="text-center">${docT('reception.col_qty')}</th>
          <th class="text-center">${docT('reception.col_free')}</th>
          <th class="text-center">${docT('reception.col_stock')}</th>
          <th class="text-right">${docT('reception.col_pa_ht')}</th>
          <th class="text-right">${docT('reception.col_total_ht')}</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="summary">
      <div class="summary-left">
        <span><b>${docT('reception.lines')}:</b> ${totalLignes}</span>
        <span><b>${docT('reception.units')}:</b> ${totalUnites}</span>
        <span><b>${docT('reception.free_units')}:</b> ${totalGratuites}</span>
      </div>
      <div class="totals-box">
        <div class="cell"><span class="lbl">${docT('reception.total_ht')}</span><span class="val">${formatMoney(totalHT)} F</span></div>
        <div class="cell"><span class="lbl">${docT('reception.tva')}</span><span class="val">${formatMoney(totalTVA)} F</span></div>
        <div class="cell total"><span class="lbl">${docT('reception.total_ttc')}</span><span class="val">${formatMoney(totalTTC)} F</span></div>
        <div class="cell margin"><span class="lbl">${docT('reception.margin')}</span><span class="val">${formatMoney(totalMarge)} F</span></div>
      </div>
    </div>

    <div class="footer-note">${docT('reception.footer_note')}</div>
    <div class="print-footer">${docT('reception.print_footer')}</div>
  </div>
  <script>
    window.onload = () => {
      if (document.fonts) {
        document.fonts.ready.then(() => setTimeout(() => { window.print(); }, 500));
      } else {
        setTimeout(() => { window.print(); }, 1000);
      }
    };
  </script>
</body>
</html>`;
}
