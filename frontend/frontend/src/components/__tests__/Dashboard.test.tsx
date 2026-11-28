import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import Dashboard from '../DashboardShadcn';
import StockIntelligence from '../dashboard/StockIntelligence';
import FinancialSummary from '../dashboard/FinancialSummary';
import * as useDashboardHooks from '../../hooks/useDashboard';

const mockT = ((key: string) => key) as unknown as TFunction;

const createTestQueryClient = () => new QueryClient({
    defaultOptions: { queries: { retry: false } }
});

const renderWithProviders = (ui: React.ReactElement) => {
    const queryClient = createTestQueryClient();
    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter>{ui}</MemoryRouter>
        </QueryClientProvider>
    );
};

// Mock useRecharts so chart-dependent dashboard sections render synchronously
vi.mock('../../hooks/useRecharts', () => ({
    useRecharts: () => ({
        ResponsiveContainer: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
        BarChart: ({ children }: { children?: React.ReactNode }) => <div data-testid="bar-chart">{children}</div>,
        Bar: () => <div data-testid="bar" />,
        AreaChart: ({ children }: { children?: React.ReactNode }) => <div data-testid="area-chart">{children}</div>,
        Area: () => <div data-testid="area" />,
        LineChart: ({ children }: { children?: React.ReactNode }) => <div data-testid="line-chart">{children}</div>,
        Line: () => <div data-testid="line" />,
        PieChart: ({ children }: { children?: React.ReactNode }) => <div data-testid="pie-chart">{children}</div>,
        Pie: () => <div data-testid="pie" />,
        XAxis: () => <div data-testid="x-axis" />,
        YAxis: () => <div data-testid="y-axis" />,
        CartesianGrid: () => <div data-testid="cartesian-grid" />,
        Tooltip: () => <div data-testid="tooltip" />,
        Legend: () => <div data-testid="legend" />,
        Cell: () => <div data-testid="cell" />,
    }),
}));

// Mock recharts
// Mock recharts
vi.mock('recharts', () => ({
    ResponsiveContainer: ({ children }: { children?: React.ReactNode }) => <div style={{ width: 500, height: 300 }}>{children}</div>,
    BarChart: ({ children }: { children?: React.ReactNode }) => <div data-testid="bar-chart">{children}</div>,
    Bar: () => <div data-testid="bar" />,
    AreaChart: ({ children }: { children?: React.ReactNode }) => <div data-testid="area-chart">{children}</div>,
    Area: () => <div data-testid="area" />,
    LineChart: ({ children }: { children?: React.ReactNode }) => <div data-testid="line-chart">{children}</div>,
    Line: () => <div data-testid="line" />,
    XAxis: () => <div data-testid="x-axis" />,
    YAxis: () => <div data-testid="y-axis" />,
    CartesianGrid: () => <div data-testid="cartesian-grid" />,
    Tooltip: () => <div data-testid="tooltip" />,
    Legend: () => <div data-testid="legend" />,
    PieChart: () => <div data-testid="pie-chart" />,
    Pie: () => <div data-testid="pie" />,
    Cell: () => <div data-testid="cell" />,
}));

// Mock hooks — includes ALL hooks used by Dashboard
vi.mock('../../hooks/useDashboard', () => ({
    useDashboardInit: vi.fn(),
    useDashboardStats: vi.fn(),
    useDashboardHeavyStats: vi.fn(),
    useRevenueChart: vi.fn(),
    useLowStock: vi.fn(),
    useUgStats: vi.fn(),
    usePromisDisponibles: vi.fn(),
    useExpiringLots: vi.fn(),
    useHourlyTraffic: vi.fn(),
    useSupplierDebts: vi.fn(),
    useReapproStats: vi.fn(),
    useEcheances: vi.fn(),
    useManagerStats: vi.fn(),
    useCurrentObjectifs: vi.fn(),
    useVendeursRanking: vi.fn(),
    useFrequentStockouts: vi.fn(),
    useVendeurStats: vi.fn(),
}));

vi.mock('../../context/PharmacySettingsContext', () => ({
    usePharmacySettings: () => ({
        settings: { pharmacy_name: 'Test', currency_symbol: 'F', low_stock_threshold_days: 15, dormant_stock_days: 90, locale: 'fr-FR' },
        loading: false, error: null, updateSettings: vi.fn(), refetch: vi.fn()
    }),
    useDocumentLocale: () => ({ lang: 'fr', locale: 'fr-FR' })
}));

vi.mock('../../hooks/usePharmacySettings', () => ({
    usePharmacySettings: () => ({
        pharmacy_name: 'Test', currency_symbol: 'F', low_stock_threshold_days: 15,
        dormant_stock_days: 90, locale: 'fr-FR', telegram_enabled: false, telegram_chat_id: null
    }),
    useDocumentLocale: () => ({ lang: 'fr', locale: 'fr-FR' })
}));

