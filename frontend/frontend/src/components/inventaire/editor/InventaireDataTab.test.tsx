import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import * as XLSX from 'xlsx-js-style';
import { InventaireDataTab } from './InventaireDataTab';
import type { LigneInventaire } from '../../../types';
import frStock from '../../../../public/locales/fr/stock.json';
import enStock from '../../../../public/locales/en/stock.json';
import frCommon from '../../../../public/locales/fr/common.json';
import enCommon from '../../../../public/locales/en/common.json';
import { setDocumentLanguage } from '../../../utils/documentLang';
import { gooeyToast } from 'goey-toast';

vi.mock('goey-toast', () => ({ gooeyToast: { error: vi.fn() } }));

const documentOptions = vi.hoisted(() => ({ lang: 'fr', locale: 'fr-FR' }));
vi.mock('../../../hooks/usePharmacySettings', () => ({
    useDocumentLocale: () => documentOptions,
    usePharmacySettings: () => ({ settings: { pharmacy_name: 'Test', address: '', city: '', phone: '' } }),
}));
vi.mock('react-i18next', async importOriginal => ({
    ...await importOriginal<typeof import('react-i18next')>(),
    useTranslation: (_ns: unknown, options?: { lng?: string }) => ({
        t: i18next.getFixedT(options?.lng ?? 'fr', 'stock'),
    }),
}));
vi.mock('xlsx-js-style', async importOriginal => {
    const actual = await importOriginal<typeof import('xlsx-js-style')>();
    return { ...actual, utils: actual.utils, writeFile: vi.fn() };
});

const line = (id: number, physical: number, theoretical = 10): LigneInventaire => ({
    id, inventaire: 42, produit: id, produit_nom: `Produit ${id}`,
    produit_cip: '0012345', produit_rayon: 'Rayon A', lot_numero: '00012',
    lot_expiration: '2027-06-30', stock_theorique: theoretical,
    quantite_physique: physical, ecart: 999, pmp_snapshot: '100',
});

const renderTable = (lignes: LigneInventaire[], selectedLines = new Set<number>(), isReadOnly = false) => {
    const handlers = {
        toggleSelectAll: vi.fn(), toggleSelectLine: vi.fn(), handleUpdateQuantity: vi.fn(),
        handleDeleteLine: vi.fn(), handleBulkDelete: vi.fn(),
    };
    render(<InventaireDataTab lignes={lignes} selectedLines={selectedLines} isReadOnly={isReadOnly} saving={false} {...handlers} />);
    return handlers;
};

const confirmExport = (button = 'Excel — Écarts', group = 'Par Rayon') => {
    fireEvent.click(screen.getByRole('button', { name: button }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(XLSX.writeFile).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: group }));
};

const exportedRows = () => {
    const workbook = vi.mocked(XLSX.writeFile).mock.calls[0][0];
    return XLSX.utils.sheet_to_json<Record<string, string | number>>(workbook.Sheets[workbook.SheetNames[0]], { range: 7, defval: '' });
};

