
#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Déploiement rapide Zenith Pharma - sans rebuild Docker
.DESCRIPTION
    Frontend : npm run build -> docker cp dist/ -> nginx reload.
    Backend  : docker cp de TOUT le dossier api/ -> restart.
               Avec -IncludeModels (backend-full ou all-full) : migrations + setup_dci_prod
               + import pharmaco MQ (substances/interactions, one-shot si base vide)
               + matching produits (match_mq_by_name + link_dci_produits).
    'all'      = frontend + backend SANS migrations ni DCI (rapide, usage courant).
    'all-full' = frontend + backend AVEC migrations + setup_dci_prod (changements de modèles).
    Avec -Rebuild : reconstruit les images Docker via docker compose build.
    Usage: .\deploy.ps1 [-Target all|all-full|frontend|backend|backend-full] [-BackupDB] [-Rebuild]
#>

param(
    [Parameter()]
    [ValidateSet("frontend", "backend", "backend-full", "all", "all-full")]
    [string]$Target = "all",
    [switch]$BackupDB,
    [switch]$Rebuild,
    # Bypass du blocage sur migrations destructives (RemoveField/RenameField/
    # DeleteModel détectés dans `migrate --plan`). À n'utiliser que pour une
    # migration "contract" délibérée, revue et backupée.
    [switch]$Force
)

$ErrorActionPreference = "Stop"
$scriptPath = Split-Path -Parent $PSCommandPath

# Détection automatique du nom des conteneurs (compose default ou container_name)
$composeFrontend = docker compose -f "$scriptPath/docker-compose.yml" ps -q frontend 2>$null | ForEach-Object { docker inspect --format='{{.Name}}' $_ 2>$null } | ForEach-Object { $_.TrimStart('/') }
$composeBackend  = docker compose -f "$scriptPath/docker-compose.yml" ps -q backend 2>$null  | ForEach-Object { docker inspect --format='{{.Name}}' $_ 2>$null } | ForEach-Object { $_.TrimStart('/') }

$FRONTEND_CONTAINER = if ($composeFrontend) { $composeFrontend } else { "zenith-pharma-frontend-dev" }
$BACKEND_CONTAINER  = if ($composeBackend)  { $composeBackend }  else { "zenith-pharma-backend-dev" }

# ── Helpers ───────────────────────────────────────────────────────────────────

function Assert-ContainerRunning {
    param([string]$ContainerName)

    $state = docker inspect --format='{{.State.Status}}' $ContainerName 2>$null
    if (-not $state) {
        Write-Host "  ❌ Conteneur '$ContainerName' introuvable. Vérifie docker compose up." -ForegroundColor Red
        throw "Conteneur '$ContainerName' absent - déploiement annulé."
    }
    if ($state -ne 'running') {
        Write-Host "  ⚠️  Conteneur '$ContainerName' est '$state'. Tentative de démarrage..." -ForegroundColor Yellow
        docker start $ContainerName | Out-Null
        Start-Sleep -Seconds 3
        $state = docker inspect --format='{{.State.Status}}' $ContainerName 2>$null
        if ($state -ne 'running') {
            Write-Host "  ❌ Impossible de démarrer '$ContainerName'. Déploiement annulé." -ForegroundColor Red
            throw "Conteneur '$ContainerName' ne démarre pas."
        }
        Write-Host "  ✅ Conteneur démarré." -ForegroundColor Green
    } else {
        Write-Host "  ✅ $ContainerName : running" -ForegroundColor Green
    }
}

function Backup-Database {
    param([string]$Reason = "pre-deploy")
    Write-Host "💾 Backup DB ($Reason)..." -ForegroundColor Yellow
    $backupScript = Join-Path $scriptPath "backup-db.ps1"
    if (Test-Path $backupScript) { & $backupScript }
    else { Write-Host "   ⚠️  backup-db.ps1 introuvable, skip" -ForegroundColor Yellow }
}

function Set-ImageTag {
    param([string]$ContainerName, [string]$ImageName)
    $img = docker inspect --format='{{.Image}}' $ContainerName 2>$null
    if ($img) {
        docker tag $img "${ImageName}:previous" 2>$null | Out-Null
        Write-Host "    🏷  Tag: ${ImageName}:previous" -ForegroundColor Gray
    }
}

