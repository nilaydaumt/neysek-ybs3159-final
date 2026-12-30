@echo off
chcp 65001 >nul
title NEYSEK - Paylasimi kapat
cd /d "%~dp0"
node paylasim\kapat.mjs
echo.
pause
