@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo NEYSEK - Yapay zeka (Claude API) baglanti kontrolu
echo Bu kontrol asistani gercek Claude API ile BIR kez dener (0,001 dolarin altinda).
echo API anahtari ekrana YAZILMAZ. Odeme ya da kredi satin alma yapilmaz.
echo.
call npm run ai:check
echo.
pause
