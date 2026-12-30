@echo off
chcp 65001 >nul
title NEYSEK - Telefon onizlemesi
cd /d "%~dp0.."
node mobil-onizleme\baslat.mjs %*
echo.
pause
