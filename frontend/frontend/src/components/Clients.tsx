import { useEffect, useRef, useState } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { staggerContainer, fadeInUp, tabContent } from '../lib/motion';
import api from '../services/api';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { gooeyToast } from 'goey-toast';
import {
  UserPlus, Users, Settings, Trash2, Eye, EyeOff, Search, Phone, MapPin, Mail,
  User, ShoppingBag, ShieldCheck, Edit, Activity, CreditCard, ArrowLeft, Gift, GitMerge
} from 'lucide-react';
import { Button } from './shadcn/button';
import { Badge } from './shadcn/badge';
import { Checkbox } from './shadcn/checkbox';
import { Input } from './shadcn/input';
import { Select } from './shadcn/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './shadcn/table';
import { cn } from '../lib/utils';

import type { Client, AyantDroit } from '../types';
import ClientDepositModal from './clients/ClientDepositModal';
import ClientDeleteWarningModal from './clients/ClientDeleteWarningModal';
import BulkDeleteWarningModal from './clients/BulkDeleteWarningModal';
import ClientMergeModal from './clients/ClientMergeModal';
import ClientMergeTargetModal from './clients/ClientMergeTargetModal';
import clientService from '../services/clientService';
import { formatCurrency, normalizeNumberInput } from '../utils/formatters';
import { clientSchema } from '../schemas/clientSchema';
import { useConfirm } from '../hooks/useConfirm';
import { useAuth } from '../context/AuthContext';

// Components
import LoyaltyConfigModal from './LoyaltyConfigModal';
import ClientFormModal from './clients/ClientFormModal';
import PurchaseHistoryDrawer, { type PurchaseHistoryData } from './clients/PurchaseHistoryDrawer';
import SelectionHeader from './ui/SelectionHeader';
import { DropdownMenuItem } from './shadcn/dropdown-menu';
import PaginationControls from './ui/PaginationControls';
import { EmptyState } from './ui/EmptyState';
import { Skeleton } from './shadcn/skeleton';
import { logger } from '../utils/logger'

const emptyForm: Partial<Client> = {
  name: '',
  address: '',
  phone: '',
  email: '',
  client_type: 'PARTICULIER',
  plafond: '0',
  taux_couverture: '0',
  remise_automatique: '0',
  majoration_pro_pourcentage: '0',
  ayants_droit: [],
  is_active: true,
  is_loyalty_member: false,
  is_deposit_enabled: false
};

