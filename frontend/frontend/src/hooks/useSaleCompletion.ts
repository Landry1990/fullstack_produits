import { extractErrorMessage } from '../utils/errorHandling';
import { generateUUID } from '../utils/uuid';
import { useState, useCallback, useRef } from 'react';
import { gooeyToast } from 'goey-toast';
import { useTranslation } from 'react-i18next';
import type {
    Client,
    Facture,
    AyantDroit,
    LigneFacture,
    PaymentDetails,
    OrdonnanceData,
    ProduitModel,
    SaleCompletionParams,
    SaleCompletionResult
} from '../types';
import { normalizeNumberInput, formatNumber } from '../utils/formatters';
import type { PromisItem } from '../utils/print/promisPdfDraft';
import { buildPaymentsList } from '../utils/finance';
import { validateSaleData, validateClientCreditLimit } from '../utils/validation';
import { usePharmacySettings, useDocumentLocale } from './usePharmacySettings';
import { addRecentProducts } from '../utils/recentProducts';
import clientService from '../services/clientService';
import produitService from '../services/produitService';
import venteService from '../services/venteService';
import api from '../services/api';
import ordonnancierService from '../services/ordonnancierService';
import { logger } from '../utils/logger'
import { buildTicketCaisse } from '../utils/ticketCaisse'

// Local types and helpers removed (moved to types.ts / utils)

export interface UseSaleCompletionOptions {
    onSuccess?: (result: SaleCompletionResult) => void;
    onError?: (error: string) => void;
    onReset?: () => void;
}

export interface UseSaleCompletionReturn {
    completeSale: (params: SaleCompletionParams) => Promise<SaleCompletionResult>;
    loading: boolean;
    error: string | null;
    lastResult: SaleCompletionResult | null;
    completeExistingInvoicePayment: (params: {
        facture: Facture;
        paiements?: PaymentDetails[];
        montantPaye: string;
        modePaiement: string;
        reference?: string;
        lignesFacture: LigneFacture[];
        tempOrdonnanceData: OrdonnanceData | null;
        promisPhone?: string;
        promisClientName?: string;
        useManualClient?: boolean;
        manualClientName?: string;
        prescriptionImage?: File | null;
    }) => Promise<SaleCompletionResult>;
}

// ============== MAIN HOOK ==============

/**
 * Hook pour gérer la finalisation d'une vente
 */
