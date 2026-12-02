/**
 * Génère un UUID v4 compatible avec tous les navigateurs.
 * Utilise crypto.randomUUID() si disponible, sinon fallback manuel.
 */
export function generateUUID(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    // Fallback pour les navigateurs anciens ou contextes non-HTTPS
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

/**
 * Hash stable (djb2 xor ×2) — empreinte d'un contenu pour les clés
 * d'idempotence déterministes : deux payloads identiques produisent la même
 * empreinte (dédoublonnage backend), deux payloads distincts (presque)
 * jamais. Non cryptographique — collisions acceptables pour ce usage.
 */
export function stableContentHash(input: string): string {
    let h1 = 5381;
    let h2 = 52711;
    for (let i = 0; i < input.length; i++) {
        const c = input.charCodeAt(i);
        h1 = (h1 * 33) ^ c;
        h2 = (h2 * 31) ^ c;
    }
    return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}
