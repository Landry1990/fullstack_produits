#!/usr/bin/env bash
# ============================================================
# update-app.sh — Mise à jour rapide (hot deploy) depuis l'app
#
# Contrairement à nightly-update.sh qui fait un full rebuild Docker,
# ce script copie directement le code dans les conteneurs existants :
#   1. git pull
#   2. docker cp backend → conteneur backend
#   3. migrate + collectstatic
#   4. docker restart backend (redémarrage bref ~5s)
#   (le frontend n'est PAS hot-deployé : dist/ est gitignored → rebuild
#    d'image uniquement, via nightly-update.sh)
#
# Avantages :
#   - Pas de rebuild Docker (30s au lieu de 10-15 min)
#   - Le frontend ne redémarre jamais (nginx reload = instantané)
#   - Si internet coupe pendant git pull → on annule, l'app continue
#   - Le statut est écrit dans update_status.json à chaque étape
#
# Écrit un statut JSON dans update_status.json à chaque étape
# pour que le frontend puisse afficher la progression.
# ============================================================

set -uo pipefail  # pas de -e : on gère les erreurs manuellement

APP_DIR="${APP_DIR:-/opt/zenith-pharma}"
STATUS_FILE="$APP_DIR/update_status.json"
LOG_FILE="$APP_DIR/logs/update-app.log"
BACKEND_CONTAINER="zenith-pharma-backend"
FRONTEND_CONTAINER="zenith-pharma-frontend"

mkdir -p "$APP_DIR/logs"

# ── Helpers ──────────────────────────────────────────────────

write_status() {
    local status="$1"
    local step="$2"
    local extra="${3:-}"
    local ts
    ts=$(date '+%Y-%m-%d %H:%M:%S')
    local json="{\"status\":\"$status\",\"step\":\"$step\",\"started_at\":\"$ts\""
    if [ "$status" = "done" ] || [ "$status" = "failed" ]; then
        json="$json,\"finished_at\":\"$ts\""
    fi
    if [ -n "$extra" ]; then
        json="$json,\"error\":\"$extra\""
    fi
    json="$json}"
    echo "$json" > "$STATUS_FILE"
}

log() {
    echo "[$(date '+%H:%M:%S')] $*" | tee -a "$LOG_FILE"
}

# ── Étape 0 : Démarrage ──────────────────────────────────────

write_status "running" "Démarrage de la mise à jour..."
log "========================================"
log "  Mise à jour Zenith Pharma (hot deploy)"
log "========================================"

# ── Étape 1 : Vérifier connexion Internet ────────────────────

write_status "running" "Vérification de la connexion Internet..."
if ! curl -fsSL --connect-timeout 10 -o /dev/null https://github.com 2>/dev/null; then
    write_status "failed" "Pas de connexion Internet" "Connexion à GitHub impossible"
    log "✗ Pas de connexion Internet — mise à jour annulée"
    exit 2
fi
log "✓ Connexion Internet OK"

# ── Étape 2 : Git pull ───────────────────────────────────────

write_status "running" "Récupération du nouveau code (git pull)..."
cd "$APP_DIR" || {
    write_status "failed" "Impossible d'accéder au dossier $APP_DIR"
    exit 1
}

# Capturer le hash de requirements.txt AVANT le pull
REQUIREMENTS_HASH_BEFORE=""
if [ -f "$APP_DIR/backend/requirements.txt" ]; then
    REQUIREMENTS_HASH_BEFORE=$(sha256sum "$APP_DIR/backend/requirements.txt" 2>/dev/null | cut -d' ' -f1)
fi

# Capturer le commit AVANT le pull — sert à détecter si le frontend a changé
# (dist/ n'est pas tracké : il est buildé dans l'image → changement frontend
# = rebuild Docker nécessaire, délégué à nightly-update.sh plus bas).
HEAD_BEFORE=$(git rev-parse HEAD 2>/dev/null || echo "")

# Le script tourne dans le conteneur backend (root) alors que le repo appartient
# à l'utilisateur hôte — git refuse sinon ("dubious ownership"). --global écrit
# dans le home root du conteneur : ré-appliqué à chaque run, donc survit aux
# recréations du conteneur.
git config --global --add safe.directory "$APP_DIR" 2>/dev/null || true

# Les scripts .sh reçoivent un chmod +x (install.sh, system_admin) — sans
# core.fileMode=false git les verrait comme modifiés et bloquerait le merge.
# --autostash : préserve/remet d'éventuelles retouches locales sur le serveur.
git config --local core.fileMode false 2>/dev/null || true

