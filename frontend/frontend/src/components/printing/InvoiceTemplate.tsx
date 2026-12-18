import { useEffect, useState } from 'react';
import { Phone, User, Calendar, CreditCard } from 'lucide-react';
import { formatDate as formatLocaleDate } from '../../utils/dateUtils';
import { formatNumber, formatCurrency, formatCurrencyPrecise } from '../../utils/formatters';
import { useTranslation } from 'react-i18next';
import { useDocumentLocale } from '../../context/PharmacySettingsContext';
import { PharmacyContactBlock } from './PharmacyContactBlock';

// Interfaces matching FacturePrintSerializer
export interface InvoiceClient {
  id?: number;
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
  niu?: string;
}

export interface InvoiceItem {
  produit_nom: string;
  produit_id?: number;
  quantity: number;
  selling_price: number; // TTC
  discount: number; // Remise unitaire
  tva: number;
  total_ligne?: number;
  cip?: string; // Code13Ref
  stock_lot?: unknown;
  lot?: string;
  date_expiration?: string;
}

export interface TvaAnalysisItem {
  taux: number; // ou string
  base_ht: number;
  montant_tva: number;
}

export interface InvoiceData {
  id: number;
  numero_facture: string;
  date: string;
  client: InvoiceClient | null;
  produits: InvoiceItem[];
  total_ht: number;
  total_tva: number;
  total_ttc: number;
  arrondi_5f?: boolean;
  ecart_arrondi?: number;
  remise: number;
  vendeur_nom?: string;
  validated_by_name?: string;
  type: string;
  status: string; // Added status
  montant_recu?: number;
  montant_rendu?: number;
  mode_reglement?: string;
  tva_analysis?: TvaAnalysisItem[];
  total_lettres?: string; // Added total_lettres
  notes?: string;
  client_name_override?: string;
  part_client?: number;
  part_assurance?: number;
  ayant_droit_details?: {
    nom: string;
    matricule: string;
    societe?: string;
  };
  client_solde_depot?: string;
}

export interface PharmacySettings {
  pharmacy_name: string;
  address: string;
  post_box?: string;
  city?: string;
  phone?: string;
  phone2?: string;
  email?: string;
  ticket_footer_message: string;
  niu?: string;
  registre_commerce?: string;
  pharmacist_name?: string;
  show_pharmacist_on_documents?: boolean;
  logo?: string;
  primary_color?: string;
}

interface InvoiceTemplateProps {
  settings: PharmacySettings;
  data: InvoiceData;
  isBonDeLivraison?: boolean;
  paperSize?: 'A4' | 'A5' | 'A5L';
}

const formatDate = (dateStr: string, locale?: string) => formatLocaleDate(dateStr, locale);

const formatExpiryDate = (dateStr: string) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear()).slice(-2);
  return `${month}/${year}`;
};

const calculateHTUnit = (priceTTC: number, tva: number) => {
  return priceTTC / (1 + (Number(tva) || 0) / 100);
};

function FooterItem({ label, value, valueClassName = '' }: { label: string; value: string; valueClassName?: string }) {
  return (
    <div className="flex items-center gap-1">{label}: <span className={`text-base-content/80 ${valueClassName}`}>{value}</span></div>
  );
}

