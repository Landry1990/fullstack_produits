import React from 'react';
import { useTranslation } from 'react-i18next';
import { Package, Search, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { renderRayonOptions } from '../../utils/rayon';
import type { ProduitModel, Rayon, Forme } from '../../types';
import { Card } from '../shadcn/card';
import { Button } from '../shadcn/button';
import { Input } from '../shadcn/input';
import { Badge } from '../shadcn/badge';
import { Checkbox } from '../shadcn/checkbox';
import SkeletonTable from '../ui/SkeletonTable';
import { SubRayonsBadge } from '../common/SubRayonsBadge';
import { EmptyState } from '../ui/EmptyState';
import PaginationControls from '../ui/PaginationControls';

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */
function stockClass(stock: number): string {
  if (stock < 0) return 'text-red-600 font-bold'
  if (stock === 0) return 'text-slate-400 font-medium'
  return 'text-slate-800 font-bold'
}

interface ProductListPanelProps {
  produits: ProduitModel[];
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (v: string) => void;
  showInStockOnly: boolean;
  onShowInStockOnlyChange: (v: boolean) => void;
  showInactive: boolean;
  onShowInactiveChange: (v: boolean) => void;
  filterRayon: string;
  onFilterRayonChange: (v: string) => void;
  filterForme: string;
  onFilterFormeChange: (v: string) => void;
  rayons: Rayon[];
  formes: Forme[];
  hasActiveFilters: boolean;
  hasFilterRayon: boolean;
  hasFilterForme: boolean;
  onResetFilters: () => void;
  selectedProduit: ProduitModel | null;
  onSelectProduit: (p: ProduitModel) => void;
  totalCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
  onNewProduct: () => void;
}

export const ProductListPanel: React.FC<ProductListPanelProps> = ({
  produits, isLoading,
  searchQuery, onSearchChange,
  showInStockOnly, onShowInStockOnlyChange,
  showInactive, onShowInactiveChange,
  filterRayon, onFilterRayonChange,
  filterForme, onFilterFormeChange,
  rayons, formes,
  hasActiveFilters, hasFilterRayon, hasFilterForme, onResetFilters,
  selectedProduit, onSelectProduit,
  totalCount, lowStockCount, outOfStockCount,
  page, totalPages, onPageChange,
  onNewProduct,
}) => {
  const { t } = useTranslation(['products', 'common']);

  return (
    <>
      {/* Search & Filters */}
      <Card className="shrink-0 p-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
          <Input
            placeholder={t('products:filters.search_placeholder')}
            aria-label={t('products:filters.search_placeholder')}
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            className="pl-10 pr-9"
            autoFocus
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label={t('common:clear')}
              title={t('common:clear')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
          <select
            value={filterRayon}
            onChange={e => onFilterRayonChange(e.target.value)}
            aria-label={t('products:filters.rayon')}
            className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="">{t('products:filters.all_rayons')}</option>
            {renderRayonOptions(rayons)}
          </select>
          <select
            value={filterForme}
            onChange={e => onFilterFormeChange(e.target.value)}
            aria-label={t('products:filters.forme')}
            className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="">{t('products:filters.all_formes')}</option>
            {formes.map(forme => <option key={forme.id} value={forme.id}>{forme.nom}</option>)}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 mt-3">
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-600">
            <Checkbox checked={showInStockOnly} onCheckedChange={v => onShowInStockOnlyChange(v === true)} aria-label={t('products:filters.in_stock_only')} />
            {t('products:filters.in_stock_only')}
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-600">
            <Checkbox checked={showInactive} onCheckedChange={v => onShowInactiveChange(v === true)} aria-label={t('products:filters.show_inactive')} />
            {t('products:filters.show_inactive')}
          </label>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={onResetFilters}>
              <X className="size-3" />
              {t('products:filters.reset', { defaultValue: 'Réinitialiser' })}
            </Button>
          )}
        </div>

        {/* Active filter chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {hasFilterRayon && <Badge variant="secondary" className="px-2 py-0 text-[10px]">{t('products:filters.rayon_active')}</Badge>}
            {hasFilterRayon && <SubRayonsBadge rayons={rayons} rayonId={filterRayon} />}
            {hasFilterForme && <Badge variant="warning" className="px-2 py-0 text-[10px]">{t('products:filters.forme_active')}</Badge>}
            {showInactive && <Badge variant="ghost" className="px-2 py-0 text-[10px]">{t('products:filters.inactive_only')}</Badge>}
            {showInStockOnly && <Badge variant="success" className="px-2 py-0 text-[10px]">{t('products:filters.in_stock_only', { defaultValue: 'En stock' })}</Badge>}
          </div>
        )}
      </Card>

      {/* Table */}
      <Card className="flex-1 min-h-0 flex flex-col overflow-hidden p-0">
        {/* Table Header */}
        <div className="shrink-0 px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <span>{t('products:table.cip')}</span>
            <span className="ml-6">{t('products:table.product')}</span>
          </div>
        </div>

        {/* Table Body */}
        <div className="flex-1 overflow-y-auto overflow-x-auto">
          {isLoading ? (
            <SkeletonTable />
          ) : produits.length === 0 ? (
            <EmptyState
              className="py-16"
              icon={<Package className="size-8" />}
              title={t('products:table.empty_title')}
              description={t('products:table.empty_subtitle')}
              action={
                <Button variant="default" size="sm" onClick={onNewProduct}>
                  + {t('products:actions.create', { defaultValue: 'Créer un produit' })}
                </Button>
              }
            />
          ) : (
            <table className="w-full">
              <tbody className="divide-y divide-slate-100">
                {produits.map(produit => {
                  const stock = produit.stock ?? 0
                  const isSelected = selectedProduit?.id === produit.id
                  return (
                    <tr
                      key={produit.id}
                      data-product-id={produit.id}
                      onClick={() => onSelectProduit(produit)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectProduit(produit);
                        }
                      }}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-emerald-50 border-l-2 border-l-emerald-500' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2 px-4 w-36">
                        <div className="font-mono text-xs text-slate-500">
                          {[produit.cip1, produit.cip2, produit.cip3, produit.cip4].filter(Boolean).join(' • ') || '-'}
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className={cn("min-w-0 text-sm uppercase truncate", produit.is_service ? 'text-slate-800 font-medium' : stockClass(stock))} title={produit.name}>
                            {produit.name}
                          </span>
                          {produit.is_service && (
                            <Badge variant="secondary" className="px-2 py-0 text-[10px]">{t('products:form.service_badge')}</Badge>
                          )}
                          {produit.is_supplier_exclusive && (
                            <Badge variant="success" className="px-2 py-0 text-[10px]">{t('products:table.exclusive_badge')}</Badge>
                          )}
                          {produit.is_active === false && (
                            <Badge variant="ghost" className="px-2 py-0 text-[10px]">{t('products:table.inactive_badge')}</Badge>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer stats */}
        <div className="shrink-0 px-4 py-2 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('products:footer.global')}</span>
            <Badge variant="default" className="px-2 py-0 text-[10px]">{totalCount}</Badge>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5" title={t('products:footer.low_stock_title')}>
              <div className="size-2 rounded-full bg-amber-400" />
              <span className="text-amber-600 font-semibold text-sm">{lowStockCount}</span>
            </div>
            <div className="flex items-center gap-1.5" title={t('products:footer.out_of_stock_title')}>
              <div className="size-2 rounded-full bg-red-500" />
              <span className="text-red-600 font-semibold text-sm">{outOfStockCount}</span>
            </div>
          </div>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="shrink-0 px-4 py-2 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-400">{t('common:pagination.page_info', { page, total: totalPages })}</span>
            <div className="flex items-center gap-2">
              <PaginationControls
                page={page}
                totalPages={totalPages}
                onPageChange={onPageChange}
                isLoading={isLoading}
              />
            </div>
          </div>
        )}
      </Card>
    </>
  );
};
