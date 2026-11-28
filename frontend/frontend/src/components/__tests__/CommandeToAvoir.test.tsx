import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import CommandeForm from '../Commandes/CommandeForm';

vi.mock('../../context/PharmacySettingsContext', () => ({
    usePharmacySettings: () => ({
        settings: { pharmacy_name: 'Test', currency_symbol: 'F' },
        loading: false, error: null, updateSettings: vi.fn(), refetch: vi.fn()
    }),
    useDocumentLocale: () => ({ lang: 'fr', locale: 'fr-FR' })
}));

vi.mock('../../context/AuthContext', () => ({
    useAuth: () => ({ user: { id: 1, username: 'testuser', role: 'PHARMACIEN' } })
}));

// Mocks simples
const mockProps = {
    viewMode: 'DETAILS' as const,
    selectedCommande: {
        id: 123,
        numero_facture: 'FAC-123',
        status: 'CLOT' as const,
        fournisseur: 1,
        date: '2024-01-01',
        total: '1000',
        status_display: 'Clôturée', produits: []
    },
    fournisseurs: [{ id: 1, name: 'Grossiste Test', phone: '' }],
    newCommandeFournisseurId: '1',
    setNewCommandeFournisseurId: vi.fn(),
    numeroFacture: 'FAC-123',
    setNumeroFacture: vi.fn(),
    isMiseEnPlace: false,
    setIsMiseEnPlace: vi.fn(),
    delaiPaiementNegocieJours: '',
    setDelaiPaiementNegocieJours: vi.fn(),
    payeALaCloture: false,
    setPayeALaCloture: vi.fn(),
    commandeType: 'LOC' as const,
    tauxChange: '',
    setTauxChange: vi.fn(),
    fraisCoefficient: '',
    setFraisCoefficient: vi.fn(),
    handleBackToList: vi.fn(),
    handleSaveCommande: vi.fn(),
    handleCsvExport: vi.fn(),
    handleCsvImport: vi.fn(),
    fileInputRef: { current: document.createElement('input') },
    setIsCreateProduitModalOpen: vi.fn(),
    searchInputRef: { current: document.createElement('input') },
    fournisseurSelectRef: { current: null },
    searchProduitQuery: '',
    setSearchProduitQuery: vi.fn(),
    handleSearchKeyDown: vi.fn(),
    filteredProduits: [],
    selectProduct: vi.fn(),
    getItemProps: (index: number) => ({ 'data-search-index': index, className: '', style: {} }),
    
    commandeProduits: [],
    produitsList: [],
    selectedRows: new Set<number>(),
    saving: false,
    lastSaved: null,
    fieldsConfig: [],
    focusedField: null,
    toggleRowSelection: vi.fn(),
    toggleAllRows: vi.fn(),
    deleteSelectedRows: vi.fn(),
    openTransferModal: vi.fn(),
    updateCommandeProduitField: vi.fn(),
    handleTableFieldKeyDown: vi.fn(),
    onRemoveProduct: vi.fn(),
    onCreateAvoir: vi.fn() // Key prop to test
};

describe('CommandeForm Avoir Button', () => {
    it('affiche le bouton "Retour / Avoir" si la commande est cloturée et onCreateAvoir est fourni', () => {
        render(<CommandeForm {...mockProps} />);
        expect(screen.getByTitle(/Créer un avoir \/ retour fournisseur/)).toBeInTheDocument();
    });

    it('n\'affiche pas le bouton si la commande n\'est pas cloturée', () => {
        const props = { 
            ...mockProps, 
            selectedCommande: { ...mockProps.selectedCommande, status: 'PREP' as const } 
        };
        render(<CommandeForm {...props} />);
        expect(screen.queryByTitle(/Créer un avoir \/ retour fournisseur/)).not.toBeInTheDocument();
    });

    it('appelle onCreateAvoir lors du clic', () => {
        render(<CommandeForm {...mockProps} />);
        fireEvent.click(screen.getByTitle(/Créer un avoir \/ retour fournisseur/));
        expect(mockProps.onCreateAvoir).toHaveBeenCalled();
    });
});
