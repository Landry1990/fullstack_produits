import React, { useState, useMemo, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useRecharts } from '../../hooks/useRecharts';
import type { ProduitModel, StockLot, AchatProduit } from '../../types';
import type { MonthlyStat } from '../../services/produitService';
import type { StockMovement } from '../../hooks/useProduits';
import { formatCurrency } from '../../utils/formatters';
import { formatDate, formatDateTime } from '../../utils/dateUtils';
import api from '../../services/api';
import { gooeyToast } from 'goey-toast';
import { Button } from '../shadcn/button';
import { Badge } from '../shadcn/badge';
import { Tabs, TabsList, TabsTrigger } from '../shadcn/tabs';
import { Input } from '../shadcn/input';
import { LocalizedDateInput } from '../LocalizedDateInput';
import { Select } from '../shadcn/select';
import { Card, CardContent } from '../shadcn/card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../shadcn/table';
import { Check, X, Pencil, Download, TrendingUp, TrendingDown, ArrowRight } from 'lucide-react';
import { EmptyState } from '../ui/EmptyState';
import { Skeleton } from '../shadcn/skeleton';
import SkeletonTable from '../ui/SkeletonTable';
import ProductPharmaPanel from './ProductPharmaPanel';
import { useProductPharmaData } from '../../hooks/useProductPharmaData';
import type { TFunction } from 'i18next';
import { useDocumentLocale, usePharmacySettings } from '../../hooks/usePharmacySettings';
import { isLotExpired } from '../../utils/expiry';
import { exportToExcel } from '../../utils/excelExport';
import { logger } from '../../utils/logger';
import { m } from 'framer-motion';
import { tabContent } from '../../lib/motion';

interface ProductTabsContentProps {
  selectedProduit: ProduitModel;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  lots: StockLot[];
  monthlyStats: MonthlyStat[];
  achats: AchatProduit[];
  stockHistory: StockMovement[];
  loadingHistory: boolean;
  onMovementClick: (item: StockMovement) => void;
}

// Helper components - Defined first to avoid hoisting issues

