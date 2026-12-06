---
name: deploiement
description: Use when deploying the app (dev or prod), running deploy.ps1, building Docker images for a client release, hot-deploying with docker cp, or looking up container names (fullstack_produits-* dev vs zenith-pharma-* prod). Also use before any production release for the release checklist.
---

# Déploiement — Fullstack Produits

> Référence complète : lire `docs/agent/deploiement.md` à la racine du repo.
> Ce skill ne contient que les règles à ne jamais oublier.

## Règles rouges

- **`deploy.ps1` se lance avec `pwsh` (PS7)**, jamais `powershell` 5.1 — ce dernier
  casse les templates `docker inspect`. Exemple : `pwsh -File ./deploy.ps1 -Target all`.
- **Chemin en `./`**, pas `.\` — sous Git Bash le backslash échappe le point
  (`.\deploy.ps1` → "fichier non reconnu"). `./` fonctionne partout.
- En dev, le volume `./backend:/app` remet les `.py` sources : **la compilation
  Cython ne s'applique qu'en prod** (build Docker). Ne pas s'attendre aux `.so` en dev.
- Après tout déploiement client : rappeler **Ctrl+F5** (cache PWA).
- `frontend/frontend/dist/` n'est **pas versionné** (artefact de build).

## Commandes rapides (dev)

```powershell
pwsh -File ./deploy.ps1 -Target all          # frontend + backend (usage courant)
pwsh -File ./deploy.ps1 -Target all-full     # + migrations + setup DCI
pwsh -File ./deploy.ps1 -Target frontend     # frontend seul
pwsh -File ./deploy.ps1 -Target backend-full # backend + migrations + DCI
pwsh -File ./deploy.ps1 -Target all -BackupDB   # backup DB avant déploiement
pwsh -File ./deploy.ps1 -Target all -Rebuild    # rebuild images (requirements/Dockerfile)
```

Prod : `cd /opt/zenith-pharma && git pull && docker compose -f docker-compose.prod.yml build && docker compose -f docker-compose.prod.yml up -d`

## Conteneurs

| Service  | Dev (auto)                     | Prod (`container_name`)  |
|----------|--------------------------------|--------------------------|
| Backend  | `fullstack_produits-backend-1` | `zenith-pharma-backend`  |
| Frontend | `fullstack_produits-frontend-1`| `zenith-pharma-frontend` |
| DB       | `fullstack_produits-db-1`      | `zenith-pharma-db`       |
| Redis    | `fullstack_produits-redis-1`   | `zenith-pharma-redis`    |

Sous Windows : pas de `sudo`.

## Checklist release (résumé — version complète dans le doc)

`npm run build` vert → tests backend verts → `git diff` revu (pas de secrets) →
backup DB si données touchées → build image prod → `up -d` → prévenir Ctrl+F5.
