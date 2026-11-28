import { useState, useEffect, useMemo, useCallback } from 'react';
import { gooeyToast } from 'goey-toast';
import { useTranslation } from 'react-i18next';
import { useConfirm } from './useConfirm';
import { usePharmacySettings, useDocumentLocale } from './usePharmacySettings';
import promisService from '../services/promisService';
import clientService from '../services/clientService';
import produitService from '../services/produitService';
import type { Promis, ProduitModel, Client, PaginatedResponse } from '../types';
import { logger } from '../utils/logger'
import { translatePromisStatus } from '../utils/documentStatus';

export interface UsePromisDataReturn {
    // Data
    promisList: Promis[];
    filteredPromis: Promis[];
    loading: boolean;
    error: string | null;
    clients: Client[];
    produits: ProduitModel[];

    // Statistics
    stats: {
        total: number;
        enAttente: number;
        prets: number;
        delivres: number;
        annules: number;
    };

    // Filters & Search
    filterStatus: 'ALL' | 'ATT' | 'PRET' | 'DEL' | 'ANN';
    setFilterStatus: (status: 'ALL' | 'ATT' | 'PRET' | 'DEL' | 'ANN') => void;
    searchQuery: string;
    setSearchQuery: (query: string) => void;

    // Actions
    refresh: () => Promise<void>;
    handleDelivrer: (id: number) => Promise<void>;
    handleClientInforme: (id: number) => Promise<void>;
    handleAnnuler: (id: number) => Promise<void>; // opens Sudo Modal
    handlePrintTicket: (id: number) => Promise<void>;
    handleWhatsAppReminder: (id: number) => Promise<void>;

    // Bulk Actions
    selectedIds: Set<number>;
    toggleSelection: (id: number) => void;
    toggleSelectAll: () => void;
    bulkLoading: boolean;
    handleBulkDelivrer: () => Promise<void>;
    handleBulkAnnuler: () => Promise<void>; // opens Sudo Modal
    clearSelection: () => void;

    // Sudo Modal State (Managed here or passed up)
    sudoModal: { isOpen: boolean, action: 'cancel' | 'bulk_cancel' | null, targetId: number | null };
    setSudoModal: React.Dispatch<React.SetStateAction<{ isOpen: boolean, action: 'cancel' | 'bulk_cancel' | null, targetId: number | null }>>;
    sudoSaving: boolean;
    handleSudoConfirm: (validatorId: number, password: string) => Promise<void>;
}