function useSaleCompletion(options: UseSaleCompletionOptions = {}): UseSaleCompletionReturn {
    const { onSuccess, onError, onReset } = options;
    const { settings: pharmacySettings } = usePharmacySettings();
    const { t } = useTranslation(['sales', 'common']);
    // Langue des tickets/documents générés (PharmacySettings.locale), distincte de l'UI.
    const { lang: docLang } = useDocumentLocale();
    const { t: docT } = useTranslation(['sales', 'common'], { lng: docLang });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [lastResult, setLastResult] = useState<SaleCompletionResult | null>(null);
    // Verrou synchrone : setLoading est asynchrone (React), deux Enter/clics
    // rapides passeraient tous les deux avant le re-render et créeraient un doublon.
    const inFlightRef = useRef(false);
    // Idempotency-Key stable par (facture, payload de paiements) : si la
    // requête bulk_create réussit côté serveur mais que la suite échoue
    // (réseau, impression), un retry utilisateur renvoie la MÊME clé → le
    // backend déduplique au lieu de créer un second encaissement.
    const paymentKeyRef = useRef<{ signature: string; key: string } | null>(null);

    /**
     * Créer ou récupérer l'ayant droit
     */
    const resolveAyantDroit = useCallback(async (
        params: SaleCompletionParams,
        client: Client | undefined
    ): Promise<number | null> => {
        if (!client || client.client_type !== 'PROFESSIONNEL') return null;

        let ayantDroitId = params.selectedAyantDroit;

        if (params.showNewAyantDroit || params.ayantsDroitList.length === 0) {
            if (params.ayantDroitNom && params.ayantDroitMatricule) {
                // Vérifier si existe déjà localement
                const existingLocal = params.ayantsDroitList.find(
                    ad => ad.matricule === params.ayantDroitMatricule
                );

                if (existingLocal) {
                    ayantDroitId = existingLocal.id || null;
                } else {
                    const payload = {
                        client: params.selectedClient,
                        nom: params.ayantDroitNom.toUpperCase(),
                        matricule: params.ayantDroitMatricule.toUpperCase(),
                        societe: params.ayantDroitSociete?.toUpperCase() || null
                    };
                    const created = await clientService.createAyantDroit(payload as unknown as Partial<AyantDroit>);
                    ayantDroitId = created.id || null;
                }
            }
        }

        return ayantDroitId;
    }, []);

    /**
     * Gérer le mode modification (facture existante)
     */
    const handleModificationMode = useCallback(async (
        params: SaleCompletionParams
    ): Promise<SaleCompletionResult> => {
        const produitsPayload = params.lignesFacture.map(ligne => {
            const prixUnitaire = normalizeNumberInput(ligne.prix_unitaire, { min: 0 });
            const remiseProduit = normalizeNumberInput(ligne.remise_produit, { min: 0, max: 100 });
            const prixNet = prixUnitaire * (1 - remiseProduit / 100);

            return {
                produit: ligne.produit.id,
                quantity: Number(ligne.quantite),
                selling_price: prixUnitaire.toString(),
                discount: (prixUnitaire - prixNet).toFixed(0),
                tva: ligne.produit.tva || 0,
                lot_id: ligne.lotId ? Number(ligne.lotId) : null,
                is_promis: !!ligne.isPromis,
                promis_quantity: ligne.isPromis ? (ligne.promisQuantity || 0) : 0,
                promis_phone: ligne.isPromis ? (ligne.promisPhone || params.promisPhone || '') : '',
                promis_client_name: ligne.isPromis ? (params.promisClientName || '') : ''
            };
        });

        const modResult = await venteService.modifier(params.modificationInvoiceId!, {
            produits: produitsPayload,
            remise: params.totals.remiseMontant.toString(),
            client: params.useManualClient ? null : params.selectedClient,
            client_name_override: params.useManualClient ? params.manualClientName : null,
        });

        const difference = modResult.difference;
        if (difference > 0) {
            gooeyToast.success(t('messages.additional_payment', { amount: formatNumber(Math.round(difference)) }));
        } else if (difference < 0) {
            gooeyToast.success(t('messages.refund_amount', { amount: formatNumber(Math.round(Math.abs(difference))) }));
        }
        else {
            gooeyToast.success(t('messages.same_total'));
        }

        return { success: true, facture: modResult.facture };
    }, [t]);

    /**
     * Fonction principale de finalisation de vente
     */
    const completeSale = useCallback(async (params: SaleCompletionParams): Promise<SaleCompletionResult> => {
        if (inFlightRef.current) return { success: false, error: 'sale_in_progress' };
        inFlightRef.current = true;
        setLoading(true);
        setError(null);

        // Ouvrir la fenêtre d'impression AVANT les appels async pour éviter le blocage popup
        // Le navigateur bloque window.open() s'il n'est pas dans le contexte direct d'un clic
        // Pour le flux normal (non centralisé), l'impression A4 est gérée par handlePaymentClick
        // via pendingPrintWindowRef — on n'ouvre pas de fenêtre ici.
        // Pour la caisse centralisée, on ouvre la fenêtre ici car il n'y a pas de callback ticket.
        let printWindow: Window | null = null
        if (params.isFactureA4 && params.centralizedCashRegister) {
            try {
                printWindow = window.open('about:blank', '_blank')
            } catch { /* ignore */ }
            if (!printWindow) {
                gooeyToast.error(t('common:popup_blocked'))
            }
        }

        try {
            // 1. Validations de base
            const validationError = validateSaleData(params);
            if (validationError) {
                setError(validationError);
                onError?.(validationError);
                if (printWindow) printWindow.close()
                return { success: false, error: validationError };
            }

            // Trouver le client
            const client = params.clients.find(c => c.id === params.selectedClient);

            // 2. Validation client professionnel
            if (client) {
                const clientError = validateClientCreditLimit(params, client);
                if (clientError) {
                    setError(clientError);
                    onError?.(clientError);
                    gooeyToast.error(t('messages.credit_limit_exceeded'), {
                        duration: 6000,
                        fillColor: '#dc2626',
                        borderColor: '#dc2626'
                    });
                    return { success: false, error: clientError };
                }

                // New Check: Deposit Balance Warning for Individuals
                if (client.client_type === 'PARTICULIER' && (parseFloat(client.solde_depot || '0') > 0)) {
                    const solde = parseFloat(client.solde_depot || '0');
                    if (params.totals.totalTtc > solde) {
                        gooeyToast.error(
                            t('facturation:client.insufficient_deposit_warning', { solde }),
                            { duration: 5000, icon: '⚠️' }
                        );
                    }
                }
            }

            // 3. VÉRIFICATION DU STOCK EN TEMPS RÉEL
            // Si handlePaymentClick (F9) vient de rafraîchir les stocks (< 15 s),
            // les lignes portent déjà les valeurs fraîches : on saute le refetch.
            const stockIsFresh = !!params.stockCheckedAt && (Date.now() - params.stockCheckedAt) < 15000;
            const productIds = params.lignesFacture.map(l => l.produit.id);
            if (productIds.length > 0) {
                const realStockMap = new Map<number, ProduitModel>();
                if (stockIsFresh) {
                    params.lignesFacture.forEach(l => realStockMap.set(l.produit.id, l.produit));
                } else {
                    const realTimeProducts = await produitService.bulkRefresh(productIds);
                    realTimeProducts.forEach(p => realStockMap.set(p.id, p));
                }

                for (const ligne of params.lignesFacture) {
                    const realProd = realStockMap.get(ligne.produit.id);
                    // Un service n'a pas de stock géré : pas de contrôle de stock.
                    const isService = realProd?.is_service ?? (ligne.produit.is_service || ligne.produit.type_produit === 'SERVICE')
                    if (realProd && !isService) {
                        const effectiveQty = ligne.quantite - (ligne.isPromis ? (ligne.promisQuantity || 0) : 0);
                        // On autorise la vente si stock suffisant OU si une validation Sudo est présente (Vente forcée)
                        if (effectiveQty > 0 && realProd.stock < effectiveQty && !params.sudo_password) {
                            const errorMsg = t('messages.stock_insufficient_realtime', { name: ligne.produit.name, stock: realProd.stock, qty: effectiveQty });
                            setError(errorMsg);
                            onError?.(errorMsg);
                            gooeyToast.error(errorMsg, {
                                duration: 8000,
                                fillColor: '#dc2626',
                                borderColor: '#dc2626'
                            });
                            return { success: false, error: errorMsg };
                        }
                    }
                }
            }


            // === MODE MODIFICATION (Rectification de vente VALIDÉE/PAYÉE) ===
            const isProformaFinalization = params.isModificationMode && params.modificationInvoiceStatus === 'PROF';
            
            if (params.isModificationMode && params.modificationInvoiceId && !isProformaFinalization) {
                const result = await handleModificationMode(params);
                setLastResult(result);
                onSuccess?.(result);
                onReset?.();
                return result;
            }

            // === FLUX ATOMIQUE (OU CAISSE CENTRALISÉE) ===

            // Préparer les produits
            const produitsPayload = params.lignesFacture.map(ligne => {
                const prixUnitaire = normalizeNumberInput(ligne.prix_unitaire, { min: 0 });
                const remiseProduit = normalizeNumberInput(ligne.remise_produit, { min: 0, max: 100 });
                const prixNet = prixUnitaire * (1 - remiseProduit / 100);

                return {
                    produit: ligne.produit.id,
                    quantity: Number(ligne.quantite),
                    selling_price: prixUnitaire.toString(), // On envoie le prix BRUT
                    discount: (prixUnitaire - prixNet).toFixed(0),
                    tva: ligne.produit.tva || 0, // On envoie le taux de TVA
                    lot_id: ligne.lotId ? Number(ligne.lotId) : null,
                    lot_allocations: ligne.lotAllocations && ligne.lotAllocations.length > 0
                        ? ligne.lotAllocations.map(a => ({
                            lot_id: Number(a.lotId),
                            quantity: Number(a.quantity),
                            selling_price: a.sellingPrice ? Number(a.sellingPrice) : undefined,
                        }))
                        : undefined,
                    is_promis: !!ligne.isPromis,
                    promis_quantity: ligne.isPromis ? ligne.promisQuantity : 0,
                    promis_phone: ligne.isPromis ? (ligne.promisPhone || params.promisPhone || '') : '',
                    promis_client_name: ligne.isPromis ? (params.promisClientName || '') : ''
                };
            });

            // Résoudre l'ayant droit
            const ayantDroitId = await resolveAyantDroit(params, client);

            // Préparer les paiements
            const paiementsList = buildPaymentsList(params.totals, params.paiements, params.montantPaye, params.modePaiement);

            // Payload atomique final
            // Clé d'idempotence : celle fournie par l'appelant si présente
            // (empreinte déterministe du panier — dédoublonne les re-soumissions),
            // sinon générée par tentative de vente (retry réseau → pas de doublon).
            const idempotencyKey = params.idempotencyKey || generateUUID();

            const finalPayload = {
                client: params.useManualClient ? null : params.selectedClient,
                client_name_override: params.useManualClient ? params.manualClientName : null,
                ayant_droit: ayantDroitId,
                remise: (Number(params.totals.remiseMontant) || 0).toFixed(0),
                produits: produitsPayload,
                paiements: paiementsList,
                loyalty: {
                    use_pending_discount: params.usePendingDiscount,
                    points_to_use: params.pointsToUse
                },
                ordonnance: params.tempOrdonnanceData ? {
                    patient_nom: params.tempOrdonnanceData.patient_nom,
                    prescripteur_nom: params.tempOrdonnanceData.prescripteur_nom,
                    lignes: params.tempOrdonnanceData.lignes.map(l => ({
                        produit_id: l.produit_id,
                        produit_nom: l.produit_nom,
                        quantite: l.quantite,
                        surveillance_category: l.surveillance_category || 'NONE'
                    }))
                } : null,
                totals: {
                    totalTtc: params.totals.totalTtc,
                    totalHt: params.totals.totalHt,
                    totalTva: params.totals.totalTva,
                },
                sudo: {
                    validated_by_id: params.validated_by_id,
                    sudo_password: params.sudo_password
                },
                remise_validated_by_id: params.remise_validated_by_id,
                remise_validated_password: params.remise_validated_password,
                prix_validated_by_id: params.prix_validated_by_id,
                prix_validated_password: params.prix_validated_password,
                type: params.isRetrocession ? 'RETRO' : 'STD',
                centralized_cash_register: params.centralizedCashRegister,
                poste_vente_id: params.poste_vente_id,
                poste_caisse_id: params.poste_caisse_id,
                coupon_numero: params.couponNumero,
                existing_id: params.modificationInvoiceId,
                image_ordonnance: params.prescriptionImage,
                idempotency_key: idempotencyKey,
                is_avoir_client: params.is_avoir_client || false,
                // En caisse centralisée aucun paiement n'est enregistré → versé/rendu à 0,
                // sinon la facture arriverait en caisse comme "déjà versée" (trompeur).
                montant_verse: params.centralizedCashRegister
                    ? '0'
                    : (paiementsList.reduce((acc: number, p) => acc + p.montant, 0)).toString(),
                montant_rendu: params.centralizedCashRegister
                    ? '0'
                    : (paiementsList.reduce((acc: number, p) => acc + p.montant, 0) - Number(params.totals.totalTtc)).toString(),
            };

            const finalFacture = await venteService.finaliser(finalPayload, idempotencyKey);

            // Gestion des impressions post-vente

            // 1. Promis (On génère le PDF côté client comme avant)
            const promisLines = params.lignesFacture.filter(l => l.isPromis && l.promisQuantity && l.promisQuantity > 0);
            if (promisLines.length > 0) {
                try {
                    const { printPromisTicketSmart } = await import('../utils/print/promisPdfDraft');
                    // Pas d'await : la connexion QZ ne doit pas retarder le ticket de caisse
                    // (la file QZ sérialise de toute façon les deux impressions).
                    void printPromisTicketSmart({
                        client_name: finalFacture.client_name || params.manualClientName || docT('common:passerby_client'),
                        client_phone: params.lignesFacture.find(l => l.promisPhone)?.promisPhone,
                        items: promisLines.map(l => ({
                            id: 0,
                            produit_nom: l.produit.name,
                            promisQuantity: l.promisQuantity || 0,
                            produit: l.produit,
                            date_promis: new Date().toISOString(),
                            status: 'ATT'
                        } satisfies PromisItem)),
                        pharmacy: pharmacySettings,
                        facture_id: finalFacture.numero_facture || finalFacture.id,
                        is_paid: !params.centralizedCashRegister
                    }).catch((err: unknown) => logger.error("Erreur génération PDF promis:", err));
                } catch (err: unknown) {
                    logger.error("Erreur génération PDF promis:", err);
                }
            }

            // 2. Impression Facture/Ticket et Notifications
            if (!params.centralizedCashRegister) {
                const totalVerse = paiementsList.reduce((acc: number, p) => acc + p.montant, 0);
                const rendu = totalVerse - Number(finalFacture.total_ttc);
                
                // Construire le ticket pour l'UI
                // L'impression A4 pour le flux normal est gérée par le callback onSuccess
                // (qui utilise pendingPrintWindowRef ouvert par handlePaymentClick)
                const ticketCaisse = buildTicketCaisse(finalFacture, {
                    fallbackClientName: docT('common:passerby_client'),
                    extraClientNames: [params.manualClientName],
                    enteredPayments: paiementsList,
                    fallbackMontantVerse: totalVerse,
                    fallbackRendu: rendu,
                    datePaiement: new Date().toISOString(),
                    defaultModePaiement: 'N/A',
                    reference: params.reference || null,
                });

                // Mettre à jour les derniers produits vendus
                addRecentProducts(params.lignesFacture.map(l => ({
                    id: l.produit.id,
                    name: l.produit.name,
                    stock: l.produit.stock,
                    stock_minimum: l.produit.stock_minimum,
                    selling_price: l.produit.selling_price,
                    cip1: l.produit.cip1,
                    rayon_name: l.produit.rayon_name,
                })));

                gooeyToast.success(t('messages.success_with_id', { id: finalFacture.numero_facture || finalFacture.id }));

                const result: SaleCompletionResult = { success: true, facture: finalFacture, ticketCaisse, rendu };
                setLastResult(result);
                onSuccess?.(result);
                onReset?.();
                return result;
            } else {
                // Envoi à la caisse centralisée — générer la facture A4 si demandé
                if (params.isFactureA4 && printWindow) {
                    printWindow.location.href = `/app/print-invoice/${finalFacture.id}`;
                }
                gooeyToast.success(t('messages.sent_to_caisse', { id: finalFacture.numero_facture || finalFacture.id }));
                const result: SaleCompletionResult = { success: true, facture: finalFacture };
                setLastResult(result);
                onSuccess?.(result);
                onReset?.();
                return result;
            }

        } catch (err: unknown) {
            logger.error('Sale Finalization Error:', err);
            const errorMessage = extractErrorMessage(err);
            setError(errorMessage);
            onError?.(errorMessage);
            gooeyToast.error(errorMessage, {
                duration: 5000,
                fillColor: '#ef4444',
                borderColor: '#ef4444'
            });
            if (printWindow) printWindow.close()
            return { success: false, error: errorMessage };
        } finally {
            inFlightRef.current = false;
            setLoading(false);
        }
    }, [
        resolveAyantDroit, handleModificationMode,
        pharmacySettings, t, docT, onSuccess, onError, onReset
    ]);

    /**
     * Gérer le paiement d'une facture existante (devis, proforma, attente)
     */
    const completeExistingInvoicePayment = useCallback(async (params: {
        facture: Facture;
        paiements?: PaymentDetails[];
        montantPaye: string;
        modePaiement: string;
        reference?: string;
        lignesFacture: LigneFacture[]; // Nécessaire pour Promis
        tempOrdonnanceData: OrdonnanceData | null;
        promisPhone?: string;
        promisClientName?: string;
        useManualClient?: boolean;
        manualClientName?: string;
        prescriptionImage?: File | null;
    }): Promise<SaleCompletionResult> => {
        if (inFlightRef.current) return { success: false, error: 'payment_in_progress' };
        inFlightRef.current = true;
        setLoading(true);
        setError(null);

        // Ouvrir la fenêtre d'impression AVANT les appels async pour éviter le blocage popup
        let printWindow: Window | null = null
        try {
            printWindow = window.open('about:blank', '_blank')
        } catch { /* ignore */ }
        if (!printWindow) {
            gooeyToast.error(t('common:popup_blocked'))
        }

        try {
            const { facture, paiements, montantPaye, modePaiement, reference } = params;

            const paiementsList = (paiements && paiements.length > 0)
                ? paiements
                : [{ mode: modePaiement, montant: Number(montantPaye) }];

            let totalVerse = 0;

            // 1. Enregistrer les paiements
            // 1. Enregistrer les paiements et mettre à jour le statut en parallèle
            const montantADevoir = (facture.part_client !== null && Number(facture.part_client) >= 0)
                ? Number(facture.part_client)
                : Number(facture.total_ttc);

            let resteAEnregistrer = montantADevoir;

            // Calculer les montants plafonnés avant envoi (1 seule requête bulk)
            const paiementPayloads = paiementsList.map((p) => {
                const isRefund = montantADevoir < 0;
                if (!isRefund && resteAEnregistrer <= 0) return null;
                if (isRefund && resteAEnregistrer >= 0) return null;

                const montantReel = isRefund
                    ? Math.max(p.montant, resteAEnregistrer)
                    : Math.min(p.montant, resteAEnregistrer);
                resteAEnregistrer -= montantReel;
                totalVerse += montantReel;
                return {
                    facture: facture.id,
                    mode_paiement: p.mode,
                    montant: montantReel,
                    reference: reference || null,
                    statut: 'completee',
                };
            }).filter((p): p is NonNullable<typeof p> => p !== null);

            // Le backend n'autorise le passage en PAY que si les encaissements
            // couvrent le total : les paiements doivent être enregistrés AVANT.
            if (paiementPayloads.length > 0) {
                const signature = `${facture.id}:${JSON.stringify(paiementPayloads)}`;
                if (!paymentKeyRef.current || paymentKeyRef.current.signature !== signature) {
                    paymentKeyRef.current = { signature, key: generateUUID() };
                }
                const idempotencyKey = paymentKeyRef.current.key;
                await api.post('caisse/bulk_create/', {
                    items: paiementPayloads,
                    ticket: {
                        montant_verse: totalVerse.toString(),
                        montant_rendu: (totalVerse - montantADevoir).toString(),
                    },
                }, { headers: { 'Idempotency-Key': idempotencyKey } });
            }
            const updatedFacture = await venteService.getById(facture.id);

            const rendu = totalVerse - Number(updatedFacture.total_ttc);

            // 2. GESTION DES PROMIS ET ORDONNANCIER en parallèle
            const promisLines = params.lignesFacture.filter(l => l.isPromis && l.promisQuantity && l.promisQuantity > 0);
            
            const sideEffects = [];

            if (promisLines.length > 0) {
                sideEffects.push((async () => {
                    try {
                        await api.post('promis/bulk_create/', {
                            items: promisLines.map(l => ({
                                facture: facture.id,
                                produit: l.produit.id,
                                quantite: l.promisQuantity,
                                client_phone: params.promisPhone || l.promisPhone || '',
                                client_name: params.promisClientName || '',
                                client: facture.client || undefined,
                            }))
                        });
                        
                        const { printPromisTicketSmart } = await import('../utils/print/promisPdfDraft');
                        await printPromisTicketSmart({
                            client_name: params.promisClientName || updatedFacture.client_name || params.manualClientName || docT('common:passerby_client'),
                            client_phone: params.promisPhone || params.lignesFacture.find(l => l.promisPhone)?.promisPhone,
                            items: promisLines.map(l => ({
                                id: 0,
                                produit_nom: l.produit.name,
                                promisQuantity: l.promisQuantity || 0,
                                produit: l.produit,
                                date_promis: new Date().toISOString(),
                                status: 'ATT'
                            } satisfies PromisItem)),
                            pharmacy: pharmacySettings,
                            facture_id: updatedFacture.numero_facture || updatedFacture.id,
                            is_paid: true
                        });
                        gooeyToast.success(t('messages.promis_recorded'));
                    } catch (err) {
                        logger.error("Erreur promis:", err);
                        // Le paiement est déjà enregistré : un toast d'échec
                        // honnête évite le "succès silencieux" (promis jamais
                        // créé alors que la vente est encaissée).
                        gooeyToast.warning(t('messages.promis_record_failed'));
                    }
                })());
            }

            if (params.tempOrdonnanceData) {
                const ordonnanceData = params.tempOrdonnanceData;
                sideEffects.push((async () => {
                    try {
                        await ordonnancierService.create({
                            ...ordonnanceData,
                            facture: updatedFacture.id,
                            image_ordonnance: params.prescriptionImage,
                            lignes: ordonnanceData.lignes.map(l => ({
                                produit: l.produit_id,
                                produit_nom: l.produit_nom,
                                quantite: l.quantite,
                                surveillance_category: l.surveillance_category || 'NONE'
                            }))
                        });
                        gooeyToast.success(t('messages.prescription_recorded'));
                    } catch (err) {
                        logger.error("Erreur ordonnancier:", err);
                        gooeyToast.warning(t('messages.prescription_record_failed'));
                    }
                })());
            }

            if (sideEffects.length > 0) {
                await Promise.all(sideEffects);
            }

            // 6. Impression Facture A4
            if (printWindow) {
                printWindow.location.href = `/app/print-invoice/${updatedFacture.id}`;
            }

            // 7. Ticket UI
            // Priorité: client_name_override > client_name > nom du client > 'Client de passage'
            const ticketCaisse = buildTicketCaisse(updatedFacture, {
                fallbackClientName: docT('common:passerby_client'),
                enteredPayments: paiementsList,
                fallbackMontantVerse: totalVerse,
                fallbackRendu: rendu,
                datePaiement: new Date().toISOString(),
                reference: reference || null,
            });

            const result: SaleCompletionResult = { success: true, facture: updatedFacture, ticketCaisse, rendu };
            // Succès complet : un prochain encaissement identique est légitime
            // (acompte puis solde) → nouvelle clé, ne pas dédupliquer.
            paymentKeyRef.current = null;
            setLastResult(result);
            onSuccess?.(result);
            onReset?.();
            return result;

        } catch (err: unknown) {
            logger.error('Invoice Payment Error:', err);
            const errorMessage = extractErrorMessage(err);
            setError(errorMessage);
            onError?.(errorMessage);
            if (printWindow) printWindow.close()
            return { success: false, error: errorMessage };
        } finally {
            inFlightRef.current = false;
            setLoading(false);
        }
    }, [pharmacySettings, t, docT, onSuccess, onError, onReset]);

    return {
        completeSale,
        completeExistingInvoicePayment,
        loading,
        error,
        lastResult
    };
}

export default useSaleCompletion;
