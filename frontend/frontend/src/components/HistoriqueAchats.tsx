import { useState, useEffect } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { staggerContainer, staggerGrid, fadeInUp, tabContent } from '../lib/motion';
import api from '../services/api';
import { formatDate, getLocalDateString } from '../utils/dateUtils';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { Calendar, RefreshCw, Package, TrendingUp, FileDown, Printer, Truck } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';
import { useDocumentLocale, usePharmacySettings } from '../hooks/usePharmacySettings';
import { exportToExcel } from '../utils/excelExport';
import { logger } from '../utils/logger'
import { LocalizedDateInput } from './LocalizedDateInput';
import { EmptyState } from './ui/EmptyState';
import SkeletonTable from './ui/SkeletonTable';
import PaginationControls from './ui/PaginationControls';

interface DailyPurchase {
  date: string;
  fournisseur_id: number | null;
  fournisseur_name: string;
  numeros_facture: string;
  nb_commandes: number;
  total_achat: number;
}

type PurchaseRow = DailyPurchase | DetailedPurchase;

interface DetailedPurchase {
  produit_id: number;
  produit__name: string;
  produit__cip1: string;
  commande__fournisseur_id: number | null;
  commande__fournisseur__name: string;
  numeros_facture: string;
  total_quantite: number;
  total_achat: number;
  nb_commandes: number;
}

interface Supplier {
  id: number;
  name: string;
}

interface HistoriqueAchatsProps {
    forcedType?: 'LOC' | 'DIR';
}

const formatMoney = (amount: number) => formatCurrency(amount);

function normalizeNumber(val: unknown): number {
    if (typeof val === 'string') return parseFloat(val);
    return val as number;
}

const handlePrint = () => {
    window.print();
};

