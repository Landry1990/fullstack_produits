import AsyncStorage from '@react-native-async-storage/async-storage';
import { LigneInventaire, Inventaire, InventaireScope } from './inventaire';

const STORAGE_KEY = 'pda_offline_lignes';
const SCOPES_KEY = 'pda_inventaire_scopes';

export interface OfflineLigne {
    tempId: string;
    inventaireId: number;
    produitId: number;
    produitNom: string;
    produitCip: string;
    quantiteComptee: number;
    stockTheorique: number;
    stockLotId?: number;
    lotNumero?: string;
    lotExpiration?: string;
    syncMode?: 'add' | 'replace';
    scannedAt: string;
    synced: boolean;
}

class LocalStorageService {
    /**
     * Sauvegarder une ligne localement (mode hors-ligne)
     */
    async saveLigneLocally(
        inventaire: Inventaire,
        produit: { id: number; name: string; cip1?: string },
        quantite: number,
        stockTheorique: number,
        stockLotId?: number,
        lotNumero?: string,
        lotExpiration?: string,
        syncMode: 'add' | 'replace' = 'add'
    ): Promise<OfflineLigne> {
        const ligne: OfflineLigne = {
            tempId: `temp_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
            inventaireId: inventaire.id,
            produitId: produit.id,
            produitNom: produit.name,
            produitCip: produit.cip1 || '',
            quantiteComptee: quantite,
            stockTheorique,
            stockLotId: stockLotId,
            lotNumero: lotNumero,
            lotExpiration: lotExpiration,
            syncMode,
            scannedAt: new Date().toISOString(),
            synced: false,
        };

        const existingData = await this.getOfflineLignes();
        existingData.push(ligne);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(existingData));

        return ligne;
    }

    /**
     * Récupérer toutes les lignes non synchronisées
     */
    async getOfflineLignes(): Promise<OfflineLigne[]> {
        try {
            const data = await AsyncStorage.getItem(STORAGE_KEY);
            return data ? JSON.parse(data) : [];
        } catch (error) {
            console.error('Erreur lecture stockage local:', error);
            return [];
        }
    }

    /**
     * Récupérer les lignes pour un inventaire spécifique
     */
    async getLignesByInventaire(inventaireId: number): Promise<OfflineLigne[]> {
        const allLignes = await this.getOfflineLignes();
        return allLignes.filter(l => l.inventaireId === inventaireId);
    }

    /**
     * Marquer une ligne comme synchronisée
     */
    async markAsSynced(tempId: string): Promise<void> {
        await this.markAllAsSynced([tempId]);
    }

    /**
     * Marquer plusieurs lignes synchronisées en UNE écriture.
     * (Promise.all de markAsSynced causait une race : chaque appel relisait
     * le snapshot initial → seule la dernière écriture survivait → les
     * lignes restaient "non synchronisées" et étaient reproposées.)
     */
    async markAllAsSynced(tempIds: string[]): Promise<void> {
        if (tempIds.length === 0) return;
        const ids = new Set(tempIds);
        const lignes = await this.getOfflineLignes();
        const updated = lignes.map(l =>
            ids.has(l.tempId) ? { ...l, synced: true } : l
        );
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    }

    /**
     * Supprimer les lignes synchronisées
     */
    async clearSyncedLignes(): Promise<number> {
        const lignes = await this.getOfflineLignes();
        const unsyncedOnly = lignes.filter(l => !l.synced);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(unsyncedOnly));
        return lignes.length - unsyncedOnly.length;
    }

    /**
     * Supprimer une ligne locale
     */
    async removeLigne(tempId: string): Promise<void> {
        const lignes = await this.getOfflineLignes();
        const filtered = lignes.filter(l => l.tempId !== tempId);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    }

    /**
     * Compter les lignes non synchronisées
     */
    async getUnsyncedCount(): Promise<number> {
        const lignes = await this.getOfflineLignes();
        return lignes.filter(l => !l.synced).length;
    }

    /**
     * Mettre à jour la quantité d'une ligne locale
     */
    async updateLigne(
        tempId: string,
        newQuantity: number,
        stockTheorique?: number,
        syncMode?: 'add' | 'replace'
    ): Promise<void> {
        const lignes = await this.getOfflineLignes();
        const updated = lignes.map(l =>
            l.tempId === tempId
                ? {
                    ...l,
                    quantiteComptee: newQuantity,
                    stockTheorique: stockTheorique ?? l.stockTheorique,
                    syncMode: syncMode ?? l.syncMode,
                }
                : l
        );
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    }

    /**
     * Supprimer toutes les lignes locales d'un inventaire (ex: inventaire supprimé).
     */
    async removeLignesByInventaire(inventaireId: number): Promise<number> {
        const lignes = await this.getOfflineLignes();
        const kept = lignes.filter(l => l.inventaireId !== inventaireId);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(kept));
        return lignes.length - kept.length;
    }

    /**
     * Vider complètement le stockage (pour debug/reset)
     */
    async clearAll(): Promise<void> {
        await AsyncStorage.removeItem(STORAGE_KEY);
    }

    // --- Périmètres d'inventaire (rayon/forme/groupe) ---

    private async getScopes(): Promise<Record<string, InventaireScope>> {
        try {
            const data = await AsyncStorage.getItem(SCOPES_KEY);
            return data ? JSON.parse(data) : {};
        } catch {
            return {};
        }
    }

    /** Mémorise le périmètre choisi à la création d'un inventaire filtré. */
    async saveScope(inventaireId: number, scope: InventaireScope): Promise<void> {
        const scopes = await this.getScopes();
        scopes[String(inventaireId)] = scope;
        await AsyncStorage.setItem(SCOPES_KEY, JSON.stringify(scopes));
    }

    async getScope(inventaireId: number): Promise<InventaireScope | null> {
        const scopes = await this.getScopes();
        return scopes[String(inventaireId)] ?? null;
    }

    async removeScope(inventaireId: number): Promise<void> {
        const scopes = await this.getScopes();
        delete scopes[String(inventaireId)];
        await AsyncStorage.setItem(SCOPES_KEY, JSON.stringify(scopes));
    }
}

export const localStorageService = new LocalStorageService();
