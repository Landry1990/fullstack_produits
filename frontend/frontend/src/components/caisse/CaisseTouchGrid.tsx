import React, { useState, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Banknote, Calendar, Inbox, MoreHorizontal, Pencil, Ticket, Trash2, User, XCircle } from 'lucide-react'
import type { Facture, FactureProduit, CouponMonnaie } from '../../types'
import { isProduitObject } from '../../types/inventory'
import { Button } from '../shadcn/button'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '../shadcn/dropdown-menu'
import { Badge } from '../shadcn/badge'
import { Checkbox } from '../shadcn/checkbox'
import { EmptyState } from '../ui/EmptyState'
import PaginationControls from '../ui/PaginationControls'

interface CaisseTouchGridProps {
  sortedFactures: Facture[]
  loading: boolean
  onEncaisser: (facture: Facture) => void
  onRemoveCoupon: (factureId: number) => void
  onModify: (facture: Facture) => void
  onCancel: (facture: Facture) => void
  onApplyCoupon: (facture: Facture) => void
  couponsParFacture: Record<number, CouponMonnaie>
  user: {
    is_superuser?: boolean
    can_modify_invoice?: boolean
    can_cancel_invoice?: boolean
    can_cash_out?: boolean
    profile?: {
      can_modify_invoice?: boolean
      can_cancel_invoice?: boolean
      can_cash_out?: boolean
    }
  } | null
  myActivePoste?: unknown | null
  selectedIds?: Set<number>
  onToggleSelect?: (id: number) => void
}

/**
 * Vue tactile de la caisse centralisée : les factures en attente sont
 * affichées en grandes cartes POS (montant géant, bouton « Encaisser »
 * pleine largeur ≥ 56 px) au lieu du tableau dense conçu clavier-souris.
 */
