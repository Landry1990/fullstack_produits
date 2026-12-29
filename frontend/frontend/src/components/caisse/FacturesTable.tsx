import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Package, Minus, Plus, Trash2, Pencil, XCircle, Ticket, Banknote, Inbox, MoreHorizontal } from 'lucide-react'
import type { Facture, FactureProduit, CouponMonnaie } from '../../types'
import { isProduitObject } from '../../types/inventory'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../shadcn/dialog'
import { Button } from '../shadcn/button'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '../shadcn/dropdown-menu'
import { Badge } from '../shadcn/badge'
import { Checkbox } from '../shadcn/checkbox'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../shadcn/table'
import { EmptyState } from '../ui/EmptyState'
import PaginationControls from '../ui/PaginationControls'
import SkeletonTable from '../ui/SkeletonTable'
import { useConfirm } from '../../hooks/useConfirm'
import { useIsTouchDevice } from '../../hooks/useIsTouchDevice'

interface FacturesTableProps {
  sortedFactures: Facture[]
  loading: boolean
  selectedRowIndex: number
  onSelectRow: (index: number) => void
  onEncaisser: (facture: Facture) => void
  onRemoveCoupon: (factureId: number) => void
  onModify: (facture: Facture) => void
  onCancel: (facture: Facture) => void
  onApplyCoupon: (facture: Facture) => void
  onUpdateProductQuantity: (factureId: number, produitId: number, newQty: number) => void
  onRemoveProduct: (factureId: number, produitId: number) => void
  couponsParFacture: Record<number, CouponMonnaie>
  user: FacturesTableUser | null // Replace with proper User type if available
  myActivePoste?: unknown | null // Poste de caisse actif de l'utilisateur courant
  selectedIds?: Set<number>
  onToggleSelect?: (id: number) => void
  onSelectAll?: () => void
  /** Controlled: when set, opens the product preview for this facture */
  forcePreviewFactureId?: number | null
  onPreviewClosed?: () => void
}

interface FacturesTableUser {
  is_superuser?: boolean
  can_modify_invoice?: boolean
  can_cancel_invoice?: boolean
  can_cash_out?: boolean
  profile?: {
    can_modify_invoice?: boolean
    can_cancel_invoice?: boolean
    can_cash_out?: boolean
  }
}

interface FactureProduitRow extends FactureProduit {
  produit_name?: string
  quantite?: number
  prix_vente?: string | number
  produit_id?: number
}

