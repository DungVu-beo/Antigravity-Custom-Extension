# ============================================================================
# agy cua Dung installer for Antigravity 2.x (Windows)
# Bộ cài đặt agy cua Dung cho Antigravity 2.x (Windows)
# ============================================================================
param(
    [switch]$KillRunning,
    [string]$Theme = "lumina"
)
$ErrorActionPreference = 'Stop'

$ThemeName = 'lumina-theme'
$AppDir    = Join-Path $env:LOCALAPPDATA 'Programs\Antigravity'
$Resources = Join-Path $AppDir 'resources'
$Asar      = Join-Path $Resources 'app.asar'
$Backup    = Join-Path $Resources 'app.asar.pixel-backup'
$Injector  = Join-Path $PSScriptRoot 'patch\pixelTheme.js'
$ThemeSrc  = Join-Path $PSScriptRoot $ThemeName
$Work      = Join-Path $env:TEMP ('lumina-theme-' + [guid]::NewGuid().ToString('N').Substring(0, 8))

function Write-Step($msg) { Write-Host "[lumina] $msg" -ForegroundColor Cyan }
function Fail($msg) { Write-Host "[lumina] ERROR / LOI: $msg" -ForegroundColor Red; exit 1 }

if (-not (Test-Path $Asar))     { Fail "app.asar not found at $Asar / Khong tim thay app.asar." }
if (-not (Test-Path $Injector)) { Fail "patch\pixelTheme.js not found / Khong tim thay patch\pixelTheme.js." }
if (-not (Test-Path $ThemeSrc)) { Fail "$ThemeName folder not found / Khong tim thay thu muc $ThemeName." }

# --- 1. Ensure Antigravity is closed before touching app.asar ---
$procs = @(Get-Process -Name 'Antigravity', 'language_server' -ErrorAction SilentlyContinue)
if ($procs.Count -gt 0) {
    if ($KillRunning) {
        Write-Step "Stopping running Antigravity / Dang dong Antigravity..."
        $procs | Stop-Process -Force -Confirm:$false
        Start-Sleep -Seconds 2
    }
    else {
        Fail "Antigravity is running (check system tray). Close it or run: .\install.ps1 -KillRunning | Antigravity dang chay, hay dong han hoac chay: .\install.ps1 -KillRunning"
    }
}

# --- 2. Extract and patch app.asar if needed ---
Write-Step "Extracting app.asar / Dang giai nen app.asar..."
npx --yes @electron/asar extract $Asar $Work
if ($LASTEXITCODE -ne 0) { Fail "asar extract failed (is Node.js installed?) / Loi giai nen asar (kiem tra da cai Node.js chua)." }

$UtilsPath = Join-Path $Work 'dist\utils.js'
if (-not (Test-Path $UtilsPath)) { Fail "dist/utils.js not found inside app.asar / Khong tim thay dist/utils.js." }
$Utils = [System.IO.File]::ReadAllText($UtilsPath)

$PackedInjector = Join-Path $Work 'dist\pixelTheme.js'
$AlreadyPatched = $Utils.Contains('pixelTheme')
$NeedsRepack = $false

