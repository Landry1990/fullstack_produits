import { describe, it, expect, vi, beforeEach, beforeAll, afterEach } from 'vitest';
import i18next from 'i18next';
import { downloadBlob, exportToExcel, fitExcelColumns } from '../excelExport';
import * as XLSX from 'xlsx-js-style';
import frPrinting from '../../../public/locales/fr/printing.json';
import enPrinting from '../../../public/locales/en/printing.json';
import { setDocumentLanguage } from '../documentLang';

vi.mock('xlsx-js-style', async importOriginal => {
    const actual = await importOriginal<typeof import('xlsx-js-style')>();
    return {
        ...actual,
        utils: {
            ...actual.utils,
            book_append_sheet: vi.fn(actual.utils.book_append_sheet),
        },
        writeFile: vi.fn(),
    };
});

describe('excelExport utilities', () => {
    beforeAll(async () => {
        await i18next.init({
            lng: 'fr',
            fallbackLng: 'fr',
            resources: {
                fr: { printing: frPrinting },
                en: { printing: enPrinting },
            },
        });
    });

    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        setDocumentLanguage('fr-FR');
        vi.useRealTimers();
    });

    describe('fitExcelColumns', () => {
        it('fits headers, all rows and formatted numbers without fixed minimums', () => {
            const ws = XLSX.utils.aoa_to_sheet([
                ['ID', 'Produit', 'Montant'],
                [0, 'Paracétamol', 12345.5],
            ]);
            ws.C2.z = '#,##0.00';
            ws['!cols'] = [{ wch: 40 }];
            fitExcelColumns(ws);
            expect(ws['!cols']).toEqual([{ wch: 4 }, { wch: 13 }, { wch: 11 }]);
        });

        it('ignores pharmacy metadata and merged titles', () => {
            const ws = XLSX.utils.aoa_to_sheet([
                ['Pharmacie '.repeat(20)],
                ['ID', 'Nom'],
                [1, 'Test'],
                ['Total général '.repeat(20)],
            ]);
            ws['!merges'] = [XLSX.utils.decode_range('A4:B4')];
            fitExcelColumns(ws, 1);
            expect(ws['!cols']).toEqual([{ wch: 4 }, { wch: 6 }]);
        });

        it('uses the longest line, caps long text and considers rows beyond 200', () => {
            const ws = XLSX.utils.aoa_to_sheet([
                ['Texte', 'Notes'],
                ...Array.from({ length: 250 }, () => ['a', '']),
                ['longue ligne\ncourte', 'x'.repeat(100)],
            ]);
            fitExcelColumns(ws);
            expect(ws['!cols']).toEqual([{ wch: 14 }, { wch: 50 }]);
        });

        it('handles empty worksheets', () => {
            const ws = XLSX.utils.aoa_to_sheet([]);
            expect(() => fitExcelColumns(ws)).not.toThrow();
        });
    });

    describe('downloadBlob', () => {
        it('should create object URL and trigger download', () => {
            const createObjectURL = vi.fn(() => 'blob:test-url');
            const revokeObjectURL = vi.fn();
            Object.defineProperty(window, 'URL', {
                value: { createObjectURL, revokeObjectURL },
                writable: true,
            });

            downloadBlob(new Blob(['test']), 'file.xlsx');

            expect(createObjectURL).toHaveBeenCalledOnce();
            expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-url');
        });

        it('should use default MIME type for xlsx', () => {
            const createObjectURL = vi.fn(() => 'blob:url');
            const revokeObjectURL = vi.fn();
            Object.defineProperty(window, 'URL', {
                value: { createObjectURL, revokeObjectURL },
                writable: true,
            });

            downloadBlob(new Blob(['data']), 'test.xlsx');

            expect(createObjectURL).toHaveBeenCalledOnce();
        });
    });

    describe('exportToExcel', () => {
        const mockSettings = {
            pharmacy_name: 'TestPharma',
            address: '123 Rue Test',
            city: 'Douala',
            phone: '690000000',
        };

        it('should call writeFile with the given filename', async () => {
            const XLSX = await import('xlsx-js-style');
            const data = [{ name: 'Item1', price: 100 }];

            exportToExcel(data, mockSettings, { filename: 'test_export.xlsx' });

            expect(XLSX.writeFile).toHaveBeenCalledWith(expect.anything(), 'test_export.xlsx');
        });

        it('should use default sheet name when not provided', async () => {
            const XLSX = await import('xlsx-js-style');
            const data = [{ col1: 'val1' }];

            exportToExcel(data, mockSettings, { filename: 'out.xlsx' });

            expect(XLSX.utils.book_append_sheet).toHaveBeenCalledWith(
                expect.anything(),
                expect.anything(),
                'Export'
            );
        });

        it('should use custom sheet name when provided', async () => {
            const XLSX = await import('xlsx-js-style');
            const data = [{ col1: 'val1' }];

            exportToExcel(data, mockSettings, { filename: 'out.xlsx', sheetName: 'MySheet' });

            expect(XLSX.utils.book_append_sheet).toHaveBeenCalledWith(
                expect.anything(),
                expect.anything(),
                'MySheet'
            );
        });

        it('uses the document language and locale in the export header', () => {
            vi.useFakeTimers();
            vi.setSystemTime(new Date('2026-03-04T12:30:00Z'));
            setDocumentLanguage('en-US');

            exportToExcel([{ col1: 'val1' }], mockSettings, { filename: 'en.xlsx' });
            let workbook = vi.mocked(XLSX.writeFile).mock.calls[0][0];
            let ws = workbook.Sheets[workbook.SheetNames[0]];
            expect(ws.A3.v).toBe('Tel: 690000000');
            expect(ws.A4.v).toContain('Generated on: 03/04/2026');
            expect(ws.A4.v).toMatch(/PM/);
            expect(ws.A4.v).not.toContain('Édité le');

            vi.clearAllMocks();
            setDocumentLanguage('fr-FR');
            exportToExcel([{ col1: 'val1' }], mockSettings, { filename: 'fr.xlsx' });
            workbook = vi.mocked(XLSX.writeFile).mock.calls[0][0];
            ws = workbook.Sheets[workbook.SheetNames[0]];
            expect(ws.A3.v).toBe('Tél : 690000000');
            expect(ws.A4.v).toContain('Édité le : 04/03/2026');
            expect(ws.A4.v).not.toMatch(/PM/);
        });

        it('sizes the exported table independently of pharmacy metadata', () => {
            exportToExcel([{ ID: 0, Nom: 'Test' }], {
                ...mockSettings, pharmacy_name: 'Pharmacie '.repeat(20),
            }, { filename: 'compact.xlsx', title: 'Titre '.repeat(30) });
            const workbook = vi.mocked(XLSX.writeFile).mock.calls[0][0];
            const ws = workbook.Sheets[workbook.SheetNames[0]];
            expect(ws['!cols']).toEqual([{ wch: 4 }, { wch: 6 }]);
            expect(ws.A1.v).toBe('Pharmacie '.repeat(20));
        });

        it('supports explicit compact widths and wrapped table headers', () => {
            exportToExcel([{ Produit: 'Test', 'Quantité recomptée': '' }], mockSettings, {
                filename: 'recount.xlsx', title: 'Recomptage',
                columnWidths: [40, 9], wrapHeaders: true,
            });
            const wb = vi.mocked(XLSX.writeFile).mock.calls[0][0];
            const ws = wb.Sheets[wb.SheetNames[0]];
            expect(ws['!cols']).toEqual([{ wch: 40 }, { wch: 9 }]);
            expect(ws.B8.s.alignment.wrapText).toBe(true);
            expect(ws['!rows']?.[7].hpt).toBe(36);
        });

        it('should handle empty data array', async () => {
            const XLSX = await import('xlsx-js-style');

            exportToExcel([], mockSettings, { filename: 'empty.xlsx' });

            expect(XLSX.writeFile).toHaveBeenCalledWith(expect.anything(), 'empty.xlsx');
        });

        it('should handle missing settings with defaults', async () => {
            const XLSX = await import('xlsx-js-style');
            const data = [{ a: 1 }];

            exportToExcel(data, {} as never, { filename: 'out.xlsx' });

            expect(XLSX.writeFile).toHaveBeenCalledWith(expect.anything(), 'out.xlsx');
        });
    });
});
