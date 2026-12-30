# NEYSEK? · Güvenlik kuralları

Bu kurallar projenin **tüm geliştirme aşamalarında** geçerlidir (web, tek dosyalık HTML, Electron/EXE, ileride mobil).

## 1. Kurallar

1. Aşağıdakiler kaynak koda, derlenmiş HTML'e ve EXE'ye **girmez**:
   - Supabase proje URL'si ve proje kimliği (Project ID)
   - Publishable, anon, secret ve service_role anahtarları
   - Gemini API anahtarı
2. Supabase bağlantısı **sunucu tarafında** (`server/`) yönetilir.
3. İstemci **yalnız kendi backend'imizle** (`/api/...`) konuşur. İstemci Supabase'e, OpenStreetMap'e, Gustu'ya ve Gemini'ye doğrudan bağlanmaz.
4. Veri tabanı bağlantı bilgileri ve şifreler gizli kalır. Yalnız `server/.env` dosyasında (git'e girmez) ya da barındırma panelinin gizli değişkenlerinde tutulur.
5. Gerçek kullanıcı verisi, veri tabanı yedekleri ve kişisel bilgiler GitHub'a **yüklenmez**.
6. GitHub'da yalnız güvenli kaynak kod ve **boş** örnek yapılandırma dosyaları (`.env.example`, `server/.env.example`) paylaşılır.
7. Backend'de kimlik doğrulama, yetkilendirme ve istek sınırlandırması uygulanır.
8. Her yayından önce gizli bilgi sızıntısı kontrolü yapılır. Kontrol temiz değilse yayın yapılmaz.

## 2. Nasıl uygulandı

| Kural | Uygulama |
|---|---|
| İstemcide Supabase/Gemini yok | `src/` içinde Supabase istemcisi yok. Pakete yalnız `VITE_NEYSEK_API_URL` (kendi backend adresimiz, gizli değil) girer (`scripts/build-share.mjs`). |
| Sunucu tarafı Supabase | `server/src/supabase.ts`. Herkese açık okuma publishable anahtar ve RLS ile yapılır. Kullanıcı verisine kullanıcının **kendi jetonuyla** erişilir, böylece RLS devrede kalır. Secret anahtar yalnız `requireRole` kontrolünden sonra kullanılır. |
| OSM / Gustu sunucuda | `server/src/providers/osm.ts` ve `gustu.ts`. OSM'nin istediği User-Agent sunucuda ayarlanır. |
| Kimlik doğrulama | `server/src/auth.ts`. Erişim jetonu Supabase Auth'a sunucudan sorularak doğrulanır. Önbellekte jetonun kendisi değil, SHA-256 özeti tutulur. Giriş, kayıt, yenileme ve çıkış `/api/auth/*` üzerinden yapılır. |
| Yetkilendirme | `requireRole` ve `requireOwner`. Roller **yalnız** `app_metadata.roles` alanından okunur; `user_metadata`'yı kullanıcı kendisi değiştirebildiği için kullanılmaz. |
| İstek sınırlandırma | `server/src/rateLimit.ts`. Varsayılanlar: IP başına dakikada 60 istek. `/api/auth/*` için IP başına dakikada 5 istek. Hesap başına 15 dakikada 10 giriş denemesi. Aşılınca `429` ve `Retry-After` başlığı döner. |
| Hesap tespiti engeli | Yanlış şifre ve olmayan hesap aynı hatayı verir. Kayıtta mevcut ve yeni e-posta aynı yanıtı alır. |
| CORS | Yalnız `ALLOWED_ORIGINS` listesindeki kökenler kabul edilir. `file://` (null köken) varsayılan olarak kapalı. Kimlik çerezle değil `Authorization` başlığıyla taşınır, bu yüzden CSRF yüzeyi yok. |
| Girdi ve yanıt | Gövde yalnız JSON kabul edilir ve en çok 16 KB olabilir. Ayrıca e-posta, şifre ve sorgu sınırları doğrulanır. Güvenlik başlıkları eklenir (`nosniff`, `no-store`, `frame-ancestors 'none'`). |
| Sızıntısız hata ve günlük | Yanıtlarda yalnız hata kodu döner. Günlükte başlık, gövde, sorgu dizesi, jeton, e-posta, Supabase URL'si ve anahtar **yazılmaz**. Bu davranış testlerle doğrulanır. |
| Git dışı dosyalar | `.gitignore` şunları dışarıda tutar: `.env*` (örnekler hariç), `server/.env`, anahtar ve sertifikalar, `backups/`, `exports/`, `private/`, veri tabanı dosyaları ve dökümleri, `dist*`, `release/`, `*.exe`. |
| Sızıntı taraması | `scripts/check-secrets.mjs` dört yerde çalışır: (1) commit öncesi kanca `.githooks/pre-commit`, (2) her push ve PR'da GitHub Actions `guvenlik.yml`, (3) `npm run build` ve `npm run build:share` sonrasında, bulgu varsa çıktı silinir, (4) elle `npm run check:secrets`. |

### Taramanın aradıkları
- Supabase: proje adresi (`<20 karakterlik proje kimliği>.supabase.co`), pooler adresi, `sb_publishable_…` ve `sb_secret_…` anahtarları
- JWT biçimli anahtar veya jetonlar (anon, service_role, oturum)
- Kullanıcı adı ve şifre içeren `postgres://` bağlantı dizeleri ve PostgreSQL döküm başlığı
- Gemini/Google (`AIza…`), Gustu (`gk_live_…`) ve GitHub anahtarları; özel anahtar blokları
- Yasak dosyalar: `.env`, `*.pem`, `*.key`, `*.db`, `*.sqlite`, `*.dump`, `*.bak`, `backups/`, `exports/`, `private/`
- Örnek yapılandırma dosyalarında **dolu** gizli alan

Bulunan değer ekrana tam yazılmaz, maskelenir.

## 3. Yayın öncesi kontrol listesi

```bash
npm run release:check   # sızıntı taraması + tip denetimi + testler + paylaşım derlemesi (çıktı da taranır)
```

1. `npm run check:secrets` temiz mi?
2. `server/.env` ve `.env` git'te izlenmiyor mu? (`git status` ile görünmemeli)
3. Derlenmiş HTML, `dist/` ve Electron paketi taranıp temiz çıktı mı? (`npm run check:secrets:dist`)
4. Supabase'de RLS her tabloda açık mı? Yazma politikaları yalnız gereken rollere mi tanımlı?
5. Barındırmadaki gizli değişkenler yalnız sunucuda mı tanımlı?
6. GitHub depo ayarlarında **Secret scanning** ve **Push protection** açık mı?

**Bir anahtar yanlışlıkla paylaşılırsa:**
1. Anahtarı Supabase veya Google panelinden **hemen yenileyin**. Git geçmişinden silmek yeterli değildir.
2. Sonra geçmişi temizleyin.
3. Erişim günlüklerini kontrol edin.

## 4. Electron / EXE

- EXE içine **hiçbir** gizli değer girmez; Electron ana süreci de dahil. EXE, web istemcisi gibi yalnız NEYSEK backend'iyle konuşur.
- Pencere ayarları: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- Sıkı CSP uygulanır: `connect-src` yalnız backend adresine izin verir.
- Özel protokol kullanılır (ör. `app://neysek`). Böylece CORS'ta "null" kökene gerek kalmaz.
- Paketleme sonrasında `npm run check:secrets:dist release/win-unpacked` çalıştırılır. Sıkıştırılmış kurulum dosyası güvenilir taranamaz, bu yüzden açılmış klasör taranır.

## 5. Geliştirme ortamı

```bash
cp server/.env.example server/.env   # değerleri yalnız bu dosyaya yazın
npm run server                        # http://127.0.0.1:8787
# .env içine: VITE_NEYSEK_API_URL=http://127.0.0.1:8787
npm run dev
```

Projeyi GitHub'a klasörü **sürükle-bırak yükleyerek değil**, git ile gönderin. Tarayıcıdan yüklemede `.gitignore` uygulanmaz; `.env` dosyası da yüklenir.

## Yapay zekâ asistanı (Aşama 5)

- Gemini anahtarı yalnız `server/.env` içinde; istek yalnız sunucudan, anahtar `x-goog-api-key` başlığında (URL'de değil).
- Günlüklerde yalnız hata türü (`[assistant] gemini hata: quota_day` gibi); istem, yanıt gövdesi ve anahtar yazılmaz.
- Yapay zekâ çıktısı güvenilmez veri sayılır: kimlik, fiyat ve iddialar sunucuda doğrulanır (bkz. MIMARI §12).
- Kullanıcı metni istemde "veri" olarak işaretlenir; sistem kuralları değiştirilemez; modelin araç/veritabanı erişimi yoktur.
- Ücretsiz katmana kişisel veri gönderilmez (Google koşulu): ad/e-posta/şifre/koordinat gönderilmez, mesajlar ayıklanır.

## Hesaplar ve kişisel veri (Aşama 6)

- **Kimlik:** Supabase Auth (e-posta + şifre, e-posta doğrulaması AÇIK). Google/Apple girişi yok. Şifre yalnız Supabase'de özet (hash) olarak tutulur. NEYSEK tablolarında, günlüklerde ve paketlerde şifre ya da jeton bulunmaz.
- **Yetki:** Kişisel tablolarda (`profiles`, `consent_records`, `day_plans`, `meal_plan_items`, `expenses`, mevcut `favorites`) RLS politikası `user_id = auth.uid()` kuralını uygular. Ekleme tetikleyicisi `user_id` alanını oturumdan doldurur; güncellemede sahip değiştirilemez. `anon` rolü bu tablolara erişemez.
- **Yönetici yetkisi:** Rol yalnız `app_metadata.roles` alanından okunur. Bu alanı yalnız yönetici anahtarı değiştirebilir. Profil tablosunda rol sütunu yoktur. `user_metadata` alanındaki "editor" değeri yok sayılır (test: `30_user_accounts.sql`).
- **Sunucu:** Kişisel veri istekleri Supabase'e kullanıcının KENDİ jetonuyla gider. Gizli anahtar bu yolda kullanılmaz. Bütün girdiler sunucuda (`server/src/validate.ts`) ve veritabanında (CHECK kısıtları) doğrulanır.
- **Hassas işlemler:** Şifre değiştirme ve hesap silme için mevcut şifre yeniden doğrulanır. Şifre değişince diğer cihazlardaki oturumlar, şifre sıfırlanınca tüm oturumlar kapatılır.
- **Hesap tespiti yok:** Kayıt, şifremi unuttum ve doğrulama e-postası isteklerinde adres kayıtlı olsun olmasın aynı yanıt verilir. Yanlış şifre ile olmayan hesap aynı hatayı alır.
- **Sınırlar:** Giriş/kayıt IP ve e-posta başına sınırlıdır. Veri yazma kullanıcı başına dakikada 120 istekle sınırlıdır. Hassas işlemler (dışa aktarma, aktarım, silme) 15 dakikada 10 istekle sınırlıdır.
- **Cihaz:** Erişim jetonu yalnız bellekte durur. Yenileme jetonu `neysek.auth.v1` anahtarında saklanır. Her hesabın önbelleği ayrı anahtardadır (`neysek.acct.<kimlik>.v1`). Çıkışta jetonlar ve önbellek silinir. Tek istisna: oturum süresi dolduğunda gönderilmemiş değişiklik varsa önbellek korunur ve aynı hesapla girişte gönderilir.
- **Asistan kotası:** Oturum açıksa kota, Supabase'in doğruladığı kullanıcı kimliğine bağlıdır. Sahte jeton 401 alır. Jetonsuz istekler cihaz (IP) kotasını kullanır.
- **Veri azaltma:** Alerji/kaçınılan içerik, GPS konumu, telefon, T.C. kimlik no, doğum tarihi ve adres sunucuda saklanmaz.

## Değerlendirmeler (Aşama 6.1)

- Bireysel `ratings` satırı ve `user_id` yalnız sahibine (ve editöre) açıktır. Herkese açık liste `public_reviews` tablosundan gelir; bu tabloda kullanıcı kimliği ve e-posta YOKTUR. Ad, profil adından kısaltılarak üretilir ("Ayşe K."); istemcinin gönderdiği ad yok sayılır.
- Kullanıcı başka bir kullanıcı adına değerlendirme yazamaz ve başkasının kaydını değiştiremez/silemez. Görünürlük ve sentetik alanlarını değiştiremez; bunlar tetikleyiciyle zorlanır.
- Şube başına tek değerlendirme vardır (UNIQUE); yeniden gönderim mevcut kaydı günceller.
- Yorumlar 3–500 karakter, düz metindir. HTML etiketi benzeri içerik ve kontrol/yön karakterleri sunucuda ve veritabanında reddedilir. Arayüz metni HTML olarak yorumlamaz.
- Spam sınırları:
  - 24 saatte en fazla 20 yeni değerlendirme.
  - Aynı yorum 24 saatte en fazla 3 şubeye yazılabilir.
  - Değerlendirme yazma kullanıcı başına saatte 20 istekle sınırlıdır.
  - Bildirim günde en fazla 20; aynı yorum bir kez bildirilir; kişi kendi yorumunu bildiremez.
- Bildirim yorumu otomatik gizlemez/silmez. Gizlenen yorum listeden, ortalamalardan ve haftalık seçimden çıkar. Moderasyon ekranı yönetim paneli aşamasındadır; altyapı hazırdır.

## Sunum modu (Aşama 6.2)

- **Gerçek veri değişmez.** İşletme adları, şubeler, menüler ve fiyatlar sunumda da gerçektir; doğrulanmış katalogun birebir kopyası kullanılır (`tests/sunum.test.ts` denetler).
- **Değerlendirmeler simülasyondur.** Puan ve yorumlar her ekranda açıkça "simülasyon" olarak etiketlenir; gerçek müşteri deneyimi gibi gösterilmez. Gerçek işletmeler için yorumlar öznel ve ölçülüdür; olgusal suçlama içermez.
- **Kaynak.** Gerçek yorum verisi için izinsiz veri çekme ya da ücretli API kullanılmadı (araştırma: `docs/MIMARI.md` §15).
- **Ayrı derleme.**
  - Simülasyon verisi (`fixtures/sunum/`) yalnız `dist-sunum/` içine girer; `npm run check:demo-free` normal paketlerde bulunmadığını doğrular.
  - Sunum derlemesi sunucuya bağlanmaz. Pakete API adresi, Supabase ya da Gemini bilgisi yazılmaz; derleme sonrası gizli bilgi taraması çalışır.
- **Supabase'e dokunulmaz.** Simülasyon değerlendirmeleri canlı veritabanına yazılmaz. Gerçek ortalamalar ve Haftanın Öğrenci Dostu yalnız gerçek, görünür değerlendirmelerden hesaplanır.

## Yönetim paneli (Aşama 6.3)

- **Rol ataması.** Yetki yalnız Supabase `app_metadata.roles` alanından gelir. Bu alanı kullanıcı değiştiremez; `user_metadata` ile yönetici olunamaz.
- **Üç katmanlı denetim.** Arayüz yalnız gösterir. Sunucu rolü denetler. Veritabanı yöneticinin kendi jetonuyla RLS ve tetikleyicilerle yeniden denetler. Sunucu secret anahtar kullanmaz.
- **İşlem geçmişi.** Yetkili işlemler değiştirilemez bir işlem geçmişine yazılır. Yönetici başkası adına değerlendirme oluşturamaz ya da değiştiremez; yalnız gerekçeyle gizler.
- **İlk yönetici.** Proje sahibi, Supabase SQL Editor'da bir kez rol atar (`docs/YONETIM_PANELI.md`). Yeni anahtar ve sabit şifre yoktur.
- **Panelin ayrımı.** Panel normal paketlere girmez (`check:demo-free`). Panel oturumu uygulama oturumundan ayrıdır ve sekme kapanınca silinir.
