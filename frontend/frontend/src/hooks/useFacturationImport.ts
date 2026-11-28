import { useCallback } from 'react'
import type { TFunction } from 'i18next'
import api from '../services/api'
import { gooeyToast } from 'goey-toast'
import type { ProduitModel } from '../types'

export interface UseFacturationImportOptions {
    cart: {
        bulkAddProduits: (items: { product: ProduitModel; quantity: number; discountPercent: string }[]) => void
    }
    apiBaseUrl: string
    t: TFunction
}

export function useFacturationImport({ cart, t }: UseFacturationImportOptions) {
    // Pack Addition
    const addPackToFacture = useCallback(async (pack: {
        pack_items?: { product: number; quantity: number }[];
        value?: string | number;
        name?: string;
    }) => {
        if (!pack.pack_items || pack.pack_items.length === 0) {
            gooeyToast.error(t('facturation:messages.pack_empty'))
            return
        }
        const toastId = gooeyToast.info(t('facturation:messages.adding_pack'), { duration: Infinity })
        try {
            const ids = pack.pack_items.map((item: { product: number; quantity: number }) => item.product)
            const { data: products } = await api.post<ProduitModel[]>('produits/bulk-detail/', { ids })
            const productMap = new Map(products.map((p) => [p.id, p]))
            const items = pack.pack_items
                .map((item: { product: number; quantity: number }) => {
                    const product = productMap.get(item.product)
                    return product ? { product, quantity: item.quantity } : null
                })
                .filter((i): i is { product: ProduitModel, quantity: number } => i !== null)

            if (items.length === 0) {
                gooeyToast.error(t('facturation:messages.pack_items_error'), { id: toastId })
                return
            }
            const totalNormalPrice = items.reduce((sum, item) => sum + (Number(item.product.selling_price) * item.quantity), 0)
            const packPrice = Number(pack.value)
            const ratio = totalNormalPrice > 0 ? packPrice / totalNormalPrice : 1

            const itemsToBulkAdd = items.map(({ product, quantity }) => {
                return {
                    product,
                    quantity,
                    discountPercent: ratio < 1 ? (Math.round((1 - ratio) * 10000) / 100).toFixed(0) : '0'
                }
            })
            cart.bulkAddProduits(itemsToBulkAdd)
            gooeyToast.success(t('facturation:messages.pack_added', { name: pack.name }), { id: toastId })
        } catch {
            gooeyToast.error(t('facturation:messages.pack_error'), { id: toastId })
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cart.bulkAddProduits, t])

    // CSV Import
    const handleCsvImport = useCallback(async (file: File) => {
        const toastId = gooeyToast.info(t('facturation:messages.csv_loading'), { duration: Infinity });
        try {
            const text = await file.text();
            const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
            if (lines.length === 0) {
                gooeyToast.error(t('facturation:messages.csv_empty_file'), { id: toastId });
                return;
            }
            const params: { identifiers: string[], quantities: Record<string, number> } = {
                identifiers: [],
                quantities: {}
            };
            for (let i = 0; i < lines.length; i++) {
                const parts = lines[i].split(/[,;]/).map(s => s.trim());
                if (parts.length >= 2) {
                    const identifier = parts[0];
                    if (identifier.toLowerCase() === 'cip' || identifier.toLowerCase() === 'id') continue;
                    const quantity = parseInt(parts[1], 10);
                    if (identifier && !isNaN(quantity) && quantity > 0) {
                        params.identifiers.push(identifier);
                        params.quantities[identifier] = quantity;
                    }
                }
            }
            if (params.identifiers.length === 0) {
                gooeyToast.error(t('facturation:messages.csv_no_valid_data'), { id: toastId });
                return;
            }
            type MatchedProduit = ProduitModel & { _matched_identifier?: string };
            let fetchedProducts: ProduitModel[] = [];
            try {
                const res = await api.post<ProduitModel[]>('produits/bulk_search/', { identifiers: params.identifiers });
                fetchedProducts = res.data;
            } catch {
                const productPromises = params.identifiers.map(async (ident) => {
                    try {
                        const res = await api.get<{ results?: ProduitModel[] } | ProduitModel[]>('produits/', { params: { search: ident } });
                        const results = Array.isArray(res.data) ? res.data : (res.data.results || []);
                        if (results && results.length > 0) {
                            const match = results.find((p: ProduitModel) => p.cip1 === ident || String(p.id) === ident) || results[0];
                            return { identifier: ident, product: match };
                        }
                    } catch { return null; }
                    return null;
                });
                const results = await Promise.all(productPromises);
                const items = results.filter(i => i !== null) as { identifier: string; product: ProduitModel }[];
                fetchedProducts = items.map(i => {
                    (i.product as MatchedProduit)._matched_identifier = i.identifier;
                    return i.product;
                });
            }
            if (fetchedProducts.length === 0) {
                gooeyToast.error(t('facturation:messages.csv_no_matching_products'), { id: toastId });
                return;
            }
            const itemsToBulkAdd = fetchedProducts.map(product => {
                const identifier = (product as MatchedProduit)._matched_identifier || product.cip1 || String(product.id);
                const qty = params.quantities[identifier] || 1;
                return {
                    product,
                    quantity: qty,
                    discountPercent: '0'
                }
            });
            cart.bulkAddProduits(itemsToBulkAdd);
            gooeyToast.success(t('facturation:messages.csv_import_success', { count: itemsToBulkAdd.length }), { id: toastId });
        } catch {
            gooeyToast.error(t('facturation:messages.csv_read_error'), { id: toastId });
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cart.bulkAddProduits])

    return {
        addPackToFacture,
        handleCsvImport
    }
}