function InvoiceQrCode({ text, size = 46 }: { text: string; size?: number }) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    import('bwip-js').then((mod) => {
      const bwip = (mod as unknown as { default?: typeof import('bwip-js') }).default || mod;
      const out = bwip.toSVG({ bcid: 'qrcode', text, scale: 3, includequietzone: true });
      if (!cancelled) setSvg(out);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [text]);
  if (!svg) return null;
  return (
    <div
      className="shrink-0 self-center [&>svg]:w-full [&>svg]:h-full"
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

const InvoiceTemplate: React.FC<InvoiceTemplateProps> = ({ settings, data, isBonDeLivraison, paperSize = 'A4' }) => {
  const { lang: docLang, locale: docLocale } = useDocumentLocale();
  const { t } = useTranslation('printing', { lng: docLang });
  const isA5 = paperSize === 'A5';
  const _isA5L = paperSize === 'A5L';
  const isSmallWidth = isA5;

  const totalQuantity = data.produits.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div data-theme="light" className={`relative bg-base-100 px-4 py-2 mx-auto text-base-content text-label leading-tight shadow-none print:shadow-none print:max-w-none print:w-full ${isA5 ? 'max-w-[148mm]' : 'max-w-[210mm]'}`} style={{ display: 'flex', flexDirection: 'column', fontFamily: "'Inter', 'Zenith Numeric', sans-serif" }}>

      {/* FILIGRANE — logo pharmacie (ou logo appli par défaut) en arrière-plan */}
      <img
        src={settings.logo || '/logo.png'}
        alt=""
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.06] pointer-events-none select-none"
        style={{ width: '52%' }}
      />

      {/* HEADER SECTION - SYNCED WITH IMAGE */}
      <div className="flex justify-between items-start mb-3 border-b-2 border-slate-900 pb-2">
        
        {/* Left: Pharmacy Info */}
        <div className="flex-1 flex items-start gap-4">
            {settings.logo && (
              <img src={settings.logo} alt={t('common:aria.logo')} className={`object-contain shrink-0 ${isSmallWidth ? 'w-14 h-14' : 'w-16 h-16'}`} />
            )}
            <div>
            <h1 className={`font-black uppercase tracking-tight text-base-content mb-1 leading-none ${isSmallWidth ? 'text-lg' : 'text-xl'}`}>
                {settings.pharmacy_name}
            </h1>
            
            <PharmacyContactBlock settings={settings} t={t} />
            </div>
        </div>

        {/* Right: Invoice Info Boxed + QR de vérification */}
        <div className="flex items-center gap-3 shrink-0">
            <InvoiceQrCode text={`${data.numero_facture}|${(data.date || '').slice(0, 10)}|${Math.round(Number(data.total_ttc))}`} size={isSmallWidth ? 52 : 64} />
            <div className="text-right">
                <div className="border-2 border-slate-900 text-base-content px-5 py-1 rounded-sm text-lg font-black mb-1 inline-block uppercase tracking-wider">
                    {isBonDeLivraison ? t('invoice.delivery_note') : (data.type === 'DEVIS' || data.status === 'PROFORMA' || data.status === 'PROF' ? t('invoice.quote') : t('invoice.invoice'))}
                </div>
                <div className="text-base-content/60 font-bold text-caption uppercase tracking-widest">
                    {t('invoice.ref')} : {data.numero_facture || data.id}
                </div>
            </div>
        </div>
      </div>

      {/* METADATA BOXES - SYNCED WITH IMAGE */}
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div className="bg-base-100 p-2.5 rounded-xl border border-base-200">
            <div className="text-micro uppercase tracking-widest font-black text-base-content/40 mb-1 border-b border-slate-100 pb-0.5">
                {t('invoice.client')}
            </div>
            <div className="flex flex-col gap-1 text-sm">
              <p className="font-bold text-base-content uppercase flex items-center gap-1"><User className="w-3 h-3 text-base-content/40" />{data.client_name_override || data.client?.name || t('invoice.walk_in_customer')}</p>
              {data.ayant_droit_details && (
                <p className="font-medium text-info">{t('invoice.beneficiary')}: {data.ayant_droit_details.nom}</p>
              )}
              {data.client?.address && <p>{data.client.address}</p>}
              {data.client?.phone && <p className="flex items-center gap-1"><Phone className="w-2.5 h-2.5 text-base-content/40" />{data.client.phone}</p>}
              {data.client_solde_depot && Number(data.client_solde_depot) > 0 && (
                <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-caption font-black text-base-content/50 uppercase tracking-tighter">{t('invoice.remaining_deposit')}</span>
                    <span className="font-black text-base-content text-sm">{formatCurrency(Number(data.client_solde_depot), docLocale)}</span>
                </div>
              )}
            </div>
        </div>

        <div className="bg-base-100 p-2.5 rounded-xl border border-base-200">
            <div className="text-micro uppercase tracking-widest font-black text-base-content/40 mb-1 border-b border-slate-100 pb-0.5">
                {t('invoice.invoice_details')}
            </div>
            <div className="space-y-1 text-label">
                <div className="flex justify-between">
                    <span className="text-base-content/60 flex items-center gap-1"><Calendar className="w-2.5 h-2.5 text-base-content/40" />{t('invoice.date')} :</span>
                    <span className="font-bold">{formatDate(data.date, docLocale)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1 mt-1">
                    <span className="text-base-content/60 flex items-center gap-1"><User className="w-2.5 h-2.5 text-base-content/40" />{t('invoice.entered_by')} :</span>
                    <span className="font-bold uppercase">{data.vendeur_nom || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-base-content/60 flex items-center gap-1"><CreditCard className="w-2.5 h-2.5 text-base-content/40" />{t('invoice.payment_method')} :</span>
                    <span className="font-bold uppercase text-success">{data.mode_reglement || t('invoice.cash')}</span>
                </div>
            </div>
        </div>
      </div>


      {/* PRODUCTS TABLE - PREMIUM COMPACT */}
      <div className="flex-grow">
        <table className="w-full mb-2 border-collapse">
            <thead className="table-header-group">
                <tr className="bg-base-200/50 text-base-content border-b-2 border-slate-900 text-micro uppercase tracking-[0.1em]">
                    <th className="py-1.5 px-2 text-left font-black rounded-l">{t('invoice.designation')}</th>
                    <th className="py-1.5 px-2 text-center font-black w-12">{t('invoice.qty')}</th>
                    <th className="py-1.5 px-2 text-right font-black w-24">{t('invoice.unit_price_ht')}</th>
                    <th className="py-1.5 px-2 text-right font-black w-20">{t('invoice.discount')}</th>
                    <th className="py-1.5 px-2 text-right font-black w-28 rounded-r">{t('invoice.total_ht')}</th>
                </tr>
            </thead>
            <tbody className="text-caption">
                {data.produits.map((item, _idx) => {
                    const htUnit = calculateHTUnit(item.selling_price, item.tva);
                    const totalLineNetHT = ((Number(item.selling_price) - Number(item.discount)) * item.quantity) / (1 + (Number(item.tva)||0)/100);
                    const infoParts: string[] = [];
                    if (item.cip) infoParts.push(`${t('invoice.cip')}: ${item.cip}`);
                    if (item.lot) infoParts.push(`${t('invoice.lot')}: ${item.lot}`);
                    if (item.date_expiration) infoParts.push(`${t('invoice.exp')}: ${formatExpiryDate(item.date_expiration)}`);

                    return (
                      <tr key={item.cip ?? item.produit_nom ?? `item-${item.lot}`} className="group border-b border-slate-50 hover:bg-base-200/30 transition-colors break-inside-avoid">
                          <td className="py-1 px-2">
                              <div className="font-bold text-base-content text-[9px] uppercase leading-tight">{item.produit_nom}</div>
                              {infoParts.length > 0 && (
                                <div className="text-[7.5px] text-base-content/55 font-mono mt-0.5 leading-tight">
                                  {infoParts.join(' | ')}
                                </div>
                              )}
                          </td>
                          <td className="py-1 px-2 text-center align-middle font-bold text-base-content">{item.quantity}</td>
                          <td className="py-1 px-2 text-right align-middle text-base-content/80 font-medium">{formatNumber(htUnit, 0, docLocale)}</td>
                          <td className="py-1 px-2 text-right align-middle text-red-400 font-medium">{item.discount > 0 ? `-${formatNumber(item.discount, 0, docLocale)}` : '-'}</td>
                          <td className="py-1 px-2 text-right align-middle font-black text-base-content text-[10px]">{formatNumber(totalLineNetHT, 0, docLocale)}</td>
                      </tr>
                    );
                })}
            </tbody>
        </table>
        
        <div className="px-3 py-1.5 bg-base-200/50 rounded-lg flex justify-between items-center text-micro uppercase font-bold text-base-content/40 tracking-widest">
             <div className="flex gap-6">
               <span>{t('invoice.lines')} : <span className="text-base-content">{data.produits.length}</span></span>
               <span>{t('invoice.items')} : <span className="text-base-content">{totalQuantity}</span></span>
             </div>
        </div>
      </div>

      {/* FOOTER AREA */}
      <div className="mt-3">
        <div className={`items-start border-t-2 border-slate-900 pt-2 ${isSmallWidth ? 'flex flex-col gap-3' : 'flex gap-5'}`}>

            {/* VAT Analysis & Text Amount — un seul cadre pour gagner de la hauteur */}
            <div className="flex-1">
                <div className="bg-base-200/50 rounded-lg border border-slate-100 overflow-hidden">
                  <div className="px-2 pt-1.5 text-micro uppercase tracking-widest font-black text-base-content/40">{t('invoice.vat_analysis')}</div>
                  <table className="w-full text-[9.5px] px-0">
                      <thead>
                          <tr className="text-base-content/40 font-bold border-b border-base-200">
                              <th className="py-1 px-2 text-left pb-1">{t('invoice.vat_code')}</th>
                              <th className="py-1 text-right pb-1">{t('invoice.rate')}</th>
                              <th className="py-1 text-right pb-1">{t('invoice.base_ht')}</th>
                              <th className="py-1 px-2 text-right pb-1">{t('invoice.vat_amount')}</th>
                          </tr>
                      </thead>
                      <tbody className="leading-tight">
                          {data.tva_analysis && data.tva_analysis.length > 0 ? (
                              data.tva_analysis.map((line, tvaIdx) => (
                                  <tr key={`tva-${line.taux}`} className="text-base-content/90">
                                      <td className="py-0.5 px-2 text-left font-bold uppercase">TVA-{tvaIdx+1}</td>
                                      <td className="py-0.5 text-right font-medium">{formatNumber(Number(line.taux), 2, docLocale)}%</td>
                                      <td className="py-0.5 text-right">{formatNumber(line.base_ht, 0, docLocale)}</td>
                                      <td className="py-0.5 px-2 text-right font-bold text-base-content">{formatNumber(line.montant_tva, 0, docLocale)}</td>
                                  </tr>
                              ))
                          ) : (
                            <tr className="text-base-content/90">
                                <td className="py-0.5 px-2 text-left font-bold">{t('invoice.vat_exo')}</td>
                                <td className="py-0.5 text-right">0%</td>
                                <td className="py-0.5 text-right">{formatNumber(data.total_ht, 0, docLocale)}</td>
                                <td className="py-0.5 px-2 text-right font-bold">0</td>
                            </tr>
                          )}
                      </tbody>
                  </table>
                </div>
            </div>

            {/* Totals & Signature — totaux sur une seule ligne horizontale */}
            <div className={isSmallWidth ? 'w-full' : 'shrink-0'}>
                <div className="flex items-stretch gap-2 mt-1">
                    {/* Segments HT / TVA / Remise / Écart */}
                    <div className="flex items-center gap-3 rounded-lg border border-slate-100 bg-base-200/50 px-3 py-1.5">
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-micro uppercase font-bold tracking-widest text-base-content/50">{t('invoice.subtotal_ht')}</span>
                            <span className="font-mono font-bold text-base-content">{formatCurrency(Math.round(Number(data.total_ht)), docLocale)}</span>
                        </div>
                        {Number(data.total_tva) > 0 && (
                          <div className="flex items-baseline gap-1.5 border-l border-slate-200 pl-3">
                              <span className="text-micro uppercase font-bold tracking-widest text-base-content/50">{t('invoice.taxes_tva')}</span>
                              <span className="font-mono font-bold text-base-content">{formatCurrency(Math.round(Number(data.total_tva)), docLocale)}</span>
                          </div>
                        )}
                        {data.remise > 0 && (
                          <div className="flex items-baseline gap-1.5 border-l border-slate-200 pl-3">
                              <span className="text-micro uppercase font-black tracking-widest text-error">{t('invoice.discount_label')}</span>
                              <span className="font-mono font-black text-error">-{formatCurrency(Math.round(Number(data.remise)), docLocale)}</span>
                          </div>
                        )}
                        {Number(data.ecart_arrondi) !== 0 && data.ecart_arrondi != null && (
                          <div className="flex items-baseline gap-1.5 border-l border-slate-200 pl-3">
                              <span className="text-micro uppercase font-bold tracking-widest text-base-content/50">{t('common:rounding_adjustment')}</span>
                              <span className="font-mono font-bold text-base-content/80">{`${Number(data.ecart_arrondi) > 0 ? '+' : ''}${formatCurrencyPrecise(Number(data.ecart_arrondi), docLocale)}`}</span>
                          </div>
                        )}
                    </div>

                    {/* NET À PAYER / TOTAL GÉNÉRAL */}
                    <div className={`rounded-lg px-3 py-1.5 shadow-sm flex items-center gap-2 ${
                      (data.part_assurance ?? 0) > 0
                        ? 'bg-base-200/50 border border-base-200 text-base-content'
                        : 'bg-slate-900 text-white'
                    }`}>
                      <span className="text-[8px] uppercase font-black tracking-[0.15em] text-base-content/40">
                        {(data.part_assurance ?? 0) > 0 ? t('invoice.total_general') : t('invoice.net_a_payer')}
                      </span>
                      <span className={`font-black font-mono tracking-tighter ${(data.part_assurance ?? 0) > 0 ? 'text-lg' : 'text-xl'}`}>
                        {data.arrondi_5f ? formatCurrencyPrecise(Number(data.total_ttc), docLocale) : formatCurrency(Math.round(Number(data.total_ttc)), docLocale)}
                      </span>
                    </div>
                </div>

                {/* Bloc Tiers-Payant (Patient/Assurance) — seconde ligne si besoin */}
                {(data.part_assurance ?? 0) > 0 && (
                  <div className="flex items-stretch gap-2 mt-1.5">
                    <div className="flex items-baseline gap-1.5 rounded-lg border border-slate-100 bg-base-200/50 px-3 py-1.5">
                        <span className="text-micro uppercase font-bold tracking-widest text-base-content/50">{t('invoice.part_patient')}</span>
                        <span className="font-mono font-bold text-base-content">{formatCurrency(Math.round(Number(data.part_client ?? 0)), docLocale)}</span>
                    </div>
                    <div className="bg-success rounded-lg shadow-sm text-white flex items-center gap-2 px-3 py-1.5 ring-1 ring-emerald-700/10">
                      <span className="text-micro uppercase font-black tracking-[0.1em]">{t('invoice.part_assurance')}</span>
                      <span className="font-mono font-black text-lg leading-none">
                        {data.arrondi_5f ? formatCurrencyPrecise(Number(data.part_assurance ?? 0), docLocale) : formatCurrency(Math.round(Number(data.part_assurance ?? 0)), docLocale)}
                      </span>
                    </div>
                  </div>
                )}

            </div>
        </div>

        {/* Montant en toutes lettres — pleine largeur, une seule ligne */}
        <div className="mt-2 flex items-baseline gap-2 bg-base-200/50 border border-slate-100 rounded-lg px-2 py-1.5">
            <span className="text-[8.5px] uppercase tracking-[0.15em] font-black text-base-content/40 shrink-0">{t('invoice.amount_in_words')}</span>
            <span className="font-bold italic text-base-content text-[11px] uppercase leading-tight tracking-tight whitespace-nowrap overflow-hidden text-ellipsis">
               {data.total_lettres || '---'}
            </span>
        </div>

        {/* LEGAL FOOTER */}
        <div className="mt-3 pt-2 border-t border-base-200 text-center">
            <p className="font-bold text-base-content text-[10.5px] mb-1">{settings.ticket_footer_message || t('invoice.thank_you')}</p>
            
            <div className="flex justify-center flex-wrap gap-x-8 gap-y-1 text-[8.5px] uppercase tracking-[0.1em] font-bold text-base-content/30">
               {settings.show_pharmacist_on_documents && settings.pharmacist_name && <FooterItem label={t('invoice.pharmacist')} value={settings.pharmacist_name} />}
               {settings.niu && <FooterItem label={t('invoice.niu')} value={settings.niu} />}
               {settings.registre_commerce && <FooterItem label={t('invoice.rc')} value={settings.registre_commerce} />}
               <FooterItem label={t('invoice.software')} value="ZENITH" valueClassName="uppercase" />
            </div>
        </div>
      </div>

    </div>
  );
};

export default InvoiceTemplate;
