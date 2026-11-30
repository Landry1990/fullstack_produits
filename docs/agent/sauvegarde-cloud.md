# Sauvegarde cloud (off-site) via rclone

Complément des backups locaux (`auto_backup` / `backup_database` → `./backups/`,
monté `/backups` dans le conteneur backend). Protège contre la panne disque et
la perte/vol de la clé USB de sauvegarde.

## Prérequis (une fois par serveur)

```powershell
winget install Rclone.Rclone      # Windows
# Linux : https://rclone.org/install/ (apt, dnf, script officiel)

rclone config                     # nouveau remote : n = new remote
# → nom : gdrive    type : drive    (Google Drive, OAuth navigateur)
# → nom : onedrive  type : onedrive (OneDrive, OAuth navigateur)
```

Le choix « Other » de rclone (client id, scopes) accepte les défauts.

## Envoi — `backup-cloud.ps1` (racine) / `scripts/backup-cloud.sh`

```powershell
pwsh -File ./backup-cloud.ps1                 # gdrive + onedrive, garde 10
pwsh -File ./backup-cloud.ps1 -KeepCount 20 -Remotes gdrive
./scripts/backup-cloud.sh                      # Linux, mêmes options via env
```

- `rclone copy` (et pas `sync`) : ne supprime jamais rien sur le remote.
- **Rétention cloud** : seuls les `-KeepCount` fichiers les plus récents sont
  conservés **par remote** — les noms `backup-YYYYMMDD-HHMMSS.sql` se trient
  chronologiquement, les plus vieux sont supprimés après l'envoi.
- `-DryRun` : simulation complète sans écriture.

## Restauration — `restore-cloud.ps1` / `scripts/restore-cloud.sh`

```powershell
pwsh -File ./restore-cloud.ps1                    # dernier backup gdrive
pwsh -File ./restore-cloud.ps1 -List              # lister les backups
pwsh -File ./restore-cloud.ps1 -Remote onedrive -File backup-20261101-120000.sql
pwsh -File ./restore-cloud.ps1 -Container zenith-pharma-backend   # prod
```

Télécharge dans `./backups/` puis lance `manage.py restore_database
/backups/<fichier> --no-confirm` dans le conteneur. **Destructif** : écrase
toute la base (DROP SCHEMA + reimport) — confirmation « OUI » demandée.

## Planification

Les backups locaux sont déjà planifiés par l'app (paramètres > sauvegardes :
`backup_enabled`, intervalle, heure, rétention). Le script cloud doit tourner
**après** le backup local.

**Windows (Task Scheduler)** — deux déclencheurs suggérés :

```powershell
# À midi tous les jours
schtasks /create /tn "ZenithBackupCloud-Midi" /sc daily /st 12:30 `
  /tr "pwsh -File \"C:\Projet Fullstack\fullstack_produits\backup-cloud.ps1\"" /f

# À la fermeture de session Windows
schtasks /create /tn "ZenithBackupCloud-Fermeture" /sc onlogoff `
  /tr "pwsh -File \"C:\Projet Fullstack\fullstack_produits\backup-cloud.ps1\"" /f
```

**Linux (cron)** :

```cron
30 12 * * * /opt/zenith/scripts/backup-cloud.sh >> /var/log/backup-cloud.log 2>&1
```

À l'arrêt : service systemd `ExecStop` ou hook `shutdown.target` équivalent.

## Runbook complet (testé sur Linux Mint — 2026-11-29)

Remote utilisé en test : `zenith` (Google Drive, type `drive`). Adapter le nom
si le remote s'appelle autrement (`rclone listremotes`).

```bash
# ── Installation & configuration (une fois) ──────────────────────────────
sudo apt update && sudo apt install -y rclone
rclone config
#   n → nom: gdrive → type: drive → défauts → scope: drive → navigateur → y
#   (optionnel : idem "onedrive", type onedrive)

# Si le remote existe MAIS en lecture seule (scope drive.readonly) :
rclone config update zenith scope drive    # ⚠️ SANS les deux-points

# Vérifier
rclone listremotes                         # zenith: (et/ou gdrive: onedrive:)
rclone lsd zenith:

# ── Déploiement des scripts (une fois) ───────────────────────────────────
cd /opt/zenith-pharma
chmod +x scripts/backup-cloud.sh scripts/restore-cloud.sh

# ── Sauvegarde cloud ─────────────────────────────────────────────────────
DRY_RUN=1 REMOTES="zenith" ./scripts/backup-cloud.sh     # simulation
REMOTES="zenith" ./scripts/backup-cloud.sh               # envoi réel (garde 10)
REMOTES="zenith" KEEP_COUNT=20 ./scripts/backup-cloud.sh
REMOTES="zenith gdrive" ./scripts/backup-cloud.sh        # plusieurs remotes

# Vérifier côté cloud
rclone lsf zenith:zenith-backups/

# ── Restauration ─────────────────────────────────────────────────────────
# 1. Lister (rien ne s'écrase) :
LIST=1 REMOTE=zenith CONTAINER=zenith-pharma-backend ./scripts/restore-cloud.sh
# 2. Restaurer le dernier backup (confirmation "OUI") :
REMOTE=zenith CONTAINER=zenith-pharma-backend ./scripts/restore-cloud.sh
# 3. Un fichier précis :
REMOTE=zenith FILE=backup-20261129-203751.sql CONTAINER=zenith-pharma-backend \
  ./scripts/restore-cloud.sh

# ── Planification (crontab -e) ───────────────────────────────────────────
30 12 * * * cd /opt/zenith-pharma && REMOTES="zenith" ./scripts/backup-cloud.sh >> /var/log/zenith-backup-cloud.log 2>&1
30 20 * * * cd /opt/zenith-pharma && REMOTES="zenith" ./scripts/backup-cloud.sh >> /var/log/zenith-backup-cloud.log 2>&1
```

Envoi « à la fermeture » : service systemd `oneshot` avec
`ExecStop=/opt/zenith-pharma/scripts/backup-cloud.sh`, activé au boot.

### Pièges rencontrés en test

- `rclone config update` : le nom du remote se donne **sans** les `:` finaux.
- `rclone config show <remote>` **affiche le token d'accès complet** — ne pas
  coller cette sortie dans un chat/ticket.
- Scope `drive.readonly` → tous les uploads échouent silencieusement jusqu'au
  `copy` : vérifier le scope en amont (`drive` ou `drive.file`).

## Limites & points d'attention

- **Pas de chiffrement** (choix utilisateur) : les dumps SQL contiennent des
  données patients en clair — sécuriser le compte cloud (MFA obligatoire) et
  limiter le partage du dossier `zenith-backups`.
- Quotas gratuits : Google Drive 15 Go (partagé avec Gmail/Photos),
  OneDrive 5 Go. Un dump se mesure en dizaines de Mo non compressé →
  `KeepCount 10` tient largement ; augmenter seulement après avoir mesuré.
- La rétention cloud est **indépendante** de la rétention locale
  (`backup_retention_count` / `backup-db.ps1 -RetentionDays`).
- `rclone` en mode copy conserve les .md5 à côté du .sql (include `backup-*.sql*`).
- Si le serveur est coupé au moment de la synchro : le backup du lendemain
  rattrape (copy incrémental, seuls les nouveaux fichiers partent).