function Invoke-DockerRebuild {
    param([string]$RebuildTarget = "all")
    Write-Host "🔨 Rebuild Docker ($RebuildTarget)..." -ForegroundColor Yellow
    Push-Location $scriptPath
    try {
        switch ($RebuildTarget) {
            "frontend"     { docker compose build frontend; docker compose up -d frontend }
            { $_ -in "backend","backend-full" } {
                             docker compose build backend;  docker compose up -d backend  }
            { $_ -in "all","all-full" } {
                             docker compose build;          docker compose up -d          }
            default        { throw "RebuildTarget '$RebuildTarget' non géré — rebuild annulé." }
        }
        Write-Host "✅ Rebuild terminé" -ForegroundColor Green
    } finally { Pop-Location }
}

# ── Frontend ──────────────────────────────────────────────────────────────────

function Deploy-Frontend {
    Write-Host ""
    Write-Host "🌐 Frontend — vérification conteneur..." -ForegroundColor Cyan
    Assert-ContainerRunning $FRONTEND_CONTAINER
    Set-ImageTag $FRONTEND_CONTAINER "fullstack_produits-frontend"

    Push-Location (Join-Path $scriptPath "frontend/frontend")
    try {
        Write-Host "  npm run build..." -ForegroundColor Yellow
        # Vite/node émet des warnings sur stderr (ex: "Generated an empty chunk")
        # qui déclenchent une exception avec ErrorActionPreference=Stop.
        # On relâche temporairement pour ne pas échouer sur ces warnings.
        $prevEAP = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        npm run build
        $ErrorActionPreference = $prevEAP
        if ($LASTEXITCODE -ne 0) { throw "Build frontend échoué (code $LASTEXITCODE)" }
        Write-Host "  ✅ Build OK" -ForegroundColor Green

        # Si /usr/share/nginx/html est bind-monté (docker-compose.yml), le dist/
        # de l'hôte est déjà servi : pas de cp (il échouerait sur un mount :ro).
        $htmlMounted = docker inspect -f '{{ range .Mounts }}{{ if eq .Destination "/usr/share/nginx/html" }}yes{{ end }}{{ end }}' $FRONTEND_CONTAINER 2>$null
        if ($htmlMounted -match 'yes') {
            Write-Host "  dist/ bind-monté — sync instantanée, pas de docker cp" -ForegroundColor Gray
        } else {
            Write-Host "  docker cp dist/ -> nginx..." -ForegroundColor Yellow
            docker cp dist/. "${FRONTEND_CONTAINER}:/usr/share/nginx/html/"
        }
        # Sync des confs nginx (sans effet si bind-montées, utile sinon)
        $confMounted = docker inspect -f '{{ range .Mounts }}{{ if eq .Destination "/etc/nginx/conf.d/default.conf" }}yes{{ end }}{{ end }}' $FRONTEND_CONTAINER 2>$null
        if ($confMounted -notmatch 'yes') {
            if (Test-Path "nginx.conf") { docker cp "nginx.conf" "${FRONTEND_CONTAINER}:/etc/nginx/conf.d/default.conf" }
            if (Test-Path "security-headers.conf") { docker cp "security-headers.conf" "${FRONTEND_CONTAINER}:/etc/nginx/security-headers.conf" }
        }
        # nginx -s reload écrit son notice sur stderr ("signal process started"),
        # ce qui déclenche une exception avec ErrorActionPreference=Stop.
        $prevEAP = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        docker exec $FRONTEND_CONTAINER nginx -s reload 2>&1 | Out-Null
        $ErrorActionPreference = $prevEAP
        if ($LASTEXITCODE -ne 0) { throw "nginx reload échoué (code $LASTEXITCODE)" }
        Write-Host "  ✅ Frontend déployé" -ForegroundColor Green
    } finally { Pop-Location }
}

# ── Backend ───────────────────────────────────────────────────────────────────

