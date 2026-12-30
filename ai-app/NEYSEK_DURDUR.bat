@echo off
chcp 65001 >nul
title NEYSEK - Durdur
cd /d "%~dp0"
node mobil-onizleme\durdur.mjs
echo.
pause