export const CaisseTouchGrid: React.FC<CaisseTouchGridProps> = ({
  sortedFactures,
  loading,
  onEncaisser,
  onRemoveCoupon,
  onModify,
  onCancel,
  onApplyCoupon,
  couponsParFacture,
  user,
  myActivePoste,
  selectedIds,
  onToggleSelect,
}) => {
  const { t, i18n } = useTranslation('caisse')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(24)

  const dateLocale = i18n.language.startsWith('en') ? 'en-GB' : 'fr-FR'

  const canModify = user?.is_superuser || user?.can_modify_invoice || user?.profile?.can_modify_invoice
  const canCancel = user?.is_superuser || user?.can_cancel_invoice || user?.profile?.can_cancel_invoice
  const hasCashOutPermission = user?.is_superuser || user?.can_cash_out || user?.profile?.can_cash_out
  const hasActiveCashSession = !!myActivePoste
  const canCashOut = hasCashOutPermission && (user?.is_superuser || hasActiveCashSession)

  useEffect(() => {
    if (page > 1 && (page - 1) * pageSize >= sortedFactures.length) setPage(1)
  }, [sortedFactures.length, page, pageSize])

  const totalPages = useMemo(() => Math.ceil(sortedFactures.length / pageSize), [sortedFactures.length, pageSize])
  const pagedFactures = useMemo(() => sortedFactures.slice((page - 1) * pageSize, page * pageSize), [sortedFactures, page, pageSize])

  if (loading && sortedFactures.length === 0) {
    return (
      <div className="grid gap-4 p-4 grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-56 rounded-2xl bg-slate-100 animate-pulse" />
        ))}
      </div>
    )
  }

  if (sortedFactures.length === 0) {
    return (
      <EmptyState
        className="py-16 bg-white"
        icon={<Inbox className="size-8" />}
        title={t('no_pending')}
        description={t('no_pending_desc')}
      />
    )
  }

  const getProductName = (p: FactureProduit & { produit_name?: string; produit_nom?: string }): string => {
    if (isProduitObject(p.produit)) return p.produit.name || `#${p.produit.id}`
    if (p.produit_name) return p.produit_name
    if (p.produit_nom) return p.produit_nom
    return t('table.product_placeholder', { id: p.produit })
  }

  const getProductsSummary = (facture: Facture): string => {
    if (!facture.produits || facture.produits.length === 0) return '-'
    const names = facture.produits.map(getProductName)
    if (names.length <= 2) return names.join(', ')
    return `${names[0]}, ${names[1]} +${names.length - 2}`
  }

  return (
    <>
      <div className="overflow-auto flex-1 min-h-0">
        <div className="grid gap-4 p-4 grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
          {pagedFactures.map((facture) => {
            const coupon = couponsParFacture[facture.id]
            const montantAPayer = Math.round(
              (facture.part_client != null
                ? Number(facture.part_client)
                : Number(facture.total_ttc))
              - (coupon ? Number(coupon.montant) : 0)
            )
            const hasTiersPayant = facture.part_client != null
              && Number(facture.part_client) >= 0 && Number(facture.part_client) < Number(facture.total_ttc)
            const isChecked = selectedIds ? selectedIds.has(facture.id) : false

            return (
              <div
                key={facture.id}
                className={`relative flex flex-col rounded-2xl border-2 bg-white shadow-sm transition-colors ${
                  isChecked ? 'border-amber-400 bg-amber-50/50' : 'border-slate-200'
                }`}
              >
                {onToggleSelect && (
                  <div className="absolute top-3 right-3 z-10" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={isChecked}
                      onCheckedChange={() => onToggleSelect(facture.id)}
                      className="size-6 border-amber-400 data-[state=checked]:bg-amber-500"
                      aria-label={facture.numero_facture ?? undefined}
                    />
                  </div>
                )}

                <div className="p-4 pb-3 space-y-2">
                  <div className="flex items-center gap-2 pr-8">
                    <span className="inline-flex items-center justify-center min-w-[2.25rem] px-2.5 h-9 rounded-lg bg-slate-800 text-white text-base font-bold shadow-sm">
                      {facture.session_ticket_number || '?'}
                    </span>
                    <span className="font-bold text-sky-600 text-lg">#{facture.numero_facture}</span>
                    {hasTiersPayant && (
                      <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-200">{t('table.tiers_payant')}</Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-lg font-bold text-slate-800">
                    <User className="size-5 shrink-0 text-slate-400" />
                    <span className="truncate" title={facture.client_name || t('table.passerby_client')}>
                      {facture.client_name || t('table.passerby_client')}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-sm text-slate-500">
                    <Calendar className="size-4 shrink-0" />
                    <span>
                      {new Date(facture.date).toLocaleDateString(dateLocale, { day: '2-digit', month: '2-digit' })}
                      {' · '}
                      {new Date(facture.date).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })}
                      {facture.created_by_name ? ` · ${facture.created_by_name}` : ''}
                    </span>
                  </div>

                  <div className="text-sm text-slate-500 truncate" title={getProductsSummary(facture)}>
                    {getProductsSummary(facture)}
                  </div>

                  <div className="pt-1">
                    <div className="font-mono text-4xl font-bold text-slate-800 leading-none">
                      {montantAPayer} <span className="text-xl font-semibold text-slate-500">{t('common:currency_symbol', 'F')}</span>
                    </div>
                    {coupon && (
                      <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-slate-500">
                        <span className="line-through">
                          {hasTiersPayant ? Number(facture.part_client) : Number(facture.total_ttc)} {t('common:currency_symbol', 'F')}
                        </span>
                        <Badge variant="outline" className="bg-emerald-100 text-emerald-700 border-emerald-200">{t('table.coupon_applied')}</Badge>
                        <button
                          type="button"
                          className="inline-flex items-center justify-center size-8 rounded text-red-500 hover:bg-red-50"
                          onClick={() => onRemoveCoupon(facture.id)}
                          title={t('table.remove_coupon')}
                          aria-label={t('table.remove_coupon')}
                        >
                          <XCircle className="size-5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-auto p-3 pt-0 flex gap-2">
                  <Button
                    className="flex-1 h-14 text-lg font-bold bg-emerald-600 text-white hover:bg-emerald-700 gap-2 shadow-sm rounded-xl"
                    onClick={() => onEncaisser(facture)}
                    disabled={!canCashOut}
                    title={!canCashOut
                      ? (!hasActiveCashSession && !user?.is_superuser
                        ? t('table.open_cash_register_first')
                        : t('table.not_authorized'))
                      : t('table.cash_in')}
                  >
                    <Banknote className="size-6" />
                    {t('table.cash_in')}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline"
                        className="size-14 shrink-0 rounded-xl text-slate-500 hover:text-slate-800"
                        aria-label={t('table.actions')}
                      >
                        <MoreHorizontal className="size-6" aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onSelect={() => onModify(facture)}
                        disabled={!canModify}
                        title={canModify ? t('table.modify') : t('table.not_authorized')}
                      >
                        <Pencil className="mr-2 size-4" aria-hidden="true" />
                        {t('table.modify')}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => onCancel(facture)}
                        disabled={!canCancel}
                        title={canCancel ? t('table.cancel') : t('table.not_authorized')}
                        className="text-red-600 focus:bg-red-50 focus:text-red-700"
                      >
                        <Trash2 className="mr-2 size-4" aria-hidden="true" />
                        {t('table.cancel')}
                      </DropdownMenuItem>
                      {!coupon && (
                        <DropdownMenuItem onSelect={() => onApplyCoupon(facture)}>
                          <Ticket className="mr-2 size-4" aria-hidden="true" />
                          {t('table.apply_coupon')}
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {sortedFactures.length > 0 && (
        <div className="shrink-0 bg-white border-t border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }}
              className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-base text-slate-600 focus:border-emerald-500 outline-none"
              aria-label={t('rows_per_page')}
            >
              <option value={12}>12</option>
              <option value={24}>24</option>
              <option value={48}>48</option>
            </select>
            <span className="text-slate-500">
              {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, sortedFactures.length)} {t('common:pagination.of')} {sortedFactures.length}
            </span>
          </div>
          {totalPages > 1 && (
            <PaginationControls
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          )}
        </div>
      )}
    </>
  )
}
