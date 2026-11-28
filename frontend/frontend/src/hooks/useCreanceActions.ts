import { useState, useCallback } from 'react';
import { gooeyToast } from 'goey-toast';
import { useTranslation } from 'react-i18next';
import type { Creance } from '../types';
import { useSudo } from './useSudo';
import creanceService, { type BulkPaiementPayload, type CreanceFilters } from '../services/creanceService';
import { usePharmacySettings, useDocumentLocale } from './usePharmacySettings';
import { buildRelevePaiementPrintHtml } from '../utils/print/relevePaiementPrintHtml';
import { printHtmlInIframe } from '../utils/print/printHelpers';
import { logger } from '../utils/logger'
import { useConfirm } from './useConfirm';

interface ReleveData {
    client: { id?: number; name: string };
    creances: Array<{
        id: number;
        numero_facture: string;
        date: string;
        ayant_droit?: string | null;
        societe?: string | null;
        montant_total: number | string;
        montant_paye: number | string;
        reste_a_payer: number | string;
        produits?: Array<{
            produit_nom?: string;
            quantity: number | string;
            selling_price: number | string;
            discount?: number | string;
            total_ligne: number | string;
        }>;
    }>;
    totaux: { total_factures: number | string; total_paye: number | string; total_reste: number | string; total_lettres?: string };
    periode: { date_debut?: string | null; date_fin?: string | null };
}

interface UseCreanceActionsProps {
    refresh: () => void;
    selectedIds: number[];
    setSelectedIds: (ids: number[]) => void;
    filteredCreances: Creance[];
    creancesEndpoint?: string;
    updateLocalCreance?: (id: number, data: unknown) => void;
    updateLocalSynthese?: (clientId: number, data: unknown) => void;
}

