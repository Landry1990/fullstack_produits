import { useState, useEffect, useMemo } from 'react';
import { m } from 'framer-motion';
import { staggerContainer, fadeInUp } from '../lib/motion';
import api from '../services/api';
import { gooeyToast } from 'goey-toast';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../hooks/useConfirm';
import { useAuth } from '../context/AuthContext';
import { useSudo } from '../hooks/useSudo';
import SudoValidationModal from './common/SudoValidationModal';
import { Button } from './shadcn/button';
import { Input } from './shadcn/input';
import { Badge } from './shadcn/badge';
import { Checkbox } from './shadcn/checkbox';
import { Select } from './shadcn/select';
import { Card } from './shadcn/card';
import {
  Trash2, RotateCcw, Package, Users, Truck, Search, X,
  ShoppingCart, CreditCard, Clock, ClipboardList, Receipt, ChevronDown,
  ChevronUp, Archive, ArrowUpFromLine, User as UserIcon, AlertTriangle
} from 'lucide-react';

interface TrashedItem {
  id: number;
  name: string;
  type: 'produit' | 'client' | 'fournisseur' | 'commande' | 'avoir' | 'promis' | 'inventaire' | 'facture' | 'user';
  details: Record<string, unknown>;
  deleted_at: string | null;
  deleted_by: string | null;
  links?: Record<string, number>;
  has_history?: boolean;
  purge_blocked?: boolean;
  cascade_data?: boolean;
}

interface CorbeilleData {
  total: number;
  items: {
    produits: TrashedItem[];
    clients: TrashedItem[];
    fournisseurs: TrashedItem[];
    commandes: TrashedItem[];
    avoirs: TrashedItem[];
    promis: TrashedItem[];
    inventaires: TrashedItem[];
    factures: TrashedItem[];
    users: TrashedItem[];
  };
}

type TypeKey = 'all' | TrashedItem['type'];

const TYPE_CONFIG: { key: TypeKey; labelKey: string; icon: React.ReactNode; color: string; bg: string }[] = [
  { key: 'all', labelKey: 'tabs.all', icon: <Archive className="size-3.5" />, color: 'text-slate-600', bg: 'bg-slate-50' },
  { key: 'produit', labelKey: 'tabs.produits', icon: <Package className="size-3.5" />, color: 'text-blue-600', bg: 'bg-blue-50' },
  { key: 'client', labelKey: 'tabs.clients', icon: <Users className="size-3.5" />, color: 'text-emerald-600', bg: 'bg-emerald-50' },
  { key: 'fournisseur', labelKey: 'tabs.fournisseurs', icon: <Truck className="size-3.5" />, color: 'text-amber-600', bg: 'bg-amber-50' },
  { key: 'commande', labelKey: 'tabs.commandes', icon: <ShoppingCart className="size-3.5" />, color: 'text-primary', bg: 'bg-primary/10' },
  { key: 'avoir', labelKey: 'tabs.avoirs', icon: <CreditCard className="size-3.5" />, color: 'text-rose-600', bg: 'bg-rose-50' },
  { key: 'promis', labelKey: 'tabs.promis', icon: <Clock className="size-3.5" />, color: 'text-purple-600', bg: 'bg-purple-50' },
  { key: 'inventaire', labelKey: 'tabs.inventaires', icon: <ClipboardList className="size-3.5" />, color: 'text-teal-600', bg: 'bg-teal-50' },
  { key: 'facture', labelKey: 'tabs.factures', icon: <Receipt className="size-3.5" />, color: 'text-orange-600', bg: 'bg-orange-50' },
  { key: 'user', labelKey: 'tabs.users', icon: <Users className="size-3.5" />, color: 'text-slate-500', bg: 'bg-slate-50' },
];

function groupByDate(items: TrashedItem[], labels: { today: string; yesterday: string; thisWeek: string; older: string }) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const weekAgo = new Date(today); weekAgo.setDate(weekAgo.getDate() - 7);

  const groups: Record<string, TrashedItem[]> = { [labels.today]: [], [labels.yesterday]: [], [labels.thisWeek]: [], [labels.older]: [] };

  items.forEach(item => {
    const d = item.deleted_at ? new Date(item.deleted_at) : new Date();
    d.setHours(0, 0, 0, 0);
    if (d.getTime() === today.getTime()) groups[labels.today].push(item);
    else if (d.getTime() === yesterday.getTime()) groups[labels.yesterday].push(item);
    else if (d >= weekAgo) groups[labels.thisWeek].push(item);
    else groups[labels.older].push(item);
  });

  return Object.entries(groups).filter(([, v]) => v.length > 0);
}


