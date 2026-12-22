
import { useCallback } from 'react';
import type { TFunction } from 'i18next';
import api from '../services/api';
import { gooeyToast } from 'goey-toast';
import { getApiErrorDetail } from '../utils/errorHandling';
import { calculateLineTotal } from '../utils/finance';
import { safeStorage } from '../utils/storage';
import { generateUUID } from '../utils/uuid';
import { getLotPrice } from '../utils/lotPricing';
import { useConfirm } from './useConfirm';
import type { Facture, LigneFacture, TotalsData, User, Client, LotAllocation } from '../types';
import type { PosteVente } from '../services/cashSessionService';
import type { OrdonnanceData } from '../components/OrdonnanceModal';
import type { useFacturationClients } from './useFacturationClients';
import type { useFacturationUI } from './useFacturationUI';
import type { usePendingSales } from './usePendingSales';
import type { useProductSearch } from './useProductSearch';

export interface UseFacturationActionsProps {
    apiBaseUrl?: string;
    cart: {
        lignesFacture: LigneFacture[];
        setLignesFacture: React.Dispatch<React.SetStateAction<LigneFacture[]>>;
    };
    clientsHook: ReturnType<typeof useFacturationClients>;
    ui: ReturnType<typeof useFacturationUI>;
    totals: TotalsData & { tauxCouverture: number; partPatient: number };
    pendingSales: ReturnType<typeof usePendingSales>;
    setLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;
    t: TFunction;
    productSearch: ReturnType<typeof useProductSearch>;
    searchInputRef: React.RefObject<HTMLInputElement | null>;
    paymentInputRef: React.RefObject<HTMLInputElement | null>;
    pendingPrintFacture: Facture | null;
    setPendingPrintFacture: (f: Facture | null) => void;
    setShowClientNameModal: (show: boolean) => void;
    secureUpdateQuantite: (lineId: string, qty: number) => void;
    user: User | null;
    myActivePoste?: PosteVente | null;
    postesCaisses?: { id: number }[];
    isRetrocession?: boolean;
    setIsRetrocession?: (value: boolean) => void;
    isFactureA4?: boolean;
    setIsFactureA4?: (value: boolean) => void;
}

