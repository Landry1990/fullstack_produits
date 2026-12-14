import { useState, useEffect } from 'react';
import { m } from 'framer-motion';
import { staggerContainer, fadeInUp } from '../lib/motion';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { gooeyToast } from 'goey-toast';
import {
  Search,
  Globe,
  DollarSign,
  ShoppingCart,
  CheckCircle,
  XCircle,
  Trash2,
  Eye,
  EyeOff,
  Package,
  Plus,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { formatCurrency, normalizeNumberInput, formatNumber } from '../utils/formatters';
import { Button } from './shadcn/button';
import { Input } from './shadcn/input';
import { Card } from './shadcn/card';
import { Badge } from './shadcn/badge';
import { Checkbox } from './shadcn/checkbox';
import { Switch } from './shadcn/switch';
import { Tabs, TabsList, TabsTrigger } from './shadcn/tabs';
import { EmptyState } from './ui/EmptyState';
import PaginationControls from './ui/PaginationControls';
import { Skeleton } from './shadcn/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './shadcn/table';

interface Product {
  id: number;
  name: string;
  cip1: string;
  stock: number;
  selling_price: number | string;
  is_public: boolean;
  // DecimalField DRF sérialise en chaîne ("1200.50")
  public_price: number | string | null;
  rayon_name?: string;
}

const ITEMS_PER_PAGE = 50;

interface GestionVitrineProps {
  products: Product[];
  totalCount: number;
  currentPage: number;
  onPageChange: (page: number) => void;
  isLoading: boolean;
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  showPublicOnly: boolean;
  setShowPublicOnly: (value: boolean) => void;
  toggleVisibility: { mutate: (id: number) => void };
  updatePrice: { mutate: (args: { id: number; price: number | null }) => void };
  bulkToggle: { mutate: (args: { ids: number[]; target_status: boolean }) => void };
}

// --- Composant Gestion (Admin) ---
function GestionVitrine({
  products,
  totalCount,
  currentPage,
  onPageChange,
  isLoading,
  searchTerm,
  setSearchTerm,
  showPublicOnly,
  setShowPublicOnly,
  toggleVisibility,
  updatePrice,
  bulkToggle,
}: GestionVitrineProps) {
  const { t } = useTranslation(['vitrine', 'common']);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  // La sélection est limitée à la page affichée : la vider quand le contexte
  // change évite d'agir sur des lignes invisibles.
  useEffect(() => {
    setSelectedIds(new Set());
  }, [searchTerm, showPublicOnly, currentPage]);

  const toggleSelection = (id: number) => {
    setSelectedIds((prev: Set<number>) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(products.map((p: Product) => p.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const isAllSelected = products.length > 0 && selectedIds.size === products.length;

  return (
    <m.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className="space-y-6 relative"
    >
      {/* Filters */}
      <m.div variants={fadeInUp}>
      <Card className="p-6 shadow-lg hover:-translate-y-1 transition-transform flex flex-col lg:flex-row gap-4 items-stretch lg:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-base-content/40" />
          <Input
            type="text"
            placeholder={t('gestion.search_placeholder')}
            aria-label={t('gestion.search_placeholder')}
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-3 bg-base-200/50 rounded-lg px-4 py-2">
          <div className="flex items-center gap-2">
            <Checkbox
              checked={showPublicOnly}
              onCheckedChange={(v) => setShowPublicOnly(v === true)}
            />
            <label className="text-sm font-medium select-none text-slate-600 dark:text-slate-300">{t('gestion.show_public_only')}</label>
          </div>
        </div>
      </Card>
      </m.div>

      {/* Bulk Actions Bar */}
      {selectedIds.size > 0 && (
        <m.div variants={fadeInUp} initial="hidden" animate="show">
        <Card
          className="p-4 bg-transparent border-2 shadow-none flex flex-col sm:flex-row justify-between items-center gap-4 animate-in slide-in-from-top-2"
        >
          <div className="flex items-center gap-2">
            <CheckCircle className="size-5 text-primary" />
            <span className="font-normal text-sm">
              {t('gestion.selected_count', { count: selectedIds.size })}
            </span>
          </div>
          <div className="flex gap-2">
            <Button
              variant="default"
              size="sm"
              onClick={() => {
                bulkToggle.mutate({ ids: Array.from(selectedIds), target_status: true });
                setSelectedIds(new Set());
              }}
            >
              <Eye className="size-3.5" />
              {t('gestion.publish')}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                bulkToggle.mutate({ ids: Array.from(selectedIds), target_status: false });
                setSelectedIds(new Set());
              }}
            >
              <EyeOff className="size-3.5" />
              {t('gestion.unpublish')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
            >
              {t('gestion.cancel')}
            </Button>
          </div>
        </Card>
        </m.div>
      )}

      {/* Table */}
      <m.div variants={fadeInUp}>
      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <Table className="table-fixed">
            <TableHeader>
              <TableRow>
                <TableHead className="w-12 px-3 py-2 text-center">
                  <Checkbox
                    checked={isAllSelected}
                    onCheckedChange={(v) => handleSelectAll(v === true)}
                    disabled={isLoading || products.length === 0}
                    aria-label={t('common:maintenance.select_all')}
                  />
                </TableHead>
                <TableHead className="w-[30%] px-3 py-2 whitespace-nowrap text-xs font-normal uppercase tracking-wide text-slate-500">{t('gestion.table.product')}</TableHead>
                <TableHead className="w-28 px-3 py-2 whitespace-nowrap text-xs font-normal uppercase tracking-wide text-slate-500">{t('gestion.table.rayon')}</TableHead>
                <TableHead className="w-20 px-3 py-2 whitespace-nowrap text-xs font-normal uppercase tracking-wide text-slate-500">{t('gestion.table.stock')}</TableHead>
                <TableHead className="w-28 px-3 py-2 whitespace-nowrap text-xs font-normal uppercase tracking-wide text-slate-500">{t('gestion.table.pharmacy_price')}</TableHead>
                <TableHead className="w-28 px-3 py-2 whitespace-nowrap text-xs font-normal uppercase tracking-wide text-slate-500">{t('gestion.table.public_price')}</TableHead>
                <TableHead className="w-20 px-3 py-2 whitespace-nowrap text-xs font-normal uppercase tracking-wide text-slate-500 text-center">{t('gestion.table.online')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell className="px-3 py-2 text-center"><Skeleton className="size-4 rounded mx-auto" /></TableCell>
                    <TableCell className="px-3 py-2"><Skeleton className="h-4 w-40" /></TableCell>
                    <TableCell className="px-3 py-2"><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell className="px-3 py-2"><Skeleton className="h-4 w-10" /></TableCell>
                    <TableCell className="px-3 py-2"><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell className="px-3 py-2"><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell className="px-3 py-2 text-center"><Skeleton className="size-4 rounded mx-auto" /></TableCell>
                  </TableRow>
                ))
              ) : products.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="px-3 py-8 text-center">
                    <EmptyState
                      compact
                      variant="base"
                      icon={<Package className="size-6" />}
                      title={t('gestion.table.empty')}
                    />
                  </TableCell>
                </TableRow>
              ) : (
                products.map((product: Product) => (
                  <TableRow
                    key={product.id}
                    className={selectedIds.has(product.id) ? 'bg-base-200' : ''}
                  >
                    <TableCell className="px-3 py-2 text-center">
                      <Checkbox
                        checked={selectedIds.has(product.id)}
                        onCheckedChange={() => toggleSelection(product.id)}
                        aria-label={t('gestion.select_product', { name: product.name })}
                      />
                    </TableCell>
                    <TableCell className="px-3 py-2">
                      <div className="font-normal whitespace-nowrap text-sm">{product.name}</div>
                      <div className="text-xs text-base-content/40">{product.cip1}</div>
                    </TableCell>
                    <TableCell className="px-3 py-2">
                      <Badge variant="ghost" className="px-2 py-0 text-[10px]">
                        {product.rayon_name || t('gestion.table.uncategorized')}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-3 py-2">
                      <div
                        className={`font-mono font-medium text-sm ${
                          product.stock <= 0 ? 'text-red-500' : 'text-emerald-600'
                        }`}
                      >
                        {formatNumber(product.stock)}
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-2 font-mono whitespace-nowrap text-sm">
                      {formatCurrency(normalizeNumberInput(product.selling_price))}
                    </TableCell>
                    <TableCell className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        <span className="text-base-content/40">
                          <DollarSign className="size-3.5" />
                        </span>
                        {/* key = remount quand public_price change après refetch
                            (input non contrôlé : defaultValue sinon figée) */}
                        <Input
                          key={`${product.id}:${product.public_price ?? ''}`}
                          type="number"
                          className="h-8 w-24 lg:w-32 font-mono"
                          placeholder={product.selling_price?.toString()}
                          aria-label={t('gestion.table.public_price')}
                          defaultValue={product.public_price ?? ''}
                          onBlur={(e) => {
                            const val = e.target.value
                              ? normalizeNumberInput(e.target.value)
                              : null;
                            const current = product.public_price == null
                              ? null
                              : normalizeNumberInput(product.public_price);
                            if (val !== current) {
                              updatePrice.mutate({ id: product.id, price: val });
                            }
                          }}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-2 text-center">
                      <Switch
                        checked={!!product.is_public}
                        onCheckedChange={() => toggleVisibility.mutate(product.id)}
                        aria-label={t('gestion.table.online')}
                      />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <div className="p-4 border-t border-base-200 flex items-center justify-between">
          <div className="text-sm text-slate-500 dark:text-slate-400">
            {t('common:pagination_info', {
              defaultValue: `Page ${currentPage} sur ${Math.max(totalPages, 1)} (${totalCount} ${t('common:items')})`,
              page: currentPage,
              total: Math.max(totalPages, 1),
              count: totalCount,
              label: t('common:items', { count: totalCount })
            })}
          </div>
          <PaginationControls
            page={currentPage}
            totalPages={totalPages}
            onPageChange={onPageChange}
            isLoading={isLoading}
          />
        </div>
      </Card>
      </m.div>
    </m.div>
  );
}

// --- Composant Simulateur (Client) ---
interface CartItem extends Product {
  quantity: number;
}

const getUnitPrice = (product: Product) =>
  normalizeNumberInput(product.public_price || product.selling_price);

const handlePrint = () => {
  // Classe scopée : le CSS @media print n'affiche que .vitrine-print-area.
  // Sans effet sur les autres impressions de l'app (factures, tickets…).
  const cleanup = () => document.body.classList.remove('vitrine-printing');
  window.addEventListener('afterprint', cleanup, { once: true });
  document.body.classList.add('vitrine-printing');
  window.print();
  cleanup();
};

// --- Composant Simulateur (Client) ---
function SimulateurClient() {
  const { t } = useTranslation(['vitrine', 'common']);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    setHighlightedIndex(-1);
  }, [debouncedSearch]);

  const { data: results = [], isLoading } = useQuery({
    queryKey: ['vitrine-simulation', debouncedSearch],
    queryFn: async () => {
      const params: Record<string, string | number> = { is_public: 'true' };
      if (debouncedSearch) {
        params.search = debouncedSearch;
      } else {
        params.page_size = 20;
      }
      const response = await api.get('produits/', { params });
      return response.data.results || response.data;
    },
  });

  const addToCart = (product: Product) => {
    // Toast hors de l'updater : React peut rejouer l'updater (StrictMode),
    // un effet de bord dedans produirait un toast en double.
    if (cart.some((p) => p.id === product.id)) {
      gooeyToast.info(t('simulateur.already_in_list'), { duration: 1500 });
      setCart((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, quantity: p.quantity + 1 } : p))
      );
    } else {
      gooeyToast.success(t('simulateur.added_to_list'), { duration: 1500 });
      setCart((prev) => [...prev, { ...product, quantity: 1 }]);
    }
    setSearchTerm('');
    setHighlightedIndex(-1);
  };

  const removeFromCart = (id: number) => {
    setCart((prev) => prev.filter((p) => p.id !== id));
  };

  const clearCart = () => {
    setCart([]);
    gooeyToast.success(t('simulateur.list_cleared'), { duration: 1500 });
  };

  const updateQuantity = (id: number, delta: number) => {
    setCart((prev) =>
      prev.reduce<CartItem[]>((acc, p) => {
        const updated = p.id === id ? { ...p, quantity: Math.max(1, p.quantity + delta) } : p;
        if (updated.quantity > 0) {
          acc.push(updated);
        }
        return acc;
      }, [])
    );
  };

  const cartTotal = cart.reduce((sum, item) => sum + getUnitPrice(item) * item.quantity, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.min(prev + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      // Sans navigation préalable aux flèches, Enter prend le 1er résultat.
      const target = results[highlightedIndex >= 0 ? highlightedIndex : 0];
      if (target) {
        addToCart(target);
      }
    }
  };

  return (
    <m.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-auto lg:h-full"
    >
      {/* Colonne Recherche */}
      <m.div variants={fadeInUp} className="lg:col-span-2 space-y-4 order-1 lg:order-none">
        <Card className="p-8 shadow-lg hover:-translate-y-1 transition-transform">
          <h2 className="text-xl font-normal mb-4 flex items-center gap-2">
            <Search className="size-6 text-primary" />
            {t('simulateur.search_title')}
          </h2>
          <div className="relative group">
            <Search className="size-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 group-focus-within:text-emerald-500 transition-colors" />
            <Input
              type="text"
              placeholder={t('simulateur.search_placeholder')}
              aria-label={t('simulateur.search_placeholder')}
              className="text-lg pl-10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={handleKeyDown}
              autoFocus
            />
          </div>

          {/* Résultats de recherche */}
          <div className="mt-4 space-y-2">
            {isLoading && (
              <div className="py-2 space-y-2">
                <Skeleton className="h-14 w-full rounded-lg" />
                <Skeleton className="h-14 w-full rounded-lg" />
              </div>
            )}

            {results.length > 0 && (
              <div className="bg-base-200/50 rounded-xl p-2 space-y-1">
                {results.map((p: Product, index: number) => (
                  <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    className={`w-full flex justify-between items-center py-3 px-4 rounded-lg transition-all text-left gap-3 ${
                      index === highlightedIndex
                        ? 'bg-primary text-primary-content shadow-md'
                        : 'hover:bg-base-100'
                    }`}
                    onMouseEnter={() => setHighlightedIndex(index)}
                  >
                    <div className="text-left flex-1 min-w-0">
                      <div className={`font-normal text-base truncate ${index === highlightedIndex ? 'text-primary-content' : 'text-base-content'}`}>
                        {p.name}
                      </div>
                      <div className="flex flex-wrap gap-2 items-center mt-1">
                        <div className={`text-sm opacity-70 ${index === highlightedIndex ? 'text-primary-content/80' : ''}`}>
                          {p.cip1}
                        </div>
                        {p.stock > 0 ? (
                          <Badge variant="success" className="px-2 py-0 text-[10px]">
                            <CheckCircle className="size-3 mr-1" />
                            {t('simulateur.available')}
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="px-2 py-0 text-[10px]">
                            <XCircle className="size-3 mr-1" />
                            {t('simulateur.out_of_stock')}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`font-normal font-mono ${index === highlightedIndex ? 'text-primary-content' : 'text-emerald-600'}`}>
                        {formatCurrency(getUnitPrice(p))}
                      </div>
                      <div className={`text-xs ${index === highlightedIndex ? 'text-primary-content/80' : 'text-base-content/40'}`}>
                        {t('simulateur.public_price')}
                      </div>
                    </div>
                    <div className={`shrink-0 p-1.5 rounded-full ${index === highlightedIndex ? 'bg-primary-content/20' : 'bg-primary/10 text-primary'}`}>
                      <Plus className="size-4" />
                    </div>
                  </button>
                ))}
              </div>
            )}
            {debouncedSearch && results.length === 0 && !isLoading && (
              <Card className="p-6 bg-transparent border-2 shadow-none">
                <EmptyState compact variant="base" title={t('simulateur.no_results')} className="p-2" />
              </Card>
            )}
          </div>
        </Card>
      </m.div>

      {/* Colonne "Panier" */}
      <m.div variants={fadeInUp} className="lg:col-span-1 order-2 lg:order-none">
        <Card className="p-0 shadow-lg hover:-translate-y-1 transition-transform h-full sticky top-4 overflow-hidden flex flex-col">
          <div className="bg-primary/5 p-5 border-b border-primary/10">
            <div className="flex justify-between items-center">
              <div>
                <span className="font-normal text-base">{t('simulateur.my_list')}</span>
                {cart.length > 0 && (
                  <div className="text-xs text-base-content/60 mt-0.5">
                    {cartCount} {cartCount > 1 ? t('simulateur.items') : t('simulateur.item')}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <div className="text-right mr-2">
                  <div className="text-xs text-base-content/60 uppercase tracking-wide">{t('simulateur.total')}</div>
                  <div className="text-lg font-semibold font-mono text-emerald-600 leading-none">{formatCurrency(cartTotal)}</div>
                </div>
                <div className="p-2 bg-primary/10 rounded-xl text-primary">
                  <ShoppingCart className="size-5" />
                </div>
              </div>
            </div>
          </div>

          <div className="p-5 bg-base-100 flex-1 flex flex-col">
            <div className="space-y-3 overflow-y-auto max-h-[300px] lg:max-h-[500px] pr-1 flex-1">
              {cart.length === 0 ? (
                <EmptyState
                  variant="base"
                  icon={<ShoppingCart className="size-8" />}
                  title={t('simulateur.empty_list')}
                  description={t('simulateur.empty_list_hint')}
                  className="py-10 h-full"
                />
              ) : (
                cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between items-center bg-base-200/70 p-3 rounded-xl group animate-in fade-in slide-in-from-right-4 gap-2"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate text-sm">{item.name}</div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        {item.stock > 0 ? (
                          <Badge variant="success" className="px-2 py-0 text-[10px]">
                            <CheckCircle className="size-2.5 mr-1" />
                            {t('simulateur.available_full')}
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="px-2 py-0 text-[10px]">
                            <XCircle className="size-2.5 mr-1" />
                            {t('simulateur.out_of_stock')}
                          </Badge>
                        )}
                        <span className="font-mono text-sm text-base-content/70">
                          {formatCurrency(getUnitPrice(item))}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 min-w-0"
                        onClick={() => updateQuantity(item.id, -1)}
                        aria-label={t('common:remove', { defaultValue: 'Diminuer' })}
                      >
                        −
                      </Button>
                      <span className="w-6 text-center text-sm font-normal">{item.quantity}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 min-w-0"
                        onClick={() => updateQuantity(item.id, +1)}
                        aria-label={t('common:add', { defaultValue: 'Augmenter' })}
                      >
                        +
                      </Button>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeFromCart(item.id)}
                      className="opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity text-error hover:bg-red-50 shrink-0"
                      aria-label={t('common:remove')}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="mt-4 pt-4 border-t border-base-200 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-base-content/60">{t('simulateur.total')}</span>
                  <span className="text-xl font-semibold font-mono text-emerald-600">{formatCurrency(cartTotal)}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handlePrint}
                  >
                    <Printer className="size-4" />
                    {t('simulateur.print')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearCart}
                    className="text-error hover:bg-red-50"
                  >
                    <RotateCcw className="size-4" />
                    {t('simulateur.clear')}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Card>
      </m.div>

      {/* Version imprimable — visible uniquement à l'impression
          (classe body.vitrine-printing + @media print dans index.css) */}
      <div className="vitrine-print-area hidden print:block text-black">
        <h1 className="text-xl font-normal">{t('title')} — {t('simulateur.my_list')}</h1>
        <p className="text-sm mt-1">{new Date().toLocaleDateString()}</p>
        <table className="w-full mt-4 text-sm border-collapse">
          <thead>
            <tr className="border-b-2 border-black">
              <th className="text-left py-1">{t('gestion.table.product')}</th>
              <th className="text-center py-1">{t('simulateur.col_qty')}</th>
              <th className="text-right py-1">{t('simulateur.col_unit')}</th>
              <th className="text-right py-1">{t('simulateur.col_total')}</th>
            </tr>
          </thead>
          <tbody>
            {cart.map((item) => (
              <tr key={item.id} className="border-b border-gray-300">
                <td className="py-1">
                  {item.name}
                  {item.cip1 && <span className="text-gray-500"> — {item.cip1}</span>}
                </td>
                <td className="text-center py-1">{item.quantity}</td>
                <td className="text-right py-1">{formatCurrency(getUnitPrice(item))}</td>
                <td className="text-right py-1">{formatCurrency(getUnitPrice(item) * item.quantity)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-normal">
              <td className="py-2" colSpan={3}>{t('simulateur.total')}</td>
              <td className="text-right py-2">{formatCurrency(cartTotal)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </m.div>
  );
}

// --- Composant Principal ---
export default function Vitrine() {
  const { t } = useTranslation(['vitrine', 'common']);
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'gestion' | 'simulateur'>('gestion');

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [showPublicOnly, setShowPublicOnly] = useState<boolean>(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const { data: publicCount = 0 } = useQuery({
    queryKey: ['vitrine-stats-count'],
    queryFn: async () => {
      const response = await api.get('produits/', { params: { is_public: 'true', page_size: 1 } });
      return response.data.count || 0;
    },
  });

  const [currentPage, setCurrentPage] = useState(1);
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, showPublicOnly]);

  const { data: productsPage = { results: [], count: 0 }, isLoading } = useQuery({
    queryKey: ['vitrine-products', debouncedSearch, showPublicOnly, currentPage],
    queryFn: async () => {
      const params: Record<string, string | number> = {
        page: currentPage,
        page_size: ITEMS_PER_PAGE,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (showPublicOnly) params.is_public = 'true';
      const response = await api.get('produits/', { params });
      const data = response.data;
      return Array.isArray(data)
        ? { results: data as Product[], count: data.length }
        : { results: (data.results || []) as Product[], count: data.count || 0 };
    },
    enabled: activeTab === 'gestion',
    // Garde la page précédente pendant le fetch de la nouvelle — évite un
    // flash de tableau vide et du pied « Page 1 sur 1 » à chaque changement.
    placeholderData: (previousData) => previousData,
  });
  const products = productsPage.results;
  const totalCount = productsPage.count;

  const toggleVisibility = useMutation({
    mutationFn: async (id: number) => {
      await api.post(`produits/${id}/toggle_public/`);
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['vitrine-products'] });
      const previousProducts = queryClient.getQueryData(
        ['vitrine-products', debouncedSearch, showPublicOnly, currentPage]
      );
      queryClient.setQueryData(
        ['vitrine-products', debouncedSearch, showPublicOnly, currentPage],
        (old: Product[] | { results: Product[] } | undefined) => {
          if (!old) return old;
          const list = Array.isArray(old) ? old : old.results;
          const updatedList = list.map((p: Product) =>
            p.id === id ? { ...p, is_public: !p.is_public } : p
          );
          return Array.isArray(old) ? updatedList : { ...old, results: updatedList };
        }
      );
      return { previousProducts };
    },
    onError: (_err, _newTodo, context) => {
      queryClient.setQueryData(
        ['vitrine-products', debouncedSearch, showPublicOnly, currentPage],
        context?.previousProducts
      );
      gooeyToast.error(t('messages.update_error'));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['vitrine-products'] });
      queryClient.invalidateQueries({ queryKey: ['vitrine-stats-count'] });
    },
    onSuccess: () => {
      gooeyToast.success(t('messages.visibility_updated'));
    },
  });

  const updatePrice = useMutation({
    mutationFn: async ({ id, price }: { id: number; price: number | null }) => {
      await api.patch(`produits/${id}/`, { public_price: price });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vitrine-products'] });
      gooeyToast.success(t('messages.price_updated'));
    },
    onError: () => gooeyToast.error(t('messages.generic_error')),
  });

  const bulkToggle = useMutation({
    mutationFn: async ({ ids, target_status }: { ids: number[]; target_status: boolean }) => {
      await api.post('produits/bulk_toggle_public/', { ids, target_status });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['vitrine-products'] });
      queryClient.invalidateQueries({ queryKey: ['vitrine-stats-count'] });
      gooeyToast.success(
        variables.target_status ? t('messages.bulk_published') : t('messages.bulk_unpublished')
      );
    },
    onError: () => gooeyToast.error(t('messages.bulk_error')),
  });

  return (
    <m.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className="p-4 lg:p-6 space-y-6"
    >
      <m.div variants={fadeInUp} className="flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
        <div>
          <h1 className="text-2xl lg:text-3xl font-normal flex items-center gap-2">
            <Globe className="size-6 lg:size-8 text-emerald-500" />
            {t('title')}
          </h1>
          <p className="text-sm lg:text-base text-base-content/60 mt-1">{t('subtitle')}</p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch lg:items-center gap-4 lg:gap-6">
          <Card className="p-4 shadow-lg hover:-translate-y-1 transition-transform flex items-center gap-3">
            <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl text-emerald-600">
              <Package className="size-5" />
            </div>
            <div>
              <div className="text-xs text-base-content/60 font-medium uppercase tracking-wider">
                {t('online_count')}
              </div>
              <div className="text-xl font-semibold leading-none">{formatNumber(publicCount)}</div>
            </div>
          </Card>

          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as 'gestion' | 'simulateur')}
          >
            <TabsList className="grid w-full sm:w-auto grid-cols-2">
              <TabsTrigger value="gestion">{t('tabs.gestion')}</TabsTrigger>
              <TabsTrigger value="simulateur">{t('tabs.simulateur')}</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </m.div>

      {activeTab === 'gestion' ? (
        <GestionVitrine
          products={products}
          totalCount={totalCount}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          isLoading={isLoading}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          showPublicOnly={showPublicOnly}
          setShowPublicOnly={setShowPublicOnly}
          toggleVisibility={toggleVisibility}
          updatePrice={updatePrice}
          bulkToggle={bulkToggle}
        />
      ) : (
        <SimulateurClient />
      )}
    </m.div>
  );
}