function formatDateTime(dateStr: string | null, locale: string = 'fr-FR') {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}

export default function Corbeille() {
  const { t, i18n } = useTranslation('corbeille');
  const confirm = useConfirm();
  const { user } = useAuth();
  const { sudoState, requireSudo, closeSudo } = useSudo();
  // Purge définitive : sudo superadministrateur exigé côté backend.
  const canPurge = !!user?.is_superuser;
  const [data, setData] = useState<CorbeilleData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeKey>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.get('corbeille/');
      setData(res.data);
      setSelectedIds(new Set());
    } catch { gooeyToast.error(t('messages.fetch_error')); }
    finally { setLoading(false); }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchData(); }, []);

  const allItems = useMemo(() => {
    if (!data) return [];
    let items: TrashedItem[] = [];
    if (typeFilter === 'all') {
      items = Object.values(data.items).flat();
    } else {
      items = data.items[typeFilter as keyof typeof data.items] || [];
    }
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase();
    return items.filter(i => i.name.toLowerCase().includes(q) || i.type.toLowerCase().includes(q));
  }, [data, typeFilter, searchQuery]);

  const grouped = useMemo(() => groupByDate(allItems, {
    today: t('date_groups.today'),
    yesterday: t('date_groups.yesterday'),
    thisWeek: t('date_groups.this_week'),
    older: t('date_groups.older'),
  }), [allItems, t]);

  const toggleSelect = (key: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(key)) { next.delete(key); } else { next.add(key); }
      return next;
    });
  };

  const selectAll = () => {
    if (selectedIds.size === allItems.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(allItems.map(i => `${i.type}-${i.id}`)));
  };

  const handleRestore = async (items: { model: string; id: number }[]) => {
    const grouped: Record<string, number[]> = {};
    items.forEach(({ model, id }) => { (grouped[model] ||= []).push(id); });
    setActionLoading(true);
    let restored = 0;
    try {
      const res_all = await Promise.all(Object.entries(grouped).map(async ([model, ids]) => {
        const res = await api.post('corbeille/restore/', { model, ids });
        return res.data.restored;
      }));
      restored = res_all.reduce((acc, r) => acc + r, 0);
      gooeyToast.success(t('messages.restore_success', { count: restored }));
      fetchData();
    } catch { gooeyToast.error(t('messages.restore_error')); }
    finally { setActionLoading(false); }
  };

  const linkSummary = (item: TrashedItem) => {
    if (!item.links) return '';
    return Object.entries(item.links)
      .filter(([, v]) => v > 0)
      .map(([k, v]) => t(`links.${k}`, { count: v }))
      .join(' · ');
  };

  const buildPurgeMessage = (items: { model: string; id: number }[]) => {
    const affected = allItems.filter(i => items.some(s => s.model === i.type && s.id === i.id));
    const nbLinked = affected.filter(i => i.has_history).length;
    const nbCascade = affected.filter(i => i.cascade_data).length;
    const nbBlocked = affected.filter(i => i.purge_blocked).length;
    let message = t('messages.purge_confirm_body', { count: items.length });
    if (nbLinked > 0) message += `\n⚠️ ${t('messages.purge_confirm_linked', { count: nbLinked })}`;
    if (nbCascade > 0) message += `\n🔥 ${t('messages.purge_confirm_cascade', { count: nbCascade })}`;
    if (nbBlocked > 0) message += `\n⛔ ${t('messages.purge_confirm_blocked', { count: nbBlocked })}`;
    return message;
  };

  const handlePurge = async (items: { model: string; id: number }[]) => {
    const ok = await confirm({
      title: t('messages.purge_confirm_title'),
      message: buildPurgeMessage(items),
      variant: 'danger',
      confirmText: t('messages.purge_confirm_btn'),
    });
    if (!ok) return;
    const grouped: Record<string, number[]> = {};
    items.forEach(({ model, id }) => { (grouped[model] ||= []).push(id); });
    // Suppression définitive : sudo superadministrateur exigé côté backend.
    requireSudo(async (validatorId, password) => {
      setActionLoading(true);
      let deleted = 0;
      try {
        const res_all = await Promise.all(Object.entries(grouped).map(async ([model, ids]) => {
          const res = await api.post('corbeille/purge/', {
            model, ids,
            validated_by_id: validatorId,
            sudo_password: password,
          });
          return res.data.deleted;
        }));
        deleted = res_all.reduce((acc, r) => acc + r, 0);
        gooeyToast.success(t('messages.purge_success', { count: deleted }));
        fetchData();
      } catch (err: unknown) {
        const detail = err && typeof err === 'object' && 'response' in err
          ? (err as { response?: { data?: { detail?: string; error?: string } } }).response?.data?.detail
            ?? (err as { response?: { data?: { detail?: string; error?: string } } }).response?.data?.error
          : undefined;
        gooeyToast.error(detail || t('messages.purge_error'));
        throw err;
      }
      finally { setActionLoading(false); }
    }, {
      title: t('messages.sudo_purge_title'),
      message: t('messages.sudo_purge_message', { count: items.length }),
    });
  };

  const handleEmptyTrash = async () => {
    const nbLinked = allItems.filter(i => i.has_history).length;
    const nbCascade = allItems.filter(i => i.cascade_data).length;
    const nbBlocked = allItems.filter(i => i.purge_blocked).length;
    let message = t('messages.empty_confirm_body', { count: data?.total || 0 });
    if (nbLinked > 0) message += `\n⚠️ ${t('messages.purge_confirm_linked', { count: nbLinked })}`;
    if (nbCascade > 0) message += `\n🔥 ${t('messages.purge_confirm_cascade', { count: nbCascade })}`;
    if (nbBlocked > 0) message += `\n⛔ ${t('messages.purge_confirm_blocked', { count: nbBlocked })}`;
    const ok = await confirm({
      title: t('messages.empty_confirm_title'),
      message,
      variant: 'danger',
      confirmText: t('messages.empty_confirm_btn'),
    });
    if (!ok) return;
    // Vidage complet : sudo superadministrateur exigé côté backend.
    requireSudo(async (validatorId, password) => {
      setActionLoading(true);
      try {
        const res = await api.post('corbeille/empty/', {
          validated_by_id: validatorId,
          sudo_password: password,
        });
        gooeyToast.success(res.data.message);
        if (res.data.errors?.length) res.data.errors.forEach((e: string) => gooeyToast.error(e, { duration: 5000 }));
        fetchData();
      } catch (err) {
        gooeyToast.error(t('messages.empty_error'));
        throw err;
      }
      finally { setActionLoading(false); }
    }, {
      title: t('messages.sudo_purge_title'),
      message: t('messages.sudo_empty_message', { count: data?.total || 0 }),
    });
  };

  const selectedItems = useMemo(() => {
    const result: { model: string; id: number }[] = [];
    selectedIds.forEach(key => {
      const [type, idStr] = key.split('-');
      result.push({ model: type, id: parseInt(idStr) });
    });
    return result;
  }, [selectedIds]);


  return (
    <m.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className="h-full bg-base-200 flex flex-col max-w-[1600px] mx-auto w-full"
    >
      {/* Header */}
      <m.div variants={fadeInUp} className="bg-base-100 border-b border-base-200 px-6 py-4 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-error/10 flex items-center justify-center">
              <Trash2 className="size-5 text-error" />
            </div>
            <div>
              <h1 className="text-lg font-normal text-base-content tracking-tight">{t('title')}</h1>
              <p className="text-xs text-base-content/40">{t('subtitle_count', { count: data?.total ?? 0 })}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" className="p-2 h-9 w-9" onClick={fetchData} disabled={loading} title={t('actions.refresh')} aria-label={t('actions.refresh')} aria-busy={loading}>
              {loading ? <span className="inline-block size-4 border-2 border-base-300 border-t-primary rounded-full animate-spin" aria-hidden="true" /> : <RotateCcw className="size-4" aria-hidden="true" />}
            </Button>
            {(data?.total ?? 0) > 0 && canPurge && (
              <Button variant="destructive" size="sm" onClick={handleEmptyTrash} disabled={actionLoading} aria-label={t('actions.empty_all')}>
                <Trash2 className="size-3.5 mr-1.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t('actions.empty_all')}</span>
              </Button>
            )}
          </div>
        </div>
      </m.div>

      {/* Toolbar */}
      <m.div variants={fadeInUp} className="bg-base-100 border-b border-base-200 px-6 py-3 flex flex-wrap items-center gap-3 shrink-0">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10" aria-hidden="true" />
          <Input
            type="text"
            placeholder={t('search_placeholder')}
            aria-label={t('search_placeholder')}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-9 pr-8 h-9 text-sm"
          />
          {searchQuery && (
            <Button variant="ghost" size="sm" className="absolute right-0 top-0 h-9 w-8 p-0" onClick={() => setSearchQuery('')} aria-label={t('common:clear', 'Effacer')}>
              <X className="size-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>

        {/* Type filter */}
        <div className="w-40 shrink-0">
          <Select className="h-9 text-xs" value={typeFilter} onChange={e => setTypeFilter(e.target.value as TypeKey)} aria-label={t('common:filter')}>
            {TYPE_CONFIG.map(c => (
              <option key={c.key} value={c.key}>{t(c.labelKey)}</option>
            ))}
          </Select>
        </div>

        {/* Select all */}
        {allItems.length > 0 && (
          <div className="flex items-center gap-1.5 cursor-pointer select-none" onClick={selectAll}>
            <Checkbox
              checked={selectedIds.size === allItems.length && allItems.length > 0 ? true : (selectedIds.size > 0 ? 'indeterminate' : false)}
              onCheckedChange={selectAll}
              onClick={(e) => e.stopPropagation()}
              aria-label={selectedIds.size > 0 ? t('actions.selected', { count: selectedIds.size }) : t('common:select_all')}
            />
            <span className="text-xs font-medium text-base-content/70" aria-hidden="true">
              {selectedIds.size > 0 ? t('actions.selected', { count: selectedIds.size }) : t('actions.select_all')}
            </span>
          </div>
        )}
      </m.div>

      {/* Content */}
      <m.div variants={fadeInUp} className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
        {loading && (
          <div className="flex items-center justify-center py-20" role="status" aria-busy="true" aria-label={t('common:loading', 'Chargement')}>
            <span className="inline-block size-8 border-2 border-base-300 border-t-primary rounded-full animate-spin" aria-hidden="true" />
          </div>
        )}

        {!loading && allItems.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-base-content/40">
            <div className="w-16 h-16 rounded-2xl bg-base-200 flex items-center justify-center mb-4">
              <Trash2 className="size-7 text-base-content/30" />
            </div>
            <p className="font-normal text-base-content/60 text-sm">{t('empty_state.title')}</p>
            <p className="text-xs mt-1">{t('empty_state.subtitle')}</p>
          </div>
        )}

        {!loading && grouped.map(([section, items]) => (
          <div key={section} className="mb-6">
            <div className="flex items-center gap-2 mb-3 sticky top-0 bg-base-200 py-1 z-10">
              <span className="text-caption font-normal uppercase tracking-widest text-base-content/40">{section}</span>
              <div className="flex-1 h-px bg-base-300" />
              <span className="text-caption font-normal text-base-content/30">{items.length}</span>
            </div>
            <div className="space-y-2">
              {items.map(item => {
                const key = `${item.type}-${item.id}`;
                const isSel = selectedIds.has(key);
                const isExp = expandedId === key;
                const cfg = TYPE_CONFIG.find(c => c.key === item.type) || TYPE_CONFIG[0];
                return (
                  <Card key={key}
                    className={`p-4 group transition-all ${isSel ? 'shadow-lg hover:-translate-y-1 transition-transform ring-1 ring-primary/20 border-primary/30' : 'hover:border-base-300 hover:shadow-md'}`}>
                    <div className="flex items-start gap-3">
                      <div className="pt-0.5" onClick={(e) => { e.stopPropagation(); toggleSelect(key); }}>
                        <Checkbox checked={isSel} onCheckedChange={() => toggleSelect(key)} onClick={(e) => e.stopPropagation()} />
                      </div>
                      <div className={`shrink-0 w-9 h-9 rounded-lg flex items-center justify-center ${cfg.bg}`}>
                        <span className={cfg.color}>{cfg.icon}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-normal text-sm text-base-content truncate">{item.name}</span>
                          <Badge variant="outline" className={`px-2 py-0 text-[10px] ${cfg.color}`}>{t(`badges.${item.type}`)}</Badge>
                        </div>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-caption text-muted-foreground flex items-center gap-1" title={formatDateTime(item.deleted_at, i18n.language)}>
                            <Clock className="size-3" />{formatDateTime(item.deleted_at, i18n.language)}
                          </span>
                          {item.deleted_by && (
                            <span className="text-caption text-muted-foreground flex items-center gap-1">
                              <UserIcon className="size-3" />{item.deleted_by}
                            </span>
                          )}
                          {item.type === 'produit' && (
                            <span className="text-caption text-muted-foreground">{t('stock_label')} {Number(item.details.stock ?? 0)}</span>
                          )}
                          {item.type === 'facture' && (
                            <span className="text-caption text-muted-foreground">{Number(item.details.total ?? 0).toLocaleString('fr-FR')} FCFA</span>
                          )}
                          {item.type === 'client' && item.details.phone ? (
                            <span className="text-caption text-muted-foreground">{String(item.details.phone)}</span>
                          ) : null}
                          {item.has_history && (
                            <span
                              className={`text-caption font-medium flex items-center gap-1 ${item.purge_blocked ? 'text-error' : 'text-amber-600'}`}
                              title={item.purge_blocked ? t('purge_blocked_hint') : t('linked_hint')}
                            >
                              <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                {item.purge_blocked ? `${t('purge_blocked_label')} · ` : ''}
                                {linkSummary(item)}
                              </span>
                            </span>
                          )}
                        </div>
                      </div>
                      {/* Actions */}
                      <div className="flex items-center gap-0.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0 text-emerald-600 hover:bg-emerald-50"
                          onClick={e => { e.stopPropagation(); handleRestore([{ model: item.type, id: item.id }]); }}
                          disabled={actionLoading}
                          title={t('actions.restore')}
                          aria-label={t('actions.restore')}
                        >
                          <ArrowUpFromLine className="size-4" aria-hidden="true" />
                        </Button>
                        {canPurge && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0 text-red-600 hover:bg-red-50"
                            onClick={e => { e.stopPropagation(); handlePurge([{ model: item.type, id: item.id }]); }}
                            disabled={actionLoading}
                            title={t('actions.delete_permanently')}
                            aria-label={t('actions.delete_permanently')}
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={e => { e.stopPropagation(); setExpandedId(isExp ? null : key); }} aria-expanded={isExp} aria-label={t('common:details')}>
                          {isExp ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
                        </Button>
                      </div>
                    </div>
                    {/* Expanded details */}
                    {isExp && (
                      <div className="mt-3 pt-3 border-t border-base-200/50">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {Object.entries(item.details).map(([k, v]) => {
                            if (v === null || v === undefined || v === '') return null;
                            return (
                              <Card key={k} className="p-4 bg-transparent border-2 shadow-none bg-base-200/50">
                                <p className="text-caption font-normal uppercase tracking-wider text-base-content/40">{k.replace(/_/g, ' ')}</p>
                                <p className="text-xs text-base-content font-medium truncate">{String(v)}</p>
                              </Card>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </div>
        ))}
      </m.div>

      {/* Bulk actions bar */}
      {selectedIds.size > 0 && (
        <m.div variants={fadeInUp} initial="hidden" animate="show" className="shrink-0 bg-slate-50 border-t border-slate-200 px-6 py-3 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">
            {t('actions.selected', { count: selectedIds.size })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => handleRestore(selectedItems)}
              disabled={actionLoading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <ArrowUpFromLine className="size-3.5 mr-1.5" />
              {t('actions.restore')}
            </Button>
            {canPurge && (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => handlePurge(selectedItems)}
                disabled={actionLoading}
              >
                <Trash2 className="size-3.5 mr-1.5" />
                {t('actions.delete_permanently')}
              </Button>
            )}
          </div>
        </m.div>
      )}

      <SudoValidationModal
        isOpen={sudoState.isOpen}
        onClose={closeSudo}
        onValidate={sudoState.onValidate}
        title={sudoState.title}
        message={sudoState.message}
        permission={sudoState.permission}
        forceCurrentUser={sudoState.forceCurrentUser}
        saving={sudoState.isValidating}
      />
    </m.div>
  );
}
