@echo off
chcp 65001 >nul
title NEYSEK - Aday gorselleri indir (M23)
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi.
  pause
  exit /b 1
)
echo Pexels (images.pexels.com) adresinden 9 aday cig kofte fotografi indirilecek: yaklasik 2-3 MB, gorsel-ham\aday klasorune.
node scripts\gorsel-aday-indir.mjs m23
echo.
pause
