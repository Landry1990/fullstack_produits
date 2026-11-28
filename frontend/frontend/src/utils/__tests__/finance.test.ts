import { describe, it, expect } from 'vitest';
import { calculateLineTotal, calculateCartStats, calculateFactureTotals } from '../finance';
import type { LigneFacture, Client } from '../../types';

describe('finance utilities', () => {
    describe('calculateLineTotal', () => {
        it('should calculate basic line total without discount', () => {
            const result = calculateLineTotal(2, 500, 0);
            expect(result).toBe(1000);
        });

        it('should calculate line total with discount percentage', () => {
            const result = calculateLineTotal(2, 1000, 10);
            expect(result).toBe(1800);
        });

        it('should calculate line total with decimal price and no discount', () => {
            const result = calculateLineTotal(3, '12.5', 0);
            expect(result).toBe(37.5);
        });
    });

    describe('calculateCartStats', () => {
        const mockLignes: LigneFacture[] = [
            {
                lineId: 'test-line-1',
                produit: { id: 1, name: 'P1', selling_price: '1000', tva: 18, description: '', stock: 10, cost_price: '0' },
                quantite: 1,
                prix_unitaire: '1000',
                remise_produit: '0',
                total_ligne: 1000
            },
            {
                lineId: 'test-line-2',
                produit: { id: 2, name: 'P2', selling_price: '2000', tva: 0, description: '', stock: 10, cost_price: '0' },
                quantite: 2,
                prix_unitaire: '2000',
                remise_produit: '10',
                total_ligne: 3600
            }
        ];

        it('should calculate aggregate stats for multiple items', () => {
            const stats = calculateCartStats(mockLignes);
            // P1: 1000 TTC, 18% TVA -> HT = 1000 / 1.18 = 847.457, TVA = 152.542
            // P2: 2 * 2000 * 0.9 = 3600 TTC, 0% TVA -> HT = 3600, TVA = 0
            // Total TTC: 4600
            // Total HT: 4447.457
            // Total TVA: 152.542

            expect(stats.totalTTC).toBe(4600);
            expect(Math.round(stats.sousTotal)).toBe(4447);
            expect(Math.round(stats.totalTva)).toBe(153);
        });

        it('should use lotSellingPrice-based prix_unitaire for cart stats', () => {
            const lignesWithLotPrice: LigneFacture[] = [
                {
                    lineId: 'lot-line-1',
                    produit: { id: 1, name: 'Cifran', selling_price: '7000', tva: 0, cost_price: '3000', description: '', stock: 10 },
                    quantite: 2,
                    prix_unitaire: '5100',
                    remise_produit: '0',
                    total_ligne: 10200,
                    lotSellingPrice: '5100',
                    lotId: 'lot-1',
                },
            ];
            const stats = calculateCartStats(lignesWithLotPrice);
            // 2 * 5100 = 10200 TTC, 0% TVA -> HT = 10200
            expect(stats.totalTTC).toBe(10200);
            expect(stats.sousTotal).toBe(10200);
            expect(stats.totalLines).toBe(1);
            expect(stats.totalQty).toBe(2);
        });
    });

    describe('calculateFactureTotals', () => {
        const stats = { sousTotal: 10000, totalTva: 1800, totalTTC: 11800, totalBuyHT: 0 };

        it('should apply global discount amount', () => {
            const totals = calculateFactureTotals(stats, null, '1800', 'montant');
            expect(totals.totalTtc).toBe(10000);
            expect(totals.remiseMontant).toBe(1800);
        });

        it('should apply coverage (tiers-payant)', () => {
            const client: Client = { id: 1, name: 'C1', taux_couverture: '80', address: '', phone: '', email: '' };
            const totals = calculateFactureTotals(stats, client, '0', 'montant');

            expect(totals.totalTtc).toBe(11800);
            expect(totals.tauxCouverture).toBe(80);
            expect(totals.partAssurance).toBe(11800 * 0.8);
            expect(totals.partPatient).toBe(11800 * 0.2);
        });
    });
});