if ($AlreadyPatched) {
    $packedHash = if (Test-Path $PackedInjector) { (Get-FileHash $PackedInjector).Hash } else { '' }
    if ($packedHash -ne (Get-FileHash $Injector).Hash) {
        Write-Step "Updating injector inside app.asar / Dang cap nhat injector trong app.asar..."
        Copy-Item $Injector $PackedInjector -Force
        $NeedsRepack = $true
    }
    else {
        Write-Step "app.asar up to date - refreshing theme assets / app.asar da moi nhat, chi dong bo theme..."
    }
}
else {
    $A1 = 'const loadingOverlay_1 = require("./loadingOverlay");'
    $A2 = '(0, loadingOverlay_1.attachLoadingOverlay)('
    $A3 = if ($Utils.Contains('void loadHubWindowUrl(win, url, { skipBootstrapMint });')) {
        'void loadHubWindowUrl(win, url, { skipBootstrapMint });'
    } else {
        'void win.loadURL(url);'
    }
    $A4 = "const backgroundColor = isLight ? '#FAFAFA' : '#131313';"
    $A5 = "const foregroundColor = isLight ? '#383A42' : '#FAFAFA';"
    $A6 = 'titleBarOverlay: isMacOS()'

    foreach ($a in @($A1, $A2, $A3, $A4, $A5, $A6)) {
        if (-not $Utils.Contains($a)) {
            Fail "Patch anchor not found in utils.js ($a)."
        }
    }

    Write-Step "Patching dist/utils.js..."
    $Utils = $Utils.Replace($A1, $A1 + "`nconst pixelTheme_1 = require(`"./pixelTheme`");")
    $Utils = $Utils.Replace($A2, '(0, pixelTheme_1.attachPixelLoadingOverlay)(')
    $Utils = $Utils.Replace($A3, "(0, pixelTheme_1.attachPixelTheme)(win);`n    " + $A3)
    $Utils = $Utils.Replace($A4, "const pixelChrome_1 = (0, pixelTheme_1.chromeColors)(isLight);`n    const backgroundColor = pixelChrome_1.background;")
    $Utils = $Utils.Replace($A5, 'const foregroundColor = pixelChrome_1.foreground;')
    $Utils = $Utils.Replace($A6, 'titleBarOverlay: !(0, pixelTheme_1.wantsNativeCaption)() || isMacOS()')
    [System.IO.File]::WriteAllText($UtilsPath, $Utils, (New-Object System.Text.UTF8Encoding($false)))

    $HandlersPath = Join-Path $Work 'dist\ipcHandlers.js'
    if (Test-Path $HandlersPath) {
        $Handlers = [System.IO.File]::ReadAllText($HandlersPath)
        $H1Old = "if (win && process.platform === 'win32') {"
        $H1New = "if (win && !(0, utils_1.isMacOS)()) {"
        $H1V3 = "if (win && !(0, utils_1.isMacOS)() && !(0, utils_1.hasCustomWindowControls)(win)) {"
        if ($Handlers.Contains($H1V3)) {
            $Handlers = $Handlers.Replace($H1V3, "if (win && !(0, utils_1.isMacOS)() && !(0, utils_1.hasCustomWindowControls)(win) && !win.__pixelNoNativeCaption) {")
            [System.IO.File]::WriteAllText($HandlersPath, $Handlers, (New-Object System.Text.UTF8Encoding($false)))
        }
        elseif ($Handlers.Contains($H1Old)) {
            $Handlers = $Handlers.Replace($H1Old, "if (win && process.platform === 'win32' && !win.__pixelNoNativeCaption) {")
            [System.IO.File]::WriteAllText($HandlersPath, $Handlers, (New-Object System.Text.UTF8Encoding($false)))
        }
        elseif ($Handlers.Contains($H1New)) {
            $Handlers = $Handlers.Replace($H1New, "if (win && !(0, utils_1.isMacOS)() && !win.__pixelNoNativeCaption) {")
            [System.IO.File]::WriteAllText($HandlersPath, $Handlers, (New-Object System.Text.UTF8Encoding($false)))
        }
    }

    Copy-Item $Injector $PackedInjector -Force
    Write-Step "Backing up app.asar -> app.asar.pixel-backup"
    Copy-Item $Asar $Backup -Force
    $NeedsRepack = $true
}

if ($NeedsRepack) {
    Write-Step "Repacking app.asar / Dang dong goi lai app.asar..."
    $NewAsar = "$Asar.pixel-new"
    npx --yes @electron/asar pack $Work $NewAsar
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $NewAsar)) { Fail "asar pack failed - app.asar was NOT modified." }
    Move-Item $NewAsar $Asar -Force
}

# --- 3. Deploy lumina-theme assets ---
$ThemeDst = Join-Path $Resources $ThemeName
Write-Step "Deploying $ThemeName to $ThemeDst..."
$DstCfg = Join-Path $ThemeDst 'lumina.config.json'
$LegacyDst = Join-Path $Resources 'kanagawa-theme'
$LegacyCfg = Join-Path $LegacyDst 'kanagawa.config.json'
$SrcCfg = Join-Path $ThemeSrc 'lumina.config.json'
if ((Test-Path $DstCfg) -and (Test-Path $SrcCfg)) {
    if ((Get-Item $DstCfg).LastWriteTimeUtc -gt (Get-Item $SrcCfg).LastWriteTimeUtc) {
        Write-Step "Preserving newer user config from installed resources..."
        foreach ($keep in @('lumina.config.json', 'lumina.css', 'lumina-media.css', 'loading.html')) {
            $kf = Join-Path $ThemeDst $keep
            if (Test-Path $kf) { Copy-Item $kf (Join-Path $ThemeSrc $keep) -Force }
        }
    }
}
elseif ((Test-Path $LegacyCfg) -and (Test-Path $SrcCfg)) {
    if ((Get-Item $LegacyCfg).LastWriteTimeUtc -gt (Get-Item $SrcCfg).LastWriteTimeUtc) {
        Write-Step "Migrating newer user config from legacy kanagawa-theme..."
        Copy-Item $LegacyCfg $SrcCfg -Force
        node (Join-Path $PSScriptRoot 'scripts\apply_lumina_config.js') | Out-Null
    }
}
if (Test-Path $LegacyDst) {
    Write-Step "Removing legacy kanagawa-theme folder..."
    Remove-Item $LegacyDst -Recurse -Force -Confirm:$false
}
if (Test-Path $ThemeDst) { Remove-Item $ThemeDst -Recurse -Force -Confirm:$false }
Copy-Item $ThemeSrc $ThemeDst -Recurse -Force

$ActiveConfig = @{ theme = $ThemeName; repoDir = $PSScriptRoot } | ConvertTo-Json
$ActiveConfigPath = Join-Path $Resources 'active-theme.json'
[System.IO.File]::WriteAllText($ActiveConfigPath, $ActiveConfig, (New-Object System.Text.UTF8Encoding($false)))

Remove-Item $Work -Recurse -Force -Confirm:$false -ErrorAction SilentlyContinue

Write-Host ""
Write-Host "  agy cua Dung installed! / Da cai dat agy cua Dung xong!" -ForegroundColor Green
Write-Host "  - Open Antigravity to enjoy the theme & loading screen. / Mo lai Antigravity de su dung." -ForegroundColor White
Write-Host "  - Customize wallpaper, colors & avatars / Tuy bien anh nen, mau, avatar: .\customize-lumina.ps1 -Menu" -ForegroundColor Cyan
Write-Host ""
