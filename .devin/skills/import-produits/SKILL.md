---
name: import-produits
description: Use when working on product import/export (Excel/CSV files, Laborex/Ubipharm listings), the maintenance import screen, CIP code matching or normalization (cip1/cip2/cip3, NaN or .0 floats), or debugging import errors (stuck at 50%, duplicate cip1, nan strings in database).
---

# Import produits — Fullstack Produits

> Référence complète : lire `docs/agent/import-produits.md`.
> Ce skill ne contient que les règles à ne jamais oublier.

## Route active

Le workflow UI passe par `maintenance/import_produits/` (`PurgeViewSet` dans
`api/views/purge.py`) → commande `import_excel_csv`
(`api/management/commands/import_excel_csv.py`).
C'est la **seule route d'import** : `api/views/import_views.py` et
`api/views/produit_import.py` (implémentations mortes) ont été supprimés.

Fichiers clés : `api/models/products.py`, `frontend/src/components/Maintenance.tsx`
(`ImportProductsModal.tsx` non utilisé par cet écran).

## Format

```
cip1, cip2, cip3, nom, prix_achat, prix_vente, tva, stock
```

## Règles de matching & normalisation

- Matching **uniquement par `cip1` et `cip2`** — `cip3` ignoré (code partagé).
- CIP flottant (`8017017.0`) → entier chaîne ; cellule vide → `None`
  (**jamais** `"nan"`, `"none"`, `"0"` — sinon `duplicate key api_produit_cip1_key`).
- CIP entrant en conflit avec un autre produit → on saute le CIP, pas de fusion.
- `cip1` absent → `None` (plusieurs produits sans cip1 autorisés).

## Erreurs typiques

| Symptôme | Cause |
|---|---|
| Import bloqué à 50 % | `clean_cip()` / `get_value()` dans `import_excel_csv.py` |
| `duplicate key ... cip1_key` | CIP vide devenu `"nan"`/`''` au lieu de `None` |
| `column ... does not exist` | `migrate` pas lancé avant import |
