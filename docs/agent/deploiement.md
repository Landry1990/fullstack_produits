# Déploiement

> Référence détaillée — l'essentiel est dans AGENTS.md à la racine.

### Déploiement

#### En développement (local, Docker Desktop)

Utiliser `deploy.ps1` (sans rebuild Docker, copie directe dans les conteneurs) :

```powershell
# Frontend + backend (rapide, usage courant)
./deploy.ps1 -Target all

# Frontend + backend + migrations + setup DCI (changements de modèles)
./deploy.ps1 -Target all-full

# Frontend seul
./deploy.ps1 -Target frontend

# Backend seul (sans migrations)
./deploy.ps1 -Target backend

# Backend + migrations + DCI
./deploy.ps1 -Target backend-full

# Avec backup DB avant déploiement
./deploy.ps1 -Target all -BackupDB

# Rebuild complet des images Docker (changement de requirements.txt, Dockerfile)
./deploy.ps1 -Target all -Rebuild
```

Le script `deploy.ps1` :
- **Frontend** : `npm run build` → `docker cp dist/` → `nginx -s reload`
- **Backend** : `docker cp backend/api/` → `docker restart`
- Détecte automatiquement les noms des conteneurs (dev ou prod)
- Avec `-Rebuild` : reconstruit les images via `docker compose build`

⚠️ En dev, le volume `./backend:/app` remet les `.py` sources à chaque démarrage.
La compilation Cython ne s'applique pas en dev — seulement en prod via le build Docker.

#### En production (serveur client)

```bash
cd /opt/zenith-pharma
git pull
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d
```

Le build Docker prod :
- Compile les fichiers critiques en `.so` via Cython (cf. section Compilation Cython)
- Le client ne reçoit que les binaires — impossible de modifier le code source

**`frontend/frontend/dist/` n'est plus versionné** (artefact de build).
`update.sh` hot-deploie le backend (`docker cp`) et rebuild l'image frontend
via `docker compose build frontend` **uniquement si `frontend/` a changé**
— npm tourne dans le stage builder du `Dockerfile.prod`, le serveur n'a pas
besoin de npm, juste d'un accès au registry npm le temps du build.

⚠️ Après un déploiement, le client doit faire un **Ctrl+F5** (hard reload) pour
invalider le cache PWA du navigateur.

### Noms des containers Docker

#### En développement (`docker-compose.yml`)

Les noms sont auto-générés : `fullstack_produits-<service>-1` (ex: `fullstack_produits-backend-1`).

#### En production (`docker-compose.prod.yml`)

Les noms sont explicites (`container_name`) :

| Service    | Nom du container           |
|------------|----------------------------|
| Backend    | `zenith-pharma-backend`    |
| Frontend   | `zenith-pharma-frontend`   |
| DB         | `zenith-pharma-db`         |
| Redis      | `zenith-pharma-redis`      |
| Tailscale  | `zenith-pharma-tailscale`  |

### Checklist déploiement client

Avant toute release en production :

- [ ] `npm run build` passe sans erreur
- [ ] `python manage.py test` (ou tests backend pertinents) passent
- [ ] `git status` et `git diff` revus
- [ ] Pas de secrets dans les diff
- [ ] Backup DB si le changement touche les données
- [ ] Build Docker prod : `docker compose -f docker-compose.prod.yml build backend [frontend]`
- [ ] Redémarrage : `docker compose -f docker-compose.prod.yml up -d`
- [ ] Client prévenu de faire **Ctrl+F5** pour invalider le cache PWA

### Données pharmaco MQ (monographies, interactions)

Les CSV `backend/dci/export/mq_*.csv` (~75 Mo) sont **versionnés** — ils
servent au runtime du panneau pharma (`product_pharma_service._load_mq_data`)
et à l'import `Substance`/`DrugInteraction` en base.

Chez un client déjà installé (one-shot, via `deploy.ps1 -Target all-full`
ou manuellement) :

```bash
# Import substances + interactions + liaison CIP (idempotent, dédup paires)
docker exec zenith-pharma-backend python manage.py import_mq_data
# Matching produits sans CIP par nom normalisé (safe à rejouer)
docker exec zenith-pharma-backend python manage.py match_mq_by_name
# Liaison dci_reference pour la substitution générique (safe à rejouer)
docker exec zenith-pharma-backend python manage.py link_dci_produits
```

`deploy.ps1 -Target all-full` / `backend-full` les lance automatiquement :
l'import MQ n'est rejoué que si `DrugInteraction` est vide ; le matching
produits tourne à chaque release. Si `dci/export/` est absent de l'image,
l'étape est ignorée.

Smoke test post-install : fiche produit → panneau pharma rempli ; vente en
caisse de 2 produits interagissants → alerte `ClinicalAlerts` dans le
panneau droit (`POST /api/clinical/check/`).
