import { useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { gooeyToast } from 'goey-toast';
import { getApiErrorDetail } from '../utils/errorHandling';
import { useDocumentLocale, usePharmacySettings } from './usePharmacySettings';
import { exportToExcel, downloadBlob } from '../utils/excelExport';

// Re-export types and constants from modular files
export type { QueryDefinition, QueryParam, ParamType, PaginationData, Client, Supplier, User, Famille } from './reports/types';
export * from './reports/utils';
export { QUERIES } from './reports/queries';

import { QUERIES } from './reports/queries';
import { groupBySupplier, isSupplierLotsGrouped } from './reports/supplierGroups';
import { 
    formatColumnHeader, 
    isSummableColumn,
    isAverageColumn,
    isPercentageColumn 
} from './reports/utils';
import { logger } from '../utils/logger'
import type { 
    QueryDefinition, 
    PaginationData, 
    Client, 
    Supplier,
    User,
    Famille
} from './reports/types';

export function useCentreRapports() {
    const { t } = useTranslation(['reports', 'common']);
    // Langue documentaire (PharmacySettings.locale), distincte de la langue UI.
    const { lang: docLang } = useDocumentLocale();
    const { t: docT } = useTranslation(['reports', 'common'], { lng: docLang });
    const [searchParams] = useSearchParams();
    const { settings: pharmacySettings } = usePharmacySettings();

    const [selectedQuery, setSelectedQuery] = useState<QueryDefinition | null>(null);
    const [params, setParams] = useState<Record<string, unknown>>({});
    const [results, setResults] = useState<unknown>(null);
    const [pagination, setPagination] = useState<PaginationData | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [clients, setClients] = useState<Client[]>([]);
    const [clientSearch, setClientSearch] = useState('');
    const [filteredClients, setFilteredClients] = useState<Client[]>([]);
    const [showClientDropdown, setShowClientDropdown] = useState(false);
    const [selectedClientName, setSelectedClientName] = useState('');

    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [supplierSearch, setSupplierSearch] = useState('');
    const [filteredSuppliers, setFilteredSuppliers] = useState<Supplier[]>([]);
    const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
    const [selectedSupplierName, setSelectedSupplierName] = useState('');

    const [users, setUsers] = useState<User[]>([]);
    const [userSearch, setUserSearch] = useState('');
    const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
    const [showUserDropdown, setShowUserDropdown] = useState(false);
    const [selectedUserName, setSelectedUserName] = useState('');

    const [familles, setFamilles] = useState<Famille[]>([]);
    const [familleSearch, setFamilleSearch] = useState('');
    const [filteredFamilles, setFilteredFamilles] = useState<Famille[]>([]);
    const [showFamilleDropdown, setShowFamilleDropdown] = useState(false);
    const [selectedFamilleName, setSelectedFamilleName] = useState('');

    const [presets, setPresets] = useState<Record<string, unknown>[]>([]);

    const getCurrentMonth = useCallback(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }, []);

    // Heure locale (pas UTC) : les champs datetime-local/date sont interprétés
    // en heure locale par le backend — toISOString() décalait les valeurs.
    const getCurrentDateTime = useCallback(() => {
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
    }, []);

    const getTodayDate = useCallback(() => {
        return getCurrentDateTime().slice(0, 10);
    }, [getCurrentDateTime]);

    const safeDate = useCallback((dateStr: unknown): Date | null => {
        if (!dateStr || typeof dateStr !== 'string') return null;
        const d = new Date(dateStr);
        return isNaN(d.getTime()) ? null : d;
    }, []);

    const extractPath = useCallback((url: string | null): string | null => {
        if (!url) return null;
        try {
            const parsed = new URL(url);
            return parsed.pathname + parsed.search;
        } catch {
            return url;
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        const signal = controller.signal;

        const loadClients = async () => {
            try {
                const { data } = await api.get('clients/', { signal });
                const clientList = data.results || data;
                setClients(clientList);
            } catch (err) {
                if (err instanceof Error && err.name !== 'CanceledError') logger.error(t('reports:err_load_clients'), err);
            }
        };
        loadClients();

        const loadSuppliers = async () => {
            try {
                const { data } = await api.get('rapports/suppliers_with_stock/', { signal });
                setSuppliers(data);
            } catch (err) {
                if (err instanceof Error && err.name !== 'CanceledError') logger.error(t('reports:err_load_suppliers'), err);
            }
        };
        loadSuppliers();

        const loadUsers = async () => {
            try {
                const { data } = await api.get('users/', { signal });
                setUsers(data.results || data);
            } catch (err) {
                if (err instanceof Error && err.name !== 'CanceledError') logger.error(t('reports:err_load_users'), err);
            }
        };
        loadUsers();

        const loadFamilles = async () => {
            try {
                const { data } = await api.get('familles/', { signal });
                setFamilles(data.results || data);
            } catch (err) {
                if (err instanceof Error && err.name !== 'CanceledError') logger.error(t('reports:err_load_families'), err);
            }
        };
        loadFamilles();
        
        // Load Presets from LocalStorage
        const savedPresets = localStorage.getItem('report_presets:v1');
        if (savedPresets) setPresets(JSON.parse(savedPresets));

        return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (supplierSearch.length > 0) {
            const filtered = suppliers.filter(s =>
                s.name.toLowerCase().includes(supplierSearch.toLowerCase())
            );
            setFilteredSuppliers(filtered.slice(0, 10));
            setShowSupplierDropdown(true);
        } else {
            setFilteredSuppliers([]);
            setShowSupplierDropdown(false);
        }
    }, [supplierSearch, suppliers]);

    useEffect(() => {
        if (clientSearch.length > 0) {
            const filtered = clients.filter(c =>
                c.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
                (c.phone && c.phone.includes(clientSearch))
            );
            setFilteredClients(filtered.slice(0, 10));
            setShowClientDropdown(true);
        } else {
            setFilteredClients([]);
            setShowClientDropdown(false);
        }
    }, [clientSearch, clients]);

    useEffect(() => {
        if (userSearch.length > 0) {
            const filtered = users.filter(u =>
                u.username.toLowerCase().includes(userSearch.toLowerCase())
            );
            setFilteredUsers(filtered.slice(0, 10));
        } else {
            setFilteredUsers(users.slice(0, 10));
        }
    }, [userSearch, users]);

    useEffect(() => {
        if (familleSearch.length > 0) {
            const filtered = familles.filter(f =>
                f.nom.toLowerCase().includes(familleSearch.toLowerCase())
            );
            setFilteredFamilles(filtered.slice(0, 10));
            setShowFamilleDropdown(true);
        } else {
            setFilteredFamilles([]);
            setShowFamilleDropdown(false);
        }
    }, [familleSearch, familles]);

    const savePreset = useCallback((name: string) => {
        if (!selectedQuery) return;
        const newPreset = {
            id: Date.now().toString(),
            name,
            queryId: selectedQuery.id,
            params: { ...params }
        };
        const updated = [...presets, newPreset];
        setPresets(updated);
        localStorage.setItem('report_presets:v1', JSON.stringify(updated));
        gooeyToast.success(t('reports:preset_saved'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedQuery, params, presets]);

    const deletePreset = useCallback((id: string) => {
        const updated = presets.filter(p => p.id !== id);
        setPresets(updated);
        localStorage.setItem('report_presets:v1', JSON.stringify(updated));
    }, [presets]);

    const applyPreset = useCallback((preset: unknown) => {
        const p = preset as { queryId: string; params: Record<string, string | number | boolean>; name: string };
        const query = QUERIES.find(q => q.id === p.queryId);
        if (query) {
            setSelectedQuery(query);
            setParams(p.params);
            gooeyToast.success(t('reports:preset_loaded', { name: p.name }));
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleSelectQuery = useCallback((query: QueryDefinition) => {
        setSelectedQuery(query);
        setResults(null);
        setPagination(null);
        setError(null);
        setClientSearch('');
        setSelectedClientName('');
        setSupplierSearch('');
        setSelectedSupplierName('');

        const defaultParams: Record<string, string | number | boolean> = {};
        query.params.forEach(p => {
            if (p.default !== undefined) {
                defaultParams[p.key] = p.default;
            } else if (p.type === 'month') {
                defaultParams[p.key] = getCurrentMonth();
            } else if (p.type === 'datetime') {
                defaultParams[p.key] = getCurrentDateTime();
            } else if (p.type === 'date') {
                defaultParams[p.key] = getTodayDate();
            }
        });
        setParams(defaultParams);
    }, [getCurrentMonth, getCurrentDateTime, getTodayDate]);

    const executeQuery = useCallback(async (urlOverride?: string, extraParams?: Record<string, unknown>) => {
        if (!selectedQuery) return;

        setLoading(true);
        setError(null);

        try {
            const relPath = (p: string) => p.replace(/^\/api\//, '');
            // urlOverride (lien next/previous paginé) arrive en /api/... — même
            // normalisation que l'endpoint (baseURL axios contient déjà /api).
            const endpoint = relPath(urlOverride || selectedQuery.endpoint);

            const mergedParams = extraParams ? { ...params, ...extraParams } : params;
            
            if (selectedQuery.id === 'balance_stock' && !urlOverride) {
                const response = await api.get(endpoint, {
                    params: { ...params, lang: docLang },
                    responseType: 'blob'
                });
                
                const filename = `Balance_Stocks_${params.date_debut}_${params.date_fin}.xlsx`;
                downloadBlob(response.data, filename);
                
                gooeyToast.success(t('results.export_success', { filename }));
                setResults({ status: 'success', filename });
                setLoading(false);
                return;
            }

            if (selectedQuery.id === 'export_sage' && !urlOverride) {
                const response = await api.get(endpoint, {
                    params: mergedParams,
                    responseType: 'blob'
                });
                
                const filename = `Export_Sage_i7_${params.date_debut}_${params.date_fin}.csv`;
                downloadBlob(response.data, filename, 'text/csv');
                
                gooeyToast.success(t('results.export_success', { filename }));
                setResults({ status: 'success', filename });
                setLoading(false);
                return;
            }

            if (selectedQuery.id === 'livre_caisse' && !urlOverride) {
                const response = await api.get(endpoint, {
                    params: mergedParams,
                    responseType: 'blob'
                });

                const filename = `Livre_Caisse_${params.date_debut}_${params.date_fin}.xlsx`;
                downloadBlob(response.data, filename);

                gooeyToast.success(t('results.export_success', { filename }));
                setResults({ status: 'success', filename });
                setLoading(false);
                return;
            }

            const response = urlOverride
                ? await api.get(endpoint)
                : await api.get(endpoint, { params: mergedParams });

            const data = response.data;
            if (data.results && Array.isArray(data.results)) {
                setResults(data.results);
                setPagination({
                    count: data.count,
                    next: extractPath(data.next),
                    previous: extractPath(data.previous)
                });
            } else {
                setResults(data);
                setPagination(null);
            }

            if (!urlOverride) gooeyToast.success(t('reports:results.execute_success', { name: selectedQuery.name }));
        } catch (err) {
            logger.error('Erreur requête:', err);
            setError(getApiErrorDetail(err, err instanceof Error ? err.message : t('reports:results.error_execution')));
            gooeyToast.error(t('reports:results.error_execution_toast'));
        } finally {
            setLoading(false);
        }
    }, [selectedQuery, params, extractPath, docLang, t]);

    const handlePageChange = useCallback((url: string | null) => {
        if (url) executeQuery(url);
    }, [executeQuery]);

    const downloadExcel = useCallback(async () => {
        if (!results || !selectedQuery) {
            gooeyToast.error(t('results.export_no_result'));
            return;
        }

        if (selectedQuery.id === 'rapport_remises' || selectedQuery.id === 'rapport_remises_details') {
            const { date_debut, date_fin } = params;
            const isDetails = selectedQuery.id === 'rapport_remises_details';
            const action = isDetails ? 'rapport_remises_details_excel' : 'rapport_remises_excel';
            const filename = isDetails ? `Details_Remises_${date_debut}.xlsx` : `Rapport_Remises_${date_debut}.xlsx`;
            
            try {
                const response = await api.get(`rapports/${action}/`, {
                    params: { date_debut, date_fin },
                    responseType: 'blob'
                });
                
                downloadBlob(response.data, filename);
                gooeyToast.success(t('results.export_success', { filename }));
            } catch (err) {
                logger.error('Excel download error:', err);
                gooeyToast.error(t('results.export_error'));
            }
            return;
        }

        let data: Record<string, string | number | boolean>[] = [];

        // Résultats paginés : l'écran n'a que la page courante — on récupère
        // toutes les pages (via next) pour que l'export soit complet.
        let exportResults: unknown = results;
        if (pagination?.next && Array.isArray(results) && results.length > 0) {
            try {
                const collected = [...results];
                let next: string | null = pagination.next;
                let guard = 0;
                while (next && guard < 250) {
                    // pagination.next est un chemin /api/... — le préfixe doit
                    // être retiré (baseURL axios contient déjà /api).
                    const pageRes = await api.get(next.replace(/^\/api\//, ''));
                    const pageRows = pageRes.data?.results;
                    if (Array.isArray(pageRows)) collected.push(...pageRows);
                    next = extractPath(pageRes.data?.next ?? null);
                    guard++;
                }
                exportResults = collected;
            } catch (err) {
                logger.error('Export pagination fetch error:', err);
                gooeyToast.error(t('results.export_error'));
                return;
            }
        }

        if (isSupplierLotsGrouped(selectedQuery.id, exportResults)) {
            // Même structure que l'écran : lots du fournisseur, puis Total et Moyenne par lot.
            const columns = Object.keys(exportResults[0]).filter(k => !k.startsWith('_'));
            const toRow = (src: Record<string, unknown>) => Object.fromEntries(
                columns.map(col => [formatColumnHeader(col, docT), (src[col] ?? '') as string | number])
            );
            const aggRow = (label: string, values: Record<string, number>) => toRow({
                fournisseur: label,
                ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Math.round(v * 100) / 100])),
            });
            const { groups, grand } = groupBySupplier(exportResults);
            for (const g of groups) {
                g.rows.forEach(r => data.push(toRow(r)));
                data.push(aggRow(docT('reports:supplier_lots.total', { name: g.fournisseur, count: g.count }), g.totals));
                data.push(aggRow(docT('reports:supplier_lots.average'), g.averages));
            }
            data.push(aggRow(docT('reports:supplier_lots.grand_total', { count: grand.count }), grand.totals));
            data.push(aggRow(docT('reports:supplier_lots.average'), grand.averages));
        } else if (Array.isArray(exportResults) && exportResults.length > 0) {
            const columns = Object.keys(exportResults[0]).filter(k => !k.startsWith('_') && k !== 'id').slice(0, 20);
            data = (exportResults as Record<string, unknown>[]).map(row => {
                const obj: Record<string, string | number | boolean> = {};
                columns.forEach(col => {
                    const header = formatColumnHeader(col, docT);
                    const val = row[col];
                    if (val === null || val === undefined) {
                        obj[header] = '';
                    } else if (typeof val === 'object' && val !== null) {
                        obj[header] = (val as { name?: string }).name || JSON.stringify(val);
                    } else if (typeof val === 'number') {
                        obj[header] = Math.round(val);
                    } else {
                        if (col === 'Mois') {
                            obj[header] = docT(`common:months.${val}`, { defaultValue: String(val) });
                        } else {
                            obj[header] = val as string | boolean;
                        }
                    }
                });
                return obj;
            });

            // Summary Footer Logic
            const footerRow: Record<string, string | number | boolean> = {};
            columns.forEach((col, idx) => {
                const header = formatColumnHeader(col, docT);
                if (idx === 0) {
                    footerRow[header] = docT('reports:footer_total_avg');
                } else if (isAverageColumn(col)) {
                    const total = exportResults.reduce((sum: number, r: unknown) => sum + (Number((r as Record<string, unknown>)[col]) || 0), 0);
                    const avg = exportResults.length > 0 ? total / exportResults.length : 0;
                    footerRow[header] = `${Math.round(avg)} ${docT('reports:footer_avg_suffix')}`;
                } else if (isSummableColumn(col)) {
                    const total = exportResults.reduce((sum: number, r: unknown) => sum + (Number((r as Record<string, unknown>)[col]) || 0), 0);
                    footerRow[header] = Math.round(total);
                } else if (isPercentageColumn(col)) {
                    let finalVal: string | number = '';
                    if (col === 'taux_marge') {
                        const totalMtVente = exportResults.reduce((sum: number, r: unknown) => sum + (Number((r as Record<string, unknown>)['mt_vente']) || 0), 0);
                        const totalMarge   = exportResults.reduce((sum: number, r: unknown) => sum + (Number((r as Record<string, unknown>)['marge']) || 0), 0);
                        if (totalMtVente > 0) {
                            finalVal = ((totalMarge / totalMtVente) * 100).toFixed(1) + docT('reports:footer_pct_global');
                        }
                    }
                    if (!finalVal) {
                        const total = exportResults.reduce((sum: number, r: unknown) => sum + (Number((r as Record<string, unknown>)[col]) || 0), 0);
                        const avg = exportResults.length > 0 ? (total / exportResults.length) : 0;
                        finalVal = avg.toFixed(1) + docT('reports:footer_pct_avg');
                    }
                    footerRow[header] = finalVal;
                } else {
                    footerRow[header] = '';
                }
            });
            data.push(footerRow);
        } else if (typeof results === 'object' && results !== null && !Array.isArray(results)) {
            Object.entries(results).forEach(([key, value]) => {
                const formattedKey = formatColumnHeader(key, docT);
                let formattedValue = '';
                if (typeof value === 'object' && value !== null) {
                    formattedValue = Object.entries(value).map(([k, v]) => `${k}: ${v}`).join(', ');
                } else {
                    formattedValue = String(value ?? '');
                }
                const row: Record<string, string | number | boolean> = {
                    [docT('reports:excel.indicator')]: formattedKey,
                    [docT('reports:excel.value')]: formattedValue,
                };
                data.push(row);
            });
        } else {
            gooeyToast.error(t('results.export_unsupported'));
            return;
        }

        const today = getTodayDate();
        const filename = `${selectedQuery.id}_${today}.xlsx`;
        exportToExcel(data, pharmacySettings, {
            sheetName: docT('reports:excel.sheet_name'),
            filename,
            title: docT(`reports:queries.${selectedQuery.id}.name`, { defaultValue: selectedQuery.name }),
        });
        gooeyToast.success(t('results.export_success', { filename }));
    }, [results, pagination, selectedQuery, t, docT, params, pharmacySettings, getTodayDate, extractPath]);

    useEffect(() => {
        const reportId = searchParams.get('report');
        if (reportId && !selectedQuery) {
            const query = QUERIES.find(q => q.id === reportId);
            if (query) {
                handleSelectQuery(query);
            }
        }
    }, [searchParams, handleSelectQuery, selectedQuery]);

    return {
        state: {
            selectedQuery,
            params,
            results,
            pagination,
            loading,
            error,
            clientSearch,
            filteredClients,
            showClientDropdown,
            selectedClientName,
            supplierSearch,
            filteredSuppliers,
            showSupplierDropdown,
            selectedSupplierName,
            userSearch,
            filteredUsers,
            showUserDropdown,
            selectedUserName,
            familleSearch,
            filteredFamilles,
            showFamilleDropdown,
            selectedFamilleName,
            presets
        },
        actions: {
            handleSelectQuery,
            setParams,
            executeQuery,
            handlePageChange,
            downloadExcel,
            clientActions: {
                setQuery: setClientSearch,
                setShowDropdown: setShowClientDropdown,
                setSelectedName: setSelectedClientName
            },
            supplierActions: {
                setQuery: setSupplierSearch,
                setShowDropdown: setShowSupplierDropdown,
                setSelectedName: setSelectedSupplierName
            },
            userActions: {
                setQuery: setUserSearch,
                setShowDropdown: setShowUserDropdown,
                setSelectedName: setSelectedUserName
            },
            familleActions: {
                setQuery: setFamilleSearch,
                setShowDropdown: setShowFamilleDropdown,
                setSelectedName: setSelectedFamilleName
            },
            presets: {
                save: savePreset,
                delete: deletePreset,
                apply: applyPreset
            },
            safeDate
        }
    };
}
