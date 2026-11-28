import { useEffect } from 'react';

/**
 * Raccourci clavier global pour réduire / restaurer la sidebar.
 * Ctrl + B (Cmd + B sur Mac) — ignoré quand le focus est dans un champ de saisie.
 * Ctrl+B = barre de favoris côté navigateur : preventDefault la neutralise.
 * Choix de B : convention VS Code pour la sidebar, et contrairement à H
 * (historique navigateur, non interceptable en pratique) ou Cmd+H
 * (masquer l'app, système macOS), la combinaison est interceptable partout.
 */
export function useSidebarShortcut(onToggle: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      if (e.key !== 'b' && e.key !== 'B') return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      e.preventDefault();
      onToggle();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onToggle, enabled]);
}
