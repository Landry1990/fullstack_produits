
import { useState } from 'react';
import { gooeyToast } from 'goey-toast';
import { useTranslation } from 'react-i18next';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { getApiErrorDetail } from '../utils/errorHandling';
import type { Commande, CommandeProduit, User, PaginatedResponse } from '../types';
import { getProduitId } from '../types/inventory';
import commandeService, { type SudoCredentials, type AnnulerReceptionPayload, type TransformationDisponible } from '../services/commandeService';
import { logger } from '../utils/logger';
import { buildReceptionPrintHtml, writePrintDocument, type ReceptionGroupBy } from '../utils/print/printHelpers';
import { generateReceptionPdfDraft, type ReceptionCompanyInfo } from '../utils/print/receptionPdfDraft';
import { useLicence } from '../context/LicenceContext';
import { usePharmacySettings } from '../context/PharmacySettingsContext';
interface UseCommandeActionsProps {
    fetchCommandes: () => Promise<void>;
    setSelectedCommande: (commande: Commande | null) => void;
    setViewMode: (mode: 'LIST' | 'CREATE' | 'DETAILS' | 'EDIT') => void;
    confirm: (options: { title?: string; message: string; variant?: 'success' | 'warning' | 'danger' | 'info'; confirmText?: string }) => Promise<boolean>;
    user: User | null;
}

export function removeCommandeFromCache(queryClient: QueryClient, idToRemove: number) {
    queryClient.setQueriesData({ queryKey: ['commandes'] }, (old: unknown) => {
        if (!old || typeof old !== 'object') return old;
        const data = old as PaginatedResponse<Commande>;
        if (!data || !data.results) return old;
        return {
            ...data,
            results: data.results.filter((c: Commande) => c.id !== idToRemove),
            count: Math.max(0, (data.count || 0) - 1),
        };
    });
}

export function removeCommandesFromCache(queryClient: QueryClient, idsToRemove: number[]) {
    const idSet = new Set(idsToRemove);
    queryClient.setQueriesData({ queryKey: ['commandes'] }, (old: unknown) => {
        if (!old || typeof old !== 'object') return old;
        const data = old as PaginatedResponse<Commande>;
        if (!data || !data.results) return old;
        return {
            ...data,
            results: data.results.filter((c: Commande) => !idSet.has(c.id)),
            count: Math.max(0, (data.count || 0) - idsToRemove.length),
        };
    });
}

// Met à jour une commande dans toutes les queries ['commandes', ...] du cache.
// Utilisé après une action (clôture, annulation, etc.) pour que la liste
// reflète immédiatement le nouveau statut sans attendre un refetch réseau.
function updateCommandeInCache(queryClient: QueryClient, updated: Commande) {
    queryClient.setQueriesData({ queryKey: ['commandes'] }, (old: unknown) => {
        if (!old || typeof old !== 'object') return old;
        const data = old as PaginatedResponse<Commande>;
        if (!data || !data.results) return old;
        return {
            ...data,
            results: data.results.map((c: Commande) => (c.id === updated.id ? updated : c)),
        };
    });
}

