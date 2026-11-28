import { describe, it, expect } from 'vitest';
import { validateSaleData, validateClientCreditLimit } from '../validation';
import type { SaleCompletionParams, Client, TotalsData } from '../../types';

const totalsFixture: TotalsData = {
    totalHt: 1000, totalTva: 0, totalTtc: 1000, remiseMontant: 0,
    tauxCouverture: 0, partPatient: 1000, partAssurance: 0, totalBuyHT: 0,
    totalMarginValue: 1000, globalMargin: '1000', globalMarginPercent: '100'
};
const saleFixture: SaleCompletionParams = {
    selectedClient: 1, useManualClient: false, manualClientName: '', clients: [],
    selectedAyantDroit: null, ayantDroitNom: '', ayantDroitMatricule: '', ayantDroitSociete: '',
    ayantsDroitList: [], showNewAyantDroit: false, lignesFacture: [], totals: totalsFixture,
    modePaiement: 'especes', montantPaye: '1000', paiements: [], reference: '', couponNumero: '',
    usePendingDiscount: false, pointsToUse: 0, isRetrocession: false, centralizedCashRegister: false,
    isModificationMode: false, modificationInvoiceId: null, devisIdToValidate: null, tempOrdonnanceData: null
};

describe('validation utilities', () => {
    describe('validateSaleData', () => {
        const baseParams: SaleCompletionParams = {
            ...saleFixture,
            selectedClient: 1,
            useManualClient: false,
            lignesFacture: [{
                lineId: 'line-1', produit: { id: 1, name: 'Test', description: '', stock: 10, selling_price: '1000', cost_price: '0' },
                quantite: 1, prix_unitaire: '1000', remise_produit: '0', total_ligne: 1000
            }],
            totals: totalsFixture,
            montantPaye: '1000',
            paiements: []
        };

        it('should return null for valid data', () => {
            const error = validateSaleData(baseParams);
            expect(error).toBeNull();
        });

        it('should require a client', () => {
            const params = { ...baseParams, selectedClient: null, useManualClient: false };
            const error = validateSaleData(params);
            expect(error).toBe('messages.select_client');
        });

        it('should require products', () => {
            const params = { ...baseParams, lignesFacture: [] };
            const error = validateSaleData(params);
            expect(error).toBe('messages.add_product');
        });

        it('should validate insufficient amount', () => {
            const params = { ...baseParams, montantPaye: '500' };
            const error = validateSaleData(params);
            expect(error).toContain('insufficient_amount');
        });
    });

    describe('validateClientCreditLimit', () => {
        const clientPro: Client = {
            id: 1, name: 'Client Pro', address: '', phone: '', email: '',
            client_type: 'PROFESSIONNEL',
            plafond: '5000',
            current_debt: '4500'
        };

        const params: SaleCompletionParams = {
            ...saleFixture,
            useManualClient: false,
            showNewAyantDroit: false,
            ayantsDroitList: [{ id: 1, matricule: '123', nom: 'Patient' }],
            selectedAyantDroit: 1,
            totals: totalsFixture,
            montantPaye: '0',
            paiements: []
        };

        it('should detect credit limit exceeded', () => {
            const error = validateClientCreditLimit(params, clientPro);
            expect(error).toContain('credit_limit_exceeded_title');
        });

        it('should allow if payment covers the increment', () => {
            const paramsWithPayment = { ...params, montantPaye: '1000' };
            const error = validateClientCreditLimit(paramsWithPayment, clientPro);
            expect(error).toBeNull();
        });
    });
});
