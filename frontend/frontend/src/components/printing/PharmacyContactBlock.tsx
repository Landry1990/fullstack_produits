import type { TFunction } from 'i18next';
import { MapPin, Phone, Mail } from 'lucide-react';

interface PharmacyContactInfo {
  address?: string;
  post_box?: string;
  city?: string;
  phone?: string;
  phone2?: string;
  email?: string;
  niu?: string;
  registre_commerce?: string;
}

export function PharmacyContactBlock({ settings, t }: { settings: PharmacyContactInfo; t: TFunction }) {
  return (
    <div className="space-y-1 text-base-content/60 max-w-sm text-label">
      <div className="whitespace-pre-line leading-tight italic flex items-start gap-1">
        {settings.address && <MapPin className="w-2.5 h-2.5 mt-0.5 shrink-0 text-base-content/40" />}
        <span>{settings.address}</span>
      </div>
      {(settings.post_box || settings.city) && (
        <div className="break-words">
          {[settings.post_box ? `${t('invoice.post_box')}: ${settings.post_box}` : '', settings.city].filter(Boolean).join(' — ')}
        </div>
      )}
      <div className="flex flex-col gap-0.5 mt-2 font-bold text-base-content/90">
        {(settings.phone || settings.phone2) && (
          <div className="flex items-center gap-1">
            <Phone className="w-2.5 h-2.5 shrink-0 text-base-content/40" />
            <span>{settings.phone}{settings.phone2 ? ` | ${settings.phone2}` : ''}</span>
          </div>
        )}
        {settings.email && (
          <div className="flex items-center gap-1">
            <Mail className="w-2.5 h-2.5 shrink-0 text-base-content/40" />
            <span>{settings.email}</span>
          </div>
        )}
        <div className="flex items-center gap-1 uppercase">
          {settings.niu && <span>{t('invoice.niu')} : {settings.niu} |</span>}
          {settings.registre_commerce && <span>{t('invoice.rc')} : {settings.registre_commerce}</span>}
        </div>
      </div>
    </div>
  );
}
