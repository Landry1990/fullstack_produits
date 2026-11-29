#!/bin/bash
# restore-cloud.sh — Restaure la base depuis un backup cloud (rclone).
#
# ⚠️  La restauration ÉCRASE toute la base actuelle (DROP SCHEMA + reimport).
#
# Usage :
#   ./scripts/restore-cloud.sh                          # dernier backup gdrive
#   REMOTE=onedrive ./scripts/restore-cloud.sh          # depuis OneDrive
#   FILE=backup-20261101-120000.sql ./scripts/restore-cloud.sh
#   LIST=1 ./scripts/restore-cloud.sh                   # lister sans restaurer
#   CONTAINER=zenith-pharma-backend ./scripts/restore-cloud.sh   # prod

set -e

REMOTE="${REMOTE:-gdrive}"
REMOTE_DIR="${REMOTE_DIR:-zenith-backups}"
CONTAINER="${CONTAINER:-fullstack_produits-backend-1}"
FILE="${FILE:-}"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKUP_DIR="$(dirname "$SCRIPT_DIR")/backups"
mkdir -p "$BACKUP_DIR"

command -v rclone >/dev/null || { echo "❌ rclone introuvable — voir https://rclone.org/install/"; exit 1; }

src="${REMOTE}:${REMOTE_DIR}"

# --- Lister les backups distants -------------------------------------------
mapfile -t remote_files < <(rclone lsf "$src" --files-only --include 'backup-*.sql' | sort -r)
if [ "${#remote_files[@]}" -eq 0 ]; then
    echo "❌ Aucun backup trouvé sur $src"
    exit 1
fi

echo "☁️  Backups sur $src (plus récents en premier) :"
printf '   %s\n' "${remote_files[@]:0:10}"
[ "${#remote_files[@]}" -gt 10 ] && echo "   … et $((${#remote_files[@]} - 10)) de plus"

[ -n "$LIST" ] && exit 0

# --- Choisir le fichier ------------------------------------------------------
target="${FILE:-${remote_files[0]}}"
if [ -n "$FILE" ]; then
    found=0
    for f in "${remote_files[@]}"; do [ "$f" = "$FILE" ] && found=1 && break; done
    [ "$found" -eq 1 ] || { echo "❌ Fichier introuvable sur le remote : $FILE"; exit 1; }
fi

echo ""
echo "📥 Téléchargement de $target..."
rclone copyto "$src/$target" "$BACKUP_DIR/$target"
echo "   ✅ Fichier récupéré dans ./backups/"

# --- Confirmation (destructif) ----------------------------------------------
echo ""
echo "⚠️  La restauration va ÉCRASER la base actuelle de $CONTAINER"
read -rp "   Tape OUI pour continuer : " confirm
[ "$confirm" = "OUI" ] || { echo "   Annulé. Le fichier reste dans ./backups/$target"; exit 0; }

# --- Restauration dans le conteneur backend ----------------------------------
# ./backups de l'hôte est monté sur /backups dans le conteneur.
echo ""
echo "🔧 Restauration en cours..."
docker exec "$CONTAINER" python manage.py restore_database "/backups/$target" --no-confirm
echo ""
echo "✅ Base restaurée depuis $target"
