@echo off
chcp 65001 >nul
title NEYSEK - Paylasim (QR)
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden Node.js 22 kurup yeniden deneyin.
  pause
  exit /b 1
)
if not exist "node_modules\vite\bin\vite.js" (
  echo Proje paketleri kuruluyor ^(yalniz ilk seferde^)...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo Paketler kurulamadi.
    pause
    exit /b 1
  )
)
node paylasim\paylas.mjs %*
echo.
pause
