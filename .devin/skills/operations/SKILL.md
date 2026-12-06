---
name: operations
description: Use when backing up or restoring the PostgreSQL database (pg_dump, restore_database, DROP DATABASE), hitting known runtime errors (missing relation/column, authtoken_token, Redis timeout at backend start, git 'nul' file on Windows, duplicate useState build error), or working with goey-toast toasts and i18n locale files.
---

# Opérations — Fullstack Produits

> Référence complète : lire `docs/agent/operations.md`.
> Ce skill ne contient que les règles à ne jamais oublier.

## Backup / Restore DB

```bash
# Sauvegarder
docker exec fullstack_produits-db-1 pg_dump -U fullstack_user -d fullstack_db > backup-AAAAMMJJ-HHMMSS.sql
```

Restore = **destructif** (DROP DATABASE) : stopper le backend, `docker cp` le
dump, DROP + CREATE, `psql -f`, restart. Procédure exacte dans le doc.
Ne jamais restaurer sans backup explicite + confirmation utilisateur.

## Erreurs fréquentes (extraits — table complète dans le doc)

| Erreur | Cause | Solution |
|---|---|---|
| `relation "authtoken_token" does not exist` | Base corrompue | Restaurer depuis backup complet |
| `column api_produit.deleted_by_id does not exist` | Migrations non appliquées | `migrate` avant import |
| Redis timeout au démarrage backend | `django-axes` mal configuré | Vérifier `axes.urls` dans `urls.py` |
| `git add` : `unable to index file '.../nul'` | `> nul` sous Git Bash (nom réservé Windows) | Supprimer via PowerShell `Remove-Item -LiteralPath '\\?\...\nul'` ; utiliser `2>/dev/null`, jamais `> nul` |
| Build : `The symbol "..." has already been declared` | `useState` dupliqué après copier-coller | Renommer un des deux |

## Toasts & i18n (rappel)

- `gooeyToast` de `goey-toast` partout ; un seul `<GooeyToaster />` dans `App.tsx`
  (pas dans les sous-composants, pas de render functions — `title`/`description`).
- i18n : `src/i18n.ts` + `public/locales/{fr,en}/` — toute chaîne visible en fr **et** en.