export const FacturesTable: React.FC<FacturesTableProps> = ({
  sortedFactures,
  loading,
  selectedRowIndex,
  onSelectRow,
  onEncaisser,
  onRemoveCoupon,
  onModify,
  onCancel,
  onApplyCoupon,
  onUpdateProductQuantity,
  onRemoveProduct,
  couponsParFacture,
  user,
  myActivePoste,
  selectedIds,
  onToggleSelect,
  onSelectAll,
  forcePreviewFactureId,
  onPreviewClosed
}) => {
  const { t, i18n } = useTranslation('caisse')
  const confirm = useConfirm()
  const isTouch = useIsTouchDevice()
  // Cibles tactiles ≥ 48 px : lignes et boutons agrandis sur écran tactile
  const cellPad = isTouch ? 'px-3 py-4' : 'px-3 py-2'
  const actionBtnSize = isTouch ? 'size-11' : 'size-8'
  const [previewFacture, setPreviewFacture] = useState<Facture | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const selectedRowRef = useRef<HTMLTableRowElement>(null)

  const dateLocale = i18n.language.startsWith('en') ? 'en-GB' : 'fr-FR'

  // Open preview from keyboard shortcut (controlled prop)
  useEffect(() => {
    if (forcePreviewFactureId != null) {
      const facture = sortedFactures.find(f => f.id === forcePreviewFactureId)
      if (facture) setPreviewFacture(facture)
    }
  }, [forcePreviewFactureId, sortedFactures])

  // Garder la ligne sélectionnée focalisée pour le clavier
  useEffect(() => {
    selectedRowRef.current?.focus()
  }, [selectedRowIndex])

  const canModify = user?.is_superuser || user?.can_modify_invoice || user?.profile?.can_modify_invoice
  const canCancel = user?.is_superuser || user?.can_cancel_invoice || user?.profile?.can_cancel_invoice
  // Pour encaisser : il faut la permission ET avoir une caisse ouverte (sauf superuser)
  const hasCashOutPermission = user?.is_superuser || user?.can_cash_out || user?.profile?.can_cash_out
  const hasActiveCashSession = !!myActivePoste
  const canCashOut = hasCashOutPermission && (user?.is_superuser || hasActiveCashSession)

  // Reset page if list shrinks
  useEffect(() => {
    if (page > 1 && (page - 1) * pageSize >= sortedFactures.length) setPage(1)
  }, [sortedFactures.length, page, pageSize])

  // Sync preview modal if the invoice is updated in the list
  useEffect(() => {
    if (previewFacture) {
      const updated = sortedFactures.find(f => f.id === previewFacture.id)
      if (updated) {
        setPreviewFacture(updated)
      } else {
        // If it's no longer in the list (e.g. cancelled), close the modal
        setPreviewFacture(null)
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortedFactures, previewFacture?.id])

  const totalPages = useMemo(() => Math.ceil(sortedFactures.length / pageSize), [sortedFactures.length, pageSize])
  const pagedFactures = useMemo(() => sortedFactures.slice((page - 1) * pageSize, page * pageSize), [sortedFactures, page, pageSize])

  if (loading && sortedFactures.length === 0) {
    return (
      <div className="p-4">
        <SkeletonTable rows={6} columns={8} />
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

  // Helper to get product display name
  const getProductName = (p: FactureProduitRow): string => {
    if (isProduitObject(p.produit)) {
      return p.produit.name || `#${p.produit.id}`
    }
    if (p.produit_name) return p.produit_name
    if (p.produit_nom) return p.produit_nom
    return t('table.product_placeholder', { id: p.produit })
  }

  // Get product summary text for table cell  
  const getProductsSummary = (facture: Facture): string => {
    if (!facture.produits || facture.produits.length === 0) return '-'
    const names = facture.produits.map(getProductName)
    if (names.length <= 2) return names.join(', ')
    return `${names[0]}, ${names[1]} +${names.length - 2}`
  }

  return (
    <>
      <div className="overflow-auto flex-1 min-h-0">
        <Table className="table-fixed min-w-[1080px]">
          <TableHeader className="bg-slate-100 sticky top-0 z-10 border-b border-slate-200">
            <TableRow className="hover:bg-slate-100">
              {onToggleSelect && (
                <TableHead scope="col" className="w-12 px-3 py-2 text-center">
                  <Checkbox
                    checked={selectedIds ? selectedIds.size === pagedFactures.length && pagedFactures.length > 0 : false}
                    onCheckedChange={() => { if (onSelectAll) onSelectAll() }}
                    onClick={(e) => e.stopPropagation()}
                    className="border-amber-400 data-[state=checked]:bg-amber-500"
                  />
                </TableHead>
              )}
              <TableHead scope="col" className="w-[72px] px-3 py-2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500">{t('table.ticket')}</TableHead>
              <TableHead scope="col" className="w-[128px] px-3 py-2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500">{t('table.invoice')}</TableHead>
              <TableHead scope="col" className="w-[200px] px-3 py-2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500">{t('table.client')}</TableHead>
              <TableHead scope="col" className="hidden lg:table-cell w-[100px] px-3 py-2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500">{t('table.date')}</TableHead>
              <TableHead scope="col" className="hidden xl:table-cell w-[220px] px-3 py-2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500">{t('table.products')}</TableHead>
              <TableHead scope="col" className="hidden md:table-cell w-[120px] px-3 py-2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500">{t('table.seller')}</TableHead>
              <TableHead scope="col" className="w-[120px] px-3 py-2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 text-right">{t('table.amount')}</TableHead>
              <TableHead scope="col" className="w-[170px] px-3 py-2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 text-center">{t('table.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pagedFactures.map((facture, index) => {
              // Récupérer le coupon appliqué à CETTE facture spécifique
              const couponPourCetteFacture = couponsParFacture[facture.id]
              const montantAPayer = Math.round(
                (facture.part_client != null
                  ? Number(facture.part_client)
                  : Number(facture.total_ttc))
                - (couponPourCetteFacture ? Number(couponPourCetteFacture.montant) : 0)
              )
              const hasTiersPayant = facture.part_client != null && Number(facture.part_client) >= 0 && Number(facture.part_client) < Number(facture.total_ttc)
              const isSelected = index === selectedRowIndex
              
              const isChecked = selectedIds ? selectedIds.has(facture.id) : false

              return (
                <tr 
                  key={facture.id} 
                  ref={(el) => { if (isSelected) selectedRowRef.current = el }}
                  tabIndex={-1}
                  aria-selected={isSelected}
                  className={`cursor-pointer transition-all border-b border-slate-100 outline-none focus:ring-2 focus:ring-inset focus:ring-sky-200 ${
                    isChecked
                      ? 'bg-amber-50 border-l-4 border-amber-500'
                      : isSelected 
                        ? 'bg-sky-50 border-l-4 border-sky-500 font-medium' 
                        : 'hover:bg-slate-50'
                  }`}
                  onClick={() => onSelectRow(index)}
                  onDoubleClick={() => {
                    if (user?.can_cash_out || user?.is_superuser) {
                      onEncaisser(facture)
                    }
                  }}
                >
                  {onToggleSelect && (
                    <TableCell className={`${cellPad} text-center`} onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={isChecked}
                        onCheckedChange={() => { if (onToggleSelect) onToggleSelect(facture.id) }}
                        className="border-amber-400 data-[state=checked]:bg-amber-500"
                      />
                    </TableCell>
                  )}
                  <TableCell className={`${cellPad}`}>
                    <span className="inline-flex items-center justify-center min-w-[1.75rem] px-2 h-6 rounded-md bg-slate-800 text-white text-xs font-bold shadow-sm">
                      {facture.session_ticket_number || '?'}
                    </span>
                  </TableCell>
                  <TableCell className={`${cellPad}`}>
                    <div className="font-bold text-sky-600">#{facture.numero_facture}</div>
                    {hasTiersPayant && (
                      <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-200 mt-1 text-caption">{t('table.tiers_payant')}</Badge>
                    )}
                    {couponPourCetteFacture && (
                      <Badge variant="outline" className="bg-emerald-100 text-emerald-700 border-emerald-200 mt-1 text-caption">{t('table.coupon_applied')}</Badge>
                    )}
                  </TableCell>
                  <TableCell className={`${cellPad}`}>
                    <div className="truncate font-bold" title={facture.client_name || t('table.passerby_client')}>{facture.client_name || t('table.passerby_client')}</div>
                  </TableCell>
                  <TableCell className={`${cellPad} text-label hidden lg:table-cell text-slate-600`}>
                    <div className="font-medium">{new Date(facture.date).toLocaleDateString(dateLocale, {
                      day: '2-digit',
                      month: '2-digit',
                      year: '2-digit'
                    })}</div>
                    <div className="text-slate-400">{new Date(facture.date).toLocaleTimeString(dateLocale, {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}</div>
                  </TableCell>
                  <TableCell className={`hidden ${cellPad} text-label xl:table-cell`}>
                    <button
                      type="button"
                      className="block w-full truncate text-left font-medium text-sky-600 hover:text-sky-700 hover:underline"
                      onClick={(e) => {
                        e.stopPropagation()
                        setPreviewFacture(facture)
                      }}
                      onDoubleClick={(e) => e.stopPropagation()}
                      title={t('table.view_products')}
                      aria-label={t('table.view_products')}
                    >
                      {getProductsSummary(facture)}
                    </button>
                  </TableCell>
                  <TableCell className={`hidden ${cellPad} text-label md:table-cell`}>
                    <div className="truncate font-medium" title={facture.created_by_name || '-'}>{facture.created_by_name || '-'}</div>
                  </TableCell>
                  <TableCell className={`whitespace-nowrap ${cellPad} text-right font-mono text-lg font-bold text-slate-800`}>
                    {montantAPayer} {t('common:currency_symbol', 'F')}
                    {couponPourCetteFacture && (
                      <div className="text-xs font-normal text-slate-500 line-through flex items-center justify-end gap-1">
                        {hasTiersPayant ? Number(facture.part_client) : Number(facture.total_ttc)} {t('common:currency_symbol', 'F')}
                         <Button
                          variant="ghost"
                          size="icon"
                          className={`${isTouch ? 'size-8' : 'size-4'} text-red-500 hover:bg-red-50`}
                          onClick={(e) => {
                            e.stopPropagation()
                            onRemoveCoupon(facture.id)
                          }}
                          onDoubleClick={(e) => e.stopPropagation()}
                          title={t('table.remove_coupon')}
                          aria-label={t('table.remove_coupon')}
                        >
                          <XCircle className="size-3" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className={`${cellPad} text-center`}>
                    <div className="flex justify-center items-center gap-2">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className={`${actionBtnSize} shrink-0 text-slate-500 hover:text-slate-800`}
                            onClick={(e) => e.stopPropagation()}
                            onDoubleClick={(e) => e.stopPropagation()}
                            title={t('table.actions')}
                            aria-label={t('table.actions')}
                          >
                            <MoreHorizontal className="size-4" aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          onClick={(e) => e.stopPropagation()}
                          onDoubleClick={(e) => e.stopPropagation()}
                        >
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
                            className="text-red-600 focus:bg-red-50 focus:text-red-700 dark:text-red-400 dark:focus:bg-red-950 dark:focus:text-red-300"
                          >
                            <Trash2 className="mr-2 size-4" aria-hidden="true" />
                            {t('table.cancel')}
                          </DropdownMenuItem>
                          {!couponPourCetteFacture && (
                            <DropdownMenuItem onSelect={() => onApplyCoupon(facture)}>
                              <Ticket className="mr-2 size-4" aria-hidden="true" />
                              {t('table.apply_coupon')}
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <Button
                        variant="default"
                        size="sm"
                        className={`bg-emerald-600 text-white hover:bg-emerald-700 gap-1 shadow-sm ${isTouch ? 'h-11 px-4 text-base' : 'h-8 px-3'}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          onEncaisser(facture)
                        }}
                        onDoubleClick={(e) => e.stopPropagation()}
                        disabled={!canCashOut}
                        title={!canCashOut
                          ? (!hasActiveCashSession && !user?.is_superuser
                            ? t('table.open_cash_register_first')
                            : t('table.not_authorized'))
                          : t('table.cash_in')}
                        aria-label={!canCashOut
                          ? (!hasActiveCashSession && !user?.is_superuser
                            ? t('table.open_cash_register_first')
                            : t('table.not_authorized'))
                          : t('table.cash_in')}
                      >
                        <Banknote className="size-4" />
                        {t('table.cash_in')}
                      </Button>
                    </div>
                  </TableCell>
                </tr>
              )
            })}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {sortedFactures.length > 0 && (
        <div className="shrink-0 bg-white border-t border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-3">
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }}
              className="h-7 px-2 rounded-md border border-slate-200 bg-white text-xs text-slate-600 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 outline-none"
              aria-label={t('rows_per_page')}
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span className="text-slate-500">
              {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, sortedFactures.length)} {t('common:pagination.of')} {sortedFactures.length}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span className="px-3 py-1.5 text-sm font-medium text-slate-600 bg-slate-100 rounded-md">{page}/{totalPages}</span>
            <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        </div>
      )}

      {/* Products Preview Popup */}
      <Dialog open={!!previewFacture} onOpenChange={(open) => { if (!open) { setPreviewFacture(null); onPreviewClosed?.(); } }}>
        <DialogContent className="max-w-full sm:max-w-2xl p-0 gap-0 overflow-hidden max-h-[90vh] flex flex-col" aria-labelledby="preview-title" aria-describedby="preview-desc">
          <DialogHeader className="px-6 py-5 border-b border-slate-200 bg-gradient-to-r from-emerald-50 via-white to-sky-50 shrink-0">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-white shadow-sm flex items-center justify-center text-emerald-600">
                <Package className="size-5" />
              </div>
              <div className="min-w-0">
                <DialogTitle id="preview-title" className="text-lg font-bold text-slate-800 truncate">
                  {t('table.products_preview_title', { numero: previewFacture?.numero_facture })}
                </DialogTitle>
                <DialogDescription id="preview-desc" className="text-xs text-slate-500 truncate">
                  {t('table.seller')} : {previewFacture?.created_by_name || '?'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="p-6 flex-1 min-h-0 overflow-y-auto">
            {previewFacture?.produits && previewFacture.produits.length > 0 ? (
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <Table className="table-fixed">
                  <TableHeader>
                    <TableRow className="bg-slate-50 hover:bg-slate-50">
                      <TableHead scope="col" className="px-3 py-2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500">{t('table.product')}</TableHead>
                      <TableHead scope="col" className="w-32 px-3 py-2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 text-center">{t('table.quantity')}</TableHead>
                      <TableHead scope="col" className="w-28 px-3 py-2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 text-right">{t('table.unit_price_short')}</TableHead>
                      <TableHead scope="col" className="w-28 px-3 py-2 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-500 text-right">{t('table.total')}</TableHead>
                      <TableHead scope="col" className="w-10 px-3 py-2 text-center"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewFacture.produits.map((p: FactureProduitRow, _idx: number) => {
                      const name = getProductName(p)
                      const qty = p.quantity || p.quantite || 1
                      const price = Number(p.selling_price || p.prix_vente || 0)
                      const canModify = user?.is_superuser || user?.profile?.can_modify_invoice || user?.can_modify_invoice

                      return (
                        <TableRow key={p.id ?? p.produit_id ?? p.produit ?? `row-${name}-${p.lot}`} className="group">
                          <TableCell className={`${cellPad}`}>
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-800">{name}</span>
                              {p.lot && <span className="text-caption text-slate-400">Lot: {p.lot}</span>}
                            </div>
                          </TableCell>
                          <TableCell className={`${cellPad} text-center`}>
                            <div className="flex items-center justify-center gap-1">
                              {canModify ? (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-7 text-red-600 hover:bg-red-50"
                                    aria-label={t('table.decrease_quantity')}
                                    onClick={async (e) => {
                                      e.stopPropagation();
                                      if (qty > 1) {
                                        onUpdateProductQuantity(previewFacture.id, p.produit as number, qty - 1);
                                      } else if (await confirm({
                                        title: t('common:confirmation'),
                                        message: t('confirm_delete_product', { name }),
                                        confirmText: t('common:confirm'),
                                        variant: 'danger'
                                      })) {
                                        onRemoveProduct(previewFacture.id, p.produit as number);
                                      }
                                    }}
                                  >
                                    <Minus className="size-3.5" />
                                  </Button>
                                  <span className="font-bold min-w-[1.5rem] text-sm">{qty}</span>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-7 text-emerald-600 hover:bg-emerald-50"
                                    aria-label={t('table.increase_quantity')}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onUpdateProductQuantity(previewFacture.id, p.produit as number, qty + 1);
                                    }}
                                  >
                                    <Plus className="size-3.5" />
                                  </Button>
                                </>
                              ) : (
                                <span className="font-bold min-w-[1.5rem] text-sm">{qty}</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className={`${cellPad} text-right font-mono text-sm text-slate-600`}>{Math.round(price)} {t('common:currency_symbol', 'F')}</TableCell>
                          <TableCell className={`${cellPad} text-right font-mono font-bold text-sm text-slate-800`}>{Math.round(qty * price)} {t('common:currency_symbol', 'F')}</TableCell>
                          <TableCell className={`${cellPad} text-right`}>
                            {canModify && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 text-red-600 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-opacity"
                                aria-label={t('common:delete')}
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  if (await confirm({
                                    title: t('common:confirmation'),
                                    message: t('confirm_delete_product', { name }),
                                    confirmText: t('common:confirm'),
                                    variant: 'danger'
                                  })) {
                                    onRemoveProduct(previewFacture.id, p.produit as number);
                                  }
                                }}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-t border-slate-200">
                  <span className="text-sm font-semibold text-slate-600">{t('table.total_ttc')}</span>
                  <span className="text-lg font-bold font-mono text-emerald-600">
                    {Math.round(Number(previewFacture.total_ttc))} {t('common:currency_symbol', 'F')}
                  </span>
                </div>
              </div>
            ) : (
              <EmptyState
                compact
                icon={<Package className="size-6" />}
                title={t('table.no_products')}
              />
            )}
          </div>

          <DialogFooter className="px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0">
            <Button variant="outline" onClick={() => setPreviewFacture(null)}>
              {t('table.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
