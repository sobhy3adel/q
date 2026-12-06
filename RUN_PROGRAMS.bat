@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
title PPT Class Arena Launcher

echo ============================================================
echo   PPT Class Arena + Admin Portal - Automatic Launcher
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not installed on this PC.
  echo Please install Node.js LTS from: https://nodejs.org/
  echo Then double-click RUN_PROGRAMS.bat again.
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" (
    copy /y ".env.example" ".env" >nul
    echo [INFO] Created .env file from .env.example.
    echo        You can add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY inside .env
    echo        to store teacher accounts on Supabase.
    echo.
  )
)

if not exist "node_modules" (
  echo [1/3] Installing dependencies for the first time... Please wait...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo [WARN] Retrying dependency install with --legacy-peer-deps...
    call npm install --legacy-peer-deps --no-audit --no-fund
    if errorlevel 1 (
      echo [ERROR] npm install failed. Check your internet connection and try again.
      pause
      exit /b 1
    )
  )
) else (
  echo [1/3] Dependencies already installed.
)

echo [2/3] Starting backend server (Teacher App + Admin Portal)...
start "PPT Class Arena Server" cmd /k "cd /d ""%~dp0"" && npm run dev"

echo [3/3] Waiting for server on http://localhost:3000 ...
powershell -NoProfile -Command "for ($i=0; $i -lt 40; $i++) { try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000/api/admin/status' -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; Start-Sleep -Milliseconds 700 }; exit 0"

echo Opening both programs in your default browser...
start "" "http://localhost:3000/"
start "" "http://localhost:3000/admin"

echo.
echo ============================================================
echo   Running!
echo   - Teacher Program : http://localhost:3000/
echo   - Admin Portal    : http://localhost:3000/admin
echo.
echo   Keep the "PPT Class Arena Server" window open while working.
echo ============================================================
pause
