# ============================================================================
# agy cua Dung uninstaller / Go cai dat agy cua Dung
# ============================================================================
param(
    [switch]$KillRunning
)
$ErrorActionPreference = 'Stop'

$AppDir    = Join-Path $env:LOCALAPPDATA 'Programs\Antigravity'
$Resources = Join-Path $AppDir 'resources'
$Asar      = Join-Path $Resources 'app.asar'
$Backup    = Join-Path $Resources 'app.asar.pixel-backup'

function Write-Step($msg) { Write-Host "[lumina] $msg" -ForegroundColor Cyan }
function Fail($msg) { Write-Host "[lumina] ERROR / LOI: $msg" -ForegroundColor Red; exit 1 }

$procs = @(Get-Process -Name 'Antigravity', 'language_server' -ErrorAction SilentlyContinue)
if ($procs.Count -gt 0) {
    if ($KillRunning) {
        Write-Step "Stopping running Antigravity / Dang dong Antigravity..."
        $procs | Stop-Process -Force -Confirm:$false
        Start-Sleep -Seconds 2
    }
    else {
        Fail "Antigravity is running. Close it or run: .\uninstall.ps1 -KillRunning | Antigravity dang chay, hay dong han hoac chay: .\uninstall.ps1 -KillRunning"
    }
}

if (Test-Path $Backup) {
    Write-Step "Restoring original app.asar / Dang khoi phuc app.asar goc..."
    Copy-Item $Backup $Asar -Force
    Remove-Item $Backup -Force -Confirm:$false
}
else {
    Write-Step "No backup found (app.asar.pixel-backup). Nothing to restore. / Khong co ban backup de khoi phuc."
}

foreach ($folder in @('lumina-theme', 'kanagawa-theme')) {
    $ThemeDst = Join-Path $Resources $folder
    if (Test-Path $ThemeDst) {
        Write-Step "Removing $folder assets / Dang xoa thu muc $folder..."
        Remove-Item $ThemeDst -Recurse -Force -Confirm:$false
    }
}

$ActiveConfigPath = Join-Path $Resources 'active-theme.json'
if (Test-Path $ActiveConfigPath) {
    Remove-Item $ActiveConfigPath -Force -Confirm:$false
}

Write-Step "Done! Antigravity restored to stock. / Hoan tat! Antigravity da tro ve mac dinh."