# dist/ est un artefact de build tracké : il peut être localement "modifié"
# (rebuild sur place, fins de ligne) et bloque le merge — autostash ne
# s'applique qu'aux rebases, pas aux merges. On le réinitialise, le pull
# ramène la version commitée. Idem pour les fichiers NON trackés dans
# dist/ (assets hashés générés localement) qui bloqueraient le merge
# ("untracked working tree files would be overwritten").
git checkout -- frontend/frontend/dist/ 2>/dev/null || true
git clean -fdq frontend/frontend/dist/ 2>/dev/null || true

if ! git pull --autostash origin main >> "$LOG_FILE" 2>&1; then
    write_status "failed" "Échec du git pull" "Vérifiez la connexion ou les conflits"
    log "✗ Échec du git pull"
    exit 1
fi
log "✓ Git pull terminé"

# ── Étape 2b : Détection changement requirements.txt ─────────
# Si requirements.txt a changé, il faut un rebuild Docker complet
# (nouvelles dépendances Python à installer dans l'image).
# On délègue à nightly-update.sh qui gère le rebuild + basculement.
REQUIREMENTS_HASH_AFTER=""
if [ -f "$APP_DIR/backend/requirements.txt" ]; then
    REQUIREMENTS_HASH_AFTER=$(sha256sum "$APP_DIR/backend/requirements.txt" 2>/dev/null | cut -d' ' -f1)
fi

NEED_REBUILD=false
REBUILD_REASON=""

if [ -n "$REQUIREMENTS_HASH_BEFORE" ] && [ -n "$REQUIREMENTS_HASH_AFTER" ] && [ "$REQUIREMENTS_HASH_BEFORE" != "$REQUIREMENTS_HASH_AFTER" ]; then
    NEED_REBUILD=true
    REBUILD_REASON="requirements.txt modifié"
    log "⚠ requirements.txt a changé — rebuild Docker complet nécessaire"
    log "  Avant : ${REQUIREMENTS_HASH_BEFORE:0:12}..."
    log "  Après  : ${REQUIREMENTS_HASH_AFTER:0:12}..."
fi

# Frontend : dist/ est gitignored et buildé dans l'image — tout changement
# dans frontend/frontend/ nécessite un rebuild d'image pour être servi.
if [ -n "$HEAD_BEFORE" ]; then
    if git diff --name-only "$HEAD_BEFORE" HEAD 2>/dev/null | grep -q '^frontend/frontend/'; then
        NEED_REBUILD=true
        REBUILD_REASON="${REBUILD_REASON:+$REBUILD_REASON, }frontend modifié"
        log "⚠ Des fichiers frontend ont changé — rebuild d'image nécessaire"
        git diff --name-only "$HEAD_BEFORE" HEAD -- frontend/frontend/ 2>/dev/null | head -10 | while read -r f; do log "  - $f"; done
    fi
fi

if [ "$NEED_REBUILD" = "true" ]; then
    write_status "running" "Rebuild Docker complet en cours ($REBUILD_REASON) — l'application restera accessible..."

    # Déléguer à nightly-update.sh (rebuild + basculement + rollback auto)
    NIGHTLY_SCRIPT="$APP_DIR/nightly-update.sh"
    if [ -f "$NIGHTLY_SCRIPT" ]; then
        chmod +x "$NIGHTLY_SCRIPT" 2>/dev/null || true
        log "→ Délégation à nightly-update.sh pour le rebuild complet"
        # --force-rebuild : le pull est déjà fait, sans ça nightly-update.sh
        # sortirait sur « Déjà à jour — rien à faire » (LOCAL == REMOTE).
        # nightly-update.sh écrit lui-même le statut dans update_status.json
        exec bash "$NIGHTLY_SCRIPT" --force-rebuild
        # exec remplace le processus — les lignes suivantes ne s'exécutent pas
    else
        write_status "failed" "Rebuild nécessaire ($REBUILD_REASON) mais nightly-update.sh introuvable" \
            "Rebuild Docker nécessaire — contactez le support"
        log "✗ nightly-update.sh introuvable — impossible de faire le rebuild"
        exit 1
    fi
fi
log "✓ Aucun rebuild nécessaire — hot deploy backend seul"

# ── Étape 3 : Backup DB ──────────────────────────────────────

