---
name: sauvegarde-cloud
description: Use when configuring or running off-site cloud backups via rclone (Google Drive, OneDrive), using backup-cloud/restore-cloud scripts, tuning cloud retention (KeepCount), scheduling backups (Task Scheduler, cron, systemd), or restoring a database from a remote.
---

# Sauvegarde cloud (off-site) — Fullstack Produits

> Référence complète (runbook testé Linux Mint 2026-11-29) : lire
> `docs/agent/sauvegarde-cloud.md`. Ce skill ne contient que les règles clés.

## Scripts

- `backup-cloud.ps1` (racine, Windows) / `scripts/backup-cloud.sh` (Linux)
- `restore-cloud.ps1` / `scripts/restore-cloud.sh`

```powershell
pwsh -File ./backup-cloud.ps1 -KeepCount 20 -Remotes gdrive   # envoi
pwsh -File ./restore-cloud.ps1 -List                           # lister
pwsh -File ./restore-cloud.ps1 -Remote onedrive -File backup-XXX.sql -Container zenith-pharma-backend
```

## Règles rouges

- `rclone copy`, **jamais `sync`** — ne supprime rien sur le remote hors rétention.
- Restore = **destructif** (DROP SCHEMA + reimport via `manage.py restore_database
  --no-confirm`) — confirmation « OUI » exigée, prévenir l'utilisateur.
- **Pas de chiffrement** : dumps SQL = données patients en clair → compte cloud
  avec MFA, partage du dossier `zenith-backups` limité.
- `rclone config show <remote>` affiche le token complet — ne jamais le coller
  dans un chat/ticket.

## Pièges connus

- `rclone config update <remote>` : nom **sans** les `:` finaux.
- Scope `drive.readonly` → uploads qui échouent silencieusement : vérifier le
  scope (`drive` ou `drive.file`) avant.
- Rétention cloud (`-KeepCount`, par remote, tri chronologique sur
  `backup-YYYYMMDD-HHMMSS.sql`) **indépendante** de la rétention locale.
- Le script cloud doit tourner **après** le backup local de l'app
  (paramètres > sauvegardes).
