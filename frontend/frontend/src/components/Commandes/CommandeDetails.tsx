import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { m } from 'framer-motion';
import { staggerContainer, fadeInUp } from '../../lib/motion';
import { useDocumentLock } from '../../hooks/useDocumentLock';
import { LockBanner } from '../common/LockBanner';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Pencil, Pause, Play, Check, Printer, Trash2, Tag, RotateCcw, Package, Search, X, Loader2, ChevronDown, Eye, EyeOff, MoreVertical } from 'lucide-react';
import type { Commande, CommandeProduit, Fournisseur, ProduitModel } from '../../types';
import { getProduitId, getProduitObject } from '../../types/inventory';
import { dateToMMYY } from '../../utils/expiry';
import type { ReceptionGroupBy } from '../../utils/print/printHelpers';
import { formatCurrency, normalizeNumberInput } from '../../utils/formatters';
import { formatDate } from '../../utils/dateUtils';
import { Button } from '../shadcn/button';
import { Badge } from '../shadcn/badge';
import { Checkbox } from '../shadcn/checkbox';
import { Input } from '../shadcn/input';
import { LocalizedDateInput } from '../LocalizedDateInput';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../shadcn/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../shadcn/dropdown-menu';
import { cn } from '../../lib/utils';
import { usePharmacySettings } from '../../context/PharmacySettingsContext';
import { usePermissions } from '../../hooks/usePermissions';
import { EmptyState } from '../ui/EmptyState';
import api from '../../services/api';
import { gooeyToast } from 'goey-toast';
import { useQueryClient } from '@tanstack/react-query';



export interface CommandeDetailsProps {

  commande: Commande;

  fournisseurs: Fournisseur[];

  produitsList: ProduitModel[];

  executingAction: boolean;

  onBack: () => void;

  onEdit: (commande: Commande) => void;

  onMettreEnAttente: () => void;

  onCloture: () => void;

  onDelete: () => void;

  onImprimer: (fournisseurName: string, groupBy?: ReceptionGroupBy) => void;

  onAnnulerReception: () => void;

  onUpdateReceptionQty?: (item: CommandeProduit, quantityReceived: number) => void;

  onDeleteReceptionLigne?: (item: CommandeProduit) => void;

  onCreateAvoir: () => void;

  onOpenLabelsModal: () => void;

  selectedRows: Set<number>;

  toggleRowSelection: (index: number) => void;

  setSelectedRows: (rows: Set<number>) => void;

  orderTotals?: {

      totalTVA: number;

      totalTTC: number;

      totalBuyHT: number;

      totalBuyTTC: number;

      totalMarginValue: number;

      globalMargin: string;

      globalMarginPercent: string;

  };

}

function getStatusBadgeClass(us: string): string {
  switch (us) {
    case 'PREP': return 'bg-blue-50 text-blue-600 border-blue-200';
    case 'ATT': return 'bg-amber-50 text-amber-600 border-amber-200';
    case 'CLOT': return 'bg-emerald-50 text-emerald-600 border-emerald-200';
    default: return 'bg-slate-100 text-slate-500 border-slate-200';
  }
}



