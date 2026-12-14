import { jsPDF } from 'jspdf';
import autoTable, { type RowInput } from 'jspdf-autotable';
import i18next from 'i18next';
import { getDocumentLanguage, getDocumentLocale } from '../documentLang';
import { computeReceptionTotals, formatMoney } from './printHelpers';
import type { Commande, CommandeProduit } from '../../types';
import { getProduitId, getProduitName } from '../../types/inventory';

export interface ReceptionCompanyInfo {
  name?: string;
  address?: string;
  tel?: string;
  niu?: string;
  rc?: string;
}

/**
 * Génère le PDF « bon de livraison » (bon de réception) d'une commande clôturée.
 * Miroir du template HTML `buildReceptionPrintHtml` : mêmes colonnes et totaux.
 */
export function generateReceptionPdfDraft(
  commande: Commande,
  companyInfo: ReceptionCompanyInfo,
): jsPDF {
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  // Langue du document (PharmacySettings.locale), découplée de l'UI.
  const docT = i18next.getFixedT(getDocumentLanguage(), 'printing');
  const docLocale = getDocumentLocale();

  const produits = (commande.produits || []) as CommandeProduit[];
  const { totalHT, totalTVA, totalLignes, totalUnites, totalGratuites, totalMarge } =
    computeReceptionTotals(produits);
  const totalTTC = totalHT + totalTVA;

  const ref = commande.numero_facture || `CMD-${commande.id}`;
  const fournisseurName = commande.fournisseur_nom || 'N/A';
  const dateImpression =
    new Date().toLocaleDateString(docLocale, { day: '2-digit', month: '2-digit', year: 'numeric' }) +
    ' ' +
    new Date().toLocaleTimeString(docLocale, { hour: '2-digit', minute: '2-digit' });
  const cloturePar = commande.closed_by_name || docT('reception.system_admin');

  let y = 16;

  // --- En-tête : infos société (gauche) / titre + réf (droite) ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(51, 65, 85);
  doc.text((companyInfo.name || 'PHARMACIE').toUpperCase(), margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  if (companyInfo.address) {
    doc.text(String(companyInfo.address).split('\n'), margin, y);
    y += 4 * String(companyInfo.address).split('\n').length;
  }
  if (companyInfo.tel) {
    doc.text(`${docT('reception.tel')}: ${companyInfo.tel}`, margin, y);
    y += 4;
  }
  const legal = [companyInfo.niu ? `NIU: ${companyInfo.niu}` : '', companyInfo.rc ? `RC: ${companyInfo.rc}` : '']
    .filter(Boolean)
    .join(' | ');
  if (legal) {
    doc.text(legal, margin, y);
    y += 4;
  }

  // Titre encadré à droite
  const title = docT('reception.doc_title');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const titleW = doc.getTextWidth(title) + 14;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.4);
  doc.rect(pageWidth - margin - titleW, 11, titleW, 10, 'S');
  doc.setTextColor(51, 65, 85);
  doc.text(title, pageWidth - margin - titleW / 2, 17.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`${docT('reception.ref')}: ${ref}`, pageWidth - margin, 26, { align: 'right' });
  doc.text(`${docT('reception.order_number')} : ${commande.id}`, pageWidth - margin, 30, { align: 'right' });

  y = Math.max(y, 34);
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // --- Bloc fournisseur / détails ---
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(docT('reception.supplier').toUpperCase(), margin, y);
  doc.text(docT('reception.details').toUpperCase(), pageWidth - margin, y, { align: 'right' });
  y += 5;
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(fournisseurName, margin, y);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`${docT('reception.printed_on')}: ${dateImpression}`, pageWidth - margin, y, { align: 'right' });
  y += 4.5;
  doc.text(`${docT('reception.closed_by')}: ${cloturePar}`, pageWidth - margin, y, { align: 'right' });
  y += 4;

  // --- Table des lignes ---
  const nomOf = (p: CommandeProduit) =>
    p.produit_nom || getProduitName(p.produit) || docT('reception.product_fallback', { id: p.produit });

  const rows: RowInput[] = produits.map((p) => {
    const qty = p.quantity || 0;
    const free = p.unites_gratuites || 0;
    const stockApresReception = p.produit_stock_apres_reception ?? p.produit_stock ?? 0;
    const stockAvant = p.produit_stock_avant_reception ?? stockApresReception - (qty + free);
    const stockApres = stockAvant + qty + free;
    const paHT = parseFloat(String(p.price_cost || p.price || 0));
    const lot = p.lot || '';
    const exp = p.date_expiration
      ? new Date(p.date_expiration).toLocaleDateString(docLocale, { month: '2-digit', year: 'numeric' })
      : '';
    const lotInfo = lot
      ? `${docT('reception.lot')}: ${lot}${exp ? ` | ${docT('reception.exp')}: ${exp}` : ''}`
      : '';

    return [
      { content: nomOf(p) + (lotInfo ? `\n${lotInfo}` : ''), styles: { cellWidth: 'auto' } },
      { content: String(getProduitId(p.produit) ?? ''), styles: { halign: 'center' } },
      { content: String(stockAvant), styles: { halign: 'center' } },
      { content: String(qty), styles: { halign: 'center' } },
      { content: String(free), styles: { halign: 'center' } },
      { content: String(stockApres), styles: { halign: 'center' } },
      { content: formatMoney(paHT, docLocale), styles: { halign: 'right' } },
      { content: formatMoney(paHT * (qty + free), docLocale), styles: { halign: 'right' } },
    ];
  });

  autoTable(doc, {
    startY: y,
    head: [[
      docT('reception.col_product'),
      { content: 'ID', styles: { halign: 'center' } },
      { content: docT('reception.col_stock_before'), styles: { halign: 'center' } },
      { content: docT('reception.col_qty'), styles: { halign: 'center' } },
      { content: docT('reception.col_free'), styles: { halign: 'center' } },
      { content: docT('reception.col_stock'), styles: { halign: 'center' } },
      { content: docT('reception.col_pa_ht'), styles: { halign: 'right' } },
      { content: docT('reception.col_total_ht'), styles: { halign: 'right' } },
    ]],
    body: rows,
    theme: 'plain',
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [51, 65, 85],
      fontStyle: 'bold',
      fontSize: 7.5,
      cellPadding: { top: 2.5, bottom: 2.5, left: 2, right: 2 },
      lineWidth: { top: 0.3, bottom: 0.3 },
      lineColor: [148, 163, 184],
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [51, 65, 85],
      cellPadding: { top: 2, bottom: 2, left: 2, right: 2 },
      lineWidth: { bottom: 0.15 },
      lineColor: [203, 213, 225],
    },
    alternateRowStyles: { fillColor: [255, 255, 255] },
    margin: { left: margin, right: margin, bottom: 20 },
    didDrawPage: () => {
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `${companyInfo.name || 'PHARMACIE'} · ${docT('reception.print_footer')}`,
        pageWidth / 2,
        pageHeight - 8,
        { align: 'center' },
      );
    },
  });

  // --- Récapitulatif + totaux ---
  // Le bloc fait ~14 mm + note (~10 mm) : si la table finit trop bas, on
  // ajoute une page plutôt que de dessiner hors de la feuille.
  const SUMMARY_H = 14;
  const NOTE_H = 10;
  let finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  if (finalY + SUMMARY_H >= pageHeight - 12) {
    doc.addPage();
    finalY = 16;
  }
  const fitsWithNote = finalY + SUMMARY_H + NOTE_H < pageHeight - 12;

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${docT('reception.lines')}: ${totalLignes}    ${docT('reception.units')}: ${totalUnites}    ${docT('reception.free_units')}: ${totalGratuites}`,
    margin,
    finalY + 4,
  );

  const boxX = pageWidth - margin - 95;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(boxX, finalY, boxX, finalY + 14);

  const cols: [string, string, number][] = [
    [docT('reception.total_ht'), `${formatMoney(totalHT, docLocale)} F`, 0],
    [docT('reception.tva'), `${formatMoney(totalTVA, docLocale)} F`, 1],
    [docT('reception.total_ttc'), `${formatMoney(totalTTC, docLocale)} F`, 2],
    [docT('reception.margin'), `${formatMoney(totalMarge, docLocale)} F`, 3],
  ];
  const colW = 95 / 4;
  for (const [lbl, val, i] of cols) {
    const cx = boxX + i * colW + colW / 2;
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(lbl.toUpperCase(), cx, finalY + 5, { align: 'center' });
    doc.setFontSize(i === 2 ? 10.5 : 9);
    doc.setTextColor(i === 3 ? 22 : 51, i === 3 ? 163 : 65, i === 3 ? 74 : 85);
    doc.text(val, cx, finalY + 11, { align: 'center' });
  }

  // --- Note de bas de page ---
  if (fitsWithNote) {
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'italic');
    doc.text(docT('reception.footer_note'), margin, finalY + 22, { maxWidth: pageWidth - 2 * margin });
    doc.setFont('helvetica', 'normal');
  }

  return doc;
}
