#!/bin/bash
# backup-cloud.sh — Envoie les backups locaux (./backups/) vers le cloud via rclone.
#
# Prérequis (une fois) :
#   1. Installer rclone : https://rclone.org/install/  (apt/paquet selon distro)
#   2. rclone config  → créer les remotes 'gdrive' (drive) et 'onedrive' (onedrive)
#
# Usage :
#   ./scripts/backup-cloud.sh                    # gdrive + onedrive, garde 10
#   KEEP_COUNT=20 ./scripts/backup-cloud.sh
#   REMOTES="gdrive" ./scripts/backup-cloud.sh   # un seul remote
#   DRY_RUN=1 ./scripts/backup-cloud.sh          # simulation
#
# Cron suggéré (après le backup de l'app) :
#   30 12 * * * /chemin/projet/scripts/backup-cloud.sh >> /var/log/backup-cloud.log 2>&1

set -e

KEEP_COUNT="${KEEP_COUNT:-10}"
REMOTE_DIR="${REMOTE_DIR:-zenith-backups}"
REMOTES="${REMOTES:-gdrive onedrive}"
DRY="${DRY_RUN:+--dry-run}"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKUP_DIR="$(dirname "$SCRIPT_DIR")/backups"

command -v rclone >/dev/null || { echo "❌ rclone introuvable — voir https://rclone.org/install/"; exit 1; }
[ -d "$BACKUP_DIR" ] || { echo "❌ Dossier backups introuvable : $BACKUP_DIR"; exit 1; }

COUNT=$(find "$BACKUP_DIR" -maxdepth 1 -name 'backup-*.sql*' | wc -l)
[ "$COUNT" -gt 0 ] || { echo "⚠️  Aucun backup local — rien à envoyer."; exit 0; }
echo "📦 $COUNT fichier(s) local/aux — plus récent : $(ls -1t "$BACKUP_DIR"/backup-*.sql* | head -1 | xargs -n1 basename)"

EXIT_CODE=0
for remote in $REMOTES; do
    dest="${remote}:${REMOTE_DIR}"
    echo ""
    echo "☁️  Remote : $dest"

    # 1. Upload (copy, pas sync : ne supprime rien de distant)
    if ! rclone copy "$BACKUP_DIR" "$dest" --include 'backup-*.sql*' $DRY; then
        echo "   ❌ Échec de l'envoi vers $remote"
        EXIT_CODE=1
        continue
    fi
    echo "   ✅ Envoi terminé"

    # 2. Rétention : garder les KEEP_COUNT plus récents
    #    backup-YYYYMMDD-HHMMSS.sql se trie chronologiquement.
    mapfile -t remote_files < <(rclone lsf "$dest" --files-only --include 'backup-*.sql*' | sort -r)
    total=${#remote_files[@]}
    if [ "$total" -le "$KEEP_COUNT" ]; then
        echo "   🧹 Rétention OK ($total ≤ $KEEP_COUNT fichiers)"
        continue
    fi

    delete_count=$((total - KEEP_COUNT))
    echo "   🧹 Suppression de $delete_count ancien(s) fichier(s)..."
    for ((i = KEEP_COUNT; i < total; i++)); do
        echo "      - ${remote_files[$i]}"
        [ -z "$DRY_RUN" ] && rclone deletefile "$dest/${remote_files[$i]}" || true
    done
    echo "   ✅ Rétention appliquée (conservés : $KEEP_COUNT)"
done

[ -n "$DRY_RUN" ] && echo "ℹ️  DryRun : aucune modification réelle effectuée."
exit $EXIT_CODE
