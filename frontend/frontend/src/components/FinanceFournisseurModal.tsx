import { useState, useEffect, useMemo, useReducer, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCurrency, normalizeNumberInput } from '../utils/formatters';
import { formatDate } from '../utils/dateUtils';
import type { Fournisseur, PaiementFournisseur } from '../types';
import { useFinanceFournisseurs } from '../hooks/useFinanceFournisseurs';
import { useConfirm } from '../hooks/useConfirm';
import fournisseurService from '../services/fournisseurService';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from './shadcn/dialog';
import { Card } from './shadcn/card';
import { Button } from './shadcn/button';
import { Input } from './shadcn/input';
import { Label } from './shadcn/label';
import { Select } from './shadcn/select';
import { Textarea } from './shadcn/textarea';
import { Badge } from './shadcn/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './shadcn/table';
import {
  Wallet,
  FileText,
  Trash2,
  Receipt,
  Loader2,
  AlertCircle,
  CalendarClock,
} from 'lucide-react';

interface EcheanceDetaillee {
  id?: number;
  numero_facture: string;
  date_echeance: string;
  montant_total: number;
  montant_paye: number;
  montant_reste: number;
  montant_alloue?: number;
  montant_apres?: number;
}

interface FinanceFournisseurModalProps {
  isOpen: boolean;
  onClose: () => void;
  fournisseur: Fournisseur;
  onSuccess?: () => void;
  prefilledMontant?: number;
  commandeIds?: number[];
}

const modeBadgeVariant = (mode: string) => {
  switch (mode) {
    case 'ESP':
      return 'warning' as const;
    case 'CHQ':
      return 'secondary' as const;
    case 'VIR':
      return 'default' as const;
    case 'AVOIR':
      return 'destructive' as const;
    default:
      return 'ghost' as const;
  }
};

// ── Payment form reducer ──────────────────────────────────────────────────
interface PaymentFormState {
  montant: string;
  modePaiement: string;
  reference: string;
  notes: string;
}
type PaymentFormAction =
  | { type: 'SET_FIELD'; field: keyof PaymentFormState; value: string }
  | { type: 'INIT'; montant: string; notes: string }
  | { type: 'RESET' };
const initialPaymentForm: PaymentFormState = { montant: '', modePaiement: 'ESP', reference: '', notes: '' };
function paymentFormReducer(state: PaymentFormState, action: PaymentFormAction): PaymentFormState {
  switch (action.type) {
    case 'SET_FIELD': return { ...state, [action.field]: action.value };
    case 'INIT': return { montant: action.montant, modePaiement: 'ESP', reference: '', notes: action.notes };
    case 'RESET': return { ...initialPaymentForm };
    default: return state;
  }
}
// ────────────────────────────────────────────────────────────────────────────

