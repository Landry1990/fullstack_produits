import React, { useState, useMemo } from 'react';
import { Printer, Plus, Trash2, User as UserIcon, Banknote, AlertTriangle, CheckCircle2, ChevronDown, ChevronRight } from 'lucide-react';
import { normalizeNumberInput } from '../../utils/formatters';
import type { useJournalCaisse } from '../../hooks/useJournalCaisse';
import { Button } from '../shadcn/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../shadcn/dialog';
import { cn } from '../../lib/utils';
import { useAuth } from '../../context/AuthContext';
import { getPaymentModeLabel } from '../../config/paymentModes';
import { CashBreakdownModal, type CashBreakdown } from './CashBreakdownModal';
import { EmptyState } from '../ui/EmptyState';
import { usePharmacySettings } from '../../hooks/usePharmacySettings';

interface Props {
  state: ReturnType<typeof useJournalCaisse>;
}

let nextManualId = 1;

export default function JournalCaisseClosingModal({ state }: Props) {
  const {
    t, isClosingModalOpen, closingTotals, actualAmount, setActualAmount,
    handleCloseCaisse, loading, handleImprimerCloture, setIsClosingModalOpen,
    formatCurrencyLocal, manualMovements, setManualMovements, fondDeCaisse,
    selectedUser, users, detectedShift, setBilletage
  } = state;

  const { settings } = usePharmacySettings();
  const billetageObligatoire = settings.billetage_obligatoire ?? true;

  const { user } = useAuth();
  // Priorité : caissier sélectionné dans le filtre → sinon user connecté
  const selectedUserObj = selectedUser ? users?.find((u: { id: string | number; full_name?: string; username: string }) => u.id.toString() === selectedUser) : null;
  const userName = selectedUserObj
    ? selectedUserObj.full_name || selectedUserObj.username
    : user ? (user.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : user.username) : '';

  const [newMotif, setNewMotif] = useState('');
  const [newMontant, setNewMontant] = useState('');
  const [newType, setNewType] = useState<'ENTREE' | 'SORTIE'>('SORTIE');
  const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);
  const [showModeDetails, setShowModeDetails] = useState(false);
  const [, setBreakdown] = useState<CashBreakdown | null>(null);

  const getModeLabel = (mode: string) => getPaymentModeLabel(mode, t);

  const modeEntries = useMemo(() => {
    if (!closingTotals?.details) return [];
    return Object.entries(closingTotals.details)
      .filter(([k, v]) => !k.startsWith('__') && k !== 'mouvements_audit' && (v as number) !== 0);
  }, [closingTotals]);

  const computed = useMemo(() => {
    if (!closingTotals) return null;
    const manualEntrees = manualMovements.filter(m => m.type === 'ENTREE').reduce((s, m) => s + m.montant, 0);
    const manualSorties = manualMovements.filter(m => m.type === 'SORTIE').reduce((s, m) => s + m.montant, 0);
    const baseTheorique = closingTotals.total_theorique || 0;
    const totalTheorique = baseTheorique + manualEntrees - manualSorties;
    const gap = actualAmount ? normalizeNumberInput(actualAmount) - totalTheorique : null;
    return { manualEntrees, manualSorties, totalTheorique, gap };
  }, [closingTotals, manualMovements, actualAmount]);

  const handleAddMovement = () => {
    const montant = normalizeNumberInput(newMontant);
    if (!montant || !newMotif.trim()) return;
    setManualMovements(prev => [...prev, { id: nextManualId++, motif: newMotif.trim(), montant, type: newType, caissier: userName }]);
    setNewMotif('');
    setNewMontant('');
  };

  const handleRemoveMovement = (id: number) => {
    setManualMovements(prev => prev.filter(m => m.id !== id));
  };

  return (
    <Dialog open={isClosingModalOpen} onOpenChange={setIsClosingModalOpen}>
      <DialogContent hideCloseButton size="md" className="p-0 gap-0 overflow-hidden rounded-2xl border border-slate-200 shadow-2xl max-h-[90vh] flex flex-col bg-white">
        {/* Header */}
        <div className="bg-emerald-600 px-4 py-3 text-white shrink-0">
          <DialogTitle className="text-lg tracking-tight">{t('closing.title')}</DialogTitle>
          <DialogDescription className="text-emerald-100 text-caption mt-0.5 font-bold uppercase tracking-widest">{t('closing.security')}</DialogDescription>
        </div>

        {/* Content */}
        <div className="p-4 space-y-2 overflow-y-auto">
          {closingTotals && (
            <>
              {/* === VENTES (répartition + détail par mode replié) === */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-3 py-1.5 bg-slate-50 text-caption font-bold uppercase tracking-wider text-slate-500">
                  {t('closing.sales_breakdown')}
                </div>
                <div className="px-3 py-1.5 space-y-0.5">
                  {(closingTotals.total_ca_pharmacie !== undefined || closingTotals.total_ca_divers !== undefined) && (
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <span className="inline-block size-2 rounded-full bg-emerald-500" />
                        {t('closing.pharmacy_sales')}
                      </span>
                      <span className="font-bold text-emerald-600">{formatCurrencyLocal(Math.round(closingTotals.total_ca_pharmacie ?? closingTotals.total_ventes))}</span>
                    </div>
                  )}
                  {(closingTotals.total_ca_divers ?? 0) > 0 && (
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <span className="inline-block size-2 rounded-full bg-violet-500" />
                        {t('closing.diverse_sales')}
                      </span>
                      <span className="font-bold text-violet-600">{formatCurrencyLocal(Math.round(closingTotals.total_ca_divers ?? 0))}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-baseline text-xs pt-0.5">
                    <span className="font-bold text-slate-600">{t('closing.total_sales')}</span>
                    <span className="text-base font-black text-slate-800">{formatCurrencyLocal(Math.round(closingTotals.total_ventes))}</span>
                  </div>
                  {modeEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowModeDetails(v => !v)}
                      className="flex items-center gap-1 pt-1 text-caption font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600 transition-colors"
                      aria-expanded={showModeDetails}
                    >
                      {showModeDetails ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                      {t('closing.sales_by_method')}
                    </button>
                  )}
                  {showModeDetails && modeEntries.length > 0 && (
                    <div className="space-y-0.5 pt-0.5 border-t border-dashed border-slate-200 mt-1">
                      {modeEntries.map(([k, v]) => (
                        <div key={k} className="flex justify-between text-xs pt-0.5">
                          <span className="text-slate-500 capitalize">{getModeLabel(k)}</span>
                          <span className="font-bold">{formatCurrencyLocal(Math.round(v as number))}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {modeEntries.length === 0 && (
                    <EmptyState compact title={t('closing.no_sales')} className="py-1" />
                  )}
                </div>
              </div>

              {/* === FOND DE CAISSE === */}
              {fondDeCaisse > 0 && (
                <div className="flex justify-between items-center px-3 py-2 bg-sky-50 border border-sky-200 rounded-xl">
                  <span className="text-caption font-bold text-sky-600 uppercase">{t('closing.initial_fund')}</span>
                  <span className="text-xs font-black text-sky-600">+{formatCurrencyLocal(Math.round(fondDeCaisse))}</span>
                </div>
              )}

              {/* === MOUVEMENTS DÉJÀ ENREGISTRÉS === */}
              {(closingTotals.total_entrees > 0 || closingTotals.total_sorties > 0) && (
                <div className="flex gap-2 text-xs">
                  {closingTotals.total_entrees > 0 && (
                    <div className="flex-1 px-2 py-1.5 bg-emerald-50/50 border border-emerald-200 rounded-lg text-center">
                      <div className="text-caption text-emerald-600/60 uppercase font-bold">{t('closing.db_entries')}</div>
                      <div className="font-black text-emerald-600">+{formatCurrencyLocal(Math.round(closingTotals.total_entrees))}</div>
                    </div>
                  )}
                  {closingTotals.total_sorties > 0 && (
                    <div className="flex-1 px-2 py-1.5 bg-red-50/50 border border-red-200 rounded-lg text-center">
                      <div className="text-caption text-red-600/60 uppercase font-bold">{t('closing.db_exits')}</div>
                      <div className="font-black text-red-600">-{formatCurrencyLocal(Math.round(closingTotals.total_sorties))}</div>
                    </div>
                  )}
                </div>
              )}

              {/* === AJOUTER MOUVEMENT MANUEL === */}
              <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="text-caption font-bold uppercase tracking-wider text-slate-500">{t('closing.add_movement')}</div>
                  {userName && (
                    <div className="flex items-center gap-1 text-caption text-slate-400 font-bold">
                      <UserIcon className="size-3" />
                      {userName}
                    </div>
                  )}
                </div>
                <div className="flex gap-1.5">
                  <select
                    aria-label={t('closing.add_movement')}
                    className="h-8 px-1.5 rounded-md bg-slate-100 border border-slate-200 text-xs text-slate-700 focus:outline-none focus:border-emerald-300 w-[4.5rem] shrink-0"
                    value={newType}
                    onChange={e => setNewType(e.target.value as 'ENTREE' | 'SORTIE')}
                  >
                    <option value="SORTIE">{t('closing.exit')}</option>
                    <option value="ENTREE">{t('closing.entry')}</option>
                  </select>
                  <input
                    type="text"
                    aria-label={t('closing.reason_placeholder')}
                    placeholder={t('closing.reason_placeholder')}
                    className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-slate-100 border border-slate-200 text-xs text-slate-700 focus:outline-none focus:border-emerald-300"
                    value={newMotif}
                    onChange={e => setNewMotif(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddMovement()}
                  />
                  <input
                    type="number"
                    min={0}
                    aria-label={t('closing.amount_placeholder')}
                    placeholder={t('closing.amount_placeholder')}
                    className="w-20 shrink-0 h-8 px-2 rounded-md bg-slate-100 border border-slate-200 text-xs text-slate-700 text-right focus:outline-none focus:border-emerald-300"
                    value={newMontant}
                    onChange={e => setNewMontant(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddMovement()}
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 w-8 p-0 bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
                    onClick={handleAddMovement}
                    disabled={!newMotif.trim() || !newMontant}
                    title={t('closing.add')}
                    aria-label={t('closing.add')}
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>
              </div>

              {/* === LISTE MOUVEMENTS MANUELS === */}
              {manualMovements.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-3 py-1.5 bg-slate-50 text-caption font-bold uppercase tracking-wider text-slate-500">
                    {t('closing.manual_movements', { count: manualMovements.length })}
                  </div>
                  <div className="divide-y divide-slate-200">
                    {manualMovements.map(m => (
                      <div key={m.id} className="flex justify-between items-center px-3 py-1.5 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={cn("inline-flex items-center rounded-md px-1.5 py-0.5 text-caption font-bold shrink-0", m.type === 'ENTREE' ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white')}>
                            {m.type === 'ENTREE' ? '+' : '-'}
                          </span>
                          <div className="min-w-0">
                            <div className="text-slate-700 truncate">{m.motif}</div>
                            {'caissier' in m && typeof m.caissier === 'string' && <div className="text-caption text-slate-400 font-bold">{m.caissier}</div>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={cn("font-bold", m.type === 'ENTREE' ? 'text-emerald-600' : 'text-red-600')}>
                            {m.type === 'ENTREE' ? '+' : '-'}{formatCurrencyLocal(Math.round(m.montant))}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-5 w-5 p-0 text-red-600"
                            onClick={() => handleRemoveMovement(m.id)}
                            aria-label={t('common:remove', { defaultValue: 'Supprimer' })}
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* === TOTAL THÉORIQUE CALCULÉ === */}
              {computed && (
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl" title={t('closing.theoretical_formula')}>
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="text-caption font-black text-emerald-600/60 uppercase tracking-widest whitespace-nowrap">{t('closing.theoretical_amount')}</span>
                    <span className="text-caption text-emerald-400 font-mono truncate">{t('closing.theoretical_formula')}</span>
                  </div>
                  <span className="text-xl font-black text-emerald-600 whitespace-nowrap">{formatCurrencyLocal(Math.round(computed.totalTheorique))}</span>
                </div>
              )}

              {/* === MONTANT RÉEL === */}
              <div className="w-full">
                <label htmlFor="closing-real-amount" className="block pb-0.5">
                  <span className="text-caption font-black text-slate-500 uppercase">{t('closing.real_amount')}</span>
                </label>
                <div className="relative flex gap-2">
                  {billetageObligatoire ? (
                    <div
                      className="relative flex-1 cursor-text"
                      onClick={() => setIsBreakdownOpen(true)}
                      onFocus={() => setIsBreakdownOpen(true)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setIsBreakdownOpen(true);
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      aria-label={t('caisse:journal.closing.breakdown_open')}
                    >
                      <div
                        id="closing-real-amount"
                        aria-hidden="true"
                        className="w-full h-10 px-4 rounded-lg bg-slate-100 border border-slate-200 font-black text-xl text-center text-slate-700 focus:outline-none focus:border-emerald-300 focus:ring-2 focus:ring-emerald-100 transition-all cursor-pointer flex items-center justify-center"
                      >
                        {actualAmount ? actualAmount : (
                          <span className="text-xs font-semibold text-slate-400">
                            {t('caisse:journal.closing.breakdown_placeholder')}
                          </span>
                        )}
                      </div>
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 font-black text-slate-300 pointer-events-none">{t('currency_symbol')}</span>
                    </div>
                  ) : (
                    <div className="relative flex-1">
                      <input
                        id="closing-real-amount"
                        type="number"
                        min={0}
                        placeholder={t('caisse:journal.closing.real_amount_placeholder')}
                        className="w-full h-10 px-4 rounded-lg bg-slate-100 border border-slate-200 font-black text-xl text-center text-slate-700 focus:outline-none focus:border-emerald-300 focus:ring-2 focus:ring-emerald-100 transition-all"
                        value={actualAmount}
                        onChange={(e) => { setActualAmount(e.target.value); setBreakdown(null); setBilletage(null); }}
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 font-black text-slate-300 pointer-events-none">{t('currency_symbol')}</span>
                    </div>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-3 border-emerald-300 text-emerald-700 hover:bg-emerald-50 shrink-0"
                    onClick={() => setIsBreakdownOpen(true)}
                    title={t('caisse:journal.closing.breakdown_open')}
                    aria-label={t('caisse:journal.closing.breakdown_open')}
                  >
                    <Banknote className="size-4" />
                  </Button>
                </div>
                {!billetageObligatoire && (
                  <p className="mt-0.5 text-caption text-slate-400 font-bold">
                    {t('caisse:journal.closing.breakdown_optional_hint')}
                  </p>
                )}
                {computed && computed.gap !== null && (
                  <div className="mt-2 flex items-center justify-between px-3 py-1.5 bg-slate-100 rounded-lg">
                    <span className="text-caption font-bold text-slate-600 uppercase">{t('closing.cash_gap')}</span>
                    <span className={cn("text-xs font-black", computed.gap >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                      {computed.gap >= 0 ? '+' : ''}{formatCurrencyLocal(Math.round(computed.gap))}
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-slate-200 bg-white shrink-0 space-y-2">
          <div
            role="status"
            className={cn(
              "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-caption font-bold",
              detectedShift?.hasActiveSession || !actualAmount
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            )}
          >
            {detectedShift?.hasActiveSession || !actualAmount
              ? <AlertTriangle className="size-3.5 shrink-0" />
              : <CheckCircle2 className="size-3.5 shrink-0" />}
            <span>
              {detectedShift?.hasActiveSession
                ? t('closing.active_session_blocked')
                : !actualAmount
                  ? t('closing.real_amount_required')
                  : t('closing.ready_to_confirm')}
            </span>
          </div>
          <div className="flex gap-2">
            <Button
              className="flex-1 h-10 rounded-xl font-black shadow-md shadow-emerald-200 bg-emerald-600 hover:bg-emerald-700"
              onClick={handleCloseCaisse}
              disabled={loading || !actualAmount || detectedShift?.hasActiveSession}
            >
              {loading ? <div className="animate-spin rounded-full size-5 border-b-2 border-white" /> : t('closing.confirm')}
            </Button>
            <Button
              variant="outline"
              className="h-10 w-10 px-0 border-slate-300 shrink-0"
              onClick={() => handleImprimerCloture()}
              title={t('closing.ticket')}
              aria-label={t('closing.ticket')}
            >
              <Printer className="size-4" />
            </Button>
            <Button variant="ghost" className="h-10 px-3 font-bold text-slate-500 shrink-0" onClick={() => { setIsClosingModalOpen(false); setManualMovements([]); }}>
              {t('common:cancel')}
            </Button>
          </div>
        </div>

      {/* === SOUS-MODAL DE BILLETAGE === */}
      <CashBreakdownModal
        isOpen={isBreakdownOpen}
        onClose={() => setIsBreakdownOpen(false)}
        onConfirm={(bd) => { setActualAmount(String(bd.total)); setBreakdown(bd); setBilletage(bd as unknown as Record<string, unknown>); }}
        formatCurrency={formatCurrencyLocal}
      />
      </DialogContent>
    </Dialog>
  );
}
