import { useQuery } from '@tanstack/react-query';
import api from '../services/api';

export interface PilotageOrderItem {
    produit_id: number;
    produit_nom: string;
    produit_ref: string;
    fournisseur_id: number | null;
    fournisseur_nom: string;
    stock: number;
    vmd: number;
    rotation_mois?: number;
    stock_minimum?: number;
    stock_maximum?: number;
    jours_base?: number;
    tendance: number;
    couverture_jours: number;
    quantite_suggeree: number;
    prix_achat: number;
    montant_ht: number;
    urgence: 'rupture' | 'critique' | 'alerte';
    date_limite: string;
    date_rupture: string;
    delai_livraison: number;
    raison: string;
}

export interface PilotageNoOrderItem {
    produit_id: number;
    produit_nom: string;
    produit_ref: string;
    fournisseur_id: number | null;
    fournisseur_nom: string;
    stock: number;
    valeur_stock: number;
    jours_sans_vente: number;
    derniere_vente: string | null;
    en_rupture: boolean;
}

export interface StockPilotageData {
    periode: number;
    dormant_days: number;
    jours_donnees?: number;
    summary: {
        commander_count: number;
        commander_montant_ht: number;
        bientot_count: number;
        bientot_montant_ht: number;
        ne_pas_commander_count: number;
        ne_pas_commander_valeur: number;
    };
    commander: PilotageOrderItem[];
    bientot: PilotageOrderItem[];
    ne_pas_commander: PilotageNoOrderItem[];
}

export const useStockPilotage = (periode = 30) => {
    // Fraîcheur garantie par l'invalidation sur `stock_update` WebSocket
    // (INVALIDATED_KEYS dans useStockRealtime) : après une entrée/sortie de
    // stock le plan est recalculé — pas besoin de refetch agressif.
    const query = useQuery<StockPilotageData>({
        queryKey: ['stock-pilotage', periode],
        queryFn: async ({ signal }) => {
            const response = await api.get<StockPilotageData>('statistiques/stock_pilotage/', {
                params: { periode },
                signal,
            });
            return response.data;
        },
        staleTime: 60_000,
    });

    return {
        data: query.data ?? null,
        loading: query.isPending,
        error: query.error instanceof Error ? query.error.message : null,
        refresh: () => { void query.refetch(); },
    };
};
