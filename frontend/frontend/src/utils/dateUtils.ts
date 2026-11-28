import i18n from '../i18n';

/**
 * Fonctions utilitaires pour formater les dates selon la langue courante (fr/en)
 * 
 * ⚠️ RÈGLE ABSOLUE — Envoi de dates vers l'API :
 *   Toujours utiliser toApiDateTime() ou toApiDate() pour construire les paramètres
 *   de filtre envoyés au backend. Ces fonctions incluent toujours l'offset timezone
 *   local (+HH:mm) afin que Django puisse convertir correctement vers UTC.
 *   Ne jamais envoyer de chaîne de date sans timezone (ex: "2026-07-10T00:00:00"
 *   sans offset) car Django l'interpréterait en UTC et décalerait d'une heure.
 */

/**
 * Convertit une Date en chaîne ISO avec timezone locale pour envoi à l'API.
 * Format : YYYY-MM-DDTHH:mm:ss+HH:mm
 * À utiliser pour tous les paramètres date_debut / date_fin envoyés au backend.
 */
export const toApiDateTime = (date: Date): string => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    const seconds = pad(date.getSeconds());
    const tzOffset = -date.getTimezoneOffset();
    const tzSign = tzOffset >= 0 ? '+' : '-';
    const tzH = pad(Math.floor(Math.abs(tzOffset) / 60));
    const tzM = pad(Math.abs(tzOffset) % 60);
    return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${tzSign}${tzH}:${tzM}`;
};

/**
 * Retourne 23:59:59 du jour donné avec timezone locale.
 * À utiliser pour le paramètre date_fin d'un filtre journalier.
 */
export const toApiDateEnd = (date: Date): string => {
    const d = new Date(date);
    d.setHours(23, 59, 59, 999);
    return toApiDateTime(d);
};

/**
 * Détermine la locale à utiliser selon la langue courante
 */
export const getLocale = () => {
    const lng = i18n.language;
    if (lng && lng.startsWith('en')) return 'en-US'; // mm/dd/yyyy (US style as requested by user)
    return 'fr-FR'; // dd/mm/yyyy
};

/**
 * Retourne la date locale au format YYYY-MM-DD (évite les problèmes UTC)
 * 
 * Ex: new Date() à 23h30 UTC+1 → "2026-05-12" (pas "2026-05-13" comme toISOString)
 */
export const getLocalDateString = (date: Date = new Date()): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

/**
 * Retourne la date et heure locale au format ISO complet avec timezone
 * Format: YYYY-MM-DDTHH:mm:ss+HH:mm
 */
export const getLocalDateTimeString = (date: Date = new Date()): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    
    // Calculer le décalage horaire local (ex: +01:00 pour UTC+1)
    const tzOffset = -date.getTimezoneOffset();
    const tzHours = String(Math.floor(Math.abs(tzOffset) / 60)).padStart(2, '0');
    const tzMinutes = String(Math.abs(tzOffset) % 60).padStart(2, '0');
    const tzSign = tzOffset >= 0 ? '+' : '-';
    
    return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${tzSign}${tzHours}:${tzMinutes}`;
};

/**
 * Parse une chaîne de date en objet Date (gère ISO et format local)
 */
const _parseDate = (dateString: string | Date | null | undefined): Date | null => {
    if (!dateString) return null;
    if (dateString instanceof Date) return isNaN(dateString.getTime()) ? null : dateString;
    
    const d = new Date(dateString);
    return isNaN(d.getTime()) ? null : d;
};

/**
 * Options d'affichage pour les fonctions natives
 */
const DATE_OPTIONS: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
};

const DATETIME_OPTIONS: Intl.DateTimeFormatOptions = {
    ...DATE_OPTIONS,
    hour: '2-digit',
    minute: '2-digit'
};

/**
 * Fonction de base pour formater une date
 * @param locale Locale explicite (ex: locale des documents via useDocumentLocale) —
 *               par défaut la langue de l'interface.
 */
export function formatDate(date: string | Date | null | undefined, locale?: string): string {
    if (!date) return '-';
    try {
        let d: Date;
        if (date instanceof Date) {
            d = date;
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            // Parse YYYY-MM-DD as local (no UTC shift)
            const [year, month, day] = date.split('-').map(Number);
            d = new Date(year, month - 1, day);
        } else {
            d = new Date(date);
        }
        if (isNaN(d.getTime())) return '-';
        return d.toLocaleDateString(locale || getLocale(), DATE_OPTIONS);
    } catch {
        return '-';
    }
}

/**
 * Formate une date avec l'heure
 * @param locale Locale explicite (ex: locale des documents via useDocumentLocale) —
 *               par défaut la langue de l'interface.
 */
export function formatDateTime(date: string | Date | null | undefined, locale?: string): string {
    if (!date) return '-';
    try {
        let d: Date;
        if (date instanceof Date) {
            d = date;
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            // Parse YYYY-MM-DD as local midnight (no UTC shift)
            const [year, month, day] = date.split('-').map(Number);
            d = new Date(year, month - 1, day);
        } else {
            d = new Date(date);
        }
        if (isNaN(d.getTime())) return '-';
        return d.toLocaleString(locale || getLocale(), DATETIME_OPTIONS);
    } catch {
        return '-';
    }
}

/**
 * Formate une date en format court (numérique)
 * NOTE : anciennement format long, normalisé en court pour gagner de la place en UI.
 */
export function formatDateLong(date: string | Date | null | undefined, locale?: string): string {
    if (!date) return '-';
    try {
        const d = typeof date === 'string' ? new Date(date) : date;
        if (isNaN(d.getTime())) return '-';
        return d.toLocaleDateString(locale || getLocale(), {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    } catch {
        return '-';
    }
}

/**
 * Formate une date en format court (ex: 30 mars)
 */
export function formatDateShort(date: string | Date | null | undefined, locale?: string): string {
    if (!date) return '-';
    try {
        const d = typeof date === 'string' ? new Date(date) : date;
        if (isNaN(d.getTime())) return '-';
        return d.toLocaleDateString(locale || getLocale(), { day: 'numeric', month: 'short' });
    } catch {
        return '-';
    }
}

/**
 * Formate une date d'expiration au format mm/yy
 */
function _formatExpirationDate(date: string | Date | null | undefined): string {
    if (!date) return '-';
    try {
        const d = typeof date === 'string' ? new Date(date) : date;
        if (isNaN(d.getTime())) return '-';
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = String(d.getFullYear()).slice(-2);
        return `${month}/${year}`;
    } catch {
        return '-';
    }
}

/**
 * Formate uniquement l'heure
 */
export function formatTime(date: string | Date | null | undefined, locale?: string): string {
    if (!date) return '-';
    try {
        const d = typeof date === 'string' ? new Date(date) : date;
        if (isNaN(d.getTime())) return '-';
        return d.toLocaleTimeString(locale || getLocale(), {
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch {
        return '-';
    }
}
