import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { FormEvent, ReactNode } from 'react';
import api from '../services/api';
import type { ProduitForm, ProduitModel, Rayon, Fournisseur, Forme, Groupe } from '../types';
import { useTVA } from '../hooks/useTVA';
import {
  X, Package, Hash, Layers, DollarSign, AlertTriangle, Loader2, Save, Wrench, ChevronDown
} from 'lucide-react';
import { gooeyToast } from 'goey-toast';
import { normalizeNumberInput } from '../utils/formatters';
import { renderRayonOptions } from '../utils/rayon';

import { productSchema } from '../schemas/productSchema';
import { Button } from './shadcn/button';
import { Input } from './shadcn/input';
import { Select } from './shadcn/select';
import { Checkbox } from './shadcn/checkbox';
import { ErrorState } from './ui/ErrorState';

const EMPTY_ARRAY: never[] = [];

interface ProduitFormModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (produit: ProduitModel) => void;
  onSuccess?: (produit: ProduitModel) => void;
  produitsEndpoint: string;
  initialData?: Partial<ProduitForm> & { id?: number };
  title?: string;
  rayons: Rayon[];
  fournisseurs: Fournisseur[];
  formes: Forme[];
  groupes?: Groupe[];
}

export default function ProduitFormModal({
  open,
  onClose,
  onCreated,
  onSuccess,
  produitsEndpoint,
  initialData,
  title,
  rayons = EMPTY_ARRAY,
  formes = EMPTY_ARRAY,
  groupes = EMPTY_ARRAY,
}: ProduitFormModalProps) {
  const { t } = useTranslation(['products', 'common']);
  const productId = initialData?.id;
  const isEditMode = Boolean(productId);
  const titleText = title || (isEditMode ? t('products:edit_title') : t('products:create_title'));
  const { tvaList, loading: loadingTVA } = useTVA();

  const [form, setForm] = useState<ProduitForm>({
    name: '', type_produit: 'PRODUIT', stock: '0', cost_price: '', selling_price: '', cip1: '', cip2: '', cip3: '', cip4: '',
    expire_date: '', stock_alert: '', stock_minimum: '', stock_maximum: '', tva: '0',
    rayon: '', fournisseur: '', description: '', unite_mesure: '', is_perissable: false,
    forme: '', groupe: '',
    use_lot_management: true, requires_prescription: false,
    surveillance_category: 'NONE', is_supplier_exclusive: false, has_reserve_storage: false,
    capacite_rayon: '0', min_rayon: '0',
    is_chronic: false,
    default_treatment_days: '30',
    message_alerte: '',
    ...initialData,
  });
  // Prix tel qu'affiché à l'ouverture + valeur HT d'origine : si le champ n'a
  // pas été retouché, on renvoie le HT tel quel — l'aller-retour HT→TTC→HT
  // (arrondis) peut dériver et déclencher à tort le contrôle can_modify_price
  // ou altérer silencieusement le tarif.
  const pristinePriceRef = useRef<{ ttc: string; ht: ProduitForm['selling_price'] } | null>(null);

  useEffect(() => {
    if (!initialData?.tva && tvaList.length > 0) {
       const defaultTva = tvaList.find(t => t.taux === '0') || tvaList.find(t => t.is_active);
       if (defaultTva) {
         setForm(prev => ({ ...prev, tva: defaultTva.taux }));
       }
    }
  }, [tvaList, initialData?.tva]);

  // Garde-fou : form.tva doit correspondre à une option réelle du select.
  // Sinon le select affiche la première option (ex. 19.25 %) alors que les
  // calculs HT/marge utilisent une autre valeur (ex. tva '0.00' → HT = TTC).
  // En édition, un taux stocké absent de la liste est CONSERVÉ (option
  // temporaire affichée dans le select) : le remplacer silencieusement par
  // l'option active changerait le régime fiscal du produit à la sauvegarde.
  useEffect(() => {
    if (tvaList.length === 0) return;
    const num = parseFloat(String(form.tva));
    const match = tvaList.find(t => parseFloat(String(t.taux)) === num);
    if (match) {
      if (String(match.taux) !== String(form.tva)) {
        setForm(p => ({ ...p, tva: String(match.taux) }));
      }
      return;
    }
    if (isEditMode) return;
    const target = tvaList.find(t => t.is_active) ?? tvaList[0];
    if (String(target.taux) !== String(form.tva)) {
      setForm(p => ({ ...p, tva: String(target.taux) }));
    }
  }, [tvaList, form.tva, isEditMode]);

  // Fermeture du modal via la touche Échap
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      setLoading(false);
      setError(null);
      setCipErrors({});
      // Produit.selling_price est stocké TTC (prix caisse/rayon) : affichage direct.
      const ttcPrice = initialData?.selling_price ?? '';
      pristinePriceRef.current = { ttc: String(ttcPrice), ht: initialData?.selling_price ?? '' };
      setForm({
        name: '', type_produit: 'PRODUIT', stock: '0', cost_price: '', cip1: '', cip2: '', cip3: '', cip4: '',
        expire_date: '', stock_alert: '', stock_minimum: '', stock_maximum: '', tva: '0',
        rayon: '', fournisseur: '', description: '', unite_mesure: '', is_perissable: false,
        forme: '', groupe: '',
        use_lot_management: true, requires_prescription: false,
        surveillance_category: 'NONE', is_supplier_exclusive: false, has_reserve_storage: false,
        capacite_rayon: '0', min_rayon: '0',
        is_chronic: false,
        default_treatment_days: '30',
        message_alerte: '',
        ...initialData,
        selling_price: ttcPrice, // Override avec la valeur TTC
      });
    }
  }, [open, initialData]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cipErrors, setCipErrors] = useState<Partial<Record<'cip1' | 'cip2' | 'cip3' | 'cip4', boolean>>>({});

  // Sections repliables — les 2 premières (identification, tarification) restent
  // ouvertes et fixes ; les sections avancées sont repliées par défaut sauf
  // si elles contiennent une valeur en mode édition.
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (!open) return;
    setCollapsed({
      stock_location: false,
      classification: false,
      options: false,
      counter_alert: !initialData?.message_alerte,
      reserve: !initialData?.has_reserve_storage,
      chronic: !initialData?.is_chronic,
    });
  }, [open, initialData]);
  const toggleSection = (key: string) => setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  const sectionHeaderButton = (
    key: string,
    icon: ReactNode,
    label: string,
    colorClass = 'text-slate-500'
  ) => (
    <button
      type="button"
      onClick={() => toggleSection(key)}
      aria-expanded={!collapsed[key]}
      className={`w-full text-left text-caption font-black uppercase tracking-widest mb-2 flex items-center gap-1.5 ${colorClass}`}
    >
      {icon} {label}
      <ChevronDown className={`ml-auto size-4 shrink-0 transition-transform ${collapsed[key] ? '-rotate-90' : ''}`} />
    </button>
  );

  const CIP_FIELDS = ['cip1', 'cip2', 'cip3', 'cip4'] as const;
  const isCipValid = (value: string) => {
    const v = (value ?? '').trim();
    return v === '' || /^\d{7}$/.test(v) || /^\d{13}$/.test(v);
  };
  const handleCipBlur = (field: typeof CIP_FIELDS[number]) => {
    setCipErrors(prev => ({ ...prev, [field]: !isCipValid(form[field]) }));
  };
  // État local pour le coef et le % de marge — permet la saisie directe sans
  // recalcul en temps réel qui écraserait la valeur en cours de frappe
  const [coefInput, setCoefInput] = useState('');
  const [marginPercentInput, setMarginPercentInput] = useState('');

  const costPrice = normalizeNumberInput(form.cost_price);
  const sellingPriceTTC = normalizeNumberInput(form.selling_price);
  const tvaRate = parseFloat(form.tva) || 0;
  const isService = form.type_produit === 'SERVICE';

  // Le prix de vente saisi est TTC — on déduit le HT
  const sellingPriceHT = tvaRate > 0 ? sellingPriceTTC / (1 + tvaRate / 100) : sellingPriceTTC;

  // Calcul des marges (déduits du cost_price, selling_price TTC et tva)
  let margeHT = 0;
  let coefMultiplicateur = 0;
  let pourcMarge = 0;

  if (costPrice > 0) {
    // Marge HT = PV HT - PA HT — marge fiscale réelle (le PV est stocké TTC,
    // on déduit le HT via la TVA). Pilote l'alerte « vente à perte » : avec
    // TVA > 0, PV TTC - PA HT > 0 ne garantit pas une marge positive.
    margeHT = sellingPriceHT - costPrice;

    // Coefficient multiplicateur = PV TTC / PR HT — le coeff commercial
    // englobe déjà la TVA (PV TTC = PR × coeff ; la TVA n'est qu'indicative
    // pour déduire le HT).
    coefMultiplicateur = sellingPriceTTC / costPrice;

    // % Marge = (PV TTC - PA HT) / PV TTC × 100 — convention MarginService backend
    const margeCommerciale = sellingPriceTTC - costPrice;
    pourcMarge = sellingPriceTTC > 0 ? (margeCommerciale / sellingPriceTTC) * 100 : 0;
  }

  // Recalcul bidirectionnel : coef ↔ selling_price (TTC)
  // Quand l'utilisateur saisit le coef → on stocke la valeur brute pendant la frappe
  // Le recalcul du selling_price se fait au blur (perte de focus) pour ne pas écraser la saisie
  const handleCoefChange = (value: string) => {
    setCoefInput(value);
  };

  // Au blur : recalculer le selling_price à partir du coef saisi.
  // Le coeff englobe la TVA : PV TTC = PR HT × coeff (pas de ×(1+tva)).
  const handleCoefBlur = () => {
    const coef = normalizeNumberInput(coefInput);
    const cp = normalizeNumberInput(form.cost_price);
    if (cp > 0 && coef > 0) {
      const sellingTTC = cp * coef;
      setForm(p => ({ ...p, selling_price: Math.round(sellingTTC).toString() }));
    }
    setCoefInput('');
  };

  // Quand l'utilisateur saisit le % de marge → recalculer le PV TTC au blur
  const handleMarginPercentChange = (value: string) => {
    setMarginPercentInput(value);
  };

  const handleMarginPercentBlur = () => {
    const margin = normalizeNumberInput(marginPercentInput);
    const cp = normalizeNumberInput(form.cost_price);
    if (cp > 0 && margin > 0 && margin < 100) {
      // %marge = (PV TTC - PA HT)/PV TTC → PV TTC = PA / (1 - %marge)
      const sellingTTC = cp / (1 - margin / 100);
      setForm(p => ({ ...p, selling_price: Math.round(sellingTTC).toString() }));
    }
    setMarginPercentInput('');
  };

  // Quand l'utilisateur change le cost_price → selling_price TTC se recalcule si coef déjà défini
  const handleCostPriceChange = (value: string) => {
    const cp = normalizeNumberInput(value);
    const spTTC = normalizeNumberInput(form.selling_price);
    if (cp > 0 && spTTC > 0) {
      // Coeff actuel = PV TTC / PR HT (TVA déjà incluse dans le coeff)
      const currentCoef = spTTC / cp;
      const newSellingTTC = cp * currentCoef;
      setForm(p => ({ ...p, cost_price: value, selling_price: Math.round(newSellingTTC).toString() }));
    } else {
      setForm(p => ({ ...p, cost_price: value }));
    }
  };

  // Quand l'utilisateur change la TVA → le TTC ne bouge pas : la TVA est
  // indicative, elle ne sert qu'à déduire le HT (marge, compta).
  const handleTvaChange = (value: string) => {
    setForm(p => ({ ...p, tva: value }));
  };

  // Quand l'utilisateur change le selling_price → le coef s'affiche automatiquement (calcul dérivé)

  // Les prix de vente sont entiers (FCFA, pas de centimes) : toute saisie
  // décimale est arrondie à l'unité au blur — idem pour les valeurs
  // recalculées via coeff / % marge (Math.round partout).
  const handleSellingPriceBlur = () => {
    const v = normalizeNumberInput(form.selling_price);
    if (v > 0 && !Number.isInteger(v)) {
      setForm(p => ({ ...p, selling_price: String(Math.round(v)) }));
    }
  };

  function formatBackendErrors(data: unknown): string {
    if (data == null) return t('common:messages.server_error');
    if (typeof data === 'string') return data;
    if (typeof data === 'object') {
      try {
        const entries = Object.entries(data as Record<string, unknown>);
        const parts = entries.map(([field, messages]) => {
          if (Array.isArray(messages)) return `${field}: ${messages.join(', ')}`;
          if (typeof messages === 'string') return `${field}: ${messages}`;
          return `${field}: ${JSON.stringify(messages)}`;
        });
        return parts.join(' | ');
      } catch {
        return JSON.stringify(data);
      }
    }
    return String(data);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Validation CIP : vide ou exactement 7 ou 13 chiffres
    const invalidCips = CIP_FIELDS.filter(f => !isCipValid(form[f]));
    if (invalidCips.length > 0) {
      setCipErrors(prev => {
        const next = { ...prev };
        invalidCips.forEach(f => { next[f] = true; });
        return next;
      });
      const msg = t('products:form.cip_invalid');
      setError(msg);
      gooeyToast.error(msg);
      setLoading(false);
      return;
    }

    try {
      const stockValue = parseInt(form.stock, 10);
      // Produit.selling_price est TTC — envoyé tel quel. Si le champ n'a pas
      // été retouché on renvoie la valeur d'origine (évite la normalisation
      // '13835' → déclenchement à tort du contrôle can_modify_price).
      const sellingTTC = normalizeNumberInput(form.selling_price);
      const priceUntouched =
        isEditMode && form.selling_price === pristinePriceRef.current?.ttc;
      const sellingPrice = priceUntouched
        ? normalizeNumberInput(String(pristinePriceRef.current?.ht ?? ''))
        : Math.round(sellingTTC);
      const payload = {
        name: form.name.trim().toUpperCase(),
        description: '',
        type_produit: form.type_produit || 'PRODUIT',
        // Un service n'a pas de stock : on force les champs liés à 0/neutre
        stock: isService ? 0 : (Number.isFinite(stockValue) ? stockValue : undefined),
        cost_price: form.cost_price.trim(),
        selling_price: sellingPrice,
        cip1: form.cip1.trim() || null,
        cip2: form.cip2.trim() || null,
        cip3: form.cip3.trim() || null,
        cip4: form.cip4.trim() || null,
        expire_date: isService ? null : (form.expire_date.trim() || null),
        stock_alert: !isService && form.stock_alert ? parseInt(form.stock_alert, 10) : 0,
        stock_minimum: !isService && form.stock_minimum ? parseInt(form.stock_minimum, 10) : 0,
        stock_maximum: !isService && form.stock_maximum ? parseInt(form.stock_maximum, 10) : 0,
        rayon: form.rayon ? parseInt(form.rayon, 10) : null,
        fournisseur: form.fournisseur ? parseInt(form.fournisseur, 10) : null,
        forme: form.forme ? parseInt(form.forme, 10) : null,
        groupe: form.groupe ? parseInt(form.groupe, 10) : null,
        tva: form.tva || '0',
        requires_prescription: form.requires_prescription || false,
        surveillance_category: form.surveillance_category || 'NONE',
        is_supplier_exclusive: form.is_supplier_exclusive || false,
        use_lot_management: isService ? false : form.use_lot_management,
        is_chronic: form.is_chronic || false,
        default_treatment_days: normalizeNumberInput(form.default_treatment_days || '', { min: 1 }),
        has_reserve_storage: isService ? false : (form.has_reserve_storage || false),
        capacite_rayon: isService ? 0 : normalizeNumberInput(form.capacite_rayon || '', { min: 0 }),
        min_rayon: isService ? 0 : normalizeNumberInput(form.min_rayon || '', { min: 0 }),
        message_alerte: form.message_alerte?.trim() || null,
      };

      const validation = productSchema.safeParse(payload);

      if (!validation.success) {
        const errorMsg = validation.error.issues
          .map(err => `${err.path.join('.')}: ${err.message}`)
          .join(' | ');
        setError(errorMsg);
        setLoading(false);
        return;
      }

      const cleanPayload = validation.data;

      // Avertissement non bloquant : marge négative (PV HT < PR HT)
      if (costPrice > 0 && sellingTTC > 0 && margeHT < 0) {
        gooeyToast.warning(t('products:form.negative_margin_warning'));
      }

      if (isEditMode) {
        const { data } = await api.patch<ProduitModel>(`${produitsEndpoint}${productId}/`, cleanPayload);
        onCreated?.(data);
        onSuccess?.(data);
      } else {
        const { data } = await api.post<ProduitModel>(produitsEndpoint, cleanPayload);
        onCreated?.(data);
        onSuccess?.(data);
      }
      onClose();
    } catch (err: unknown) {
      const anyErr = err as { response?: { data?: unknown }; message?: string };
      if (anyErr.response) {
        const detail = anyErr.response?.data ?? anyErr.message;
        const errorText = typeof detail === 'string' ? detail : formatBackendErrors(detail);
        setError(errorText);
        gooeyToast.error(errorText);
      } else {
        setError(t('products:form.validation.unknown_error'));
        gooeyToast.error(t('products:form.validation.unknown_error'));
      }
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  const inputBase = "w-full rounded-lg border border-slate-200 bg-white text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none h-10 px-3 text-sm transition-all";
  const inputSm = "w-full rounded-lg border border-slate-200 bg-white text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none h-9 px-3 text-xs transition-all";
  const selectBase = "w-full rounded-lg border border-slate-200 bg-white text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none h-10 px-3 text-sm transition-all appearance-none";
  const selectSm = "w-full rounded-lg border border-slate-200 bg-white text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none h-9 px-3 text-xs transition-all appearance-none";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div className="relative bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[96vh] overflow-y-auto" role="dialog" aria-modal="true" aria-label={titleText}>
        {/* Header */}
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 rounded-lg">
              <Package className="size-5 text-indigo-600" />
            </div>
            <h3 className="text-base font-bold text-slate-800">{titleText}</h3>
          </div>
          <button onClick={onClose} aria-label={t('common:close')} className="p-2 text-slate-400 hover:bg-slate-100 rounded-lg transition-colors">
            <X className="size-5" />
          </button>
        </div>

        <form className="p-4 space-y-4" onSubmit={handleSubmit}>
          {error && (
            <div ref={(el) => el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })} className="scroll-mt-16">
              <ErrorState error={error} compact />
            </div>
          )}

          {/* Section: Identification */}
          <div className="bg-slate-50 rounded-lg border border-slate-200 p-3">
            <h4 className="text-caption font-black uppercase tracking-widest text-slate-500 mb-2 flex items-center gap-1.5">
              <Hash size={12} /> {t('products:form.sections.identification')}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.name')}</label>
                <Input type="text" className={inputBase} aria-label={t('products:form.name')} value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required autoFocus />
              </div>
              <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CIP_FIELDS.map((field) => (
                  <div key={field}>
                    <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t(`products:form.${field}`)}</label>
                    <Input
                      className={`${inputBase} font-mono ${cipErrors[field] ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : ''}`}
                      maxLength={13}
                      inputMode="numeric"
                      aria-label={t(`products:form.${field}`)}
                      aria-invalid={cipErrors[field] || undefined}
                      value={form[field]}
                      onChange={(e) => {
                        const v = e.target.value.replace(/\D/g, '');
                        setForm((p) => ({ ...p, [field]: v }));
                        if (cipErrors[field]) setCipErrors(p => ({ ...p, [field]: false }));
                      }}
                      onBlur={() => handleCipBlur(field)}
                    />
                    {cipErrors[field] && (
                      <p className="mt-1 text-caption font-semibold text-red-500">{t('products:form.cip_invalid')}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
            {/* Sélecteur Type Produit / Service */}
            <div className="mt-3">
              <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.type_label')}</label>
              <div className="grid grid-cols-2 gap-2 max-w-md">
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, type_produit: 'PRODUIT' }))}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                    !isService ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                  }`}
                  aria-pressed={!isService}
                >
                  <Package className="size-4 shrink-0" />
                  <span className="text-left">
                    {t('products:form.type_product')}
                    <span className="block text-caption font-normal text-slate-400">{t('products:form.type_product_desc')}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, type_produit: 'SERVICE' }))}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                    isService ? 'border-violet-500 bg-violet-50 text-violet-700' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                  }`}
                  aria-pressed={isService}
                >
                  <Wrench className="size-4 shrink-0" />
                  <span className="text-left">
                    {t('products:form.type_service')}
                    <span className="block text-caption font-normal text-slate-400">{t('products:form.type_service_desc')}</span>
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Section: Stock & Localisation */}
          <div className="bg-slate-50 rounded-lg border border-slate-200 p-3">
            {sectionHeaderButton('stock_location', <Layers size={12} />, t('products:form.sections.stock_location'))}
            {!collapsed.stock_location && (
              <>
            {isService && (
              <p className="mb-2 text-caption font-semibold text-violet-600">{t('products:form.service_no_stock_hint')}</p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {!isEditMode && !isService && (
                <div>
                  <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.initial_stock')}</label>
                  <Input type="number" className={`${inputBase} bg-slate-100 text-slate-400 cursor-not-allowed`} aria-label={t('products:form.initial_stock')} value={form.stock} disabled />
                  <p className="text-caption text-slate-400 mt-1">{t('products:form.initial_stock_hint')}</p>
                </div>
              )}
              <div>
                <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.rayon')}</label>
                <Select className={selectBase} aria-label={t('products:form.rayon')} value={form.rayon} onChange={(e) => setForm((f) => ({ ...f, rayon: e.target.value }))}>
                  <option value="">{t('products:form.select_rayon')}</option>
                  {renderRayonOptions(rayons)}
                </Select>
              </div>
              {!isService && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.alert')}</label>
                    <Input type="number" className={inputSm} aria-label={t('products:form.alert')} value={form.stock_alert} onChange={(e) => setForm((p) => ({ ...p, stock_alert: e.target.value }))} min={0} step={1} />
                  </div>
                  <div>
                    <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.min')}</label>
                    <Input type="number" className={inputSm} aria-label={t('products:form.min')} value={form.stock_minimum} onChange={(e) => setForm((p) => ({ ...p, stock_minimum: e.target.value }))} min={0} step={1} />
                  </div>
                  <div>
                    <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.max')}</label>
                    <Input type="number" className={inputSm} aria-label={t('products:form.max')} value={form.stock_maximum} onChange={(e) => setForm((p) => ({ ...p, stock_maximum: e.target.value }))} min={0} step={1} />
                  </div>
                </div>
              )}
            </div>
              </>
            )}
          </div>

          {/* Section: Classification */}
          <div className="bg-slate-50 rounded-lg border border-slate-200 p-3">
            {sectionHeaderButton('classification', <Layers size={12} />, t('products:form.sections.classification'))}
            {!collapsed.classification && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.forme')}</label>
                <Select className={selectBase} aria-label={t('products:form.forme')} value={form.forme} onChange={(e) => setForm((p) => ({ ...p, forme: e.target.value }))}>
                  <option value="">-</option>
                  {formes.map(f => <option key={f.id} value={f.id}>{f.nom}</option>)}
                </Select>
              </div>
              <div>
                <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.groupe')}</label>
                <Select className={selectBase} aria-label={t('products:form.groupe')} value={form.groupe} onChange={(e) => setForm((p) => ({ ...p, groupe: e.target.value }))}>
                  <option value="">-</option>
                  {groupes.map(g => <option key={g.id} value={g.id}>{g.nom}</option>)}
                </Select>
              </div>
            </div>
            )}
          </div>

          {/* Section: Tarification */}
          <div className="bg-slate-50 rounded-lg border border-slate-200 p-3">
            <h4 className="text-caption font-black uppercase tracking-widest text-slate-500 mb-2 flex items-center gap-1.5">
              <DollarSign size={12} /> {t('products:form.sections.pricing')}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
              <div>
                <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.cost_price')} (HT)</label>
                <div className="flex">
                  <Input type="number" className={`${inputBase} rounded-r-none border-r-0`} aria-label={t('products:form.cost_price')} value={form.cost_price} onChange={(e) => handleCostPriceChange(e.target.value)} step="0.01" required />
                  <span className="px-3 flex items-center bg-slate-100 border border-slate-200 border-l-0 rounded-r-lg text-slate-500 text-sm font-medium">F</span>
                </div>
              </div>
              <div>
                <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.selling_price')} (TTC)</label>
                <div className="flex">
                  <Input type="number" className={`${inputBase} rounded-r-none border-r-0 font-semibold text-indigo-600`} aria-label={t('products:form.selling_price')} value={form.selling_price} onChange={(e) => setForm((p) => ({ ...p, selling_price: e.target.value }))} onBlur={handleSellingPriceBlur} step="1" min="0" required />
                  <span className="px-3 flex items-center bg-slate-100 border border-slate-200 border-l-0 rounded-r-lg text-slate-500 text-sm font-medium">F</span>
                </div>
                {sellingPriceHT > 0 && (
                  <p className="text-caption text-slate-400 mt-1">HT : {Math.round(sellingPriceHT)} F</p>
                )}
              </div>
              <div>
                <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.tva')}</label>
                <Select className={selectSm} aria-label={t('products:form.tva')} value={form.tva} onChange={(e) => handleTvaChange(e.target.value)} disabled={loadingTVA}>
                  {tvaList.map((t) => (
                    <option key={t.id} value={t.taux}>{t.taux}% {t.libelle ? `(${t.libelle})` : ''}</option>
                  ))}
                  {tvaList.length > 0 && form.tva !== '' &&
                    !tvaList.some(t => parseFloat(String(t.taux)) === tvaRate) && (
                    <option value={form.tva}>{form.tva}%</option>
                  )}
                </Select>
              </div>
              <div>
                <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.margin_coeff')}</label>
                <Input
                  type="number"
                  className={`${inputBase} font-bold ${coefMultiplicateur < 1 ? 'text-red-600' : 'text-indigo-600'}`}
                  aria-label={t('products:form.margin_coeff')}
                  value={coefInput !== '' ? coefInput : (costPrice > 0 ? coefMultiplicateur.toFixed(3) : '')}
                  onChange={(e) => handleCoefChange(e.target.value)}
                  onBlur={handleCoefBlur}
                  step="any"
                  min="0"
                  placeholder="1.30"
                />
              </div>
              <div>
                <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.margin_percent')}</label>
                <Input
                  type="number"
                  className={`${inputBase} font-bold ${pourcMarge < 0 ? 'text-red-600' : 'text-emerald-600'}`}
                  aria-label={t('products:form.margin_percent')}
                  value={marginPercentInput !== '' ? marginPercentInput : (costPrice > 0 ? pourcMarge.toFixed(1) : '')}
                  onChange={(e) => handleMarginPercentChange(e.target.value)}
                  onBlur={handleMarginPercentBlur}
                  step="0.1"
                  min="0"
                  max="99.9"
                  placeholder="20"
                />
              </div>
              <div>
                <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:marge_ht_label')}</label>
                <div className={`${inputSm} flex items-center justify-center font-bold ${margeHT < 0 ? 'text-red-600' : 'text-emerald-600'}`}>{Math.round(margeHT)} F</div>
              </div>
            </div>
            {costPrice > 0 && sellingPriceTTC > 0 && margeHT < 0 && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700" role="alert">
                <AlertTriangle className="size-4 shrink-0" />
                <span className="text-xs font-semibold">{t('products:form.negative_margin_warning')}</span>
              </div>
            )}
          </div>

          {/* Section: Options */}
          <div className="bg-slate-50 rounded-lg border border-slate-200 p-3">
            {sectionHeaderButton('options', <Package size={12} />, t('products:form.sections.options'))}
            {!collapsed.options && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {!isService && (
            <div
              className="flex items-center gap-3 p-2.5 rounded-lg border bg-white border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer"
              role="checkbox"
              aria-checked={form.use_lot_management}
              tabIndex={0}
              onClick={() => setForm((p) => ({ ...p, use_lot_management: !p.use_lot_management }))}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setForm((p) => ({ ...p, use_lot_management: !p.use_lot_management }));
                }
              }}
            >
              <Checkbox checked={form.use_lot_management} onCheckedChange={(checked) => setForm((p) => ({ ...p, use_lot_management: !!checked }))} onClick={(e) => e.stopPropagation()} tabIndex={-1} aria-hidden="true" />
              <div>
                <span className="text-sm font-medium text-slate-800">{t('products:form.lot_management')}</span>
                <p className="text-caption text-slate-400">{t('products:form.lot_management_desc')}</p>
              </div>
            </div>
            )}
            <div
              className="flex items-center gap-3 p-2.5 rounded-lg border bg-blue-50 border-blue-100 hover:bg-blue-100 transition-colors cursor-pointer"
              role="checkbox"
              aria-checked={form.requires_prescription}
              tabIndex={0}
              onClick={() => setForm(p => ({ ...p, requires_prescription: !p.requires_prescription }))}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setForm(p => ({ ...p, requires_prescription: !p.requires_prescription }));
                }
              }}
            >
              <Checkbox checked={form.requires_prescription} onCheckedChange={(checked) => setForm(p => ({ ...p, requires_prescription: !!checked }))} onClick={(e) => e.stopPropagation()} tabIndex={-1} aria-hidden="true" />
              <div>
                <span className="text-sm font-medium text-slate-800">{t('products:form.requires_prescription')}</span>
                <p className="text-caption text-slate-400">{t('products:form.prescription_desc')}</p>
              </div>
            </div>
          </div>
            )}
          </div>

          {/* Section: Alerte comptoir */}
          <div className="bg-red-50 rounded-lg border border-red-100 p-3">
            {sectionHeaderButton('counter_alert', <AlertTriangle size={12} />, t('products:counter_alert_message'), 'text-red-600')}
            {!collapsed.counter_alert && (
              <>
            <textarea
              className="w-full rounded-lg border border-slate-200 bg-white hover:border-slate-300 focus:border-red-400 focus:ring-1 focus:ring-red-100 transition-all min-h-[60px] text-sm p-2 outline-none"
              aria-label={t('products:counter_alert_message')}
              placeholder={t('products:counter_alert_placeholder')}
              value={form.message_alerte || ''}
              onChange={(e) => setForm((p) => ({ ...p, message_alerte: e.target.value }))}
            />
            <p className="text-caption text-slate-400 mt-1">{t('products:counter_alert_description')}</p>
              </>
            )}
          </div>

          {/* Section: Réserve */}
          {!isService && (
          <div className="bg-indigo-50/50 rounded-lg border border-indigo-100 p-3">
            <div className="flex items-center justify-between mb-2">
              <button
                type="button"
                onClick={() => toggleSection('reserve')}
                aria-expanded={!collapsed.reserve}
                className="flex-1 flex items-center gap-2 text-left"
              >
                <Layers className="text-indigo-600 size-4" />
                <div>
                  <h4 className="text-sm font-semibold text-indigo-600">{t('products:form.reserve_title')}</h4>
                  <p className="text-caption text-indigo-400 font-medium">{t('products:form.reserve_desc')}</p>
                </div>
                <ChevronDown className={`ml-auto size-4 shrink-0 text-indigo-400 transition-transform ${collapsed.reserve ? '-rotate-90' : ''}`} />
              </button>
              <Checkbox checked={form.has_reserve_storage} aria-label={t('products:form.reserve_title')} onCheckedChange={(checked) => {
                const isChecked = !!checked;
                setForm(p => ({ ...p, has_reserve_storage: isChecked, capacite_rayon: (isChecked && (p.capacite_rayon === '0' || !p.capacite_rayon)) ? '50' : p.capacite_rayon, min_rayon: (isChecked && (p.min_rayon === '0' || !p.min_rayon)) ? '10' : p.min_rayon }));
              }} />
            </div>
            {!collapsed.reserve && form.has_reserve_storage && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.rayon_capacity')}</label>
                  <Input type="number" className={inputBase} aria-label={t('products:form.rayon_capacity')} placeholder={t('products:form.placeholder_capacity')} value={form.capacite_rayon} onChange={(e) => setForm(p => ({ ...p, capacite_rayon: e.target.value }))} />
                  <p className="text-xs text-slate-400 mt-1">{t('products:form.capacity_desc')}</p>
                </div>
                <div>
                  <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.rayon_reorder_threshold')}</label>
                  <Input type="number" className={inputBase} aria-label={t('products:form.rayon_reorder_threshold')} placeholder={t('products:form.placeholder_reorder')} value={form.min_rayon} onChange={(e) => setForm(p => ({ ...p, min_rayon: e.target.value }))} />
                  <p className="text-xs text-slate-400 mt-1">{t('products:form.reorder_desc')}</p>
                </div>
              </div>
            )}
          </div>
          )}

          {/* Pathologie Chronique */}
          <div className="bg-emerald-50/40 rounded-lg border border-emerald-100 p-3">
            {sectionHeaderButton('chronic', <AlertTriangle size={12} />, t('products:form.chronic_pathology'), 'text-emerald-700')}
            {!collapsed.chronic && (
          <div
            className={`p-3 rounded-lg border transition-all cursor-pointer ${form.is_chronic ? 'bg-emerald-50 border-emerald-100' : 'bg-white border-slate-200 hover:bg-slate-100'}`}
            role="checkbox"
            aria-checked={form.is_chronic}
            tabIndex={0}
            onClick={() => setForm((p) => ({ ...p, is_chronic: !p.is_chronic }))}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setForm((p) => ({ ...p, is_chronic: !p.is_chronic }));
              }
            }}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Checkbox checked={form.is_chronic} onCheckedChange={(checked) => setForm((p) => ({ ...p, is_chronic: !!checked }))} onClick={(e) => e.stopPropagation()} tabIndex={-1} aria-hidden="true" />
                <div>
                  <span className="text-sm font-medium text-slate-800">{t('products:form.chronic_pathology')}</span>
                  <p className="text-xs text-slate-500">{t('products:form.chronic_desc')}</p>
                </div>
              </div>
              {form.is_chronic && (
                <div className="w-full md:w-48">
                  <label className="block text-caption font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{t('products:form.treatment_duration')}</label>
                  <div className="flex">
                    <Input type="number" className={`${inputSm} rounded-r-none border-r-0`} aria-label={t('products:form.treatment_duration')} value={form.default_treatment_days} onChange={(e) => setForm((p) => ({ ...p, default_treatment_days: e.target.value }))} min={1} />
                    <span className="px-3 flex items-center bg-slate-100 border border-slate-200 border-l-0 rounded-r-lg text-slate-500 text-xs font-medium">{t('common:days')}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
            )}
          </div>

          <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-4 flex justify-end gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={loading}>
              {t('common:cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={loading} className="gap-1.5">
              {loading ? <Loader2 className="size-4 animate-spin" /> : <><Save className="size-4" />{isEditMode ? t('common:save') : t('products:actions.create')}</>}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}