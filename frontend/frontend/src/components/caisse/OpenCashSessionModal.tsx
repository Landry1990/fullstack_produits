import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { gooeyToast } from 'goey-toast'
import { cashSessionService, type PosteCaisse, type PosteVente } from '../../services/cashSessionService'
import { usePosteCaisseMode } from '../../context/PosteCaisseModeContext'
import { Monitor, Unlock, Wallet, Check, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../shadcn/dialog'
import { Card } from '../shadcn/card'
import { Badge } from '../shadcn/badge'
import { Button } from '../shadcn/button'
import { EmptyState } from '../ui/EmptyState'
import { Skeleton } from '../shadcn/skeleton'

interface OpenCashSessionModalProps {
  isOpen: boolean
  onClose: () => void
  onSessionOpened: (poste?: PosteVente) => void
  autoOpen?: boolean
}

export const OpenCashSessionModal: React.FC<OpenCashSessionModalProps> = ({
  isOpen,
  onClose,
  onSessionOpened,
  autoOpen = false
}) => {
  const { t } = useTranslation('caisse')
  const { setActivePosteVente } = usePosteCaisseMode()
  const [allCaisses, setAllCaisses] = useState<PosteCaisse[]>([])
  const [selectedPosteId, setSelectedPosteId] = useState<number | null>(null)
  const [fondCaisse, setFondCaisse] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [loadingCaisses, setLoadingCaisses] = useState(false)
  const cardRefs = useRef<Map<number, HTMLDivElement>>(new Map())
  const handleOpenSessionRef = useRef<(caisseId?: number) => void>(() => {})

  const loadCaisses = useCallback(async () => {
    setLoadingCaisses(true)
    try {
      const caisses = await cashSessionService.getAllCaisses()
      const enabledCaisses = caisses.filter((c) => c.actif !== false)
      setAllCaisses(enabledCaisses)

      const available = enabledCaisses.filter((c) => !c.est_actif)
      if (available.length > 0) {
        // Pré-sélectionner la première caisse disponible : Entrée valide directement
        setSelectedPosteId(available[0].id)
      }

      if (autoOpen && available.length === 1 && isOpen) {
        handleOpenSessionRef.current(available[0].id)
      }
    } catch {
      gooeyToast.error(t('messages.error_loading_caisses'))
    } finally {
      setLoadingCaisses(false)
    }
  }, [autoOpen, isOpen, t])

  useEffect(() => {
    if (isOpen) {
      setSelectedPosteId(null)
      setFondCaisse('')
      loadCaisses()
    }
  }, [isOpen, loadCaisses])

  // Focus la carte sélectionnée quand la sélection ou le chargement change
  useEffect(() => {
    if (!isOpen || loadingCaisses || !selectedPosteId) return
    cardRefs.current.get(selectedPosteId)?.focus()
  }, [isOpen, loadingCaisses, selectedPosteId])

  // Navigation clavier : flèches entre les caisses disponibles, Entrée ouvre la session
  useEffect(() => {
    if (!isOpen || loadingCaisses) return

    const available = allCaisses.filter((c) => !c.est_actif)

    const handleKeyDown = (e: KeyboardEvent) => {
      if (available.length === 0) return

      // Ne pas détourner les flèches quand le focus est dans le champ fond de caisse
      const inField = e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      if (inField && e.key !== 'Enter') return

      const currentIndex = available.findIndex((c) => c.id === selectedPosteId)
      const startIndex = currentIndex === -1 ? 0 : currentIndex

      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault()
        setSelectedPosteId(available[(startIndex + 1) % available.length].id)
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault()
        setSelectedPosteId(available[(startIndex - 1 + available.length) % available.length].id)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        handleOpenSessionRef.current()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, loadingCaisses, allCaisses, selectedPosteId])

  const handleOpenSession = async (caisseId?: number) => {
    const id = caisseId ?? selectedPosteId
    if (!id || isLoading) return

    const caisse = allCaisses.find((c) => c.id === id)
    if (caisse?.est_actif) {
      gooeyToast.error(t('messages.caisse_already_open'))
      return
    }

    setIsLoading(true)
    try {
      const poste = await cashSessionService.openPosteVente(id, fondCaisse || undefined)
      setActivePosteVente(poste)
      gooeyToast.success(t('messages.caisse_opened'))
      onSessionOpened(poste)
      onClose()
      setFondCaisse('')
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string } } }
      gooeyToast.error(apiErr?.response?.data?.detail || t('messages.error_opening'))
    } finally {
      setIsLoading(false)
    }
  }

  // Met à jour la ref avec la dernière version de handleOpenSession
  useEffect(() => {
    handleOpenSessionRef.current = handleOpenSession
  })

  const handleOpen = () => {
    if (!selectedPosteId) {
      gooeyToast.error(t('messages.select_post'))
      return
    }
    handleOpenSession(selectedPosteId)
  }

  const selectedCaisse = allCaisses.find((c) => c.id === selectedPosteId)
  const canOpenSelected = selectedCaisse && !selectedCaisse.est_actif

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden max-h-[90vh] flex flex-col">
        <DialogHeader className="p-6 pb-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Monitor className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-slate-900">
                {t('cash_session.open_title')}
              </DialogTitle>
              <DialogDescription className="text-sm text-slate-500 mt-1">
                {t('cash_session.select_post')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 space-y-5 flex-1 min-h-0 overflow-y-auto">
          {loadingCaisses ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          ) : allCaisses.length === 0 ? (
            <EmptyState
              className="bg-slate-50 rounded-2xl border border-slate-200"
              icon={<Monitor className="size-7" />}
              title={t('cash_session.no_caisse')}
            />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {allCaisses.map((caisse) => {
                  const isSelected = selectedPosteId === caisse.id
                  const isActive = caisse.est_actif

                  return (
                    <Card
                      key={caisse.id}
                      ref={(el) => {
                        if (el) cardRefs.current.set(caisse.id, el)
                      }}
                      role="button"
                      tabIndex={isActive ? -1 : 0}
                      aria-disabled={isActive}
                      aria-pressed={isSelected}
                      onClick={() => !isActive && setSelectedPosteId(caisse.id)}
                      onKeyDown={(e) => {
                        if (isActive) return
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          e.stopPropagation()
                          handleOpenSessionRef.current(caisse.id)
                        } else if (e.key === ' ') {
                          e.preventDefault()
                          setSelectedPosteId(caisse.id)
                        }
                      }}
                      className={`
                        relative p-4 cursor-pointer transition-all duration-200
                        ${isSelected ? 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/40' : 'border-slate-200 hover:border-emerald-300 hover:shadow-md'}
                        ${isActive ? 'opacity-60 cursor-not-allowed' : ''}
                      `}
                    >
                      <div className="flex items-start gap-4">
                        <div className={`
                          size-12 rounded-xl flex items-center justify-center shrink-0
                          ${isSelected ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}
                          ${isActive ? 'bg-amber-100 text-amber-600' : ''}
                        `}>
                          {isActive ? <Monitor className="size-6" /> : <Unlock className="size-6" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-slate-900 truncate">{caisse.nom}</p>
                            {isSelected && (
                              <div className="size-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                                <Check className="size-3" />
                              </div>
                            )}
                          </div>
                          <div className="mt-2 flex items-center gap-2 flex-wrap">
                            {isActive ? (
                              <Badge variant="default" className="bg-amber-500 hover:bg-amber-500">
                                {t('cash_session.open')}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-slate-600 border-slate-300">
                                {t('cash_session.available')}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>

              <div className="w-full">
                <label htmlFor="open-session-fond" className="block py-1 text-xs font-semibold text-slate-700">
                  {t('cash_session.initial_amount')}
                </label>
                <div className="relative">
                  <Wallet className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
                  <input
                    id="open-session-fond"
                    type="number"
                    step="0.01"
                    min={0}
                    className="w-full h-10 px-3 pl-10 rounded-lg border border-slate-200 bg-white text-right font-mono text-slate-700 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm"
                    value={fondCaisse}
                    onChange={(e) => setFondCaisse(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <label className="block py-0 text-caption text-slate-400 mt-1">
                  {t('cash_session.amount_hint')}
                </label>
              </div>
            </>
          )}
        </div>

        <DialogFooter className="p-6 pt-2 border-t border-slate-100 gap-3 shrink-0">
          <Button type="button" variant="outline" onClick={onClose} className="rounded-xl" disabled={isLoading}>
            {t('common:actions.cancel')}
          </Button>
          <Button
            type="button"
            onClick={handleOpen}
            disabled={isLoading || !selectedPosteId || !canOpenSelected || allCaisses.length === 0}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {isLoading ? (
              <Loader2 className="size-4 mr-2 animate-spin" />
            ) : (
              <><Unlock className="size-4 mr-2" /> {t('cash_session.open_btn')}</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