export const useCreanceActions = ({
    refresh,
    selectedIds,
    setSelectedIds,
    filteredCreances,
    creancesEndpoint: _creancesEndpoint,
    updateLocalCreance,
    updateLocalSynthese: _updateLocalSynthese
}: UseCreanceActionsProps) => {
    const { t } = useTranslation(['creances', 'common']);
    // Langue des relevés/reçus imprimés (PharmacySettings.locale), distincte de l'UI.
    const { lang: docLang } = useDocumentLocale();
    const { t: docT } = useTranslation(['creances', 'common'], { lng: docLang });
    const confirm = useConfirm();
    const { sudoState, requireSudo, closeSudo } = useSudo();
    const { settings: pharmacySettings } = usePharmacySettings();

    // Modal states
    const [selectedCreance, setSelectedCreance] = useState<Creance | null>(null);
    const [isPaiementModalOpen, setIsPaiementModalOpen] = useState(false);
    const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);

    // Form states
    const [modePaiement, setModePaiement] = useState('especes');
    const [montantPaiement, setMontantPaiement] = useState('');
    const [referencePaiement, setReferencePaiement] = useState('');
    const [montantTotalBulk, setMontantTotalBulk] = useState<string>(''); // Pour paiement partiel sur plusieurs factures

    const handleOpenPaiementModal = useCallback((creance: Creance) => {
        setSelectedCreance(creance);
        setModePaiement('especes');
        setMontantPaiement(creance.reste_a_payer);
        setReferencePaiement('');
        setIsPaiementModalOpen(true);
    }, []);

    const handleOpenDetailsModal = useCallback((creance: Creance) => {
        setSelectedCreance(creance);
        setIsDetailsModalOpen(true);
    }, []);

    const handleBulkPayment = useCallback(() => {
        if (selectedIds.length === 0) return;
        setIsBulkModalOpen(true);
        setModePaiement('especes');
        setReferencePaiement('');
        setMontantPaiement('');
        setMontantTotalBulk(''); // Reset du montant bulk
    }, [selectedIds.length]);

    const handlePrintDirectReceipt = useCallback(async (creanceId: number, paiementId?: number) => {
        // Ouvrir la fenêtre AVANT l'appel async pour éviter le blocage popup
        const printWindow = window.open('about:blank', '_blank');
        let blobUrl: string | undefined;
        try {
            const blob = await creanceService.imprimerRecu(creanceId, paiementId);
            blobUrl = window.URL.createObjectURL(blob);

            if (printWindow) {
                printWindow.location.href = blobUrl;
            } else {
                const link = document.createElement('a');
                link.href = blobUrl;
                link.setAttribute('download', `recu_paiement_${creanceId}_${paiementId || 'all'}.pdf`);
                document.body.appendChild(link);
                link.click();
                link.parentNode?.removeChild(link);
            }

            await new Promise(resolve => setTimeout(resolve, 5000));
        } catch (err: unknown) {
            logger.error('Erreur lors de l\'impression du reçu:', err);
            const error = err as { response?: { data?: { detail?: string } } };
            gooeyToast.error(error.response?.data?.detail || t('creances:toasts.error_print_receipt'));
            if (printWindow) printWindow.close();
        } finally {
            if (blobUrl) window.URL.revokeObjectURL(blobUrl);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handlePrintBulkReceipt = useCallback((data: {
        releve_reference?: string;
        releve_id?: number;
        total_amount: string;
        total_dettes?: string;
        reste_a_payer: string;
        paiements: Array<{
            facture_id: number;
            numero_facture: string;
            montant_total_facture: string;
            montant_paye: string;
            reste_avant: string;
            reste_apres: string;
            est_soldee: boolean;
        }>;
    }, clientName: string, mode: string) => {
        try {
            const html = buildRelevePaiementPrintHtml({
                reference: data.releve_reference || `REL-${data.releve_id ?? ''}`,
                date: new Date().toISOString(),
                client_name: clientName,
                mode_paiement: mode,
                total_dettes: data.total_dettes || data.total_amount,
                montant_regle: data.total_amount,
                reste_a_payer: data.reste_a_payer || '0.00',
                paiements: data.paiements || [],
            }, pharmacySettings);
            printHtmlInIframe(html, () => {
                gooeyToast.error(t('creances:toasts.error_print_statement'));
            });
        } catch (err: unknown) {
            logger.error('Erreur lors de l\'impression du relevé:', err);
            gooeyToast.error(t('creances:toasts.error_print_statement'));
        }
    }, [pharmacySettings, t]);

    const performAjouterPaiement = useCallback(async (validatorId: number, password: string) => {
        if (!selectedCreance || !montantPaiement) return;

        try {
            const data = await creanceService.ajouterPaiement(selectedCreance.id, {
                mode_paiement: modePaiement,
                montant: parseFloat(montantPaiement),
                reference: referencePaiement || undefined,
                validated_by_id: validatorId,
                sudo_password: password
            });

            const paiementId = data.paiement_id;

            setIsPaiementModalOpen(false);
            
            // Instant update if possible
            if (updateLocalCreance && data.creance) {
                updateLocalCreance(selectedCreance.id, data.creance);
            } else {
                refresh();
            }

            gooeyToast.success(t('creances:toasts.payment_success'));

            if (await confirm({ title: t('common:confirmation'), message: t('creances:toasts.confirm_print_receipt'), confirmText: t('common:confirm'), variant: 'warning' })) {
                await handlePrintDirectReceipt(selectedCreance.id, paiementId);
            }
        } catch (err: unknown) {
            const error = err as { response?: { data?: { detail?: string } } };
            gooeyToast.error(error.response?.data?.detail || t('common:messages.error_saving'));
            logger.error('Erreur:', err);
            throw err;
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedCreance, montantPaiement, modePaiement, referencePaiement, refresh, handlePrintDirectReceipt, updateLocalCreance, confirm]);

    const handleAjouterPaiement = () => {
        requireSudo(performAjouterPaiement, { permission: 'can_cash_out' });
    };

    const performBulkPayment = useCallback(async (validatorId: number, password: string) => {
        try {
            const payload: BulkPaiementPayload = {
                facture_ids: selectedIds,
                mode_paiement: modePaiement,
                reference: referencePaiement,
                validated_by_id: validatorId,
                sudo_password: password
            };
            // Si un montant bulk personnalisé est saisi, l'ajouter
            if (montantTotalBulk && parseFloat(montantTotalBulk) > 0) {
                payload.montant_total = parseFloat(montantTotalBulk);
            }
            
            const data = await creanceService.bulkPaiement(payload);

            const releveId = data.releve_id;

            setIsBulkModalOpen(false);
            setSelectedIds([]);
            setMontantTotalBulk(''); // Reset après paiement
            refresh();
            gooeyToast.success(t('creances:toasts.bulk_success'));

            // Ticket de règlement généré côté frontend (impression iframe)
            if (releveId && (await confirm({ title: t('common:confirmation'), message: t('creances:toasts.confirm_print_bulk_receipt'), confirmText: t('common:confirm'), variant: 'warning' }))) {
                const firstCreance = filteredCreances.find(c => c.id === selectedIds[0]);
                const clientName = firstCreance?.client_name || docT('common:passerby_client');
                handlePrintBulkReceipt(data, clientName, modePaiement);
            }
        } catch (err: unknown) {
            const error = err as { response?: { data?: { detail?: string } } };
            gooeyToast.error(error.response?.data?.detail || t('common:messages.error_saving'));
            logger.error('Erreur:', err);
            throw err;
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedIds, modePaiement, referencePaiement, montantTotalBulk, setSelectedIds, refresh, handlePrintBulkReceipt, filteredCreances, pharmacySettings, confirm, docT]);

    const confirmBulkPayment = () => {
        requireSudo(performBulkPayment, { permission: 'can_cash_out' });
    };

    const handleImprimerReleve = useCallback(async (selectedClient: string, dateDebut: string, dateFin: string, includeProducts: boolean = false, factureIds?: number[]) => {
        if (!selectedClient) {
            gooeyToast.error(t('creances:toasts.select_client_error'));
            return;
        }

        const loadingToast = gooeyToast.info(t('creances:toasts.releve_loading'), { duration: Infinity });
        try {
            const releveData = await creanceService.getReleve({
                client_id: selectedClient,
                ...(dateDebut ? { date_debut: dateDebut } : {}),
                ...(dateFin ? { date_fin: dateFin } : {}),
                include_products: includeProducts,
                ...(factureIds?.length ? { facture_ids: factureIds } : {}),
            }) as ReleveData;

            const { buildRelevePrintHtml } = await import('../utils/print/relevePrintHtml');
            const html = buildRelevePrintHtml({
                client: releveData.client,
                creances: releveData.creances,
                totaux: releveData.totaux,
                periode: releveData.periode,
                includeProducts,
            }, pharmacySettings);
            printHtmlInIframe(html, () => {
                gooeyToast.error(t('creances:toasts.error_print_statement'), { id: loadingToast });
            });
            gooeyToast.success(t('creances:toasts.releve_generated'), { id: loadingToast });
        } catch {
            gooeyToast.error(t('creances:toasts.error_print_statement'), { id: loadingToast });
        }
    }, [t, pharmacySettings]);

    const handleExportExcel = useCallback(async (params: CreanceFilters) => {
        const loadingToast = gooeyToast.info(t('creances:toasts.excel_loading'), { duration: Infinity });
        try {
            const blob = await creanceService.exportExcel(params);
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            const dateStr = new Date().toISOString().slice(0, 10);
            link.setAttribute('download', `creances_${dateStr}.xlsx`);
            document.body.appendChild(link);
            link.click();
            link.parentNode?.removeChild(link);
            setTimeout(() => window.URL.revokeObjectURL(url), 100);
            gooeyToast.success(t('creances:toasts.excel_export_success'), { id: loadingToast });
        } catch (err) {
            logger.error('Erreur export Excel:', err);
            gooeyToast.error(t('creances:toasts.excel_export_error'), { id: loadingToast });
        }
    }, [t]);

    return {
        selectedCreance,
        modals: {
            isPaiementModalOpen,
            setIsPaiementModalOpen,
            isDetailsModalOpen,
            setIsDetailsModalOpen,
            isBulkModalOpen,
            setIsBulkModalOpen,
            sudoState,
            closeSudo
        },
        form: {
            modePaiement,
            setModePaiement,
            montantPaiement,
            setMontantPaiement,
            referencePaiement,
            setReferencePaiement,
            montantTotalBulk,
            setMontantTotalBulk
        },
        actions: {
            handleOpenPaiementModal,
            handleOpenDetailsModal,
            handleBulkPayment,
            confirmBulkPayment,
            handleAjouterPaiement,
            handlePrintDirectReceipt,
            handlePrintBulkReceipt,
            handleImprimerReleve,
            handleExportExcel
        }
    };
};
