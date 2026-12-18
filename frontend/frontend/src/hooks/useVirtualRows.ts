import { useEffect, useRef, useState, useMemo } from 'react';

export interface UseVirtualRowsOptions {
    /** Nombre d'éléments au-delà duquel la fenêtre de rendu s'active (défaut: 200). */
    threshold?: number;
    /** Hauteur estimée d'une ligne en px — sert au calcul des spacers. */
    rowHeight: number;
    /** Lignes rendues en marge au-dessus/en-dessous de la fenêtre (défaut: 10). */
    overscan?: number;
    /** Hauteur du header non scrollable (thead sticky…) à soustraire de scrollTop. */
    headerHeight?: number;
}

export interface UseVirtualRowsResult<T> {
    virtualize: boolean;
    /** Ref à poser sur le conteneur scrollable. */
    scrollRef: React.RefObject<HTMLDivElement | null>;
    /** onScroll à brancher sur le conteneur scrollable (undefined si pas de virtualisation). */
    onScroll: ((e: React.UIEvent<HTMLDivElement>) => void) | undefined;
    firstIdx: number;
    lastIdx: number;
    visibleItems: T[];
    /** Hauteur du spacer à insérer avant visibleItems. */
    spacerTop: number;
    /** Hauteur du spacer à insérer après visibleItems. */
    spacerBottom: number;
}

/**
 * Fenêtrage manuel de listes dans un conteneur scrollable, même approche que
 * l'éditeur d'inventaire (InventaireDataTab) : au-delà de `threshold` éléments,
 * seule la fenêtre visible (+ overscan) est montée dans le DOM ; le reste est
 * compensé par des spacers de hauteur estimée (rowHeight × count).
 *
 * Compatible avec les <table> : insérer les spacers comme <tr><td style={{height}}>.
 */
export function useVirtualRows<T>(items: T[], {
    threshold = 200,
    rowHeight,
    overscan = 10,
    headerHeight = 0,
}: UseVirtualRowsOptions): UseVirtualRowsResult<T> {
    const virtualize = items.length > threshold;
    const scrollRef = useRef<HTMLDivElement>(null);
    const [scrollTop, setScrollTop] = useState(0);
    const [viewportH, setViewportH] = useState(0);

    useEffect(() => {
        if (!virtualize) return;
        const el = scrollRef.current;
        if (!el) return;
        const update = () => setViewportH(el.clientHeight);
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, [virtualize]);

    const { firstIdx, lastIdx, visibleItems } = useMemo(() => {
        const first = virtualize
            ? Math.max(0, Math.floor(Math.max(0, scrollTop - headerHeight) / rowHeight) - overscan)
            : 0;
        const visibleCount = virtualize
            ? Math.ceil((viewportH || 600) / rowHeight) + overscan * 2
            : items.length;
        const last = Math.min(items.length, first + visibleCount);
        return { firstIdx: first, lastIdx: last, visibleItems: virtualize ? items.slice(first, last) : items };
    }, [items, virtualize, scrollTop, viewportH, headerHeight, rowHeight, overscan]);

    return {
        virtualize,
        scrollRef,
        onScroll: virtualize ? (e) => setScrollTop(e.currentTarget.scrollTop) : undefined,
        firstIdx,
        lastIdx,
        visibleItems,
        spacerTop: virtualize ? firstIdx * rowHeight : 0,
        spacerBottom: virtualize ? (items.length - lastIdx) * rowHeight : 0,
    };
}
