#Requires -Version 5.1
<#
.SYNOPSIS
    Envoie les backups locaux (.\backups\) vers le cloud via rclone.
.DESCRIPTION
    Copie les fichiers backup-*.sql* vers un ou plusieurs remotes rclone
    (Google Drive, OneDrive...) puis applique la rétention : seuls les
    -KeepCount fichiers les plus récents sont conservés PAR remote.

    Prérequis (une fois) :
      1. Installer rclone :  winget install Rclone.Rclone
      2. Configurer les remotes :  rclone config
         → créer 'gdrive' (type: drive) et 'onedrive' (type: onedrive)

    Usage:  ./backup-cloud.ps1                    # gdrive + onedrive, garde 10
            ./backup-cloud.ps1 -KeepCount 20
            ./backup-cloud.ps1 -Remotes gdrive    # un seul remote
            ./backup-cloud.ps1 -DryRun            # simule sans écrire
#>
param(
    [int]$KeepCount = 10,
    [string[]]$Remotes = @('gdrive', 'onedrive'),
    [string]$RemoteDir = 'zenith-backups',
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$backupDir = Join-Path $PSScriptRoot "backups"

# --- Vérifications -------------------------------------------------------
if (-not (Get-Command rclone -ErrorAction SilentlyContinue)) {
    Write-Host "❌ rclone introuvable. Installe-le : winget install Rclone.Rclone" -ForegroundColor Red
    Write-Host "   Puis configure tes remotes : rclone config" -ForegroundColor Yellow
    exit 1
}
if (-not (Test-Path $backupDir)) {
    Write-Host "❌ Dossier backups introuvable : $backupDir" -ForegroundColor Red
    exit 1
}

$localBackups = Get-ChildItem $backupDir -Filter "backup-*.sql*" -File
if (-not $localBackups) {
    Write-Host "⚠️  Aucun backup local dans $backupDir — rien à envoyer." -ForegroundColor Yellow
    exit 0
}
$latest = $localBackups | Sort-Object Name -Descending | Select-Object -First 1
Write-Host "📦 $($localBackups.Count) fichier(s) local/aux — plus récent : $($latest.Name)" -ForegroundColor Cyan

$dry = if ($DryRun) { '--dry-run' } else { $null }
$exitCode = 0

foreach ($remote in $Remotes) {
    $dest = "${remote}:${RemoteDir}"
    Write-Host "`n☁️  Remote : $dest" -ForegroundColor Cyan

    # 1. Upload (ne supprime rien : copy, pas sync)
    rclone copy $backupDir $dest --include "backup-*.sql*" $dry
    if ($LASTEXITCODE -ne 0) {
        Write-Host "   ❌ Échec de l'envoi vers $remote" -ForegroundColor Red
        $exitCode = 1
        continue
    }
    Write-Host "   ✅ Envoi terminé" -ForegroundColor Green

    # 2. Rétention : garder les $KeepCount plus récents
    #    Les noms backup-YYYYMMDD-HHMMSS.sql se trient chronologiquement.
    $remoteFiles = rclone lsf $dest --files-only --include "backup-*.sql*" 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "   ⚠️  Impossible de lister les fichiers distants ($remote)" -ForegroundColor Yellow
        continue
    }
    $sorted = $remoteFiles | Sort-Object -Descending
    $toDelete = $sorted | Select-Object -Skip $KeepCount

    if (-not $toDelete -or $toDelete.Count -eq 0) {
        Write-Host "   🧹 Rétention OK ($($sorted.Count) ≤ $KeepCount fichiers)" -ForegroundColor Green
        continue
    }

    Write-Host "   🧹 Suppression de $($toDelete.Count) ancien(s) fichier(s)..." -ForegroundColor Yellow
    foreach ($f in $toDelete) {
        Write-Host "      - $f" -ForegroundColor DarkGray
        if (-not $DryRun) {
            rclone deletefile "$dest/$f" 2>$null
        }
    }
    Write-Host "   ✅ Rétention appliquée (conservés : $KeepCount)" -ForegroundColor Green
}

Write-Host ""
if ($DryRun) { Write-Host "ℹ️  DryRun : aucune modification réelle effectuée." -ForegroundColor Cyan }
exit $exitCode
