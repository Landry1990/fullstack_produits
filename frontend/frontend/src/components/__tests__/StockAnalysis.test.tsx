import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import StockAnalysis from '../StockAnalysis';
import { buildExportRecords } from '../stock/stockAnalysisExport';
import enStock from '../../../public/locales/en/stock.json';
import type { TFunction } from 'i18next';

vi.mock('../stock/StockHealthDashboard', () => ({
    default: () => <div data-testid="stock-health-dashboard" />
}));

vi.mock('../../hooks/useStockAnalysis', () => ({ useStockAnalysis: vi.fn() }));

vi.mock('../../utils/excelExport', () => ({ exportToExcel: vi.fn() }));

import { AuthProvider } from '../../context/AuthContext';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useStockAnalysis } from '../../hooks/useStockAnalysis';
import { exportToExcel } from '../../utils/excelExport';

const mockFournisseurs = [
    { id: 1, name: 'Fournisseur A' },
    { id: 2, name: 'Fournisseur B' }
];

const fixedResourceT = (resource: unknown): TFunction => ((key: string) => {
    const path = key.includes(':') ? key.split(':')[1] : key;
    const value = path.split('.').reduce<unknown>((current, part) => (
        current && typeof current === 'object' ? (current as Record<string, unknown>)[part] : undefined
    ), resource);
    if (typeof value !== 'string') throw new Error(`Missing test translation: ${key}`);
    return value;
}) as unknown as TFunction;

const mockAnalysisData: import('../../hooks/useStockAnalysis').StockAnalysisResponse = {
    type: 'shortage',
    fournisseur: '',
    total_items: 2,
    total_value: 1400,
    critical_count: 1,
    warning_count: 1,
    items: [
        { 
            id: 1, 
            name: 'Produit A', 
            stock: 10, 
            selling_price: 100, 
            urgency: 'warning', 
            rotation: 5, 
            avg_daily_sales: 2, 
            days_until_stockout: 5, 
            value: 1000, 
            cost_price: 80, 
            fournisseur_name: 'Fournisseur A' 
        },
        { 
            id: 2, 
            name: 'Produit B', 
            stock: 2, 
            selling_price: 200, 
            urgency: 'critical', 
            rotation: 10, 
            avg_daily_sales: 4, 
            days_until_stockout: 0, 
            value: 400, 
            cost_price: 150, 
            fournisseur_name: 'Fournisseur B' 
        },
    ],
    current_page: 1,
    total_pages: 1
};

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            retry: false,
            gcTime: 0
        }
    }
});

const renderWithContext = (ui: React.ReactElement) => {
    return render(
        <QueryClientProvider client={queryClient}>
            <AuthProvider>
                <MemoryRouter>
                    {ui}
                </MemoryRouter>
            </AuthProvider>
        </QueryClientProvider>
    );
};

const mockSetSelectedFournisseur = vi.fn();
const mockFetchData = vi.fn();

const defaultHookValue: ReturnType<typeof useStockAnalysis> = {
    activeTab: 'unsold',
    setActiveTab: vi.fn(),
    fournisseurs: mockFournisseurs,
    selectedFournisseur: '',
    setSelectedFournisseur: mockSetSelectedFournisseur,
    data: mockAnalysisData,
    loading: false,
    error: null,
    selectedItems: new Set(),
    unsoldDays: 90,
    setUnsoldDays: vi.fn(),
    page: 1,
    setPage: vi.fn(),
    actions: {
        fetchData: mockFetchData,
        fetchAllItems: vi.fn().mockResolvedValue(mockAnalysisData.items),
        handleGenerateOrder: vi.fn(),
        toggleSelectItem: vi.fn(),
        toggleSelectAll: vi.fn()
    }
};

