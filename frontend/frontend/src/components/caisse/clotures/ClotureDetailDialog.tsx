/**
 * Modale "Détail de clôture" : date/période, montants, écart,
 * flux financiers, ventilation par mode, billetage repliable, observation.
 */
import { Banknote, CreditCard, FileSpreadsheet, FileText, Landmark, Loader2, Printer, Smartphone, Ticket } from 'lucide-react'
import { Button } from '../../shadcn/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../shadcn/dialog'
import { Select } from '../../shadcn/select'
import { cn } from '../../../lib/utils'
import { normalizeNumberInput } from '../../../utils/formatters'
import type { DetailsMeta } from './types'
import type { useHistoriqueClotures } from '../../../hooks/caisse/useHistoriqueClotures'

interface Props {
  state: ReturnType<typeof useHistoriqueClotures>
}

export default function ClotureDetailDialog({ state }: Props) {
  const {
    t, selectedCloture, setSelectedCloture, showBilletage, setShowBilletage,
    formatDate, formatMoney, getModeLabel, handlePrint, salesAction, handleSalesDocument,
    salesDetail, setSalesDetail,
  } = state

  return (
    <Dialog open={!!selectedCloture} onOpenChange={(open) => !open && setSelectedCloture(null)}>
    {selectedCloture && (
        <DialogContent hideCloseButton size="lg" className="flex max-h-[92dvh] w-[calc(100%-2rem)] max-w-3xl flex-col gap-0 overflow-hidden rounded-2xl bg-white p-0 text-slate-900 shadow-2xl">
          <div className="bg-emerald-600 p-6 text-white shrink-0">
            <DialogTitle className="text-xl flex items-center gap-3">
              <Banknote className="size-6" />
              {t('modal.title')}
            </DialogTitle>
            <DialogDescription className="text-emerald-100 text-sm mt-1 pb-1">
              {t('modal.cash_of', { name: selectedCloture.user_name || selectedCloture.username || t('common:unknown') })}
              {selectedCloture.cloture_par_name && t('modal.closed_by', { name: selectedCloture.cloture_par_name })}
            </DialogDescription>
          </div>

          <div className="min-h-0 space-y-5 overflow-y-auto p-4 sm:p-6">
            {/* En-tête Date / Période */}
            <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 sm:items-center">
               <div className="flex-1">
                 <p className="text-xs uppercase font-normal text-slate-500">{t('modal.date_label')}</p>
                 <p className="font-mono text-lg">{formatDate(selectedCloture.date)}</p>
               </div>
               <div className="border-t border-slate-200 pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                 <p className="text-xs uppercase font-normal text-slate-500">{t('modal.period_label')}</p>
                 <p className="text-sm">{t('modal.period_from', { date: selectedCloture.date_debut ? formatDate(selectedCloture.date_debut) : '...' })}</p>
                 <p className="text-sm">{t('modal.period_to', { date: selectedCloture.date_fin ? formatDate(selectedCloture.date_fin) : '...' })}</p>
               </div>
            </div>

            {/* Stats principales */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 [&>div]:min-w-0 [&>div]:p-4 [&>div]:rounded-xl [&>div]:border [&>div]:tabular-nums">
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <div className="text-xs uppercase font-normal text-slate-500 mb-1">{t('modal.theoretical_label')}</div>
                <div className="break-words text-xl font-semibold tabular-nums">{formatMoney(selectedCloture.montant_theorique)}</div>
              </div>
              <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-200">
                <div className="text-xs uppercase font-normal text-emerald-600 mb-1">{t('modal.real_label')}</div>
                <div className="break-words text-xl font-semibold tabular-nums text-emerald-600">{formatMoney(selectedCloture.montant_reel)}</div>
              </div>

            {/* Écart */}
              <div className={cn('flex flex-col justify-between gap-1', normalizeNumberInput(selectedCloture.ecart_caisse) >= 0 ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700')}>
                <div className="text-xs font-normal uppercase">{t('modal.gap_label')}</div>
                <div className="break-words text-xl font-semibold tabular-nums">
                  {normalizeNumberInput(selectedCloture.ecart_caisse) > 0 ? '+' : ''}{formatMoney(selectedCloture.ecart_caisse)}
                </div>
              </div>
            </div>

            {/* Flux financiers */}
            <div className="space-y-3">
              <h4 className="font-semibold uppercase tracking-wider text-xs text-slate-500 border-b border-slate-200 pb-2">{t('modal.flows_summary')}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white border border-slate-200 p-3 rounded-lg text-center flex flex-col justify-center relative">
                  <div className="text-sm text-slate-700 font-semibold">{t('modal.ventes')} : {formatMoney(selectedCloture.total_ventes)}</div>
                  <div className="text-caption mt-1 text-slate-500">{t('modal.pharmacy', { amount: formatMoney((selectedCloture.details_paiement?.__meta__ as DetailsMeta | undefined)?.total_ca_pharmacie ?? selectedCloture.total_ventes) })}</div>
                  {((selectedCloture.details_paiement?.__meta__ as DetailsMeta | undefined)?.total_ca_divers ?? 0) > 0 && (
                    <div className="text-caption text-slate-500">{t('modal.misc', { amount: formatMoney((selectedCloture.details_paiement?.__meta__ as DetailsMeta | undefined)?.total_ca_divers || 0) })}</div>
                  )}
                </div>
                <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-lg text-center">
                  <div className="text-xs font-normal text-emerald-700 uppercase">{t('modal.entries')}</div>
                  <div className="font-semibold text-emerald-600">{formatMoney(selectedCloture.total_entrees)}</div>
                </div>
                <div className="bg-red-50 border border-red-200 p-3 rounded-lg text-center">
                  <div className="text-xs font-normal text-red-700 uppercase">{t('modal.exits')}</div>
                  <div className="font-semibold text-red-600">{formatMoney(selectedCloture.total_sorties)}</div>
                </div>
              </div>
            </div>

            {/* Détails Paiement */}
            {selectedCloture.details_paiement && Object.keys(selectedCloture.details_paiement).length > 0 && (
              <div className="space-y-3">
                <h4 className="font-semibold uppercase tracking-wider text-xs text-slate-500 border-b border-slate-200 pb-2">{t('modal.mode_details')}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.entries(selectedCloture.details_paiement).flatMap(([mode, montant]) => mode !== '__meta__' ? [(
                    <div key={mode} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5 text-sm tabular-nums">
                      <span className="flex items-center gap-2">
                        {mode === 'especes' && <Banknote className="size-4 text-slate-500" />}
                        {mode === 'carte' && <CreditCard className="size-4 text-slate-500" />}
                        {mode === 'cheque' && <FileText className="size-4 text-slate-500" />}
                        {mode === 'virement' && <Landmark className="size-4 text-slate-500" />}
                        {mode === 'coupon' && <Ticket className="size-4 text-slate-500" />}
                        {(mode === 'om' || mode === 'momo') && <Smartphone className="size-4 text-slate-500" />}
                        {getModeLabel(mode)}
                      </span>
                      <span className="font-semibold">{formatMoney(montant ?? 0)}</span>
                    </div>
                  )] : [])}
                </div>
              </div>
            )}

            {/* Billetage (coupures comptées) */}
            {selectedCloture.billetage && Object.keys(selectedCloture.billetage).length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowBilletage(s => !s)}
                  className="w-full px-4 py-2 bg-slate-50 text-xs font-normal uppercase tracking-wider text-slate-500 flex items-center justify-between hover:bg-slate-100 transition-colors"
                  aria-expanded={showBilletage}
                >
                  <span className="flex items-center gap-2">
                    <Banknote className="size-4" />
                    {t('modal.billetage_title')}
                  </span>
                  <span className="text-slate-400">{showBilletage ? '▲' : '▼'}</span>
                </button>
                {showBilletage && (
                  <div className="p-4 space-y-3">
                    {/* Billets */}
                    {selectedCloture.billetage.billets && Object.entries(selectedCloture.billetage.billets).filter(([, q]) => q > 0).length > 0 && (
                      <div>
                        <div className="text-caption font-normal uppercase text-slate-400 mb-1">{t('modal.billetage_billets')}</div>
                        {Object.entries(selectedCloture.billetage.billets).filter(([, q]) => q > 0).map(([valeur, qte]) => (
                          <div key={valeur} className="flex justify-between text-xs py-0.5">
                            <span>{qte} × {formatMoney(parseInt(valeur))}</span>
                            <span className="font-semibold">{formatMoney(qte * parseInt(valeur))}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {/* Pièces */}
                    {selectedCloture.billetage.pieces && Object.entries(selectedCloture.billetage.pieces).filter(([, q]) => q > 0).length > 0 && (
                      <div>
                        <div className="text-caption font-normal uppercase text-slate-400 mb-1">{t('modal.billetage_pieces')}</div>
                        {Object.entries(selectedCloture.billetage.pieces).filter(([, q]) => q > 0).map(([valeur, qte]) => (
                          <div key={valeur} className="flex justify-between text-xs py-0.5">
                            <span>{qte} × {formatMoney(parseInt(valeur))}</span>
                            <span className="font-semibold">{formatMoney(qte * parseInt(valeur))}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {/* Mobile Money */}
                    {((selectedCloture.billetage.orange_money ?? 0) > 0 || (selectedCloture.billetage.mtn_momo ?? 0) > 0) && (
                      <div>
                        <div className="text-caption font-normal uppercase text-slate-400 mb-1">{t('modal.billetage_mobile_money')}</div>
                        {(selectedCloture.billetage.orange_money ?? 0) > 0 && (
                          <div className="flex justify-between text-xs py-0.5">
                            <span>Orange Money</span>
                            <span className="font-semibold">{formatMoney(selectedCloture.billetage.orange_money ?? 0)}</span>
                          </div>
                        )}
                        {(selectedCloture.billetage.mtn_momo ?? 0) > 0 && (
                          <div className="flex justify-between text-xs py-0.5">
                            <span>MTN MoMo</span>
                            <span className="font-semibold">{formatMoney(selectedCloture.billetage.mtn_momo ?? 0)}</span>
                          </div>
                        )}
                      </div>
                    )}
                    {/* Total */}
                    {(selectedCloture.billetage.total ?? 0) > 0 && (
                      <div className="flex justify-between text-sm font-normal pt-2 border-t border-slate-200">
                        <span>{t('modal.billetage_total')}</span>
                        <span>{formatMoney(selectedCloture.billetage.total ?? 0)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {selectedCloture.observation && (
              <div className="space-y-2">
                <h4 className="font-semibold uppercase tracking-wider text-xs text-slate-500">{t('modal.observations')}</h4>
                <p className="text-sm bg-slate-50 p-3 rounded-lg border border-slate-200 italic">"{selectedCloture.observation}"</p>
              </div>
            )}
            <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4" aria-labelledby="cloture-sales-label">
              <label id="cloture-sales-label" htmlFor="cloture-sales-detail" className="block text-xs font-normal uppercase tracking-wide text-slate-600">{t('sales.content')}</label>
              <Select id="cloture-sales-detail" value={salesDetail} onChange={event => { const v = event.target.value; setSalesDetail(v === 'produits' || v === 'produits_rayon' || v === 'produits_forme' ? v : 'ventes') }} disabled={salesAction !== null} className="w-full bg-white">
                <option value="ventes">{t('sales.by_sale')}</option>
                <option value="produits">{t('sales.by_product')}</option>
                <option value="produits_rayon">{t('sales.by_product_rayon')}</option>
                <option value="produits_forme">{t('sales.by_product_forme')}</option>
              </Select>
              <div className="grid gap-2 sm:grid-cols-2" aria-busy={salesAction !== null}>
                <Button variant="outline" onClick={() => handleSalesDocument(selectedCloture, 'print')} disabled={salesAction !== null} className="h-auto min-h-11 gap-2 whitespace-normal px-3 py-2 text-center">
                  {salesAction === 'print' ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <Printer className="size-4 shrink-0" />}
                  {t(salesDetail !== 'ventes' ? 'sales.print_products' : 'sales.print')}
                </Button>
                <Button variant="outline" onClick={() => handleSalesDocument(selectedCloture, 'excel')} disabled={salesAction !== null} className="h-auto min-h-11 gap-2 whitespace-normal px-3 py-2 text-center">
                  {salesAction === 'excel' ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <FileSpreadsheet className="size-4 shrink-0" />}
                  {t(salesDetail !== 'ventes' ? 'sales.export_products' : 'sales.export_excel')}
                </Button>
              </div>
            </section>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white p-4 sm:px-6">
            <Button variant="outline" onClick={() => handlePrint(selectedCloture)} className="h-auto min-h-11 gap-2 whitespace-normal border-emerald-300 py-2 text-emerald-700 hover:bg-emerald-50">
              <Printer className="size-4 shrink-0" />
              {t('modal.print')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => setSelectedCloture(null)}
              className="min-h-11 shrink-0"
            >
              {t('modal.close')}
            </Button>
          </div>
        </DialogContent>
    )}
    </Dialog>
  )
}
