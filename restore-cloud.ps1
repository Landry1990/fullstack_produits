#Requires -Version 5.1
<#
.SYNOPSIS
    Restaure la base depuis un backup cloud (rclone).
.DESCRIPTION
    Télécharge le fichier choisi (ou le plus récent) depuis un remote rclone
    dans .\backups\, puis lance `manage.py restore_database` dans le conteneur
    backend — une seule commande de bout en bout.

    ⚠️  La restauration ÉCRASE toute la base actuelle (DROP SCHEMA + reimport).
    Une confirmation "OUI" est demandée.

    Usage:  ./restore-cloud.ps1                            # dernier backup gdrive
            ./restore-cloud.ps1 -Remote onedrive           # depuis OneDrive
            ./restore-cloud.ps1 -File backup-20261101.sql  # fichier précis
            ./restore-cloud.ps1 -List                      # lister sans restaurer
            ./restore-cloud.ps1 -Container zenith-pharma-backend   # prod
#>
param(
    [string]$Remote = 'gdrive',
    [string]$RemoteDir = 'zenith-backups',
    [string]$File = '',
    [string]$Container = 'fullstack_produits-backend-1',
    [switch]$List
)

$ErrorActionPreference = "Stop"
$backupDir = Join-Path $PSScriptRoot "backups"
New-Item -ItemType Directory -Path $backupDir -Force | Out-Null

if (-not (Get-Command rclone -ErrorAction SilentlyContinue)) {
    Write-Host "❌ rclone introuvable : winget install Rclone.Rclone puis rclone config" -ForegroundColor Red
    exit 1
}

$src = "${Remote}:${RemoteDir}"

# --- Lister les backups distants ------------------------------------------
$remoteFiles = rclone lsf $src --files-only --include "backup-*.sql" 2>$null
if ($LASTEXITCODE -ne 0 -or -not $remoteFiles) {
    Write-Host "❌ Aucun backup trouvé sur $src" -ForegroundColor Red
    exit 1
}
$sorted = @($remoteFiles | Sort-Object -Descending)

Write-Host "☁️  Backups sur $src (plus récents en premier) :" -ForegroundColor Cyan
$sorted | Select-Object -First 10 | ForEach-Object { Write-Host "   $_" }
if ($sorted.Count -gt 10) { Write-Host "   … et $($sorted.Count - 10) de plus" }

if ($List) { exit 0 }

# --- Choisir le fichier ----------------------------------------------------
$target = if ($File) { $File } else { $sorted[0] }
if ($File -and $sorted -notcontains $File) {
    Write-Host "❌ Fichier introuvable sur le remote : $File" -ForegroundColor Red
    exit 1
}
Write-Host "`n📥 Téléchargement de $target..." -ForegroundColor Cyan
rclone copyto "$src/$target" (Join-Path $backupDir $target)
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Échec du téléchargement" -ForegroundColor Red
    exit 1
}
Write-Host "   ✅ Fichier récupéré dans .\backups\" -ForegroundColor Green

# --- Confirmation (destructif) ---------------------------------------------
Write-Host "`n⚠️  La restauration va ÉCRASER la base actuelle de $Container" -ForegroundColor Yellow
$confirm = Read-Host "   Tape OUI pour continuer"
if ($confirm -ne 'OUI') {
    Write-Host "   Annulé. Le fichier reste dans .\backups\$target" -ForegroundColor Cyan
    exit 0
}

# --- Restauration dans le conteneur backend --------------------------------
# Le dossier ./backups de l'hôte est monté sur /backups dans le conteneur.
Write-Host "`n🔧 Restauration en cours..." -ForegroundColor Cyan
docker exec $Container python manage.py restore_database "/backups/$target" --no-confirm
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ La restauration a échoué" -ForegroundColor Red
    exit 1
}
Write-Host "`n✅ Base restaurée depuis $target" -ForegroundColor Green