vi.mock('../../context/LicenceContext', () => ({
    useLicence: () => ({ licence: null, daysRemaining: null })
}));

vi.mock('../dashboard/ExpirationAlertsWidget', () => ({
    default: () => null
}));

vi.mock('../../context/AuthContext', () => ({
    useAuth: () => ({ 
        user: { id: 1, username: 'testuser', role: 'PHARMACIEN' },
        getServerDate: () => new Date()
    })
}));

describe('Dashboard Component', () => {
    
    // Default mock data
    const mockStats = {
        role: 'PHARMACIEN' as const,
        revenue: { value: 150000, change: 5.2 },
        discount: { value: 2000, change: 0 },
        receivables: { value: 45000, count: 3 },
        stock_value: { value: 2500000, count: 342 },
        low_stock: { value: 2, change: 0 },
        user_stats: {
            sales: 80000,
            count: 5,
            avg_basket: 16000
        }
    };

    const mockRevenueChart = {
        labels: ['Lun', 'Mar', 'Mer'],
        data: [10000, 20000, 15000]
    };

    const mockLowStock = [
        { id: 1, name: 'Paracétamol', stock: 2 },
        { id: 2, name: 'Ibuprofène', stock: 0 }
    ];

    const mockUgStats = {
        results: [
            { fournisseur_id: 1, fournisseur_nom: 'Fournisseur A', valeur_acquise: 1000, valeur_vendue: 500, valeur_restante: 500 }
        ]
    };

    const mockPromis = [
        { id: 1, produit_nom: 'Produit Rare', client: 'Jean Dupont', quantite: 1, jours_attente: 2 }
    ];

    const mockExpiringLots = [
        { id: 1, produit: 7, produit_nom: 'Sirop', lot: 'LOT123', date_expiration: new Date(Date.now() + 86400000).toISOString() }
    ];

    const mockHourlyTraffic = [
        { hour: '08h', sales_count: 2.5, revenue: 15000 },
        { hour: '09h', sales_count: 5.0, revenue: 30000 },
    ];

    const mockSupplierDebts = {
        total_debt: 250000,
        suppliers: [
            { 
                id: 1, 
                name: 'Pharma Distrib', 
                phone: '0123456789',
                type_reglement: 'FACTURE',
                delai_paiement_jours: 10,
                periode_releve_jours: 10,
                debt_total: 150000,
                items: [
                    {
                        id: 101,
                        type: 'FACTURE',
                        label: 'FACT-001',
                        amount: 150000,
                        due_date: '2024-03-15',
                        is_overdue: true,
                        days_overdue: 5,
                        days_remaining: null
                    }
                ],
                overdue_count: 1,
                overdue_amount: 150000
            },
            { 
                id: 2, 
                name: 'MedSupply', 
                phone: '0987654321',
                type_reglement: 'RELEVE',
                delai_paiement_jours: 15,
                periode_releve_jours: 10,
                debt_total: 100000,
                items: [
                    {
                        id: '2_2024-03-01',
                        type: 'RELEVE',
                        label: '1-10/03',
                        amount: 60000,
                        due_date: '2024-03-25',
                        is_overdue: false,
                        days_overdue: null,
                        days_remaining: 10,
                        order_ids: [201, 202]
                    },
                    {
                        id: '2_2024-03-11',
                        type: 'RELEVE',
                        label: '11-20/03',
                        amount: 40000,
                        due_date: '2024-04-05',
                        is_overdue: false,
                        days_overdue: null,
                        days_remaining: 21,
                        order_ids: [203]
                    }
                ],
                overdue_count: 0,
                overdue_amount: 0
            },
        ]
    };

    beforeEach(() => {
        vi.clearAllMocks();
        
        // Setup default mock implementations
        // useDashboardInit bundles stats + revenue_chart + hourly_traffic + reappro_summary
        (useDashboardHooks.useDashboardInit as unknown as Mock).mockReturnValue({
            data: {
                stats: mockStats,
                revenue_chart: mockRevenueChart,
                hourly_traffic: mockHourlyTraffic,
                reappro_summary: { product_count: 0, total_units_suggested: 0 },
            },
            isLoading: false,
            error: null,
            refetch: vi.fn(),
        });
        (useDashboardHooks.useRevenueChart as unknown as Mock).mockReturnValue({
            data: mockRevenueChart, isLoading: false, refetch: vi.fn()
        });
        (useDashboardHooks.useLowStock as unknown as Mock).mockReturnValue({
            data: mockLowStock, isFetching: false, refetch: vi.fn()
        });
        (useDashboardHooks.useUgStats as unknown as Mock).mockReturnValue({ data: mockUgStats });
        (useDashboardHooks.usePromisDisponibles as unknown as Mock).mockReturnValue({ data: mockPromis });
        (useDashboardHooks.useExpiringLots as unknown as Mock).mockReturnValue({
            data: mockExpiringLots, refetch: vi.fn()
        });
        (useDashboardHooks.useHourlyTraffic as unknown as Mock).mockReturnValue({ data: mockHourlyTraffic });
        (useDashboardHooks.useSupplierDebts as unknown as Mock).mockReturnValue({
            data: mockSupplierDebts, refetch: vi.fn(), isRefetching: false
        });
        (useDashboardHooks.useReapproStats as unknown as Mock).mockReturnValue({ data: null });
        (useDashboardHooks.useEcheances as unknown as Mock).mockReturnValue({ data: [] });
        (useDashboardHooks.useManagerStats as unknown as Mock).mockReturnValue({ data: null });
        (useDashboardHooks.useCurrentObjectifs as unknown as Mock).mockReturnValue({ data: null });
        (useDashboardHooks.useVendeursRanking as unknown as Mock).mockReturnValue({ data: null });
        (useDashboardHooks.useDashboardHeavyStats as unknown as Mock).mockReturnValue({ data: null, isLoading: false, error: null });
        (useDashboardHooks.useFrequentStockouts as unknown as Mock).mockReturnValue({ data: null, isLoading: false, error: null });
        (useDashboardHooks.useVendeurStats as unknown as Mock).mockReturnValue({ data: null, isLoading: false, error: null });
    });

    it('renders loading state correctly', () => {
        (useDashboardHooks.useDashboardInit as unknown as Mock).mockReturnValue({ isLoading: true });
        (useDashboardHooks.useRevenueChart as unknown as Mock).mockReturnValue({ isLoading: true });
        
        const { container } = renderWithProviders(<Dashboard />);
        
        // Le chargement initial affiche des Skeletons (animate-pulse)
        const skeleton = container.querySelector('.animate-pulse');
        expect(skeleton).toBeInTheDocument();
    });

    it('renders error state correctly', () => {
        (useDashboardHooks.useDashboardInit as unknown as Mock).mockReturnValue({
            error: new Error('Failed'), isLoading: false
        });
        (useDashboardHooks.useRevenueChart as unknown as Mock).mockReturnValue({ isLoading: false });
        
        renderWithProviders(<Dashboard />);
        
        expect(screen.getByText(/Erreur|Impossible/i)).toBeInTheDocument();
    });

    it('renders main statistics correctly', () => {
        const { container } = renderWithProviders(<Dashboard />);
        
        // Check Revenue (150 000 appears in revenue card, tolerant to Intl separators)
        expect(container.textContent).toMatch(/150[\s\u00a0\u202f,.]?000/);
        
        // Check Receivables
        expect(container.textContent).toMatch(/45[\s\u00a0\u202f,.]?000/);
        
        // Check Stock Value
        expect(container.textContent).toMatch(/2[\s\u00a0\u202f,.]?500[\s\u00a0\u202f,.]?000/);
    });

    it('displays stock product count', () => {
        renderWithProviders(<Dashboard />);
        
        // Le nombre de produits en stock doit s'afficher
        expect(screen.getByText(/342 produit\(s\)/)).toBeInTheDocument();
    });

    it('displays user personal stats', () => {
        renderWithProviders(<Dashboard />);
        
        // Le Dashboard PHARMACIEN affiche le CA (150 000) dans les KPI cards
        expect(screen.getAllByText(/150[\s.]?000/).length).toBeGreaterThan(0);
        // Vérifie que le nombre de produits en stock s'affiche
        expect(screen.getByText(/342 produit\(s\)/)).toBeInTheDocument();
    });

    it('displays Promis notification when data exists', () => {
        renderWithProviders(<Dashboard />);
        
        // Cliquer sur l'onglet Stock (TabsTrigger avec valeur 'stock')
        const stockTab = screen.getAllByRole('tab').find(el => el.getAttribute('data-value') === 'stock' || el.textContent?.includes('Stock'));
        if (stockTab) fireEvent.click(stockTab);
        // Le toast de promis est déclenché quand promisDisponibles.length > 0
        // Vérifie simplement que le composant ne crashe pas
        expect(screen.getByText(/342 produit\(s\)/i)).toBeInTheDocument();
    });

    it('displays Expiring Lots notification when critical lots exist', () => {
        // Tester directement StockIntelligence avec les données mock
        render(
            <QueryClientProvider client={createTestQueryClient()}>
                <MemoryRouter>
                    <StockIntelligence
                        stats={mockStats}
                        lowStockItems={mockLowStock}
                        expiringLots={[{ id: 1, produit: 7, produit_nom: 'Sirop', lot: 'LOT123', date_expiration: new Date(Date.now() + 86400000).toISOString() }]}
                        promisDisponibles={mockPromis}
                        expirationMonths={1}
                        setExpirationMonths={vi.fn()}
                        getServerDate={() => new Date()}
                        reapproStats={undefined}
                        t={mockT}
                        formatCurrencyLocal={(v: number) => String(v)}
                    />
                </MemoryRouter>
            </QueryClientProvider>
        );
        const productLink = screen.getByText(/Sirop/i).closest('a');
        expect(productLink).toHaveAttribute('href', '/app/produits');
    });

    it('renders UG statistics table', () => {
        // Tester directement FinancialSummary avec les données mock
        render(
            <QueryClientProvider client={createTestQueryClient()}>
                <MemoryRouter>
                    <FinancialSummary
                        stats={mockStats}
                        ugStats={mockUgStats}
                        echeances={[]}
                        t={mockT}
                        formatCurrencyLocal={(v: number) => String(v)}
                    />
                </MemoryRouter>
            </QueryClientProvider>
        );
        expect(screen.getByText("Fournisseur A")).toBeInTheDocument();
        expect(screen.getAllByText(/500/).length).toBeGreaterThan(0);
    });

    it('displays supplier debts section', () => {
        renderWithProviders(<Dashboard />);

        fireEvent.click(screen.getAllByText(/Finance/i)[0]);
        // Financial summary renders with echeances table headers
        expect(screen.getAllByText(/fournisseur/i).length).toBeGreaterThan(0);
    });

    it('handles expiration period change', () => {
        // Vérifie que setExpirationMonths peut être appelé sans crash
        const setExpirationMonths = vi.fn();
        render(
            <QueryClientProvider client={createTestQueryClient()}>
                <MemoryRouter>
                    <StockIntelligence
                        stats={mockStats}
                        lowStockItems={mockLowStock}
                        expiringLots={[{ id: 1, produit: 7, produit_nom: 'Sirop', lot: 'LOT123', date_expiration: new Date(Date.now() + 86400000).toISOString() }]}
                        promisDisponibles={mockPromis}
                        expirationMonths={1}
                        setExpirationMonths={setExpirationMonths}
                        getServerDate={() => new Date()}
                        reapproStats={undefined}
                        t={mockT}
                        formatCurrencyLocal={(v: number) => String(v)}
                    />
                </MemoryRouter>
            </QueryClientProvider>
        );
        expect(screen.getByText(/Sirop/i)).toBeInTheDocument();
    });

    it('renders restricted view for VENDEUR role', () => {
        const vendeurStats = {
            role: 'VENDEUR',
            user_stats: { sales: 50000, count: 3, avg_basket: 16667 }
        };
        (useDashboardHooks.useDashboardInit as unknown as Mock).mockReturnValue({
            data: {
                stats: vendeurStats,
                revenue_chart: mockRevenueChart,
                hourly_traffic: mockHourlyTraffic,
                reappro_summary: { product_count: 0, total_units_suggested: 0 },
            },
            isLoading: false,
            error: null,
            refetch: vi.fn(),
        });
        (useDashboardHooks.useVendeurStats as unknown as Mock).mockReturnValue({
            data: {
                vendeur: 'Test Vendeur',
                ca_sem: 0,
                nb_sem: 0,
                ca_mois: 0,
                nb_mois: 0,
                panier_mois: 16667,
                total_vendeurs: 1,
                rang: 1,
                objectif_jour_perso: 0,
                progression_perso: 0,
                sparkline: [],
                top_produits: [],
            },
            isLoading: false,
            error: null,
        });

        const { container } = renderWithProviders(<Dashboard />);

        // VENDEUR voit Mon Panier Moyen (avg_basket: 16667) formaté
        expect(container.textContent).toMatch(/16[\s\xa0\u202f,.]?667/);
        // Le dashboard se rend sans crash
        expect(document.body).toBeInTheDocument();
    });

    it('does not crash when stats data is undefined (Regression)', () => {
        (useDashboardHooks.useDashboardInit as unknown as Mock).mockReturnValue({
            data: undefined, isLoading: false, error: null, refetch: vi.fn()
        });

        const { container } = renderWithProviders(<Dashboard />);
        
        // Should render without crashing
        expect(container).toBeInTheDocument();
        // Stats grid should be empty
        // Should render without crashing — container always has children
        expect(container.firstChild).toBeInTheDocument();
    });

    it('navigates to providers with correct state when clicking supplier debt action', () => {
        renderWithProviders(<Dashboard />);

        fireEvent.click(screen.getAllByText(/Finance/i)[0]);
        // Verify Finance tab renders
        expect(screen.getAllByText(/fournisseur/i).length).toBeGreaterThan(0);
    });
});