export function usePromisData(): UsePromisDataReturn {
    const { t } = useTranslation(['stock', 'common']);
    // Langue des tickets imprimés (PharmacySettings.locale), distincte de l'UI.
    const { lang: docLang } = useDocumentLocale();
    const { t: docT } = useTranslation(['stock', 'common'], { lng: docLang });
    const { t: printingDocT } = useTranslation('printing', { lng: docLang });
    const confirm = useConfirm();
    const { settings: pharmacySettings } = usePharmacySettings();

    const [promisList, setPromisList] = useState<Promis[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Filters
    const [filterStatus, setFilterStatus] = useState<'ALL' | 'ATT' | 'PRET' | 'DEL' | 'ANN'>('ALL');
    const [searchQuery, setSearchQuery] = useState('');

    // Form Data (Clients & Products)
    const [clients, setClients] = useState<Client[]>([]);
    const [produits, setProduits] = useState<ProduitModel[]>([]);

    // Selection state
    const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
    const [bulkLoading, setBulkLoading] = useState(false);

    // Sudo Actions
    const [sudoModal, setSudoModal] = useState<{
        isOpen: boolean;
        action: 'cancel' | 'bulk_cancel' | null;
        targetId: number | null;
    }>({ isOpen: false, action: null, targetId: null });

    // --- Data Fetching ---
    const fetchPromis = useCallback(async () => {
        setLoading(true);
        try {
            const results = await promisService.getAll();
            setPromisList(Array.isArray(results) ? results : (results as PaginatedResponse<Promis>).results || []);
            setError(null);
        } catch (err) {
            setError(t('stock:promis.messages.load_error'));
            logger.error(err);
        } finally {
            setLoading(false);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const fetchFormData = useCallback(async () => {
        try {
            const [clientsRes, produitsRes] = await Promise.all([
                clientService.getAll({ page_size: 1000 }),
                produitService.getAll({ page_size: 1000 })
            ]);
            setClients(Array.isArray(clientsRes) ? clientsRes : (clientsRes as PaginatedResponse<Client>).results || []);
            setProduits(Array.isArray(produitsRes) ? produitsRes : (produitsRes as PaginatedResponse<ProduitModel>).results || []);
        } catch (err) {
            logger.error('Erreur chargement clients/produits (Promis)', err);
        }
    }, []);

    useEffect(() => {
        fetchPromis();
        fetchFormData();
    }, [fetchPromis, fetchFormData]);

    // --- Computations ---
    const filteredPromis = useMemo(() => {
        let filtered = [...promisList];
        if (filterStatus !== 'ALL') {
            filtered = filtered.filter(p => p.status === filterStatus);
        }
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            filtered = filtered.filter(p =>
                (p.client_display || '').toLowerCase().includes(q) ||
                (p.client_phone_display || '').toLowerCase().includes(q) ||
                (p.produit_name || '').toLowerCase().includes(q) ||
                (p.produit_cip || '').toLowerCase().includes(q)
            );
        }
        return filtered;
    }, [promisList, filterStatus, searchQuery]);

    const stats = useMemo(() => ({
        total: promisList.length,
        enAttente: promisList.filter(p => p.status === 'ATT').length,
        prets: promisList.filter(p => p.status === 'PRET').length,
        delivres: promisList.filter(p => p.status === 'DEL').length,
        annules: promisList.filter(p => p.status === 'ANN').length
    }), [promisList]);

    // --- Actions ---
    const setPromisStatus = (ids: Iterable<number>, status: Promis['status']) => {
        const idSet = new Set(ids);
        setPromisList(prev => prev.map(p => idSet.has(p.id) ? { ...p, status } : p));
    };

    const handleDelivrer = async (id: number) => {
        const confirmed = await confirm({
            title: t('stock:promis.actions.deliver', 'Marquer comme délivré'),
            message: t('stock:promis.messages.deliver_confirm'),
            variant: 'success',
            confirmText: t('stock:promis.actions.deliver')
        });
        if (!confirmed) return;
        setPromisStatus([id], 'DEL');
        try {
            await promisService.delivrer(id);
        } catch (err) {
            gooeyToast.error(t('stock:promis.messages.deliver_error'));
            logger.error(err);
            fetchPromis();
        }
    };

    const handleClientInforme = async (id: number) => {
        // Marque « client informé » (traçabilité) — le promis reste PRET
        // jusqu'au retrait physique (handleDelivrer).
        const now = new Date().toISOString();
        setPromisList(prev => prev.map(p => p.id === id ? { ...p, client_informe_le: now } : p));
        try {
            await promisService.clientInforme(id);
            gooeyToast.success(t('stock:promis.messages.inform_success', 'Client marqué comme informé'));
        } catch (err) {
            gooeyToast.error(t('stock:promis.messages.inform_error', "Erreur lors du marquage"));
            logger.error(err);
            fetchPromis();
        }
    };

    const handleAnnuler = async (id: number) => {
        const confirmed = await confirm({
            title: t('stock:promis.actions.cancel', 'Annuler le promis'),
            message: t('stock:promis.messages.cancel_confirm', "Annuler ce promis et réintégrer le stock ?\n\nCette action créera une entrée dans l'historique du produit.\n\nUne confirmation par mot de passe sera requise."),
            variant: 'warning',
            confirmText: t('common:continue', 'Continuer')
        });
        if (!confirmed) return;
        setSudoModal({ isOpen: true, action: 'cancel', targetId: id });
    };

    const verifySudoAndCancel = async (id: number, creds: { validated_by_id: number; sudo_password: string }) => {
        setPromisStatus([id], 'ANN');
        try {
            const data = await promisService.annulerEtReintegrer(id, creds);
            gooeyToast.success(data.message);
        } catch (err) {
            logger.error(err);
            fetchPromis();
            throw err; // rejeté vers SudoValidationModal (affiche le détail serveur)
        }
    };

    // Fallback : PDF backend. Après la tentative QZ (async) la popup peut être
    // bloquée → on bascule alors sur un téléchargement du PDF.
    const printTicketPdf = async (id: number) => {
        try {
            const blob = await promisService.imprimerTicket(id);
            const url = window.URL.createObjectURL(blob);
            try {
                if (!window.open(url, '_blank')) {
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `ticket_promis_${id}.pdf`;
                    link.click();
                }
            } finally {
                setTimeout(() => window.URL.revokeObjectURL(url), 10000);
            }
        } catch (err) {
            logger.error('Erreur impression ticket:', err);
            gooeyToast.error(t('stock:promis.messages.print_ticket_error', 'Erreur lors de l\'impression'));
        }
    };

    const handlePrintTicket = async (id: number) => {
        const promis = promisList.find(p => p.id === id);
        if (!promis || !pharmacySettings) {
            await printTicketPdf(id);
            return;
        }
        const { printPromisTicketSmart } = await import('../utils/print/promisPdfDraft');
        await printPromisTicketSmart({
            client_name: promis.client_display || promis.client_name || docT('common:passerby_client'),
            client_phone: promis.client_phone_display || promis.client_phone,
            items: [{
                id: promis.id,
                produit_nom: promis.produit_name || `#${promis.produit}`,
                promisQuantity: promis.quantite,
                produit: promis.produit_cip ? ({ cip1: promis.produit_cip } as ProduitModel) : undefined,
                date_promis: promis.date_promis,
                status: promis.status,
            }],
            pharmacy: pharmacySettings,
            is_paid: true,
            status_label: translatePromisStatus(promis.status, printingDocT, promis.status_display),
            date: promis.date_promis,
        }, () => printTicketPdf(id));
    };

    const handleWhatsAppReminder = async (id: number) => {
        setLoading(true);
        try {
            const data = await promisService.sendWhatsAppReminder(id);
            gooeyToast.success(data.message);
        } catch (err: unknown) {
            const error = err as { response?: { data?: { detail?: string } } };
            gooeyToast.error(error.response?.data?.detail || t('stock:promis.messages.whatsapp_error', "Erreur lors de l'envoi du rappel WhatsApp"));
            logger.error(err);
        } finally {
            setLoading(false);
        }
    };

    // --- Bulk Actions ---
    const toggleSelection = (id: number) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const toggleSelectAll = () => {
        const attPromis = filteredPromis.filter(p => p.status === 'ATT');
        if (selectedIds.size === attPromis.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(attPromis.map(p => p.id)));
        }
    };

    const handleBulkDelivrer = async () => {
        if (selectedIds.size === 0) return;
        const confirmed = await confirm({
            title: t('stock:promis.modals.bulk_delivery_title', 'Livraison en masse'),
            message: t('stock:promis.modals.bulk_delivery_message', { count: selectedIds.size, defaultValue: `Confirmez la livraison de ${selectedIds.size} promis ?` }),
            variant: 'success',
            confirmText: t('stock:promis.modals.bulk_delivery_confirm', 'Livrer')
        });
        if (!confirmed) return;

        setBulkLoading(true);
        setPromisStatus(selectedIds, 'DEL');
        setSelectedIds(new Set());
        try {
            const data = await promisService.bulkDelivrer(Array.from(selectedIds));
            gooeyToast.success(t('stock:promis.messages.bulk_delivery_success', { count: data.delivered, defaultValue: `${data.delivered} promis livrés` }));
        } catch (err) {
            gooeyToast.error(t('stock:promis.messages.bulk_delivery_error'));
            logger.error(err);
            fetchPromis();
        } finally {
            setBulkLoading(false);
        }
    };

    const handleBulkAnnuler = async () => {
        if (selectedIds.size === 0) return;
        const confirmed = await confirm({
            title: t('stock:promis.modals.bulk_cancel_title', 'Annulation en masse'),
            message: t('stock:promis.modals.bulk_cancel_message', { count: selectedIds.size, defaultValue: `Confirmer l'annulation de ${selectedIds.size} promis ?` }) + '\n\n' + t('stock:promis.messages.sudo_required_note'),
            variant: 'danger',
            confirmText: t('stock:promis.modals.bulk_cancel_confirm', 'Annuler')
        });
        if (!confirmed) return;
        setSudoModal({ isOpen: true, action: 'bulk_cancel', targetId: null });
    };

    const verifySudoAndBulkCancel = async (creds: { validated_by_id: number; sudo_password: string }) => {
        setBulkLoading(true);
        setPromisStatus(selectedIds, 'ANN');
        setSelectedIds(new Set());
        try {
            const data = await promisService.bulkAnnuler(Array.from(selectedIds), creds);
            gooeyToast.success(t('stock:promis.messages.bulk_cancel_success', { count: data.cancelled, defaultValue: `${data.cancelled} promis annulés` }));
        } catch (err) {
            logger.error(err);
            fetchPromis();
            throw err; // rejeté vers SudoValidationModal (affiche le détail serveur)
        } finally {
            setBulkLoading(false);
        }
    };

    const [sudoSaving, setSudoSaving] = useState(false);
    const handleSudoConfirm = async (validatorId: number, password: string) => {
        const creds = { validated_by_id: validatorId, sudo_password: password };
        setSudoSaving(true);
        try {
            if (sudoModal.action === 'cancel' && sudoModal.targetId) {
                await verifySudoAndCancel(sudoModal.targetId, creds);
            } else if (sudoModal.action === 'bulk_cancel') {
                await verifySudoAndBulkCancel(creds);
            }
            setSudoModal({ isOpen: false, action: null, targetId: null });
        } finally {
            setSudoSaving(false);
        }
    };

    return {
        promisList,
        filteredPromis,
        loading,
        error,
        clients,
        produits,
        stats,
        filterStatus,
        setFilterStatus,
        searchQuery,
        setSearchQuery,
        refresh: fetchPromis,
        handleDelivrer,
        handleClientInforme,
        handleAnnuler,
        handlePrintTicket,
        handleWhatsAppReminder,
        selectedIds,
        toggleSelection,
        toggleSelectAll,
        bulkLoading,
        handleBulkDelivrer,
        handleBulkAnnuler,
        clearSelection: () => setSelectedIds(new Set()),
        sudoModal,
        setSudoModal,
        sudoSaving,
        handleSudoConfirm
    };
}
