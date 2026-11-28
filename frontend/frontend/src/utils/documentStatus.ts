import type { TFunction } from 'i18next';

const PROMIS_STATUS_KEYS: Record<string, string> = {
  ATT: 'promis.status_att',
  PRET: 'promis.status_pret',
  DEL: 'promis.status_del',
  ANN: 'promis.status_ann',
};

const COUPON_STATUS_KEYS: Record<string, string> = {
  ACTIF: 'coupon.status_actif',
  UTILISE: 'coupon.status_utilise',
  EXPIRE: 'coupon.status_expire',
  ANNULE: 'coupon.status_annule',
};

export const translatePromisStatus = (status: string, t: TFunction, fallback?: string): string => {
  const key = PROMIS_STATUS_KEYS[status];
  return key ? String(t(key)) : (fallback || status);
};

export const translateCouponStatus = (status: string, t: TFunction, fallback?: string): string => {
  const key = COUPON_STATUS_KEYS[status];
  return key ? String(t(key)) : (fallback || status);
};
