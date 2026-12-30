@echo off
chcp 65001 >nul
title NEYSEK - Yonetim paneli
cd /d "%~dp0"
rem Yonetim panelini YALNIZ bu bilgisayarda (localhost) acar. Aga/internete acilmaz.
rem Panel, server\.env icindeki mevcut baglantiyla calisir; yetki Supabase'deki "admin"/"editor" rolune baglidir.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden Node.js 22 kurup yeniden deneyin.
  pause
  exit /b 1
)
if not exist "server\.env" (
  echo server\.env bulunamadi. Panel sunucusuz calismaz.
  pause
  exit /b 1
)

rem 1) NEYSEK sunucusu (8787). NEYSEK_BASLAT.bat aciksa sunucu zaten calisiyordur; ikinci kez baslatilmaz.
netstat -ano | findstr /R /C:"127\.0\.0\.1:8787 .*LISTENING" >nul
if errorlevel 1 (
  echo NEYSEK sunucusu baslatiliyor...
  start "NEYSEK sunucu (kapatmak icin bu pencereyi kapat)" cmd /k "npm run server"
) else (
  echo NEYSEK sunucusu zaten calisiyor; o kullanilacak.
)

rem 2) Panel arayuzu (5173). Kapi doluysa baska kapiya gecmez; aksi halde guvenlik ayari (CORS) paneli engeller.
netstat -ano | findstr /R /C:":5173 .*LISTENING" >nul
if errorlevel 1 (
  echo Panel arayuzu baslatiliyor...
  start "NEYSEK panel arayuzu (kapatmak icin bu pencereyi kapat)" cmd /k "npm run dev -- --port 5173 --strictPort"
) else (
  echo 5173 kapisi zaten kullanimda; acik olan gelistirme sunucusu kullanilacak.
)

rem 3) Hazir olunca tarayicida ac (en fazla ~30 sn beklenir)
set /a n=0
:bekle
timeout /t 2 /nobreak >nul
set /a n+=1
netstat -ano | findstr /R /C:":5173 .*LISTENING" >nul
if errorlevel 1 if %n% LSS 15 goto bekle
start "" "http://localhost:5173/admin.html"

echo.
echo Panel tarayicida acildi: http://localhost:5173/admin.html
echo Yonetici ya da editor rolu olan hesabinla giris yap.
echo Kapatmak icin acilan "NEYSEK sunucu" ve "NEYSEK panel arayuzu" pencerelerini kapat.
echo.
pause
