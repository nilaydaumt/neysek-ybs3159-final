# M54 — Expo gerektirmeyen QR ile normal mod paylaşımı

Durum: **betikler hazır ve bilgisayara aktarıldı; gerçek tünelle ve gerçek telefonda henüz denenmedi.**
Paylaşımı yalnız sen başlatırsın (`NEYSEK_PAYLAS.bat`); bu çalışma sırasında internete hiçbir şey açılmadı.
Canlı veritabanı yapısı, `server/.env`, Expo önizlemesi ve Windows EXE altyapısı değişmedi. M55'e geçilmedi.

## Kullanım

1. `NEYSEK_PAYLAS.bat` dosyasına çift tıkla.
   - İlk seferde Cloudflare'in tünel istemcisi (`cloudflared`) yoksa indirmek için **onay sorar** (E/H). Resmî GitHub
     sürümünden yalnız `paylasim\arac\` klasörüne iner; sisteme kurulum yapılmaz, hesap ve ücret yoktur.
   - Derleme, sunucu, güvenlik denetimleri ve erişim denetimi bitince QR ekranı tarayıcıda açılır.
2. QR'ı projeksiyonda göster ya da `NEYSEK_LINK.txt` içindeki bağlantıyı / `NEYSEK_QR.png` görselini WhatsApp'tan gönder.
3. İş bitince `NEYSEK_PAYLASIMI_KAPAT.bat` dosyasına çift tıkla (ya da paylaşım penceresinde Ctrl+C).
   Bağlantı hemen çalışmaz olur.

Bilinmesi gerekenler:

- Her başlatmada **yeni** bir bağlantı ve QR oluşur; eski QR çalışmaz.
- Pencere açık kaldıkça çalışır. Bilgisayar uyursa, internet kesilirse ya da pencere kapanırsa bağlantı da kesilir.
- Cloudflare'in geçici tünelleri deneme amaçlıdır: çalışma süresi garantisi yoktur ve aynı anda en çok 200 istek taşır.
  Sınıf içi deneme için yeterlidir; kalıcı yayın için uygun değildir.
- Kullanıcı klasöründe `.cloudflared\config.yaml` varsa Cloudflare geçici tünel açmaz; betik bunu söyler ve durur.
- Expo önizlemesi (`NEYSEK_BASLAT.bat`) ile aynı anda çalışabilir; ayrı kapılar kullanır (sunucu 8797+, kapı 8870+, QR ekranı 8890+).

## Mimari

```
telefon ──HTTPS──► Cloudflare ──tünel──► cloudflared (bu bilgisayar)
                                             │
                                             ▼
                              paylaşım kapısı  127.0.0.1:8870   (paylasim/kapi.mjs)
                                 ├─ derlenmiş uygulama  (paylasim/.derleme — yalnız index.html + assets)
                                 └─ /api/*  ──►  NEYSEK sunucusu 127.0.0.1:8797   (/api/admin kapalı)

QR ekranı  127.0.0.1:8890  (yalnız bu bilgisayarda; tünelden GEÇMEZ)
```

| Dosya | Görev |
|---|---|
| `NEYSEK_PAYLAS.bat` / `NEYSEK_PAYLASIMI_KAPAT.bat` | Çift tıklanan dosyalar |
| `paylasim/paylas.mjs` | Sıra: ön koşul → derleme → tünel → sunucu + kapı → denetimler → QR |
| `paylasim/kapi.mjs`, `kurallar.mjs` | İnternete açılan tek kapı ve kuralları |
| `paylasim/qr.mjs` | Bağımsız QR üreticisi (PNG + SVG; dış paket yok) |
| `paylasim/qr-ekrani.html` | Projeksiyon için QR ekranı |
| `paylasim/kapat.mjs`, `surec.mjs` | Yalnız bu paylaşımın süreçlerini kapatır |
| `paylasim/vite.paylasim.config.mjs` | Normal sürümün üretim derlemesi (ayrı çıktı klasörü) |

- Telefonda `localhost` bağımlılığı yok: kapı, uygulamanın sunucu adresini çalışma anında sayfanın açıldığı adrese
  sabitler (`__NEYSEK_RUNTIME__.apiUrl = location.origin`). Uygulama ve API aynı güvenli adresten gelir.
- Normal sürüm derlenir; sunum modu ve örnek kullanıcılar bu çıktıda yoktur. `server\.env` yoksa ya da bir denetim
  geçmezse paylaşım **başlamaz**; kendiliğinden sunum moduna geçilmez.

## Güvenlik incelemesi

Yapılan denetimler:

| Konu | Sonuç |
|---|---|
| Supabase RLS (canlı, salt okunur sorgu, 26.12.2026) | 25 tablonun tamamında RLS açık. Kişisel tablolar (`profiles`, `day_plans`, `expenses`, `meal_plan_items`, `favorites`, `consent_records`) yalnız `user_id = auth.uid()` ile erişilir. Hiçbir tabloda anonim yazma izni yok. |
| Gizli anahtarlar | Sunucuda kalır. Betikler `server\.env` içinden yalnız `PORT` ve `ALLOWED_ORIGINS` satırlarını okur, dosyayı değiştirmez. Derleme çıktısı her başlatmada gizli bilgi taramasından geçer. |
| `.env`, kaynak kod, proje dosyaları | Kapı yalnız `index.html` ve `/assets/` altındaki derlenmiş dosyaları sunar; geri kalan her yol 404. Üst klasöre çıkış denemeleri reddedilir. |
| Yönetim araçları | `/api/admin*` kapıda 403. Yönetim paneli ve sunum sayfası derlemede yok. Geliştirme sunucusu hiç çalışmaz. |
| Ağa açıklık | Sunucu, kapı ve QR ekranı yalnız `127.0.0.1` dinler; yerel ağdan ya da internetten doğrudan erişilemez. Dışarıya tek yol tüneldir. |
| İstek sınırları | Sunucunun mevcut kişi başı sınırları korunur: kapı, ziyaretçinin gerçek adresini (Cloudflare başlığı) sunucuya iletir, ziyaretçinin yazdığı vekil başlıklarını atar. Kapıda ayrıca kişi başı dakikada 600 istek sınırı vardır. |
| Köken denetimi | Sunucunun izinli köken listesine yalnız o günün geçici adresi eklenir (çalışma anında; dosyaya yazılmaz). Tanınmayan köken 403. |
| Yemek Asistanı maliyeti | Ayar değiştirilmez. Yapay zekâ açıksa mevcut kişi başı ve toplam kota sınırları aynen geçerlidir; başlangıç ekranı durumu yazar. |

**Paylaşmadan önce bilmen gerekenler (karar senin):**

1. **Bağlantıyı bilen herkes açabilir.** Ayrı bir giriş kapısı yoktur; bağlantı ve QR yalnız güvendiğin kişilere verilmeli,
   iş bitince kapatılmalı.
2. **Gerçek kişisel veri toplanır.** Arkadaşların kayıt olursa e-posta adresleri ve tercihleri canlı Supabase'e yazılır.
   KVKK metinleri hâlâ taslak durumundadır (uygulamada da "taslak" olarak görünür).
3. **Yapay zekâ açıksa** oturum açmamış ziyaretçiler de kota içinde kullanabilir. Toplam harcama sınırı bunu durdurur,
   ama bütçeyi başkaları tüketebilir. İstemiyorsan paylaşımdan önce `server\.env` içinde kapat.
4. **E-posta doğrulaması** uygulamaya yazılan kodla çalışır; geçici adresle uyumludur. E-postadaki *bağlantıya*
   tıklanırsa Supabase'te tanımlı adrese gider, geçici adrese değil. Kullanıcılara "kodu yaz" denmeli.
5. **Trafik Cloudflare'den geçer.** HTTPS Cloudflare'de sonlanır; parolalar dahil istekler Cloudflare ağından geçerek
   bilgisayarına ulaşır.
6. Daha önce kayıtlı **yayın engelleri** (platform fiyatlarının yeniden kullanım izni, Google deneme anahtarı) bu geçici
   paylaşım için de geçerlidir; kalıcı yayın yerine sınırlı deneme olarak düşünülmeli.

## Testler

Burada (Linux, sahte tünel istemcisiyle) çalıştırılanlar:

- `tests/m54.test.ts`: kapı kuralları, başlık temizleme, tünel adresi biçimi, QR üreticisi, betik ilkeleri.
- Uçtan uca: derleme → sunucu → kapı → 11 güvenlik denetimi → QR dosyaları → QR ekranı → kapatma.
- Tünel taklidiyle iki ayrı "telefon" (iPhone Safari kimliği ve Android Chrome): karşılama ekranı normal sürüm,
  sunucu adresi geçici adres, `localhost` isteği yok, katalog ve yemek görselleri yükleniyor, plana ekleme ve mini sepet
  çalışıyor, dört sipariş platformu listeleniyor, sayfa yenilenince veri korunuyor.
- Kişi başı istek sınırı: aynı ziyaretçi 7. asistan isteğinde 429 alıyor; başka ziyaretçi etkilenmiyor; sahte vekil
  başlığı sınırı aşamıyor.
- QR: sürüm 1–9 arası yedi farklı metin ve QR ekranının ekran görüntüsü bağımsız kod çözücüyle (OpenCV) okundu.
- Kapatma: bütün süreçler durdu, başka süreçlere dokunulmadı.

**Doğrulanamayanlar (bilgisayarında ve telefonda denenmeli):**

- Gerçek Cloudflare tüneli ve farklı internet bağlantısından erişim (buradan dış ağa çıkılamıyor).
- `cloudflared` indirme adımı ve BAT dosyalarının Windows'ta çalışması.
- Gerçek telefonda Safari/Chrome, QR'ın kamerayla okunması.
- Kayıt, giriş, oturumun korunması ve iki kullanıcının veri yalıtımı: buradaki deneme sunucusunda Supabase yok.
  Yalıtım yalnız canlı RLS kurallarının incelenmesiyle doğrulandı, iki gerçek hesapla denenmedi.
- Paylaşım kapatıldığında gerçek adresin erişilemez olması (betik bunu kapatırken kendisi denetler ve sonucu yazar).

İlk gerçek denemede önerilen sıra: paylaşımı başlat → kendi telefonundan **mobil veriyle** (Wi-Fi kapalı) aç → iki ayrı
hesapla kayıt olup birinin planını diğerinde göremediğini doğrula → kapat ve bağlantının açılmadığını gör.
