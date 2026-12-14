import React, { useState, useEffect, useMemo, useRef } from 'react';
import api from '../../services/api';
import { 
  Sparkles, Pencil, Trash2, Plus, 
  Search, Package, LayoutGrid, Printer,
  Download, Loader2, Merge, MoreHorizontal, ChevronRight
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../shadcn/dropdown-menu';
import { useTranslation } from 'react-i18next';
import { Input } from '../shadcn/input';
import { Textarea } from '../shadcn/textarea';
import { gooeyToast } from 'goey-toast';
import { useConfirm } from '../../hooks/useConfirm';
import { formatCurrency, normalizeNumberInput } from '../../utils/formatters';
import PremiumModal from './PremiumModal';
import SmartOrganizerModal from './SmartOrganizerModal';
import { EmptyState } from '../ui/EmptyState';
import { Skeleton } from '../shadcn/skeleton';
import SkeletonTable from '../ui/SkeletonTable';
import { logger } from '../../utils/logger'
import { generateUUID } from '../../utils/uuid'


interface Category {
  id: number;
  name?: string; // Rayon uses 'name'
  nom?: string;  // Forme/Groupe use 'nom'
  description?: string;
  code?: string;
  ordre?: number;
  parent?: number | null;
  parent_name?: string | null;
  produits_count?: number;
  produits_count_total?: number;
  children?: Category[];
}

interface Product {
  id: number;
  name: string;
  cip1: string;
  stock: number;
  stock_alert: number;
  selling_price: string;
  description?: string;
  rayon?: number | null;
  rayon_name?: string | null;
  rayon_path?: string | null;
  forme?: number | null;
  forme_nom?: string | null;
  groupe?: number | null;
  groupe_nom?: string | null;
}

interface CategoryManagerProps {
  type: 'rayon' | 'forme' | 'groupe';
  title: string;
  icon: React.ReactNode;
  apiPath: string;
  hasHierarchy?: boolean;
  hasDescription?: boolean;
}

const getCategoryName = (category: Category) => category.name || category.nom || '';

export default function CategoryManager({ 
  type, 
  title, 
  icon, 
  apiPath, 
  hasHierarchy = false,
  hasDescription = true 
}: CategoryManagerProps) {
  const { t } = useTranslation(['stock', 'common']);
  const confirm = useConfirm();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  
  // Products state
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  
  // Modal states
  const [categorySearch, setCategorySearch] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [entries, setEntries] = useState<Array<{ id: string; name: string; code: string; description: string; parent: string }>>([{ id: generateUUID(), name: '', code: '', description: '', parent: '' }]);
  
  const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const [isOrganizerOpen, setIsOrganizerOpen] = useState(false);
  const [organizerTarget, setOrganizerTarget] = useState<{id: number, name: string} | null>(null);

  // Suppression avec produits : proposer un rangement de remplacement
  const [deleteMoveCategory, setDeleteMoveCategory] = useState<Category | null>(null);
  const [moveDestination, setMoveDestination] = useState('');
  const [movingBusy, setMovingBusy] = useState(false);

  // Merge state
  const [mergeSource, setMergeSource] = useState<Category | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [mergeTargetSearch, setMergeTargetSearch] = useState('');
  const [mergeProductCount, setMergeProductCount] = useState<number | null>(null);
  const [merging, setMerging] = useState(false);

  // Count display
  const [totalCount, setTotalCount] = useState(0);

  // Printing state (Rayon only)
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printTarget, setPrintTarget] = useState<{id: number, name: string} | null>(null);
  const [excludeZeroStock, setExcludeZeroStock] = useState(false);


  const fetchCategories = async () => {
    try {
      setLoading(true);
      const res = await api.get(apiPath.replace(/^\/api\//, ''));
      const data = res.data.results || res.data;
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      logger.error(`Error fetching ${type}s:`, err);
      gooeyToast.error(t('stock:organisation.category_manager.load_error', { type }));
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async (catId: number) => {
    try {
      setProductsLoading(true);
      // Rayons : les produits des sous-rayons remontent aussi dans la vue du parent
      const childrenParam = type === 'rayon' ? '&include_children=1' : '';
      const res = await api.get(`produits/?${type}=${catId}${childrenParam}&page_size=9999`);
      
      const data = res.data.results || res.data;
      setProducts(Array.isArray(data) ? data : []);
      
      if (res.data.count !== undefined) {
        setTotalCount(res.data.count);
      } else {
        setTotalCount(Array.isArray(data) ? data.length : 0);
      }
    } catch (err) {
      logger.error("Error fetching products:", err);
      gooeyToast.error(t('common:messages.load_error', { defaultValue: "Erreur lors du chargement des produits" }));
    } finally {
      setProductsLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, apiPath]);

  useEffect(() => {
    if (selectedCategory) {
      fetchProducts(selectedCategory.id);
    } else {
      setProducts([]);
      setTotalCount(0);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory]);

  useEffect(() => {
    if (isModalOpen && !editingCategory) {
      setEntries([{ id: generateUUID(), name: '', code: '', description: '', parent: '' }]);
    }
  }, [isModalOpen, editingCategory]);

  const handleExportExcel = async () => {
    if (!selectedCategory) return;
    try {
      const childrenParam = type === 'rayon' ? '&include_children=1' : '';
      const response = await api.get(`produits/export_csv/?${type}=${selectedCategory.id}${childrenParam}`, {
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { type: 'text/csv' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      
      const filename = `export_${type}_${getCategoryName(selectedCategory).replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`;
      
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
      
      gooeyToast.success(t('common:export_success'));
    } catch (err) {
      logger.error("Export error:", err);
      gooeyToast.error(t('common:export_error'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const basePath = apiPath.replace(/^\/api\//, '');

    setSaving(true);
    try {
      if (editingCategory) {
        // Single edit
        const entry = entries[0];
        if (entry.parent) validEntriesForExpand.current = [parseInt(entry.parent)];
        const payload: Record<string, unknown> = {};
        if (type === 'rayon') {
          payload.name = entry.name;
          payload.code = entry.code;
          payload.parent = entry.parent ? parseInt(entry.parent) : null;
        } else {
          payload.nom = entry.name;
          payload.description = entry.description;
        }
        const { data: updatedCat } = await api.put(`${basePath}${editingCategory.id}/`, payload);
        setCategories(prev => prev.map(c => c.id === updatedCat.id ? updatedCat : c));
        if (selectedCategory?.id === updatedCat.id) setSelectedCategory(updatedCat);
        gooeyToast.success(t('stock:organisation.category_manager.success_save', { type: title }));
      } else {
        // Bulk create: filter out empty names
        const validEntries = entries.filter(en => en.name.trim() !== '');
        if (validEntries.length === 0) return;
        validEntriesForExpand.current = validEntries.filter(en => en.parent).map(en => parseInt(en.parent));

        const results = await Promise.all(
          validEntries.map(async (entry) => {
            const payload: Record<string, unknown> = {};
            if (type === 'rayon') {
              payload.name = entry.name;
              payload.code = entry.code;
              payload.parent = entry.parent ? parseInt(entry.parent) : null;
            } else {
              payload.nom = entry.name;
              payload.description = entry.description;
            }
            try {
              const { data: newCat } = await api.post(basePath, payload);
              return { cat: newCat as Category, error: false };
            } catch {
              return { cat: null as Category | null, error: true };
            }
          }),
        );
        const createdCats: Category[] = results.filter((r): r is { cat: Category; error: false } => r.cat !== null).map((r) => r.cat);
        const errorCount = results.filter((r) => r.error).length;

        if (createdCats.length > 0) {
          setCategories(prev => [...prev, ...createdCats].slice().sort((a, b) => {
            const nameA = a.name || a.nom || '';
            const nameB = b.name || b.nom || '';
            return nameA.localeCompare(nameB);
          }));
          const msgKey = createdCats.length > 1
            ? t('stock:organisation.category_manager.bulk_create_success', { count: createdCats.length, type: title })
            : t('stock:organisation.category_manager.success_save', { type: title });
          gooeyToast.success(msgKey);
        }
        if (errorCount > 0) {
          gooeyToast.error(t('stock:organisation.category_manager.bulk_create_error', { count: errorCount }));
        }
      }
      setEntries([{ id: generateUUID(), name: '', code: '', description: '', parent: '' }]);
      setIsModalOpen(false);
      // Déplie les parents concernés pour révéler les sous-rayons créés
      const usedParents = validEntriesForExpand.current;
      if (usedParents.length > 0) {
        setExpandedIds(prev => new Set([...prev, ...usedParents]));
        usedParents.length = 0;
      }
    } catch {
      gooeyToast.error(t('common:messages.error_saving'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    // Un parent supprimé : ses sous-rayons remontent à la racine (SET_NULL) — avertir.
    const childCount = categories.filter(c => c.parent === id).length;
    const confirmed = await confirm({
      title: t('stock:organisation.category_manager.delete_confirm_title'),
      message: childCount > 0
        ? t('stock:organisation.category_manager.trash_confirm_children_msg', { name, count: childCount })
        : t('stock:organisation.category_manager.trash_confirm_msg', { name }),
      variant: 'danger',
      confirmText: t('products:category.move_to_trash')
    });
    if (!confirmed) return;

    // Catégorie contenant des produits → proposer de les déplacer avant suppression
    const cat = flatCategories(categories).find(c => c.id === id);
    if (cat && (cat.produits_count ?? 0) > 0) {
      setMoveDestination('');
      setDeleteMoveCategory(cat);
      return;
    }

    performDelete(id, name);
  };

  const performDelete = async (id: number, name: string) => {
    const originalCategories = categories;
    const originalSelectedCategory = selectedCategory;
    const originalTotalCount = totalCount;
    setCategories(prev => prev.filter(c => c.id !== id));
    setTotalCount(prev => Math.max(0, prev - 1));
    if (selectedCategory?.id === id) setSelectedCategory(null);

    try {
      await api.delete(`${apiPath.replace(/^\/api\//, '')}${id}/`);
      gooeyToast.success(t('stock:organisation.category_manager.trash_success', { name }));
      fetchCategories();
    } catch {
      setCategories(originalCategories);
      setTotalCount(originalTotalCount);
      setSelectedCategory(originalSelectedCategory);
      gooeyToast.error(t('common:messages.error_deleting'));
    }
  };

  // Liste aplatie des catégories (rayons à sous-niveaux inclus)
  const flatCategories = (cats: Category[]): Category[] =>
    cats.flatMap(c => [c, ...(c.children ? flatCategories(c.children) : [])]);

  // Confirme la suppression avec déplacement optionnel des produits
  const handleConfirmDeleteMove = async () => {
    const cat = deleteMoveCategory;
    if (!cat) return;
    const name = getCategoryName(cat);
    setMovingBusy(true);
    try {
      if (moveDestination) {
        const res = await api.get('produits/', { params: { [type]: cat.id, page_size: 9999 } });
        const items = res.data.results || res.data;
        const ids = items.map((p: Product) => p.id);
        if (ids.length > 0) {
          await api.post('produits/bulk-categorize/', {
            ids,
            category_type: type,
            category_id: Number(moveDestination),
          });
        }
      }
      setDeleteMoveCategory(null);
      await performDelete(cat.id, name);
    } catch (err) {
      logger.error("Error moving products before delete:", err);
      gooeyToast.error(t('stock:organisation.category_manager.delete_move_error'));
    } finally {
      setMovingBusy(false);
    }
  };

  const handleDeleteAll = async () => {
    if (categories.length === 0) {
      gooeyToast.error(t('stock:organisation.category_manager.delete_all_empty', { type }));
      return;
    }

    const confirmed = await confirm({
      title: t('stock:organisation.category_manager.delete_all_confirm_title'),
      message: t('stock:organisation.category_manager.delete_all_confirm_msg', { type, count: categories.length }),
      variant: 'danger',
      confirmText: t('stock:organisation.category_manager.delete_all_confirm_btn')
    });
    if (!confirmed) return;

    const basePath = apiPath.replace(/^\/api\//, '');
    const originalCategories = categories;
    const originalTotalCount = totalCount;
    const originalSelectedCategory = selectedCategory;
    setCategories([]);
    setTotalCount(0);
    setSelectedCategory(null);

    let successCount = 0;
    let errorCount = 0;

    const deleteResults = await Promise.all(
      originalCategories.map(async (cat) => {
        try {
          await api.delete(`${basePath}${cat.id}/`);
          return true;
        } catch {
          return false;
        }
      }),
    );
    successCount = deleteResults.filter(Boolean).length;
    errorCount = deleteResults.filter((r) => !r).length;

    if (errorCount > 0) {
      setCategories(originalCategories);
      setTotalCount(originalTotalCount);
      setSelectedCategory(originalSelectedCategory);
      gooeyToast.error(t('stock:organisation.category_manager.delete_all_error'));
      return;
    }

    if (successCount > 0) {
      gooeyToast.success(t('stock:organisation.category_manager.delete_all_success', { count: successCount, type }));
    }

    fetchCategories();
  };

  const openPrintModal = (id: number, name: string) => {
    setPrintTarget({ id, name });
    setExcludeZeroStock(false);
    setIsPrintModalOpen(true);
  };

  const handleConfirmPrint = async () => {
    if (!printTarget) return;
    // Rayons : route front /app/printing (JSON print-data + template navigateur)
    // — pas de 401, aperçu avant impression, choix du format papier.
    if (printTarget.id !== -1) {
      const stockDisplay = excludeZeroStock ? 'NON_ZERO' : 'MACHINE';
      window.open(
        `/app/printing/0?type=INVENTAIRE&group_by=RAYON&filter_id=${printTarget.id}&stock_display=${stockDisplay}`,
        '_blank', 'noopener,noreferrer'
      );
      setIsPrintModalOpen(false);
      return;
    }
    // « Sans rayon » : pas exprimable côté etat-inventaire → fetch authentifié
    // en blob (un window.open direct renvoie 401, le token n'est pas envoyé).
    try {
      const res = await api.get('rayons/imprimer_sans_rayon/', {
        params: { exclude_zero: excludeZeroStock },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      logger.error("Error printing stock report:", err);
      gooeyToast.error(t('common:messages.load_error', { defaultValue: "Erreur lors de l'impression" }));
    } finally {
      setIsPrintModalOpen(false);
    }
  };

  const handleSearchProducts = async (term: string) => {
    setProductSearchTerm(term);
    if (term.length < 2) {
      setSearchResults([]);
      return;
    }

    try {
      setIsSearching(true);
      const res = await api.get(`produits/?search=${term}`);
      setSearchResults(res.data.results || res.data);
    } catch (err) {
      logger.error("Search error:", err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddProduct = async (product: Product) => {
    if (!selectedCategory) return;

    const currentCatId = product[type];
    if (currentCatId === selectedCategory.id) {
      gooeyToast.info(t('stock:organisation.category_manager.already_in_category', { name: product.name, type }));
      setSearchResults(prev => prev.filter(p => p.id !== product.id));
      return;
    }
    if (currentCatId) {
      const fromName = type === 'rayon' ? product.rayon_name
        : type === 'forme' ? product.forme_nom
        : product.groupe_nom;
      const confirmed = await confirm({
        title: t('stock:organisation.category_manager.migration_confirm_title'),
        message: t('stock:organisation.category_manager.migration_confirm_msg', {
          name: product.name,
          from: fromName || '?',
          to: getCategoryName(selectedCategory),
          type
        }),
        variant: 'warning',
        confirmText: t('stock:organisation.category_manager.migration_confirm_btn')
      });
      if (!confirmed) return;
    }

    try {
      const payload: Record<string, unknown> = {};
      payload[type] = selectedCategory.id;

      const { data: updatedProduct } = await api.patch(`produits/${product.id}/`, payload);
      gooeyToast.success(t('stock:organisation.category_manager.product_added', { name: product.name, type }));
      
      // Update local products list
      setProducts(prev => [...prev, updatedProduct].slice().sort((a, b) => a.name.localeCompare(b.name)));
      setTotalCount(prev => prev + 1);
      
      // Remove from search results to avoid double add
      setSearchResults(prev => prev.filter(p => p.id !== product.id));
    } catch {
      gooeyToast.error(t('common:messages.error_update'));
    }
  };

  const handleRemoveProduct = async (product: Product) => {
    const confirmed = await confirm({
      title: t('stock:organisation.category_manager.remove_product_title'),
      message: t('stock:organisation.category_manager.remove_product_msg', { name: product.name, type }),
    });
    if (!confirmed) return;

    try {
      const payload: Record<string, unknown> = {};
      payload[type] = null;

      await api.patch(`produits/${product.id}/`, payload);
      gooeyToast.success(t('stock:organisation.category_manager.product_removed'));
      setProducts(prev => prev.filter(p => p.id !== product.id));
      setTotalCount(prev => Math.max(0, prev - 1));
    } catch {
      gooeyToast.error(t('common:messages.error_deleting'));
    }
  };

  const openMergeModal = async (cat: Category) => {
    setMergeSource(cat);
    setMergeTargetId('');
    setMergeTargetSearch('');
    setMergeProductCount(null);
    try {
      const res = await api.get(`produits/?${type}=${cat.id}&page_size=1`);
      setMergeProductCount(res.data.count ?? (res.data.results || res.data).length);
    } catch {
      setMergeProductCount(0);
    }
  };

  // Targets eligible for merge: all categories except the source and its descendants (cycle)
  const mergeTargets = useMemo(() => {
    if (!mergeSource) return [];
    const excluded = new Set<number>([mergeSource.id]);
    let frontier = [mergeSource.id];
    while (frontier.length > 0) {
      const next = categories
        .filter(c => c.parent != null && frontier.includes(c.parent))
        .map(c => c.id)
        .filter(id => !excluded.has(id));
      next.forEach(id => excluded.add(id));
      frontier = next;
    }
    return categories.filter(c => !excluded.has(c.id));
  }, [mergeSource, categories]);

  const mergeChildrenCount = mergeSource
    ? categories.filter(c => c.parent === mergeSource.id).length
    : 0;

  const handleMerge = async () => {
    if (!mergeSource || !mergeTargetId) return;
    const target = categories.find(c => c.id === parseInt(mergeTargetId));
    if (!target) return;

    setMerging(true);
    try {
      await api.post(`${apiPath.replace(/^\/api\//, '')}${mergeSource.id}/merge/`, { target_id: target.id });
      gooeyToast.success(t('stock:organisation.category_manager.merge_success', {
        source: getCategoryName(mergeSource),
        target: getCategoryName(target)
      }));
      const wasSelected = selectedCategory?.id === mergeSource.id;
      setMergeSource(null);
      if (wasSelected) setSelectedCategory(target);
      fetchCategories();
    } catch {
      gooeyToast.error(t('stock:organisation.category_manager.merge_error'));
    } finally {
      setMerging(false);
    }
  };

  // Drag & drop : réordonner les rayons (ordre physique en officine).
  // Uniquement entre éléments de même fratrie (racines entre elles,
  // sous-rayons d'un même parent entre eux).
  const [dragId, setDragId] = useState<number | null>(null);
  const [dropTargetId, setDropTargetId] = useState<number | null>(null);
  const dragCounter = useRef(0);
  const validEntriesForExpand = useRef<number[]>([]);

  // Arbre repliable façon sidebar : les sous-rayons sont masqués tant que
  // le parent n'est pas déplié (chevron). Replié par défaut.
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const toggleExpand = (id: number) => setExpandedIds(prev => {
    const s = new Set(prev);
    if (s.has(id)) s.delete(id); else s.add(id);
    return s;
  });

  const handleDrop = async (target: Category) => {
    const sourceId = dragId;
    setDragId(null);
    setDropTargetId(null);
    if (!hasHierarchy || sourceId == null || sourceId === target.id) return;
    const source = categories.find(c => c.id === sourceId);
    if (!source || (source.parent ?? null) !== (target.parent ?? null)) return;

    const siblings = categories
      .filter(c => (c.parent ?? null) === (target.parent ?? null))
      .sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0) || getCategoryName(a).localeCompare(getCategoryName(b)));
    const ids = siblings.map(c => c.id).filter(i => i !== sourceId);
    ids.splice(ids.indexOf(target.id), 0, sourceId);
    const updates = ids.map((id, idx) => ({ id, ordre: idx + 1 }));

    // Optimiste : applique les nouveaux ordres immédiatement
    setCategories(prev => prev.map(c => {
      const u = updates.find(u => u.id === c.id);
      return u ? { ...c, ordre: u.ordre } : c;
    }));
    try {
      await Promise.all(
        updates.map(u => api.patch(`${apiPath.replace(/^\/api\//, '')}${u.id}/`, { ordre: u.ordre }))
      );
    } catch {
      gooeyToast.error(t('common:messages.error_update'));
      fetchCategories();
    }
  };

  const dragProps = (cat: Category) => hasHierarchy ? {
    draggable: true,
    onDragStart: (e: React.DragEvent) => { setDragId(cat.id); e.dataTransfer.effectAllowed = 'move'; },
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setDropTargetId(cat.id); },
    onDragLeave: () => { dragCounter.current += 1; const n = dragCounter.current; setTimeout(() => { if (dragCounter.current === n) setDropTargetId(prev => prev === cat.id ? null : prev); }, 50); },
    onDrop: () => handleDrop(cat),
    onDragEnd: () => { setDragId(null); setDropTargetId(null); },
  } : {};

  // Rayon Specific Hierarchy (+ filtre de recherche)
  const hierarchy = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    const matches = (c: Category) => !q || getCategoryName(c).toLowerCase().includes(q);
    if (!hasHierarchy) return categories.filter(matches);
    const byOrdre = (a: Category, b: Category) =>
      (a.ordre ?? 0) - (b.ordre ?? 0) || getCategoryName(a).localeCompare(getCategoryName(b));
    const parents = categories.filter(c => !c.parent).sort(byOrdre);
    const children = categories.filter(c => c.parent).sort(byOrdre);
    return parents
      .map(p => ({
        ...p,
        children: children.filter(c => c.parent === p.id && (matches(p) || matches(c)))
      }))
      .filter(p => matches(p) || (p.children && p.children.length > 0));
  }, [categories, hasHierarchy, categorySearch]);

  // La liste produits d'un rayon parent agrège aussi les sous-rayons :
  // la colonne « Rayon » distingue alors la provenance de chaque produit.
  const showRayonColumn = type === 'rayon'
    && selectedCategory != null
    && categories.some(c => c.parent === selectedCategory.id);

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-0 gap-4">
      
      {/* Sidebar: Category List */}
      <div className="w-full lg:w-[30rem] flex flex-col bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 border-b border-slate-100 bg-gradient-to-br from-slate-50 to-transparent">
           <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                 <div className="p-2 bg-slate-100 rounded-xl text-slate-600">
                    {icon}
                 </div>
                 <h2 className="text-xl font-normal tracking-tight text-slate-800">
                    {type === 'rayon' ? t('stock:organisation.tabs.rayons') :
                     type === 'forme' ? t('stock:organisation.tabs.formes') :
                     t('stock:organisation.tabs.groupes')}
                 </h2>
              </div>
              <div className="flex gap-2">
                 {type === 'rayon' && (
                    <button
                      className="inline-flex items-center justify-center size-7 rounded-lg text-blue-500 hover:bg-blue-50 transition-colors"
                      onClick={() => openPrintModal(-1, t('stock:organisation.category_manager.no_rayon'))}
                      title={t('stock:organisation.category_manager.print_no_rayon_title')}
                      aria-label={t('stock:organisation.category_manager.print_no_rayon_title')}
                    >
                      <Printer size={16} />
                    </button>
                 )}
                 {categories.length > 0 && (
                   <button
                     className="inline-flex items-center justify-center size-7 rounded-lg text-red-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                     onClick={handleDeleteAll}
                     title={t('stock:organisation.category_manager.delete_all_btn', { type })}
                     aria-label={t('stock:organisation.category_manager.delete_all_btn', { type })}
                   >
                     <Trash2 size={16} />
                   </button>
                 )}
                 <button
                   className="inline-flex items-center justify-center size-8 bg-emerald-600 text-white rounded-full text-sm font-normal hover:bg-emerald-700 transition-colors shadow-sm"
                   onClick={() => {
                     setEditingCategory(null);
                     setEntries([{ id: generateUUID(), name: '', code: '', description: '', parent: '' }]);
                     setIsModalOpen(true);
                   }}
                   aria-label={t('stock:organisation.category_manager.new_title', { type })}
                 >
                   <Plus size={18} />
                 </button>
              </div>
           </div>
           <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-300" />
              <input
                type="text"
                placeholder={t('stock:organisation.category_manager.search', { type })}
                aria-label={t('stock:organisation.category_manager.search', { type })}
                value={categorySearch}
                onChange={e => setCategorySearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 h-8 text-sm font-medium text-slate-700 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
              />
           </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
           {loading ? (
              <div className="space-y-2">
                 {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-11 w-full rounded-xl" />
                 ))}
              </div>
           ) : hierarchy.length === 0 ? (
              <EmptyState compact title={t('stock:organisation.category_manager.no_items', { type })} className="p-8" />
           ) : (
              hierarchy.map((cat) => (
                <div key={cat.id} className="space-y-1">
                  <div
                    {...dragProps(cat)}
                    className={`w-full flex items-center justify-between rounded-xl transition-all group cursor-pointer ${
                      selectedCategory?.id === cat.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'hover:bg-slate-100 text-slate-700'
                    } ${dropTargetId === cat.id && dragId !== cat.id ? 'ring-2 ring-emerald-400' : ''} ${dragId === cat.id ? 'opacity-40' : ''}`}
                  >
                    {cat.children && cat.children.length > 0 ? (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); toggleExpand(cat.id); }}
                        aria-expanded={expandedIds.has(cat.id)}
                        aria-label={t('stock:organisation.category_manager.toggle_children')}
                        className={`shrink-0 self-stretch flex items-center pl-2 pr-0.5 ${selectedCategory?.id === cat.id ? 'text-white/80' : 'text-slate-400 hover:text-slate-600'}`}
                      >
                        <ChevronRight size={14} className={`transition-transform ${expandedIds.has(cat.id) ? 'rotate-90' : ''}`} />
                      </button>
                    ) : hasHierarchy ? <span className="w-[22px] shrink-0" /> : null}
                    <button
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className="flex-1 flex items-center gap-3 overflow-hidden p-3 text-left bg-transparent"
                      aria-pressed={selectedCategory?.id === cat.id}
                    >
                       <LayoutGrid size={16} className={selectedCategory?.id === cat.id ? 'text-white' : 'text-slate-400'} aria-hidden="true" />
                       <span className="font-medium truncate">{getCategoryName(cat)}</span>
                       {cat.code && (
                         <span className={`shrink-0 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-normal tracking-wider ${
                           selectedCategory?.id === cat.id ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-600 border border-amber-200'
                         }`}>
                           {cat.code}
                         </span>
                       )}
                    </button>
                    <div className={`flex gap-2 items-center pr-3 transition-opacity ${selectedCategory?.id === cat.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                       <span className={`inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded-md text-[10px] font-semibold tabular-nums ${
                         selectedCategory?.id === cat.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                       }`} title={t('stock:organisation.category_manager.count_total_tooltip')}>
                         {cat.produits_count_total ?? cat.produits_count ?? 0}
                       </span>
                       <DropdownMenu>
                         <DropdownMenuTrigger asChild>
                           <button
                             className={`inline-flex items-center justify-center size-7 rounded-md transition-colors cursor-pointer ${selectedCategory?.id === cat.id ? 'text-white/70 hover:bg-white/20' : 'text-slate-400 hover:bg-slate-200'}`}
                             aria-label={t('common:buttons.actions')}
                           >
                             <MoreHorizontal size={14} />
                           </button>
                         </DropdownMenuTrigger>
                         <DropdownMenuContent align="end" className="min-w-44">
                           {type === 'rayon' && !cat.parent && (
                             <DropdownMenuItem
                               className="gap-2 cursor-pointer"
                               onClick={() => {
                                 setEditingCategory(null);
                                 setEntries([{ id: generateUUID(), name: '', code: '', description: '', parent: cat.id.toString() }]);
                                 setIsModalOpen(true);
                               }}
                             >
                               <Plus size={14} className="text-emerald-500" />
                               {t('stock:organisation.category_manager.add_child_btn')}
                             </DropdownMenuItem>
                           )}
                           {type === 'rayon' && (
                             <DropdownMenuItem onClick={() => openPrintModal(cat.id, getCategoryName(cat))} className="gap-2 cursor-pointer">
                               <Printer size={14} className="text-blue-500" />
                               {t('stock:organisation.category_manager.print_stock_title')}
                             </DropdownMenuItem>
                           )}
                           <DropdownMenuItem onClick={() => { setOrganizerTarget({id: cat.id, name: getCategoryName(cat)}); setIsOrganizerOpen(true); }} className="gap-2 cursor-pointer">
                             <Sparkles size={14} className="text-purple-500" />
                             {t('stock:organisation.smart_organizer.title')}
                           </DropdownMenuItem>
                           <DropdownMenuItem onClick={() => openMergeModal(cat)} className="gap-2 cursor-pointer">
                             <Merge size={14} className="text-amber-500" />
                             {t('stock:organisation.category_manager.merge_btn')}
                           </DropdownMenuItem>
                           <DropdownMenuItem
                             className="gap-2 cursor-pointer"
                             onClick={() => {
                               setEditingCategory(cat);
                               setEntries([{
                                 id: generateUUID(),
                                 name: getCategoryName(cat),
                                 code: cat.code || '',
                                 description: cat.description || '',
                                 parent: cat.parent?.toString() || ''
                               }]);
                               setIsModalOpen(true);
                             }}
                           >
                             <Pencil size={14} className="text-slate-500" />
                             {t('stock:organisation.category_manager.edit_title', { type })}
                           </DropdownMenuItem>
                           <DropdownMenuSeparator />
                           <DropdownMenuItem onClick={() => handleDelete(cat.id, getCategoryName(cat))} className="gap-2 cursor-pointer text-red-600 focus:text-red-600">
                             <Trash2 size={14} />
                             {t('products:category.move_to_trash')}
                           </DropdownMenuItem>
                         </DropdownMenuContent>
                       </DropdownMenu>
                    </div>
                  </div>

                  {cat.children && cat.children.length > 0 && (expandedIds.has(cat.id) || categorySearch.trim() !== '') && (
                    <div className="pl-6 space-y-1 border-l-2 border-slate-100 ml-5 mt-1">
                      {cat.children.map((child) => (
                        <div
                          key={child.id}
                          {...dragProps(child)}
                          className={`w-full flex items-center justify-between rounded-xl transition-all group text-sm cursor-pointer ${
                            selectedCategory?.id === child.id
                            ? 'bg-emerald-50 text-emerald-700 font-normal'
                            : 'hover:bg-slate-100 text-slate-600'
                          } ${dropTargetId === child.id && dragId !== child.id ? 'ring-2 ring-emerald-400' : ''} ${dragId === child.id ? 'opacity-40' : ''}`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedCategory(child)}
                            className="flex-1 flex items-center min-w-0 p-2 text-left bg-transparent"
                            aria-pressed={selectedCategory?.id === child.id}
                          >
                            <span className="truncate">↳ {getCategoryName(child)}</span>
                            {child.code && (
                              <span className="shrink-0 inline-flex items-center px-1 py-0.5 rounded text-[10px] font-normal tracking-wider bg-amber-50 text-amber-600 border border-amber-200">
                                {child.code}
                              </span>
                            )}
                          </button>
                          <div className={`flex gap-2 items-center pr-2 ${selectedCategory?.id === child.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition-opacity`}>
                             <span className="inline-flex items-center justify-center min-w-5 h-4.5 px-1 rounded text-[10px] font-semibold tabular-nums bg-slate-100 text-slate-500" title={t('stock:organisation.category_manager.count_total_tooltip')}>
                               {child.produits_count_total ?? child.produits_count ?? 0}
                             </span>
                             <DropdownMenu>
                               <DropdownMenuTrigger asChild>
                                 <button
                                   className="inline-flex items-center justify-center size-6 rounded-md text-slate-400 hover:bg-slate-200 transition-colors cursor-pointer"
                                   aria-label={t('common:buttons.actions')}
                                 >
                                   <MoreHorizontal size={12} />
                                 </button>
                               </DropdownMenuTrigger>
                               <DropdownMenuContent align="end" className="min-w-44">
                                 {type === 'rayon' && (
                                   <DropdownMenuItem onClick={() => openPrintModal(child.id, getCategoryName(child))} className="gap-2 cursor-pointer">
                                     <Printer size={14} className="text-blue-500" />
                                     {t('stock:organisation.category_manager.print_stock_title')}
                                   </DropdownMenuItem>
                                 )}
                                 <DropdownMenuItem onClick={() => { setOrganizerTarget({id: child.id, name: getCategoryName(child)}); setIsOrganizerOpen(true); }} className="gap-2 cursor-pointer">
                                   <Sparkles size={14} className="text-purple-500" />
                                   {t('stock:organisation.smart_organizer.title')}
                                 </DropdownMenuItem>
                                 <DropdownMenuItem onClick={() => openMergeModal(child)} className="gap-2 cursor-pointer">
                                   <Merge size={14} className="text-amber-500" />
                                   {t('stock:organisation.category_manager.merge_btn')}
                                 </DropdownMenuItem>
                                 <DropdownMenuItem
                                   className="gap-2 cursor-pointer"
                                   onClick={() => {
                                     setEditingCategory(child);
                                     setEntries([{
                                       id: generateUUID(),
                                       name: getCategoryName(child),
                                       code: child.code || '',
                                       description: child.description || '',
                                       parent: child.parent?.toString() || ''
                                     }]);
                                     setIsModalOpen(true);
                                   }}
                                 >
                                   <Pencil size={14} className="text-slate-500" />
                                   {t('stock:organisation.category_manager.edit_title', { type })}
                                 </DropdownMenuItem>
                                 <DropdownMenuSeparator />
                                 <DropdownMenuItem onClick={() => handleDelete(child.id, getCategoryName(child))} className="gap-2 cursor-pointer text-red-600 focus:text-red-600">
                                   <Trash2 size={14} />
                                   {t('products:category.move_to_trash')}
                                 </DropdownMenuItem>
                               </DropdownMenuContent>
                             </DropdownMenu>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
           )}
        </div>
      </div>

      {/* Detail View: Products */}
      <div className="flex-1 flex flex-col bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
         {selectedCategory ? (
            <>
               <div className="p-6 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-transparent">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                     <div>
                        <div className="flex items-center gap-2 text-xs font-normal text-emerald-600 uppercase tracking-widest mb-1">
                           <LayoutGrid size={12} />
                           {t('stock:organisation.category_manager.details_title', { type })}
                        </div>
                        <h1 className="text-3xl font-normal text-slate-800">{getCategoryName(selectedCategory)}</h1>
                        {selectedCategory.description && (
                           <p className="mt-2 text-slate-500 max-w-2xl">{selectedCategory.description}</p>
                        )}
                        <div className="mt-2 flex flex-wrap gap-2">
                           {selectedCategory.parent_name && (
                              <div className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-normal border border-slate-200 text-slate-500">{t('stock:organisation.category_manager.parent_label')}: {selectedCategory.parent_name}</div>
                           )}
                           {selectedCategory.code && (
                              <div className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-normal tracking-wider bg-amber-50 text-amber-600 border border-amber-200">{t('stock:organisation.category_manager.code_label')}: {selectedCategory.code}</div>
                           )}
                        </div>
                     </div>
                     <div className="flex gap-2">
                        <button
                           onClick={handleExportExcel}
                           className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 text-sm font-normal hover:bg-emerald-100 transition-all"
                           title={t('common:export_csv_title')}
                        >
                           <Download size={18} />
                           {t('common:buttons.excel')}
                        </button>
                        <button
                          onClick={() => setIsAddProductModalOpen(true)}
                          className="inline-flex items-center gap-2 px-5 py-2 bg-emerald-600 text-white rounded-xl text-sm font-normal hover:bg-emerald-700 transition-colors shadow-sm"
                        >
                          <Plus size={18} />
                          {t('stock:organisation.category_manager.add_products_btn')}
                        </button>
                        <button
                          onClick={() => { setOrganizerTarget({id: selectedCategory.id, name: getCategoryName(selectedCategory)}); setIsOrganizerOpen(true); }}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-purple-200 bg-purple-50 text-purple-700 text-sm font-normal hover:bg-purple-100 transition-all"
                          title={t('stock:organisation.smart_organizer.title')}
                        >
                          <Sparkles size={18} />
                          {t('stock:organisation.smart_organizer.title')}
                        </button>
                        <button
                           onClick={() => openMergeModal(selectedCategory)}
                           className="inline-flex items-center justify-center size-9 text-amber-500 hover:bg-amber-50 rounded-xl transition-colors"
                           title={t('stock:organisation.category_manager.merge_btn')}
                           aria-label={t('stock:organisation.category_manager.merge_btn')}
                        >
                           <Merge size={18} />
                        </button>
                        <button
                           onClick={() => handleDelete(selectedCategory.id, getCategoryName(selectedCategory))}
                           className="inline-flex items-center justify-center size-9 text-slate-400 hover:bg-red-50 hover:text-red-500 rounded-xl transition-colors"
                           aria-label={t('products:category.move_to_trash')}
                        >
                           <Trash2 size={18} />
                        </button>
                     </div>
                  </div>
               </div>

               <div className="flex-1 overflow-auto p-4">
                  {productsLoading ? (
                     <SkeletonTable rows={6} columns={5} />
                  ) : products.length === 0 ? (
                     <EmptyState
                        className="h-64"
                        icon={<Package className="size-8" />}
                        title={t('stock:organisation.category_manager.no_items', { type: 'produit' })}
                        description={t('stock:organisation.category_manager.select_item_hint')}
                     />
                  ) : (
                     <div className="flex flex-col h-full border border-slate-200 rounded-2xl overflow-hidden bg-white">
                        <div className="overflow-y-auto flex-1">
                           <table className="w-full text-sm">
                              <thead className="bg-slate-50 sticky top-0 z-10">
                                 <tr className="border-b border-slate-200 text-left">
                                    <th className="px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500">{t('products:category.col_product')}</th>
                                    {showRayonColumn && (
                                       <th className="px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500 w-36">{t('products:category.col_rayon')}</th>
                                    )}
                                    <th className="px-3 py-2 whitespace-nowrap text-left text-xs font-normal uppercase tracking-wide text-slate-500 w-28">{t('products:category.col_cip')}</th>
                                    <th className="px-3 py-2 whitespace-nowrap text-center text-xs font-normal uppercase tracking-wide text-slate-500 w-20">{t('products:category.col_stock')}</th>
                                    <th className="px-3 py-2 whitespace-nowrap text-right text-xs font-normal uppercase tracking-wide text-slate-500 w-24">{t('products:category.col_price')}</th>
                                    <th className="px-3 py-2 whitespace-nowrap text-center text-xs font-normal uppercase tracking-wide text-slate-500 w-14">{t('products:category.col_action')}</th>
                                 </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                 {products.map(p => (
                                    <tr key={p.id} className="group hover:bg-slate-50 transition-colors">
                                       <td className="px-3 py-2">
                                          <div className="flex items-center gap-3">
                                             <div className="size-9 bg-white rounded-lg flex items-center justify-center border border-slate-100 shadow-sm">
                                                <Package size={16} className="text-slate-300" />
                                             </div>
                                             <div className="font-normal text-slate-800 truncate">{p.name}</div>
                                          </div>
                                       </td>
                                       {showRayonColumn && (
                                          <td className="px-3 py-2">
                                             <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-normal truncate max-w-40 ${
                                               p.rayon === selectedCategory?.id
                                                 ? 'bg-emerald-50 text-emerald-600'
                                                 : 'bg-sky-50 text-sky-600'
                                             }`}>
                                                {p.rayon_path || p.rayon_name || '—'}
                                             </span>
                                          </td>
                                       )}
                                       <td className="px-3 py-2 font-mono text-slate-400">{p.cip1}</td>
                                       <td className="px-3 py-2 text-center">
                                          <span className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md font-normal text-xs ${p.stock <= p.stock_alert ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-600'}`}>
                                             {p.stock}
                                          </span>
                                       </td>
                                       <td className="px-3 py-2 text-right font-normal text-slate-700">
                                          {formatCurrency(normalizeNumberInput(p.selling_price))}
                                       </td>
                                       <td className="px-3 py-2 text-center">
                                          <button
                                            onClick={() => handleRemoveProduct(p)}
                                            className="inline-flex items-center justify-center size-7 rounded-full text-slate-300 hover:bg-red-50 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                                            title={t('stock:organisation.category_manager.remove_product_title')}
                                            aria-label={t('stock:organisation.category_manager.remove_product_title')}
                                          >
                                             ✕
                                          </button>
                                       </td>
                                    </tr>
                                 ))}
                              </tbody>
                           </table>
                        </div>
                     </div>
                  )}
               </div>

                 {totalCount > 0 && (
                    <div className="p-3 border-t border-slate-100 bg-slate-50 flex items-center justify-center">
                       <div className="text-xs font-medium text-slate-400">
                          {totalCount} {t('common:items')}
                       </div>
                    </div>
                 )}
              </>
         ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-200">
               <div className="relative mb-8">
                  <div className="absolute inset-0 bg-emerald-100 blur-3xl rounded-full scale-150 animate-pulse"></div>
                  <LayoutGrid size={120} strokeWidth={1} className="relative text-slate-200" />
               </div>
               <h3 className="text-2xl font-normal mb-2 text-slate-400 tracking-tight">{t('stock:organisation.category_manager.select_item', { type })}</h3>
               <p className="text-sm font-medium text-slate-400">{t('stock:organisation.category_manager.select_item_hint')}</p>
            </div>
         )}
      </div>

      {/* MODAL: CREATE/EDIT */}
      <PremiumModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCategory
          ? t('stock:organisation.category_manager.edit_title', { type })
          : t('stock:organisation.category_manager.new_title', { type })}
        subtitle={editingCategory
          ? t('stock:organisation.category_manager.edit_subtitle')
          : t('stock:organisation.category_manager.new_subtitle', { type: title })}
        icon={editingCategory ? <Pencil className="size-5" /> : <Plus className="size-5" />}
      >
        <form onSubmit={handleSubmit} className="p-6 space-y-4" autoComplete="off">
           {entries.map((entry, idx) => (
              <div key={entry.id} className="space-y-3 p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                 <div className="flex items-center justify-between">
                    <label htmlFor={`cat-entry-name-${entry.id}`} className="block text-xs font-normal uppercase tracking-wider text-slate-400">
                       {t('stock:organisation.category_manager.name_label', { type })}
                       {!editingCategory && entries.length > 1 && (
                         <span className="ml-1 text-slate-300 normal-case font-normal">#{idx + 1}</span>
                       )}
                    </label>
                    {!editingCategory && entries.length > 1 && (
                       <button
                         type="button"
                         className="inline-flex items-center justify-center size-6 rounded-md text-slate-300 hover:bg-red-50 hover:text-red-500 transition-colors"
                         onClick={() => setEntries(prev => prev.filter((_, i) => i !== idx))}
                         title={t('stock:organisation.category_manager.remove_entry')}
                         aria-label={t('stock:organisation.category_manager.remove_entry')}
                       >
                         ✕
                       </button>
                    )}
                 </div>
                 <Input
                    id={`cat-entry-name-${entry.id}`}
                    type="text"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 h-12 text-sm font-medium text-slate-700 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    value={entry.name}
                    onChange={e => setEntries(prev => prev.map((en, i) => i === idx ? { ...en, name: e.target.value } : en))}
                    required={editingCategory ? true : idx === 0}
                    autoFocus={idx === 0}
                    autoComplete="off"
                 />

                 {type === 'rayon' && (
                    <div>
                       <label htmlFor={`cat-entry-code-${entry.id}`} className="block text-xs font-normal uppercase tracking-wider text-slate-400 mb-2">{t('stock:organisation.category_manager.code_label')}</label>
                       <Input
                         id={`cat-entry-code-${entry.id}`}
                         type="text"
                         className="w-full rounded-xl border border-slate-200 bg-white px-3 h-10 text-sm font-medium text-slate-700 uppercase focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                         value={entry.code}
                         onChange={e => setEntries(prev => prev.map((en, i) => i === idx ? { ...en, code: e.target.value } : en))}
                         placeholder={t('stock:organisation.category_manager.code_placeholder')}
                         maxLength={20}
                         autoComplete="off"
                       />
                    </div>
                 )}

                 {hasHierarchy && (
                    <div>
                       <label htmlFor={`cat-entry-parent-${entry.id}`} className="block text-xs font-normal uppercase tracking-wider text-slate-400 mb-2">{t('stock:organisation.category_manager.parent_label')}</label>
                       <select
                         id={`cat-entry-parent-${entry.id}`}
                         className="w-full rounded-xl border border-slate-200 bg-white h-12 px-3 text-sm font-medium text-slate-700 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                         value={entry.parent}
                         onChange={e => setEntries(prev => prev.map((en, i) => i === idx ? { ...en, parent: e.target.value } : en))}
                       >
                         <option value="">{t('stock:organisation.category_manager.parent_select_none')}</option>
                         {categories.flatMap(c => (!c.parent && c.id !== editingCategory?.id) ? [(
                           <option key={c.id} value={c.id.toString()}>{getCategoryName(c)}</option>
                         )] : [])}
                       </select>
                    </div>
                 )}

                 {hasDescription && (
                    <div>
                       <label htmlFor={`cat-entry-desc-${entry.id}`} className="block text-xs font-normal uppercase tracking-wider text-slate-400 mb-2">{t('stock:organisation.category_manager.description_label')}</label>
                       <Textarea
                         id={`cat-entry-desc-${entry.id}`}
                         className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm font-medium text-slate-700 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 resize-none"
                         value={entry.description}
                         onChange={e => setEntries(prev => prev.map((en, i) => i === idx ? { ...en, description: e.target.value } : en))}
                         rows={2}
                       />
                    </div>
                 )}
              </div>
           ))}

           {!editingCategory && (
              <button
                type="button"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-emerald-300 text-emerald-600 text-sm font-normal hover:bg-emerald-50 transition-colors w-full justify-center"
                onClick={() => setEntries(prev => [...prev, { id: generateUUID(), name: '', code: '', description: '', parent: '' }])}
              >
                 <Plus size={16} />
                 {t('stock:organisation.category_manager.add_another_entry', { type })}
              </button>
           )}

           <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button type="button" className="inline-flex items-center h-9 px-5 text-slate-600 hover:bg-slate-100 rounded-xl text-sm font-medium transition-colors" onClick={() => setIsModalOpen(false)}>{t('stock:organisation.category_manager.cancel')}</button>
              <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 h-9 px-8 bg-emerald-600 text-white rounded-xl text-sm font-normal hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                 {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                 {editingCategory
                   ? t('stock:organisation.category_manager.save')
                   : t('stock:organisation.category_manager.save_all', { count: entries.filter(e => e.name.trim()).length || entries.length })}
              </button>
           </div>
        </form>
      </PremiumModal>

      {/* MODAL: ADD PRODUCT */}
      <PremiumModal
        isOpen={isAddProductModalOpen}
        onClose={() => setIsAddProductModalOpen(false)}
        title={t('stock:organisation.category_manager.assoc_products_title')}
        subtitle={t('stock:organisation.category_manager.assoc_products_subtitle', { name: selectedCategory ? getCategoryName(selectedCategory) : '' })}
        maxWidth="max-w-4xl"
        icon={<Plus className="size-6" />}
      >
        <div className="p-6 flex flex-col h-[600px]">
           <div className="relative mb-6">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-slate-300" />
              <input
                type="text"
                placeholder={t('stock:organisation.category_manager.search_products_placeholder')}
                aria-label={t('stock:organisation.category_manager.search_products_placeholder')}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 pl-12 h-14 text-sm font-medium text-slate-700 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                value={productSearchTerm}
                onChange={e => handleSearchProducts(e.target.value)}
                autoFocus
              />
           </div>

           <div className="flex-1 overflow-auto bg-slate-50 rounded-2xl p-4 border border-slate-200">
               {isSearching ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                     {Array.from({ length: 4 }).map((_, i) => (
                        <Skeleton key={i} className="h-16 w-full rounded-xl" />
                     ))}
                  </div>
               ) : searchResults.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                     {searchResults.map(p => {
                        const currentCatId = p[type];
                        const currentName = type === 'rayon' ? p.rayon_name
                          : type === 'forme' ? p.forme_nom
                          : p.groupe_nom;
                        const alreadyHere = currentCatId === selectedCategory?.id;
                        return (
                        <div key={p.id} className="bg-white rounded-xl p-4 flex items-center justify-between shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
                           <div className="overflow-hidden">
                              <h5 className="font-normal truncate text-slate-800">{p.name}</h5>
                              <div className="flex items-center gap-2 min-w-0">
                                 <p className="text-xs text-slate-400 shrink-0">{p.cip1}</p>
                                 {!currentCatId ? (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-normal bg-slate-100 text-slate-400 truncate">
                                       {t('stock:organisation.category_manager.assignment_none')}
                                    </span>
                                 ) : alreadyHere ? (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-normal bg-emerald-50 text-emerald-600 truncate">
                                       {currentName}
                                    </span>
                                 ) : (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-normal bg-amber-50 text-amber-600 truncate" title={t('stock:organisation.category_manager.will_move_tooltip', { from: currentName })}>
                                       {currentName} · {t('stock:organisation.category_manager.will_move_tag')}
                                    </span>
                                 )}
                              </div>
                           </div>
                           <button
                             className="inline-flex items-center justify-center size-8 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors"
                             onClick={() => handleAddProduct(p)}
                             aria-label={`${t('common:add')} ${p.name}`}
                           >
                             <Plus size={16} />
                           </button>
                        </div>
                        );
                     })}
                  </div>
               ) : (
                  <EmptyState
                     className="h-full"
                     icon={<Search className="size-6" />}
                     title={<span className="italic font-normal">{productSearchTerm.length < 2 ? t('common:messages.hint_min_char') : t('common:no_results_found')}</span>}
                  />
               )}
           </div>

           <div className="mt-6 flex justify-end">
              <button className="inline-flex items-center h-9 px-8 text-slate-600 hover:bg-slate-100 rounded-xl text-sm font-medium transition-colors" onClick={() => setIsAddProductModalOpen(false)}>{t('common:buttons.done')}</button>
           </div>
        </div>
      </PremiumModal>

      {/* Smart Organizer Modal */}
      {organizerTarget && (
        <SmartOrganizerModal
          isOpen={isOrganizerOpen}
          onClose={() => setIsOrganizerOpen(false)}
          targetCategory={{
            type: type,
            id: organizerTarget.id,
            name: organizerTarget.name
          }}
          onSuccess={() => {
            fetchCategories();
            if (selectedCategory?.id === organizerTarget.id) fetchProducts(selectedCategory.id);
          }}
        />
      )}

      {/* MODAL: suppression avec produits → déplacement optionnel */}
      <PremiumModal
        isOpen={!!deleteMoveCategory}
        onClose={() => !movingBusy && setDeleteMoveCategory(null)}
        title={t('stock:organisation.category_manager.delete_move_title')}
        icon={<Trash2 className="size-6 text-red-500" />}
        maxWidth="max-w-md"
      >
        <div className="p-6 space-y-5">
          {deleteMoveCategory && (
            <>
              <p className="text-sm text-slate-600">
                {t('stock:organisation.category_manager.delete_move_msg', {
                  name: getCategoryName(deleteMoveCategory),
                  count: deleteMoveCategory.produits_count ?? 0,
                  type,
                })}
              </p>
              <div>
                <label htmlFor="delete-move-destination" className="block text-xs font-normal uppercase tracking-wider text-slate-400 mb-2">
                  {t('stock:organisation.category_manager.delete_move_destination', { type })}
                </label>
                <select
                  id="delete-move-destination"
                  className="w-full rounded-xl border border-slate-200 bg-white h-12 px-3 text-sm font-medium text-slate-700 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                  value={moveDestination}
                  onChange={e => setMoveDestination(e.target.value)}
                >
                  <option value="">{t('stock:organisation.category_manager.delete_move_leave')}</option>
                  {flatCategories(categories)
                    .filter(c => c.id !== deleteMoveCategory.id)
                    .map(c => (
                      <option key={c.id} value={c.id.toString()}>{getCategoryName(c)}</option>
                    ))}
                </select>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteMoveCategory(null)}
                  disabled={movingBusy}
                  className="inline-flex items-center h-9 px-5 text-slate-600 hover:bg-slate-100 rounded-xl text-sm font-medium transition-colors"
                >
                  {t('common:cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteMove}
                  disabled={movingBusy}
                  className="inline-flex items-center gap-2 h-9 px-6 bg-red-600 text-white rounded-xl text-sm font-normal hover:bg-red-700 transition-colors shadow-sm disabled:opacity-50"
                >
                  {movingBusy && <Loader2 className="size-4 animate-spin" />}
                  {t('stock:organisation.category_manager.delete_move_confirm')}
                </button>
              </div>
            </>
          )}
        </div>
      </PremiumModal>

      {/* MODAL: MERGE */}
      <PremiumModal
        isOpen={!!mergeSource}
        onClose={() => setMergeSource(null)}
        title={t('stock:organisation.category_manager.merge_title', { type })}
        subtitle={mergeSource ? t('stock:organisation.category_manager.merge_subtitle', { name: getCategoryName(mergeSource), type }) : ''}
        icon={<Merge className="size-5" />}
      >
        <div className="p-6 space-y-5">
           {/* Flux visuel : source → cible */}
           <div className="flex items-center gap-3">
              <div className="flex-1 min-w-0 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                 <LayoutGrid size={14} className="text-slate-400 shrink-0" />
                 <span className="text-sm font-normal text-slate-700 truncate">{mergeSource ? getCategoryName(mergeSource) : ''}</span>
                 <span className="ml-auto shrink-0 inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded-md text-[10px] font-semibold tabular-nums bg-slate-200 text-slate-600">
                    {mergeProductCount ?? '…'}
                 </span>
              </div>
              <Merge size={16} className="text-amber-500 shrink-0" />
              <div className={`flex-1 min-w-0 flex items-center gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                mergeTargetId ? 'border-amber-300 bg-amber-50' : 'border-dashed border-slate-300 bg-white'
              }`}>
                 <LayoutGrid size={14} className={mergeTargetId ? 'text-amber-500' : 'text-slate-300'} />
                 <span className={`text-sm font-normal truncate ${mergeTargetId ? 'text-amber-700' : 'text-slate-400'}`}>
                    {mergeTargetId ? getCategoryName(categories.find(c => c.id === parseInt(mergeTargetId))!) : t('stock:organisation.category_manager.merge_target_placeholder', { type })}
                 </span>
              </div>
           </div>

           <div>
              <label className="block text-xs font-normal uppercase tracking-wider text-slate-400 mb-2">
                 {t('stock:organisation.category_manager.merge_target_label')}
              </label>
              <div className="relative mb-2">
                 <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-300" />
                 <input
                   type="text"
                   placeholder={t('stock:organisation.category_manager.search', { type })}
                   value={mergeTargetSearch}
                   onChange={e => setMergeTargetSearch(e.target.value)}
                   className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 h-9 text-sm font-medium text-slate-700 focus:outline-none focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all"
                   autoFocus
                 />
              </div>
              <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                 {mergeTargets
                   .filter(c => getCategoryName(c).toLowerCase().includes(mergeTargetSearch.trim().toLowerCase()))
                   .map(c => (
                   <button
                     key={c.id}
                     type="button"
                     onClick={() => setMergeTargetId(c.id.toString())}
                     className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                       mergeTargetId === c.id.toString() ? 'bg-amber-50' : 'hover:bg-slate-50'
                     }`}
                   >
                     <span className={`inline-flex items-center justify-center size-4 rounded-full border-2 transition-colors ${
                       mergeTargetId === c.id.toString() ? 'border-amber-500 bg-amber-500' : 'border-slate-300 bg-white'
                     }`}>
                       {mergeTargetId === c.id.toString() && <span className="size-1.5 rounded-full bg-white" />}
                     </span>
                     <span className="flex-1 min-w-0 text-sm font-medium text-slate-700 truncate">
                        {c.parent_name ? <span className="text-slate-400 font-normal">{c.parent_name} › </span> : null}
                        {getCategoryName(c)}
                     </span>
                     <span className="inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded-md text-[10px] font-semibold tabular-nums bg-slate-100 text-slate-500">
                        {c.produits_count ?? 0}
                     </span>
                   </button>
                 ))}
                 {mergeTargets.filter(c => getCategoryName(c).toLowerCase().includes(mergeTargetSearch.trim().toLowerCase())).length === 0 && (
                   <p className="px-3 py-6 text-center text-sm text-slate-400 italic">{t('common:no_results_found')}</p>
                 )}
              </div>
           </div>

           <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 space-y-1.5">
              {mergeProductCount !== null && (
                <p className="text-sm text-amber-800 font-medium">
                   {t('stock:organisation.category_manager.merge_products_count', { count: mergeProductCount })}
                </p>
              )}
              {hasHierarchy && mergeChildrenCount > 0 && (
                <p className="text-sm text-amber-800 font-medium">
                   {t('stock:organisation.category_manager.merge_children_count', { count: mergeChildrenCount })}
                </p>
              )}
              {mergeSource && (
                <p className="text-sm text-amber-800 font-normal">
                   {t('stock:organisation.category_manager.merge_warning', { name: getCategoryName(mergeSource) })}
                </p>
              )}
           </div>

           <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button className="inline-flex items-center h-9 px-5 text-slate-600 hover:bg-slate-100 rounded-xl text-sm font-medium transition-colors" onClick={() => setMergeSource(null)}>{t('stock:organisation.category_manager.cancel')}</button>
              <button
                disabled={!mergeTargetId || merging}
                onClick={handleMerge}
                className="inline-flex items-center justify-center gap-2 h-9 px-8 bg-amber-600 text-white rounded-xl text-sm font-normal hover:bg-amber-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {merging && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                <Merge size={16} />
                {t('stock:organisation.category_manager.merge_confirm_btn')}
              </button>
           </div>
        </div>
      </PremiumModal>

      {/* Print Modal */}
      <PremiumModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        title={t('stock:organisation.category_manager.print_stock_title')}
        subtitle={printTarget?.name || ''}
        icon={<Printer className="h-5 w-5 text-blue-500" />}
      >
        <div className="p-6 space-y-6">
           <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100">
              <p className="text-sm text-blue-700">{t('stock:organisation.category_manager.print_help')}</p>
           </div>

           <div className="space-y-1.5">
              <label className="flex items-center gap-3 cursor-pointer">
                 <input
                   type="checkbox"
                   className="size-4 rounded border-slate-300 accent-blue-600 cursor-pointer"
                   checked={excludeZeroStock}
                   onChange={e => setExcludeZeroStock(e.target.checked)}
                 />
                 <span className="text-sm font-normal text-slate-500">{t('stock:organisation.category_manager.exclude_zero_stock')}</span>
              </label>
           </div>

           <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button className="inline-flex items-center h-9 px-5 text-slate-600 hover:bg-slate-100 rounded-xl text-sm font-medium transition-colors" onClick={() => setIsPrintModalOpen(false)}>{t('stock:organisation.category_manager.cancel')}</button>
              <button
                className="inline-flex items-center gap-2 h-9 px-8 bg-blue-600 text-white rounded-xl text-sm font-normal hover:bg-blue-700 transition-colors shadow-sm"
                onClick={handleConfirmPrint}
              >
                <Printer size={18} />
                {t('stock:organisation.category_manager.print_btn')}
              </button>
           </div>
        </div>
      </PremiumModal>
    </div>
  );
}
