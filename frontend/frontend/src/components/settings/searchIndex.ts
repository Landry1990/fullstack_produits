import type { TabId } from './types'

/**
 * Index de recherche des paramètres — ~70 entrées couvrant les champs
 * PharmacySettings et InvoiceSettings répartis dans les onglets du
 * formulaire. Chaque entrée pointe vers une ancre DOM
 * `data-settings-section="<tab>:<section>"` posée sur la carte de section.
 */
export interface SettingSearchEntry {
  /** Clé du paramètre (affichée en <code> dans les résultats) */
  field: string
  tab: TabId
  /** Suffixe de l'ancre DOM `data-settings-section` */
  section: string
  /** Clé i18n du libellé du champ (namespace pharmacy_settings) */
  labelKey: string
  /** Clé i18n du titre de section (namespace pharmacy_settings) */
  sectionKey: string
}

export const SETTINGS_SEARCH_INDEX: SettingSearchEntry[] = [
  // ── Général · Identité ─────────────────────────────────────────────
  { field: 'pharmacy_name', tab: 'general', section: 'identity', labelKey: 'labels.pharmacy_name', sectionKey: 'sections.identity' },
  { field: 'logo', tab: 'general', section: 'identity', labelKey: 'labels.logo', sectionKey: 'sections.identity' },
  { field: 'niu', tab: 'general', section: 'identity', labelKey: 'labels.niu', sectionKey: 'sections.identity' },
  { field: 'registre_commerce', tab: 'general', section: 'identity', labelKey: 'labels.rccm', sectionKey: 'sections.identity' },
  // ── Général · Contact ──────────────────────────────────────────────
  { field: 'address', tab: 'general', section: 'contact', labelKey: 'labels.address', sectionKey: 'sections.contact' },
  { field: 'post_box', tab: 'general', section: 'contact', labelKey: 'labels.post_box', sectionKey: 'sections.contact' },
  { field: 'city', tab: 'general', section: 'contact', labelKey: 'labels.city', sectionKey: 'sections.contact' },
  { field: 'country', tab: 'general', section: 'contact', labelKey: 'labels.country', sectionKey: 'sections.contact' },
  { field: 'phone', tab: 'general', section: 'contact', labelKey: 'labels.phone', sectionKey: 'sections.contact' },
  { field: 'phone2', tab: 'general', section: 'contact', labelKey: 'labels.phone2', sectionKey: 'sections.contact' },
  { field: 'email', tab: 'general', section: 'contact', labelKey: 'labels.email', sectionKey: 'sections.contact' },
  // ── Général · Devise / Caisse / Paiements ──────────────────────────
  { field: 'currency_symbol', tab: 'general', section: 'currency', labelKey: 'labels.currency', sectionKey: 'labels.currency' },
  { field: 'billetage_obligatoire', tab: 'general', section: 'cash_register', labelKey: 'labels.billetage_obligatoire', sectionKey: 'sections.cash_register' },
  { field: 'disabled_payment_modes', tab: 'general', section: 'payment_modes', labelKey: 'sections.payment_modes', sectionKey: 'sections.payment_modes' },
  { field: 'custom_payment_modes', tab: 'general', section: 'payment_modes', labelKey: 'labels.add_custom_mode', sectionKey: 'sections.payment_modes' },
  // ── Impression · Ticket ────────────────────────────────────────────
  { field: 'receipt_header', tab: 'printing', section: 'ticket', labelKey: 'labels.receipt_header', sectionKey: 'sections.ticket' },
  { field: 'ticket_footer_message', tab: 'printing', section: 'ticket', labelKey: 'labels.ticket_footer', sectionKey: 'sections.ticket' },
  { field: 'show_pharmacist_on_documents', tab: 'printing', section: 'ticket', labelKey: 'labels.show_pharmacist', sectionKey: 'sections.ticket' },
  { field: 'auto_print_ticket', tab: 'printing', section: 'ticket', labelKey: 'labels.auto_print_ticket', sectionKey: 'sections.ticket' },
  { field: 'ticket_copies', tab: 'printing', section: 'ticket', labelKey: 'labels.ticket_copies', sectionKey: 'sections.ticket' },
  // ── Impression · Format / Multi-caisses / QZ Tray ──────────────────
  { field: 'ticket_paper_width', tab: 'printing', section: 'printing_format', labelKey: 'labels.paper_width', sectionKey: 'sections.printing_format' },
  { field: 'locale', tab: 'printing', section: 'printing_format', labelKey: 'labels.document_language', sectionKey: 'sections.printing_format' },
  { field: 'is_multi_caisse', tab: 'printing', section: 'multi_pos', labelKey: 'sections.multi_pos', sectionKey: 'sections.multi_pos' },
  { field: 'centralized_cash_register', tab: 'printing', section: 'multi_pos', labelKey: 'labels.centralized_cash_register', sectionKey: 'sections.multi_pos' },
  { field: 'qz_printer', tab: 'printing', section: 'qz_tray', labelKey: 'labels.qz_printer', sectionKey: 'sections.qz_tray' },
  { field: 'label_printer', tab: 'printing', section: 'qz_tray', labelKey: 'labels.label_printer', sectionKey: 'sections.qz_tray' },
  // ── Stocks · Alertes / Sécurité caisse / Commandes ─────────────────
  { field: 'low_stock_threshold_days', tab: 'stocks', section: 'alerts_system', labelKey: 'labels.low_stock_days', sectionKey: 'sections.alerts_system' },
  { field: 'dormant_stock_days', tab: 'stocks', section: 'alerts_system', labelKey: 'labels.dormant_stock_days', sectionKey: 'sections.alerts_system' },
  { field: 'expiry_cutoff', tab: 'stocks', section: 'alerts_system', labelKey: 'labels.expiry_cutoff', sectionKey: 'sections.alerts_system' },
  { field: 'debt_alert_threshold', tab: 'stocks', section: 'alerts_system', labelKey: 'labels.debt_threshold', sectionKey: 'sections.alerts_system' },
  { field: 'auto_logout_timeout', tab: 'stocks', section: 'alerts_system', labelKey: 'labels.auto_logout', sectionKey: 'sections.alerts_system' },
  { field: 'hide_cash_totals', tab: 'stocks', section: 'cash_security', labelKey: 'labels.hide_cash_totals', sectionKey: 'sections.cash_security' },
  { field: 'require_validator_password', tab: 'stocks', section: 'cash_security', labelKey: 'labels.require_validator_password', sectionKey: 'sections.cash_security' },
  { field: 'sudo_session_minutes', tab: 'stocks', section: 'cash_security', labelKey: 'labels.sudo_session_minutes', sectionKey: 'sections.cash_security' },
  { field: 'coefficient_direct_commande', tab: 'stocks', section: 'orders', labelKey: 'labels.coeff_direct', sectionKey: 'sections.orders' },
  { field: 'taux_change_actif', tab: 'stocks', section: 'orders', labelKey: 'labels.taux_change', sectionKey: 'sections.orders' },
  { field: 'show_order_sale_margin', tab: 'stocks', section: 'orders', labelKey: 'labels.show_order_sale_margin', sectionKey: 'sections.orders' },
  // ── Fiscalité ──────────────────────────────────────────────────────
  { field: 'regime_fiscal', tab: 'fiscal', section: 'fiscal', labelKey: 'labels.regime_fiscal', sectionKey: 'sections.fiscal' },
  { field: 'mode_imposition', tab: 'fiscal', section: 'fiscal', labelKey: 'labels.mode_imposition', sectionKey: 'sections.fiscal' },
  { field: 'taux_accompte_reel', tab: 'fiscal', section: 'fiscal', labelKey: 'labels.taux_acompte_reel', sectionKey: 'sections.fiscal' },
  { field: 'taux_accompte_simplifie', tab: 'fiscal', section: 'fiscal', labelKey: 'labels.taux_acompte_simplifie', sectionKey: 'sections.fiscal' },
  { field: 'taux_cac', tab: 'fiscal', section: 'fiscal', labelKey: 'labels.taux_cac', sectionKey: 'sections.fiscal' },
  { field: 'taux_marge_brute', tab: 'fiscal', section: 'fiscal', labelKey: 'labels.taux_marge_brute', sectionKey: 'sections.fiscal' },
  { field: 'taux_precompte_reel', tab: 'fiscal', section: 'fiscal', labelKey: 'labels.taux_precompte_reel', sectionKey: 'sections.fiscal' },
  { field: 'taux_precompte_simplifie', tab: 'fiscal', section: 'fiscal', labelKey: 'labels.taux_precompte_simplifie', sectionKey: 'sections.fiscal' },
  // ── Notifications ──────────────────────────────────────────────────
  { field: 'whatsapp_enabled', tab: 'notifications', section: 'whatsapp', labelKey: 'sections.whatsapp', sectionKey: 'sections.whatsapp' },
  { field: 'whatsapp_phone_id', tab: 'notifications', section: 'whatsapp', labelKey: 'labels.whatsapp_phone_id', sectionKey: 'sections.whatsapp' },
  { field: 'whatsapp_business_id', tab: 'notifications', section: 'whatsapp', labelKey: 'labels.whatsapp_account_id', sectionKey: 'sections.whatsapp' },
  { field: 'whatsapp_access_token', tab: 'notifications', section: 'whatsapp', labelKey: 'labels.whatsapp_token', sectionKey: 'sections.whatsapp' },
  { field: 'pharmacist_whatsapp_number', tab: 'notifications', section: 'whatsapp', labelKey: 'labels.pharmacist_whatsapp', sectionKey: 'sections.whatsapp' },
  { field: 'telegram_enabled', tab: 'notifications', section: 'telegram', labelKey: 'sections.telegram', sectionKey: 'sections.telegram' },
  { field: 'telegram_bot_token', tab: 'notifications', section: 'telegram', labelKey: 'labels.telegram_bot_token', sectionKey: 'sections.telegram' },
  { field: 'telegram_chat_id', tab: 'notifications', section: 'telegram', labelKey: 'labels.telegram_chat_id', sectionKey: 'sections.telegram' },
  // ── Rapports automatiques ──────────────────────────────────────────
  { field: 'monthly_report_enabled', tab: 'reports', section: 'monthly_report', labelKey: 'labels.monthly_report_enabled', sectionKey: 'sections.monthly_report' },
  { field: 'monthly_report_day', tab: 'reports', section: 'monthly_report', labelKey: 'labels.monthly_report_day', sectionKey: 'sections.monthly_report' },
  { field: 'report_recipients_email', tab: 'reports', section: 'monthly_report', labelKey: 'labels.report_recipients', sectionKey: 'sections.monthly_report' },
  { field: 'report_send_whatsapp', tab: 'reports', section: 'monthly_report', labelKey: 'labels.report_send_whatsapp', sectionKey: 'sections.monthly_report' },
  { field: 'report_send_telegram', tab: 'reports', section: 'monthly_report', labelKey: 'labels.report_send_telegram', sectionKey: 'sections.monthly_report' },
  { field: 'report_include_sales', tab: 'reports', section: 'report_items', labelKey: 'report_items.sales', sectionKey: 'sections.report_items' },
  { field: 'report_include_margin', tab: 'reports', section: 'report_items', labelKey: 'report_items.margins', sectionKey: 'sections.report_items' },
  { field: 'report_include_stock_health', tab: 'reports', section: 'report_items', labelKey: 'report_items.stock_health', sectionKey: 'sections.report_items' },
  { field: 'report_include_ruptures', tab: 'reports', section: 'report_items', labelKey: 'report_items.ruptures', sectionKey: 'sections.report_items' },
  { field: 'report_include_expiration', tab: 'reports', section: 'report_items', labelKey: 'report_items.expiration', sectionKey: 'sections.report_items' },
  { field: 'report_include_top_products', tab: 'reports', section: 'report_items', labelKey: 'report_items.top_products', sectionKey: 'sections.report_items' },
  { field: 'report_include_slow_moving', tab: 'reports', section: 'report_items', labelKey: 'report_items.slow_moving', sectionKey: 'sections.report_items' },
  { field: 'report_include_debt', tab: 'reports', section: 'report_items', labelKey: 'report_items.debt', sectionKey: 'sections.report_items' },
  { field: 'report_include_financial_summary', tab: 'reports', section: 'report_items', labelKey: 'report_items.financial', sectionKey: 'sections.report_items' },
  { field: 'report_include_comparison', tab: 'reports', section: 'report_items', labelKey: 'report_items.comparison', sectionKey: 'sections.report_items' },
  // ── TVA / Postes de vente (onglets dédiés) ─────────────────────────
  { field: 'tva', tab: 'tva', section: 'tva', labelKey: 'sections.tva', sectionKey: 'sections.tva' },
  { field: 'postes_vente', tab: 'postes_vente', section: 'postes_vente', labelKey: 'postes_vente.title', sectionKey: 'postes_vente.title' },
]

/** Onglet → clé `tabs.*` de la locale (postes_vente ↔ sales_points). */
export const TAB_LABEL_KEY: Record<TabId, string> = {
  general: 'tabs.general',
  printing: 'tabs.printing',
  stocks: 'tabs.stocks',
  tva: 'tabs.tva',
  fiscal: 'tabs.fiscal',
  notifications: 'tabs.notifications',
  reports: 'tabs.reports',
  postes_vente: 'tabs.sales_points',
}

const normalize = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Filtre l'index sur la requête (insensible casse + accents).
 * `resolve` traduit une clé i18n — injecté pour rester testable sans i18next.
 */
export function filterSettingsEntries(
  query: string,
  resolve: (key: string) => string,
): SettingSearchEntry[] {
  const q = normalize(query.trim())
  if (q.length < 2) return []
  return SETTINGS_SEARCH_INDEX.filter((e) =>
    normalize(resolve(e.labelKey)).includes(q)
    || normalize(e.field).includes(q)
    || normalize(resolve(e.sectionKey)).includes(q)
  )
}
