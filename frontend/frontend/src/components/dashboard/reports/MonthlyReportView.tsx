import React from 'react';
import { useTranslation } from 'react-i18next';
import { 
    TrendingUp, 
    ArrowUpRight, 
    ArrowDownRight, 
    Users, 
    Package, 
    Gift, 
    CreditCard, 
    BarChart3,
    DollarSign,
    Calculator
} from 'lucide-react';
import { formatCurrency } from '../../../utils/formatters';
import { Badge } from '../../shadcn/badge';
import { EmptyState } from '../../ui/EmptyState';

interface CAData {
    ca_ttc?: number;
    ca_ht?: number;
    nb_ventes?: number;
}

interface MargeData {
    marge_pct?: number;
    marge_brute?: number;
}

interface CreancesData {
    total?: number;
    nb_factures?: number;
}

interface Encaissement {
    id?: number;
    mode_label?: string;
    mode?: string;
    montant?: number;
}

interface TvaEntry {
    taux?: number;
    montant_tva?: number;
}

interface MouvementsCaisse {
    total_entrees?: number;
    total_sorties?: number;
    solde?: number;
}

interface AchatsFournisseur {
    fournisseur_id?: number;
    fournisseur_nom?: string;
    montant_total?: number;
}

interface ClientsProfessionnels {
    ca_total?: number;
    montant_paye?: number;
    reste_a_payer?: number;
    taux_recouvrement_pct?: number;
}

interface UnitesGratuites {
    valeur_totale?: number;
    quantite_totale?: number;
    pct_du_ca?: number;
}

interface MonthlyReportData {
    ca?: CAData;
    marge?: MargeData;
    creances?: CreancesData;
    encaissements?: Encaissement[];
    ca_par_tva?: TvaEntry[];
    mouvements_caisse?: MouvementsCaisse;
    achats_par_fournisseur?: AchatsFournisseur[];
    clients_professionnels?: ClientsProfessionnels;
    unites_gratuites?: UnitesGratuites;
}

interface MonthlyReportViewProps {
    data: MonthlyReportData;
}

const formatMoney = (v: number | undefined | null) => formatCurrency(Math.round(v || 0));

const KPI_LABEL = 'flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1';
const KPI_VALUE = 'text-xl font-bold text-slate-800';

