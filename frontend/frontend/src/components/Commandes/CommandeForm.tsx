import React, { type RefObject, useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import type { Commande, Fournisseur, ProduitModel, CommandeProduit } from '../../types';
import { getProduitId } from '../../types/inventory';
import { useTranslation } from 'react-i18next';
import { gooeyToast } from 'goey-toast';
import { ArrowLeft, FileDown, FolderOpen, Plus, RotateCcw, Pause, Play, Check, Save, ScanLine, AlertTriangle, Send, Loader2, ChevronDown } from 'lucide-react';
import CommandeProductTable from './CommandeProductTable';
import { formatCurrency } from '../../utils/formatters';
import api from '../../services/api';
import { Button } from '../shadcn/button';
import { Input } from '../shadcn/input';
import { Checkbox } from '../shadcn/checkbox';
import { ProductSearch, type SearchResult } from '../common/ProductSearch';
import { cn } from '../../lib/utils';
import { usePharmacySettings } from '../../context/PharmacySettingsContext';
import { useDataMatrixScanner } from '../../hooks/useDataMatrixScanner';
import DataMatrixScanBar from './DataMatrixScanBar';
import { LoadingScreen } from '../common/LoadingScreen';

const ExportCommandeModal = lazy(() => import('./ExportCommandeModal'));
const DuplicateLotModal = lazy(() => import('./DuplicateLotModal'));

// Combobox fournisseur avec recherche (même pattern que le fournisseurSearch d'AvoirsForm).
// L'input reçoit la ref utilisée par le raccourci F4 (.focus()).
interface FournisseurComboboxProps {
    id?: string;
    inputRef: RefObject<HTMLInputElement | null>;
    value: string; // id du fournisseur sélectionné ('' = aucun)
    onChange: (id: string) => void;
    fournisseurs: Fournisseur[];
    disabled?: boolean;
    placeholder: string;
    noResultLabel: string;
}

function FournisseurCombobox({
    id,
    inputRef,
    value,
    onChange,
    fournisseurs,
    disabled,
    placeholder,
    noResultLabel,
}: FournisseurComboboxProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const containerRef = useRef<HTMLDivElement>(null);

    const selectedFournisseur = fournisseurs.find(f => String(f.id) === value);
    const filteredFournisseurs = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return fournisseurs;
        return fournisseurs.filter(f => f.name.toLowerCase().includes(q));
    }, [fournisseurs, query]);

    // Fermer la liste sur clic extérieur
    useEffect(() => {
        if (!open) return;
        const handleOutside = (e: MouseEvent) => {
            if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, [open]);

    const selectFournisseur = (f: Fournisseur) => {
        onChange(String(f.id));
        setQuery('');
        setOpen(false);
    };

    return (
        <div ref={containerRef} className="relative">
            <Input
                ref={inputRef}
                id={id}
                type="text"
                role="combobox"
                aria-expanded={open}
                autoComplete="off"
                disableUppercase
                className="h-9 text-sm bg-slate-100 border-slate-200 py-1 px-2 pr-6"
                placeholder={placeholder}
                // Ouvert : on affiche la recherche ; fermé : le fournisseur choisi
                value={open ? query : (selectedFournisseur?.name ?? '')}
                onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
                onFocus={() => { setQuery(''); setOpen(true); }}
                onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                        setOpen(false);
                    } else if (e.key === 'Enter' && open && filteredFournisseurs.length > 0) {
                        e.preventDefault();
                        selectFournisseur(filteredFournisseurs[0]);
                    }
                }}
                disabled={disabled}
            />
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 size-4 text-slate-400 pointer-events-none" />
            {open && filteredFournisseurs.length > 0 && (
                <div className="absolute top-full left-0 z-[100] mt-1 w-full min-w-[220px] bg-white rounded-xl shadow-lg border border-slate-200 max-h-60 overflow-y-auto">
                    {filteredFournisseurs.map(f => (
                        <div
                            key={f.id}
                            role="button"
                            tabIndex={0}
                            className={cn(
                                "px-3 py-2 text-sm cursor-pointer border-b border-slate-100 last:border-0 hover:bg-indigo-50 transition-colors",
                                String(f.id) === value && "bg-indigo-50 font-normal text-indigo-700"
                            )}
                            onMouseDown={(e) => { e.preventDefault(); selectFournisseur(f); }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    selectFournisseur(f);
                                }
                            }}
                        >
                            {f.name}
                        </div>
                    ))}
                </div>
            )}
            {open && filteredFournisseurs.length === 0 && (
                <div className="absolute top-full left-0 z-[100] mt-1 w-full min-w-[220px] bg-white rounded-xl shadow-lg border border-slate-200">
                    <div className="px-3 py-2 text-xs text-slate-400">{noResultLabel}</div>
                </div>
            )}
        </div>
    );
}

