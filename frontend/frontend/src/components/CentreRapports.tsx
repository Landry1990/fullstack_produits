import { useEffect, useState } from 'react';
import { m } from 'framer-motion';
import { staggerContainer, fadeInUp } from '../lib/motion';
import { useTranslation } from 'react-i18next';
import { LoadingScreen } from './common/LoadingScreen';
import { ErrorState } from './ui/ErrorState';
import { useCentreRapports } from '../hooks/useCentreRapports';
import { ReportSidebar } from './dashboard/reports/ReportSidebar';
import { ReportFilters } from './dashboard/reports/ReportFilters';
import { ReportResults } from './dashboard/reports/ReportResults';
import { Menu, Printer, Download, LayoutPanelTop, Play } from 'lucide-react';
import { Button } from './shadcn/button';
import type { QueryDefinition } from '../hooks/useCentreRapports';

export default function CentreRapports() {
    const { t } = useTranslation(['reports', 'common']);
    const { state, actions } = useCentreRapports();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const { 
        selectedQuery, 
        params, 
        results, 
        pagination, 
        loading, 
        error,
        clientSearch,
        filteredClients,
        showClientDropdown,
        selectedClientName,
        supplierSearch,
        filteredSuppliers,
        showSupplierDropdown,
        selectedSupplierName,
        userSearch,
        filteredUsers,
        showUserDropdown,
        selectedUserName,
        familleSearch,
        filteredFamilles,
        showFamilleDropdown,
        selectedFamilleName,
        presets
    } = state;

    const handleSelectQuery = (query: QueryDefinition) => {
        actions.handleSelectQuery(query);
        setMobileMenuOpen(false);
    };

    // Si on repasse en desktop, on ferme le menu (évite un état "coincé")
    useEffect(() => {
        const onResize = () => {
            if (window.matchMedia('(min-width: 768px)').matches) {
                setMobileMenuOpen(false);
            }
        };
        onResize();
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    return (
        <m.div variants={staggerContainer} initial="hidden" animate="show" className="h-full min-h-0 flex bg-slate-100 overflow-hidden">
            
            {/* Mobile drawer backdrop */}
            {mobileMenuOpen && (
                <button
                    type="button"
                    className="md:hidden fixed inset-0 z-40 bg-black/40"
                    aria-label={t('reports:close_menu')}
                    onClick={() => setMobileMenuOpen(false)}
                />
            )}

            {/* Sidebar - desktop: visible; mobile: drawer */}
            <m.div
                variants={fadeInUp}
                className={[
                    'print:hidden',
                    'md:block',
                    mobileMenuOpen ? 'fixed inset-y-0 left-0 z-50 translate-x-0' : 'hidden',
                ].join(' ')}
            >
                <ReportSidebar
                    selectedQuery={selectedQuery}
                    onSelect={handleSelectQuery}
                    onClose={() => setMobileMenuOpen(false)}
                />
            </m.div>
            
            {/* Main Content */}
            <m.div variants={fadeInUp} className="flex-1 flex flex-col min-w-0 overflow-hidden">
                {/* Mobile top bar (menu) */}
                <div className="md:hidden border-b border-slate-200 bg-white/90 backdrop-blur-sm px-3 py-2 flex items-center justify-between print:hidden z-10">
                    <div className="min-w-0">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            {t('title')}
                        </div>
                        <div className="text-xs font-semibold text-slate-600 truncate">
                            {selectedQuery
                                ? t(`queries.${selectedQuery.id}.name`, { defaultValue: selectedQuery.name })
                                : t('select_query_prompt', { defaultValue: 'Sélectionnez un rapport' })
                            }
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen(v => !v)}
                        className="size-8 rounded-full flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-colors"
                        aria-label={t('reports:open_menu')}
                    >
                        <Menu className="size-5" />
                    </button>
                </div>

                {/* Dashboard Area */}
                <div className="flex-1 overflow-y-auto p-3 md:p-4 custom-scrollbar bg-slate-100">
                    <div className="max-w-[1600px] mx-auto space-y-3">
                        
                        {selectedQuery ? (
                            <>
                                {/* Unified Header & Filters Card */}
                                <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col animate-in slide-in-from-top-4 duration-500">
                                    <div className="px-5 py-4 border-b border-slate-100 flex flex-col gap-3 md:flex-row md:justify-between md:items-center">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="size-10 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 border border-emerald-100 shrink-0">
                                                <LayoutPanelTop className="size-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <h1 className="text-lg font-semibold text-slate-800 truncate">
                                                    {t(`queries.${selectedQuery.id}.name`, { defaultValue: selectedQuery.name })}
                                                </h1>
                                                <p className="hidden xl:block text-xs text-slate-500 truncate mt-0.5">
                                                    {t(`queries.${selectedQuery.id}.description`, { defaultValue: selectedQuery.description || '' })}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0 print:hidden">
                                            {/* Toggle vue par produit — uniquement pour detail_marges_lots */}
                                            {selectedQuery.id === 'detail_marges_lots' && (
                                                <div className="flex bg-slate-100 p-1 rounded-lg w-full sm:w-auto">
                                                    <button
                                                        onClick={() => actions.setParams({ ...params, grouper_par: '' })}
                                                        className={`h-8 px-3 rounded-md flex-1 font-semibold text-xs transition-all cursor-pointer ${
                                                          !params.grouper_par ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                                                        }`}
                                                    >
                                                        {t('group_by_lot')}
                                                    </button>
                                                    <button
                                                        onClick={() => actions.setParams({ ...params, grouper_par: 'produit' })}
                                                        className={`h-8 px-3 rounded-md flex-1 font-semibold text-xs transition-all cursor-pointer ${
                                                          params.grouper_par === 'produit' ? 'bg-white text-red-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                                                        }`}
                                                    >
                                                        {t('group_by_product')}
                                                    </button>
                                                </div>
                                            )}
                                            <Button
                                                onClick={() => actions.executeQuery()}
                                                disabled={loading}
                                                className="w-full sm:w-auto"
                                            >
                                                {loading ? (
                                                    <span className="size-4 border-2 border-emerald-200 border-t-white rounded-full animate-spin"></span>
                                                ) : (
                                                    <Play className="size-4 fill-current" />
                                                )}
                                                {t('execute', 'Générer')}
                                            </Button>

                                            <div className="flex gap-2 w-full sm:w-auto">
                                                <Button
                                                    variant="outline"
                                                    size="icon"
                                                    className="flex-1 sm:flex-none"
                                                    onClick={() => window.print()}
                                                    title={t('common:print')}
                                                >
                                                    <Printer className="size-4" />
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="icon"
                                                    className="flex-1 sm:flex-none"
                                                    onClick={actions.downloadExcel}
                                                    disabled={!results}
                                                    title={t('export_excel')}
                                                >
                                                    <Download className="size-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Filters Section (integrated in card) */}
                                    <div className="p-4 md:p-5">
                                        <ReportFilters 
                                            selectedQuery={selectedQuery}
                                            params={params}
                                            onParamsChange={actions.setParams}
                                            safeDate={actions.safeDate}
                                            clientSearch={{
                                                query: clientSearch,
                                                filtered: filteredClients,
                                                showDropdown: showClientDropdown,
                                                selectedName: selectedClientName
                                            }}
                                            clientActions={actions.clientActions}
                                            supplierSearch={{
                                                query: supplierSearch,
                                                filtered: filteredSuppliers,
                                                showDropdown: showSupplierDropdown,
                                                selectedName: selectedSupplierName
                                            }}
                                            supplierActions={actions.supplierActions}
                                            userSearch={{
                                                query: userSearch,
                                                filtered: filteredUsers,
                                                showDropdown: showUserDropdown,
                                                selectedName: selectedUserName
                                            }}
                                            userActions={actions.userActions}
                                            familleSearch={{
                                                query: familleSearch,
                                                filtered: filteredFamilles,
                                                showDropdown: showFamilleDropdown,
                                                selectedName: selectedFamilleName
                                            }}
                                            familleActions={actions.familleActions}
                                            presets={actions.presets}
                                            presetList={presets}
                                        />
                                    </div>
                                </div>

                                {/* Error Alert */}
                                <ErrorState error={error} onRetry={() => actions.executeQuery()} />

                                {/* Results Section */}
                                <div className="flex-1 min-h-0 flex flex-col">
                                    {loading && !results ? (
                                        <LoadingScreen message={t('results.loading')} size="md" overlay={false} className="min-h-[400px]" />
                                    ) : (
                                        <ReportResults 
                                            selectedQuery={selectedQuery}
                                            results={results}
                                            pagination={pagination}
                                            loading={loading}
                                            onPageChange={actions.handlePageChange}
                                            currentParams={params}
                                            onFilterChange={(key, value) => {
                                                const extra: Record<string, unknown> = { [key]: value || undefined, page: undefined };
                                                actions.setParams({ ...params, ...extra });
                                                actions.executeQuery(undefined, extra);
                                            }}
                                        />
                                    )}
                                </div>
                            </>
                        ) : (
                            <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-slate-400 animate-in fade-in duration-1000">
                                <div className="size-20 rounded-2xl bg-white flex items-center justify-center mb-5 border border-slate-200 shadow-sm">
                                    <LayoutPanelTop className="size-10 text-slate-300" />
                                </div>
                                <h2 className="text-lg font-semibold text-slate-600">
                                    {t('title')}
                                </h2>
                                <p className="text-sm text-slate-400 mt-1 max-w-sm text-center">
                                    {t('select_query_prompt', 'Sélectionnez un rapport pour commencer')}
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </m.div>

            {/* Print Styles */}
            <style>{`
                @media print {
                    /* Conserver les couleurs et fonds à l'impression */
                    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }

                    /* Dérouler le contenu scrollable */
                    .h-full { height: auto !important; overflow: visible !important; }
                    .flex-1 { overflow: visible !important; }
                    .overflow-y-auto, .overflow-x-auto, .custom-scrollbar { overflow: visible !important; max-height: none !important; }
                    .p-8 { padding: 0 !important; }
                    .p-4, .p-6 { padding: 0.5rem !important; }

                    /* Fond de page blanc (le fond slate-100 n'apporte rien au document) */
                    .bg-slate-100 { background: white !important; }

                    /* Ombres supprimées, bordures et arrondis conservés */
                    .shadow-sm, .shadow-lg, .shadow-xl, .shadow-md { box-shadow: none !important; }

                    /* Pas d'animations à l'impression */
                    .animate-in, .animate-fade-in { animation: none !important; opacity: 1 !important; transform: none !important; }

                    /* Sauts de page propres : pas de coupure dans une carte ou une ligne */
                    .card, [class*="rounded-xl"], tr { break-inside: avoid; }
                    thead { display: table-header-group; }
                }
            `}</style>
        </m.div>
    );
}

