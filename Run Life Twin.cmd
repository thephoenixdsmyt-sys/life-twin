@echo off
setlocal
cd /d "%~dp0"
title Life Twin AI
echo Starting Life Twin AI...
powershell.exe -NoProfile -Command "$source = Get-Content -Raw -LiteralPath 'Run Life Twin.cmd'; Invoke-Expression ($source.Split([string[]]@('# launcher'+' code'),[StringSplitOptions]::None)[1])"
if errorlevel 1 pause
exit /b
# launcher code
$ErrorActionPreference = 'Stop'
$started = @()
function Ready($url) {
    try { return (Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 2).StatusCode -eq 200 }
    catch { return $false }
}
function WaitForApp($url,$process) {
    for ($i=0; $i -lt 90; $i++) {
        if ($process.HasExited) { throw "Server stopped. Check the server window for details." }
        if (Ready $url) { return }
        Start-Sleep -Seconds 1
    }
    throw "Timed out waiting for $url"
}
try {
    $api = 'http://127.0.0.1:8000/api/journal/coach/status'
    $web = 'http://127.0.0.1:5173/'
    if (!(Ready $api)) {
        $python = if (Test-Path '.venv/Scripts/python.exe') { (Resolve-Path '.venv/Scripts/python.exe').Path } else { (Get-Command python.exe).Source }
        if (!(Test-Path '.venv/Scripts/python.exe')) {
            & $python -c 'import fastapi,uvicorn,joblib,ortools,xgboost,sklearn,dotenv,httpx,pandas' 2>$null
            if ($LASTEXITCODE) {
                & $python -m venv .venv
                if ($LASTEXITCODE) { throw 'Python setup failed.' }
                $python = (Resolve-Path '.venv/Scripts/python.exe').Path
            }
        }
        if ($python -like '*\.venv\*' -and !(Test-Path '.venv/Lib/site-packages/ortools')) {
            & $python -m pip install -r requirements.txt
            if ($LASTEXITCODE) { throw 'Python dependency installation failed.' }
        }
        $started += Start-Process $python -ArgumentList '-m uvicorn backend.main:app --host 127.0.0.1 --port 8000' -PassThru -WindowStyle Minimized
        WaitForApp $api $started[-1]
    }
    if (!(Ready ($web+'api/journal/coach/status'))) {
        Push-Location frontend
        if (!(Test-Path 'node_modules/vite/bin/vite.js')) {
            & npm.cmd ci
            if ($LASTEXITCODE) { throw 'Frontend installation failed.' }
        }
        $started += Start-Process node.exe -ArgumentList 'node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort' -PassThru -WindowStyle Minimized
        WaitForApp ($web+'api/journal/coach/status') $started[-1]
        Pop-Location
    }
    if (!(Ready $web)) { throw 'Dashboard unavailable.' }
    Start-Process $web
    if ($started.Count) {
        Write-Host 'Life Twin is running. Press Enter here to stop the servers.'
        [void][Console]::ReadLine()
    }
} catch { Write-Host $_ -ForegroundColor Red; exit 1 }
finally {
    foreach ($server in $started) {
        if (!$server.HasExited) { taskkill.exe /PID $server.Id /T /F | Out-Null }
    }
}