interface FieldConfig {
    name: string;
    editable: boolean;
}

export interface CommandeFormProps {
    // View State
    viewMode: 'CREATE' | 'EDIT' | 'DETAILS';
    selectedCommande: Commande | null;
    
    // Form Data
    fournisseurs: Fournisseur[];
    newCommandeFournisseurId: string;
    setNewCommandeFournisseurId: (id: string) => void;
    numeroFacture: string;
    setNumeroFacture: (num: string) => void;
    isMiseEnPlace: boolean;
    setIsMiseEnPlace: (value: boolean) => void;
    delaiPaiementNegocieJours: string;
    setDelaiPaiementNegocieJours: (value: string) => void;
    payeALaCloture: boolean;
    setPayeALaCloture: (value: boolean) => void;
    
    // Direct Orders
    commandeType: 'LOC' | 'DIR';
    tauxChange: string;
    setTauxChange: (val: string) => void;
    fraisCoefficient: string;
    setFraisCoefficient: (val: string) => void;
    
    // Actions
    handleBackToList: () => void;
    handleSaveCommande: () => void;
    
    // CSV / Tools
    handleCsvExport: (wholesaler: 'PRINCIPAL' | 'SECONDAIRE_CIP3') => void;
    handleCsvImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
    fileInputRef: RefObject<HTMLInputElement>;
    setIsCreateProduitModalOpen: (isOpen: boolean) => void;
    
    // Search
    searchInputRef: RefObject<HTMLInputElement>;
    // HTMLElement : pointe désormais sur l'input du combobox fournisseur (F4 appelle .focus())
    fournisseurSelectRef: RefObject<HTMLElement | null>;
    searchProduitQuery: string;
    setSearchProduitQuery: (q: string) => void;
    handleSearchKeyDown: (e: React.KeyboardEvent) => void;
    filteredProduits: ProduitModel[];
    searchLoading?: boolean;
    selectProduct: (p: ProduitModel) => void;
    getItemProps: (index: number) => { 'data-search-index': number; className: string; style: React.CSSProperties };
    
    // Table Props
    commandeProduits: CommandeProduit[];
    produitsList: ProduitModel[];
    selectedRows: Set<number>;
    saving: boolean;
    fieldsConfig: FieldConfig[];
    focusedField: { row: number; field: number } | null;
    
    toggleRowSelection: (index: number) => void;
    toggleAllRows: () => void;
    deleteSelectedRows: () => void;
    openTransferModal: () => void;
    updateCommandeProduitField: (
        index: number, 
        field: 'quantity' | 'unites_gratuites' | 'price' | 'tva' | 'marge' | 'selling_price' | 'lot' | 'date_expiration' | 'prix_euro', 
        value: string | number
    ) => void;
    handleTableFieldKeyDown: (e: React.KeyboardEvent, rowIndex: number, fieldIndex: number) => void;
    handleSellingPriceBlur?: (index: number) => void;
    onRemoveProduct: (index: number) => void;
    onDuplicateProduct?: (index: number) => void;
    onCreateAvoir?: () => void; // Optional handler for creating credit note
    commandeSortBy?: 'chrono' | 'stock' | 'name' | 'qty';
    onSortProduits?: (sortBy: 'chrono' | 'stock' | 'name' | 'qty') => void;
    onViewProductDetails?: (produitId: number) => void;
    onEditProduct?: (produitId: number) => void;
    // Actions rapides depuis le formulaire
    onCloture?: () => void;
    onMettreEnAttente?: () => void;
    executingAction?: boolean;
    pendingDuplicateProduct?: ProduitModel | null;
    setPendingDuplicateProduct?: (p: ProduitModel | null) => void;
    handleDuplicateAddNewLine?: () => void;
    handleDuplicateIncrementExisting?: (index: number) => void;
    orderTotals?: {
      totalHT: number;
      totalTVA: number;
      totalBuyTVA: number;
      totalTTC: number;
      totalBuyHT: number;
      totalBuyTTC: number;
      totalMarginValue: number;
      globalMargin: string;
      globalMarginPercent: string;
    };
}