describe('StockAnalysis', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        vi.mocked(useStockAnalysis).mockReturnValue(defaultHookValue);
    });

    it('affiche le titre et charge les données au montage', async () => {
        renderWithContext(<StockAnalysis />);
        expect(screen.getByRole('heading', { level: 1, name: /Analyse/i })).toBeInTheDocument();
        expect(useStockAnalysis).toHaveBeenCalled();
    });

    it('affiche la liste des produits après le chargement', async () => {
        renderWithContext(<StockAnalysis />);
        await waitFor(() => {
            expect(screen.getByText('Produit A')).toBeInTheDocument();
            expect(screen.getByText('Produit B')).toBeInTheDocument();
        });
    });

    it('calcule correctement la valeur totale du stock dans les stats', async () => {
        const { container } = renderWithContext(<StockAnalysis />);
        await waitFor(() => {
            expect(container.textContent).toMatch(/1[,.\s\u00a0]?400/);
        });
    });

    it('identifie les produits avec stock faible', async () => {
        vi.mocked(useStockAnalysis).mockReturnValue({ ...defaultHookValue, activeTab: 'shortage' });
        renderWithContext(<StockAnalysis />);
        await waitFor(() => {
            expect(screen.getByText('Produit A')).toBeInTheDocument();
        });
    });

    it('gère les erreurs d\'API avec élégance', async () => {
        vi.mocked(useStockAnalysis).mockReturnValue({ ...defaultHookValue, data: null, error: 'Erreur de chargement' });
        renderWithContext(<StockAnalysis />);
        await waitFor(() => {
            expect(screen.getByText(/Erreur de chargement/i)).toBeInTheDocument();
        });
    });

    it('permet de filtrer par fournisseur', async () => {
        renderWithContext(<StockAnalysis />);
        await waitFor(() => {
            expect(screen.queryByText(/Chargement/i)).not.toBeInTheDocument();
        });
        const select = screen.getAllByRole('combobox')[0];
        await act(async () => {
            fireEvent.change(select, { target: { value: '1' } });
        });
        expect(mockSetSelectedFournisseur).toHaveBeenCalledWith('1');
    });

    it('respecte le filtrage des donnees renvoyees par le hook (seuls les items filtres s\'affichent)', async () => {
        // Simule un filtrage cote backend/hook ne renvoyant qu'un sous-ensemble
        const filteredData = {
            ...mockAnalysisData,
            total_items: 1,
            total_value: 1000,
            items: [mockAnalysisData.items[0]],
        };
        vi.mocked(useStockAnalysis).mockReturnValue({ ...defaultHookValue, data: filteredData });
        renderWithContext(<StockAnalysis />);
        await waitFor(() => {
            expect(screen.getByText('Produit A')).toBeInTheDocument();
        });
        expect(screen.queryByText('Produit B')).not.toBeInTheDocument();
    });

    it('affiche les produits tries par valeur de stock descendant (ordre du hook respecte)', async () => {
        const sortedData = {
            type: 'unsold',
            fournisseur: '',
            total_items: 3,
            total_value: 7100,
            items: [
                { id: 10, name: 'Doliprane', stock: 50, selling_price: 100, value: 5000, cost_price: 80, fournisseur_name: 'F1' },
                { id: 20, name: 'Ibuprofene', stock: 20, selling_price: 100, value: 2000, cost_price: 70, fournisseur_name: 'F2' },
                { id: 30, name: 'Aspirine', stock: 5, selling_price: 20, value: 100, cost_price: 10, fournisseur_name: 'F3' },
            ],
            current_page: 1,
            total_pages: 1,
        };
        vi.mocked(useStockAnalysis).mockReturnValue({ ...defaultHookValue, activeTab: 'unsold', data: sortedData });
        const { container } = renderWithContext(<StockAnalysis />);
        await waitFor(() => {
            expect(screen.getByText('Doliprane')).toBeInTheDocument();
        });
        const rows = container.querySelectorAll('tbody > tr');
        expect(rows).toHaveLength(3);
        expect(rows[0].textContent).toContain('Doliprane');
        expect(rows[1].textContent).toContain('Ibuprofene');
        expect(rows[2].textContent).toContain('Aspirine');
    });

    it('replie et réaffiche les filtres via le toggle', async () => {
        renderWithContext(<StockAnalysis />);
        await waitFor(() => {
            expect(screen.getAllByRole('combobox').length).toBeGreaterThan(0);
        });
        const hideBtn = screen.getByRole('button', { name: /Masquer les filtres/i });
        expect(hideBtn).toHaveAttribute('aria-expanded', 'true');
        await act(async () => {
            fireEvent.click(hideBtn);
        });
        const showBtn = screen.getByRole('button', { name: /Afficher les filtres/i });
        expect(showBtn).toHaveAttribute('aria-expanded', 'false');
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
        await act(async () => {
            fireEvent.click(showBtn);
        });
        expect(screen.getAllByRole('combobox').length).toBeGreaterThan(0);
    });

    it('declenche l\'export Excel au clic sur le bouton Excel', async () => {
        renderWithContext(<StockAnalysis />);
        await waitFor(() => {
            expect(screen.getByText('Produit A')).toBeInTheDocument();
        });
        const btn = screen.getByRole('button', { name: /Excel/i });
        await act(async () => {
            fireEvent.click(btn);
        });
        expect(exportToExcel).toHaveBeenCalled();
        const records = (exportToExcel as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0] as Record<string, unknown>[];
        expect(records).toHaveLength(mockAnalysisData.items.length);
    });

    it('exporte tous les articles (toutes pages) et pas seulement la page affichée', async () => {
        const allItems = [
            ...mockAnalysisData.items,
            { id: 3, name: 'Produit C', stock: 5, selling_price: 50, urgency: 'caution', avg_daily_sales: 1, days_until_stockout: 20, value: 150, cost_price: 30, fournisseur_name: 'Fournisseur A' }
        ];
        const fetchAllItems = vi.fn().mockResolvedValue(allItems);
        vi.mocked(useStockAnalysis).mockReturnValue({
            ...defaultHookValue,
            actions: { ...defaultHookValue.actions, fetchAllItems }
        });
        renderWithContext(<StockAnalysis />);
        await waitFor(() => {
            expect(screen.getByText('Produit A')).toBeInTheDocument();
        });
        const btn = screen.getByRole('button', { name: /Excel/i });
        await act(async () => {
            fireEvent.click(btn);
        });
        await waitFor(() => {
            expect(fetchAllItems).toHaveBeenCalled();
            expect(exportToExcel).toHaveBeenCalled();
        });
        const records = (exportToExcel as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0] as Record<string, unknown>[];
        expect(records).toHaveLength(allItems.length);
    });

    it('construit les en-têtes documentaires en anglais avec la locale documentaire', () => {
        const rows = buildExportRecords([{
            id: 1,
            name: 'Produit A',
            cip: '1234567',
            stock: 10,
            value: 1000,
            cost_price: 80,
            selling_price: 100,
            fournisseur_name: 'Fournisseur A',
            dernier_achat: '2026-01-15',
            derniere_vente: '2026-02-20',
            days_since_sale: 12,
        }], 'unsold', fixedResourceT(enStock), 'en-US');

        expect(Object.keys(rows[0])).toEqual([
            'Product', 'CIP', 'Current Stock', 'Last Purchase', 'Last Sale',
            'Inactive since', 'Cost Price', 'Stock Value',
        ]);
        expect(rows[0]['Last Purchase']).toBe('01/15/2026');
        expect(rows[0]['Inactive since']).toBe('12 d');
        expect(Object.keys(rows[0])).not.toContain('Produit');
        expect(Object.keys(rows[0])).not.toContain('Stock actuel');
    });
});