export function useFacturationActions({
    cart,
    clientsHook,
    ui,
    totals,
    pendingSales,
    setLoading,
    setError,
    t,
    productSearch,
    searchInputRef,
    paymentInputRef,
    pendingPrintFacture,
    setPendingPrintFacture,
    setShowClientNameModal,
    secureUpdateQuantite,
    user,
    myActivePoste,
    postesCaisses: _postesCaisses,
    isRetrocession,
    setIsRetrocession,
    isFactureA4,
    setIsFactureA4
}: UseFacturationActionsProps) {
    const confirm = useConfirm();

    const handleProforma = useCallback(async () => {
        if (cart.lignesFacture.length === 0) return
        setLoading(true)

        // Ouvrir le popup AVANT les appels async pour conserver le contexte du clic utilisateur
        // et éviter le blocage par le navigateur.
        let printWindow: Window | null = null
        try {
            printWindow = window.open('about:blank', '_blank')
        } catch { /* ignore */ }
        if (!printWindow) {
            gooeyToast.error(t('common:popup_blocked'))
            setLoading(false)
            return
        }

        try {
            const facturePayload = {
                client: clientsHook.useManualClient ? null : clientsHook.selectedClient,
                client_name_override: clientsHook.useManualClient ? clientsHook.manualClientName : null,
                remise: totals.remiseMontant.toString(),
                tva: '0',
                status: 'PROF',
                ayant_droit: clientsHook.selectedAyantDroit,
                part_client: (clientsHook.selectedClient && clientsHook.clients.find((c: Client) => c.id === clientsHook.selectedClient)?.client_type === 'PROFESSIONNEL' && totals.tauxCouverture > 0) ? totals.partPatient : null
            }
            const { data: createdFacture } = await api.post('factures/', facturePayload)

            const produitsPayload = cart.lignesFacture.map((ligne: LigneFacture) => {
                const prixUnitaire = Number(ligne.prix_unitaire)
                const remiseProduit = Number(ligne.remise_produit)
                const prixNet = prixUnitaire * (1 - remiseProduit / 100)
                // Pas de lots sur un devis : aucun déstockage n'a lieu, le lot
                // sera choisi (ou alloué en FEFO) lors de la conversion en facture.
                return {
                    facture: createdFacture.id,
                    produit: ligne.produit.id,
                    quantity: Number(ligne.quantite),
                    selling_price: prixNet.toString(),
                    discount: (prixUnitaire - prixNet).toFixed(0),
                    stock_lot: null,
                    lot: null,
                    date_expiration: ligne.produit.expire_date || null,
                }
            })

            await api.post('facture-produits/bulk_create/', { items: produitsPayload })

            printWindow.location.href = `/app/print-invoice/${createdFacture.id}?type=proforma`
            printWindow.focus?.()
            gooeyToast.success(t('facturation:messages.proforma_success'))

            cart.setLignesFacture([])
            ui.setMontantPaye('')
            ui.setModePaiement('especes')
            ui.setPaiements([{ mode: 'especes', montant: 0 }])
            clientsHook.setSelectedClient(null)
            clientsHook.setManualClientName('')
            ui.setTicketCaisse(null)
        } catch (_error) {
            try { printWindow.close() } catch { /* ignore */ }
            gooeyToast.error(t('facturation:messages.proforma_error'))
        } finally {
            setLoading(false)
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cart.lignesFacture, clientsHook, totals, ui, setLoading])

    const handleBonDeLivraison = useCallback(async () => {
        if (cart.lignesFacture.length === 0) {
            gooeyToast.error(t('facturation:messages.cart_empty'))
            return
        }
        if (ui.isModificationMode && ui.modificationInvoiceId) {
            const w = window.open(`/app/print-invoice/${ui.modificationInvoiceId}?type=BL`, '_blank')
            if (!w) gooeyToast.error(t('common:popup_blocked'))
            return
        }

        setLoading(true)

        // Ouvrir le popup AVANT les appels async pour conserver le contexte du clic utilisateur.
        let printWindow: Window | null = null
        try {
            printWindow = window.open('about:blank', '_blank')
        } catch { /* ignore */ }
        if (!printWindow) {
            gooeyToast.error(t('common:popup_blocked'))
            setLoading(false)
            return
        }

        try {
            const facturePayload = {
                client: clientsHook.selectedClient || null,
                client_name_override: clientsHook.manualClientName || null,
                ayant_droit: clientsHook.selectedAyantDroit || null,
                status: 'PROF',
                remise: Number(ui.remiseGlobale) || 0,
                notes: "Généré via Bon de Livraison"
            }

            const res = await api.post('factures/', facturePayload)
            const createdFacture = res.data

            const produitsPayload = cart.lignesFacture.map((ligne: LigneFacture) => {
                const prixUnitaire = Number(ligne.prix_unitaire)
                const remiseProduit = Number(ligne.remise_produit) || 0
                const prixNet = prixUnitaire * (1 - remiseProduit / 100)
                const lotIdNum = ligne.lotId && !isNaN(Number(ligne.lotId)) ? Number(ligne.lotId) : null

                return {
                    facture: createdFacture.id,
                    produit: ligne.produit.id,
                    produit_nom: ligne.produit.name,
                    quantity: Number(ligne.quantite),
                    selling_price: prixNet.toFixed(2),
                    discount: (prixUnitaire - prixNet).toFixed(2),
                    stock_lot_id: lotIdNum,
                    lot: ligne.lotText || null,
                    date_expiration: ligne.lotExpiration || ligne.produit.expire_date || null,
                    lot_allocations: ligne.lotAllocations && ligne.lotAllocations.length > 0
                        ? ligne.lotAllocations.map(a => ({
                            lot_id: Number(a.lotId),
                            quantity: Number(a.quantity),
                            selling_price: a.sellingPrice ? Number(a.sellingPrice) : undefined,
                        }))
                        : undefined,
                }
            })

            await api.post('facture-produits/bulk_create/', { items: produitsPayload })

            printWindow.location.href = `/app/print-invoice/${createdFacture.id}?type=BL`
            printWindow.focus?.()

            ui.setModificationInvoiceId(createdFacture.id)
            ui.setModificationInvoiceStatus('PROF')
            ui.setIsModificationMode(true)

            gooeyToast.success(t('facturation:messages.delivery_note_success'))
        } catch (error) {
            try { printWindow.close() } catch { /* ignore */ }
            gooeyToast.error(t('facturation:messages.delivery_note_error', { error: error instanceof Error ? error.message : t('common:messages.error_generic') }))
        } finally {
            setLoading(false)
        }
    }, [cart.lignesFacture, clientsHook, ui, setLoading, t])

    const handleImprimerFacture = useCallback(async (facture: Facture) => {
        if (!facture) {
            setError(t('facturation:messages.no_invoice_to_print'));
            return;
        }
        try {
            if (facture.id) {
                const w = window.open(`/app/print-invoice/${facture.id}`, '_blank')
                if (!w) setError(t('common:popup_blocked'))
            }
        } catch (err) {
            setError(getApiErrorDetail(err, t('facturation:messages.print_error')))
        }
    }, [setError, t])

    const handleConfirmPrintClientName = useCallback(async (clientNameInput: string) => {
        if (!pendingPrintFacture) return;

        // Ouvrir le popup AVANT l'appel API pour conserver le contexte du clic utilisateur.
        let printWindow: Window | null = null;
        try {
            printWindow = window.open('about:blank', '_blank');
        } catch { /* ignore */ }
        if (!printWindow) {
            gooeyToast.error(t('common:popup_blocked'));
            setShowClientNameModal(false);
            setPendingPrintFacture(null);
            setTimeout(() => searchInputRef.current?.focus(), 100);
            return;
        }

        try {
            await api.patch(`factures/${pendingPrintFacture.id}/`,
                { client_name_override: clientNameInput }
            );
            gooeyToast.success(t('facturation:messages.client_name_updated'));
            let url = `/app/print-invoice/${pendingPrintFacture.id}`;
            if (clientNameInput) url += `?client_name=${encodeURIComponent(clientNameInput)}`;
            printWindow.location.href = url;
            printWindow.focus?.();
        } catch (err) {
            try { printWindow.close(); } catch { /* ignore */ }
            gooeyToast.error(getApiErrorDetail(err, t('facturation:messages.client_name_update_error')));
        } finally {
            setShowClientNameModal(false);
            setPendingPrintFacture(null);
            setTimeout(() => searchInputRef.current?.focus(), 100);
        }
    }, [pendingPrintFacture, setShowClientNameModal, setPendingPrintFacture, searchInputRef, t])

    const ouvrirModalPaiement = useCallback((facture?: Facture) => {
        // Bloquer si aucun poste de vente actif pour l'utilisateur courant
        if (!myActivePoste) {
            setError(t('facturation:messages.no_cash_register_open'))
            return
        }
        if (facture) {
            ui.setMontantPaye(Math.ceil(Number(facture.total_ttc)).toString())
            ui.openPaymentModal(facture)
        } else {
            if (!clientsHook.selectedClient) {
                setError(t('facturation:messages.select_client'))
                return
            }
            if (cart.lignesFacture.length === 0) {
                setError(t('facturation:messages.add_product'))
                return
            }
            // Arrondi par excès : jamais moins que le montant dû exact
            // (totaux décimaux, ex. majoration pro) → rendu monnaie ≥ 0.
            const montantInitial = totals.tauxCouverture > 0 ? totals.partPatient : totals.totalTtc
            ui.setMontantPaye(Math.ceil(montantInitial).toString())
            ui.openPaymentModal()
        }
        ui.setModePaiement('especes')
        ui.setReference('')
        ui.setPaiements([])
        setTimeout(() => {
            paymentInputRef.current?.focus()
            paymentInputRef.current?.select()
        }, 100)
    }, [ui, clientsHook.selectedClient, cart.lignesFacture.length, totals.totalTtc, totals.tauxCouverture, totals.partPatient, setError, paymentInputRef, myActivePoste, t])

    const handleSendWhatsApp = useCallback(async () => {
        if (!ui.ticketCaisse || !ui.ticketCaisse.facture || typeof ui.ticketCaisse.facture === 'number') return
        const facture = ui.ticketCaisse.facture as unknown as { id: number; client: number | { phone?: string }; client_phone?: string }
        const clientPhone = (typeof facture.client === 'object' ? facture.client?.phone : '') || facture.client_phone
        const phone = window.prompt(t('facturation:messages.enter_whatsapp_number'), clientPhone || '')
        if (!phone) return

        setLoading(true)
        try {
            const response = await api.post(`factures/${facture.id}/send_whatsapp/`, { phone: phone })
            gooeyToast.success(response.data.detail || t('facturation:messages.whatsapp_sent'))
        } catch (err) {
            gooeyToast.error(getApiErrorDetail(err, t('facturation:messages.whatsapp_send_error')))
        } finally {
            setLoading(false)
        }
    }, [ui.ticketCaisse, t, setLoading])

    const handleSendTelegram = useCallback(async () => {
        if (!ui.ticketCaisse || !ui.ticketCaisse.facture || typeof ui.ticketCaisse.facture === 'number') return
        const facture = ui.ticketCaisse.facture as unknown as { id: number }

        setLoading(true)
        try {
            const response = await api.post(`factures/${facture.id}/send_telegram/`)
            gooeyToast.success(response.data.detail || t('facturation:messages.telegram_sent'))
        } catch (err) {
            gooeyToast.error(getApiErrorDetail(err, t('facturation:messages.telegram_send_error')))
        } finally {
            setLoading(false)
        }
    }, [ui.ticketCaisse, t, setLoading])

    const handleOrdonnanceSave = useCallback(async (data: OrdonnanceData) => {
        setLoading(true);
        try {
            const lignesForBackend = data.lignes.map((ligne) => ({
                produit: ligne.produit_id,
                produit_nom: ligne.produit_nom,
                quantite: ligne.quantite,
                surveillance_category: ligne.surveillance_category
            }));
            const payload = {
                patient_nom: data.patient_nom,
                prescripteur_nom: data.prescripteur_nom,
                facture: ui.pendingOrdonnanceFacture?.id || null,
                lignes: lignesForBackend
            };
            await api.post('ordonnancier/', payload);
            gooeyToast.success(t('prescriptions:messages.save_success'));
            ui.setShowOrdonnanceModal(false);
            ui.setPendingOrdonnanceFacture(null);
        } catch (err) {
            gooeyToast.error(t('prescriptions:messages.save_error') + ": " + getApiErrorDetail(err, err instanceof Error ? err.message : t('common:messages.error_generic')));
        } finally {
            setLoading(false);
        }
    }, [ui, t, setLoading])

    const handleQuantityShortcut = useCallback((qty: number) => {
        if (cart.lignesFacture.length > 0) {
            const lastLine = cart.lignesFacture[cart.lignesFacture.length - 1];
            secureUpdateQuantite(lastLine.lineId, qty);
            gooeyToast.success(t('facturation:messages.quantity_updated', { qty, product: lastLine.produit.name }));
        } else {
            gooeyToast.error(t('facturation:messages.quantity_cart_empty'));
        }
    }, [cart.lignesFacture, secureUpdateQuantite, t])

    const handleLotSelect = useCallback((allocations: LotAllocation[] | null) => {
        const product = ui.lotModal.product;
        const targetLineId = ui.lotModal.lineId;
        if (!product) return

        // Quand plusieurs lots sont sélectionnés : remplacer la ligne ciblée par N lignes (une par lot)
        if (allocations && allocations.length > 1) {
            // Utiliser la forme fonctionnelle pour éviter le state périmé
            cart.setLignesFacture(prevLignes => {
                const targetLine = prevLignes.find(l => l.lineId === targetLineId)
                const remainingLignes = targetLineId
                    ? prevLignes.filter(l => l.lineId !== targetLineId)
                    : prevLignes.filter(l => l.produit.id !== product.id)
                const remiseProduit = targetLine?.remise_produit ?? '0'

                const newLignes: LigneFacture[] = allocations.map(alloc => {
                    const lotPrice = getLotPrice(alloc.sellingPrice, targetLine?.prix_unitaire ?? '0')
                    return {
                        lineId: generateUUID(),
                        produit: product,
                        quantite: alloc.quantity,
                        prix_unitaire: lotPrice,
                        remise_produit: remiseProduit,
                        total_ligne: calculateLineTotal(alloc.quantity, lotPrice, remiseProduit),
                        lotId: String(alloc.lotId),
                        lotText: alloc.lotText,
                        lotExpiration: alloc.lotExpiration || null,
                        lotSellingPrice: alloc.sellingPrice || null,
                        lotAllocations: [alloc],
                        treatment_duration_days: targetLine?.treatment_duration_days,
                    }
                })

                return [...remainingLignes, ...newLignes]
            })
            ui.closeLotModal()
            setTimeout(() => searchInputRef.current?.focus(), 100)
            return
        }

        // Cas : 0 ou 1 allocation — mettre à jour la ligne ciblée uniquement
        // Utiliser la forme fonctionnelle pour éviter le state périmé
        cart.setLignesFacture(prevLignes => {
            const updated = prevLignes.map((l) => {
                // Target by lineId if available, otherwise by product id (fallback)
                const isTarget = targetLineId ? l.lineId === targetLineId : l.produit.id === product.id
                if (isTarget) {
                    if (!allocations || allocations.length === 0) {
                        return {
                            ...l,
                            lotId: null,
                            lotText: null,
                            lotExpiration: null,
                            lotSellingPrice: null,
                            lotAllocations: null,
                            lotStale: false,
                        }
                    }
                    if (allocations.length === 1) {
                        const alloc = allocations[0]
                        // Apply lot selling price to prix_unitaire if the lot has one
                        const newPrixUnitaire = getLotPrice(alloc.sellingPrice, l.prix_unitaire)
                        return {
                            ...l,
                            lotId: String(alloc.lotId),
                            lotText: alloc.lotText,
                            lotExpiration: alloc.lotExpiration || null,
                            lotSellingPrice: alloc.sellingPrice || null,
                            lotAllocations: allocations,
                            prix_unitaire: newPrixUnitaire,
                            total_ligne: calculateLineTotal(l.quantite, newPrixUnitaire, l.remise_produit),
                            lotStale: false,
                        }
                    }
                    // Ce cas ne devrait plus arriver (multi-lots géré ci-dessus), mais on garde le fallback
                    return {
                        ...l,
                        lotId: null,
                        lotText: t('facturation:cart_extra.lots_count', { count: allocations.length }),
                        lotExpiration: null,
                        lotSellingPrice: null,
                        lotAllocations: allocations,
                        lotStale: false,
                    }
                }
                return l
            })
            return updated
        })
        ui.closeLotModal()
        setTimeout(() => searchInputRef.current?.focus(), 100)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ui.lotModal.product, ui.lotModal.lineId, cart.setLignesFacture, ui.closeLotModal, searchInputRef])

    const _resetSaleDataOnly = useCallback(() => {
        cart.setLignesFacture([])
        clientsHook.setClientSearch('')
        clientsHook.setManualClientName('')
        clientsHook.setSelectedClient(null)
        const clientsDivers = clientsHook.clients.find((c: Client) => c.name.toLowerCase() === 'clients divers')
        clientsHook.setSelectedClient(clientsDivers ? clientsDivers.id : null)
        clientsHook.setUseManualClient(false)
        clientsHook.setManualClientName('')
        ui.setRemiseGlobale('0')
        ui.setRemiseMode('montant')
        clientsHook.setAyantDroitNom('')
        clientsHook.setAyantDroitMatricule('')
        clientsHook.setAyantDroitSociete('')
        clientsHook.setSelectedAyantDroit(null)
        clientsHook.setShowNewAyantDroit(false)
        productSearch.setSearchQuery('')
        ui.setTempOrdonnanceData(null)

        if (user?.id) {
            safeStorage.removeItem(`activeCartLignes_${user.id}`, 'local')
            safeStorage.removeItem(`activeSaleContext_${user.id}`, 'local')
        }

        // Auto-focus search input for next sale
        setTimeout(() => {
            if (searchInputRef.current) {
                searchInputRef.current.focus()
                searchInputRef.current.select()
            }
        }, 150)
    }, [cart, clientsHook, ui, productSearch, user, searchInputRef])

    const _resetSale = useCallback(() => {
        _resetSaleDataOnly()
    }, [_resetSaleDataOnly])

    const mettreEnAttente = useCallback(() => {
        if (cart.lignesFacture.length === 0) {
            setError(t('facturation:messages.cannot_suspend_empty'))
            return
        }
        if (pendingSales.ventesEnAttente.length >= 4) {
            setError(t('facturation:messages.max_pending_sales', { max: 4 }))
            return
        }
        const clientName = !clientsHook.useManualClient && clientsHook.selectedClient
            ? clientsHook.clients.find((c: Client) => c.id === clientsHook.selectedClient)?.name || ''
            : clientsHook.manualClientName

        const ayantDroitData = clientsHook.selectedAyantDroit || clientsHook.showNewAyantDroit || clientsHook.ayantDroitNom ? {
            id: clientsHook.selectedAyantDroit,
            nom: clientsHook.ayantDroitNom,
            matricule: clientsHook.ayantDroitMatricule,
            societe: clientsHook.ayantDroitSociete,
            showNew: clientsHook.showNewAyantDroit
        } : null

        pendingSales.savePendingSale({
            client: clientsHook.useManualClient ? null : clientsHook.selectedClient,
            clientName,
            useManualClient: clientsHook.useManualClient,
            manualClientName: clientsHook.manualClientName,
            vendeurId: user?.id ?? null,
            vendeurName: user?.username || (user ? String(user.id) : ''),
            lignes: cart.lignesFacture,
            remise: ui.remiseGlobale,
            remiseMode: ui.remiseMode,
            ayantDroit: ayantDroitData,
            note: null,
            isRetrocession,
            isFactureA4
        })
        _resetSale()
        gooeyToast.success(t('facturation:messages.pending_sale_success'))
    }, [cart.lignesFacture, clientsHook, pendingSales, ui, setError, _resetSale, t, isRetrocession, isFactureA4, user])

    const annulerVente = useCallback(() => {
        if (cart.lignesFacture.length > 0) {
            ui.setConfirmModal({
                isOpen: true,
                message: t('facturation:messages.cancel_sale_confirm'),
                onConfirm: () => _resetSale()
            })
            return
        }
        _resetSale()
    }, [cart.lignesFacture.length, ui, t, _resetSale])

    // Après restauration d'une vente suspendue, revérifie que les lots
    // choisis ont encore du stock : le backend refuse la vente si un lot
    // est insuffisant → on marque les lignes en rouge pour re-sélection.
    const _flagStaleLots = useCallback(async (lignes: LigneFacture[]) => {
        const candidates = lignes.filter(l => !l.produit.is_service && (l.lotId || l.lotAllocations?.length))
        if (candidates.length === 0) return
        const produitIds = [...new Set(candidates.map(l => l.produit.id))]
        const lotsByProduit = new Map<number, Map<number, number>>()
        const failedProduits = new Set<number>()
        await Promise.all(produitIds.map(async (pid) => {
            try {
                const { data } = await api.get('stock-lots/', { params: { produit: pid, page_size: 100 } })
                const items: { id: number; quantity_remaining: number }[] = Array.isArray(data) ? data : (data.results ?? [])
                lotsByProduit.set(pid, new Map(items.map((lot) => [lot.id, Number(lot.quantity_remaining ?? 0)])))
            } catch {
                // Endpoint injoignable → on ne flague pas, l'encaissement tranchera
                failedProduits.add(pid)
            }
        }))
        const staleIds = new Set<string>()
        for (const l of candidates) {
            if (failedProduits.has(l.produit.id)) continue
            const lots = lotsByProduit.get(l.produit.id) ?? new Map()
            if (l.lotAllocations?.length) {
                if (l.lotAllocations.some(a => (lots.get(Number(a.lotId)) ?? 0) < Number(a.quantity))) staleIds.add(l.lineId)
            } else if (l.lotId && (lots.get(Number(l.lotId)) ?? 0) < Number(l.quantite)) {
                staleIds.add(l.lineId)
            }
        }
        // Dé-flague aussi les lignes dont le lot est redevenu suffisant
        // (un flag stale persiste en localStorage si la vente est re-suspendue)
        const candidateIds = new Set(candidates.filter(l => !failedProduits.has(l.produit.id)).map(l => l.lineId))
        cart.setLignesFacture(prev => prev.map(l =>
            candidateIds.has(l.lineId) ? { ...l, lotStale: staleIds.has(l.lineId) } : l
        ))
        if (staleIds.size > 0) {
            gooeyToast.warning(t('facturation:messages.pending_lots_stale'))
        }
    }, [cart, t])

    const _applyRestoredVente = useCallback((vente: typeof pendingSales.ventesEnAttente[number], mode: 'replace' | 'merge') => {
        let appliedLines: LigneFacture[] = []
        if (mode === 'replace') {
            cart.setLignesFacture(vente.lignes)
            appliedLines = vente.lignes
            clientsHook.setUseManualClient(vente.useManualClient)
            clientsHook.setManualClientName(vente.manualClientName)
            ui.setRemiseGlobale(vente.remise)
            ui.setRemiseMode(vente.remiseMode)
            if (vente.client) clientsHook.setSelectedClient(vente.client)
            else clientsHook.setSelectedClient(null)
            if (vente.ayantDroit) {
                clientsHook.setSelectedAyantDroit(vente.ayantDroit.id)
                clientsHook.setAyantDroitNom(vente.ayantDroit.nom)
                clientsHook.setAyantDroitMatricule(vente.ayantDroit.matricule)
                clientsHook.setAyantDroitSociete(vente.ayantDroit.societe)
                clientsHook.setShowNewAyantDroit(vente.ayantDroit.showNew)
            }
        } else {
            const existingIds = new Set(cart.lignesFacture.map(l => l.lineId))
            const uniqueNewLines = vente.lignes.filter(l => !existingIds.has(l.lineId))
            cart.setLignesFacture(prev => [...prev, ...uniqueNewLines])
            appliedLines = uniqueNewLines
            if (uniqueNewLines.length < vente.lignes.length) {
                gooeyToast.info(t('facturation:messages.pending_merge_duplicates_skipped'))
            }
        }
        if (setIsRetrocession) setIsRetrocession(!!vente.isRetrocession)
        if (setIsFactureA4) setIsFactureA4(!!vente.isFactureA4)
        void _flagStaleLots(appliedLines)
    }, [cart, clientsHook, ui, setIsRetrocession, setIsFactureA4, t, _flagStaleLots, pendingSales])

    const restaurerVente = useCallback(async (id: number) => {
        const vente = pendingSales.ventesEnAttente.find((v) => v.id === id)
        if (!vente) return
        if (cart.lignesFacture.length > 0) {
            const ok = await confirm({
                title: t('facturation:pending.replace_title'),
                message: t('facturation:pending.replace_message'),
                confirmText: t('common:confirm'),
                cancelText: t('common:cancel'),
                variant: 'warning',
            })
            if (!ok) return
        }
        _applyRestoredVente(vente, 'replace')
        pendingSales.deletePendingSale(id)
        pendingSales.setShowPendingSales(false)
        gooeyToast.success(t('facturation:messages.save_success'))
    }, [pendingSales, cart, t, confirm, _applyRestoredVente])

    const fusionnerVenteEnAttente = useCallback(async (id: number) => {
        const vente = pendingSales.ventesEnAttente.find((v) => v.id === id)
        if (!vente) return
        _applyRestoredVente(vente, 'merge')
        pendingSales.deletePendingSale(id)
        pendingSales.setShowPendingSales(false)
        gooeyToast.success(t('facturation:messages.pending_merge_success'))
    }, [pendingSales, _applyRestoredVente, t])

    const supprimerVenteEnAttente = useCallback((id: number) => {
        ui.setConfirmModal({
            isOpen: true,
            message: t('facturation:messages.pending_sale_delete_confirm'),
            onConfirm: () => {
                pendingSales.deletePendingSale(id);
                ui.setConfirmModal(null);
                gooeyToast.success(t('facturation:messages.pending_sale_deleted'));
            }
        });
    }, [ui, pendingSales, t])

    return {
        handleProforma,
        handleBonDeLivraison,
        handleImprimerFacture,
        handleConfirmPrintClientName,
        ouvrirModalPaiement,
        handleSendWhatsApp,
        handleSendTelegram,
        handleOrdonnanceSave,
        handleQuantityShortcut,
        handleLotSelect,
        _resetSaleDataOnly,
        _resetSale,
        mettreEnAttente,
        annulerVente,
        restaurerVente,
        fusionnerVenteEnAttente,
        supprimerVenteEnAttente
    }
}
