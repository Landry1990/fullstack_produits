import { describe, expect, it } from 'vitest'
import { filterSettingsEntries, SETTINGS_SEARCH_INDEX } from './searchIndex'

// Résolveur minimal : retourne la fin de la clé comme pseudo-libellé
// (les tests ciblent la logique de filtre, pas les traductions).
const resolve = (key: string) => key.split('.').pop()!.replace(/_/g, ' ')

describe('filterSettingsEntries', () => {
    it('ignore les requêtes de moins de 2 caractères', () => {
        expect(filterSettingsEntries('', resolve)).toEqual([])
        expect(filterSettingsEntries('t', resolve)).toEqual([])
    })

    it('matche sur le libellé résolu', () => {
        const results = filterSettingsEntries('telegram', resolve)
        expect(results.length).toBeGreaterThan(0)
        expect(results.map((r) => r.field)).toContain('telegram_bot_token')
        // report_send_telegram vit dans l'onglet reports — attendu
        expect(results.map((r) => r.field)).toContain('report_send_telegram')
    })

    it('matche sur la clé technique du champ', () => {
        const results = filterSettingsEntries('registre_com', resolve)
        expect(results).toHaveLength(1)
        expect(results[0].field).toBe('registre_commerce')
        expect(results[0].section).toBe('identity')
    })

    it('est insensible à la casse et aux accents', () => {
        const withAccents = (k: string) => (k === 'labels.regime_fiscal' ? 'Régime fiscal' : k)
        const r = filterSettingsEntries('REGIME', withAccents)
        expect(r.map((x) => x.field)).toContain('regime_fiscal')
        const r2 = filterSettingsEntries('ACCOMPTE', resolve)
        expect(r2.map((x) => x.field)).toContain('taux_accompte_reel')
    })

    it('matche sur le titre de section', () => {
        const results = filterSettingsEntries('whatsapp', resolve)
        expect(results.length).toBeGreaterThanOrEqual(5)
    })

    it('couvre toutes les ancres attendues', () => {
        const anchors = new Set(SETTINGS_SEARCH_INDEX.map((e) => `${e.tab}:${e.section}`))
        for (const expected of [
            'general:identity', 'general:contact', 'general:currency',
            'general:cash_register', 'general:payment_modes',
            'printing:ticket', 'printing:printing_format', 'printing:multi_pos',
            'printing:qz_tray', 'stocks:alerts_system', 'stocks:cash_security',
            'stocks:orders', 'fiscal:fiscal', 'notifications:whatsapp',
            'notifications:telegram', 'reports:monthly_report',
            'reports:report_items', 'tva:tva', 'postes_vente:postes_vente',
        ]) {
            expect(anchors).toContain(expected)
        }
    })
})
