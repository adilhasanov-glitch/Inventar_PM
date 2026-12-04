@echo off
setlocal
title Inventar - Inventory Management
cd /d "%~dp0"

echo =====================================
echo          INVENTAR STARTUP
echo =====================================

where python >nul 2>&1
if errorlevel 1 (
  echo Python was not found. Install Python 3.12 or newer and try again.
  pause
  exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
  echo Creating virtual environment...
  python -m venv .venv
  if errorlevel 1 (
    echo Failed to create the virtual environment.
    pause
    exit /b 1
  )
)

echo Installing/checking dependencies...
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 (
  echo Dependency installation failed. Check your internet connection.
  pause
  exit /b 1
)

echo Starting Inventar...
start "Inventar Server" powershell -NoExit -ExecutionPolicy Bypass -Command "& '.venv\\Scripts\\python.exe' -m uvicorn app.main:app --host 127.0.0.1 --port 8000"

echo Waiting for the server...
powershell -NoProfile -Command "$ready=$false; for($i=0;$i -lt 30;$i++){try{$r=Invoke-WebRequest 'http://127.0.0.1:8000/' -UseBasicParsing -TimeoutSec 2; if($r.StatusCode -eq 200){$ready=$true;break}}catch{}; Start-Sleep -Seconds 1}; if($ready){Start-Process 'http://127.0.0.1:8000'}else{Write-Host 'Server did not respond. Check whether port 8000 is already in use.'; exit 1}"
if errorlevel 1 pause
endlocal
