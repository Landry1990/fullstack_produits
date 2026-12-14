import React, { useState } from 'react';
import { ArrowUpRight, ArrowDownRight, Banknote, CreditCard, Wallet, ChevronDown, ChevronUp } from 'lucide-react';
import { formatCurrency, normalizeNumberInput } from '../../utils/formatters';
import type { useJournalCaisse } from '../../hooks/useJournalCaisse';
import { cn } from '../../lib/utils';
import { getPaymentMode, getPaymentModeLabel } from '../../config/paymentModes';

interface Props {
  state: ReturnType<typeof useJournalCaisse>;
}

export default function JournalCaisseStats({ state }: Props) {
  const { t, serverTotals, totauxParMode, canViewCashTotals } = state;
  const [showFlowDetails, setShowFlowDetails] = useState(
    () => localStorage.getItem('journal_caisse_show_flow') === '1'
  );
  const toggleFlowDetails = () => setShowFlowDetails(v => {
    localStorage.setItem('journal_caisse_show_flow', v ? '0' : '1');
    return !v;
  });

  if (!canViewCashTotals) {
    return null;
  }

  return (
    <>
      {/* Global Stats Cards — version compacte */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5 gap-2 shrink-0">
        {/* Card 1: Ventes nettes */}
        <div className="bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-sm flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-micro text-slate-500 font-normal uppercase tracking-wider truncate">{t('stats.net_sales')}</div>
            <div className="text-base font-semibold text-emerald-600 leading-tight">{formatCurrency(serverTotals?.total_ventes ?? totauxParMode.ventes)}</div>
            <div className="text-micro text-slate-400 truncate">{t('stats.ca_real')}</div>
          </div>
          <div className="p-1.5 bg-emerald-100 rounded-md text-emerald-600 shrink-0">
            <ArrowUpRight className="size-3.5" />
          </div>
        </div>

        {/* Card 2: Recouvrements */}
        <div className="bg-white/50 px-3 py-2 rounded-lg border border-slate-200 shadow-sm flex items-center justify-between gap-2 opacity-70">
          <div className="min-w-0">
            <div className="flex items-center gap-1 mb-0.5">
              <div className="text-micro text-slate-500 font-normal uppercase tracking-wider truncate">{t('stats.recoveries')}</div>
              <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 text-[7px] uppercase font-normal px-1 text-slate-500">{t('stats.memo')}</span>
            </div>
            <div className="text-base font-semibold text-slate-600 leading-tight">{formatCurrency(serverTotals?.total_recouvrement ?? totauxParMode.recouvrement)}</div>
            <div className="text-micro text-slate-400 truncate">{t('stats.debt_collection')}</div>
          </div>
          <div className="p-1.5 bg-slate-100 rounded-md text-slate-400 shrink-0">
            <Wallet className="size-3.5" />
          </div>
        </div>

        {/* Card 3: Espèces à justifier */}
        <div className="bg-white px-3 py-2 rounded-lg border-l-4 border-l-emerald-400 border border-slate-200 shadow-sm flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-micro text-emerald-600 font-normal uppercase tracking-wider truncate">{t('stats.cash_to_justify')}</div>
            <div className="text-base font-semibold text-emerald-600 leading-tight">{formatCurrency(serverTotals?.total_theorique ?? totauxParMode.total)}</div>
            <div className="text-micro text-emerald-400 truncate italic">{t('stats.cash_formula')}</div>
          </div>
          <div className="p-1.5 bg-emerald-50 rounded-md text-emerald-600 shrink-0">
            <Banknote className="size-3.5" />
          </div>
        </div>

        {/* Card 4: Mobile Money */}
        <div className="bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <div className="text-micro text-slate-500 font-normal uppercase tracking-wider truncate">{t('stats.mobile_payments')}</div>
            <div className="text-caption font-semibold text-orange-500">{formatCurrency((serverTotals?.details?.om || 0) + (serverTotals?.details?.momo || 0) || (totauxParMode.global_par_mode.om + totauxParMode.global_par_mode.momo))}</div>
          </div>
          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between items-center text-caption">
              <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-orange-500"></span> OM</span>
              <span className="font-semibold text-slate-600">{formatCurrency(serverTotals?.details?.om ?? totauxParMode.global_par_mode.om)}</span>
            </div>
            <div className="flex justify-between items-center text-caption">
              <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-yellow-400"></span> MoMo</span>
              <span className="font-semibold text-slate-600">{formatCurrency(serverTotals?.details?.momo ?? totauxParMode.global_par_mode.momo)}</span>
            </div>
          </div>
        </div>

        {/* Card 5: Banque / Digital */}
        <div className="bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-sm flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-micro text-slate-500 font-normal uppercase tracking-wider truncate">{t('stats.bank_digital')}</div>
            <div className="text-base font-semibold text-sky-600 leading-tight">{formatCurrency((serverTotals?.details?.carte || 0) + (serverTotals?.details?.cheque || 0) + (serverTotals?.details?.virement || 0) || (totauxParMode.global_par_mode.carte + totauxParMode.global_par_mode.cheque + totauxParMode.global_par_mode.virement))}</div>
            <div className="text-micro text-slate-400 truncate uppercase">{t('stats.non_cash_sales')}</div>
          </div>
          <div className="p-1.5 bg-sky-50 rounded-md text-sky-600 shrink-0">
            <CreditCard className="size-3.5" />
          </div>
        </div>
      </div>

      {/* Adaptive Details Bar — replié par défaut (doublon des cartes + modale de clôture) */}
      <button
        type="button"
        onClick={toggleFlowDetails}
        aria-expanded={showFlowDetails}
        className="inline-flex w-fit items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-caption font-normal uppercase text-slate-400 hover:text-slate-600 hover:border-slate-300 transition-colors"
      >
        {t('stats.flow_details')}
        {showFlowDetails ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
      </button>

      {showFlowDetails && (
      <div className="flex flex-wrap gap-2 items-center min-h-[28px]">

        {/* Part 1: All payments breakdown (Sales + Recoveries) */}
        {Object.entries(serverTotals?.details || totauxParMode.global_par_mode).map(([mode, value]) => {
          const numValue = normalizeNumberInput(value);
          if (numValue === 0) return null;

          const modeConfig = getPaymentMode(mode);
          const info = {
            label: getPaymentModeLabel(mode, t),
            colorClass: modeConfig?.colorClass || 'bg-slate-300'
          };

          return (
            <div key={mode} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-slate-200 bg-white text-caption font-normal">
              <span className={cn("size-1.5 rounded-full", info.colorClass)}></span>
              <span className="text-slate-500">{info.label}:</span>
              <span className="text-slate-700">{formatCurrency(numValue)}</span>
            </div>
          );
        })}

        {/* Part 2: Movements breakdown */}
        {(serverTotals?.total_entrees ?? totauxParMode.entrees) !== 0 && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-emerald-200 bg-emerald-50 text-caption font-normal text-emerald-700">
            <ArrowUpRight className="size-3" />
            <span className="text-emerald-600">{t('filter.entries')}:</span>
            <span>{formatCurrency(serverTotals?.total_entrees ?? totauxParMode.entrees)}</span>
          </div>
        )}
        {(serverTotals?.total_sorties ?? totauxParMode.sorties) !== 0 && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-red-200 bg-red-50 text-caption font-normal text-red-700">
            <ArrowDownRight className="size-3" />
            <span className="text-red-600">{t('filter.exits')}:</span>
            <span>{formatCurrency(serverTotals?.total_sorties ?? totauxParMode.sorties)}</span>
          </div>
        )}

        {/* Performance Summary Bar */}
        <div className="flex w-full xl:w-auto items-stretch sm:items-center gap-0 mt-1 xl:mt-0">
          <div className="flex flex-1 xl:flex-none items-center gap-3 bg-slate-100 py-1.5 px-3 rounded-l-xl sm:rounded-l-full border border-slate-200">
            <div className="flex flex-col">
              <span className="text-[8px] font-normal uppercase text-slate-500">{t('stats.interval_activity')}</span>
              <span className="text-xs font-semibold text-slate-700">{formatCurrency((serverTotals?.total_ventes ?? totauxParMode.ventes) + (serverTotals?.total_entrees ?? totauxParMode.entrees))}</span>
            </div>
            <div className="w-px h-5 bg-slate-200"></div>
            <div className="flex flex-col opacity-60">
              <span className="text-[8px] font-normal uppercase italic text-slate-600">{t('stats.expenses')}</span>
              <span className="text-xs font-semibold text-slate-700">-{formatCurrency(serverTotals?.total_sorties ?? totauxParMode.sorties)}</span>
            </div>
          </div>
          <div className="flex flex-1 xl:flex-none items-center justify-between gap-3 bg-emerald-600 text-white py-1.5 px-3 rounded-r-xl sm:rounded-r-full shadow-lg shadow-emerald-200">
            <div className="flex flex-col items-start">
              <span className="text-[8px] font-normal uppercase text-white/70 tracking-wider leading-tight">{t('stats.net_operational_balance')}</span>
              <span className="text-[7px] text-white/60 uppercase font-normal">{t('stats.excluding_recoveries')}</span>
            </div>
            <div className="w-px h-5 bg-white/20"></div>
            <span className="text-sm font-semibold">{formatCurrency(
              (serverTotals?.total_ventes ?? totauxParMode.ventes)
              + (serverTotals?.total_entrees ?? totauxParMode.entrees)
              - (serverTotals?.total_sorties ?? totauxParMode.sorties)
            )}</span>
          </div>
        </div>
      </div>
      )}
    </>
  );
}