describe('inventory recount Excel export', () => {
    beforeAll(async () => {
        await i18next.init({ lng: 'fr', fallbackLng: 'fr', debug: false, resources: {
            fr: { stock: frStock, common: frCommon }, en: { stock: enStock, common: enCommon },
        } });
    });
    beforeEach(() => {
        vi.clearAllMocks();
        documentOptions.lang = 'fr';
        documentOptions.locale = 'fr-FR';
        setDocumentLanguage('fr-FR');
    });

    it('exports nonzero live gaps by category and name without changing inventory data', () => {
        const lignes = [line(1, 7), line(2, 10), line(3, 12)];
        const snapshot = structuredClone(lignes);
        const handlers = renderTable(lignes, new Set([2]));
        confirmExport();
        expect(exportedRows()).toEqual([
            { Produit: 'Produit 1', CIP: '0012345', Lot: '00012', Péremption: '30/06/2027', Rayon: 'Rayon A',
                'Stock théorique': 10, 'Quantité comptée': 7, Écart: -3, 'Quantité recomptée': '', Observation: '' },
            { Produit: 'Produit 3', CIP: '0012345', Lot: '00012', Péremption: '30/06/2027', Rayon: 'Rayon A',
                'Stock théorique': 10, 'Quantité comptée': 12, Écart: 2, 'Quantité recomptée': '', Observation: '' },
        ]);
        expect(vi.mocked(XLSX.writeFile).mock.calls[0][1]).toMatch(/42.*\.xlsx$/);
        expect(lignes).toEqual(snapshot);
        Object.values(handlers).forEach(handler => expect(handler).not.toHaveBeenCalled());
    });

    it('exports only selected lines, including zero gaps, in grouped alphabetical order', () => {
        renderTable([line(1, 7), line(2, 10), line(3, 12)], new Set([1, 2]));
        fireEvent.change(screen.getByRole('combobox'), { target: { value: 'nom' } });
        confirmExport('Excel — Sélection');
        expect(exportedRows().map(row => row.Produit)).toEqual(['Produit 1', 'Produit 2']);
        expect(exportedRows().map(row => row.Écart)).toEqual([-3, 0]);
    });

    it('disables the gap export when there are no gaps', () => {
        renderTable([line(1, 10)]);
        expect(screen.getByRole('button', { name: 'Excel — Écarts' })).toBeDisabled();
        expect(XLSX.writeFile).not.toHaveBeenCalled();
    });

    it('allows read-only exports and uses the document language independently of the UI', () => {
        documentOptions.lang = 'en';
        documentOptions.locale = 'en-US';
        setDocumentLanguage('en-US');
        renderTable([line(1, 0)], new Set(), true);
        confirmExport();
        expect(exportedRows()[0]).toMatchObject({ Product: 'Produit 1', 'Counted quantity': 0,
            'Theoretical stock': 10, Gap: -10, 'Recounted quantity': '', Observation: '' });
    });

    it('reports a download failure without modifying the inventory', () => {
        const handlers = renderTable([line(1, 7)]);
        vi.mocked(XLSX.writeFile).mockImplementationOnce(() => { throw new Error('Download failed'); });
        confirmExport();
        expect(gooeyToast.error).toHaveBeenCalledWith('Impossible de générer le fichier Excel.');
        Object.values(handlers).forEach(handler => expect(handler).not.toHaveBeenCalled());
    });

    it('does not offer a download for an empty inventory', () => {
        renderTable([]);
        expect(screen.queryByRole('button', { name: 'Excel — Écarts' })).not.toBeInTheDocument();
        expect(XLSX.writeFile).not.toHaveBeenCalled();
    });

    it('can cancel the grouping choice without downloading', () => {
        renderTable([line(1, 7)]);
        fireEvent.click(screen.getByRole('button', { name: 'Excel — Écarts' }));
        fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
        expect(XLSX.writeFile).not.toHaveBeenCalled();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('groups by form then product name in a single sheet and handles missing forms', () => {
        renderTable([
            { ...line(1, 7), produit_forme: 'Sirop' },
            { ...line(3, 7), produit_forme: 'Comprimé' },
            { ...line(2, 7), produit_forme: 'Comprimé' },
            line(4, 7),
        ]);
        confirmExport('Excel — Écarts', 'Par Forme');
        expect(exportedRows().map(row => [row.Forme, row.Produit])).toEqual([
            ['', 'Produit 4'],
            ['Comprimé', 'Produit 2'], ['Comprimé', 'Produit 3'],
            ['Sirop', 'Produit 1'],
        ]);
        const wb = vi.mocked(XLSX.writeFile).mock.calls[0][0];
        expect(wb.SheetNames).toHaveLength(1);
        const ws = wb.Sheets[wb.SheetNames[0]];
        expect(ws['!cols']?.slice(5, 9).map(col => col.wch)).toEqual([9, 9, 8, 11]);
        expect(ws.F8.s.alignment.wrapText).toBe(true);
        expect(ws['!rows']?.[7].hpt).toBeGreaterThanOrEqual(30);
    });

    it('does not delete selected inventory lines through shortcuts while choosing the grouping', () => {
        const handlers = renderTable([line(1, 7)], new Set([1]));
        fireEvent.click(screen.getByRole('button', { name: 'Excel — Écarts' }));
        fireEvent.keyDown(window, { key: 'Delete', shiftKey: true });
        expect(handlers.handleDeleteLine).not.toHaveBeenCalled();
    });

    it('groups by aisle before product name', () => {
        renderTable([
            { ...line(1, 7), produit_rayon: 'Rayon B' },
            { ...line(2, 7), produit_rayon: 'Rayon A' },
        ]);
        confirmExport();
        expect(exportedRows().map(row => row.Produit)).toEqual(['Produit 2', 'Produit 1']);
    });

    it('exports every gap even when table rows are virtualized', () => {
        renderTable(Array.from({ length: 501 }, (_, i) => line(i + 1, 9)));
        confirmExport();
        expect(exportedRows()).toHaveLength(501);
    });
});