export default function CommandeForm({
    viewMode,
    selectedCommande,
    fournisseurs,
    newCommandeFournisseurId,
    setNewCommandeFournisseurId,
    numeroFacture,
    setNumeroFacture,
    isMiseEnPlace,
    setIsMiseEnPlace,
    delaiPaiementNegocieJours,
    setDelaiPaiementNegocieJours,
    payeALaCloture,
    setPayeALaCloture,
    commandeType,
    tauxChange,
    setTauxChange,
    fraisCoefficient,
    setFraisCoefficient,
    handleBackToList,
    handleSaveCommande,
    handleCsvExport: _handleCsvExport,
    handleCsvImport,
    fileInputRef,
    setIsCreateProduitModalOpen,
    searchInputRef,
    fournisseurSelectRef,
    searchProduitQuery,
    setSearchProduitQuery,
    handleSearchKeyDown,
    filteredProduits,
    searchLoading,
    selectProduct,
    getItemProps,
    
    // Table Props
    commandeProduits,
    produitsList,
    selectedRows,
    saving,
    fieldsConfig,
    focusedField,
    toggleRowSelection,
    toggleAllRows,
    deleteSelectedRows,
    openTransferModal,
    updateCommandeProduitField,
    handleSellingPriceBlur,
    handleTableFieldKeyDown,
    onRemoveProduct,
    onDuplicateProduct,
    onCreateAvoir,
    commandeSortBy,
    onSortProduits,
    onViewProductDetails,
    onEditProduct,
    onCloture,
    onMettreEnAttente,
    executingAction,
    orderTotals,
    pendingDuplicateProduct,
    setPendingDuplicateProduct,
    handleDuplicateAddNewLine,
    handleDuplicateIncrementExisting,
}: CommandeFormProps) {
    const { t } = useTranslation(['orders', 'common']);
    const showSaleMargin = usePharmacySettings().settings.show_order_sale_margin !== false;
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);
    const [datamatrixEnabled, setDatamatrixEnabled] = useState(true);
    const [sendingOrder, setSendingOrder] = useState(false);

    // Sécurité : une commande clôturée ne doit jamais être éditable depuis le formulaire.
    const isClosedOrder = selectedCommande?.status === 'CLOT';

    // « Marquer envoyée » : exporte le CSV de la commande puis la passe en ATT
    // (en attente de livraison) via le même handler que « Mettre en attente ».
    const handleSendToProvider = async () => {
        if (!selectedCommande || !onMettreEnAttente) return;
        try {
            setSendingOrder(true);
            const response = await api.get(
                `commandes/${selectedCommande.id}/export/?cip_field=cip1&export_format=csv`,
                { responseType: 'blob' }
            );
            const url = window.URL.createObjectURL(response.data);
            const link = document.createElement('a');
            const filenameMatch = response.headers['content-disposition']?.match(/filename="(.+)"/);
            link.href = url;
            link.setAttribute('download', filenameMatch ? filenameMatch[1] : `commande_${selectedCommande.id}.csv`);
            document.body.appendChild(link);
            link.click();
            link.parentNode?.removeChild(link);
            window.URL.revokeObjectURL(url);
            onMettreEnAttente();
        } catch {
            gooeyToast.error(t('orders:messages.send_export_error'));
        } finally {
            setSendingOrder(false);
        }
    };

    const handleNotFound = useCallback(() => {
        searchInputRef.current?.focus();
    }, [searchInputRef]);

    const { processScan, highlightedIndex } = useDataMatrixScanner({
        commandeProduits,
        updateCommandeProduitField: updateCommandeProduitField as (index: number, field: 'lot' | 'date_expiration', value: string) => void,
        onNotFound: handleNotFound,
    });

    // Le champ de recherche ne fait que la recherche normale.
    // Les DataMatrix sont interceptés par DataMatrixScanBar (buffer global keydown)
    // qui appelle processScan directement et vide le champ via onClearSearchInput.
    const smartSetSearchQuery = useCallback((query: string) => {
        setSearchProduitQuery(query);
    }, [setSearchProduitQuery]);

    return (
        <div className="flex flex-col h-full overflow-hidden bg-slate-50">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 shrink-0 bg-white border-b border-slate-200">
             <div className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleBackToList}
                  className="size-8 text-slate-400 hover:text-slate-600"
                  title={t('orders:form.back_to_list')}
                  aria-label={t('orders:form.back_to_list')}
                >
                  <ArrowLeft className="size-4" />
                </Button>
                <div>
                  <h3 className="font-normal text-sm text-slate-800">
                      {viewMode === 'EDIT' && selectedCommande
                        ? t('orders:form.edit_title', { id: selectedCommande.numero_facture || selectedCommande.id })
                        : t('orders:form.new_title')}
                  </h3>
                  <div className="hidden 2xl:flex gap-4 text-xs text-slate-500 mt-0.5">
                    <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-caption font-sans border border-slate-200">F2</kbd> {t('orders:form.shortcuts.search')}</span>
                    <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-caption font-sans border border-slate-200">F4</kbd> {t('orders:form.shortcuts.provider')}</span>
                    <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-caption font-sans border border-slate-200">Ctrl+A</kbd> {t('orders:form.shortcuts.select_all')}</span>
                    <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-caption font-sans border border-slate-200">{t('orders:form.shortcuts.shift_enter')}</kbd> {t('orders:product_details')}</span>
                  </div>
                </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setDatamatrixEnabled(prev => !prev)}
              className={cn(
                "size-8 rounded-lg transition-all",
                datamatrixEnabled
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
              )}
              title={datamatrixEnabled ? t('orders:form.disable_datamatrix_scan') : t('orders:form.enable_datamatrix_scan')}
              aria-label={datamatrixEnabled ? t('orders:form.disable_datamatrix_scan') : t('orders:form.enable_datamatrix_scan')}
            >
              <ScanLine className="size-4" />
            </Button>
          </div>


          <form
            className="flex-1 flex flex-col min-h-0 p-4 overflow-hidden"
            onSubmit={(e) => e.preventDefault()}
          >

            {/* Section supérieure compacte — tout sur une ligne */}
            <div className="shrink-0 mb-2">
              <div className="bg-white rounded-xl p-2 shadow-sm border border-slate-200">
                <div className="flex flex-wrap items-end gap-2">
                  {/* Fournisseur */}
                  <div className="flex-1 min-w-[150px]">
                    <label htmlFor="fournisseur-select" className="block text-caption font-normal text-slate-500 uppercase tracking-wider mb-1">
                      {t('orders:form.provider_label')}
                    </label>
                    <FournisseurCombobox
                      inputRef={fournisseurSelectRef as RefObject<HTMLInputElement | null>}
                      id="fournisseur-select"
                      value={newCommandeFournisseurId}
                      onChange={setNewCommandeFournisseurId}
                      fournisseurs={fournisseurs}
                      disabled={isClosedOrder}
                      placeholder={t('orders:form.provider_search_placeholder')}
                      noResultLabel={t('orders:form.provider_no_result')}
                    />
                  </div>

                  {/* Facture */}
                  <div className="w-32">
                    <label className="block text-caption font-normal text-slate-500 uppercase tracking-wider mb-1">{t('orders:form.invoice_label')}</label>
                    <Input
                      type="text"
                      placeholder={t('orders:form.invoice_placeholder')}
                      aria-label={t('orders:form.invoice_label')}
                      className="w-full h-9 bg-slate-100 border-slate-200 text-sm"
                      value={numeroFacture}
                      onChange={(e) => setNumeroFacture(e.target.value.toUpperCase())}
                      disabled={isClosedOrder}
                    />
                  </div>

                  {/* Achat de mise en place / condition négociée */}
                  <div className="flex items-center gap-2 border-l border-slate-200 pl-2">
                    <div className="flex items-center gap-1.5 h-9">
                      <Checkbox
                        id="mise-en-place"
                        checked={isMiseEnPlace}
                        onCheckedChange={(checked) => setIsMiseEnPlace(checked === true)}
                        disabled={isClosedOrder}
                        className="data-[state=checked]:bg-indigo-600 data-[state=checked]:border-indigo-600"
                      />
                      <label htmlFor="mise-en-place" className="text-xs font-normal text-slate-600 whitespace-nowrap cursor-pointer select-none">
                        {t('orders:form.mise_en_place_label')}
                      </label>
                    </div>
                    {isMiseEnPlace && (
                      <div className="flex flex-col">
                        <span className="text-caption font-normal text-indigo-600 uppercase">
                          {t('orders:form.delai_negocie_label')}
                        </span>
                        <Input
                          type="number"
                          min={0}
                          step="1"
                          required={!payeALaCloture}
                          placeholder={t('orders:form.delai_negocie_placeholder')}
                          aria-label={t('orders:form.delai_negocie_label')}
                          className="w-24 h-7 text-sm px-2"
                          value={delaiPaiementNegocieJours}
                          onChange={(e) => setDelaiPaiementNegocieJours(e.target.value)}
                          disabled={isClosedOrder}
                        />
                      </div>
                    )}
                    {isMiseEnPlace && (
                      <div className="flex items-center gap-1.5 h-9" title={t('orders:form.paye_a_la_cloture_help')}>
                        <Checkbox
                          id="paye-a-la-cloture"
                          checked={payeALaCloture}
                          onCheckedChange={(checked) => setPayeALaCloture(checked === true)}
                          disabled={isClosedOrder}
                          className="data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
                        />
                        <label htmlFor="paye-a-la-cloture" className="text-xs font-normal text-emerald-700 whitespace-nowrap cursor-pointer select-none">
                          {t('orders:form.paye_a_la_cloture_label')}
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Paramètres Commande Directe */}
                  {commandeType === 'DIR' && (
                    <div className="flex items-center gap-2 border-l border-slate-200 pl-2">
                      <div className="flex flex-col">
                        <span className="text-caption font-normal text-blue-600 uppercase">{t('orders:form.rate_short')}</span>
                        <Input type="number" step="0.001" className="w-20 h-7 text-sm px-2" value={tauxChange} onChange={(e) => setTauxChange(e.target.value)} aria-label={t('orders:form.rate_short')} disabled={isClosedOrder} />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-caption font-normal text-blue-600 uppercase">{t('orders:form.coeff_short')}</span>
                        <Input type="number" step="0.01" className="w-14 h-7 text-sm px-2" value={fraisCoefficient} onChange={(e) => setFraisCoefficient(e.target.value)} aria-label={t('orders:form.coefficient')} disabled={isClosedOrder} />
                      </div>
                    </div>
                  )}

                  {/* Recherche produit */}
                  <div className="flex-[2] min-w-[240px]">
                    <ProductSearch
                      searchQuery={searchProduitQuery}
                      setSearchQuery={smartSetSearchQuery}
                      results={filteredProduits as unknown as SearchResult[]}
                      loading={searchLoading ?? false}
                      modes={['products']}
                      compact
                      skipStockCheck
                      onSelect={(product) => selectProduct(product as ProduitModel)}
                      searchInputRef={searchInputRef}
                      handleKeyDown={handleSearchKeyDown}
                      getItemProps={getItemProps}
                      placeholder={t('orders:form.search_placeholder')}
                    />
                  </div>

                  {/* Boutons d'action */}
                  <div className="flex gap-1 pb-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-9 text-slate-500"
                      onClick={() => {
                        if (commandeProduits.length === 0) {
                          gooeyToast(t('orders:messages.csv_empty_order'), { icon: <AlertTriangle className="h-4 w-4 text-amber-500" /> });
                          return;
                        }
                        setIsExportModalOpen(true);
                      }}
                      disabled={isClosedOrder || !selectedCommande}
                      title={!selectedCommande ? t('orders:form.export_requires_save') : t('orders:form.export_btn')}
                      aria-label={t('orders:form.export_btn')}
                    >
                      <FileDown className="size-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="size-9 text-slate-500" onClick={() => fileInputRef.current?.click()} disabled={isClosedOrder} title={t('orders:import_btn')} aria-label={t('orders:import_btn')}>
                      <FolderOpen className="size-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="size-9 text-slate-500" onClick={() => setIsCreateProduitModalOpen(true)} disabled={isClosedOrder} title={t('orders:new_product_btn')} aria-label={t('orders:new_product_btn')}>
                      <Plus className="size-4" />
                    </Button>

                    <input
                        type="file"
                        accept=".csv"
                        aria-label={t('orders:import_btn')}
                        className="hidden"
                        ref={fileInputRef}
                        onChange={handleCsvImport}
                    />

                    {selectedCommande?.status === 'CLOT' && onCreateAvoir && (
                         <Button type="button" variant="ghost" size="icon" className="size-9 text-amber-600 hover:text-amber-700 hover:bg-amber-50" onClick={onCreateAvoir} title={t('orders:messages.create_credit_note_help')} aria-label={t('orders:messages.create_credit_note_help')}>
                            <RotateCcw className="size-4" />
                         </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Tableau des produits - flex-1 + min-h-0 pour que seul le tableau défile */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <CommandeProductTable
                commandeProduits={commandeProduits}
                produitsList={produitsList}
                selectedRows={selectedRows}
                commandeType={commandeType}
                viewMode={isClosedOrder ? 'DETAILS' : (viewMode === 'CREATE' ? 'CREATE' : 'EDIT')}
                selectedCommande={selectedCommande}
                saving={saving}
                fieldsConfig={fieldsConfig}
                focusedField={focusedField}
                toggleRowSelection={toggleRowSelection}
                toggleAllRows={toggleAllRows}
                deleteSelectedRows={deleteSelectedRows}
                openTransferModal={openTransferModal}
                updateCommandeProduitField={updateCommandeProduitField}
                handleSellingPriceBlur={handleSellingPriceBlur}
                handleTableFieldKeyDown={handleTableFieldKeyDown}
                onRemoveProduct={onRemoveProduct}
                onDuplicateProduct={onDuplicateProduct}
                onEditProduct={onEditProduct}
                onViewProductDetails={onViewProductDetails}
                commandeSortBy={commandeSortBy}
                onSortProduits={onSortProduits}
                highlightedIndex={highlightedIndex}
            />
            </div>

            <div className="mt-1.5 flex flex-wrap justify-between items-end gap-2 shrink-0 bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex flex-wrap gap-2 items-center">
                    {/* PRIX A HT */}
                    <div className="hidden md:flex flex-col items-end">
                        <span className="text-caption uppercase font-normal text-slate-500 -mb-1">{t('orders:price_purchase_ht')}</span>
                        <span className="text-sm font-semibold text-slate-700">{formatCurrency(orderTotals?.totalBuyHT || 0)}</span>
                    </div>

                    {/* TVA A */}
                    <div className="hidden md:flex flex-col items-end border-l pl-2 border-slate-200">
                        <span className="text-caption uppercase font-normal text-slate-500 -mb-1">{t('orders:price_tva')}</span>
                        <span className="text-sm font-semibold text-slate-500">{formatCurrency(orderTotals?.totalBuyTVA || 0)}</span>
                    </div>

                    {/* PRIX A TTC */}
                    <div className="flex flex-col items-end border-l pl-2 border-slate-200">
                        <span className="text-caption uppercase font-normal text-slate-500 -mb-1">{t('orders:price_purchase_ttc')}</span>
                        <span className="text-base font-semibold leading-none text-slate-800">{formatCurrency(orderTotals?.totalBuyTTC || 0)}</span>
                    </div>

                    {showSaleMargin && (
                        <>
                            {/* PRIX V TTC */}
                            <div className="flex flex-col items-end border-l pl-2 border-slate-200">
                                <span className="text-caption uppercase font-normal text-emerald-600 -mb-1">{t('orders:price_selling_ttc')}</span>
                                <span className="text-base font-semibold leading-none text-emerald-600">{formatCurrency(orderTotals?.totalTTC || 0)}</span>
                            </div>

                            {/* MARGE */}
                            <div className="hidden sm:flex flex-col items-end border-l pl-2 border-slate-200">
                                <span className="text-caption uppercase font-normal text-slate-500 -mb-1">{t('orders:margin')}</span>
                                <span className={cn("text-sm font-semibold", (Number(orderTotals?.globalMargin || 0)) >= 1.34 ? 'text-emerald-600' : 'text-amber-600')}>{formatCurrency(orderTotals?.totalMarginValue || 0)}</span>
                            </div>
                        </>
                    )}

                    {/* COEFF */}
                    <div className="hidden lg:flex flex-col items-end border-l pl-2 border-slate-200">
                        <span className="text-caption uppercase font-normal text-slate-500 -mb-1">{t('orders:form.coeff_label')}</span>
                        <div className="flex items-baseline gap-1">
                            <span className={cn("text-sm font-normal", (Number(orderTotals?.globalMargin || 0)) >= 1.34 ? 'text-emerald-600' : 'text-amber-600')}>x{orderTotals?.globalMargin || '1.00'}</span>
                            <span className={cn("text-caption font-normal", (Number(orderTotals?.globalMargin || 0)) >= 1.34 ? 'text-emerald-500' : 'text-amber-500')}>({orderTotals?.globalMarginPercent || '0.00'}%)</span>
                        </div>
                    </div>
                </div>

                <div className="flex gap-2">
                {/* Marquer envoyée - export CSV + passage en ATT (commande PREP uniquement) */}
                {viewMode === 'EDIT' && onMettreEnAttente && selectedCommande?.status === 'PREP' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1 border-indigo-300 text-indigo-700 hover:bg-indigo-50"
                    onClick={handleSendToProvider}
                    disabled={saving || executingAction || sendingOrder}
                    title={t('orders:details.mark_sent_help')}
                  >
                    {sendingOrder ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                    {t('orders:details.mark_sent')}
                  </Button>
                )}
                {/* Mettre en attente - visible uniquement en mode EDIT */}
                {viewMode === 'EDIT' && onMettreEnAttente && selectedCommande?.status !== 'CLOT' && (
                  <Button
                    type="button"
                    variant={selectedCommande?.status === 'ATT' ? 'default' : 'outline'}
                    size="sm"
                    className={cn(
                      "gap-1",
                      selectedCommande?.status === 'ATT' ? 'bg-blue-600 hover:bg-blue-700' : 'border-amber-300 text-amber-700 hover:bg-amber-50'
                    )}
                    onClick={onMettreEnAttente}
                    disabled={saving || executingAction}
                  >
                    {selectedCommande?.status === 'ATT' ? <Play className="size-4" /> : <Pause className="size-4" />}
                    {selectedCommande?.status === 'ATT' ? t('orders:details.resume') : t('orders:details.suspend')}
                  </Button>
                )}
                {/* Clôturer - visible uniquement en mode EDIT */}
                {viewMode === 'EDIT' && onCloture && selectedCommande?.status !== 'CLOT' && (
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    className="gap-1 bg-emerald-600 hover:bg-emerald-700"
                    onClick={onCloture}
                    disabled={saving || executingAction}
                  >
                    <Check className="size-4" /> {t('orders:details.close')}
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                  disabled={saving || !newCommandeFournisseurId || isClosedOrder}
                  onClick={handleSaveCommande}
                >
                  {!saving && <Save className="size-4" />}
                  {saving ? t('orders:form.saving') : t('orders:form.save_btn')}
                </Button>
              </div>
            </div>
          </form>

          <DataMatrixScanBar
            onScan={processScan}
            searchInputRef={searchInputRef}
            onClearSearchInput={() => setSearchProduitQuery('')}
            active={datamatrixEnabled && (viewMode === 'CREATE' || viewMode === 'EDIT')}
          />

          {pendingDuplicateProduct && (
            <Suspense fallback={<LoadingScreen size="sm" overlay={false} />}>
              <DuplicateLotModal
                isOpen={!!pendingDuplicateProduct}
                product={pendingDuplicateProduct ?? null}
                existingLines={commandeProduits.filter(cp =>
                  getProduitId(cp.produit) === pendingDuplicateProduct?.id
                )}
                onAddNewLine={() => handleDuplicateAddNewLine?.()}
                onIncrementExisting={(i) => handleDuplicateIncrementExisting?.(i)}
                onCancel={() => setPendingDuplicateProduct?.(null)}
              />
            </Suspense>
          )}

          {/* Modal d'export */}
          {isExportModalOpen && (
            <Suspense fallback={<LoadingScreen size="sm" overlay={false} />}>
              <ExportCommandeModal
                isOpen={isExportModalOpen}
                onClose={() => setIsExportModalOpen(false)}
                commande={selectedCommande}
              />
            </Suspense>
          )}
        </div>
    );
}
