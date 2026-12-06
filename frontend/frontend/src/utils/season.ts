export type Season = 'christmas' | 'easter';

const DAY_MS = 24 * 60 * 60 * 1000;

// Algorithme grégorien anonyme (Gauss) — dimanche de Pâques
export function getEasterSunday(year: number): Date {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d0 = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d0 - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
}

// Noël : 1er→31 décembre. Pâques : du lundi précédant le dimanche
// au lundi de Pâques inclus (8 jours).
export function getSeason(date: Date): Season | null {
    if (date.getMonth() === 11) return 'christmas';
    const easter = getEasterSunday(date.getFullYear());
    const day = new Date(date).setHours(0, 0, 0, 0);
    const start = new Date(easter).setHours(0, 0, 0, 0) - 6 * DAY_MS;
    const end = new Date(easter).setHours(0, 0, 0, 0) + 1 * DAY_MS;
    if (day >= start && day <= end) return 'easter';
    return null;
}