const HistoriqueAchats = ({ forcedType }: HistoriqueAchatsProps) => {
  const { t } = useTranslation('orders');
  // Langue du document exporté (PharmacySettings.locale), distincte de l'UI.
  const { lang: docLang, locale: docLocale } = useDocumentLocale();
  const { t: docT } = useTranslation('orders', { lng: docLang });
  const { user } = useAuth();
  const { settings: pharmacySettings } = usePharmacySettings();
  const [data, setData] = useState<PurchaseRow[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Pagination
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 50;

  // Global Totals from Backend
  const [globalTotals, setGlobalTotals] = useState({
    total_achat_global: 0,
    nb_commandes_global: 0,
    total_produits_global: 0
  });

  // Filters
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'summary' | 'details'>('summary');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch Suppliers on mount
  useEffect(() => {
    const fetchSuppliers = async () => {
        if (!user?.token) return;
        try {
            const response = await api.get('fournisseurs/');
            const data = response.data;
            setSuppliers(Array.isArray(data) ? data : (data.results || []));
        } catch (error) {
            logger.error('Error fetching suppliers:', error);
        }
    };
    fetchSuppliers();
  }, [user]);

  const fetchHistory = async (targetPage = page) => {
    if (!user?.token) return;
    
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('page', targetPage.toString());
      params.append('page_size', pageSize.toString());
      if (dateDebut) params.append('date_debut', dateDebut);
      if (dateFin) params.append('date_fin', dateFin);
      if (selectedSupplier) params.append('fournisseur_id', selectedSupplier);
      if (forcedType) params.append('type', forcedType);

      const endpoint = activeTab === 'summary' ? 'historique-achats/' : 'historique-achats/produits_details/';
      
      const response = await api.get(`${endpoint}?${params.toString()}`);
      
      if (response.data.results) {
        setData(response.data.results);
        setTotalCount(response.data.count);
        if (response.data.extras) {
          setGlobalTotals(response.data.extras);
        }
      } else {
        setData(response.data);
        setTotalCount(response.data.length);
      }
    } catch (error) {
      logger.error('Error fetching purchase history:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.token) {
      setData([]); // Reset data to avoid "Invalid Date" errors when switching tabs
      setPage(1);
      fetchHistory(1);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateDebut, dateFin, selectedSupplier, user, activeTab, forcedType]);

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    fetchHistory(newPage);
  };

  const handleExportExcel = async () => {
    if (!user?.token) return;
    setLoading(true);
    try {
        const params = new URLSearchParams();
        params.append('no_pagination', 'true');
        if (dateDebut) params.append('date_debut', dateDebut);
        if (dateFin) params.append('date_fin', dateFin);
        if (selectedSupplier) params.append('fournisseur_id', selectedSupplier);
        if (forcedType) params.append('type', forcedType);
        
        const endpoint = activeTab === 'summary' ? 'historique-achats/' : 'historique-achats/produits_details/';
        
        const response = await api.get(`${endpoint}?${params.toString()}`);
        
        const exportData = response.data;
        if (!exportData || exportData.length === 0) return;

        let dataToExport: Record<string, string | number>[] = [];
        if (activeTab === 'summary') {
            const rows = exportData as DailyPurchase[];
            dataToExport = rows.map((row) => ({
                [docT('history.columns.date')]: formatDate(row.date, docLocale),
                [docT('history.columns.supplier')]: row.fournisseur_name || '-',
                [docT('history.columns.invoice_number')]: row.numeros_facture || '-',
                [docT('history.columns.nb_orders')]: row.nb_commandes,
                [docT('history.columns.total_purchase')]: normalizeNumber(row.total_achat)
            }));
            const totalAchats = rows.reduce((sum, row) => sum + normalizeNumber(row.total_achat), 0);
            const precompte = Math.round(totalAchats * 0.02);
            dataToExport.push(
                {
                    [docT('history.columns.date')]: docT('history.total_row'),
                    [docT('history.columns.supplier')]: '',
                    [docT('history.columns.invoice_number')]: '',
                    [docT('history.columns.nb_orders')]: rows.reduce((sum, row) => sum + (row.nb_commandes || 0), 0),
                    [docT('history.columns.total_purchase')]: totalAchats
                },
                {
                    [docT('history.columns.date')]: docT('history.precompte_row'),
                    [docT('history.columns.supplier')]: '',
                    [docT('history.columns.invoice_number')]: '',
                    [docT('history.columns.nb_orders')]: '',
                    [docT('history.columns.total_purchase')]: precompte
                },
                {
                    [docT('history.columns.date')]: docT('history.grand_total_row'),
                    [docT('history.columns.supplier')]: '',
                    [docT('history.columns.invoice_number')]: '',
                    [docT('history.columns.nb_orders')]: '',
                    [docT('history.columns.total_purchase')]: totalAchats + precompte
                }
            );
        } else {
            const rows = exportData as DetailedPurchase[];
            dataToExport = rows.map((row) => ({
                [docT('history.columns.product')]: row.produit__name,
                [docT('history.columns.cip')]: row.produit__cip1,
                [docT('history.columns.supplier')]: row.commande__fournisseur__name || '-',
                [docT('history.columns.invoice_number')]: row.numeros_facture || '-',
                [docT('history.columns.quantity')]: row.total_quantite,
                [docT('history.columns.nb_purchases')]: row.nb_commandes,
                [docT('history.columns.total_purchase')]: normalizeNumber(row.total_achat)
            }));
            const totalAchats = rows.reduce((sum, row) => sum + normalizeNumber(row.total_achat), 0);
            const precompte = Math.round(totalAchats * 0.02);
            dataToExport.push(
                {
                    [docT('history.columns.product')]: docT('history.total_row'),
                    [docT('history.columns.cip')]: '',
                    [docT('history.columns.supplier')]: '',
                    [docT('history.columns.invoice_number')]: '',
                    [docT('history.columns.quantity')]: rows.reduce((sum, row) => sum + (row.total_quantite || 0), 0),
                    [docT('history.columns.nb_purchases')]: rows.reduce((sum, row) => sum + (row.nb_commandes || 0), 0),
                    [docT('history.columns.total_purchase')]: totalAchats
                },
                {
                    [docT('history.columns.product')]: docT('history.precompte_row'),
                    [docT('history.columns.cip')]: '',
                    [docT('history.columns.supplier')]: '',
                    [docT('history.columns.invoice_number')]: '',
                    [docT('history.columns.quantity')]: '',
                    [docT('history.columns.nb_purchases')]: '',
                    [docT('history.columns.total_purchase')]: precompte
                },
                {
                    [docT('history.columns.product')]: docT('history.grand_total_row'),
                    [docT('history.columns.cip')]: '',
                    [docT('history.columns.supplier')]: '',
                    [docT('history.columns.invoice_number')]: '',
                    [docT('history.columns.quantity')]: '',
                    [docT('history.columns.nb_purchases')]: '',
                    [docT('history.columns.total_purchase')]: totalAchats + precompte
                }
            );
        }

        const tabLabel = activeTab === 'summary' ? docT('tabs.purchase_summary') : docT('tabs.purchase_details');
        let title = `${docT('history.title')} — ${tabLabel}`;
        if (dateDebut || dateFin) {
            const debutLabel = dateDebut ? formatDate(dateDebut, docLocale) : '…';
            const finLabel = dateFin ? formatDate(dateFin, docLocale) : '…';
            title += ` (${debutLabel} - ${finLabel})`;
        }

        const filename = `historique_achats_${activeTab}_${getLocalDateString()}.xlsx`;
        exportToExcel(dataToExport, pharmacySettings, {
            sheetName: activeTab === 'summary' ? docT('history.sheet_summary') : docT('history.sheet_details'),
            filename,
            title,
            totalRows: 3,
        });
    } catch (error) {
        logger.error('Error exporting history:', error);
    } finally {
        setLoading(false);
    }
  };

  const totalPages = Math.ceil(totalCount / pageSize);
  // Using global totals instead of page-only totals as requested
  const totalDisplayCount = activeTab === 'summary' 
    ? globalTotals.nb_commandes_global 
    : globalTotals.total_produits_global;
  const totalDisplayAmount = globalTotals.total_achat_global;

  const filteredData = activeTab === 'summary' || !searchQuery
    ? data
    : data.filter(row => {
        const d = row as DetailedPurchase;
        const q = searchQuery.toLowerCase();
        return d.produit__name?.toLowerCase().includes(q) || String(d.produit__cip1 ?? '').includes(q);
      });

  return (
    <>
      <div className="h-full flex flex-col p-3 sm:p-6 overflow-hidden">
        <m.div
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="w-full max-w-[1600px] mx-auto flex flex-col h-full min-h-0 overflow-hidden"
        >
          {/* Header */}
          <m.div variants={fadeInUp} className="flex flex-col gap-3 mb-4 sm:mb-5 shrink-0">
            <div>
              <h1 className="text-lg sm:text-xl font-normal text-slate-800 flex flex-col sm:flex-row sm:items-center gap-2">
                <span className="inline-flex items-center gap-2">
                  <Calendar className="size-5 text-blue-600" />
                  {t('history.title')}
                </span>
                <span className="text-blue-600 text-sm sm:text-xl sm:ml-1">
                  {forcedType === 'LOC' ? t('history.subtitle_local') : forcedType === 'DIR' ? t('history.subtitle_direct') : t('history.subtitle_daily')}
                </span>
              </h1>
              <p className="text-caption text-slate-400 mt-0.5 uppercase tracking-wider font-normal">{totalCount} {t('history.results_found')}</p>
            </div>

            <div className="w-full max-w-full overflow-x-auto pb-1 -mx-1 px-1 sm:mx-0 sm:px-0">
              <div className="flex bg-slate-200/70 p-1 rounded-xl no-print w-max min-w-full sm:min-w-0 sm:w-auto gap-1">
                <button
                  className={`h-8 px-4 rounded-lg text-xs font-normal uppercase transition-all whitespace-nowrap ${
                    activeTab === 'summary' ? 'bg-blue-600 text-white shadow' : 'text-slate-500 hover:bg-slate-300'
                  }`}
                  onClick={() => setActiveTab('summary')}
                >
                  {t('tabs.purchase_summary')}
                </button>
                <button
                  className={`h-8 px-4 rounded-lg text-xs font-normal uppercase transition-all whitespace-nowrap ${
                    activeTab === 'details' ? 'bg-blue-600 text-white shadow' : 'text-slate-500 hover:bg-slate-300'
                  }`}
                  onClick={() => setActiveTab('details')}
                >
                  {t('tabs.purchase_details')}
                </button>
              </div>
            </div>
          </m.div>

          {/* Filters Bar */}
          <m.div variants={fadeInUp} className="mb-4 shrink-0 no-print">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                <div className="relative w-full">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
                  <LocalizedDateInput
                    className="w-full h-9 pl-10 pr-4 rounded-xl border border-slate-200 bg-white text-xs font-normal text-slate-700 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                    value={dateDebut}
                    onChange={(e) => setDateDebut(e.target.value)}
                    aria-label={t('common:from')}
                  />
                </div>
                <div className="relative w-full">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
                  <LocalizedDateInput
                    className="w-full h-9 pl-10 pr-4 rounded-xl border border-slate-200 bg-white text-xs font-normal text-slate-700 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                    value={dateFin}
                    onChange={(e) => setDateFin(e.target.value)}
                    aria-label={t('common:to')}
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto lg:min-w-[280px]">
                <select
                  className="w-full h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-normal text-slate-700 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all appearance-none"
                  value={selectedSupplier}
                  onChange={(e) => setSelectedSupplier(e.target.value)}
                  aria-label={t('history.all_providers')}
                >
                  <option value="">{t('history.all_providers')}</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center justify-stretch sm:justify-end gap-1 w-full sm:w-auto">
                  <button
                    className="flex-1 sm:flex-initial h-9 w-9 rounded-xl flex items-center justify-center text-blue-600 hover:bg-blue-50 transition-colors disabled:opacity-40"
                    onClick={() => fetchHistory()}
                    disabled={loading}
                    title={t('history.refresh')}
                    aria-label={t('history.refresh')}
                    type="button"
                  >
                    <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    className="flex-1 sm:flex-initial h-9 w-9 rounded-xl flex items-center justify-center text-emerald-600 hover:bg-emerald-50 transition-colors disabled:opacity-40"
                    onClick={handleExportExcel}
                    disabled={loading}
                    title={t('history.export_excel')}
                    aria-label={t('history.export_excel')}
                    type="button"
                  >
                    <FileDown className="size-4" />
                  </button>
                  <button
                    className="flex-1 sm:flex-initial h-9 w-9 rounded-xl flex items-center justify-center text-cyan-600 hover:bg-cyan-50 transition-colors disabled:opacity-40"
                    onClick={handlePrint}
                    disabled={loading || data.length === 0}
                    title={t('history.print_pdf')}
                    aria-label={t('history.print_pdf')}
                    type="button"
                  >
                    <Printer className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          </m.div>

          {/* Search bar inside filters bar logic or below */}
          {activeTab === 'details' && (
            <div className="mb-4 no-print">
              <input 
                type="text"
                className="w-full h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs text-slate-700 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                placeholder={t('history.product_search_placeholder')}
                aria-label={t('history.product_search_placeholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          )}

          {/* Summary Cards */}
          <m.div variants={staggerGrid} initial="hidden" animate="show" className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4 shrink-0">
            <m.div variants={fadeInUp} className="bg-gradient-to-br from-blue-50 to-blue-100/60 border border-blue-200 rounded-2xl px-5 py-3 flex items-center shadow-sm">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-blue-100 flex items-center justify-center">
                  <Package className="size-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-caption font-normal text-slate-400 uppercase tracking-widest leading-none mb-1">
                    {activeTab === 'summary' ? t('history.columns.nb_orders') : t('history.columns.nb_products')}
                  </p>
                  <p className="text-xl font-normal text-slate-800 leading-none">{totalDisplayCount}</p>
                </div>
              </div>
            </m.div>
            <m.div variants={fadeInUp} className="bg-gradient-to-br from-emerald-50 to-emerald-100/60 border border-emerald-200 rounded-2xl px-5 py-3 flex items-center shadow-sm">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <TrendingUp className="size-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-caption font-normal text-slate-400 uppercase tracking-widest leading-none mb-1">{t('history.columns.total_purchase')}</p>
                  <p className="text-xl font-normal text-slate-800 leading-none">
                    {formatMoney(totalDisplayAmount)} <span className="text-xs font-semibold text-slate-400 ml-0.5">{t('common:currency_symbol')}</span>
                  </p>
                </div>
              </div>
            </m.div>
          </m.div>

          {/* Table Container */}
          <AnimatePresence mode="wait">
          <m.div key={activeTab} variants={tabContent} initial="hidden" animate="show" exit="exit" className="flex-1 min-h-0 flex flex-col">
            <div className={`overflow-auto flex-1 rounded-xl border border-slate-200 bg-white shadow-sm transition-opacity duration-300 ${loading ? 'opacity-60 pointer-events-none' : 'opacity-100'}`}>
              <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
                <thead>
                  <tr className="bg-slate-50 text-xs font-normal text-slate-500 uppercase tracking-wide">
                    {activeTab === 'summary' ? (
                      <>
                        <th className="sticky top-0 z-30 w-24 px-3 py-2 whitespace-nowrap text-left border-b border-slate-200 bg-slate-50">{t('history.columns.date')}</th>
                        <th className="sticky top-0 z-30 px-3 py-2 whitespace-nowrap text-left border-b border-slate-200 bg-slate-50">{t('history.columns.supplier')}</th>
                        <th className="sticky top-0 z-30 px-3 py-2 whitespace-nowrap text-left border-b border-slate-200 bg-slate-50">{t('history.columns.invoice_number')}</th>
                        <th className="sticky top-0 z-30 w-36 px-3 py-2 whitespace-nowrap text-center border-b border-slate-200 bg-slate-50">{t('history.columns.nb_orders')}</th>
                        <th className="sticky top-0 z-30 w-40 px-3 py-2 whitespace-nowrap text-right border-b border-slate-200 bg-slate-50">{t('history.columns.total_purchase')}</th>
                      </>
                    ) : (
                      <>
                        <th className="sticky top-0 z-30 w-[28%] px-3 py-2 whitespace-nowrap text-left border-b border-slate-200 bg-slate-50">{t('history.columns.product')}</th>
                        <th className="sticky top-0 z-30 w-28 px-3 py-2 whitespace-nowrap text-left border-b border-slate-200 bg-slate-50">{t('history.columns.cip')}</th>
                        <th className="sticky top-0 z-30 px-3 py-2 whitespace-nowrap text-left border-b border-slate-200 bg-slate-50">{t('history.columns.supplier')}</th>
                        <th className="sticky top-0 z-30 px-3 py-2 whitespace-nowrap text-left border-b border-slate-200 bg-slate-50">{t('history.columns.invoice_number')}</th>
                        <th className="sticky top-0 z-30 w-20 px-3 py-2 whitespace-nowrap text-center border-b border-slate-200 bg-slate-50">{t('history.columns.quantity')}</th>
                        <th className="sticky top-0 z-30 w-20 px-3 py-2 whitespace-nowrap text-center border-b border-slate-200 bg-slate-50">{t('history.columns.nb_purchases')}</th>
                        <th className="sticky top-0 z-30 w-32 px-3 py-2 whitespace-nowrap text-right border-b border-slate-200 bg-slate-50">{t('history.columns.total_purchase')}</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {loading && data.length === 0 ? (
                    <tr>
                      <td colSpan={activeTab === 'summary' ? 5 : 7} className="p-4">
                        <SkeletonTable rows={6} columns={activeTab === 'summary' ? 5 : 7} />
                      </td>
                    </tr>
                  ) : filteredData.map((row, i) => {
                    const summaryRow = row as DailyPurchase;
                    const detailRow = row as DetailedPurchase;
                    return (
                    <tr key={activeTab === 'summary' ? `${summaryRow.date}-${summaryRow.fournisseur_id ?? 'none'}` : `${detailRow.produit_id}-${detailRow.commande__fournisseur_id ?? 'none'}`} className="group hover:bg-blue-50/40 transition-colors">
                      {activeTab === 'summary' ? (
                        <>
                          <td className="w-24 px-3 py-2">
                            <div className="flex items-center gap-3">
                              <div className={`size-1.5 rounded-full ${i === 0 ? 'bg-blue-500' : 'bg-slate-200'}`} />
                              <span className="text-sm font-normal text-slate-600">
                                {summaryRow.date ? formatDate(summaryRow.date) : '---'}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Truck className="size-3.5 text-slate-400 shrink-0" />
                              <span className="text-sm font-normal text-slate-700 truncate">
                                {summaryRow.fournisseur_name || '—'}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <span className="font-mono text-xs text-slate-500 truncate block" title={summaryRow.numeros_facture || undefined}>
                              {summaryRow.numeros_facture || '—'}
                            </span>
                          </td>
                          <td className="w-36 px-3 py-2 text-center">
                            <span className="inline-flex items-center justify-center h-7 px-3 rounded-full bg-slate-100 text-slate-600 text-xs font-normal group-hover:bg-blue-100 group-hover:text-blue-700 transition-colors">
                              {summaryRow.nb_commandes}
                            </span>
                          </td>
                          <td className="w-40 px-3 py-2 text-right">
                            <span className="text-base font-normal text-slate-800 group-hover:text-blue-600 transition-colors">
                              {formatMoney(normalizeNumber(summaryRow.total_achat))}
                            </span>
                            <span className="text-caption font-semibold text-slate-400 ml-1">{t('common:currency_symbol')}</span>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="w-[28%] px-3 py-2">
                            <div className="font-normal text-sm text-slate-700 group-hover:text-blue-600 transition-colors">{detailRow.produit__name}</div>
                          </td>
                          <td className="w-28 px-3 py-2">
                            <div className="font-mono text-xs text-slate-400">{detailRow.produit__cip1}</div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Truck className="size-3.5 text-slate-400 shrink-0" />
                              <span className="text-xs font-normal text-slate-600 truncate">
                                {detailRow.commande__fournisseur__name || '—'}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <span className="font-mono text-xs text-slate-500 truncate block" title={detailRow.numeros_facture || undefined}>
                              {detailRow.numeros_facture || '—'}
                            </span>
                          </td>
                          <td className="w-20 px-3 py-2 text-center">
                            <span className="inline-flex items-center justify-center h-6 px-2.5 rounded-full bg-slate-100 text-slate-600 text-xs font-normal">{detailRow.total_quantite}</span>
                          </td>
                          <td className="w-20 px-3 py-2 text-center">
                            <span className="text-xs font-normal text-slate-500">{detailRow.nb_commandes}</span>
                          </td>
                          <td className="w-32 px-3 py-2 text-right">
                            <span className="text-sm font-normal text-slate-800">
                              {formatMoney(normalizeNumber(detailRow.total_achat))}
                            </span>
                            <span className="text-caption font-semibold text-slate-400 ml-1">{t('common:currency_symbol')}</span>
                          </td>
                        </>
                      )}
                    </tr>
                    );
                  })}
                  {data.length === 0 && !loading && (
                    <tr>
                      <td colSpan={activeTab === 'summary' ? 5 : 7} className="py-16">
                        <EmptyState
                          icon={<Package className="size-7" />}
                          title={t('history.no_data')}
                          compact
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
                {data.length > 0 && !loading && (() => {
                  const totalAchats = normalizeNumber(totalDisplayAmount);
                  const precompte = Math.round(totalAchats * 0.02);
                  const ncols = activeTab === 'summary' ? 5 : 7;
                  const amountCell = (amount: number, strong = false) => (
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <span className={`${strong ? 'text-base' : 'text-sm'} font-normal ${strong ? 'text-blue-700' : 'text-slate-800'}`}>
                        {formatMoney(amount)}
                      </span>
                      <span className="text-caption font-semibold text-slate-400 ml-1">{t('common:currency_symbol')}</span>
                    </td>
                  );
                  return (
                    <tfoot className="border-t-2 border-slate-200">
                      <tr className="bg-slate-50">
                        <td colSpan={ncols - 2} className="px-3 py-2 text-sm font-normal text-slate-700 uppercase">{t('history.total_row')}</td>
                        <td className="px-3 py-2 text-center text-sm font-normal text-slate-600">
                          {activeTab === 'summary' ? globalTotals.nb_commandes_global : ''}
                        </td>
                        {amountCell(totalAchats)}
                      </tr>
                      <tr className="bg-slate-50/60">
                        <td colSpan={ncols - 1} className="px-3 py-2 text-sm font-normal text-slate-500 uppercase">{t('history.precompte_row')}</td>
                        {amountCell(precompte)}
                      </tr>
                      <tr className="bg-blue-50 border-t border-blue-200">
                        <td colSpan={ncols - 1} className="px-3 py-2 text-sm font-normal text-blue-700 uppercase">{t('history.grand_total_row')}</td>
                        {amountCell(totalAchats + precompte, true)}
                      </tr>
                    </tfoot>
                  );
                })()}
              </table>
            </div>

            {/* Pagination Component */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-5 px-2 shrink-0 no-print">
                <div className="text-caption font-normal text-slate-400 uppercase tracking-widest">
                  {t('history.pagination.page')} {page} <span className="mx-1 text-slate-300">/</span> {totalPages}
                </div>
                <PaginationControls
                  page={page}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                  size="xs"
                />
              </div>
            )}
          </m.div>
          </AnimatePresence>
        </m.div>
      </div>
      <style>{`
        @media print {
          .no-print, .tabs, .pagination, button, .select, input, .tooltip {
            display: none !important;
          }
          /* Conserver couleurs et fonds (ligne de total bleue, en-têtes) */
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          /* Dérouler toute la chaîne de layout (shell + page) : sans ça le
             contenu reste clippé par les conteneurs à hauteur fixe/overflow */
          .h-full, .h-dvh, .h-screen {
            height: auto !important;
            min-height: 0 !important;
          }
          .min-h-0 { min-height: 0 !important; }
          .overflow-hidden, .overflow-auto, .overflow-y-auto, .overflow-x-auto,
          .overflow-x-hidden, .overflow-y-hidden, .custom-scrollbar {
            overflow: visible !important;
            max-height: none !important;
          }
          .flex-1 { flex: none !important; overflow: visible !important; }
          .card, .rounded-xl, .rounded-2xl, .shadow-sm, .shadow-lg {
            box-shadow: none !important;
          }
          table {
            border-collapse: collapse !important;
            width: 100% !important;
          }
          th {
            background-color: #f1f5f9 !important;
            color: black !important;
            border-bottom: 2px solid #e2e8f0 !important;
          }
          thead { display: table-header-group; }
          tr { break-inside: avoid; }
          body {
            background: white !important;
            color: black !important;
          }
        }
      `}</style>
    </>
  );
};

export default HistoriqueAchats;
