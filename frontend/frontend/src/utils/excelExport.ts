import * as XLSX from 'xlsx-js-style';
import i18next from 'i18next';
import type { PharmacySettings } from '../context/PharmacySettingsContext';
import { formatDate, formatTime } from './dateUtils';
import { getDocumentLanguage, getDocumentLocale } from './documentLang';

/** Largeur maximale d'une colonne (en caractères). */
const MAX_COL_WIDTH = 50;

export function fitExcelColumns(ws: XLSX.WorkSheet, startRow = 0): void {
    if (!ws['!ref']) return;
    const range = XLSX.utils.decode_range(ws['!ref']);
    const merges = ws['!merges'] ?? [];
    const widths = Array.from({ length: range.e.c + 1 }, () => 0);
    for (let r = Math.max(startRow, range.s.r); r <= range.e.r; r++) {
        for (let c = range.s.c; c <= range.e.c; c++) {
            if (merges.some(merge => r >= merge.s.r && r <= merge.e.r && c >= merge.s.c && c <= merge.e.c)) continue;
            const cell = ws[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined;
            if (!cell) continue;
            const text = XLSX.utils.format_cell(cell);
            widths[c] = Math.max(widths[c], ...text.split(/\r?\n/).map(line => line.length));
        }
    }
    ws['!cols'] = widths.map(width => ({ wch: Math.min(width + 2, MAX_COL_WIDTH) }));
}

interface ExcelExportOptions {
    sheetName?: string;
    filename: string;
    title?: string;
    printA4Portrait?: boolean;
    columnWidths?: number[];
    wrapHeaders?: boolean;
    /** La dernière ligne des données est une ligne de totaux : gras + fond bleu clair. */
    totalRow?: boolean;
    /** Nombre de lignes de fin à styler en totaux (gras + fond bleu clair). Prime sur totalRow. */
    totalRows?: number;
}

/**
 * Télécharge un blob (Excel, CSV…) reçu d'une réponse axios.
 * Centralise le pattern : createObjectURL → clic → revoke.
 *
 * @param blobData     - Le contenu binaire (response.data avec responseType:'blob')
 * @param filename     - Nom du fichier à proposer au téléchargement
 * @param mimeType     - Type MIME (défaut : xlsx)
 */
export function downloadBlob(
    blobData: BlobPart,
    filename: string,
    mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
): void {
    const url = window.URL.createObjectURL(new Blob([blobData], { type: mimeType }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
}

/**
 * Crée un fichier Excel avec un en-tête pharmacie (nom, ville, date d'export)
 * puis les données tabulaires, et déclenche le téléchargement.
 */
export function exportToExcel(
    data: Record<string, string | number | boolean>[],
    settings: Pick<PharmacySettings, 'pharmacy_name' | 'address' | 'city' | 'phone'>,
    options: ExcelExportOptions
): void {
    const { sheetName = 'Export', filename, title } = options;
    const docT = i18next.getFixedT(getDocumentLanguage(), 'printing');
    const now = new Date();
    const docLocale = getDocumentLocale();
    const dateStr = formatDate(now.toISOString(), docLocale);
    const timeStr = formatTime(now.toISOString(), docLocale);

    const wb = XLSX.utils.book_new();

    // Construire les lignes d'en-tête
    const headerRows: (string | number)[][] = [
        [settings.pharmacy_name ?? 'ZENITH'],
        [settings.address ?? '', settings.city ?? ''],
        [settings.phone ? docT('export.tel', { phone: settings.phone }) : ''],
        [docT('export.edited_on', { date: dateStr, time: timeStr })],
        [],
    ];
    if (title) {
        headerRows.push([title]);
        headerRows.push([]);
    }

    // Créer la feuille à partir des lignes d'en-tête
    const ws = XLSX.utils.aoa_to_sheet(headerRows);

    // Ajouter les données après l'en-tête
    const dataStartRow = headerRows.length;
    XLSX.utils.sheet_add_json(ws, data, { origin: dataStartRow, skipHeader: false });

    // Style du tableau : bordures fines sur toutes les cellules + en-tête bleu.
    const thinSide = { style: 'thin', color: { rgb: 'FFBFBFBF' } } as const;
    const tableBorder = { top: thinSide, bottom: thinSide, left: thinSide, right: thinSide };
    const range = XLSX.utils.decode_range(ws['!ref'] ?? 'A1');
    for (let r = dataStartRow; r <= range.e.r; r++) {
        for (let c = range.s.c; c <= range.e.c; c++) {
            const addr = XLSX.utils.encode_cell({ r, c });
            const cell = (ws[addr] ??= { t: 's', v: '' } as XLSX.CellObject);
            if (r === dataStartRow) {
                cell.s = {
                    font: { bold: true, color: { rgb: 'FFFFFFFF' } },
                    fill: { fgColor: { rgb: 'FF1F4E79' } },
                    alignment: { horizontal: 'center', vertical: 'center', ...(options.wrapHeaders ? { wrapText: true } : {}) },
                    border: tableBorder,
                };
            } else {
                const totalRowCount = options.totalRows ?? (options.totalRow ? 1 : 0);
                const isTotalRow = totalRowCount > 0 && data.length > 0 && r > range.e.r - totalRowCount;
                cell.s = {
                    ...(cell.s ?? {}),
                    border: tableBorder,
                    ...(isTotalRow
                        ? {
                            font: { bold: true },
                            fill: { fgColor: { rgb: 'FFBDD7EE' } },
                        }
                        : {}),
                };
                // Séparateurs de milliers : 2136975 → « 2 136 975 » (ou « 2,136,975 »
                // selon la locale Excel du poste — c'est un format, pas du texte).
                if (cell.t === 'n' && typeof cell.v === 'number') {
                    cell.z = Number.isInteger(cell.v) ? '#,##0' : '#,##0.00';
                }
            }
        }
    }

    // Largeur automatique des colonnes — après les formats de nombre pour que
    // les séparateurs de milliers soient comptés dans la largeur.
    if (data.length > 0) {
        fitExcelColumns(ws, dataStartRow);
    }
    if (options.columnWidths) {
        ws['!cols'] = options.columnWidths.map(wch => ({ wch }));
    }
    if (options.wrapHeaders) {
        ws['!rows'] = ws['!rows'] ?? [];
        ws['!rows'][dataStartRow] = { hpt: 36 };
    }
    // Nom de la pharmacie en gras
    const nameCell = ws['A1'] as XLSX.CellObject | undefined;
    if (nameCell) nameCell.s = { font: { bold: true, sz: 14 } };

    if (options.printA4Portrait) {
        // Mise en page A4 portrait — 1 page de large, autant de pages en hauteur que nécessaire
        ws['!pageSetup'] = {
            paperSize: 9,        // 9 = A4
            orientation: 'portrait',
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 0,      // 0 = illimité en hauteur
            scale: 100,
        } as unknown;
        ws['!printOptions'] = {
            gridLines: false,
            headings: false,
        } as unknown;
        // Marges en pouces : haut/bas 1.5cm, gauche/droite 1cm
        ws['!margins'] = {
            top: 0.59,
            bottom: 0.59,
            left: 0.39,
            right: 0.39,
            header: 0.2,
            footer: 0.2,
        } as XLSX.MarginInfo;
        // Répétition des lignes d'en-tête à l'impression (ligne de labels = dataStartRow + 1)
        wb.Workbook = wb.Workbook ?? { Views: [], Sheets: [] };
        const sheetIdx = wb.SheetNames.length; // sera 0 après append
        const repeatRow = dataStartRow; // ligne 0-based de l'en-tête des colonnes
        ws['!print'] = { area: undefined } as unknown;
        (ws as Record<string, unknown>)['!sheetPr'] = { pageSetUpPr: { fitToPage: true } };
        wb.Workbook.Sheets = wb.Workbook.Sheets ?? [];
        wb.Workbook.Sheets[sheetIdx] = { sheetId: sheetIdx + 1 } as XLSX.SheetProps;
        // rowBreaks : répéter la ligne d'en-tête (via Named range dans le workbook)
        if (!wb.Workbook.Names) wb.Workbook.Names = [];
        (wb.Workbook.Names as unknown[]).push({
            Name: `_xlnm.Print_Titles`,
            Ref: `'${sheetName}'!$${repeatRow + 1}:$${repeatRow + 1}`,
        });
    }

    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, filename);
}