write_status "running" "Sauvegarde de la base de données..."
if [ -f "$APP_DIR/backup-db.sh" ]; then
    chmod +x "$APP_DIR/backup-db.sh" 2>/dev/null || true
    if bash "$APP_DIR/backup-db.sh" >> "$LOG_FILE" 2>&1; then
        log "✓ Backup DB terminé"
    else
        log "⚠ Backup DB échoué — on continue quand même"
    fi
else
    log "⚠ backup-db.sh introuvable — skip backup"
fi

# ── Étape 4 : Copie backend dans le conteneur ────────────────

write_status "running" "Copie du code backend..."
if ! docker cp "$APP_DIR/backend/api/." "$BACKEND_CONTAINER:/app/api/" >> "$LOG_FILE" 2>&1; then
    write_status "failed" "Échec de la copie backend" "docker cp a échoué"
    log "✗ Échec copie backend"
    exit 1
fi
docker cp "$APP_DIR/backend/manage.py" "$BACKEND_CONTAINER:/app/manage.py" >> "$LOG_FILE" 2>&1 || true
log "✓ Code backend copié"

# ── Étape 5 : Migrations ─────────────────────────────────────

write_status "running" "Application des migrations..."
if ! docker exec "$BACKEND_CONTAINER" python manage.py migrate --noinput >> "$LOG_FILE" 2>&1; then
    log "⚠ Migrations échouées — on continue"
else
    log "✓ Migrations appliquées"
fi

# ── Étape 6 : Collectstatic ──────────────────────────────────

write_status "running" "Collecte des fichiers statiques..."
docker exec "$BACKEND_CONTAINER" python manage.py collectstatic --noinput --clear >> "$LOG_FILE" 2>&1 || true
log "✓ Fichiers statiques collectés"

# ── Étape 7 : Frontend (non hot-deployé) ──────────────────────

# IMPORTANT : tout ce qui doit se faire avant le restart backend doit
# rester AVANT — le restart final tue ce script (il tourne dans le
# conteneur backend), rien après ne s'exécuterait.

write_status "running" "Frontend : géré par rebuild image (hors hot-deploy)..."
# Le hot-deploy ne couvre QUE le backend : frontend/dist est gitignored
# (généré uniquement à l'intérieur de l'image Docker au build). Le frontend
# est mis à jour par rebuild d'image via nightly-update.sh.
log "Frontend : géré par rebuild image (nightly-update), hot-deploy ignoré"

# ── Étape 8 : Redémarrage backend via helper détaché ──────────

# ⚠️ Ce script s'exécute DANS le conteneur backend. Un `docker restart`
# direct se tue lui-même (le processus meurt avec le conteneur).
# SOLUTION (même pattern que nightly-update.sh) : un conteneur helper
# détaché, hors du projet compose, attend 3s puis redémarre le backend.
# Il survit au restart car il n'appartient pas au projet.

write_status "done" "Mise à jour terminée — le backend redémarre, l'application sera disponible dans quelques secondes"
log "✓ Statut 'done' écrit — programmation du redémarrage backend..."

# Image pour le helper : docker:latest si présente, sinon l'image du backend
# (elle contient déjà le CLI docker puisque ce script l'utilise)
HELPER_IMAGE="docker:latest"
if ! docker image inspect "$HELPER_IMAGE" >/dev/null 2>&1; then
    HELPER_IMAGE=$(docker inspect --format '{{.Image}}' "$BACKEND_CONTAINER" 2>/dev/null || echo "")
fi

docker rm -f zenith-restart-helper >/dev/null 2>&1 || true
if [ -n "$HELPER_IMAGE" ]; then
    docker run --rm -d \
        --name zenith-restart-helper \
        -v /var/run/docker.sock:/var/run/docker.sock \
        "$HELPER_IMAGE" \
        sh -c "sleep 3 && docker restart $BACKEND_CONTAINER" \
        >> "$LOG_FILE" 2>&1 || {
            # Fallback : restart direct (le script meurt ici, le statut done est déjà écrit)
            log "⚠ Helper indisponible — restart direct"
            docker restart "$BACKEND_CONTAINER" >> "$LOG_FILE" 2>&1 || true
        }
else
    log "⚠ Aucune image helper trouvée — restart direct"
    docker restart "$BACKEND_CONTAINER" >> "$LOG_FILE" 2>&1 || true
fi

log "========================================"
log "  Mise à jour terminée !"
log "  Pense à faire Ctrl+F5 dans le navigateur."
log "========================================"

exit 0
