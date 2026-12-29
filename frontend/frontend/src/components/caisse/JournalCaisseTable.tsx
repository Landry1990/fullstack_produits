import React from 'react';
import {
  FolderOpen,
  User,
  ChevronRight,
  ChevronDown,
  CornerDownRight,
  Banknote,
  Receipt,
  CreditCard,
  Landmark,
  Wallet,
  Smartphone,
  TicketPercent,
  TicketCheck,
  Coins,
} from 'lucide-react';
import type { useJournalCaisse } from '../../hooks/useJournalCaisse';
import type { CaisseTransaction, MouvementCaisse } from '../../types';
import { normalizeNumberInput } from '../../utils/formatters';
import { EmptyState } from '../ui/EmptyState';
import PaginationControls from '../ui/PaginationControls';
import { ErrorState } from '../ui/ErrorState';
import SkeletonTable from '../ui/SkeletonTable';
import { cn } from '../../lib/utils';
import { Table, TableBody, TableHeader } from '../shadcn/table';
import { usePharmacySettings } from '../../hooks/usePharmacySettings';
import { getPaymentModeLabel } from '../../config/paymentModes';

interface Props {
  state: ReturnType<typeof useJournalCaisse>;
}

const getModeIcon = (mode: string) => {
  const className = 'size-3.5 shrink-0';
  switch (mode) {
    case 'especes': return <Banknote className={className} />;
    case 'cheque': return <Receipt className={className} />;
    case 'carte': return <CreditCard className={className} />;
    case 'virement': return <Landmark className={className} />;
    case 'om': return <Wallet className={className} />;
    case 'momo': return <Smartphone className={className} />;
    case 'recouvrement': return <Banknote className={className} />;
    case 'avoir': return <TicketCheck className={className} />;
    case 'coupon': return <TicketPercent className={className} />;
    default: return <Coins className={className} />;
  }
};

