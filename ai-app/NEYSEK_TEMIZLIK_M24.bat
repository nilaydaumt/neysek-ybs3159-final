@echo off
chcp 65001 >nul
title NEYSEK - Temizlik (M24 + gorsel ustverisi)
cd /d "%~dp0"
echo 1) Gorsel ustverisi: kutuphane gorsellerine aktarim sirasinda eklenen kaynak bilgisi parcasi kayipsiz silinir.
echo    (Goruntu yeniden sikistirilmaz; yalniz src\assets\food\library altindaki .webp dosyalari.)
where node >nul 2>nul
if errorlevel 1 (
  echo    Node.js bulunamadi; bu adim atlandi.
) else (
  node scripts\gorsel-ustveri-temizle.mjs
)
echo.
echo 2) M24: Ollama entegrasyonundan kalan BOS dosyalar bu proje klasorunden silinecek.
echo    Yalniz asagidaki dosyalara dokunulur; baska hicbir dosya, program ya da ayar degismez:
echo      server\src\assistant\ollama.ts
echo      server\tests\ollama.test.ts
echo      scripts\yz-kur.mjs
echo      scripts\yz-test.ts
echo      docs\YEREL_YAPAY_ZEKA.md
echo      docs\YZ_TEST_SONUCU.md
echo      mobil-onizleme\.gunluk\ollama.log
echo      NEYSEK_YAPAY_ZEKA_KUR.bat
echo.
choice /c EH /n /m "Silinsin mi? (E/H) "
if errorlevel 2 goto son
for %%F in ("server\src\assistant\ollama.ts" "server\tests\ollama.test.ts" "scripts\yz-kur.mjs" "scripts\yz-test.ts" "docs\YEREL_YAPAY_ZEKA.md" "docs\YZ_TEST_SONUCU.md" "mobil-onizleme\.gunluk\ollama.log" "NEYSEK_YAPAY_ZEKA_KUR.bat") do if exist %%F del /q %%F
echo Tamamlandi.
:son
echo.
pause
