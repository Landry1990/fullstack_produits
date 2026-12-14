
import React from 'react';
import { useTranslation } from 'react-i18next';
import { type PharmacySettings } from './InvoiceTemplate';
import { formatCurrency, formatNumber } from '../../utils/formatters';
import { useDocumentLocale } from '../../context/PharmacySettingsContext';

export interface StockValuationData {
    is_pmp: boolean;
    type_valorisation: string;
    total_ht: number;
    total_tva: number;
    total_ttc: number;
    tva_breakdown: {
        rate: number;
        ht: number;
        tva: number;
        ttc: number;
    }[];
    group_by?: 'rayon' | 'forme' | 'groupe' | string;
    group_breakdown?: {
        name: string;
        ht: number;
        tva: number;
        ttc: number;
    }[];
    date: string;
}

interface StockValuationTemplateProps {
    settings: PharmacySettings;
    data: StockValuationData;
}

const formatDate = (dateStr: string, locale: string) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString(locale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

const StockValuationTemplate: React.FC<StockValuationTemplateProps> = ({ settings, data }) => {
    const { lang: docLang, locale: docLocale } = useDocumentLocale();
    const { t } = useTranslation(['reports', 'common', 'printing'], { lng: docLang });

    const docTitle = data.is_pmp ? t('stock_valuation.doc_title_pmp') : t('stock_valuation.doc_title_vente');
    const typeLabel = data.is_pmp ? t('stock_valuation.valuation_pmp') : t('stock_valuation.valuation_vente');

    // Get the localized label for the grouping category
    const getGroupLabel = () => {
        if (!data.group_by) return '';
        return t(`stock_valuation.group_by_${data.group_by}`);
    };

    return (
        <div data-theme="light" className="bg-base-100 p-8 max-w-[210mm] mx-auto text-base-content font-sans text-label leading-tight shadow-none print:shadow-none print:max-w-none print:w-full relative">
            
            {/* Header Section */}
            <div className="flex justify-between items-start mb-10 border-b-2 border-slate-900 pb-6">
                <div className="flex-1">
                    <h1 className="text-3xl font-normal uppercase tracking-tight text-base-content mb-2 leading-none">
                        {settings.pharmacy_name}
                    </h1>
                    <div className="space-y-1 text-base-content/60 max-w-sm text-[12px]">
                        <div className="whitespace-pre-line leading-tight italic">{settings.address}</div>
                        <div className="flex flex-col gap-1 mt-3 font-normal text-base-content/90">
                            {settings.phone && <div className="flex items-center gap-2"><span>{t('printing:invoice.tel')} : {settings.phone}</span></div>}
                            <div className="flex items-center gap-2 uppercase text-caption">
                                {settings.niu && <span>{t('printing:invoice.niu')} : {settings.niu}</span>}
                                {settings.registre_commerce && <span>| {t('printing:invoice.rc')} : {settings.registre_commerce}</span>}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="text-right">
                    <div className="border-4 border-slate-900 text-base-content px-8 py-3 rounded-sm text-2xl font-normal mb-3 inline-block uppercase tracking-widest">
                        {t('stock_valuation.recap_title')}
                    </div>
                    <div className="text-base-content/40 font-normal text-label uppercase tracking-widest">
                        {docTitle}
                    </div>
                    <div className="text-base-content/60 font-normal text-caption mt-2 uppercase">
                         {formatDate(data.date, docLocale)}
                    </div>
                </div>
            </div>

            {/* Main Stats Banner */}
            <div className="grid grid-cols-1 gap-8 mb-12">
                <div className="bg-base-200 border-2 border-slate-100 rounded-3xl p-8 flex justify-between items-center relative overflow-hidden">
                    <div className="absolute top-0 right-0 size-32 bg-primary/5 rounded-full -mr-16 -mt-16"></div>
                    <div className="absolute bottom-0 left-0 size-24 bg-primary/5 rounded-full -ml-12 -mb-12"></div>
                    
                    <div className="relative z-10">
                        <div className="text-caption uppercase font-normal text-base-content/50 tracking-[0.3em] mb-4">{t('stock_valuation.valuation_method')}</div>
                        <div className="flex items-center gap-4">
                            <div className="size-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                                <svg xmlns="http://www.w3.org/2000/svg" className="size-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                </svg>
                            </div>
                            <div>
                                <div className="text-2xl font-normal text-base-content uppercase tracking-tight">{typeLabel}</div>
                            </div>
                        </div>
                    </div>

                    <div className="text-right relative z-10">
                        <div className="text-caption uppercase font-normal text-primary tracking-[0.3em] mb-2">{t('stock_valuation.total_general')}</div>
                        <div className="text-5xl font-semibold text-base-content tracking-tighter tabular-nums leading-none">
                            {formatCurrency(data.total_ttc, docLocale)}
                        </div>
                    </div>
                </div>
            </div>

            {/* Detailed Totals Section */}
            <div className="grid grid-cols-2 gap-10 mb-8">
                <div className="space-y-6">
                    <h2 className="text-sm font-normal text-base-content uppercase tracking-widest border-b-2 border-slate-900 pb-2 flex justify-between items-center">
                        <span>{t('monthly_report.total_ca')}</span>
                        <span className="text-caption text-slate-300 font-normal">{t('total_general')}</span>
                    </h2>
                    
                    <div className="space-y-3">
                        <div className="flex justify-between items-center px-4 py-4 bg-base-100 border border-slate-100 rounded-2xl shadow-sm">
                            <span className="text-label font-normal uppercase text-base-content/50 tracking-widest">{t('stock_valuation.ht_total')}</span>
                            <span className="text-lg font-semibold text-base-content">{formatCurrency(data.total_ht, docLocale)}</span>
                        </div>
                        <div className="flex justify-between items-center px-4 py-4 bg-base-100 border border-slate-100 rounded-2xl shadow-sm">
                            <span className="text-label font-normal uppercase text-base-content/50 tracking-widest">{t('stock_valuation.tva_total')}</span>
                            <span className="text-lg font-semibold text-base-content">{formatCurrency(data.total_tva, docLocale)}</span>
                        </div>
                        <div className="flex justify-between items-center px-4 py-5 bg-primary text-white rounded-2xl shadow-md ring-4 ring-primary/10">
                            <span className="text-label font-normal uppercase tracking-widest">{t('stock_valuation.recap_title')} {data.is_pmp ? 'PMP' : 'TTC'}</span>
                            <span className="text-xl font-semibold tabular-nums">{formatCurrency(data.total_ttc, docLocale)}</span>
                        </div>
                    </div>
                </div>

                <div className="space-y-6">
                    <h2 className="text-sm font-normal text-base-content uppercase tracking-widest border-b-2 border-slate-900 pb-2 flex justify-between items-center">
                        <span>{t('stock_valuation.tva_breakdown_title')}</span>
                    </h2>
                    
                    <div className="bg-base-100 border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
                        <table className="w-full text-center border-collapse">
                            <thead>
                                <tr className="bg-base-200 text-micro uppercase font-normal text-base-content/50 border-b border-slate-100">
                                    <th className="py-4 px-2">{t('stock_valuation.tva_table_rate')}</th>
                                    <th className="py-4 px-2">{t('stock_valuation.tva_table_base')}</th>
                                    <th className="py-4 px-2">{t('stock_valuation.tva_table_tva')}</th>
                                    <th className="py-4 px-2">{t('stock_valuation.tva_table_total')}</th>
                                </tr>
                            </thead>
                            <tbody className="text-label">
                                {data.tva_breakdown.map((item) => (
                                    <tr key={`tva-${item.rate}`} className="border-b border-slate-50 last:border-0">
                                        <td className="py-4 px-2 font-normal text-primary bg-primary/5">{item.rate}%</td>
                                        <td className="py-4 px-2 font-medium text-base-content/70">{formatNumber(item.ht, 0, docLocale)}</td>
                                        <td className="py-4 px-2 font-medium text-base-content/70">{formatNumber(item.tva, 0, docLocale)}</td>
                                        <td className="py-4 px-2 font-semibold text-base-content">{formatNumber(item.ttc, 0, docLocale)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Optional Group Breakdown Section */}
            {data.group_breakdown && data.group_breakdown.length > 0 && (
                <div className="mt-4 mb-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
                    <h2 className="text-sm font-normal text-base-content uppercase tracking-widest border-b-2 border-slate-900 pb-2 mb-6 flex justify-between items-center">
                        <span>{t('stock_valuation.tva_breakdown_title')} – {getGroupLabel()}</span>
                        <span className="text-caption text-slate-300 font-normal">{data.group_breakdown.length} {t('stock_valuation.categories')}</span>
                    </h2>
                    
                    <div className="bg-base-100 border-2 border-slate-100 rounded-3xl overflow-hidden shadow-sm">
                        <table className="w-full border-collapse">
                            <thead>
                                <tr className="bg-slate-900 text-white text-micro uppercase font-normal tracking-widest">
                                    <th className="py-4 px-6 text-left">{t('stock_valuation.category_header')} ({getGroupLabel()})</th>
                                    <th className="py-4 px-4 text-right">{t('stock_valuation.tva_table_base')}</th>
                                    <th className="py-4 px-4 text-right">{t('stock_valuation.tva_table_tva')}</th>
                                    <th className="py-4 px-6 text-right">{t('stock_valuation.tva_table_total')}</th>
                                </tr>
                            </thead>
                            <tbody className="text-label">
                                {data.group_breakdown.map((item, idx) => (
                                    <tr key={item.name} className={`border-b border-slate-50 last:border-0 hover:bg-base-200/50 transition-colors ${idx % 2 === 1 ? 'bg-base-200/20' : ''}`}>
                                        <td className="py-4 px-6 text-left font-normal text-base-content">
                                            {item.name}
                                        </td>
                                        <td className="py-4 px-4 text-right font-medium text-base-content/60 tabular-nums">{formatNumber(item.ht, 0, docLocale)}</td>
                                        <td className="py-4 px-4 text-right font-medium text-base-content/60 tabular-nums">{formatNumber(item.tva, 0, docLocale)}</td>
                                        <td className="py-4 px-6 text-right font-semibold text-base-content tabular-nums bg-primary/5 group-hover:bg-primary/10">
                                            {formatNumber(item.ttc, 0, docLocale)}
                                        </td>
                                    </tr>
                                ))}
                                <tr className="bg-base-200/50 font-normal">
                                    <td className="py-4 px-6 text-left uppercase text-micro tracking-widest text-base-content/50">{t('stock_valuation.total_reconstitue')}</td>
                                    <td className="py-4 px-4 text-right tabular-nums">{formatNumber(data.total_ht, 0, docLocale)}</td>
                                    <td className="py-4 px-4 text-right tabular-nums">{formatNumber(data.total_tva, 0, docLocale)}</td>
                                    <td className="py-4 px-6 text-right tabular-nums text-lg text-primary">{formatNumber(data.total_ttc, 0, docLocale)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Note and Certification */}
            <div className="mt-8 border-t-2 border-slate-100 pt-8">
                <div className="flex gap-12 items-start text-base-content/50">
                    <div className="flex-1 space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="size-1.5 rounded-full bg-primary"></div>
                            <span className="text-caption font-normal uppercase tracking-widest text-base-content">{t('stock_valuation.note_title')}</span>
                        </div>
                        <p className="text-label leading-relaxed italic pr-12">
                            {data.is_pmp
                                ? t('stock_valuation.note_body_pmp', { date: formatDate(data.date, docLocale) })
                                : t('stock_valuation.note_body_vente', { date: formatDate(data.date, docLocale) })
                            }
                            <br />
                            {t('stock_valuation.certification')}
                        </p>
                    </div>
                    
                    <div className="w-64 text-center">
                        <div className="text-micro uppercase font-normal tracking-[0.2em] mb-4">{t('stock_valuation.stamp_placeholder')}</div>
                        <div className="h-28 border-2 border-dashed border-base-300 rounded-3xl flex items-center justify-center italic text-micro text-slate-300">
                            ---
                        </div>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className="mt-10 pt-4 border-t border-slate-50 text-center text-micro text-slate-300 uppercase font-normal tracking-[0.3em]">
                {settings.pharmacy_name} · {t('stock_valuation.footer_label')} · ZENITH
            </div>
        </div>
    );
};

export default StockValuationTemplate;