const PriceEvolutionChart = ({ achats, t }: { achats: AchatProduit[]; t: TFunction }) => {
    const [selectedFournisseur, setSelectedFournisseur] = useState<string>('all');

    const fournisseurs = useMemo(() => {
        const names = Array.from(new Set(achats.flatMap((a) => a.fournisseur_name ? [a.fournisseur_name] : [])));
        return names;
    }, [achats]);

    const chartData = useMemo(() => {
        const filtered = selectedFournisseur === 'all'
            ? achats
            : achats.filter((a) => a.fournisseur_name === selectedFournisseur);
        return filtered
            .slice().sort((a, b) => new Date(a.commande_date).getTime() - new Date(b.commande_date).getTime())
            .map((a) => ({
                date: new Date(a.commande_date).toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
                prix: Math.round(Number(a.price_cost)),
                fournisseur: a.fournisseur_name,
                fullDate: formatDate(a.commande_date),
            }));
    }, [achats, selectedFournisseur]);

    const Recharts = useRecharts();
    if (!Recharts) return <Skeleton className="h-[180px] w-full mb-4" />;
    const { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } = Recharts;

    if (chartData.length === 0) return null;

    const prices = chartData.map((d) => d.prix);
    const minPrix = Math.min(...prices);
    const maxPrix = Math.max(...prices);
    const firstPrix = prices[0];
    const lastPrix = prices[prices.length - 1];
    const hasMultiplePoints = chartData.length > 1;
    const variation = hasMultiplePoints && firstPrix > 0 ? ((lastPrix - firstPrix) / firstPrix) * 100 : 0;
    const isHausse = variation > 0;
    const isStable = Math.abs(variation) < 1;

    return (
        <Card className="mb-4 bg-slate-100 border-slate-200">
            <CardContent className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1.5 text-base font-normal uppercase tracking-wider text-slate-400">
                            <TrendingUp className="size-4" />
                            {t('products:detail.purchases.price_evolution')}
                        </span>
                        {hasMultiplePoints && (
                            <Badge variant="outline" className={`inline-flex items-center gap-1 ${isStable ? 'bg-slate-50 text-slate-600 border-slate-200' : isHausse ? 'bg-red-50 text-red-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                                {isStable ? <ArrowRight className="size-3" /> : isHausse ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />} {Math.abs(variation).toFixed(1)}%
                            </Badge>
                        )}
                    </div>
                    {fournisseurs.length > 1 && (
                        <Select
                            className="h-9 text-xs"
                            value={selectedFournisseur}
                            onChange={(e) => setSelectedFournisseur(e.target.value)}
                        >
                            <option value="all">{t('products:detail.purchases.all_providers')}</option>
                            {fournisseurs.map((f) => (
                                <option key={f} value={f}>{f}</option>
                            ))}
                        </Select>
                    )}
                </div>

                <div className="flex gap-4 mb-3 text-xs">
                    <span className="font-normal text-slate-400">
                        {t('products:detail.purchases.min')} <span className="text-emerald-600 font-semibold">{formatCurrency(minPrix)}</span>
                    </span>
                    <span className="font-normal text-slate-400">
                        {t('products:detail.purchases.max')} <span className="text-red-600 font-semibold">{formatCurrency(maxPrix)}</span>
                    </span>
                    <span className="font-normal text-slate-400">
                        {t('products:detail.purchases.latest')} <span className="text-blue-600 font-semibold">{formatCurrency(lastPrix)}</span>
                    </span>
                </div>

                <ResponsiveContainer width="100%" height={180}>
                    <LineChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis dataKey="date" fontSize={10} tick={{ fontWeight: 700 }} />
                        <YAxis
                            fontSize={10}
                            tickFormatter={(v: number) => formatCurrency(v)}
                            domain={[
                                (dataMin: number) => Math.floor(dataMin * 0.95),
                                (dataMax: number) => Math.ceil(dataMax * 1.05),
                            ]}
                            width={70}
                        />
                        <Tooltip
                            formatter={(value: number) => [formatCurrency(value), t('products:detail.purchases.price_label')]}
                            labelFormatter={(label: string, payload: readonly { payload?: { fullDate?: string; fournisseur?: string } }[]) => {
                                const item = payload?.[0]?.payload;
                                return item ? `${item.fullDate}${item.fournisseur ? ` — ${item.fournisseur}` : ''}` : label;
                            }}
                            contentStyle={{ fontSize: 12, fontWeight: 700 }}
                        />
                        {hasMultiplePoints && <ReferenceLine y={minPrix} stroke="#10b981" strokeDasharray="4 2" strokeWidth={1} />}
                        {hasMultiplePoints && minPrix !== maxPrix && <ReferenceLine y={maxPrix} stroke="#ef4444" strokeDasharray="4 2" strokeWidth={1} />}
                        <Line
                            type="monotone"
                            dataKey="prix"
                            stroke="#3b82f6"
                            strokeWidth={2.5}
                            dot={{ r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: '#fff' }}
                            activeDot={{ r: 6 }}
                        />
                    </LineChart>
                </ResponsiveContainer>
            </CardContent>
        </Card>
    );
};

const PurchasesTabContent = ({ achats, t }: { achats: AchatProduit[]; t: TFunction }) => {
    if (!achats || achats.length === 0) return <EmptyState compact title={t('products:detail.purchases.empty')} />;

    return (
        <div>
            <PriceEvolutionChart achats={achats} t={t} />
            <Table>
                <TableHeader className="sticky top-0 z-10">
                    <TableRow>
                        <TableHead scope="col" className="w-28 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.purchases.date')}</TableHead>
                        <TableHead scope="col" className="w-40 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.purchases.provider')}</TableHead>
                        <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-20">{t('products:detail.purchases.qty')}</TableHead>
                        <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-28">{t('products:detail.purchases.price')}</TableHead>
                        <TableHead scope="col" className="w-40 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.purchases.lot')}</TableHead>
                        <TableHead scope="col" className="w-32 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.purchases.exp')}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {achats.map((achat) => (
                        <TableRow key={achat.id}>
                            <TableCell className="text-sm font-mono font-normal text-slate-500 py-2 px-3">{formatDate(achat.commande_date)}</TableCell>
                            <TableCell className="text-sm font-normal truncate py-2 px-3" title={achat.fournisseur_name}>{achat.fournisseur_name}</TableCell>
                            <TableCell className="text-right text-sm font-normal py-2 px-3">{achat.quantity}</TableCell>
                            <TableCell className="text-right text-sm font-normal text-blue-600 py-2 px-3">
                                {formatCurrency(Math.round(Number(achat.price_cost)))}
                            </TableCell>
                            <TableCell className="py-2 px-3">
                                <Badge variant="outline" className="font-mono bg-slate-50 text-slate-600 border-slate-200">{achat.lot || '-'}</Badge>
                            </TableCell>
                            <TableCell className="text-sm font-normal text-slate-400 py-2 px-3">
                                {formatDate(achat.date_expiration)}
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
};

const LotsTabContent = ({ lots, produitId, t }: { lots: StockLot[]; produitId: number; t: TFunction }) => {
    const queryClient = useQueryClient();
    const { settings } = usePharmacySettings();
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editValues, setEditValues] = useState<{ lot: string; date_expiration: string; price_cost: string; selling_price: string }>({ lot: '', date_expiration: '', price_cost: '', selling_price: '' });
    const [saving, setSaving] = useState(false);
    const [showFinishedLots, setShowFinishedLots] = useState(false);
    const [localLots, setLocalLots] = useState<StockLot[]>(lots);

    React.useEffect(() => { setLocalLots(lots); }, [lots]);

    const visibleLots = useMemo(() => {
        if (showFinishedLots) return localLots;
        return localLots.filter((lot) => lot.quantity_remaining > 0);
    }, [localLots, showFinishedLots]);

    const startEdit = useCallback((lot: StockLot) => {
        setEditingId(lot.id);
        setEditValues({
            lot: lot.lot || '',
            date_expiration: lot.date_expiration ? lot.date_expiration.slice(0, 10) : '',
            price_cost: String(lot.price_cost ?? ''),
            selling_price: String(lot.selling_price ?? ''),
        });
    }, []);

    const cancelEdit = useCallback(() => {
        setEditingId(null);
    }, []);

    const saveEdit = useCallback(async (lotId: number) => {
        setSaving(true);
        try {
            const payload: Record<string, string | null> = { lot: editValues.lot };
            if (editValues.date_expiration) {
                payload.date_expiration = editValues.date_expiration;
            } else {
                payload.date_expiration = null;
            }
            if (editValues.price_cost !== '') payload.price_cost = editValues.price_cost;
            if (editValues.selling_price !== '') payload.selling_price = editValues.selling_price;
            await api.patch(`stock-lots/${lotId}/`, payload);
            setLocalLots(prev => prev.map(l => l.id === lotId ? { ...l, ...payload } : l));
            setEditingId(null);
            queryClient.invalidateQueries({ queryKey: ['produit-lots', produitId] });
            gooeyToast.success(t('products:messages.lot_update_success'));
        } catch {
            gooeyToast.error(t('products:messages.lot_update_error'));
        } finally {
            setSaving(false);
        }
    }, [editValues, queryClient, produitId, t]);

    if (!localLots || localLots.length === 0) return <EmptyState compact title={t('products:detail.lots.empty')} />;

    return (
        <div className="flex flex-col h-full">
            <div className="flex justify-end mb-2">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowFinishedLots(v => !v)}
                >
                    {showFinishedLots ? t('products:detail.lots.hide_finished') : t('products:detail.lots.show_finished')}
                </Button>
            </div>
            <Table>
                <TableHeader className="sticky top-0 z-10">
                    <TableRow>
                        <TableHead scope="col" className="w-28 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.lots.date_reception')}</TableHead>
                    <TableHead scope="col" className="w-36 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.lots.lot_number')}</TableHead>
                    <TableHead scope="col" className="w-32 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.lots.expiration')}</TableHead>
                    <TableHead scope="col" className="w-40 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.lots.provider')}</TableHead>
                    <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-28">{t('products:detail.purchases.price')}</TableHead>
                    <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-28">{t('products:detail.lots.selling_price')}</TableHead>
                    <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-20">{t('products:detail.lots.initial_qty')}</TableHead>
                    <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-20">{t('products:detail.lots.remaining_qty')}</TableHead>
                    <TableHead scope="col" className="w-16 px-3 py-2 whitespace-nowrap text-center text-xs font-normal uppercase tracking-wide text-slate-500"></TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {visibleLots.map((lot) => {
                    const isExpired = isLotExpired(lot.date_expiration, settings.expiry_cutoff);
                    const isEditing = editingId === lot.id;
                    return (
                        <TableRow key={lot.id}>
                            <TableCell className="text-sm font-mono font-normal text-slate-500 py-2 px-3">{formatDate(lot.date_reception)}</TableCell>
                            <TableCell className="py-2 px-3">
                                {isEditing ? (
                                    <Input
                                        type="text"
                                        className="w-28 font-mono text-xs h-8"
                                        value={editValues.lot}
                                        onChange={e => setEditValues(v => ({ ...v, lot: e.target.value }))}
                                        autoFocus
                                    />
                                ) : (
                                    <Badge variant="outline" className="font-mono bg-slate-50 text-slate-700 border-slate-200">{lot.lot || '-'}</Badge>
                                )}
                            </TableCell>
                            <TableCell className="py-2 px-3">
                                {isEditing ? (
                                    <LocalizedDateInput
                                        className="w-36 text-xs h-8"
                                        value={editValues.date_expiration}
                                        onChange={e => setEditValues(v => ({ ...v, date_expiration: e.target.value }))}
                                    />
                                ) : (
                                    <span className={`text-sm font-normal ${isExpired ? 'text-red-600' : 'text-slate-800'}`}>
                                        {formatDate(lot.date_expiration)}
                                    </span>
                                )}
                            </TableCell>
                            <TableCell className="text-sm font-normal truncate py-2 px-3" title={lot.fournisseur_nom}>{lot.fournisseur_nom}</TableCell>
                            <TableCell className="text-right text-sm font-normal text-blue-600 py-2 px-3">
                                {isEditing ? (
                                    <Input
                                        type="number" min="0"
                                        className="w-24 font-mono text-xs h-8 text-right ml-auto"
                                        value={editValues.price_cost}
                                        onChange={e => setEditValues(v => ({ ...v, price_cost: e.target.value }))}
                                    />
                                ) : (
                                    formatCurrency(Math.round(Number(lot.price_cost || 0)))
                                )}
                            </TableCell>
                            <TableCell className="text-right text-sm font-normal text-emerald-600 py-2 px-3">
                                {isEditing ? (
                                    <Input
                                        type="number" min="0"
                                        className="w-24 font-mono text-xs h-8 text-right ml-auto"
                                        value={editValues.selling_price}
                                        onChange={e => setEditValues(v => ({ ...v, selling_price: e.target.value }))}
                                    />
                                ) : (
                                    lot.selling_price ? formatCurrency(Math.round(Number(lot.selling_price))) : '-'
                                )}
                            </TableCell>
                            <TableCell className="text-right text-sm font-normal py-2 px-3">{lot.quantity_initial}</TableCell>
                            <TableCell className="text-right font-normal text-sm py-2 px-3">
                                <span className={lot.quantity_remaining > 0 ? 'text-emerald-600' : 'text-slate-300'}>
                                    {lot.quantity_remaining}
                                </span>
                            </TableCell>
                            <TableCell className="text-center py-2 px-3">
                                {isEditing ? (
                                    <div className="flex items-center gap-1 justify-center">
                                        <Button
                                            variant="ghost" size="sm"
                                            className="size-7 p-0 text-emerald-600"
                                            onClick={() => saveEdit(lot.id)}
                                            disabled={saving}
                                            title={t('caisse:actions.save')}
                                            aria-label={t('caisse:actions.save')}
                                        ><Check className="size-3.5" /></Button>
                                        <Button
                                            variant="ghost" size="sm"
                                            className="size-7 p-0"
                                            onClick={cancelEdit}
                                            disabled={saving}
                                            title={t('caisse:actions.cancel')}
                                            aria-label={t('caisse:actions.cancel')}
                                        ><X className="size-3.5" /></Button>
                                    </div>
                                ) : (
                                    <Button
                                        variant="ghost" size="sm"
                                        className="size-7 p-0 text-slate-400 hover:text-indigo-600"
                                        onClick={() => startEdit(lot)}
                                        title={t('caisse:actions.edit_lot_expiry')}
                                        aria-label={t('caisse:actions.edit_lot_expiry')}
                                    ><Pencil className="size-3" /></Button>
                                )}
                            </TableCell>
                        </TableRow>
                    );
                })}
            </TableBody>
        </Table>
        </div>
    );
};

const StatsTabContent = ({ monthlyStats, t }: { monthlyStats: MonthlyStat[]; t: TFunction }) => {
    const statsWithYear = useMemo(() => {
        let currentYear: number | null = null;
        return (monthlyStats || []).map((stat) => {
            const showYear = stat.year !== currentYear;
            currentYear = stat.year;
            return { ...stat, showYear };
        });
    }, [monthlyStats]);

    if (!monthlyStats || monthlyStats.length === 0) return <EmptyState compact title={t('products:detail.stats.empty')} />;

    return (
        <div className="max-h-80 overflow-y-auto custom-scrollbar">
            <Table>
                <TableHeader className="sticky top-0 z-10">
                    <TableRow>
                        <TableHead scope="col" className="w-16 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500"></TableHead>
                        <TableHead scope="col" className="w-32 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.stats.month')}</TableHead>
                        <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-24 text-indigo-600">{t('products:detail.stats.qty_sold')}</TableHead>
                        <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-24 text-amber-600">{t('products:detail.stats.qty_ordered')}</TableHead>
                        <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-24 text-blue-600">{t('products:detail.stats.nb_clients')}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {statsWithYear.map((stat) => (
                        <TableRow
                            key={`${stat.year}-${stat.month_name}`}
                            className={stat.showYear ? 'border-t-2 border-slate-200' : ''}
                        >
                            <TableCell className="font-normal text-sm text-slate-400 py-2 px-3">
                                {stat.showYear ? stat.year : ''}
                            </TableCell>
                            <TableCell className="text-sm font-normal py-2 px-3">{stat.month_name}</TableCell>
                            <TableCell className="text-right font-mono font-normal text-sm text-indigo-600 py-2 px-3">{stat.qte_v}</TableCell>
                            <TableCell className="text-right font-mono font-normal text-sm text-amber-600 py-2 px-3">{stat.qte_c}</TableCell>
                            <TableCell className="text-right font-mono font-normal text-sm text-blue-600 py-2 px-3">{stat.nb_c}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            <div className="mt-2 text-caption text-slate-400 flex justify-around">
                <span>{t('products:detail.stats.legend_sold')}</span>
                <span>{t('products:detail.stats.legend_ordered')}</span>
                <span>{t('products:detail.stats.legend_count')}</span>
            </div>
        </div>
    );
};

const MovementsTabContent = ({ stockHistory, loadingHistory, onMovementClick, produitName, t }: { stockHistory: StockMovement[]; loadingHistory: boolean; onMovementClick: (item: StockMovement) => void; produitName: string; t: TFunction }) => {
    const { settings } = usePharmacySettings();
    // Langue du document exporté (PharmacySettings.locale), distincte de l'UI.
    const { lang: docLang, locale: docLocale } = useDocumentLocale();
    const { t: docT } = useTranslation('products', { lng: docLang });

    const handleExportExcel = useCallback(() => {
        if (!stockHistory || stockHistory.length === 0) return;
        try {
            const rows = stockHistory.map((item) => ({
                [docT('products:detail.movements.date')]: formatDateTime(item.date, docLocale),
                [docT('products:detail.movements.type')]: docT(`products:detail.movements.types.${item.type}`, { defaultValue: item.type }),
                [docT('products:detail.movements.label')]: item.libelle || '',
                [docT('products:detail.movements.operator')]: item.user || item.user_nom || '-',
                [docT('products:detail.movements.before')]: item.stock_avant,
                [docT('products:detail.movements.qty')]: item.quantity,
                [docT('products:detail.movements.after')]: item.stock_apres,
            }));
            const today = new Date().toISOString().slice(0, 10);
            exportToExcel(rows, settings, {
                sheetName: docT('products:detail.movements.export_excel'),
                filename: `${docT('products:detail.movements.export_filename', { product: produitName })}_${today}.xlsx`,
                title: docT('products:detail.movements.export_title', { product: produitName }),
            });
            gooeyToast.success(t('products:messages.export_success', { defaultValue: 'Export généré' }));
        } catch (err) {
            logger.error('Erreur export Excel mouvements:', err);
            gooeyToast.error(t('products:detail.movements.export_error'));
        }
    }, [stockHistory, settings, produitName, t, docT, docLocale]);

    if (loadingHistory) return (
        <div className="py-4">
            <SkeletonTable rows={5} columns={7} />
        </div>
    );

    if (!stockHistory || stockHistory.length === 0) return <EmptyState compact title={t('products:detail.movements.empty')} />;

    return (
        <div className="flex flex-col h-full">
            <div className="flex justify-end mb-2">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportExcel}
                >
                    <Download className="size-4" />
                    {t('products:detail.movements.export_excel')}
                </Button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            <Table>
                <TableHeader className="sticky top-0 z-10">
                    <TableRow>
                        <TableHead scope="col" className="w-36 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.movements.date')}</TableHead>
                        <TableHead scope="col" className="w-44 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.movements.type')}</TableHead>
                        <TableHead scope="col" className="min-w-[180px] px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.movements.label')}</TableHead>
                        <TableHead scope="col" className="w-32 px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:detail.movements.operator')}</TableHead>
                        <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-20">{t('products:detail.movements.before')}</TableHead>
                        <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-20">{t('products:detail.movements.qty')}</TableHead>
                        <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-20">{t('products:detail.movements.after')}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {(stockHistory || []).map((item) => {
                        const isPositive = item.type === 'AJUSTEMENT'
                            ? item.quantity > 0
                            : ['ENTREE', 'RETOUR', 'TRANSFORMATION_ENTREE'].includes(item.type);

                        const cleanedLibelle = (item.libelle || '')
                            .replace(/^Vente\s+/i, '')
                            .replace(/^Réception\s+/i, '')
                            .replace(/^Décharge\s+/i, '')
                            .replace(/\s*\(FAC.*?\)/gi, '')
                            .replace(/\s*-\s*Lot:.*?(?=\s*-\s*|$)/gi, '')
                            .trim();

                        const badgeClass = item.type === 'AJUSTEMENT'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : isPositive ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200';

                        return (
                            <TableRow
                                key={item.id || `${item.date}-${item.type}`}
                            >
                                <TableCell className="whitespace-nowrap text-sm font-mono font-normal text-slate-500 py-2 px-3">
                                    {formatDateTime(item.date)}
                                </TableCell>
                                <TableCell className="py-2 px-3">
                                    <Badge variant="outline" className={`whitespace-nowrap ${badgeClass}`}>
                                        {t(`products:detail.movements.types.${item.type}`, { defaultValue: item.type })}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-sm font-normal py-2 px-3" title={item.libelle}>
                                    <div className="flex items-center gap-1">
                                        {(item.facture || item.commande || item.avoir) && (
                                            <span
                                                className="text-indigo-600 cursor-pointer hover:text-indigo-800"
                                                role="button"
                                                tabIndex={0}
                                                title={
                                                    item.facture
                                                        ? t('products:detail.movements.view_invoice')
                                                        : item.avoir
                                                            ? t('products:detail.movements.view_avoir', { defaultValue: 'Voir l\'avoir' })
                                                            : t('products:detail.movements.view_order')
                                                }
                                                aria-label={
                                                    item.facture
                                                        ? t('products:detail.movements.view_invoice')
                                                        : item.avoir
                                                            ? t('products:detail.movements.view_avoir', { defaultValue: 'Voir l\'avoir' })
                                                            : t('products:detail.movements.view_order')
                                                }
                                                onClick={(e) => { e.stopPropagation(); onMovementClick(item); }}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' || e.key === ' ') {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                        onMovementClick(item);
                                                    }
                                                }}
                                            >🔍</span>
                                        )}
                                        <span className="truncate">{cleanedLibelle}</span>
                                        {item.commande_numero && (
                                            <Badge variant="outline" className="font-mono bg-slate-50 text-slate-600 border-slate-200 ml-auto">
                                                {item.commande_numero}
                                            </Badge>
                                        )}
                                        {item.avoir_client_numero && (
                                            <Badge variant="outline" className="font-mono bg-slate-50 text-slate-600 border-slate-200 ml-auto">
                                                {item.avoir_client_numero}
                                            </Badge>
                                        )}
                                    </div>
                                </TableCell>
                                <TableCell className="text-sm font-normal text-slate-400 py-2 px-3 truncate">{item.user || item.user_nom || '-'}</TableCell>
                                <TableCell className="text-right font-mono text-sm font-normal text-slate-400 py-2 px-3">{item.stock_avant}</TableCell>
                                <TableCell className={`text-right font-normal text-sm py-2 px-3 ${isPositive ? 'text-emerald-600' : 'text-red-600'}`}>
                                    {isPositive ? '+' : ''}{item.quantity}
                                </TableCell>
                                <TableCell className="text-right font-mono font-normal text-sm py-2 px-3">{item.stock_apres}</TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
            </div>
        </div>
    );
};

// Main Component
export const ProductTabsContent: React.FC<ProductTabsContentProps> = ({
  selectedProduit,
  activeTab,
  setActiveTab,
  lots,
  monthlyStats,
  achats,
  stockHistory,
  loadingHistory,
  onMovementClick
}) => {
  const { t } = useTranslation(['products', 'common']);
  const pharma = useProductPharmaData(selectedProduit.id);

  return (
    <div className="flex flex-col h-full">
      {/* Onglets */}
      <div className="bg-white shrink-0 border-b border-slate-200">
        <div className="px-4 pt-3 pb-2 overflow-x-auto">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="h-auto gap-1 bg-transparent p-0">
            {[
              { id: 'general', label: t('products:detail.tabs.general') },
              { id: 'pharma', label: t('products:pharma.tab_pharma') },
              { id: 'prix', label: t('products:detail.tabs.price') },
              { id: 'achats', label: t('products:detail.tabs.purchases') },
              { id: 'lots', label: t('products:detail.tabs.lots') },
              { id: 'stats', label: t('products:detail.tabs.stats') },
              { id: 'mvmts', label: t('products:detail.tabs.movements') }
            ].map((tab) => (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="px-3 py-1.5 text-xs font-normal uppercase tracking-tight rounded-lg transition-colors whitespace-nowrap text-slate-400 hover:bg-slate-100 hover:text-slate-800 data-[state=active]:bg-indigo-50 data-[state=active]:text-indigo-600 data-[state=active]:shadow-none"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
    </div>

      {/* Contenu des onglets */}
      <div className="flex-1 overflow-auto p-4">
        <m.div key={activeTab} variants={tabContent} initial="hidden" animate="show">
        {activeTab === 'general' && (
          <Table>
            <TableBody>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.general.description')}</TableCell>
                <TableCell className="uppercase font-normal text-sm">{selectedProduit.description || '-'}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.general.rayon')}</TableCell>
                <TableCell><Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">{selectedProduit.rayon_path || selectedProduit.rayon_name || '-'}</Badge></TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.general.provider')}</TableCell>
                <TableCell><Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200">{selectedProduit.fournisseur_name || '-'}</Badge></TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.general.min_max')}</TableCell>
                <TableCell className="font-normal">
                  {selectedProduit.stock_minimum ?? 0} / {selectedProduit.stock_maximum ?? 0}
                  {Number(selectedProduit.rotation_moyenne) > 0 && (() => {
                    const vmd = Number(selectedProduit.rotation_moyenne) / 30;
                    return (
                      <span className="ml-2 text-xs font-normal text-slate-400">
                        {t('products:detail.general.coverage_min_max', {
                          min: Math.round((selectedProduit.stock_minimum ?? 0) / vmd),
                          max: Math.round((selectedProduit.stock_maximum ?? 0) / vmd),
                        })}
                      </span>
                    );
                  })()}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.general.expiration')}</TableCell>
                <TableCell className="font-mono font-normal text-sm">{selectedProduit.expire_date ? (() => {
                  const d = new Date(selectedProduit.expire_date);
                  return `${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear().toString().slice(-2)}`;
                })() : '-'}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.general.last_purchase')}</TableCell>
                <TableCell className="font-mono font-normal text-sm">{formatDate(selectedProduit.dernier_achat)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.general.last_sale')}</TableCell>
                <TableCell className="font-mono font-normal text-sm">{formatDate(selectedProduit.dernier_vente)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.general.lot_management')}</TableCell>
                <TableCell className="inline-flex items-center gap-1.5 font-normal text-sm">{selectedProduit.use_lot_management ? <><Check className="size-4 text-emerald-600" /> {t('products:detail.general.enabled')}</> : <><X className="size-4 text-slate-400" /> {t('products:detail.general.disabled')}</>}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.general.prescription')}</TableCell>
                <TableCell className="inline-flex items-center gap-1.5 font-normal text-sm">{selectedProduit.requires_prescription ? <><Check className="size-4 text-emerald-600" /> {t('products:detail.general.yes')}</> : <><X className="size-4 text-slate-400" /> {t('products:detail.general.no')}</>}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.general.surveillance')}</TableCell>
                <TableCell className="font-normal text-sm">{selectedProduit.surveillance_category === 'NONE' ? '-' : selectedProduit.surveillance_category}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        )}

        {activeTab === 'prix' && (
          <Table>
            <TableBody>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.price.cost')}</TableCell>
                <TableCell className="font-semibold text-xl text-blue-600">{formatCurrency(Math.round(Number(selectedProduit.cost_price || 0)))}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.price.selling')}</TableCell>
                <TableCell className="font-semibold text-2xl text-indigo-600">{formatCurrency(Math.round(Number(selectedProduit.selling_price || 0)))}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.price.vat')}</TableCell>
                <TableCell className="font-normal text-xl text-slate-800">{selectedProduit.tva || '0'}%</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.price.margin_percent')}</TableCell>
                <TableCell className="font-normal text-xl text-emerald-600">{Number(selectedProduit.pourcentage_marge || 0).toFixed(1)}%</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.price.margin_coeff')}</TableCell>
                <TableCell className="font-normal text-xl text-emerald-600">{Number(selectedProduit.taux_marge || 0).toFixed(2)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-1/3 font-normal text-sm text-slate-400 uppercase tracking-wider">{t('products:detail.price.rotation')}</TableCell>
                <TableCell className="font-normal text-xl text-blue-600">{Number(selectedProduit.rotation_moyenne || 0).toFixed(1)}<span className="text-xs font-normal uppercase ml-1 text-slate-400">{t('products:detail.price.per_month')}</span></TableCell>
              </TableRow>
            </TableBody>
          </Table>
        )}

        {activeTab === 'pharma' && <ProductPharmaPanel data={pharma.data} loading={pharma.loading} />}

        {activeTab === 'achats' && <PurchasesTabContent achats={achats} t={t} />}
        
        {activeTab === 'lots' && <LotsTabContent lots={lots} produitId={selectedProduit.id} t={t} />}

        {activeTab === 'stats' && <StatsTabContent monthlyStats={monthlyStats} t={t} />}

        {activeTab === 'mvmts' && <MovementsTabContent stockHistory={stockHistory} loadingHistory={loadingHistory} onMovementClick={onMovementClick} produitName={selectedProduit.name} t={t} />}
        </m.div>
      </div>
    </div>
  );
};
