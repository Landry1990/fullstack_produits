import { beforeEach, describe, expect, it, vi } from 'vitest';

const storage = vi.hoisted(() => new Map<string, string>());
vi.mock('../../../../../pda-inventaire/node_modules/@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: async (key: string) => storage.get(key) ?? null,
        setItem: async (key: string, value: string) => { storage.set(key, value); },
    },
}));

import { localStorageService } from '../../../../../pda-inventaire/src/services/localStorage';

const key = 'pda_offline_lignes';

describe('PDA local cleanup', () => {
    beforeEach(() => storage.clear());

    it('counts removed sent scans and preserves pending scans, catalog and scopes', async () => {
        const pending = { tempId: 'pending', synced: false, inventaireId: 1 };
        storage.set(key, JSON.stringify([
            { tempId: 'sent', synced: true, inventaireId: 1 },
            pending,
            { tempId: 'sent-other', synced: true, inventaireId: 2 },
        ]));
        storage.set('pda_cached_products', 'catalog-data');
        storage.set('pda_inventaire_scopes', '{"1":{"type":"RAYON","id":2}}');

        expect(await localStorageService.clearSyncedLignes()).toBe(2);
        expect(JSON.parse(storage.get(key)!)).toEqual([pending]);
        expect(storage.get('pda_cached_products')).toBe('catalog-data');
        expect(storage.get('pda_inventaire_scopes')).toBe('{"1":{"type":"RAYON","id":2}}');
    });

    it('safely reports zero when synchronization already cleaned local scans', async () => {
        expect(await localStorageService.clearSyncedLignes()).toBe(0);
        expect(JSON.parse(storage.get(key)!)).toEqual([]);
    });
});