function Deploy-Backend {
    param([switch]$IncludeModels)

    Write-Host ""
    Write-Host "⚙️  Backend — vérification conteneur..." -ForegroundColor Cyan
    Assert-ContainerRunning $BACKEND_CONTAINER
    Set-ImageTag $BACKEND_CONTAINER "fullstack_produits-backend"

    Push-Location $scriptPath
    try {
        # Copie intégrale du dossier api/ (vues, modèles, serializers, services, management...)
        # Plus besoin de lister les fichiers un par un : tout est synchronisé d'un coup.
        Write-Host "  Copie backend/api/ -> conteneur /app/api/ ..." -ForegroundColor Yellow
        docker cp backend/api/. "${BACKEND_CONTAINER}:/app/api/"
        Write-Host "  ✅ Copie terminée" -ForegroundColor Green

        if ($IncludeModels) {
            if (Test-Path "COMPO.txt") {
                Write-Host "  Copie COMPO.txt dans le conteneur..." -ForegroundColor Yellow
                docker cp COMPO.txt "${BACKEND_CONTAINER}:/app/COMPO.txt"
            }
            if (Test-Path "unified_meds.txt") {
                Write-Host "  Copie unified_meds.txt dans le conteneur..." -ForegroundColor Yellow
                docker cp unified_meds.txt "${BACKEND_CONTAINER}:/app/unified_meds.txt"
            }

            Write-Host "  ⚠️  makemigrations sur la cible (usage dev) — en prod, les fichiers" -ForegroundColor Yellow
            Write-Host "      de migration doivent être versionnés (git) AVANT déploiement." -ForegroundColor Yellow
            Write-Host "  Migrations..." -ForegroundColor Yellow
            docker exec $BACKEND_CONTAINER python manage.py makemigrations 2>&1 |
                Select-String -Pattern "No changes|Migration|already" |
                ForEach-Object { Write-Host "    $_" }

            # ── Dry-run : afficher le plan et bloquer les opérations destructives ──
            # Expand/contract : les suppressions/renommages doivent partir dans une
            # release "contract" dédiée, pas en plein déploiement expand.
            $migPlan = docker exec $BACKEND_CONTAINER python manage.py migrate --plan 2>&1 | Out-String
            $planLines = $migPlan -split "`r?`n" | Where-Object { $_.Trim() -ne '' }
            Write-Host "  Plan de migration :" -ForegroundColor Yellow
            foreach ($l in $planLines) { Write-Host "    $($l.Trim())" -ForegroundColor Gray }

            # `migrate --plan` affiche operation.describe() (« Remove field … »),
            # pas les noms de classes d'opérations.
            $destructive = $planLines | Where-Object { $_ -match '(?i)remove field|rename field|delete model' }
            $risky       = $planLines | Where-Object { $_ -match '(?i)alter field|rename model|remove constraint|remove index' }
            if ($destructive) {
                Write-Host "  ⚠️  OPÉRATIONS DESTRUCTIVES détectées :" -ForegroundColor Red
                foreach ($l in $destructive) { Write-Host "    $($l.Trim())" -ForegroundColor Red }
                if (-not $Force) {
                    throw "Migration destructive bloquée — le code en cours tourne pendant migrate. " +
                          "Découper en release 'contract' dédiée, ou relancer avec -Force après backup."
                }
                Write-Host "  ⚠️  -Force fourni : opérations destructives appliquées (backup fait ?)" -ForegroundColor Yellow
            }
            if ($risky) {
                Write-Host "  ⚠️  Opérations à risque (verrous/réécriture possible) :" -ForegroundColor Yellow
                foreach ($l in $risky) { Write-Host "    $($l.Trim())" -ForegroundColor Yellow }
            }

            docker exec $BACKEND_CONTAINER python manage.py migrate 2>&1 |
                Select-String -Pattern "Applying|OK|No migrations" |
                ForEach-Object { Write-Host "    $_" }

            Write-Host "  Setup DCI / Substances..." -ForegroundColor Yellow
            $oldPreference = $ErrorActionPreference
            $ErrorActionPreference = "Continue"
            try {
                docker exec $BACKEND_CONTAINER python manage.py setup_dci_prod 2>&1 |
                    ForEach-Object { Write-Host "    $_" }
            } finally {
                $ErrorActionPreference = $oldPreference
            }

            # Données pharmaco MQ (substances + interactions) — one-shot par
            # client : on ne l'importe que si la base n'en contient pas encore.
            # (import_mq_data est idempotent mais la boucle d'update sur 200k+
            # paires prendrait des minutes à chaque release.)
            docker exec $BACKEND_CONTAINER sh -c "test -f /app/dci/export/mq_inter.csv"
            if ($LASTEXITCODE -eq 0) {
                $hasInteractions = (docker exec $BACKEND_CONTAINER python manage.py shell -c "from api.models import DrugInteraction; print('Y' if DrugInteraction.objects.exists() else 'N')" 2>$null | Out-String).Trim()
                if ($hasInteractions -match 'Y\s*$') {
                    Write-Host "  Pharmaco MQ : interactions déjà présentes — import ignoré" -ForegroundColor Gray
                } else {
                    Write-Host "  Import pharmaco MQ (substances + interactions)..." -ForegroundColor Yellow
                    $ErrorActionPreference = "Continue"
                    try {
                        docker exec $BACKEND_CONTAINER python manage.py import_mq_data 2>&1 |
                            ForEach-Object { Write-Host "    $_" }
                    } finally {
                        $ErrorActionPreference = $oldPreference
                    }
                }
                # Matching produits ↔ DCI/substances : sûr à rejouer à chaque
                # release (ne touche que les produits non encore liés).
                Write-Host "  Matching produits ↔ substances/DCI..." -ForegroundColor Yellow
                $ErrorActionPreference = "Continue"
                try {
                    docker exec $BACKEND_CONTAINER python manage.py match_mq_by_name 2>&1 |
                        ForEach-Object { Write-Host "    $_" }
                    docker exec $BACKEND_CONTAINER python manage.py link_dci_produits 2>&1 |
                        ForEach-Object { Write-Host "    $_" }
                } finally {
                    $ErrorActionPreference = $oldPreference
                }
            } else {
                Write-Host "  Pharmaco MQ : dci/export absent de l'image — étape ignorée" -ForegroundColor Gray
            }

            # Nettoyage des fichiers temporaires dans le conteneur
            docker exec $BACKEND_CONTAINER rm -f /app/COMPO.txt /app/unified_meds.txt 2>$null | Out-Null
        }

        Write-Host "  Redémarrage conteneur..." -ForegroundColor Yellow
        docker restart $BACKEND_CONTAINER | Out-Null

        # Smoke test : le conteneur redémarré doit répondre sur /api/health/
        # (endpoint sans auth, cf. backend/api/urls.py). 12 tentatives × 5s = 60s max.
        Write-Host "  Smoke test /api/health/ ..." -ForegroundColor Yellow
        $smokeOk = $false
        for ($i = 1; $i -le 12; $i++) {
            $prevEAP = $ErrorActionPreference
            $ErrorActionPreference = "Continue"
            docker exec $BACKEND_CONTAINER python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/api/health/', timeout=3)" 2>$null | Out-Null
            $smokeExit = $LASTEXITCODE
            $ErrorActionPreference = $prevEAP
            if ($smokeExit -eq 0) { $smokeOk = $true; break }
            Write-Host "    tentative $i/12 — backend pas encore prêt" -ForegroundColor Gray
            Start-Sleep -Seconds 5
        }
        if (-not $smokeOk) {
            Write-Host "  ❌ Smoke test ÉCHOUÉ : /api/health/ injoignable après 60s." -ForegroundColor Red
            throw "Backend déployé mais ne répond pas — vérifier : docker logs $BACKEND_CONTAINER"
        }
        Write-Host "  ✅ Smoke test OK" -ForegroundColor Green
        Write-Host "  ✅ Backend déployé" -ForegroundColor Green
    } finally { Pop-Location }
}