export default function FinanceFournisseurModal({
  isOpen,
  onClose,
  fournisseur,
  onSuccess,
  prefilledMontant,
  commandeIds,
}: FinanceFournisseurModalProps) {
  const { t } = useTranslation(['providers', 'common', 'suppliers']);
  const confirm = useConfirm();
  const {
    paiements,
    loading,
    fetchPaiements,
    createPaiement,
    deletePaiement,
  } = useFinanceFournisseurs();

  const [paymentForm, dispatchPaymentForm] = useReducer(paymentFormReducer, initialPaymentForm);
  const { montant, modePaiement, reference, notes } = paymentForm;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [justPaid, setJustPaid] = useState(false);
  const [echeances, setEcheances] = useState<EcheanceDetaillee[]>([]);
  const [echeancesLoading, setEcheancesLoading] = useState(false);
  const prevIsOpenRef = useRef(false);

  useEffect(() => {
    const wasOpen = prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;

    if (isOpen && fournisseur) {
      // Refresh paiements + echeances on every dependency change
      fetchPaiements(fournisseur.id);
      setEcheancesLoading(true);
      fournisseurService.getEcheancesDetaillees(fournisseur.id)
        .then(data => setEcheances((data as EcheanceDetaillee[]) || []))
        .catch(() => setEcheances([]))
        .finally(() => setEcheancesLoading(false));

      // Only reset form + justPaid when the modal just opened (not on every re-render)
      if (!wasOpen) {
        dispatchPaymentForm({
          type: 'INIT',
          // Le champ contient le total à débourser : reste dû + précompte
          montant: prefilledMontant
            ? Math.round(
                prefilledMontant *
                  (1 + normalizeNumberInput(fournisseur?.taux_precompte ?? 0) / 100)
              ).toString()
            : '',
          notes: commandeIds && commandeIds.length > 0
            ? t('providers:finance.pointage_note', { count: commandeIds.length })
            : '',
        });
        setJustPaid(false);
      }
    }
  }, [isOpen, fournisseur, fetchPaiements, prefilledMontant, commandeIds, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!montant || isNaN(normalizeNumberInput(montant))) return;

    setIsSubmitting(true);
    try {
      const payload: Partial<PaiementFournisseur> & { commande_ids?: number[] } = {
        fournisseur: fournisseur.id,
        montant: montantNet.toFixed(0),
        mode_paiement: modePaiement as PaiementFournisseur['mode_paiement'],
        reference: reference,
        notes: notes,
      };

      if (commandeIds && commandeIds.length > 0) {
        payload.commande_ids = commandeIds;
      }

      await createPaiement(payload);
      dispatchPaymentForm({ type: 'SET_FIELD', field: 'montant', value: '0' });
      setJustPaid(true);
      if (onSuccess) onSuccess();
    } catch {
      // Error handling is done in hook
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    const confirmed = await confirm({
      title: t('common:confirmation'),
      message: t('providers:finance.delete_confirm'),
      confirmText: t('common:confirm'),
      variant: 'danger'
    });
    if (confirmed) {
      await deletePaiement(id);
      if (onSuccess) onSuccess();
    }
  };

  // Calcule la répartition d'un nouveau paiement sur les échéances existantes
  const computeDistribution = () => {
    const amount = montantNet;
    if (!amount || amount <= 0 || echeances.length === 0) return [];

    let remaining = amount;
    return echeances.map((ech) => {
      const reste = ech.montant_reste || 0;
      if (remaining <= 0 || reste <= 0) {
        return { ...ech, montant_alloue: 0, montant_apres: reste };
      }
      const alloue = Math.min(remaining, reste);
      remaining -= alloue;
      return { ...ech, montant_alloue: alloue, montant_apres: reste - alloue };
    });
  };

  const soldeRestant = Math.max(0, normalizeNumberInput(fournisseur.solde_dette || 0));
  const totalPaye = useMemo(
    () => paiements.reduce((acc, p) => acc + normalizeNumberInput(p.montant), 0),
    [paiements]
  );
  const totalDu = soldeRestant + totalPaye;

  // Le champ `montant` = total à débourser (règlement + précompte).
  // Le règlement net envoyé au backend se déduit : total / (1 + taux/100).
  const totalSaisi = normalizeNumberInput(montant);
  const tauxPrecompte = normalizeNumberInput(fournisseur.taux_precompte ?? 0);
  const montantNet =
    totalSaisi > 0 && tauxPrecompte > 0
      ? Math.round(totalSaisi / (1 + tauxPrecompte / 100))
      : totalSaisi;
  const precompte = totalSaisi > 0 && tauxPrecompte > 0 ? totalSaisi - montantNet : 0;

  const modeLabel = (mode: string) => {
    switch (mode) {
      case 'ESP':
        return t('providers:finance.modes.cash');
      case 'CHQ':
        return t('providers:finance.modes.check');
      case 'VIR':
        return t('providers:finance.modes.transfer');
      case 'AVOIR':
        return t('providers:finance.modes.credit');
      default:
        return mode;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl p-0 overflow-hidden max-h-[90vh]">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-2">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
              <Wallet className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <DialogTitle className="text-lg">{t('providers:finance.title')}</DialogTitle>
              <DialogDescription className="text-xs">{fournisseur.name}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Debt Banner */}
        <div className="px-6">
          <Card
            className="p-4 bg-transparent border-2 shadow-none flex items-center justify-between py-3"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-base-content/40" />
              <div>
                <span className="text-xs font-normal text-base-content/70 block">
                  {t('providers:details.debt_balance')} ({t('suppliers:finance.remaining_suffix')})
                </span>
                {totalPaye > 0 && totalDu > 0 && (
                  <span className="text-caption text-base-content/40">
                    {t('suppliers:finance.paid_of_due', { paid: formatCurrency(totalPaye), due: formatCurrency(totalDu) })}
                  </span>
                )}
              </div>
            </div>
            <span
              className={`text-lg font-normal font-mono ${
                soldeRestant > 0 ? 'text-red-500' : 'text-emerald-500'
              }`}
            >
              {formatCurrency(soldeRestant)}
            </span>
          </Card>
        </div>

        {/* Content */}
        <div className="flex flex-col md:flex-row max-h-[65vh] min-h-0">
          {/* Left Panel: Payment Form */}
          <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-base-200 bg-base-100 p-5 overflow-y-auto shrink-0 h-full">
            <h4 className="font-semibold text-sm mb-4 flex items-center gap-2">
              <Receipt className="h-4 w-4 text-primary" />
              {t('providers:finance.new_payment')}
            </h4>
            <form onSubmit={handleSubmit} className="space-y-4 flex flex-col h-[calc(100%-1.75rem)]">
              <div className="space-y-2">
                <Label htmlFor="montant" className="text-xs">{t('providers:finance.total_to_pay')}</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-base-content/40 font-normal text-sm">
                    {t('common:currency')}
                  </span>
                  <Input
                    id="montant"
                    type="number"
                    min="0"
                    step="0.01"
                    value={montant}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => { dispatchPaymentForm({ type: 'SET_FIELD', field: 'montant', value: e.target.value }); setJustPaid(false); }}
                    placeholder="0"
                    className={`h-9 pl-12 font-mono font-normal text-base ${
                      prefilledMontant
                        ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-800'
                        : ''
                    }`}
                    required
                  />
                </div>
                {precompte > 0 && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50/60 dark:bg-rose-950/20 dark:border-rose-900/50 px-3 py-2 space-y-1 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-base-content/60">{t('providers:finance.precompte')} ({tauxPrecompte}%)</span>
                      <span className="font-mono font-semibold text-rose-600">+{formatCurrency(precompte)}</span>
                    </div>
                    <div className="flex justify-between items-center font-normal border-t border-rose-200/60 dark:border-rose-900/40 pt-1">
                      <span>{t('providers:finance.amount')}</span>
                      <span className="font-mono">{formatCurrency(montantNet)}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="mode" className="text-xs">
                  {t('providers:finance.payment_mode')}
                </Label>
                <Select
                  id="mode"
                  className="h-9 text-xs"
                  value={modePaiement}
                  onChange={(e) => dispatchPaymentForm({ type: 'SET_FIELD', field: 'modePaiement', value: e.target.value })}
                >
                  <option value="ESP">{t('providers:finance.modes.cash')}</option>
                  <option value="CHQ">{t('providers:finance.modes.check')}</option>
                  <option value="VIR">{t('providers:finance.modes.transfer')}</option>
                  <option value="AVOIR">{t('providers:finance.modes.credit')}</option>
                  <option value="AUTRE">{t('providers:finance.modes.other')}</option>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reference" className="text-xs">
                  {t('providers:finance.reference')}
                </Label>
                <Input
                  id="reference"
                  type="text"
                  className="h-9 text-xs"
                  placeholder={t('providers:finance.reference_placeholder')}
                  value={reference}
                  onChange={(e) => dispatchPaymentForm({ type: 'SET_FIELD', field: 'reference', value: e.target.value })}
                />
              </div>

              <div className="space-y-2 flex-1 flex flex-col min-h-0">
                <Label htmlFor="notes" className="text-xs">
                  {t('providers:finance.notes')}
                </Label>
                <Textarea
                  id="notes"
                  placeholder={t('providers:finance.notes_placeholder')}
                  value={notes}
                  onChange={(e) => dispatchPaymentForm({ type: 'SET_FIELD', field: 'notes', value: e.target.value })}
                  className="flex-1 min-h-0 text-sm"
                />
              </div>

              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={isSubmitting || justPaid || !montant || normalizeNumberInput(montant) <= 0}
                className="w-full mt-auto shrink-0"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Receipt className="h-4 w-4" />}
                {justPaid ? t('providers:finance.payment_saved') : t('providers:finance.save_payment')}
              </Button>
            </form>
          </div>

          {/* Right Panel: Échéances + History */}
          <div className="flex-1 bg-base-200/30 flex flex-col overflow-hidden min-h-0">
            {/* Échéances */}
            <div className="shrink-0 border-b border-base-200">
              <div className="px-5 py-2.5 bg-base-100/60 backdrop-blur flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-base-content/60" />
                <h4 className="font-semibold text-sm text-base-content/90">
                  {t('suppliers:finance.echeancier_title', { count: echeances.length })}
                </h4>
                {montantNet > 0 && (
                  <Badge variant="success" className="px-2 py-0 text-[10px] ml-auto">
                    {t('suppliers:finance.allocation_preview')}
                  </Badge>
                )}
              </div>
              <div className="max-h-[170px] overflow-y-auto">
                {echeancesLoading ? (
                  <div className="flex justify-center items-center py-3">
                    <Loader2 className="h-5 w-5 text-primary animate-spin" />
                  </div>
                ) : echeances.length === 0 ? (
                  <div className="text-center py-2.5 text-xs text-base-content/40">
                    {t('suppliers:finance.no_pending')}
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs py-1.5">{t('suppliers:finance.col_invoice')}</TableHead>
                        <TableHead className="text-xs py-1.5 text-right">{t('suppliers:finance.col_total')}</TableHead>
                        <TableHead className="text-xs py-1.5 text-right">{t('suppliers:finance.col_paid')}</TableHead>
                        <TableHead className="text-xs py-1.5 text-right">{t('suppliers:finance.col_remaining')}</TableHead>
                        {montantNet > 0 && (
                          <TableHead className="text-xs py-1.5 text-right text-emerald-600">{t('suppliers:finance.col_allocated')}</TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {computeDistribution().map((ech) => (
                        <TableRow key={ech.id || ech.numero_facture} className={ech.montant_alloue ? 'bg-emerald-50/50' : ''}>
                          <TableCell className="py-1.5">
                            <div className="font-medium text-xs truncate max-w-[140px]" title={ech.numero_facture}>
                              {ech.numero_facture}
                            </div>
                            <div className="text-caption text-base-content/40">
                              {formatDate(ech.date_echeance)}
                            </div>
                          </TableCell>
                          <TableCell className="text-right py-1.5 font-mono text-xs">
                            {formatCurrency(ech.montant_total)}
                          </TableCell>
                          <TableCell className="text-right py-1.5 font-mono text-xs text-base-content/50">
                            {formatCurrency(ech.montant_paye)}
                          </TableCell>
                          <TableCell className="text-right py-1.5 font-mono text-xs font-medium">
                            {formatCurrency(ech.montant_reste)}
                          </TableCell>
                          {montantNet > 0 && (
                            <TableCell className="text-right py-1.5 font-mono text-xs font-normal text-emerald-600">
                              {ech.montant_alloue && ech.montant_alloue > 0 ? formatCurrency(ech.montant_alloue) : '-'}
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </div>

            {/* History */}
            <div className="flex-1 flex flex-col overflow-hidden min-h-0">
              <div className="px-5 py-2.5 border-b border-base-200 bg-base-100/60 backdrop-blur shrink-0">
                <h4 className="font-semibold text-sm text-base-content/90 flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  {t('providers:finance.history')}
                </h4>
              </div>
              <div className="flex-1 overflow-y-auto p-2 min-h-0">
                {loading ? (
                  <div className="flex justify-center items-center h-full">
                    <Loader2 className="h-8 w-8 text-primary animate-spin" />
                  </div>
                ) : paiements.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-base-content/40 gap-2 py-10">
                    <div className="h-12 w-12 rounded-2xl bg-base-200 flex items-center justify-center">
                      <FileText className="h-6 w-6 text-base-content/30" />
                    </div>
                    <p className="text-sm font-medium">
                      {t('providers:finance.no_payments')}
                    </p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">{t('providers:finance.table.date')}</TableHead>
                        <TableHead className="text-xs">{t('providers:finance.table.mode')}</TableHead>
                        <TableHead className="text-xs">{t('providers:finance.table.reference')}</TableHead>
                        <TableHead className="text-xs text-right">
                          {t('providers:finance.table.amount')}
                        </TableHead>
                        <TableHead className="text-xs text-center w-16">
                          {t('providers:finance.table.action')}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paiements.map((paiement) => (
                        <TableRow key={paiement.id}>
                          <TableCell className="font-mono text-xs py-2">
                            {formatDate(paiement.date_paiement)}
                          </TableCell>
                          <TableCell className="py-2">
                            <Badge
                              variant={modeBadgeVariant(paiement.mode_paiement)}
                              className="px-2 py-0 text-[10px]"
                            >
                              {modeLabel(paiement.mode_paiement)}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-2">
                            <div className="text-xs text-base-content/80">
                              {paiement.reference || '-'}
                            </div>
                            {paiement.notes && (
                              <div
                                className="text-caption text-base-content/40 truncate max-w-[160px]"
                                title={paiement.notes}
                              >
                                {paiement.notes}
                              </div>
                            )}
                            {paiement.commandes_liees &&
                              paiement.commandes_liees.length > 0 && (
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {paiement.commandes_liees.slice(0, 2).map((cmd) => (
                                    <Badge
                                      key={cmd}
                                      variant="ghost"
                                      className="px-2 py-0 text-[10px] font-mono text-caption"
                                    >
                                      #{cmd}
                                    </Badge>
                                  ))}
                                  {paiement.commandes_liees.length > 2 && (
                                    <Badge
                                      variant="ghost"
                                      className="px-2 py-0 text-[10px] font-mono text-caption cursor-help"
                                      title={paiement.commandes_liees.map((c) => `#${c}`).join('  ')}
                                    >
                                      +{paiement.commandes_liees.length - 2}
                                    </Badge>
                                  )}
                                </div>
                              )}
                          </TableCell>
                          <TableCell className="text-right font-normal font-mono text-xs py-2">
                            {formatCurrency(normalizeNumberInput(paiement.montant))}
                            {Number(paiement.precompte) > 0 && (
                              <div
                                className="text-[10px] font-normal text-rose-500"
                                title={t('providers:finance.precompte')}
                              >
                                +{formatCurrency(Number(paiement.precompte))} ({Number(paiement.taux_precompte)}%)
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-center py-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(paiement.id)}
                              className="text-error hover:bg-red-50 hover:text-red-600 h-8 w-8 p-0"
                              aria-label={t('common:delete')}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
