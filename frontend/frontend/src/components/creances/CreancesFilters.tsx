import React from 'react';
import { useTranslation } from 'react-i18next';
import { Search, RotateCcw, Printer, Users, Calendar, FileSpreadsheet, AlarmClock, ClipboardCheck } from 'lucide-react';
import type { Client } from '../../types';
import { LocalizedDateInput } from '../LocalizedDateInput';

interface CreancesFiltersProps {
    clients: Client[];
    selectedClient: string;
    onClientChange: (id: string) => void;
    debtorSearch: string;
    onDebtorSearchChange: (search: string) => void;
    showOverdueOnly: boolean;
    onOverdueToggle: (show: boolean) => void;
    dateDebut: string;
    onDateDebutChange: (date: string) => void;
    dateFin: string;
    onDateFinChange: (date: string) => void;
    onRefresh: () => void;
    onPrintStatement: () => void;
    onControle: () => void;
    onExportExcel: () => void;
    onRelevesExcel: () => void;
    loading: boolean;
}

export const CreancesFilters: React.FC<CreancesFiltersProps> = ({
    clients,
    selectedClient,
    onClientChange,
    debtorSearch,
    onDebtorSearchChange,
    showOverdueOnly,
    onOverdueToggle,
    dateDebut,
    onDateDebutChange,
    dateFin,
    onDateFinChange,
    onRefresh,
    onPrintStatement,
    onControle,
    onExportExcel,
    onRelevesExcel,
    loading
}) => {
    const { t } = useTranslation(['creances', 'common']);

    return (
        <div className="p-3 bg-white">
            <div className="flex flex-col xl:flex-row gap-3">
                {/* Main Filters Section */}
                <div className="flex-1 grid grid-cols-2 lg:grid-cols-6 gap-2">
                    {/* Client Selector */}
                    <div className="space-y-2">
                        <label htmlFor="creances-client-filter" className="text-caption font-normal uppercase tracking-widest text-slate-400 flex items-center gap-2 ml-1">
                            <Users className="size-3.5" /> {t('creances:filters.client_label')}
                        </label>
                        {selectedClient ? (
                            <button
                                onClick={() => onClientChange('')}
                                className="inline-flex items-center justify-center h-8 px-3 w-full border border-slate-200 hover:bg-slate-50 text-slate-700 gap-2 rounded-xl transition-all font-normal text-xs"
                            >
                                <RotateCcw className="size-3.5" />
                                {t('creances:filters.back_to_list')}
                            </button>
                        ) : (
                            <div className="relative group">
                                <select
                                    id="creances-client-filter"
                                    value={selectedClient}
                                    onChange={(e) => onClientChange(e.target.value)}
                                    className="w-full pl-10 h-10 rounded-xl border border-slate-200 bg-white text-xs font-normal text-slate-700 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                                >
                                    <option value="">{t('creances:filters.client_placeholder')}</option>
                                    {clients.map((client) => (
                                        <option key={client.id} value={client.id}>
                                            {client.name}
                                        </option>
                                    ))}
                                </select>
                                <Search className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
                            </div>
                        )}
                    </div>

                    {/* Date Ranges */}
                    <div className="space-y-2">
                        <label htmlFor="creances-date-debut" className="text-caption font-normal uppercase tracking-widest text-slate-400 flex items-center gap-2 ml-1">
                            <Calendar className="size-3.5" /> {t('creances:filters.start_date')}
                        </label>
                        <LocalizedDateInput
                            id="creances-date-debut"
                            value={dateDebut}
                            onChange={(e) => onDateDebutChange(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all font-mono text-xs font-normal text-slate-700"
                        />
                    </div>

                    <div className="space-y-2">
                        <label htmlFor="creances-date-fin" className="text-caption font-normal uppercase tracking-widest text-slate-400 flex items-center gap-2 ml-1">
                            <Calendar className="size-3.5" /> {t('creances:filters.end_date')}
                        </label>
                        <LocalizedDateInput
                            id="creances-date-fin"
                            value={dateFin}
                            onChange={(e) => onDateFinChange(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all font-mono text-xs font-normal text-slate-700"
                        />
                    </div>

                    {/* Debtor Search — filtre instantané de la liste */}
                    {!selectedClient && (
                        <div className="space-y-2">
                            <label htmlFor="creances-debtor-search" className="text-caption font-normal uppercase tracking-widest text-slate-400 flex items-center gap-2 ml-1">
                                <Search className="size-3.5" /> {t('creances:filters.search_label')}
                            </label>
                            <div className="relative group">
                                <input
                                    id="creances-debtor-search"
                                    type="text"
                                    value={debtorSearch}
                                    onChange={(e) => onDebtorSearchChange(e.target.value)}
                                    placeholder={t('creances:filters.search_placeholder')}
                                    className="w-full pl-10 h-10 rounded-xl border border-slate-200 bg-white text-xs font-normal text-slate-700 placeholder:font-normal focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                                />
                                <Search className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
                            </div>
                        </div>
                    )}

                    {/* Overdue Toggle — débiteurs dont la dette la + ancienne dépasse l'échéance */}
                    {!selectedClient && (
                        <div className="space-y-2">
                            <label className="text-caption font-normal uppercase tracking-widest text-slate-400 flex items-center gap-2 ml-1">
                                <AlarmClock className="size-3.5" /> {t('creances:filters.overdue_label')}
                            </label>
                            <button
                                onClick={() => onOverdueToggle(!showOverdueOnly)}
                                aria-pressed={showOverdueOnly}
                                className={`w-full h-10 rounded-xl border text-caption font-normal uppercase tracking-widest transition-all ${
                                    showOverdueOnly
                                        ? 'bg-red-50 border-red-300 text-red-600 shadow-sm'
                                        : 'bg-white border-slate-200 text-slate-400 hover:text-slate-500'
                                }`}
                            >
                                {t('creances:filters.overdue_only')}
                            </button>
                        </div>
                    )}

                </div>

                {/* Actions Section */}
                <div className="flex flex-row xl:flex-col justify-end gap-3 shrink-0 pt-4 xl:pt-0 xl:pl-6 xl:border-l border-slate-200">
                    <button
                        onClick={onRefresh}
                        className={`inline-flex items-center justify-center h-10 px-6 rounded-xl gap-2 shadow-md transition-all hover:scale-105 active:scale-95 font-normal uppercase tracking-widest text-caption ${loading ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-emerald-600 text-white shadow-emerald-200 hover:bg-emerald-700'}`}
                    >
                        {loading ? <div className="animate-spin rounded-full size-4 border-b-2 border-slate-400"></div> : <Search className="size-4" />}
                        {t('creances:filters.search')}
                    </button>
                    <button
                        onClick={onExportExcel}
                        className="inline-flex items-center justify-center h-10 px-6 rounded-xl bg-emerald-100 text-emerald-700 gap-2 shadow-sm transition-all hover:scale-105 active:scale-95 font-normal uppercase tracking-widest text-caption hover:bg-emerald-200"
                    >
                        <FileSpreadsheet className="size-4" />
                        Export Excel
                    </button>
                    <button
                        onClick={onRelevesExcel}
                        className="inline-flex items-center justify-center h-10 px-6 rounded-xl bg-indigo-100 text-indigo-700 gap-2 shadow-sm transition-all hover:scale-105 active:scale-95 font-normal uppercase tracking-widest text-caption hover:bg-indigo-200"
                    >
                        <FileSpreadsheet className="size-4" />
                        {t('creances:releves_excel.button')}
                    </button>
                    {selectedClient && (
                        <button
                            onClick={onControle}
                            className="inline-flex items-center justify-center h-10 px-6 rounded-xl bg-amber-100 text-amber-700 gap-2 shadow-sm transition-all hover:scale-105 active:scale-95 font-normal uppercase tracking-widest text-caption hover:bg-amber-200"
                            title={t('creances:controle.button_hint')}
                        >
                            <ClipboardCheck className="size-4" />
                            {t('creances:controle.button')}
                        </button>
                    )}
                    {selectedClient && (
                        <button
                            onClick={onPrintStatement}
                            className="inline-flex items-center justify-center h-10 px-6 rounded-xl bg-slate-700 text-white gap-2 shadow-md shadow-slate-200 transition-all hover:scale-105 active:scale-95 font-normal uppercase tracking-widest text-caption hover:bg-slate-800"
                        >
                            <Printer className="size-4" />
                            {t('creances:print_statement')}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
