import type { ProduitModel } from './catalog';

export interface LigneInventaire {
    id: number
    inventaire: number
    produit: number | ProduitModel
    produit_nom: string
    produit_cip?: string
    produit_rayon?: string
    produit_forme?: string | null
    produit_description?: string
    produit_cost_price?: string
    produit_pmp?: string
    stock_theorique: number
    quantite_physique: number
    ecart: number
    pmp_snapshot: string
    stock_lot?: number | null
    lot_numero?: string | null
    lot_expiration?: string | null
    lot_quantity_remaining?: number | null
    pending_promis?: number
    pending_force?: number
    isLocalOnly?: boolean
    is_counted?: boolean
    /** La dernière tentative de sync bulk a échoué pour cette ligne
     *  (erreur serveur collectée) — exclue des retries auto jusqu'à
     *  nouvelle saisie. */
    syncFailed?: boolean
}

export function isProduitObject(produit: number | ProduitModel | undefined | null): produit is ProduitModel {
    return typeof produit === 'object' && produit !== null && 'id' in produit;
}

/** Déplie l'union `number | ProduitModel` — retourne l'objet ou null (id / null / supprimé). */
export function getProduitObject(produit: number | ProduitModel | undefined | null): ProduitModel | null {
    return isProduitObject(produit) ? produit : null;
}

export function getProduitId(produit: number | ProduitModel): number {
    if (isProduitObject(produit)) return produit.id;
    return produit;
}

export function getProduitName(produit: number | ProduitModel | undefined | null, fallback = ''): string {
    if (isProduitObject(produit)) return produit.name || fallback;
    return fallback;
}

/**
 * Écart nul ET aucune obligation en attente (promis / vente forcée).
 * Une ligne à écart nul avec obligations doit être conservée : la
 * validation de l'inventaire « détache » ces unités du compteur physique
 * (mark_unapplied_after_absolute_stock_reset) — la supprimer priverait
 * le produit de ce reset et laisserait une pénurie fantôme en caisse.
 */
export function isPurgeableZeroEcart(l: LigneInventaire): boolean {
    return (l.quantite_physique || 0) - (l.stock_theorique || 0) === 0
        && !(l.pending_promis || 0)
        && !(l.pending_force || 0);
}

export interface Inventaire {
    id: number
    date: string
    description: string
    status: 'EN_COURS' | 'VALIDEE'
    inventory_type: 'GLOBAL' | 'RAYON' | 'RESERVE'
    created_by?: number
    created_by_name?: string
    lignes: LigneInventaire[]
    created_at: string
    total_valeur_theorique?: number
    total_valeur_physique?: number
    total_ecart_valeur?: number
}

export interface InventoryStats {
    top_pertes: Array<{
        produit_nom: string;
        ecart: number;
        valeur: number;
    }>;
    top_surplus: Array<{
        produit_nom: string;
        ecart: number;
        valeur: number;
    }>;
    par_rayon: Array<{
        rayon: string;
        total: number;
    }>;
}