export const MonthlyReportView: React.FC<MonthlyReportViewProps> = ({ data }) => {
    const { t } = useTranslation(['reports', 'common']);
    
    return (
        <div className="space-y-4 animate-in fade-in duration-500">
            {/* Header KPIs */}
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                    <div className={KPI_LABEL}>
                        <TrendingUp className="size-3.5 text-emerald-600" />
                        <span>{t('monthly_report.ca_ttc')}</span>
                    </div>
                    <div className={KPI_VALUE}>{formatMoney(data.ca?.ca_ttc)}</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                    <div className={KPI_LABEL}>
                        <DollarSign className="size-3.5 text-slate-400" />
                        <span>{t('monthly_report.ca_ht', 'CA HT')}</span>
                    </div>
                    <div className={KPI_VALUE}>{formatMoney(data.ca?.ca_ht)}</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                    <div className={KPI_LABEL}>
                        <Calculator className="size-3.5 text-emerald-600" />
                        <span>{t('monthly_report.margin', 'Marge')} ({data.marge?.marge_pct || 0}%)</span>
                    </div>
                    <div className={KPI_VALUE}>{formatMoney(data.marge?.marge_brute)}</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                    <div className={KPI_LABEL}>
                        <Package className="size-3.5 text-slate-400" />
                        <span>{t('monthly_report.nb_sales', 'Nb Ventes')}</span>
                    </div>
                    <div className={KPI_VALUE}>{data.ca?.nb_ventes || 0}</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                    <div className={KPI_LABEL}>
                        <CreditCard className="size-3.5 text-amber-500" />
                        <span>{t('monthly_report.receivables', 'Créances')}</span>
                    </div>
                    <div className="text-xl font-bold text-amber-600">{formatMoney(data.creances?.total)}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{t('monthly_report.invoices', { count: data.creances?.nb_factures || 0 })}</div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Encaissements */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
                    <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                        <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                            <DollarSign className="size-4 text-slate-400" />
                            {t('monthly_report.payments', 'Encaissements')}
                        </h3>
                    </div>
                    <div className="p-4 space-y-3">
                        {(data.encaissements || []).map((enc: Encaissement, _idx: number) => (
                            <div key={enc.id ?? enc.mode_label ?? enc.mode} className="flex justify-between items-center p-2.5 rounded-lg border border-slate-100">
                                <span className="text-xs font-medium text-slate-500">{enc.mode_label || enc.mode}</span>
                                <span className="text-sm font-semibold text-slate-800">{formatMoney(enc.montant)}</span>
                            </div>
                        ))}
                        {(!data.encaissements || data.encaissements.length === 0) && (
                            <EmptyState
                                compact
                                title={t('monthly_report.no_payments', 'Aucun encaissement')}
                                className="py-4"
                            />
                        )}
                    </div>
                </div>

                {/* TVA */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
                    <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                        <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                            <BarChart3 className="size-4 text-slate-400" />
                            {t('monthly_report.tva_split', 'Répartition TVA')}
                        </h3>
                    </div>
                    <div className="p-4 space-y-3">
                        {(data.ca_par_tva || []).map((tva: TvaEntry, _idx: number) => (
                            <div key={`tva-${tva.taux}`} className="flex justify-between items-center p-2.5 rounded-lg border border-slate-100">
                                <span className="text-xs font-medium text-slate-500">TVA {tva.taux}%</span>
                                <span className="text-sm font-semibold text-slate-800">{formatMoney(tva.montant_tva)}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Mouvements Caisse */}
                {data.mouvements_caisse && (
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
                        <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                <TrendingUp className="size-4 text-slate-400" />
                                {t('monthly_report.cash_movements', 'Mouvements Caisse')}
                            </h3>
                        </div>
                        <div className="p-4 space-y-3">
                            <div className="flex justify-between items-center p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-100">
                                <div className="flex items-center gap-2">
                                    <ArrowUpRight className="size-4 text-emerald-600" />
                                    <span className="text-xs font-medium text-emerald-700">{t('monthly_report.entries', 'Entrées')}</span>
                                </div>
                                <span className="text-sm font-semibold text-emerald-700">{formatMoney(data.mouvements_caisse.total_entrees)}</span>
                            </div>
                            <div className="flex justify-between items-center p-2.5 rounded-lg bg-red-50/60 border border-red-100">
                                <div className="flex items-center gap-2">
                                    <ArrowDownRight className="size-4 text-red-500" />
                                    <span className="text-xs font-medium text-red-600">{t('monthly_report.exits', 'Sorties')}</span>
                                </div>
                                <span className="text-sm font-semibold text-red-600">{formatMoney(data.mouvements_caisse.total_sorties)}</span>
                            </div>
                            <div className="flex justify-between items-center p-2.5 rounded-lg border border-slate-100">
                                <span className="text-xs font-medium text-slate-500">{t('monthly_report.final_balance', 'Solde Final')}</span>
                                <span className="text-sm font-semibold text-slate-800">{formatMoney(data.mouvements_caisse.solde)}</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Top Fournisseurs */}
                {data.achats_par_fournisseur && data.achats_par_fournisseur.length > 0 && (
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
                        <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                <Package className="size-4 text-slate-400" />
                                {t('monthly_report.top_suppliers', 'Top Fournisseurs')}
                            </h3>
                        </div>
                        <div className="p-4 space-y-2">
                            {data.achats_par_fournisseur.slice(0, 5).map((f: AchatsFournisseur, _idx: number) => (
                                <div key={f.fournisseur_id ?? f.fournisseur_nom} className="flex justify-between items-center text-xs">
                                    <span className="font-medium text-slate-500 truncate max-w-[150px]">{f.fournisseur_nom}</span>
                                    <span className="font-semibold text-slate-800">{formatMoney(f.montant_total)}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Clients Pro */}
                {data.clients_professionnels && (data.clients_professionnels.ca_total ?? 0) > 0 && (
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
                        <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                <Users className="size-4 text-slate-400" />
                                {t('monthly_report.pro_clients', 'Clients Professionnels')}
                            </h3>
                        </div>
                        <div className="p-4 space-y-2">
                            <div className="flex justify-between text-xs font-medium">
                                <span className="text-slate-500">{t('monthly_report.total_ca', 'CA Total')}</span>
                                <span className="font-semibold text-slate-800">{formatMoney(data.clients_professionnels.ca_total)}</span>
                            </div>
                            <div className="flex justify-between text-xs font-medium">
                                <span className="text-emerald-600">{t('monthly_report.paid', 'Payé')}</span>
                                <span className="font-semibold text-emerald-600">{formatMoney(data.clients_professionnels.montant_paye)}</span>
                            </div>
                            <div className="flex justify-between text-xs font-medium">
                                <span className="text-amber-600">{t('monthly_report.remains', 'Reste')}</span>
                                <span className="font-semibold text-amber-600">{formatMoney(data.clients_professionnels.reste_a_payer)}</span>
                            </div>
                            <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between items-center">
                                <span className="text-xs text-slate-400">{t('monthly_report.collection', 'Recouvrement')}</span>
                                <Badge variant="secondary">{data.clients_professionnels.taux_recouvrement_pct}%</Badge>
                            </div>
                        </div>
                    </div>
                )}

                {/* Unités Gratuites */}
                {data.unites_gratuites && (data.unites_gratuites.valeur_totale ?? 0) > 0 && (
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
                        <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                <Gift className="size-4 text-slate-400" />
                                {t('monthly_report.free_units', 'Unités Gratuites')}
                            </h3>
                        </div>
                        <div className="p-4 space-y-2">
                            <div className="flex justify-between text-xs font-medium text-slate-500">
                                <span>{t('monthly_report.monetary_value', 'Valeur Monétaire')}</span>
                                <span className="font-semibold text-slate-800">{formatMoney(data.unites_gratuites.valeur_totale)}</span>
                            </div>
                            <div className="flex justify-between text-xs font-medium text-slate-500">
                                <span>{t('monthly_report.given_quantity', 'Quantité Donnée')}</span>
                                <span className="font-semibold text-slate-800">{data.unites_gratuites.quantite_totale}</span>
                            </div>
                            <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between items-center text-xs">
                                <span className="text-slate-400">{t('monthly_report.ca_impact', 'Impact sur CA')}</span>
                                <Badge>{data.unites_gratuites.pct_du_ca}%</Badge>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
