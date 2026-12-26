import { createContext, use, useState, useEffect, useCallback, useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../services/api';
import { gooeyToast } from 'goey-toast';
import { useAuth } from './AuthContext';
import { useLicence } from './LicenceContext';
import { logger } from '../utils/logger'
import i18n from '../i18n';
import { setDocumentLanguage } from '../utils/documentLang';

export interface PharmacySettings {
  id: number;
  pharmacy_name: string;
  address: string;
  post_box?: string;
  city: string;
  country: string;
  phone: string;
  phone2?: string;
  email: string;
  niu: string;
  registre_commerce: string;
  ticket_footer_message: string;
  receipt_header: string;
  /** Dérivé de la licence (pharmacien_nom) — jamais persisté ni envoyé à l'API. */
  pharmacist_name?: string;
  show_pharmacist_on_documents?: boolean;
  logo?: string;
  coefficient_direct_commande?: string;
  taux_change_actif?: string;
  show_order_sale_margin?: boolean;
  /** Convention de péremption : 'LAST_DAY' (défaut) | 'FIRST_DAY'. */
  expiry_cutoff?: string;
  min_margin_threshold?: number;
  low_stock_threshold_days?: number;
  dormant_stock_days?: number;
  debt_alert_threshold?: string;
  ticket_paper_width?: number;
  currency_symbol?: string;
  locale?: string;
  auto_logout_timeout?: number;
  rappel_traitement_actif?: boolean;
  rappel_traitement_jours_avant?: number;
  availability_weight?: number;
  rotation_weight?: number;
  // WhatsApp Business API (Meta Cloud)
  whatsapp_enabled?: boolean;
  whatsapp_access_token?: string;
  whatsapp_phone_id?: string;
  whatsapp_business_id?: string;
  pharmacist_whatsapp_number?: string;
  // Telegram Bot
  telegram_enabled?: boolean;
  telegram_bot_token?: string;
  telegram_chat_id?: string;
  // Rapport Automatique Mensuel
  monthly_report_enabled?: boolean;
  monthly_report_day?: number;
  report_include_sales?: boolean;
  report_include_margin?: boolean;
  report_include_stock_health?: boolean;
  report_include_ruptures?: boolean;
  report_include_expiration?: boolean;
  report_include_top_products?: boolean;
  report_include_slow_moving?: boolean;
  report_include_debt?: boolean;
  report_include_financial_summary?: boolean;
  report_include_comparison?: boolean;
  report_recipients_email?: string;
  report_send_whatsapp?: boolean;
  report_send_telegram?: boolean;
  // Sécurité Caisse
  hide_cash_totals?: boolean;
  billetage_obligatoire?: boolean;
  // Rétention automatique (purge planifiée des données anciennes)
  retention_enabled?: boolean;
  retention_audit_days?: number;
  retention_activity_days?: number;
  retention_message_log_days?: number;
  retention_session_days?: number;
  retention_trash_days?: number;
  retention_draft_invoice_days?: number;
  retention_mouvement_stock_days?: number;
  // Modes de paiement
  disabled_payment_modes?: string[];
  custom_payment_modes?: { value: string; label: string }[];
  // Paramètres fiscaux
  regime_fiscal?: string;
  mode_imposition?: string;
  taux_accompte_reel?: number;
  taux_accompte_simplifie?: number;
  taux_cac?: number;
  taux_precompte_reel?: number;
  taux_precompte_simplifie?: number;
  taux_marge_brute?: number;
}

const DEFAULT_SETTINGS: PharmacySettings = {
  id: 1,
  pharmacy_name: 'ZENITH',
  address: '',
  post_box: '',
  city: 'Douala',
  country: 'Cameroun',
  phone: '',
  phone2: '',
  email: '',
  niu: '',
  registre_commerce: '',
  ticket_footer_message: 'Merci de votre visite!',
  receipt_header: '',
  pharmacist_name: '',
  show_pharmacist_on_documents: false,
  logo: undefined,
  coefficient_direct_commande: '1.35',
  taux_change_actif: '655.957',
  show_order_sale_margin: true,
  expiry_cutoff: 'LAST_DAY',
  min_margin_threshold: 1.34,
  low_stock_threshold_days: 15,
  dormant_stock_days: 90,
  debt_alert_threshold: '100000',
  ticket_paper_width: 80,
  currency_symbol: 'FCFA',
  locale: 'fr-FR',
  auto_logout_timeout: 15,
  rappel_traitement_actif: true,
  rappel_traitement_jours_avant: 7,
  hide_cash_totals: false,
  billetage_obligatoire: true,
  availability_weight: 60,
  rotation_weight: 40,
  whatsapp_enabled: false,
  whatsapp_access_token: '',
  whatsapp_phone_id: '',
  whatsapp_business_id: '',
  pharmacist_whatsapp_number: '',
  telegram_enabled: false,
  telegram_bot_token: '',
  telegram_chat_id: '',
  // Rapport Automatique Mensuel - valeurs par défaut
  monthly_report_enabled: true,
  monthly_report_day: 1,
  report_include_sales: true,
  report_include_margin: true,
  report_include_stock_health: true,
  report_include_ruptures: true,
  report_include_expiration: true,
  report_include_top_products: true,
  report_include_slow_moving: true,
  report_include_debt: true,
  report_include_financial_summary: true,
  report_include_comparison: false,
  report_recipients_email: '',
  report_send_whatsapp: false,
  report_send_telegram: false,
  // Rétention automatique - valeurs par défaut
  retention_enabled: false,
  retention_audit_days: 730,
  retention_activity_days: 365,
  retention_message_log_days: 365,
  retention_session_days: 90,
  retention_trash_days: 90,
  retention_draft_invoice_days: 30,
  retention_mouvement_stock_days: 1095,
};

interface SettingsWarning {
  code: string;
  message: string;
  params?: Record<string, string>;
}

interface PharmacySettingsContextType {
  settings: PharmacySettings;
  loading: boolean;
  error: string | null;
  updateSettings: (updates: Partial<PharmacySettings>) => Promise<PharmacySettings>;
  uploadLogo: (file: File) => Promise<PharmacySettings>;
  removeLogo: () => Promise<PharmacySettings>;
  refetch: () => Promise<void>;
}

const PharmacySettingsContext = createContext<PharmacySettingsContextType | undefined>(undefined);

export const PharmacySettingsProvider = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation('settings');
  const [settings, setSettings] = useState<PharmacySettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { syncTime, isAuthenticated } = useAuth();
  const { licence } = useLicence();

  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get<PharmacySettings & { server_time: string }>('pharmacy-settings/');
      if (data.server_time) syncTime(data.server_time);
      setSettings(data);
      setError(null);
    } catch (err) {
      logger.error('Error fetching pharmacy settings:', err);
      setError(i18n.t('common:errors.settings_load'));
      // On conserve les derniers settings connus : un échec réseau ou un
      // redémarrage backend ne doit pas vider l'en-tête des tickets.
    } finally {
      setLoading(false);
    }
  }, [syncTime]);

  const updateSettings = useCallback(async (updates: Partial<PharmacySettings>) => {
    try {
      // pharmacist_name est dérivé de la licence : on ne le renvoie pas à l'API
      const { pharmacist_name: _ignored, ...payload } = updates;
      const { data } = await api.put<PharmacySettings & { warnings?: SettingsWarning[] }>('pharmacy-settings/', payload);
      const { warnings, ...saved } = data;
      setSettings(saved);
      gooeyToast.success(t('messages.settings_saved'));
      // Alertes de cohérence non bloquantes remontées par le backend
      // (ex. canal activé sans token) — message serveur en fallback i18n.
      warnings?.forEach((w) => {
        gooeyToast.warning(
          t(`warnings.${w.code}`, { ...w.params, defaultValue: w.message }),
          { duration: 10000 }
        );
      });
      return saved;
    } catch (err) {
      logger.error('Error updating pharmacy settings:', err);
      gooeyToast.error(t('messages.settings_save_error'));
      throw err;
    }
  }, [t]);

  const uploadLogo = useCallback(async (file: File) => {
    try {
      const formData = new FormData();
      formData.append('logo', file);
      const { data } = await api.put<PharmacySettings>('pharmacy-settings/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSettings(data);
      gooeyToast.success(t('messages.logo_uploaded'));
      return data;
    } catch (err) {
      logger.error('Error uploading logo:', err);
      gooeyToast.error(t('messages.logo_upload_error'));
      throw err;
    }
  }, [t]);

  const removeLogo = useCallback(async () => {
    try {
      const { data } = await api.put<PharmacySettings>('pharmacy-settings/', { logo: '' });
      setSettings(data);
      gooeyToast.success(t('messages.logo_removed'));
      return data;
    } catch (err) {
      logger.error('Error removing logo:', err);
      gooeyToast.error(t('messages.logo_remove_error'));
      throw err;
    }
  }, [t]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchSettings();
    } else {
      setLoading(false);
    }
  }, [fetchSettings, isAuthenticated]);

  // Retry automatique tant que le dernier chargement a échoué (backend
  // redémarré, coupure réseau) : l'en-tête ticket revient sans déconnexion.
  useEffect(() => {
    if (!error || !isAuthenticated) return;
    const id = setInterval(fetchSettings, 20000);
    return () => clearInterval(id);
  }, [error, isAuthenticated, fetchSettings]);

  // On fusionne les paramètres avec le nom de la pharmacie provenant de la licence
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const effectiveSettings = {
    ...settings,
    pharmacy_name: licence?.pharmacie_nom || settings.pharmacy_name,
    pharmacist_name: licence?.pharmacien_nom || ''
  };

  // Synchronise la langue des documents (utils/documentLang) pour les helpers
  // non-React, et précharge les namespaces i18n de cette langue pour que
  // i18n.getFixedT(docLang) fonctionne hors composants.
  useEffect(() => {
    const locale = effectiveSettings.locale || 'fr-FR';
    setDocumentLanguage(locale);
    const docLang = locale.toLowerCase().startsWith('en') ? 'en' : 'fr';
    // Namespaces utilisés par les documents générés (impression HTML + PDF).
    // loadNamespaces les enregistre ET les charge pour la langue courante ;
    // loadLanguages(docLang) charge ensuite tous les ns connus pour docLang
    // (i18next met en cache — pas de requête si déjà chargées).
    const docNamespaces = ['printing', 'reports', 'stock', 'cash_journal', 'cash_closings', 'monthly_report', 'orders', 'products', 'supplier_stats', 'dashboard', 'caisse', 'sales', 'creances', 'common'];
    void i18n.loadNamespaces(docNamespaces).then(() => i18n.loadLanguages(docLang));
  }, [effectiveSettings.locale]);

  // Mémoriser l'objet value pour éviter les re-renders inutiles
  const contextValue = useMemo(() => ({
    settings: effectiveSettings,
    loading,
    error,
    updateSettings,
    uploadLogo,
    removeLogo,
    refetch: fetchSettings
  }), [effectiveSettings, loading, error, updateSettings, uploadLogo, removeLogo, fetchSettings]);

  return (
    <PharmacySettingsContext.Provider value={contextValue}>
      {children}
    </PharmacySettingsContext.Provider>
  );
};

export const usePharmacySettings = () => {
  const context = use(PharmacySettingsContext);
  if (context === undefined) {
    throw new Error('usePharmacySettings must be used within a PharmacySettingsProvider');
  }
  return context;
};

/**
 * Langue/locale à utiliser pour les documents générés (impression, PDF).
 *
 * Découplée de la langue de l'interface (i18n.language) : la source de vérité
 * est `PharmacySettings.locale` ('fr-FR' | 'en-US'). Défaut français tant que
 * les paramètres ne sont pas chargés.
 *
 * - `lang`   : 'fr' | 'en' — pour `useTranslation(ns, { lng: lang })`
 * - `locale` : 'fr-FR' | 'en-US' — pour toLocaleString / Intl.NumberFormat
 */
export const useDocumentLocale = (): { lang: 'fr' | 'en'; locale: string } => {
  const { settings } = usePharmacySettings();
  const locale = settings?.locale || 'fr-FR';
  const lang: 'fr' | 'en' = locale.toLowerCase().startsWith('en') ? 'en' : 'fr';
  return { lang, locale };
};
