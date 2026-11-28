import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type ProduitModel, type StockLot, STOCK_ADJUSTMENT_REASONS } from '../../../types';
import { BarChart3, Package } from 'lucide-react';
import api from '../../../services/api';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter
} from '../../shadcn/dialog';
import { Button } from '../../shadcn/button';
import { Input } from '../../shadcn/input';
import { LocalizedDateInput } from '../../LocalizedDateInput';
import { Select } from '../../shadcn/select';
import { logger } from '../../../utils/logger'

interface AdjustFormType {
  new_quantity: string;
  new_reserve_quantity: string;
  reason_type: string;
  stock_lot_id: string;
  new_lot_number: string;
  new_lot_expiration: string;
}

interface StockAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  selectedProduit: ProduitModel | null;
  form: AdjustFormType;
  setForm: (form: (prev: AdjustFormType) => AdjustFormType) => void;
  isSubmitting?: boolean;
}

export const StockAdjustmentModal: React.FC<StockAdjustmentModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  selectedProduit,
  form,
  setForm,
  isSubmitting = false
}) => {
  const { t } = useTranslation(['products', 'common']);
  const [dynamicReasons, setDynamicReasons] = useState<{ value: string; label: string }[]>([]);
  const [lots, setLots] = useState<StockLot[]>([]);
  const [_loadingLots, setLoadingLots] = useState(false);
  // Mode de saisie : valeur absolue (comportement historique) ou écart ± (delta)
  const [inputMode, setInputMode] = useState<'absolute' | 'delta'>('absolute');
  const [shelfDelta, setShelfDelta] = useState('');
  const [reserveDelta, setReserveDelta] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setInputMode('absolute');
      setShelfDelta('');
      setReserveDelta('');
    }
  }, [isOpen]);

  useEffect(() => {
    const fetchReasons = async () => {
      try {
        const res = await api.get('configuration-options/?type=STOCK_ADJ&is_active=true');
        const data = res.data.results || res.data;
        if (Array.isArray(data)) {
          const custom = data.map((opt: { code: string; label: string }) => ({
            value: opt.code,
            label: opt.label
          }));
          setDynamicReasons(custom);
        }
      } catch (err) {
        logger.error("Error fetching adjustment reasons:", err);
      }
    };
    if (isOpen) fetchReasons();
  }, [isOpen]);

  useEffect(() => {
    const fetchLots = async () => {
      if (!selectedProduit?.id) { setLots([]); return; }
      setLoadingLots(true);
      try {
        const res = await api.get(`produits/${selectedProduit.id}/`, { params: { include_lots: true } });
        const productData = res.data;
        const rawLots = productData.stock_lots || [];
        const activeLots = rawLots.filter((lot: StockLot) =>
          (lot.quantity_remaining > 0) || (lot.quantity_reserved ?? 0) > 0
        );
        setLots(activeLots);
      } catch {
        setLots([]);
      } finally {
        setLoadingLots(false);
      }
    };
    if (isOpen && selectedProduit) fetchLots();
    else setLots([]);
  }, [isOpen, selectedProduit]);

  const allReasons = [...STOCK_ADJUSTMENT_REASONS, ...dynamicReasons];

  const selectedLot = lots.find(l => String(l.id) === form.stock_lot_id);
  const lotRayonQty = selectedLot?.quantity_remaining ?? 0;
  const lotReserveQty = selectedLot?.quantity_reserved ?? 0;

  // Mode delta : l'utilisateur saisit un écart, on calcule la valeur absolue
  // qui sera envoyée au backend (payload inchangé : toujours une valeur absolue)
  const applyDelta = (current: number, deltaStr: string, field: 'new_quantity' | 'new_reserve_quantity') => {
    const delta = parseInt(deltaStr, 10);
    const result = Number.isFinite(delta) ? current + delta : NaN;
    setForm((prev) => ({ ...prev, [field]: Number.isFinite(result) && result >= 0 ? String(result) : '' }));
  };

  const shelfDeltaNum = parseInt(shelfDelta, 10);
  const shelfDeltaResult = Number.isFinite(shelfDeltaNum) ? (selectedProduit?.stock ?? 0) + shelfDeltaNum : null;
  const reserveDeltaNum = parseInt(reserveDelta, 10);
  const reserveDeltaResult = Number.isFinite(reserveDeltaNum) ? (selectedProduit?.stock_reserve ?? 0) + reserveDeltaNum : null;
  const deltaInvalid = inputMode === 'delta' && (
    shelfDeltaResult === null || shelfDeltaResult < 0 ||
    (Boolean(selectedProduit?.has_reserve_storage) && (reserveDeltaResult === null || reserveDeltaResult < 0))
  );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md max-h-[90vh]" aria-labelledby="stock-adjust-title">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-50 rounded-lg">
              <BarChart3 className="size-5 text-amber-600" />
            </div>
            <div>
              <DialogTitle id="stock-adjust-title">{t('products:adjustment.title')}</DialogTitle>
              <DialogDescription>{selectedProduit?.name}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form className="space-y-4" onSubmit={onSubmit}>
          {/* Current stock display */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-slate-50 rounded-xl border border-slate-200 p-3 text-center">
              <span className="text-caption font-semibold text-slate-500 uppercase tracking-wider">
                {selectedProduit?.has_reserve_storage ? t('products:adjustment.shelf') : t('products:adjustment.current_stock')}
              </span>
              <div className="text-2xl font-bold text-slate-800">{selectedProduit?.stock ?? 0}</div>
            </div>
            {selectedProduit?.has_reserve_storage && (
              <div className="bg-indigo-50 rounded-xl border border-indigo-100 p-3 text-center">
                <span className="text-caption font-semibold text-indigo-500 uppercase tracking-wider">{t('products:adjustment.reserve')}</span>
                <div className="text-2xl font-bold text-indigo-700">{selectedProduit?.stock_reserve ?? 0}</div>
              </div>
            )}
          </div>

          {/* Lot selector or creation */}
          {selectedProduit?.use_lot_management && (
            <div className="space-y-3">
              {/* Toggle between existing and new lot */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, new_lot_number: '', new_lot_expiration: '', stock_lot_id: '' }))}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    !form.new_lot_number ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {t('products:adjustment.existing_lot')}
                </button>
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, new_lot_number: ' ', stock_lot_id: '' }))}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    form.new_lot_number ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {t('products:adjustment.create_new_lot')}
                </button>
              </div>

              {/* Existing lot selector */}
              {!form.new_lot_number && lots.length > 0 && (
                <div className="w-full">
                <label htmlFor="stock-adjust-lot" className="block text-caption font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  {t('products:adjustment.lot_concerned')}
                </label>
                <Select
                  id="stock-adjust-lot"
                  aria-label={t('products:adjustment.lot_concerned')}
                  value={form.stock_lot_id || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, stock_lot_id: e.target.value }))}
                >
                  <option value="">{t('products:adjustment.all_lots')}</option>
                  {lots.map(lot => (
                    <option key={lot.id} value={lot.id}>
                      {lot.lot || t('products:adjustment.lot_fallback', { id: lot.id })} — {t('products:adjustment.lot_quantities_short', { shelf: lot.quantity_remaining, reserve: lot.quantity_reserved ?? 0 })}
                      {lot.date_expiration ? ` · ${t('common:exp')}: ${lot.date_expiration}` : ''}
                    </option>
                  ))}
                </Select>
                </div>
              )}

              {/* New lot fields */}
              {form.new_lot_number && (
                <div className="space-y-3 p-3 bg-emerald-50/50 border border-emerald-100 rounded-xl">
                  <label htmlFor="stock-adjust-new-lot" className="block text-caption font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    {t('products:adjustment.lot_number')}
                  </label>
                  <Input
                    id="stock-adjust-new-lot"
                    type="text"
                    maxLength={20}
                    value={form.new_lot_number?.trim() === '' ? '' : form.new_lot_number}
                    onChange={(e) => setForm((prev) => ({ ...prev, new_lot_number: e.target.value }))}
                    placeholder={t('products:adjustment.lot_placeholder')}
                    required
                  />
                  <div>
                    <label htmlFor="stock-adjust-new-lot-expiry" className="block text-caption font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      {t('products:adjustment.expiry_date')}
                    </label>
                    <LocalizedDateInput
                      id="stock-adjust-new-lot-expiry"
                      value={form.new_lot_expiration || ''}
                      onChange={(e) => setForm((prev) => ({ ...prev, new_lot_expiration: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Lot info badge */}
          {selectedLot && (
            <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-100 rounded-lg text-xs text-blue-700">
              <Package className="size-4 shrink-0" />
              <span>
                Lot <strong>{selectedLot.lot || `#${selectedLot.id}`}</strong> —{' '}
                {t('products:adjustment.lot_quantities', { shelf: lotRayonQty, reserve: lotReserveQty })}
              </span>
            </div>
          )}

          {/* Input mode toggle: absolute value vs delta */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setInputMode('absolute'); setShelfDelta(''); setReserveDelta(''); }}
              aria-pressed={inputMode === 'absolute'}
              className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                inputMode === 'absolute' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t('products:adjustment.mode_absolute')}
            </button>
            <button
              type="button"
              onClick={() => { setInputMode('delta'); setShelfDelta(''); setReserveDelta(''); setForm((prev) => ({ ...prev, new_quantity: '', new_reserve_quantity: '' })); }}
              aria-pressed={inputMode === 'delta'}
              className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                inputMode === 'delta' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t('products:adjustment.mode_delta')}
            </button>
          </div>

          {inputMode === 'absolute' ? (
            <>
              {/* New shelf quantity (absolute) */}
              <label htmlFor="stock-adjust-new-qty" className="block text-caption font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                {selectedProduit?.has_reserve_storage ? t('products:adjustment.new_shelf_stock') : t('products:adjustment.new_quantity')}
              </label>
              <Input
                id="stock-adjust-new-qty"
                type="number"
                value={form.new_quantity}
                onChange={(e) => setForm((prev) => ({ ...prev, new_quantity: e.target.value }))}
                required
                min={0}
                className="text-center text-xl font-bold h-12"
              />
              {form.new_quantity && selectedProduit && (
                <div className="text-center -mt-2">
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold ${
                    parseInt(form.new_quantity) > (selectedProduit.stock || 0) ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                    parseInt(form.new_quantity) < (selectedProduit.stock || 0) ? 'bg-red-50 text-red-700 border border-red-100' :
                    'bg-slate-100 text-slate-500 border border-slate-200'
                  }`}>
                    {t('products:adjustment.difference')} {parseInt(form.new_quantity) - (selectedProduit.stock || 0) > 0 ? '+' : ''}
                    {parseInt(form.new_quantity) - (selectedProduit.stock || 0)}
                  </span>
                </div>
              )}

              {/* New reserve quantity (absolute) */}
              {selectedProduit?.has_reserve_storage && (
                <>
                  <label htmlFor="stock-adjust-new-reserve-qty" className="block text-caption font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    {t('products:adjustment.new_reserve_stock')}
                  </label>
                  <Input
                    id="stock-adjust-new-reserve-qty"
                    type="number"
                    value={form.new_reserve_quantity}
                    onChange={(e) => setForm((prev) => ({ ...prev, new_reserve_quantity: e.target.value }))}
                    required
                    min={0}
                    className="text-center text-xl font-bold h-12"
                  />
                  {form.new_reserve_quantity && (
                    <div className="text-center -mt-2">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold ${
                        parseInt(form.new_reserve_quantity) > (selectedProduit.stock_reserve || 0) ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                        parseInt(form.new_reserve_quantity) < (selectedProduit.stock_reserve || 0) ? 'bg-red-50 text-red-700 border border-red-100' :
                        'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}>
                        {t('products:adjustment.difference')} {parseInt(form.new_reserve_quantity) - (selectedProduit.stock_reserve || 0) > 0 ? '+' : ''}
                        {parseInt(form.new_reserve_quantity) - (selectedProduit.stock_reserve || 0)}
                      </span>
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              {/* Delta mode: shelf */}
              <label htmlFor="stock-adjust-delta-shelf" className="block text-caption font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                {selectedProduit?.has_reserve_storage ? t('products:adjustment.delta_shelf') : t('products:adjustment.delta_quantity')}
              </label>
              <Input
                id="stock-adjust-delta-shelf"
                type="number"
                value={shelfDelta}
                onChange={(e) => {
                  setShelfDelta(e.target.value);
                  applyDelta(selectedProduit?.stock ?? 0, e.target.value, 'new_quantity');
                }}
                required
                className="text-center text-xl font-bold h-12"
                placeholder={t('products:adjustment.delta_placeholder')}
              />
              <div className="text-center -mt-2">
                {shelfDeltaResult !== null && shelfDeltaResult >= 0 ? (
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold ${
                    shelfDeltaResult > (selectedProduit?.stock || 0) ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                    shelfDeltaResult < (selectedProduit?.stock || 0) ? 'bg-red-50 text-red-700 border border-red-100' :
                    'bg-slate-100 text-slate-500 border border-slate-200'
                  }`}>
                    {t('products:adjustment.result', { value: shelfDeltaResult })}
                  </span>
                ) : shelfDeltaResult !== null && shelfDeltaResult < 0 ? (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-red-50 text-red-700 border border-red-100">
                    {t('products:adjustment.delta_invalid')}
                  </span>
                ) : null}
              </div>

              {/* Delta mode: reserve */}
              {selectedProduit?.has_reserve_storage && (
                <>
                  <label htmlFor="stock-adjust-delta-reserve" className="block text-caption font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    {t('products:adjustment.delta_reserve')}
                  </label>
                  <Input
                    id="stock-adjust-delta-reserve"
                    type="number"
                    value={reserveDelta}
                    onChange={(e) => {
                      setReserveDelta(e.target.value);
                      applyDelta(selectedProduit?.stock_reserve ?? 0, e.target.value, 'new_reserve_quantity');
                    }}
                    required
                    className="text-center text-xl font-bold h-12"
                    placeholder={t('products:adjustment.delta_placeholder')}
                  />
                  <div className="text-center -mt-2">
                    {reserveDeltaResult !== null && reserveDeltaResult >= 0 ? (
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold ${
                        reserveDeltaResult > (selectedProduit.stock_reserve || 0) ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                        reserveDeltaResult < (selectedProduit.stock_reserve || 0) ? 'bg-red-50 text-red-700 border border-red-100' :
                        'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}>
                        {t('products:adjustment.result', { value: reserveDeltaResult })}
                      </span>
                    ) : reserveDeltaResult !== null && reserveDeltaResult < 0 ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-red-50 text-red-700 border border-red-100">
                        {t('products:adjustment.delta_invalid')}
                      </span>
                    ) : null}
                  </div>
                </>
              )}
            </>
          )}

          {/* Reason selector */}
          <div className="w-full">
          <label htmlFor="stock-adjust-reason" className="block text-caption font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            {t('products:adjustment.reason_type')}
          </label>
          <Select
            id="stock-adjust-reason"
            aria-label={t('products:adjustment.reason_type')}
            value={form.reason_type}
            onChange={(e) => setForm((prev) => ({ ...prev, reason_type: e.target.value }))}
            required
          >
            {allReasons.map(reason => (
              <option key={reason.value} value={reason.value}>
                {t(`products:adjustment.reasons.${reason.value}`) || reason.label}
              </option>
            ))}
          </Select>
          </div>

          <DialogFooter className="pt-4 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit" variant="default" disabled={!form.new_quantity || deltaInvalid || isSubmitting}>
              {isSubmitting ? t('common:actions.processing') : t('common:actions.confirm')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