export function useCommandeActions({
    fetchCommandes,
    setSelectedCommande,
    setViewMode,
}: UseCommandeActionsProps) {
    const { t } = useTranslation(['orders', 'common']);
    const [executingAction, setExecutingAction] = useState(false);

    const handleSaveCommande = async (
        commandeData: Partial<Commande>,
        commandeProduits: CommandeProduit[],
        viewMode: 'CREATE' | 'EDIT',
        selectedCommande: Commande | null,
        isAutoSave: boolean = false
    ) => {
        if (executingAction && !isAutoSave) return;
        if (!isAutoSave) setExecutingAction(true);

        if (!commandeData.fournisseur) {
            if (!isAutoSave) gooeyToast.error(t('orders:messages.provider_required'));
            if (!isAutoSave) setExecutingAction(false);
            return;
        }

        if (viewMode === 'EDIT' && !selectedCommande?.id) {
            if (!isAutoSave) gooeyToast.error(t('orders:messages.no_selection'));
            if (!isAutoSave) setExecutingAction(false);
            return;
        }

        try {
            let commandeId = selectedCommande?.id;

            // 1. Créer ou mettre à jour la commande
            if (viewMode === 'CREATE') {
                const newCmd = await commandeService.create(commandeData);
                commandeId = newCmd.id;
                if (!isAutoSave) gooeyToast.success(t('orders:messages.create_success', { id: commandeId }));

                if (isAutoSave) {
                    const createdCmd = await commandeService.getById(commandeId);
                    setSelectedCommande(createdCmd);
                    setViewMode('EDIT');
                }
            } else if (viewMode === 'EDIT' && commandeId) {
                await commandeService.update(commandeId, commandeData);
                if (!isAutoSave) gooeyToast.success(t('orders:messages.update_success'));
            }

            if (!commandeId) {
                if (isAutoSave) return;
                throw new Error(t('orders:messages.missing_id'));
            }

            // 2. Gérer les produits via bulk_sync
            const produitsPayload = commandeProduits.map(p => {
                const parseAndFormat = (val: string | number | undefined, defaultValue: string = '0'): string => {
                    const parsed = parseFloat(String(val || 0));
                    return isNaN(parsed) ? defaultValue : Math.round(parsed).toString();
                };

                const parseEuro = (val: string | number | undefined): string | null => {
                    if (!val) return null;
                    const parsed = parseFloat(String(val));
                    return isNaN(parsed) ? null : Math.round(parsed).toString();
                };

                return {
                    id: p.id && typeof p.id === 'number' && p.id < 1000000000 ? p.id : undefined,
                    produit: getProduitId(p.produit),
                    quantity: parseInt(String(p.quantity || 0)) || 0,
                    unites_gratuites: parseInt(String(p.unites_gratuites || 0)) || 0,
                    price: parseAndFormat(p.price),
                    price_cost: parseAndFormat(p.price_cost || p.price),
                    selling_price: parseAndFormat(p.selling_price),
                    prix_euro: parseEuro(p.prix_euro),
                    tva: p.tva !== undefined && p.tva !== null ? String(p.tva) : undefined,
                    taux_marge: parseFloat(String(p.marge || p.taux_marge || 1.3)).toFixed(4),
                    lot: p.lot || null,
                    date_expiration: p.date_expiration || null
                };
            });

            await commandeService.bulkSyncProduits(commandeId, produitsPayload);

            if (!isAutoSave) {
                fetchCommandes();
                setViewMode('LIST');
            }

        } catch (err) {
            gooeyToast.error(getApiErrorDetail(err, t('orders:messages.save_error')));
        } finally {
            if (!isAutoSave) setExecutingAction(false);
        }
    }

    const queryClient = useQueryClient();
    const { licence } = useLicence();
    const { settings: pharmacySettings } = usePharmacySettings();

    const handleDeleteCommande = async (commande: Commande, sudoCredentials?: SudoCredentials) => {
        if (executingAction) return;
        setExecutingAction(true);
        // Optimiste : retirer la commande immédiatement de la liste,
        // en cas d'échec le refetch restaure l'état réel
        removeCommandeFromCache(queryClient, commande.id);
        setSelectedCommande(null);
        setViewMode('LIST');
        try {
            await commandeService.delete(commande.id, sudoCredentials);
            gooeyToast.success(t('orders:messages.delete_success'));
            fetchCommandes();
        } catch (err) {
            fetchCommandes();
            gooeyToast.error(getApiErrorDetail(err, t('orders:messages.delete_error')));
            throw err;
        } finally {
            setExecutingAction(false);
        }
    };

    const handleCloturerCommande = async (commande: Commande, sudoCredentials?: SudoCredentials) => {
        if (executingAction) return;
        setExecutingAction(true);

        // Mise à jour optimistique : passer immédiatement le statut à CLOT
        // dans l'UI et dans le cache pour que le badge change sans attendre
        const optimisticCommande: Commande = { ...commande, status: 'CLOT', status_display: t('orders:status.clot') };
        setSelectedCommande(optimisticCommande);
        updateCommandeInCache(queryClient, optimisticCommande);

        try {
            const res = await commandeService.cloturer(commande.id, sudoCredentials);
            gooeyToast.success(res.message || t('orders:messages.close_success'));

            // Récupérer la commande mise à jour (avec toutes les données fraîches)
            const updated = await commandeService.getById(commande.id);
            setSelectedCommande(updated);
            updateCommandeInCache(queryClient, updated);
            setViewMode('DETAILS');

            // Après clôture réussie : enregistrer automatiquement le bon de
            // livraison en PDF puis l'afficher dans la fenêtre d'impression
            // standard. Non bloquant : un échec ici ne remet pas la clôture
            // en cause.
            try {
                const pdf = generateReceptionPdfDraft(updated, getReceptionCompanyInfo());
                const safeRef = String(updated.numero_facture || updated.id).replace(/[^\w-]+/g, '_');
                pdf.save(`bon_livraison_${safeRef}.pdf`);
            } catch (err) {
                logger.error('Erreur génération PDF bon de livraison:', err);
                gooeyToast.error(t('orders:messages.print_error'));
            }
            try {
                const printWindow = window.open('about:blank', '_blank');
                if (printWindow) {
                    const html = buildReceptionPrintHtml(updated, getReceptionCompanyInfo(), 'inkless', 'none');
                    writePrintDocument(printWindow, html);
                    printWindow.focus?.();
                } else {
                    gooeyToast.error(t('orders:messages.popup_blocked'));
                }
            } catch (err) {
                logger.error('Erreur affichage bon de livraison:', err);
            }

            // Après clôture réussie, vérifier si des produits peuvent être reconditionnés
            try {
                const transformations = await commandeService.getTransformationsDisponibles(commande.id);
                if (transformations.length > 0) {
                    setReconditionnementModal({
                        open: true,
                        commandeId: commande.id,
                        commandeNumero: commande.numero_facture || String(commande.id),
                        transformations,
                    });
                }
            } catch {
                // Silencieux : le reconditionnement est une commodité, pas un blocage
            }

            // Invalider le cache de la liste en dernier (refetch async)
            fetchCommandes();
            queryClient.invalidateQueries({ queryKey: ['dashboard', 'echeances'] });
        } catch (err) {
            // Rollback : restaurer le statut original en cas d'échec
            setSelectedCommande(commande);
            updateCommandeInCache(queryClient, commande);
            gooeyToast.error(getApiErrorDetail(err, t('orders:messages.close_error')));
            throw err;
        } finally {
            setExecutingAction(false);
        }
    };

    // --- Reconditionnement automatique après clôture ---
    // Le hook gère uniquement l'état du modal ; la logique de transformation
    // (appels à l'endpoint existant relations-transformation/{id}/transformer/)
    // est dans le composant ReconditionnementModal.
    const [reconditionnementModal, setReconditionnementModal] = useState<{
        open: boolean;
        commandeId: number;
        commandeNumero: string;
        transformations: TransformationDisponible[];
    }>({ open: false, commandeId: 0, commandeNumero: '', transformations: [] });

    const handleReconditionnementDone = () => {
        setReconditionnementModal((prev) => ({ ...prev, open: false }));
        fetchCommandes();
    };

    const handleMettreEnAttente = async (commande: Commande) => {
        if (executingAction) return;
        setExecutingAction(true);
        try {
            const newStatus = commande.status === 'ATT' ? 'PREP' : 'ATT';
            await commandeService.update(commande.id, { status: newStatus });
            const statusDisplay = newStatus === 'ATT' ? t('status.pending') : t('status.prep');
            gooeyToast.success(t('orders:messages.status_update_success', { status: statusDisplay }));
            const updated = await commandeService.getById(commande.id);
            setSelectedCommande(updated);
            fetchCommandes();
        } catch (err) {
            gooeyToast.error(getApiErrorDetail(err, t('orders:messages.status_change_error')));
        } finally {
            setExecutingAction(false);
        }
    };

    const handleAnnulerReception = async (commande: Commande, payload?: AnnulerReceptionPayload) => {
        if (executingAction) return;
        setExecutingAction(true);
        try {
            await commandeService.annulerReception(commande.id, payload);
            gooeyToast.success(t('orders:messages.cancel_reception_success'));
            fetchCommandes();
            queryClient.invalidateQueries({ queryKey: ['dashboard', 'echeances'] });
            const updated = await commandeService.getById(commande.id);
            setSelectedCommande(updated);
        } catch (err) {
            gooeyToast.error(getApiErrorDetail(err, t('orders:messages.cancel_reception_error')));
            throw err;
        } finally {
            setExecutingAction(false);
        }
    };

    const getReceptionCompanyInfo = (): ReceptionCompanyInfo => {
        const addressLine = [pharmacySettings.address, pharmacySettings.city]
            .filter(Boolean)
            .join(', ');
        return {
            name: pharmacySettings.pharmacy_name || licence?.pharmacie_nom,
            address: addressLine || (licence?.pharmacien_nom ? `Pharmacien: ${licence.pharmacien_nom}` : undefined),
            tel: pharmacySettings.phone || 'N/A',
            niu: pharmacySettings.niu || 'N/A',
            rc: pharmacySettings.registre_commerce || 'N/A',
        };
    };

    const handleImprimerReception = async (commande: Commande, _fournisseurName: string, groupBy: ReceptionGroupBy = 'none') => {
        if (executingAction) return;
        setExecutingAction(true);

        // Ouvrir le popup AVANT l'await pour conserver le contexte du clic utilisateur
        const printWindow = window.open('about:blank', '_blank');
        if (!printWindow) {
            setExecutingAction(false);
            gooeyToast.error(t('orders:messages.popup_blocked'));
            return;
        }

        try {
            const html = buildReceptionPrintHtml(commande, getReceptionCompanyInfo(), 'inkless', groupBy);
            writePrintDocument(printWindow, html);
            printWindow.focus?.();
        } catch (err) {
            printWindow.close();
            logger.error('Erreur impression bon de réception:', err);
            gooeyToast.error(getApiErrorDetail(err, t('orders:messages.print_error')));
        } finally {
            setExecutingAction(false);
        }
    };

    const handleBulkDelete = async (ids: number[], sudoCredentials?: SudoCredentials) => {
        if (executingAction || ids.length === 0) return;
        setExecutingAction(true);
        // Optimiste : retirer les commandes immédiatement de la liste
        removeCommandesFromCache(queryClient, ids);
        try {
            await commandeService.bulkDelete(ids, sudoCredentials);
            gooeyToast.success(t('orders:messages.bulk_delete_success', { count: ids.length }));
            fetchCommandes();
            setSelectedCommande(null);
            setViewMode('LIST');
        } catch (err) {
            fetchCommandes();
            gooeyToast.error(t('orders:messages.bulk_delete_error'));
            throw err;
        } finally {
            setExecutingAction(false);
        }
    };

    return {
        handleSaveCommande,
        handleDeleteCommande,
        handleBulkDelete,
        handleCloturerCommande,
        handleMettreEnAttente,
        handleAnnulerReception,
        handleImprimerReception,
        executingAction,
        reconditionnement: {
            modal: reconditionnementModal,
            setModal: setReconditionnementModal,
            onDone: handleReconditionnementDone,
        },
    };
}


