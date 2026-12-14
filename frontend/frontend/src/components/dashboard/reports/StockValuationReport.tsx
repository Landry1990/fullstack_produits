import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '../../../utils/formatters';
import { FileDown, Printer } from 'lucide-react';
import { Button } from '../../shadcn/button';
import { usePharmacySettings } from '../../../context/PharmacySettingsContext';

interface StockValuationData {
    is_pmp: boolean;
    type_valorisation: string;
    total_ht: number | string;
    total_tva: number | string;
    total_ttc: number | string;
    tva_breakdown: {
        rate: number;
        ht: number | string;
        tva: number | string;
        ttc: number | string;
    }[];
    group_by?: string;
    group_breakdown?: {
        name: string;
        ht: number | string;
        tva: number | string;
        ttc: number | string;
    }[];
    date: string;
}

interface Props {
    data: unknown;
}

const fmt = (v: number | string | undefined | null) => {
    if (v === null || v === undefined) return '0';
    return formatCurrency(Number(v), 'fr-FR', 'F');
};

const StockValuationReport: React.FC<Props> = ({ data }) => {
    const { t } = useTranslation(['reports', 'common']);
    const d = data as StockValuationData;
    const [downloading, setDownloading] = useState(false);
    const { settings } = usePharmacySettings();

    if (!d || !d.tva_breakdown) {
        return <div className="p-8 text-center text-slate-400">{t('stock_valuation.unavailable_data')}</div>;
    }

    const typeLabel = d.is_pmp ? t('stock_valuation.valuation_pmp') : t('stock_valuation.valuation_vente');

    const handleDownloadPDF = async () => {
        setDownloading(true);
        try {
            const { generateStockValuationPdf } = await import('../../../utils/print/stockValuationPdf');
            generateStockValuationPdf(d, settings);
        } finally {
            setDownloading(false);
        }
    };

    return (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-8 animate-in fade-in duration-500 print-valuation">
            {/* Header */}
            <div className="border-b border-slate-200 pb-4 flex items-start justify-between gap-4">
                <div>
                    <h2 className="text-xl font-normal text-slate-800">
                        {t('queries.recap_valeur_stock.name')}
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                        {t('stock_valuation.method_label')} : {typeLabel}
                    </p>
                </div>
                <div className="flex items-center gap-2 print:hidden">
                    <Button variant="outline" size="sm" onClick={() => window.print()}>
                        <Printer className="size-4" />
                        {t('common:print')}
                    </Button>
                    <Button size="sm" onClick={handleDownloadPDF} disabled={downloading}>
                        <FileDown className="size-4" />
                        {downloading ? t('stock_valuation.generating') : t('stock_valuation.download_pdf')}
                    </Button>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500 mb-1">{t('stock_valuation.pdf_total_ht')}</p>
                    <p className="text-xl font-normal text-slate-800">{fmt(d.total_ht)}</p>
                </div>
                <div className="border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500 mb-1">{t('stock_valuation.tva_total')}</p>
                    <p className="text-xl font-normal text-slate-800">{fmt(d.total_tva)}</p>
                </div>
                <div className="border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500 mb-1">
                        {t('stock_valuation.pdf_total_value', { type: d.is_pmp ? 'PMP' : 'TTC' })}
                    </p>
                    <p className="text-xl font-normal text-slate-800">{fmt(d.total_ttc)}</p>
                </div>
            </div>

            {/* TVA Breakdown Table */}
            <div>
                <h3 className="text-sm font-normal text-slate-700 mb-3">
                    {t('stock_valuation.tva_section_title')}
                </h3>
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                        <thead>
                            <tr className="border-b border-slate-200">
                                <th className="text-left py-2 px-3 text-xs text-slate-500">{t('stock_valuation.pdf_tva_rate')}</th>
                                <th className="text-right py-2 px-3 text-xs text-slate-500">{t('stock_valuation.tva_table_base')}</th>
                                <th className="text-right py-2 px-3 text-xs text-slate-500">{t('stock_valuation.tva_table_amount')}</th>
                                <th className="text-right py-2 px-3 text-xs text-slate-500">{t('stock_valuation.total_reconstitue')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {d.tva_breakdown.map((item) => (
                                <tr key={item.rate} className="border-b border-slate-100">
                                    <td className="py-2 px-3 text-slate-700">{item.rate}%</td>
                                    <td className="py-2 px-3 text-right text-slate-700">{fmt(item.ht)}</td>
                                    <td className="py-2 px-3 text-right text-slate-700">{fmt(item.tva)}</td>
                                    <td className="py-2 px-3 text-right font-normal text-slate-800">{fmt(item.ttc)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Group Breakdown Table (if present) */}
            {d.group_breakdown && d.group_breakdown.length > 0 && (
                <div>
                    <h3 className="text-sm font-normal text-slate-700 mb-3">
                        {t('stock_valuation.group_section_title', { group: d.group_by })}
                    </h3>
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-sm">
                            <thead>
                                <tr className="border-b border-slate-200">
                                    <th className="text-left py-2 px-3 text-xs text-slate-500">{t('stock_valuation.category_header')}</th>
                                    <th className="text-right py-2 px-3 text-xs text-slate-500">{t('stock_valuation.tva_table_base')}</th>
                                    <th className="text-right py-2 px-3 text-xs text-slate-500">{t('stock_valuation.tva_table_amount')}</th>
                                    <th className="text-right py-2 px-3 text-xs text-slate-500">{t('stock_valuation.pdf_total_ttc')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {d.group_breakdown.map((item) => (
                                    <tr key={item.name} className="border-b border-slate-100">
                                        <td className="py-2 px-3 text-slate-700">{item.name}</td>
                                        <td className="py-2 px-3 text-right text-slate-700">{fmt(item.ht)}</td>
                                        <td className="py-2 px-3 text-right text-slate-700">{fmt(item.tva)}</td>
                                        <td className="py-2 px-3 text-right font-normal text-slate-800">{fmt(item.ttc)}</td>
                                    </tr>
                                ))}
                                <tr className="border-t-2 border-slate-200">
                                    <td className="py-2 px-3 font-normal text-slate-800">{t('common:total')}</td>
                                    <td className="py-2 px-3 text-right font-normal text-slate-800">{fmt(d.total_ht)}</td>
                                    <td className="py-2 px-3 text-right font-normal text-slate-800">{fmt(d.total_tva)}</td>
                                    <td className="py-2 px-3 text-right font-normal text-slate-800">{fmt(d.total_ttc)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Note */}
            <div className="text-xs text-slate-400 italic pt-4 border-t border-slate-100">
                {t(d.is_pmp ? 'stock_valuation.note_screen_pmp' : 'stock_valuation.note_screen_vente')}
            </div>
        </div>
    );
};

export { StockValuationReport };
