# NEYSEK · Final teslim (kaynak kod paketi)

> **Durum:** Bu doküman final teslim aşamasında uygulanacak kuralları kaydeder. Aşama 6.2'de **hiçbir paket hazırlanmadı**, GitHub'a hiçbir dosya gönderilmedi.

Kesin teslim hedefleri yalnız şunlardır (kullanıcı kararı, Aralık 2026 — güncel durum: `docs/PROJE_DURUMU.md`):

- Windows EXE.
- Expo Go üzerinden QR kodla açılan mobil uygulama.

PWA ve web paylaşım bağlantısı artık teslim hedefi değildir (önceki "WhatsApp üzerinden paylaşılabilen PWA" hedefi
kaldırıldı). App Store / Google Play yayını, Capacitor ve gerçek yapay zekâ API entegrasyonu kapsam dışıdır.

## 1. Kim, ne zaman yükler

- Proje tamamlandıktan sonra kaynak kodu GitHub'a **yalnız proje ekibindeki arkadaşınız** yükler.
- Yüklenen kod yalnız **bitmiş sürümün** kaynak kodudur, yani son EXE'nin üretildiği kod.
- Bu aşamaya kadar hiçbir dosya otomatik olarak GitHub'a gönderilmez.

## 2. Kaynak kod ZIP paketi

Son EXE'nin üretildiği kaynak kod **ayrı ve temiz** bir ZIP paketinde teslim edilir.

### Pakete ALINMAYACAKLAR

| Grup | Örnekler |
|---|---|
| Eski sürümler | Eski prototipler, tasarım denemeleri, geçmiş sürüm klasörleri, yedekler (`yedek-*`, `*.zip`, `backups/`) |
| Yeniden kurulabilenler | `node_modules/`, `gorsel-ham/` (indirilen ham fotoğraflar), `dist/`, `dist-share/`, `dist-sunum/`, `dist-admin/`, `release/`, `out/`, derlenmiş EXE/MSI |
| Gizli bilgiler | Gerçek `.env` dosyaları (`.env`, `server/.env`), API anahtarları, Supabase proje adresi, proje kimliği ve anahtarları, Gemini anahtarı, sertifika ve anahtar dosyaları (`*.pem`, `*.key`, `*.p12`, `*.pfx`) |
| Kişisel ve özel veri | Kullanıcı dışa aktarımları (`neysek-verilerim*.json`), veritabanı dökümleri (`*.dump`, `*.sql.gz`), günlükler (`*.log`), özel önbellekler (`server/.cache/`, `supabase/.temp/`, `supabase/.branches/`) |
| Kullanılmayanlar | Kullanılmayan dosyalar, geçici test çıktıları, ekran görüntüleri |

### Pakette KORUNACAKLAR

| Grup | İçerik |
|---|---|
| Kaynak kod | `src/`, `server/src/`, `scripts/`, `tests/`, `server/tests/` |
| Veritabanı | Migration'lar ve testleri: `supabase/migrations/`, `supabase/tests/`, `supabase/seed/` |
| Veri | Doğrulanmış katalog: `server/data/verified-bandirma.json` |
| Sunum verisi | `fixtures/sunum/` (gerçek katalog kopyası + simülasyon değerlendirmeleri; ayrıntı §4) |
| Görseller ve lisanslar | `src/assets/` ile görsel ve font lisans dosyaları; proje lisansı |
| Kurulum | `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `index.html` |
| Dokümanlar | `README.md` ve `docs/` |
| Örnek ortam dosyaları | `.env.example` ve `server/.env.example`, **yalnız güvenli yer tutucularla** (ör. `SUPABASE_URL=https://<proje>.supabase.co`, `GEMINI_API_KEY=` boş) |

## 3. Teslim öncesi kontroller

1. **Temiz klasörden yeniden derleme.** ZIP boş bir klasöre açılır, ardından sırayla çalıştırılır: `npm ci`, `npm run release:check`, EXE derlemesi ve Expo Go paketi. Final sürüm yalnız bu ZIP'ten üretilebilmelidir.
2. **Kapsamlı gizli bilgi taraması.**
   - `npm run check:secrets` ve `npm run check:secrets:dist` çalıştırılır.
   - Git deposu varsa geçmişin tamamı da taranır: `npm run check:secrets:history`.
   - ZIP'in içeriği ayrıca elle gözden geçirilir: `.env` yok, anahtar yok, proje adresi yok.
3. **Demo, sunum ve panel ayrımı denetimi.** `npm run check:demo-free` çalıştırılır. Normal paketlerde simülasyon değerlendirmesi ve yönetim paneli kodu bulunmamalıdır.
5. **Yönetim paneli.** Panel EXE'ye ve Expo uygulamasına girmez. Ayrı derlenir (`npm run build:admin`) ve yalnız yetkililere verilir. Rol atamaları Supabase'de kalır (bkz. `docs/YONETIM_PANELI.md`).
4. **Sürüm eşleşmesi.** ZIP'teki `package.json` sürümü, EXE ve Expo uygulaması sürümüyle aynı olmalıdır.

## 4. Sunum modu verisi hakkında

`fixtures/sunum/` klasöründe iki dosya var:

- `katalog.json`: gerçek doğrulanmış katalogun kopyası.
- `degerlendirmeler.json`: 500 **simülasyon** değerlendirmesi. Gerçek müşteri deneyimi değildir; gerçek kişi ya da e-posta içermez.

Bu veri yalnız `npm run build:sunum` ile üretilen sunum derlemesine girer. Gerçek EXE ve Expo paketlerine girmediğini `check:demo-free` denetler. Supabase'e hiç yazılmaz.

Kaynak kod paketinde kalabilir. İstenirse ZIP'ten çıkarılabilir; bu durumda `npm run build:sunum`, `scripts/sunum-fixture.ts` ve `tests/sunum.test.ts` de çıkarılmalıdır.