const CommandeDetails: React.FC<CommandeDetailsProps> = ({

  commande: selectedCommande,

  fournisseurs,

  produitsList,

  executingAction,

  onBack,

  onEdit,

  onMettreEnAttente,

  onCloture,

  onDelete,

  onImprimer,

  onAnnulerReception,

  onUpdateReceptionQty,

  onDeleteReceptionLigne,

  onCreateAvoir,

  onOpenLabelsModal,

  selectedRows,

  toggleRowSelection,

  setSelectedRows,

  orderTotals,

}) => {

  const { t } = useTranslation(['orders', 'products', 'common']);
  const { hasPerm } = usePermissions();
  // Clôture / annulation de réception → sudo can_close_commande ;
  // suppression → sudo can_delete_commande.
  const canCloseCommande = hasPerm('can_close_commande');
  const canDeleteCommande = hasPerm('can_delete_commande');
  const showSaleMargin = usePharmacySettings().settings.show_order_sale_margin !== false;

  const [searchDetailQuery, setSearchDetailQuery] = useState('');
  // Barre de synthèse (prix/marge) : préférence persistée entre les sessions.
  const [showRecapState, setShowRecapState] = useState(() => {
    try { return localStorage.getItem('commande_recap_hidden') !== '1'; } catch { return true; }
  });
  const setShowRecap = (v: boolean) => {
    setShowRecapState(v);
    try { localStorage.setItem('commande_recap_hidden', v ? '0' : '1'); } catch { /* stockage bloqué */ }
  };
  const showRecap = showRecapState;

  // Carte « Grid Info » (id, facture, fournisseur, statut…) : préférence persistée.
  const [showInfoState, setShowInfoState] = useState(() => {
    try { return localStorage.getItem('commande_info_hidden') !== '1'; } catch { return true; }
  });
  const setShowInfo = (v: boolean) => {
    setShowInfoState(v);
    try { localStorage.setItem('commande_info_hidden', v ? '0' : '1'); } catch { /* stockage bloqué */ }
  };
  const showInfo = showInfoState;

  const [detailSortKey, setDetailSortKey] = useState<'name' | 'quantity' | 'price' | null>(null);

  const [detailSortOrder, setDetailSortOrder] = useState<'asc' | 'desc'>('asc');

  const queryClient = useQueryClient();
  const lock = useDocumentLock('commande', selectedCommande.id);
  // Lecture seule si le verrou appartient à quelqu'un d'autre,
  // ou pendant la connexion (pour éviter une fenêtre d'édition non protégée)
  const isReadOnly = (lock.isLocked && !lock.isMine) || lock.status === 'connecting' || lock.status === 'idle';
  const [editingLotId, setEditingLotId] = useState<number | null>(null);
  const [editLotValues, setEditLotValues] = useState<{ lot: string; date_expiration: string; produitId?: number }>({ lot: '', date_expiration: '' });
  const [savingLot, setSavingLot] = useState(false);
  const [localProduits, setLocalProduits] = useState<typeof selectedCommande.produits>(selectedCommande.produits);
  // Resynchronise après un refetch (annulation partielle, modif de quantité…)
  useEffect(() => {
    setLocalProduits(selectedCommande.produits);
  }, [selectedCommande.produits]);

  // Édition de la quantité reçue d'une ligne clôturée (annulation partielle)
  const [editingQtyId, setEditingQtyId] = useState<number | null>(null);
  const [editQtyValue, setEditQtyValue] = useState('');

  const startQtyEdit = useCallback((p: CommandeProduit) => {
    if (p.id == null) return;
    setEditingQtyId(p.id);
    setEditQtyValue(String(p.quantity_received ?? p.quantity ?? 0));
  }, []);

  const cancelQtyEdit = useCallback(() => setEditingQtyId(null), []);

  const saveQtyEdit = useCallback((p: CommandeProduit) => {
    const qty = parseInt(editQtyValue, 10);
    if (isNaN(qty) || qty < 0) {
      gooeyToast.error(t('orders:messages.invalid_received_qty'));
      return;
    }
    setEditingQtyId(null);
    onUpdateReceptionQty?.(p, qty);
  }, [editQtyValue, onUpdateReceptionQty, t]);

  const startLotEdit = useCallback((p: CommandeProduit) => {
    setEditingLotId(p.id ?? null);
    const produitId = getProduitId(p.produit);
    setEditLotValues({
      lot: p.lot || '',
      date_expiration: p.date_expiration ? String(p.date_expiration).slice(0, 10) : '',
      produitId,
    });
  }, []);

  const cancelLotEdit = useCallback(() => setEditingLotId(null), []);

  const saveLotEdit = useCallback(async (lineId: number) => {
    setSavingLot(true);
    try {
      const payload: Record<string, string | null> = { lot: editLotValues.lot };
      payload.date_expiration = editLotValues.date_expiration || null;
      await api.patch(`commande-produits/${lineId}/correct_lot/`, payload);
      setLocalProduits(prev => (prev || []).map(p =>
        p.id === lineId ? { ...p, lot: editLotValues.lot, date_expiration: editLotValues.date_expiration || undefined } : p
      ));
      setEditingLotId(null);
      if (editLotValues.produitId) {
        queryClient.invalidateQueries({ queryKey: ['produit-lots', editLotValues.produitId] });
      }
      gooeyToast.success(t('orders:messages.lot_update_success'));
    } catch {
      gooeyToast.error(t('orders:messages.lot_update_error'));
    } finally {
      setSavingLot(false);
    }
  }, [editLotValues, queryClient, t]);



  function getStatusLabel(us: string): string {
    switch (us) {
      case 'PREP': return t('orders:status.prep', 'Préparation');
      case 'ATT': return t('orders:status.att');
      case 'CLOT': return t('orders:status.clot', 'Clôturé');
      default: return us;
    }
  }



  const displayedProduits = useMemo(() => {
    const q = searchDetailQuery.toLowerCase();
    return [...(localProduits || [])]
      .flatMap((p, originalIndex) => {
        const produitData = getProduitObject(p.produit) ?? produitsList.find(prod => prod.id === p.produit);
        const produitName = p.produit_nom || (produitData?.name || t('orders:product_table.unknown_product_id', { id: p.produit }));
        const cip = p.produit_cip || produitData?.cip1 || '-';
        const enriched = { ...p, produitName, cip, originalIndex };
        if (!searchDetailQuery) return [enriched];
        return (produitName.toLowerCase().includes(q) || cip.toLowerCase().includes(q)) ? [enriched] : [];
      })
      .sort((a, b) => {
        let comparison = 0;
        if (detailSortKey === 'name') comparison = a.produitName.localeCompare(b.produitName);
        else if (detailSortKey === 'quantity') comparison = normalizeNumberInput(a.quantity) - normalizeNumberInput(b.quantity);
        else if (detailSortKey === 'price') comparison = normalizeNumberInput(a.price) - normalizeNumberInput(b.price);
        return detailSortOrder === 'asc' ? comparison : -comparison;
      });
  }, [localProduits, searchDetailQuery, detailSortKey, detailSortOrder, produitsList, t]);

  const handlePrint = (groupBy?: ReceptionGroupBy) => {
    const fName = fournisseurs.find(f => f.id === selectedCommande.fournisseur)?.name ?? `ID: ${selectedCommande.fournisseur}`;
    onImprimer(fName, groupBy);
  };



  return (

    <m.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className="flex-1 min-h-0 flex flex-col p-4 space-y-4"
    >
      {/* Verrou pessimiste */}
      {selectedCommande.status !== 'CLOT' && (
        <LockBanner lock={lock} documentLabel={t('orders:details.lock_document_label', { id: selectedCommande.numero_facture || selectedCommande.id })} />
      )}
      {/* Header */}
      <m.div variants={fadeInUp} className="flex flex-wrap items-start gap-2 shrink-0 px-4 py-2.5">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label={t('orders:form.back_to_list')} className="size-9 text-slate-400 hover:text-slate-600">
          <ArrowLeft className="size-5" />
        </Button>

        <h2 className="text-lg font-bold text-slate-800">{t('orders:details.title', { id: selectedCommande.numero_facture || selectedCommande.id })}</h2>

        <div className="ml-auto flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={() => onEdit(selectedCommande)}
            disabled={selectedCommande.status === 'CLOT' || executingAction || isReadOnly}
          >
            <Pencil className="size-4" /> {t('orders:details.edit')}
          </Button>

          <Button
            variant={selectedCommande.status === 'ATT' ? 'default' : 'outline'}
            size="sm"
            className={cn(
              "gap-1",
              selectedCommande.status === 'ATT' ? 'bg-blue-600 hover:bg-blue-700' : 'border-amber-300 text-amber-700 hover:bg-amber-50'
            )}
            onClick={onMettreEnAttente}
            disabled={selectedCommande.status === 'CLOT' || executingAction || isReadOnly}
          >
            {executingAction ? <Loader2 className="size-4 animate-spin text-white" /> : (selectedCommande.status === 'ATT' ? <><Play className="size-4" /> {t('orders:details.resume')}</> : <><Pause className="size-4" /> {t('orders:details.suspend')}</>)}
          </Button>

          {canCloseCommande && (
            <Button
              size="sm"
              className="gap-1 bg-emerald-600 hover:bg-emerald-700"
              onClick={onCloture}
              disabled={selectedCommande.status === 'CLOT' || executingAction || isReadOnly}
            >
              {executingAction ? <Loader2 className="size-4 animate-spin text-white" /> : <><Check className="size-4" /> {t('orders:details.close')}</>}
            </Button>
          )}

          <Button
            size="sm"
            variant="default"
            className="gap-1 bg-violet-600 hover:bg-violet-700"
            onClick={onOpenLabelsModal}
            disabled={selectedCommande.status !== 'CLOT' || executingAction}
            title={selectedCommande.status !== 'CLOT' ? t('orders:details.labels_clot_only') : ''}
          >
            <Tag className="size-4" /> {t('orders:details.labels')}
          </Button>

          {canDeleteCommande && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1 border-red-200 text-red-600 hover:bg-red-50"
              onClick={onDelete}
              disabled={selectedCommande.status === 'CLOT' || executingAction || isReadOnly}
            >
              {executingAction ? <Loader2 className="size-4 animate-spin text-slate-600" /> : <><Trash2 className="size-4" /> {t('orders:details.delete')}</>}
            </Button>
          )}

          <div className="flex">
            <Button
              variant="outline"
              size="sm"
              className="gap-1 rounded-r-none"
              onClick={() => handlePrint()}
              disabled={selectedCommande.status !== 'CLOT' || executingAction}
            >
              {executingAction ? <Loader2 className="size-4 animate-spin text-slate-600" /> : <><Printer className="size-4" /> {t('orders:details.print_receipt')}</>}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-l-none border-l-0 px-1.5"
                  disabled={selectedCommande.status !== 'CLOT' || executingAction}
                  title={t('orders:details.print_group_title')}
                >
                  <ChevronDown className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <div className="px-2 py-1.5 text-xs uppercase text-slate-400 font-semibold">{t('orders:details.print_group_title')}</div>
                <DropdownMenuItem onClick={() => handlePrint('none')}>{t('orders:details.print_group_order')}</DropdownMenuItem>
                <DropdownMenuItem onClick={() => handlePrint('alpha')}>{t('orders:details.print_group_alpha')}</DropdownMenuItem>
                <DropdownMenuItem onClick={() => handlePrint('rayon')}>{t('orders:details.print_group_rayon')}</DropdownMenuItem>
                <DropdownMenuItem onClick={() => handlePrint('forme')}>{t('orders:details.print_group_forme')}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {canCloseCommande && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1 border-amber-200 text-amber-600 hover:bg-amber-50"
              onClick={onAnnulerReception}
              disabled={selectedCommande.status !== 'CLOT' || executingAction}
              title={selectedCommande.status !== 'CLOT' ? t('orders:details.labels_clot_only') : t('orders:details.cancel_reception')}
            >
              {executingAction ? <Loader2 className="size-4 animate-spin text-slate-600" /> : <><RotateCcw className="size-4" /> {selectedRows.size > 0 ? `${t('orders:details.cancel_reception')} (${selectedRows.size})` : t('orders:details.cancel_reception')}</>}
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1 border-amber-200 text-amber-600 hover:bg-amber-50"
            onClick={onCreateAvoir}
            disabled={selectedCommande.status !== 'CLOT' || executingAction}
            title={selectedCommande.status !== 'CLOT' ? t('orders:details.labels_clot_only') : t('orders:details.return')}
          >
            <RotateCcw className="size-4" />
            {selectedRows.size > 0 ? `${t('orders:details.return')} (${selectedRows.size})` : t('orders:details.return')}
          </Button>
        </div>
      </m.div>



      {/* Grid Info — repliable : fine barre quand masquée */}
      <m.div variants={fadeInUp} className={cn(
        "bg-white rounded-lg border border-slate-200 shadow-sm shrink-0",
        showInfo ? "relative grid grid-cols-2 md:grid-cols-4 gap-2 px-3 py-2" : "flex items-center px-3 py-1"
      )}>
        {!showInfo ? (
          <button
            type="button"
            onClick={() => setShowInfo(true)}
            className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-slate-600 transition-colors"
          >
            <Eye className="size-4" />
            {t('orders:details.info.show')}
          </button>
        ) : (
          <>
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t('orders:details.id')}</div>
              <div className="text-sm font-semibold text-slate-800">{selectedCommande.id}</div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t('orders:details.invoice')}</div>
              <div className="text-sm font-semibold text-slate-800">{selectedCommande.numero_facture || 'N/A'}</div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t('orders:details.provider')}</div>
              <div className="text-sm font-semibold text-slate-800">{fournisseurs.find(f => f.id === selectedCommande.fournisseur)?.name ?? `ID: ${selectedCommande.fournisseur}`}</div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t('orders:details.date')}</div>
              <div className="text-sm font-semibold text-slate-800">{formatDate(selectedCommande.date)}</div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t('orders:details.status')}</div>
              <div>
                <Badge variant="outline" className={cn("text-xs font-semibold uppercase tracking-wider", getStatusBadgeClass(selectedCommande.status))}>
                  {getStatusLabel(selectedCommande.status)}
                </Badge>
              </div>
            </div>
            {selectedCommande.status === 'CLOT' && selectedCommande.closed_by_name && (
              <div>
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t('orders:details.closed_by')}</div>
                <div className="text-sm font-semibold text-slate-800">{selectedCommande.closed_by_name}</div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowInfo(false)}
              title={t('orders:details.info.hide')}
              className="absolute top-1 right-1 p-1 rounded-lg text-slate-300 hover:text-slate-500 hover:bg-slate-100 transition-colors"
            >
              <EyeOff className="size-4" />
            </button>
          </>
        )}
      </m.div>



      {/* Barre de synthèse horizontale — repliée : fine barre pour gagner de la place */}
      <m.div variants={fadeInUp} className={cn(
        "mt-2 flex shrink-0 bg-white rounded-xl border border-slate-200 shadow-sm",
        showRecap ? "flex-wrap justify-between items-end gap-4 p-3" : "items-center px-3 py-1"
      )}>
        {!showRecap ? (
          <button
            type="button"
            onClick={() => setShowRecap(true)}
            className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-slate-600 transition-colors"
          >
            <Eye className="size-4" />
            {t('orders:details.recap.show')}
          </button>
        ) : (
        <div className="flex flex-wrap gap-3 items-center flex-1">
          {/* PRIX A HT */}
          <div className="flex flex-col items-end">
            <span className="text-xs uppercase font-bold text-slate-400 -mb-1">{t('orders:details.recap.buy_ht')}</span>
            <span className="text-sm font-bold text-slate-700">{formatCurrency(orderTotals?.totalBuyHT || 0)}</span>
          </div>
          {/* TVA A */}
          <div className="flex flex-col items-end border-l pl-3 border-slate-200">
            <span className="text-xs uppercase font-bold text-slate-400 -mb-1">{t('orders:details.recap.buy_vat')}</span>
            <span className="text-sm font-bold text-slate-500">{formatCurrency((orderTotals?.totalBuyTTC || 0) - (orderTotals?.totalBuyHT || 0))}</span>
          </div>
          {/* PRIX A TTC */}
          <div className="flex flex-col items-end border-l pl-3 border-slate-200">
            <span className="text-xs uppercase font-bold text-slate-400 -mb-1">{t('orders:details.recap.buy_ttc')}</span>
            <span className="text-lg font-black leading-none text-slate-800">{formatCurrency(orderTotals?.totalBuyTTC || 0)}</span>
          </div>
          {showSaleMargin && (
            <>
              {/* PRIX V TTC */}
              <div className="flex flex-col items-end border-l pl-3 border-slate-200">
                <span className="text-xs uppercase font-bold text-emerald-600 -mb-1">{t('orders:details.recap.sell_ttc')}</span>
                <span className={cn("text-lg font-black leading-none", Number(orderTotals?.globalMargin || 0) >= 1.34 ? 'text-emerald-600' : 'text-amber-600')}>{formatCurrency(orderTotals?.totalTTC || 0)}</span>
              </div>
              {/* MARGE */}
              <div className="flex flex-col items-end border-l pl-3 border-slate-200">
                <span className="text-xs uppercase font-bold text-slate-400 -mb-1">{t('orders:details.recap.margin')}</span>
                <span className={cn("text-sm font-bold", Number(orderTotals?.globalMargin || 0) >= 1.34 ? 'text-emerald-600' : 'text-amber-600')}>{formatCurrency(orderTotals?.totalMarginValue || 0)}</span>
              </div>
            </>
          )}
          {/* COEFF */}
          <div className="flex flex-col items-end border-l pl-3 border-slate-200">
            <span className="text-xs uppercase font-bold text-slate-400 -mb-1">{t('orders:details.recap.coeff')}</span>
            <div className="flex items-baseline gap-1">
              <span className={cn("text-sm font-bold", Number(orderTotals?.globalMargin || 0) >= 1.34 ? 'text-emerald-600' : 'text-amber-600')}>x{orderTotals?.globalMargin || '1.00'}</span>
              <span className={cn("text-label font-semibold", Number(orderTotals?.globalMargin || 0) >= 1.34 ? 'text-emerald-500' : 'text-amber-500')}>({orderTotals?.globalMarginPercent || '0.00'}%)</span>
            </div>
          </div>
          {/* PRÉCOMPTE */}
          {Number(selectedCommande.precompte) > 0 && (
            <div className="flex flex-col items-end border-l pl-3 border-slate-200">
              <span className="text-xs uppercase font-bold text-rose-500 -mb-1">{t('orders:details.recap.precompte')} ({selectedCommande.taux_precompte}%)</span>
              <span className="text-sm font-bold text-rose-600">{formatCurrency(Number(selectedCommande.precompte) || 0)}</span>
            </div>
          )}
        </div>
        )}
        {showRecap && (
          <button
            type="button"
            onClick={() => setShowRecap(false)}
            title={t('orders:details.recap.hide')}
            className="shrink-0 p-1 rounded-lg text-slate-300 hover:text-slate-500 hover:bg-slate-100 transition-colors"
          >
            <EyeOff className="size-4" />
          </button>
        )}
      </m.div>



      {/* Récapitulatif UG */}
      {(() => {
        const totalUG = (selectedCommande.produits || []).reduce((sum, p) => sum + normalizeNumberInput(p.unites_gratuites || 0), 0);
        if (totalUG > 0) {
          return (
            <m.div variants={fadeInUp} className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-full bg-emerald-100 flex items-center justify-center">
                  <span className="text-emerald-700 font-bold text-sm">{t('orders:product_table.headers.ug')}</span>
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-emerald-700 text-sm">{t('orders:details.ug_title')}</h4>
                  <p className="text-xs text-slate-600">
                    {t('orders:details.ug_message', { count: totalUG })}
                  </p>
                </div>
              </div>
            </m.div>
          );
        }
        return null;
      })()}

      {/* Liste des produits (Read Only) */}
      <m.div variants={fadeInUp} className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden flex flex-col flex-1 min-h-0">
        <div className="p-3 border-b border-slate-200 flex justify-between items-center gap-4 bg-slate-50 shrink-0">
          <div className="flex items-center gap-2">
            <Package className="size-4 text-slate-500" />
            <h3 className="font-semibold text-sm text-slate-700">{t('orders:details.products_list', 'Produits de la commande')}</h3>
            <Badge variant="secondary" className="text-xs">{selectedCommande.produits?.length || 0}</Badge>
          </div>
          {selectedCommande.produits && selectedCommande.produits.length > 0 && (
            <div className="relative">
              <Input
                type="text"
                placeholder={t('orders:product_table.search_placeholder')}
                aria-label={t('orders:product_table.search_placeholder')}
                className="w-full sm:w-64 pl-8 h-9"
                value={searchDetailQuery}
                onChange={(e) => setSearchDetailQuery(e.target.value)}
              />
              <Search className="size-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              {searchDetailQuery && (
                <button type="button" aria-label={t('orders:list.clear_search')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" onClick={() => setSearchDetailQuery('')}>
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        <div className="overflow-auto flex-1 bg-white">
          {(!selectedCommande.produits || selectedCommande.produits.length === 0) ? (
            <EmptyState
              className="py-12"
              icon={<Package className="size-8" aria-hidden="true" />}
              title={t('orders:details.empty_products')}
            />
          ) : (
            <Table className="table-fixed">
              <TableHeader className="bg-slate-50">
                <TableRow className="hover:bg-slate-50">
                  <TableHead className="w-12 px-3 py-2 text-center">
                    <Checkbox
                      checked={selectedRows.size === selectedCommande.produits.length && selectedCommande.produits.length > 0}
                      aria-label={t('common:maintenance.select_all')}
                      onCheckedChange={() => {
                        if (selectedRows.size === selectedCommande.produits.length) {
                          setSelectedRows(new Set());
                        } else {
                          setSelectedRows(new Set(selectedCommande.produits.map((_, i) => i)));
                        }
                      }}
                    />
                  </TableHead>
                  <TableHead className="w-[28%] px-3 py-2 whitespace-nowrap text-left text-sm font-semibold uppercase tracking-wide text-slate-500 cursor-pointer hover:text-emerald-600 transition-colors" onClick={() => { if (detailSortKey === 'name') { setDetailSortOrder(detailSortOrder === 'asc' ? 'desc' : 'asc'); } else { setDetailSortKey('name'); setDetailSortOrder('asc'); } }} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (detailSortKey === 'name') { setDetailSortOrder(detailSortOrder === 'asc' ? 'desc' : 'asc'); } else { setDetailSortKey('name'); setDetailSortOrder('asc'); } } }}>
                    {t('orders:product_table.headers.product')} {detailSortKey === 'name' && (detailSortOrder === 'asc' ? '↑' : '↓')}
                  </TableHead>
                  <TableHead className="w-28 px-3 py-2 whitespace-nowrap text-left text-sm font-semibold uppercase tracking-wide text-slate-500">{t('orders:product_table.headers.cip')}</TableHead>
                  <TableHead className="w-16 px-3 py-2 whitespace-nowrap text-center text-sm font-semibold uppercase tracking-wide text-slate-500">{t('products:table.stock')}</TableHead>
                  <TableHead className="w-20 px-3 py-2 whitespace-nowrap text-center text-sm font-semibold uppercase tracking-wide text-slate-500">{t('orders:product_table.headers.rotation')}</TableHead>
                  <TableHead className="w-20 px-3 py-2 whitespace-nowrap text-right text-sm font-semibold uppercase tracking-wide text-slate-500 cursor-pointer hover:text-emerald-600 transition-colors" onClick={() => { if (detailSortKey === 'quantity') { setDetailSortOrder(detailSortOrder === 'asc' ? 'desc' : 'asc'); } else { setDetailSortKey('quantity'); setDetailSortOrder('desc'); } }} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (detailSortKey === 'quantity') { setDetailSortOrder(detailSortOrder === 'asc' ? 'desc' : 'asc'); } else { setDetailSortKey('quantity'); setDetailSortOrder('desc'); } } }}>
                    {t('orders:product_table.headers.qty')} {detailSortKey === 'quantity' && (detailSortOrder === 'asc' ? '↑' : '↓')}

                  </TableHead>

                  <TableHead className="w-16 px-3 py-2 whitespace-nowrap text-center text-sm font-semibold uppercase tracking-wide text-slate-500 bg-emerald-50">{t('orders:product_table.headers.ug')}</TableHead>
                  <TableHead className="w-24 px-3 py-2 whitespace-nowrap text-right text-sm font-semibold uppercase tracking-wide text-slate-500 cursor-pointer hover:text-emerald-600 transition-colors" onClick={() => { if (detailSortKey === 'price') { setDetailSortOrder(detailSortOrder === 'asc' ? 'desc' : 'asc'); } else { setDetailSortKey('price'); setDetailSortOrder('desc'); } }} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (detailSortKey === 'price') { setDetailSortOrder(detailSortOrder === 'asc' ? 'desc' : 'asc'); } else { setDetailSortKey('price'); setDetailSortOrder('desc'); } } }}>
                    {t('orders:details.price_unit')} {detailSortKey === 'price' && (detailSortOrder === 'asc' ? '↑' : '↓')}
                  </TableHead>
                  <TableHead className="w-28 px-3 py-2 whitespace-nowrap text-left text-sm font-semibold uppercase tracking-wide text-slate-500">{t('orders:product_table.headers.lot')}</TableHead>
                  <TableHead className="w-28 px-3 py-2 whitespace-nowrap text-left text-sm font-semibold uppercase tracking-wide text-slate-500">{t('orders:product_table.headers.exp_date')}</TableHead>
                  <TableHead className="w-24 px-3 py-2 whitespace-nowrap text-right text-sm font-semibold uppercase tracking-wide text-slate-500">{t('orders:product_table.total_ht')}</TableHead>
                  {selectedCommande.status === 'CLOT' && <TableHead className="w-20"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody className="bg-white divide-y divide-slate-200">

                {displayedProduits.map((p) => {

                    const produitData = getProduitObject(p.produit) ?? produitsList.find(prod => prod.id === p.produit);

                    const stock = produitData?.stock ?? (p.produit_stock ?? '-');

                    const stockNum = typeof stock === 'number' ? stock : 0;

                    const rotation = produitData?.rotation_moyenne ?? p.produit_rotation_moyenne;

                    const rotationDisplay = rotation ? normalizeNumberInput(String(rotation)).toFixed(1) : '-';

                    const isDeleted = p.produit === null;

                    return (
                      <TableRow key={p.id} className="hover:bg-slate-50 transition-colors border-b border-slate-100" onClick={() => toggleRowSelection(p.originalIndex)} role="checkbox" aria-checked={selectedRows.has(p.originalIndex)} tabIndex={0} onKeyDown={(e) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleRowSelection(p.originalIndex); } }}>
                        <TableCell className="px-3 py-2">
                          <Checkbox
                            checked={selectedRows.has(p.originalIndex)}
                            onCheckedChange={() => toggleRowSelection(p.originalIndex)}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={p.produitName}
                          />
                        </TableCell>
                        <TableCell className={cn("px-3 py-2 text-sm font-medium", isDeleted ? 'italic text-slate-400' : 'text-slate-800')}>
                          <div className="truncate" title={p.produitName}>
                            {p.produitName}
                            {isDeleted && <span className="text-xs ml-2 text-slate-400">({t('products:us.deleted')})</span>}
                          </div>
                        </TableCell>
                        <TableCell className="px-3 py-2 font-mono text-label text-slate-500">{p.cip}</TableCell>
                        <TableCell className="px-3 py-2 text-center">
                          <span className={cn("font-mono text-sm", stockNum === 0 ? 'text-red-500 font-semibold' : stockNum < 0 ? 'text-red-500' : 'text-emerald-600')}>{stock}</span>
                        </TableCell>
                        <TableCell className="px-3 py-2 text-center font-mono text-sm text-slate-400">{rotationDisplay}</TableCell>
                        <TableCell className="px-3 py-2 text-right font-semibold text-slate-800" onClick={e => e.stopPropagation()}>
                          {editingQtyId === p.id ? (
                            <Input
                              type="number"
                              min={0}
                              className="w-20 ml-auto font-mono text-label h-7 text-right"
                              aria-label={t('orders:details.received_qty')}
                              value={editQtyValue}
                              onChange={e => setEditQtyValue(e.target.value)}
                              onKeyDown={e => { if (e.key === 'Enter') saveQtyEdit(p); if (e.key === 'Escape') cancelQtyEdit(); }}
                              autoFocus
                            />
                          ) : (
                            <>
                              {p.quantity_received ?? p.quantity}
                              {selectedCommande.status === 'CLOT' && p.quantity_received != null && p.quantity_received !== p.quantity && (
                                <span className="text-label font-normal text-slate-400"> /{p.quantity}</span>
                              )}
                            </>
                          )}
                        </TableCell>
                        <TableCell className="px-3 py-2 text-center bg-emerald-50">
                          <span className={cn("font-semibold text-sm", (p.unites_gratuites || 0) > 0 ? 'text-emerald-600' : 'text-slate-400')}>{p.unites_gratuites || 0}</span>
                        </TableCell>
                        <TableCell className="px-3 py-2 text-right font-mono text-sm text-slate-600">{formatCurrency(normalizeNumberInput(p.price))}</TableCell>
                        <TableCell className="px-3 py-2 text-label font-mono text-slate-500" onClick={e => e.stopPropagation()}>
                          {editingLotId === p.id ? (
                            <Input
                              type="text"
                              className="w-24 font-mono text-label h-7"
                              aria-label={t('orders:product_table.headers.lot')}
                              value={editLotValues.lot}
                              onChange={e => setEditLotValues(v => ({ ...v, lot: e.target.value }))}
                              autoFocus
                            />
                          ) : p.lot || '-'}
                        </TableCell>
                        <TableCell className="px-3 py-2 text-label text-slate-400" onClick={e => e.stopPropagation()}>
                          {editingLotId === p.id ? (
                            <LocalizedDateInput
                              className="w-32 text-label h-7"
                              aria-label={t('orders:product_table.headers.exp_date')}
                              value={editLotValues.date_expiration}
                              onChange={e => setEditLotValues(v => ({ ...v, date_expiration: e.target.value }))}
                            />
                          ) : dateToMMYY(p.date_expiration)}
                        </TableCell>
                        <TableCell className="px-3 py-2 text-right font-semibold text-emerald-600">{formatCurrency(normalizeNumberInput(p.quantity) * normalizeNumberInput(p.price))}</TableCell>
                        {selectedCommande.status === 'CLOT' && (
                          <TableCell className="px-2 py-2 text-center" onClick={e => e.stopPropagation()}>
                            {editingLotId === p.id ? (
                              <div className="flex items-center gap-1">
                                <Button variant="ghost" size="sm" className="h-6 px-1 text-emerald-600 hover:text-emerald-800" onClick={() => { if (p.id != null) saveLotEdit(p.id); }} disabled={savingLot} title={t('common:save')} aria-label={t('common:save')}>
                                  <Check className="size-3.5" />
                                </Button>
                                <Button variant="ghost" size="sm" className="h-6 px-1 text-slate-400 hover:text-slate-600" onClick={cancelLotEdit} disabled={savingLot} title={t('common:cancel')} aria-label={t('common:cancel')}>
                                  <X className="size-3.5" />
                                </Button>
                              </div>
                            ) : editingQtyId === p.id ? (
                              <div className="flex items-center gap-1">
                                <Button variant="ghost" size="sm" className="h-6 px-1 text-emerald-600 hover:text-emerald-800" onClick={() => saveQtyEdit(p)} disabled={executingAction} title={t('common:save')} aria-label={t('common:save')}>
                                  <Check className="size-3.5" />
                                </Button>
                                <Button variant="ghost" size="sm" className="h-6 px-1 text-slate-400 hover:text-slate-600" onClick={cancelQtyEdit} disabled={executingAction} title={t('common:cancel')} aria-label={t('common:cancel')}>
                                  <X className="size-3.5" />
                                </Button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-0.5">
                                <Button variant="ghost" size="sm" className="h-6 px-1 text-slate-300 hover:text-blue-500" onClick={() => startLotEdit(p)} title={t('orders:details.correct_lot_expiry')} aria-label={t('orders:details.correct_lot_expiry')}>
                                  <Pencil className="size-3" />
                                </Button>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="sm" className="h-6 px-1 text-slate-300 hover:text-slate-600" title={t('orders:details.line_actions')} aria-label={t('orders:details.line_actions')}>
                                      <MoreVertical className="size-3.5" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => startQtyEdit(p)} disabled={!onUpdateReceptionQty || executingAction || !canCloseCommande}>
                                      <Pencil className="size-3.5 mr-2" /> {t('orders:details.edit_received_qty')}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => onDeleteReceptionLigne?.(p)}
                                      disabled={!onDeleteReceptionLigne || executingAction || !canCloseCommande}
                                      className="text-red-600 focus:text-red-600"
                                    >
                                      <Trash2 className="size-3.5 mr-2" /> {t('orders:details.delete_received_line')}
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    );

                  })}

              </TableBody>

            </Table>

          )}

        </div>

      </m.div>

    </m.div>

  );

};



export default CommandeDetails;

