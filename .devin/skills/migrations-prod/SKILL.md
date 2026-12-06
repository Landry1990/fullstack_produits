---
name: migrations-prod
description: Use when creating or editing Django migrations, running makemigrations/migrate, adding indexes to large tables (Facture, FactureProduit, StockLot, MouvementStock), writing RunPython/RunSQL data migrations on big datasets, or running backend tests in Docker. Covers CREATE INDEX CONCURRENTLY, atomic=False, expand/contract deploy guard, --noinput requirement.
---

# Migrations prod & tests backend — Fullstack Produits

> Référence complète : lire `docs/agent/migrations-prod.md`.
> Ce skill ne contient que les règles à ne jamais oublier.

## Index sur grosses tables

- Toute migration créant un index sur `Facture`, `FactureProduit`, `StockLot`,
  `MouvementStock` (ou toute table potentiellement grosse en prod) utilise
  `RunSQL` + `CREATE INDEX CONCURRENTLY IF NOT EXISTS` et **`atomic = False`**.
- **Garde-fou** : `docker exec fullstack_produits-backend-1 python manage.py check_index_migrations`
  échoue sinon (baseline `api/checks/index_migrations_baseline.txt`).
- **Audit** : `python manage.py audit_indexes` (manquants, inutilisés, doublons)
  avant de supprimer un index.
- **Nommage** : toujours `name=` explicite sur `models.Index` — les noms hachés
  auto ont causé les doublons de 0263.
- Migration d'index en double auto-générée → la vider (`operations = []`),
  **jamais la supprimer**.

## Expand/contract

- `deploy.ps1` bloque les migrations avec `RemoveField`/`RenameField`/`DeleteModel`
  (release dédiée, bypass `-Force`). `AlterField`/`RenameModel`/remove
  constraint/index → warning seul.
- `AddField` avec `default=` sur table >1000 lignes → `RunSQL` `ALTER TABLE ...
  ADD COLUMN ... DEFAULT` (Postgres 11+, pas de rewrite si constante).
- `RunPython` sur gros datasets → `iterator(chunk_size=500)`.

## Timeouts prod

`migrate` en prod tourne avec `statement_timeout=300s` / `lock_timeout=30s`
(via `DB_STATEMENT_TIMEOUT`/`DB_LOCK_TIMEOUT`) — vs 30 s/5 s en fonctionnement.

## Tests backend (Docker)

```powershell
docker exec fullstack_produits-backend-1 python manage.py test api.tests.test_<module> -v 2 --noinput
```

- **`--noinput` OBLIGATOIRE** — sinon `EOFError` (confirmation de destruction
  de la test DB).
- Les tests utilisent un `LocMemCache` dédié — ne jamais les faire toucher au
  cache Redis de l'app.
