# NEYSEK — telefonda önizleme (Expo Go)

Bilgisayarda çalışan **normal** NEYSEK sürümünü, aynı Wi-Fi'daki telefonda Expo Go içinde açar.
Bu klasör ana uygulamadan bağımsızdır; uygulamanın yerel (React Native) sürümü **değildir** (o iş Aşama 9.1).

## Açmak için

1. Telefona **Expo Go** uygulamasını kur (App Store / Google Play). Telefon ve bilgisayar aynı Wi-Fi'da olsun.
2. Proje klasöründeki **`NEYSEK_BASLAT.bat`** dosyasına çift tıkla (komut satırından: `npm run mobil`). Durdurmak için **`NEYSEK_DURDUR.bat`**.
   İlk seferde Expo paketleri kurulur (birkaç dakika, internet gerekir).
3. Pencerede denetim listesi ve ardından **QR kod** çıkar.
   - Android: Expo Go → "Scan QR code".
   - iPhone: Kamera ile okut → "Expo Go'da aç".
4. Windows güvenlik duvarı Node.js için sorarsa yalnız **Özel ağlar**'a izin ver.
5. Kapatmak için pencerede `Ctrl+C`.

Varsayılan **hızlı kip**tir: uygulama bir kez derlenir, telefonda çok daha hızlı açılır; kaynak kod değişince yeniden başlatmak gerekir.
Değişikliklerin anında yansıdığı (ama yavaş açılan) geliştirme kipi için: `npm run mobil -- --canli`.
Önizleme zaten çalışıyorsa ikinci kez başlatılmaz; `NEYSEK_DURDUR.bat` yalnız NEYSEK'in başlattığı süreçleri kapatır.

## Sorun olursa

| Belirti | Çözüm |
|---|---|
| Expo Go "project is incompatible / uyumsuz SDK" diyor | `npm run mobil -- --sdk=57` (geri dönmek için `--sdk=58`) |
| "8787 kapısı dolu" | Açık olan `npm run server` penceresini kapat; betik sunucuyu kendisi başlatır |
| Telefon "NEYSEK'e ulaşılamadı" diyor | Aynı Wi-Fi mi? Güvenlik duvarı izni verildi mi? Misafir Wi-Fi ağları cihazları birbirinden ayırabilir |
| Yanlış ağ adresi seçildi | `npm run mobil -- --ip=192.168.x.x` |
| QR görünmüyor | Pencereyi büyüt; Expo çıktısında `exp://…` adresi de yazar, Expo Go'ya elle girilebilir |
| Ayrıntılı hata | `mobil-onizleme/.gunluk/sunucu.log` ve `vite.log` |

## Güvenlik

- NEYSEK sunucusu yalnız `127.0.0.1`'de çalışır; telefon ona yalnız Vite üzerinden, `/api` yoluyla ulaşır.
- Yönetim paneli ve `/api/admin` uçları telefona/ağa kapalıdır. `.env` ve kaynak dışı klasörler sunulmaz.
- Expo paketinde anahtar yoktur; yalnız bilgisayarın yerel ağ adresi bulunur.
- `server/.env` değiştirilmez. İzinli köken listesine yalnız bu oturumun telefon adresi, yalnız süreç ortamında eklenir.
- Yalnız güvendiğin (ev) Wi-Fi ağında kullan; ortak/halka açık ağlarda çalıştırma.

## Bilinen sınırlar

Bkz. `docs/PROJE_DURUMU.md` §3 ("7.2.6.1 · telefon önizlemesi sınırları").
