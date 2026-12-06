import { describe, expect, it } from 'vitest';
import { getEasterSunday, getSeason } from '../season';
import { parseSeasonOverride } from '../../hooks/useSeason';

const d = (iso: string) => new Date(iso + 'T12:00:00');

describe('getEasterSunday', () => {
    it.each([
        [2025, '2025-04-20'], [2026, '2026-04-05'],
        [2027, '2027-03-28'], [2028, '2028-04-16'], [2030, '2030-04-21'],
    ])('Easter %i = %s', (year, expected) => {
        const e = getEasterSunday(year);
        expect(e.getFullYear()).toBe(year);
        expect(`${e.getFullYear()}-${String(e.getMonth() + 1).padStart(2, '0')}-${String(e.getDate()).padStart(2, '0')}`).toBe(expected);
        expect(e.getDay()).toBe(0);
    });
});

describe('getSeason', () => {
    it.each(['2026-12-01', '2026-12-15', '2026-12-25', '2026-12-31'])('christmas on %s', (iso) => {
        expect(getSeason(d(iso))).toBe('christmas');
    });
    it.each(['2026-11-30', '2027-01-01', '2026-08-15', '2026-06-01'])('null on %s', (iso) => {
        expect(getSeason(d(iso))).toBeNull();
    });
    // Easter 2026 = Apr 5 (Sun) → window Mon Mar 30 → Mon Apr 6 inclusive
    it.each(['2026-03-30', '2026-04-01', '2026-04-05', '2026-04-06'])('easter on %s', (iso) => {
        expect(getSeason(d(iso))).toBe('easter');
    });
    it.each(['2026-03-29', '2026-04-07'])('null just outside easter window %s', (iso) => {
        expect(getSeason(d(iso))).toBeNull();
    });
});

describe('parseSeasonOverride', () => {
    it.each([
        ['?season=christmas', 'christmas'], ['?season=easter', 'easter'],
        ['?season=foo', null], ['?season=', null], ['', null], ['?other=1', null],
    ])('parseSeasonOverride(%j) → %j', (search, expected) => {
        expect(parseSeasonOverride(search)).toBe(expected);
    });
});
