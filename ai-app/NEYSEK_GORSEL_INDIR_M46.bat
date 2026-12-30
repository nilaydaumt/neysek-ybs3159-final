@echo off
chcp 65001 >nul
title NEYSEK - Aday gorselleri indir (M46 - Tavada Tavuk)
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi.
  pause
  exit /b 1
)
echo Pexels (images.pexels.com) adresinden 16 aday fotograf indirilecek: yaklasik 4-5 MB, gorsel-ham\aday klasorune.
echo Baska hicbir adrese baglanilmaz, hicbir sey calistirilmaz.
node scripts\gorsel-aday-indir.mjs m46
echo.
pause