export default function JournalCaisseTable({ state }: Props) {
  const {
    t, currentLocale, loading, error, filteredItems, groupedItems,
    expandedReleves, toggleReleve, formatCurrencyLocal,
    page, totalPages, totalCount, setPage, fetchData
  } = state;
  const { settings } = usePharmacySettings();

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString(currentLocale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
      <ErrorState error={error} onRetry={fetchData} retrying={loading} className="rounded-none border-x-0 border-t-0 border-red-100 text-red-600 font-medium" />

      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="p-4 bg-white">
            <SkeletonTable rows={8} columns={8} />
          </div>
        ) : filteredItems.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="size-8" />}
            title={t('table.no_transaction')}
            description={t('caisse:journal.table.no_transaction_desc')}
            className="h-full p-8"
          />
        ) : (
          <>
            {/* Vue Mobile */}
            <div className="md:hidden divide-y divide-slate-200 overflow-y-auto">
              {groupedItems.map((item) => {
                const isMouvement = item._kind === 'mouvement';
                const transaction = item as CaisseTransaction & { isReleveGroup?: boolean, items?: CaisseTransaction[] };
                const info = isMouvement ? {
                  title: item.motif,
                  subtitle: item.user_nom,
                  amount: normalizeNumberInput(item.montant),
                  type: item.type === 'ENTREE' ? 'success' : 'error',
                  badge: `${item.type === 'ENTREE' ? t('filter_caps.entry') : t('filter_caps.exit')} · ${getPaymentModeLabel(item.mode_paiement || 'especes', t, settings?.custom_payment_modes)}`,
                  date: formatDate(item.date)
                } : {
                  title: transaction.client_name,
                  subtitle: transaction.user_details?.full_name,
                  amount: normalizeNumberInput(transaction.montant),
                  type: transaction.statut === 'completee' ? 'primary' : 'warning',
                  badge: getPaymentModeLabel(transaction.mode_paiement, t, settings?.custom_payment_modes),
                  date: formatDate(transaction.date_paiement)
                };

                return (
                  <div key={item.id} className="py-3 px-4 active:bg-slate-100 transition-colors flex flex-col gap-2">
                    <div className="flex justify-between items-start">
                      <div className="flex flex-col">
                        <span className="text-caption font-black text-slate-400 uppercase tracking-tighter">{info.date}</span>
                        <span className="font-bold text-sm text-slate-700 leading-tight mt-0.5">{info.title}</span>
                        <span className="text-label text-slate-500 font-medium flex items-center gap-1">
                                <User className="size-3" />
                                {info.subtitle}
                              </span>
                      </div>
                      <div className="text-right flex flex-col items-end">
                        <span className={cn("font-black text-base", isMouvement ? (item.type === 'ENTREE' ? 'text-emerald-600' : 'text-red-600') : 'text-slate-700')}>
                          {isMouvement && (item.type === 'ENTREE' ? '+' : '-')}
                          {formatCurrencyLocal(info.amount)}
                        </span>
                        <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-caption font-bold mt-1", isMouvement ? (item.type === 'ENTREE' ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white') : 'bg-slate-100 text-slate-700')}>
                          {info.badge}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Vue Desktop */}
            <Table containerClassName="hidden md:block overflow-x-visible overflow-y-visible rounded-none border-0" className="min-w-[920px] table-fixed border-separate border-spacing-0">
              <TableHeader className="sticky top-0 z-30 bg-slate-100 opacity-100">
                <tr className="border-b border-slate-200">
                  <th scope="col" className="w-36 sticky top-0 bg-slate-100 border-b-2 border-slate-200 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 px-3 py-2">{t('table.date_time')}</th>
                  <th scope="col" className="w-28 sticky top-0 bg-slate-100 border-b-2 border-slate-200 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 px-3 py-2">{t('table.cashier')}</th>
                  <th scope="col" className="w-28 sticky top-0 bg-slate-100 border-b-2 border-slate-200 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 px-3 py-2">{t('table.entered_by')}</th>
                  <th scope="col" className="w-[20%] sticky top-0 bg-slate-100 border-b-2 border-slate-200 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 px-3 py-2">{t('table.client_label')}</th>
                  <th scope="col" className="w-28 sticky top-0 bg-slate-100 border-b-2 border-slate-200 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 px-3 py-2">{t('table.piece_num')}</th>
                  <th scope="col" className="w-28 sticky top-0 bg-slate-100 border-b-2 border-slate-200 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 px-3 py-2 text-right">{t('table.amount')}</th>
                  <th scope="col" className="w-24 sticky top-0 bg-slate-100 border-b-2 border-slate-200 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 px-3 py-2">{t('table.mode')}</th>
                  <th scope="col" className="w-24 sticky top-0 bg-slate-100 border-b-2 border-slate-200 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 px-3 py-2 text-right">{t('table.status')}</th>
                </tr>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100 bg-white">
                {groupedItems.map((item) => {
                  if (item._kind === 'mouvement') {
                    const mouv = item as MouvementCaisse;
                    return (
                      <tr key={`mouv-${mouv.id}`} className={cn("hover:bg-slate-50/50 transition-colors", mouv.type === 'ENTREE' ? 'bg-emerald-50/50' : 'bg-red-50/50')}>
                        <td className="font-mono text-label whitespace-nowrap px-3 py-2">{formatDate(mouv.date)}</td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-3">
                            <div className="size-8 rounded-xl bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-500 border border-slate-200">
                              {(mouv.user_nom || 'U')[0]}
                            </div>
                            <div className="flex flex-col">
                              <span className="font-bold text-sm text-slate-700">{mouv.user_nom || t('table.user')}</span>
                              <span className="text-caption text-slate-500 uppercase tracking-wider font-bold">{t('table.operation')}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <span className="text-xs text-slate-300 italic">-</span>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-bold text-sm text-slate-700">{mouv.motif}</div>
                          <div className="text-label text-slate-500 italic max-w-xs truncate" title={mouv.description}>{mouv.description || t('table.no_description')}</div>
                        </td>
                        <td className="font-mono text-caption px-3 py-2 text-slate-500">MOUV-{mouv.id}</td>
                        <td className={cn("text-right font-black text-base px-3 py-2", mouv.type === 'ENTREE' ? 'text-emerald-600' : 'text-red-600')}>
                          {mouv.type === 'ENTREE' ? '+' : '-'}{formatCurrencyLocal(normalizeNumberInput(mouv.montant))}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-col gap-1">
                            <span className={cn("inline-flex items-center rounded-md font-bold text-caption gap-1 py-1 px-2 w-fit", mouv.type === 'ENTREE' ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white')}>
                              {mouv.type === 'ENTREE' ? t('filter_caps.entry') : t('filter_caps.exit')}
                            </span>
                            <span className="inline-flex items-center gap-1 text-caption text-slate-500 font-medium whitespace-nowrap">
                              {getModeIcon(mouv.mode_paiement || 'especes')}
                              {getPaymentModeLabel(mouv.mode_paiement || 'especes', t, settings?.custom_payment_modes)}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <span className="inline-flex items-center gap-1 text-emerald-600 font-bold text-caption bg-emerald-50 px-2 py-1 rounded-md uppercase">
                            {t('table.validated')}
                          </span>
                        </td>
                      </tr>
                    );
                  }

                  const transaction = item as CaisseTransaction & { isReleveGroup?: boolean, items?: CaisseTransaction[] };
                  const isExpanded = transaction.isReleveGroup && transaction.releve_id && expandedReleves.has(transaction.releve_id);

                  return (
                    <React.Fragment key={transaction.id}>
                      <tr
                        className={cn("hover:bg-slate-50/50 transition-colors group", transaction.isReleveGroup ? 'bg-emerald-50/50 cursor-pointer border-l-2 border-l-emerald-500 ring-1 ring-inset ring-emerald-500/10' : '')}
                        onClick={() => transaction.isReleveGroup && transaction.releve_id && toggleReleve(transaction.releve_id)}
                        tabIndex={transaction.isReleveGroup ? 0 : undefined}
                        aria-expanded={transaction.isReleveGroup ? !!isExpanded : undefined}
                        onKeyDown={(e) => {
                          if (transaction.isReleveGroup && transaction.releve_id && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault();
                            toggleReleve(transaction.releve_id);
                          }
                        }}
                      >
                        <td className="font-mono text-label whitespace-nowrap px-3 py-2">
                          <div className="flex flex-col">
                            <span>{formatDate(transaction.date_paiement)}</span>
                            {transaction.isReleveGroup && (
                              <span className="text-micro font-black text-emerald-600 uppercase mt-1 flex items-center gap-1 bg-white px-1.5 py-0.5 rounded-full border border-emerald-500/20 w-fit">
                                {isExpanded ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />} {t('table.grouped_releve')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-3">
                            <div className="size-8 rounded-full bg-emerald-100 flex items-center justify-center text-xs font-bold text-emerald-600 border border-emerald-500/20">
                              {(transaction.user_details?.full_name || 'U')[0]}
                            </div>
                            <div className="flex flex-col">
                              <span className="font-semibold text-sm">
                                {transaction.user_details?.full_name || t('caisse:common.unknown')}
                              </span>
                              <span className="text-caption text-slate-400 font-mono tracking-tight">
                                @{transaction.user_details?.username || 'user'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          {transaction.facture_created_by_name ? (
                            <div className="flex items-center gap-2">
                              <div className="size-6 rounded-full bg-slate-100 flex items-center justify-center text-caption font-bold text-slate-500">
                                {transaction.facture_created_by_name[0]}
                              </div>
                              <span className="text-sm border-b border-dashed border-slate-200" title={t('table.user_who_billed')}>
                                {transaction.facture_created_by_name}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-300 italic">-</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-700">{transaction.client_name}</span>
                            {transaction.is_creance_settlement && (
                              <span className="inline-flex items-center rounded-md bg-sky-500 text-white font-bold text-micro px-1.5 py-0.5">{t('caisse:common.creance')}</span>
                            )}
                          </div>
                          {transaction.isReleveGroup && (
                            <div className="text-caption text-emerald-600 font-bold mt-1">{t('caisse:journal.table.ref_label')} {transaction.releve_reference}</div>
                          )}
                        </td>
                        <td className="font-mono text-label px-3 py-2">
                          {transaction.isReleveGroup ? (
                            <span className="text-emerald-600/70 font-bold italic">{transaction.items?.length} {t('caisse:common.pieces')}</span>
                          ) : (
                            <span className="bg-slate-100 px-2 py-1 rounded font-bold text-slate-600 whitespace-nowrap">{transaction.facture_numero || '-'}</span>
                          )}
                        </td>
                        <td className="text-right font-black text-base px-3 py-2 text-slate-700">
                          {formatCurrencyLocal(normalizeNumberInput(transaction.montant))}
                        </td>
                        <td className="px-3 py-2">
                          {(() => {
                            const mode = transaction.mode_paiement as unknown;
                            const isRecouvrement = mode === 'recouvrement' ||
                              transaction.is_creance_settlement ||
                              (transaction.reference && transaction.reference.includes('[RECOUV]'));
                            return (
                              <div className="flex flex-col">
                                <span className={cn("inline-flex items-center rounded-md font-bold text-caption gap-1.5 py-1 px-2 whitespace-nowrap w-fit", isRecouvrement ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700')}>
                                  {isRecouvrement ? <Banknote className="size-3.5" /> : getModeIcon(transaction.mode_paiement)} {isRecouvrement ? t('common:payment_modes.recouvrement_caps') || 'RECOUVREMENT' : getPaymentModeLabel(transaction.mode_paiement, t, settings?.custom_payment_modes).toUpperCase()}
                                </span>
                                {transaction.reference && (
                                  <span className="text-caption text-slate-500 mt-1 max-w-[120px] truncate" title={transaction.reference}>
                                    {t('caisse:journal.table.ref_label')} {transaction.reference}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {transaction.statut === 'completee' ? (
                            <span className="inline-flex items-center text-emerald-600 font-bold text-caption bg-emerald-50 px-2 py-1 rounded-md uppercase">{t('table.paid')}</span>
                          ) : transaction.statut === 'annulee' ? (
                            <span className="inline-flex items-center text-red-600 font-bold text-caption bg-red-50 px-2 py-1 rounded-md uppercase">{t('table.cancelled')}</span>
                          ) : (
                            <span className="inline-flex items-center text-amber-600 font-bold text-caption bg-amber-50 px-2 py-1 rounded-md uppercase">{t('table.pending')}</span>
                          )}
                        </td>
                      </tr>

                      {isExpanded && transaction.items?.map(subItem => (
                        <tr key={subItem.id} className="bg-emerald-50/50 border-l-2 border-l-emerald-500/30">
                          <td className="pl-12 py-2 text-label opacity-60 font-mono">
                            <span className="inline-flex items-center gap-1">
                              <CornerDownRight className="size-3" />
                              {formatDate(subItem.date_paiement).split(' ')[1]}
                            </span>
                          </td>
                          <td className="py-2 opacity-40 text-label">-</td>
                          <td className="py-2 opacity-40 text-label">-</td>
                          <td className="font-mono text-label py-2 font-bold text-emerald-600/70 whitespace-nowrap">{subItem.facture_numero}</td>
                          <td className="text-right text-label py-2 pr-4 font-bold text-slate-700">
                            {formatCurrencyLocal(normalizeNumberInput(subItem.montant))}
                          </td>
                          <td className="py-2 pr-4">
                            <span className="text-caption opacity-60 italic">{subItem.reference || '-'}</span>
                          </td>
                          <td className="py-2 text-caption font-black text-emerald-600/40 pr-6 text-right">{t('caisse:common.piece')}</td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </>
        )}
      </div>

      <div className="py-3 px-4 border-t border-slate-200 bg-slate-50/50 flex flex-col md:flex-row items-center justify-between gap-2">
        <div className="text-sm text-slate-500 font-medium">
          {t('pagination.showing')} <span className="text-slate-700">{filteredItems.length}</span> {filteredItems.length > 1 ? t('pagination.lines_plural') : t('pagination.lines')} {t('pagination.of')} <span className="text-slate-700">{totalCount}</span> {t('pagination.total')}
        </div>

        {!loading && totalCount > 0 && (
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{t('caisse:closing_history.pagination.page', { current: page, total: totalPages })}</span>
            <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} size="xs" />
          </div>
        )}
      </div>
    </div>
  );
}
