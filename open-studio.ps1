<#
.SYNOPSIS
  Launch the agy cua Dung Web Studio GUI (with Live Preview & CDP Hot-Reload).
  Mo bang dieu khien giao dien truc quan cho agy cua Dung.
#>
param(
    [int]$Port = 4789,
    [switch]$NoBrowser
)
$ErrorActionPreference = "Stop"
$ServerScript = Join-Path $PSScriptRoot "scripts\studio_server.js"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[studio] ERROR: Node.js is required. Please install Node.js first." -ForegroundColor Red
    exit 1
}

# Check if already listening on target port
$alreadyRunning = $false
try {
    $client = New-Object System.Net.Sockets.TcpClient
    $iar = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
    if ($iar.AsyncWaitHandle.WaitOne(250, $false)) {
        $client.EndConnect($iar)
        $alreadyRunning = $true
    }
    $client.Close()
} catch {}

if ($alreadyRunning) {
    $url = "http://127.0.0.1:$Port"
    Write-Host "[studio] Studio server is already running at $url" -ForegroundColor Green
    if (-not $NoBrowser) {
        Start-Process $url
    }
    exit 0
}

Write-Host "[studio] Starting agy cua Dung Studio..." -ForegroundColor Cyan
Write-Host "[studio] Keep this window open while editing, or close it when done." -ForegroundColor DarkGray
$argsList = @($ServerScript, "$Port")
if (-not $NoBrowser) {
    $argsList += "--open"
}
& node @argsList
