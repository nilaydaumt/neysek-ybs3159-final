@echo off
chcp 65001 >nul
title NEYSEK - Telefon onizlemesi
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden Node.js 22 kurup yeniden deneyin.
  pause
  exit /b 1
)
if not exist "node_modules\vite\bin\vite.js" (
  echo Ana proje paketleri kuruluyor ^(yalniz ilk seferde^)...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo Paketler kurulamadi.
    pause
    exit /b 1
  )
)
node mobil-onizleme\baslat.mjs %*
echo.
pause