# ── Main ──────────────────────────────────────────────────────────────────────

Write-Host ""
Write-Host "══════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "   Zenith Pharma — Déploiement  [$Target]" -ForegroundColor Cyan
Write-Host "══════════════════════════════════════════" -ForegroundColor Cyan

if ($BackupDB) { Backup-Database }

if ($Rebuild) {
    Invoke-DockerRebuild -RebuildTarget $Target
} else {
    switch ($Target) {
        "frontend"     { Deploy-Frontend }
        "backend"      { Deploy-Backend }
        "backend-full" { Deploy-Backend -IncludeModels }
        "all"          { Deploy-Frontend; Deploy-Backend }
        "all-full"     { Deploy-Frontend; Deploy-Backend -IncludeModels }
    }
}

Write-Host ""
Write-Host "══════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "  ✅ Déploiement terminé !" -ForegroundColor Green
Write-Host "══════════════════════════════════════════" -ForegroundColor Cyan
Write-Host ""
Write-Host "Commandes utiles:" -ForegroundColor White
Write-Host "  Backup DB :     .\backup-db.ps1" -ForegroundColor Gray
Write-Host "  Rollback :      .\rollback.ps1" -ForegroundColor Gray
Write-Host "  Rollback + DB : .\rollback.ps1 -IncludeDB" -ForegroundColor Gray
Write-Host ""