export default function Clients() {
  const { t } = useTranslation(['clients', 'common']);
  const { user } = useAuth();
  const confirm = useConfirm();
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<'actifs' | 'masques' | 'tous'>('actifs');
  const [clientTypeFilter, setClientTypeFilter] = useState<'all' | 'PARTICULIER' | 'PROFESSIONNEL'>('all');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const itemsPerPage = 50;
  const location = useLocation();
  const navigate = useNavigate();

  // View/Navigation State
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [formData, setFormData] = useState<Partial<Client>>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [isLoyaltyConfigOpen, setIsLoyaltyConfigOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [isMergeTargetModalOpen, setIsMergeTargetModalOpen] = useState(false);
  const [isMergingClient, setIsMergingClient] = useState(false);
  const [mergeCandidates, setMergeCandidates] = useState<Array<{ id: number; name: string; client_type: 'PARTICULIER' | 'PROFESSIONNEL'; phone: string | null; score: number }>>([]);
  const [pendingFormData, setPendingFormData] = useState<{ data: Partial<Client>; mode: 'create' | 'edit' } | null>(null);
  const [isDeleteWarningOpen, setIsDeleteWarningOpen] = useState(false);
  const [deleteWarningData, setDeleteWarningData] = useState<{
    clientName: string;
    invoiceCount: number;
    totalDue: number;
    invoices: Array<{
      id: number;
      numero: string;
      date: string;
      total_ttc: number;
      paid: number;
      remainder: number;
    }>;
  } | null>(null);
  const [isBulkDeleteWarningOpen, setIsBulkDeleteWarningOpen] = useState(false);
  const [bulkDeleteWarningData, setBulkDeleteWarningData] = useState<{
    clientCount: number;
    clientsWithUnpaid: Array<{
      id: number;
      name: string;
      invoice_count: number;
      total_due: number;
    }>;
    totalDue: number;
  } | null>(null);
  const [loyaltyThreshold, setLoyaltyThreshold] = useState<number>(0);
  const restoringIdRef = useRef<number | null>(null);

  // Purchase History State
  const [purchaseHistory, setPurchaseHistory] = useState<PurchaseHistoryData | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const fetchClients = async (skipCache: boolean = false) => {
    setLoading(true);
    try {
      const data = await clientService.getAll({
        search: debouncedSearch,
        page: currentPage,
        page_size: itemsPerPage,
        ...(statusFilter === 'masques' ? { is_active: false } : {}),
        ...(statusFilter === 'tous' ? { include_inactive: true } : {}),
        ...(clientTypeFilter !== 'all' ? { client_type: clientTypeFilter } : {})
      }, skipCache) as Client[] | { results: Client[]; count: number };
      
      if (data && 'results' in data) {
        setClients(data.results);
        setTotalCount(data.count);
      } else {
        setClients(data);
        setTotalCount(data.length);
      }
    } catch {
      gooeyToast.error(t('clients:messages.error_fetch'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
    fetchLoyaltyThreshold();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, clientTypeFilter, currentPage, debouncedSearch]);

  const fetchLoyaltyThreshold = async () => {
    try {
      const res = await api.get('loyalty-settings/');
      let data = res.data;
      if (data && data.results) data = data.results[0];
      else if (Array.isArray(data)) data = data[0];
      
      if (data && data.auto_reward_threshold) {
        setLoyaltyThreshold(data.auto_reward_threshold);
      }
    } catch (err) {
      logger.error("Error fetching loyalty threshold", err);
    }
  };

  // Handle incoming redirect from Omnisearch, ET restauration après un rechargement de page (F5) :
  // le client actuellement sélectionné est persisté dans location.state (survit à un reload),
  // contrairement à un simple useState en mémoire.
  useEffect(() => {
    const locState = location.state as { action?: string; selectedClientId?: number } | null;
    if (locState?.action === 'NEW_CLIENT') {
      handleOpenCreate();
      navigate(location.pathname, { replace: true, state: {} });
    }
    if (locState?.selectedClientId && clients.length > 0) {
      const cid = locState.selectedClientId;
      const found = clients.find((c: Client) => c.id === cid);
      if (found) {
        // handleSelectClient se charge lui-même de maintenir location.state à jour
        handleSelectClient(found);
      } else if (restoringIdRef.current !== cid) {
        // Client hors page courante : le charger par ID (au lieu de polluer la recherche avec l'ID)
        restoringIdRef.current = cid;
        clientService.getById(cid).then(handleSelectClient).catch(() => {});
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients]);

  const handleSelectClient = async (client: Client) => {
    setLoadingHistory(true);
    navigate(location.pathname, { replace: true, state: { selectedClientId: client.id } });
    try {
      // Fetch full details or at least beneficiaries to ensure the right panel is complete
      const [history, ayantsDroit] = await Promise.all([
        clientService.getPurchaseHistory(client.id),
        clientService.getAyantsDroit(client.id)
      ]);
      
      setPurchaseHistory(history as PurchaseHistoryData);
      setSelectedClient({
        ...client,
        ayants_droit: ayantsDroit
      });
    } catch (err) {
      logger.error(err);
      gooeyToast.error(t('clients:messages.error_load_details'));
      setSelectedClient(client);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDeselectClient = () => {
    navigate(location.pathname, { replace: true, state: {} });
    setSelectedClient(null);
  };

  const handleOpenCreate = () => {
    setFormMode('create');
    setFormData(emptyForm);
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (client: Client) => {
    setFormMode('edit');
    setFormData({...client});
    setIsFormModalOpen(true);
  };

  const processFormData = async (cleanData: Partial<Client>, mode: 'create' | 'edit', targetId?: number) => {
    try {
        if (mode === 'create') {
            const created = await clientService.create(cleanData);
            let resultClient = created;
            if (targetId) {
                const mergeResult = await clientService.merge(created.id as number, targetId) as { client: Client };
                resultClient = mergeResult.client;
            }
            setClients(prev => [resultClient, ...prev.filter(c => c.id !== created.id && c.id !== targetId)]);
            setTotalCount(prev => prev + 1);
            gooeyToast.success(targetId ? t('clients:messages.merge_success') : t('clients:messages.create_success'));
        } else if (formData.id) {
            const updated = await clientService.update(formData.id, cleanData);
            let resultClient = updated;
            if (targetId) {
                const mergeResult = await clientService.merge(updated.id as number, targetId) as { client: Client };
                resultClient = mergeResult.client;
            }
            setClients(prev => prev.map(c => c.id === updated.id ? { ...updated, is_active: Boolean(targetId ? false : true) } : c.id === targetId ? resultClient : c));
            if (selectedClient?.id === updated.id) {
                setSelectedClient(targetId ? null : updated);
            }
            gooeyToast.success(targetId ? t('clients:messages.merge_success') : t('clients:messages.update_success'));
        }
        setIsFormModalOpen(false);
        setIsMergeModalOpen(false);
        setPendingFormData(null);
    } catch (err: unknown) {
        const axiosErr = err as { response?: { data?: { message?: string; detail?: string } } };
        const msg = axiosErr.response?.data?.message || axiosErr.response?.data?.detail || t('clients:messages.error_save');
        gooeyToast.error(msg as string, { duration: 5000 });
    } finally {
        setIsSubmitting(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
        const validation = clientSchema.safeParse(formData);
        if (!validation.success) {
            const errorMsg = validation.error.issues
                .map((err) => `${t(`clients:fields.${String(err.path[0])}`)}: ${err.message}`)
                .join('\n');
            gooeyToast.error(errorMsg, { duration: 5000 });
            setIsSubmitting(false);
            return;
        }

        const cleanData = validation.data as unknown as Partial<Client>;
        const dupData = {
            name: cleanData.name,
            phone: cleanData.phone,
            client_type: cleanData.client_type,
            exclude_id: formData.id || undefined,
        };
        const { candidates } = await clientService.checkDuplicates(dupData);

        if (candidates && candidates.length > 0) {
            setPendingFormData({ data: cleanData, mode: formMode });
            setMergeCandidates(candidates.map((c) => ({
                ...c,
                client_type: c.client_type as 'PARTICULIER' | 'PROFESSIONNEL',
            })));
            setIsMergeModalOpen(true);
            setIsSubmitting(false);
            return;
        }

        await processFormData(cleanData, formMode);
    } catch (err: unknown) {
        const axiosErr = err as { response?: { data?: { message?: string } } };
        gooeyToast.error(axiosErr.response?.data?.message || t('clients:messages.error_save'));
    } finally {
        setIsSubmitting(false);
    }
  };

  const handleKeepNew = async () => {
    if (!pendingFormData) return;
    setIsSubmitting(true);
    setIsMergeModalOpen(false);
    await processFormData(pendingFormData.data, pendingFormData.mode);
  };

  const handleMerge = async (candidate: { id: number; name: string; client_type: 'PARTICULIER' | 'PROFESSIONNEL'; phone: string | null; score: number }) => {
    if (!pendingFormData) return;
    setIsSubmitting(true);
    setIsMergeModalOpen(false);
    await processFormData(pendingFormData.data, pendingFormData.mode, candidate.id);
  };

  const handleMergeSelectedClient = async (target: Client) => {
    if (!selectedClient) return;

    const confirmed = await confirm({
      title: t('clients:merge.manual.confirm_title'),
      message: t('clients:merge.manual.confirm_message', {
        source: selectedClient.name,
        target: target.name,
      }),
      confirmText: t('clients:actions.merge_client'),
      variant: 'danger'
    });
    if (!confirmed) return;

    const sourceId = selectedClient.id;
    try {
      setIsMergingClient(true);
      const result = await clientService.merge(sourceId, target.id) as { client: Client };
      gooeyToast.success(t('clients:messages.merge_success'));
      setIsMergeTargetModalOpen(false);
      setClients(prev => prev
        .filter(client => client.id !== sourceId)
        .map(client => client.id === result.client.id ? result.client : client));
      setSelectedClient(null);
      setTimeout(() => fetchClients(true), 500);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string; message?: string } } };
      gooeyToast.error(axiosErr.response?.data?.detail || axiosErr.response?.data?.message || t('clients:messages.error_save'), { duration: 5000 });
    } finally {
      setIsMergingClient(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedClient) return;

    // Vérifier d'abord si le client a des factures impayées
    try {
      const checkResult = await clientService.checkUnpaidInvoices(selectedClient.id);

      if (checkResult.has_unpaid) {
        // Afficher le modal d'avertissement et empêcher la suppression
        setDeleteWarningData({
          clientName: selectedClient.name,
          invoiceCount: checkResult.count,
          totalDue: checkResult.total_due,
          invoices: checkResult.invoices
        });
        setIsDeleteWarningOpen(true);
        return;
      }
    } catch (err) {
      logger.error('[Clients] Erreur lors de la vérification des factures:', err);
      // En cas d'erreur, on continue avec la confirmation standard
    }

    // Si pas de factures impayées, procéder à la confirmation
    const confirmed = await confirm({
        title: t('common:confirmation'),
        message: t('clients:modals.delete_confirm', { name: selectedClient.name }),
        confirmText: t('common:confirm'),
        variant: 'danger'
    });
    if (confirmed) {
        const deletedId = selectedClient.id;

        try {
            setClients(prev => prev.filter(c => c.id !== deletedId));
            setTotalCount(prev => prev - 1);
            handleDeselectClient();
            await clientService.delete(deletedId);
            gooeyToast.success(t('clients:messages.delete_success'));
            setTimeout(() => fetchClients(true), 500);
        } catch (err: unknown) {
            const axiosErr = err as { response?: { data?: { detail?: string } } };
            logger.error('[Clients] Delete error:', err);
            gooeyToast.error(axiosErr.response?.data?.detail || t('clients:messages.error_delete'));
            fetchClients(true);
        }
    }
  };

  const handleToggleActive = async () => {
    if (!selectedClient) return;
    try {
        const res = await clientService.toggleActive(selectedClient.id);
        gooeyToast.success(res.is_active ? t('clients:messages.status_active') : t('clients:messages.status_inactive'));
        setSelectedClient({...selectedClient, is_active: res.is_active});
        setTimeout(() => fetchClients(true), 500);
    } catch {
        gooeyToast.error(t('clients:messages.error_status'));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;

    // Vérifier d'abord si des clients ont des factures impayées
    try {
      const checkResult = await clientService.bulkCheckUnpaid(selectedIds);

      if (checkResult.has_unpaid) {
        // Afficher le modal d'avertissement et empêcher la suppression
        setBulkDeleteWarningData({
          clientCount: selectedIds.length,
          clientsWithUnpaid: checkResult.clients,
          totalDue: checkResult.total_due
        });
        setIsBulkDeleteWarningOpen(true);
        return;
      }
    } catch (err) {
      logger.error('[Clients] Erreur lors de la vérification bulk des factures:', err);
      // En cas d'erreur, on continue avec la confirmation standard
    }

    const confirmed = await confirm({
        title: t('common:confirmation'),
        message: t('clients:modals.bulk_delete_confirm', { count: selectedIds.length }),
        confirmText: t('common:confirm'),
        variant: 'danger'
    });

    if (confirmed) {
        const selectedSet = new Set(selectedIds);
        setClients(prev => prev.filter(c => !selectedSet.has(c.id)));
        setTotalCount(prev => prev - selectedIds.length);

        try {
            await clientService.bulkDelete(selectedIds);
            gooeyToast.success(t('clients:messages.bulk_delete_success', { count: selectedIds.length }));
            setSelectedIds([]);
            setTimeout(() => fetchClients(true), 500);
        } catch (err: unknown) {
            const axiosErr = err as { response?: { data?: { detail?: string } } };
            logger.error('[Clients] Bulk delete error:', err);
            gooeyToast.error(axiosErr.response?.data?.detail || t('clients:messages.error_bulk_delete'));
            fetchClients(true);
        }
    }
  };

  return (
    <m.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className="flex flex-col lg:flex-row h-full bg-slate-50 max-w-[1600px] mx-auto w-full"
    >
      {/* LEFT PANEL */}
      <m.div variants={fadeInUp} className={cn("w-full lg:w-1/3 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col bg-white h-full lg:h-full", selectedClient ? 'hidden lg:flex' : 'flex')}>
        <div className="p-4 border-b border-slate-200 space-y-4">
           {selectedIds.length > 0 ? (
             <SelectionHeader
                selectedCount={selectedIds.length}
                onClear={() => setSelectedIds([])}
                colSpan={1}
                actions={user?.is_superuser ? (
                  <DropdownMenuItem
                    onSelect={handleBulkDelete}
                    className="gap-2.5 px-3 py-2 rounded-md cursor-pointer text-red-600 font-semibold focus:bg-red-50 focus:text-red-600 dark:focus:bg-red-950/50"
                  >
                    <Trash2 className="size-4" />
                    {t('clients:actions.bulk_delete', { count: selectedIds.length })}
                  </DropdownMenuItem>
                ) : undefined}
             >
                <></>
             </SelectionHeader>
           ) : (
             <div className="flex justify-between items-center h-10">
               <div className="flex items-center gap-2">
                 <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg">
                    <Users className="size-5" />
                 </div>
                 <h2 className="font-bold text-lg text-slate-800">{t('clients:title')}</h2>
                 <Badge variant="secondary" className="text-xs">{totalCount}</Badge>
               </div>
               <div className="flex gap-1 items-center">
                 <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsLoyaltyConfigOpen(true)}
                    className="size-9 text-slate-500"
                    aria-label={t('common:settings')}
                 >
                    <Settings className="size-4" />
                 </Button>
                 <Button size="sm" className="gap-2 bg-emerald-600 hover:bg-emerald-700" onClick={handleOpenCreate}>
                   <UserPlus className="size-4" />
                   {t('clients:actions.create')}
                 </Button>
               </div>
             </div>
           )}

           <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
              <Input
                className="w-full pl-10 h-10 rounded-lg bg-slate-100 border border-slate-200 text-sm text-slate-700"
                aria-label={t('common:search')}
                placeholder={t('clients:filters.search_placeholder')}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
           </div>

           <div className="flex gap-2">
              <Select
                value={clientTypeFilter}
                aria-label={t('clients:fields.type')}
                className="h-9 text-xs flex-1"
                onChange={e => { setClientTypeFilter(e.target.value as 'all' | 'PARTICULIER' | 'PROFESSIONNEL'); setCurrentPage(1); }}
              >
                <option value="all">{t('clients:filters.type_all')}</option>
                <option value="PARTICULIER">{t('clients:types.individual')}</option>
                <option value="PROFESSIONNEL">{t('clients:types.professional')}</option>
              </Select>
              <Select
                value={statusFilter}
                aria-label={t('clients:fields.status')}
                className="h-9 text-xs flex-1"
                onChange={e => { setStatusFilter(e.target.value as 'actifs' | 'masques' | 'tous'); setCurrentPage(1); }}
              >
                <option value="actifs">{t('clients:filters.status_active')}</option>
                <option value="masques">{t('clients:filters.status_masked')}</option>
                <option value="tous">{t('clients:filters.status_all')}</option>
              </Select>
           </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading && clients.length === 0 ? (
            <div className="p-2 space-y-1">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : (
            <ul className="p-2 space-y-0.5">
               {clients.map(client => {
                 const selectedSet = new Set(selectedIds);
                 return (
                 <li key={client.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      className={cn("flex items-center gap-2 p-2 rounded-lg transition-all cursor-pointer", selectedClient?.id === client.id ? 'bg-emerald-50' : 'hover:bg-slate-100')}
                      onClick={() => handleSelectClient(client)}
                      onKeyDown={(e) => {
                        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          handleSelectClient(client);
                        }
                      }}
                    >
                       <Checkbox
                         aria-label={t('common:select')}
                         checked={selectedSet.has(client.id)}
                         onCheckedChange={() => setSelectedIds(prev => { const s = new Set(prev); return s.has(client.id) ? prev.filter(id => id !== client.id) : [...prev, client.id]; })}
                         onClick={(e) => e.stopPropagation()}
                       />
                       <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-center">
                             <p className={cn("text-sm font-semibold truncate", selectedClient?.id === client.id ? 'text-emerald-700' : 'text-slate-800')}>{client.name}</p>
                             <Badge variant="outline" className={cn("text-caption font-semibold uppercase tracking-wide", client.client_type === 'PROFESSIONNEL' ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-slate-100 text-slate-500 border-slate-200')}>
                                {client.client_type === 'PROFESSIONNEL' ? t('clients:types.pro_short') : t('clients:types.part_short')}
                             </Badge>
                          </div>
                          <div className="flex items-center justify-between gap-1.5 text-xs text-slate-500">
                             <span className="flex items-center gap-1"><Phone className="size-3" /> {client.phone || '—'}</span>
                             {client.client_type === 'PROFESSIONNEL' && ((client as Client & { ayants_droit_count?: number }).ayants_droit_count || 0) > 0 && (
                               <span className="flex items-center gap-0.5 text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded text-caption font-medium">
                                 <Users className="size-3" />
                                 {(client as Client & { ayants_droit_count?: number }).ayants_droit_count}
                               </span>
                             )}
                          </div>
                       </div>
                    </div>
                 </li>
                 );
               })}
            </ul>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between bg-white/50 dark:bg-slate-900/50">
          <div className="text-sm text-slate-500 dark:text-slate-400">
            {t('common:pagination_info', {
              defaultValue: `Page ${currentPage} sur ${Math.ceil(totalCount / itemsPerPage)} (${totalCount} ${t('common:items')})`,
              page: currentPage,
              total: Math.ceil(totalCount / itemsPerPage),
              count: totalCount,
              label: t('common:items', { count: totalCount })
            })}
          </div>
          <PaginationControls
            page={currentPage}
            totalPages={Math.ceil(totalCount / itemsPerPage)}
            onPageChange={setCurrentPage}
          />
        </div>
      </m.div>

      {/* RIGHT PANEL */}
      <m.div variants={fadeInUp} className={cn("flex-1 bg-slate-50 flex flex-col overflow-hidden max-w-full h-full", !selectedClient ? 'hidden lg:flex' : 'flex')}>
        <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={selectedClient?.id ?? 'empty'}
          variants={tabContent}
          initial="hidden"
          animate="show"
          exit="exit"
          className="flex-1 min-h-0 flex flex-col overflow-hidden"
        >
        {selectedClient ? (
          <>
            <div className="p-3 lg:p-4 border-b border-slate-200 bg-white flex flex-col sm:flex-row justify-between items-start sm:items-center shrink-0 gap-3">
               <div className="flex items-center gap-4 w-full">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="lg:hidden mr-1"
                    onClick={handleDeselectClient}
                    aria-label={t('common:back')}
                  >
                    <ArrowLeft className="size-5 text-slate-500" />
                  </Button>
                  <div className="size-12 lg:w-14 lg:h-14 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center text-xl lg:text-2xl font-bold shrink-0">
                    {selectedClient.name.charAt(0)}
                  </div>
                  <div>
                     <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                       {selectedClient.name}
                       {selectedClient.is_active === false && <Badge variant="outline" className="bg-amber-50 text-amber-600 border-amber-200 text-caption">{t('clients:status.inactive')}</Badge>}
                     </h2>
                     <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-0.5">
                        <span className="flex items-center gap-1"><Phone className="size-3" /> {selectedClient.phone || '—'}</span>
                        <span className="flex items-center gap-1"><Mail className="size-3" /> {selectedClient.email || '—'}</span>
                     </p>
                  </div>
               </div>
               <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="gap-2" onClick={() => handleOpenEdit(selectedClient)}>
                    <Edit className="size-4" /> {t('common:edit')}
                  </Button>
                  {user?.is_superuser && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 border-indigo-200 text-indigo-600 hover:bg-indigo-50"
                      onClick={() => setIsMergeTargetModalOpen(true)}
                    >
                      <GitMerge className="size-4" /> {t('clients:actions.merge_client')}
                    </Button>
                  )}
                  {user?.is_superuser && (
                    <Button variant="outline" size="sm" className="gap-2 border-red-200 text-red-600 hover:bg-red-50" onClick={handleDelete}>
                      <Trash2 className="size-4" /> {t('common:delete')}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsHistoryOpen(true)}
                    className="text-emerald-600 bg-emerald-50 hover:bg-emerald-100"
                    title={t('clients:sections.purchase_history')}
                    aria-label={t('clients:sections.purchase_history')}
                  >
                    <ShoppingBag className="size-4" />
                  </Button>
                  {selectedClient.client_type === 'PARTICULIER' && selectedClient.is_deposit_enabled && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setIsDepositModalOpen(true)}
                      className="text-slate-500"
                      title={t('clients:finance.manage_deposit')}
                      aria-label={t('clients:finance.manage_deposit')}
                    >
                      <CreditCard className="size-4" />
                    </Button>
                  )}
                  {user?.is_superuser && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handleToggleActive}
                      className="text-slate-500"
                      title={selectedClient.is_active ? t('clients:actions.mask_client') : t('clients:actions.reactivate_client')}
                      aria-label={selectedClient.is_active ? t('clients:actions.mask_client') : t('clients:actions.reactivate_client')}
                    >
                      {selectedClient.is_active ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </Button>
                  )}
               </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 lg:p-4">
               <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 max-w-5xl">
                  {/* Info Card */}
                  <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                     <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
                        <div className="p-1.5 bg-emerald-100 text-emerald-600 rounded-md"><User className="size-4" /></div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">{t('clients:sections.contact')}</h3>
                     </div>
                     <div className="p-5 space-y-4">
                        <div className="space-y-1">
                           <span className="text-caption font-semibold uppercase tracking-wider text-slate-500">{t('clients:fields.address')}</span>
                           <div className="flex items-start gap-2 text-sm text-slate-700">
                              <MapPin className="size-4 text-emerald-500 mt-0.5 shrink-0" />
                              <span>{selectedClient.address || t('common:no_address')}</span>
                           </div>
                        </div>
                        <div className="space-y-1">
                           <span className="text-caption font-semibold uppercase tracking-wider text-slate-500">{t('clients:fields.type')}</span>
                           <div className="text-sm font-medium text-slate-700 flex items-center gap-2">
                              <Activity className="size-4 text-slate-500" />
                              {selectedClient.client_type === 'PROFESSIONNEL' ? t('clients:types.professional') : t('clients:types.individual')}
                           </div>
                        </div>
                     </div>
                  </div>

                  {/* Finance/Loyalty Card */}
                  <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                     <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
                        <div className="p-1.5 bg-amber-100 text-amber-600 rounded-md"><ShieldCheck className="size-4" /></div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">{t('clients:sections.programs')}</h3>
                     </div>
                     <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {selectedClient.client_type === 'PARTICULIER' && (
                           <div className="p-3 bg-amber-50 border border-amber-100 rounded-lg flex flex-col gap-1 relative">
                              <div className="flex items-center justify-between">
                                 <span className="text-caption font-semibold uppercase tracking-wider text-amber-600/70">{t('clients:history.loyalty')}</span>
                                 {selectedClient.is_loyalty_member ? (
                                    <span className="text-micro font-bold uppercase tracking-wider text-emerald-600 bg-emerald-100 px-1.5 py-0.5 rounded">{t('clients:loyalty.member_active')}</span>
                                 ) : (
                                    <span className="text-micro font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">{t('clients:loyalty.member_inactive')}</span>
                                 )}
                              </div>
                              <div className="flex justify-between items-end">
                                 <div className="text-lg font-bold text-amber-600">
                                    {selectedClient.points_fidelite ?? 0} {t('clients:units.pts')}
                                 </div>
                                 {loyaltyThreshold > 0 && (
                                   <div className="relative size-10 flex items-center justify-center">
                                     <svg className="absolute inset-0 size-10 -rotate-90" viewBox="0 0 36 36">
                                       <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeWidth="3" className="text-amber-200" />
                                       <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray={`${Math.min(100, ((selectedClient.points_fidelite ?? 0) / loyaltyThreshold) * 100)} 100`} strokeLinecap="round" className="text-amber-500 transition-all" />
                                     </svg>
                                     <span className="text-caption font-bold text-amber-600">
                                       {Math.min(100, Math.round(((selectedClient.points_fidelite ?? 0) / loyaltyThreshold) * 100))}%
                                     </span>
                                   </div>
                                 )}
                              </div>
                              {loyaltyThreshold > 0 && (selectedClient.points_fidelite ?? 0) >= loyaltyThreshold && (
                                <div className="absolute top-2 right-2">
                                  <div className="size-2 bg-emerald-500 rounded-full animate-ping"></div>
                                </div>
                              )}
                              {Number(selectedClient.pending_discount || 0) > 0 && (
                                <div className="mt-1 pt-1 border-t border-amber-200/50 flex items-center gap-1">
                                   <Gift className="size-3 text-purple-500" />
                                   <span className="text-caption font-semibold text-purple-600">
                                      {t('clients:loyalty.pending_discount', { discount: Number(selectedClient.pending_discount).toFixed(2) })}
                                   </span>
                                </div>
                              )}
                              <button
                                className="mt-1 text-caption font-semibold text-amber-600/80 hover:text-amber-700 underline-offset-2 hover:underline text-left"
                                onClick={() => navigate('/app/fidelite', { state: { selectedClientId: selectedClient.id, selectedClientName: selectedClient.name } })}
                              >
                                {t('clients:loyalty.view_history')} →
                              </button>
                           </div>
                        )}
                        {selectedClient.client_type === 'PARTICULIER' && (
                          <>
                            {selectedClient.is_deposit_enabled ? (
                              <div
                                role="button"
                                tabIndex={0}
                                className="p-3 bg-indigo-50 border border-indigo-100 rounded-lg flex flex-col gap-1 cursor-pointer hover:bg-indigo-100 transition-colors"
                                onClick={() => setIsDepositModalOpen(true)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setIsDepositModalOpen(true);
                                  }
                                }}
                              >
                                 <span className="text-caption font-semibold uppercase tracking-wider text-indigo-500/70">{t('clients:finance.solde_depot')}</span>
                                 <div className="text-lg font-bold text-indigo-600">{formatCurrency(parseFloat(selectedClient.solde_depot || '0'))}</div>
                              </div>
                            ) : (
                              <div className="p-3 bg-slate-100 border border-slate-200 rounded-lg flex flex-col gap-1 text-slate-500">
                                 <span className="text-caption font-semibold uppercase tracking-wider text-slate-500">{t('clients:finance.solde_depot')}</span>
                                 <div className="text-lg font-bold text-slate-500">{formatCurrency(0)}</div>
                              </div>
                            )}
                            <div className="p-3 bg-slate-100 border border-slate-200 rounded-lg flex flex-col gap-1">
                               <span className="text-caption font-semibold uppercase tracking-wider text-slate-500">{t('clients:finance.auto_discount')}</span>
                               <div className="text-lg font-bold text-slate-700">{selectedClient.remise_automatique || 0}{t('clients:units.percent')}</div>
                            </div>
                          </>
                        )}
                        {selectedClient.client_type === 'PROFESSIONNEL' && (
                          <div className="col-span-2 p-3 bg-indigo-50 border border-indigo-100 rounded-lg flex flex-col gap-1">
                             <span className="text-caption font-semibold uppercase tracking-wider text-indigo-500/70">{t('clients:finance.auto_discount')}</span>
                             <div className="text-lg font-bold text-indigo-600">{selectedClient.remise_automatique || 0}{t('clients:units.percent')}</div>
                          </div>
                        )}
                        {selectedClient.client_type === 'PROFESSIONNEL' && (
                          <div className="col-span-2 p-3 bg-amber-50 border border-orange-100 rounded-lg flex justify-between items-center">
                             <div>
                                <span className="text-caption font-semibold uppercase tracking-wider text-orange-500/70">{t('clients:finance.debt_usage')}</span>
                                <div className="text-base font-bold text-slate-700">
                                  {formatCurrency(normalizeNumberInput(selectedClient.current_debt || '0'))} <span className="text-slate-500 font-normal">/ {formatCurrency(normalizeNumberInput(selectedClient.plafond || '0'))}</span>
                                </div>
                             </div>
                             <div className="relative size-12 flex items-center justify-center">
                               <svg className="absolute inset-0 size-12 -rotate-90" viewBox="0 0 36 36">
                                 <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeWidth="4" className="text-orange-200" />
                                 <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray={`${Math.min(100, (normalizeNumberInput(selectedClient.current_debt || '0') / normalizeNumberInput(selectedClient.plafond || '1')) * 100)} 100`} strokeLinecap="round" className="text-orange-500 transition-all" />
                               </svg>
                               <span className="text-caption font-bold text-amber-600">{(normalizeNumberInput(selectedClient.current_debt || '0') / normalizeNumberInput(selectedClient.plafond || '1') * 100).toFixed(0)}%</span>
                             </div>
                          </div>
                        )}
                        {selectedClient.client_type === 'PROFESSIONNEL' && selectedClient.majoration_pro_pourcentage && parseFloat(selectedClient.majoration_pro_pourcentage) > 0 && (
                           <div className="col-span-2 p-3 bg-red-50 border border-red-100 rounded-lg flex flex-col gap-1">
                              <span className="text-caption font-semibold uppercase tracking-wider text-red-500/70">{t('clients:finance.majoration_pro')}</span>
                              <div className="text-lg font-bold text-red-600">+{selectedClient.majoration_pro_pourcentage}{t('clients:units.percent')}</div>
                           </div>
                        )}
                     </div>
                  </div>

                  {/* Beneficiaries Table */}
                  {selectedClient.client_type === 'PROFESSIONNEL' && (
                    <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                       <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
                          <Users className="size-4 text-indigo-500" />
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">{t('clients:beneficiaries.title')}</h3>
                       </div>
                       <Table className="min-w-full">
                             <TableHeader>
                                <TableRow className="bg-slate-100 hover:bg-slate-100">
                                   <TableHead className="px-3 py-2 text-left text-caption font-semibold text-slate-500 uppercase tracking-wider">{t('clients:beneficiaries.col_name')}</TableHead>
                                   <TableHead className="px-3 py-2 text-left text-caption font-semibold text-slate-500 uppercase tracking-wider">{t('clients:beneficiaries.company') || 'Société'}</TableHead>
                                   <TableHead className="px-3 py-2 text-right text-caption font-semibold text-slate-500 uppercase tracking-wider">{t('clients:beneficiaries.col_id')}</TableHead>
                                </TableRow>
                             </TableHeader>
                             <TableBody>
                                {selectedClient.ayants_droit && selectedClient.ayants_droit.length > 0 ? (
                                  selectedClient.ayants_droit.map((ad: AyantDroit, _idx: number) => (
                                    <TableRow key={ad.matricule || ad.nom} className="hover:bg-slate-50 transition-colors">
                                       <TableCell className="px-3 py-2 text-sm font-medium text-slate-700">{ad.nom}</TableCell>
                                       <TableCell className="px-3 py-2 text-sm text-slate-500">{ad.societe || '—'}</TableCell>
                                       <TableCell className="px-3 py-2 text-sm font-mono text-slate-500 text-right">{ad.matricule}</TableCell>
                                    </TableRow>
                                  ))
                                ) : (
                                  <TableRow><TableCell colSpan={3} className="p-0"><EmptyState compact title={t('clients:beneficiaries.empty')} className="py-12" /></TableCell></TableRow>
                                )}
                             </TableBody>
                          </Table>
                    </div>
                  )}
               </div>
            </div>
          </>
        ) : (
          <EmptyState
            className="flex-1 p-12"
            icon={<Users className="size-12" />}
            title={t('clients:modals.select_client_empty')}
            description={t('clients:modals.select_client_empty_desc')}
          />
        )}
        </m.div>
        </AnimatePresence>
      </m.div>

      {/* MODALS */}
      <ClientFormModal 
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        onSubmit={handleFormSubmit}
        data={formData}
        setData={setFormData}
        isSubmitting={isSubmitting}
        isEdit={formMode === 'edit'}
      />

      <PurchaseHistoryDrawer 
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        data={purchaseHistory}
        loading={loadingHistory}
      />

      <LoyaltyConfigModal 
        isOpen={isLoyaltyConfigOpen}
        onClose={() => setIsLoyaltyConfigOpen(false)}
      />

      {selectedClient && (
        <ClientDepositModal
          isOpen={isDepositModalOpen}
          onClose={() => setIsDepositModalOpen(false)}
          client={selectedClient}
          onSuccess={fetchClients}
        />
      )}

      <ClientDeleteWarningModal
        isOpen={isDeleteWarningOpen}
        onClose={() => setIsDeleteWarningOpen(false)}
        clientName={deleteWarningData?.clientName || ''}
        invoiceCount={deleteWarningData?.invoiceCount || 0}
        totalDue={deleteWarningData?.totalDue || 0}
        invoices={deleteWarningData?.invoices || []}
      />

      <BulkDeleteWarningModal
        isOpen={isBulkDeleteWarningOpen}
        onClose={() => setIsBulkDeleteWarningOpen(false)}
        clientCount={bulkDeleteWarningData?.clientCount || 0}
        clientsWithUnpaid={bulkDeleteWarningData?.clientsWithUnpaid || []}
        totalDue={bulkDeleteWarningData?.totalDue || 0}
      />

      <ClientMergeModal
        isOpen={isMergeModalOpen}
        onClose={() => { setIsMergeModalOpen(false); setPendingFormData(null); }}
        onKeepNew={handleKeepNew}
        onMerge={handleMerge}
        candidates={mergeCandidates}
        canMerge={!!user?.is_superuser}
      />

      <ClientMergeTargetModal
        isOpen={isMergeTargetModalOpen}
        onClose={() => setIsMergeTargetModalOpen(false)}
        onMerge={handleMergeSelectedClient}
        source={selectedClient}
        isSubmitting={isMergingClient}
      />
    </m.div>
  );
}
