# NEYSEK · Supabase kurulumu (Aşama 4.5 · 4.9'da veri aktarıldı)

## Durum (26 Kasım 2026 · Aşama 4.9 — veri aktarımı sonrası)

| Konu | Durum |
|---|---|
| Proje | **NEYSEK** · ücretsiz plan · bölge eu-central-1 (Frankfurt) · Postgres 17 · durum ACTIVE_HEALTHY |
| Diğer projeler | Hesaptaki iki kişisel projeye **dokunulmadı** (ikisi de duraklatılmış hâlde kaldı) |
| Ücretli özellik | Açılmadı. Organizasyon planı: free |
| Şema | 9 migration uygulandı (001–009; 009 = şube kimliği/etiketi, kapak, fiyat tarihi alanları) |
| Veri | **Aktarıldı (Aşama 4.9)** — 21 marka · 22 şube · 22 doğrulama · 42 doğrulama kaynağı · 4 menü kaynağı · 27 kategori · 279 ürün · 279 fiyat · 277 bütçede kullanılabilir fiyat · 1 belirsiz ek ücret · 2 teyitsiz fiyat kaynağı (Kent). **8.12.2026 (Aşama 7.2.4.2):** Kent Lokantası 2 şube + marka `archived` → aktif 20 marka · 20 şube · 277 ürün (satırlar silinmedi) |
| RLS | 14/14 tabloda açık · 47 politika · anon rolünün hiçbir tabloda yazma yetkisi yok |
| Güvenlik denetimi (Supabase Advisor) | **0 bulgu** (aktarımdan sonra yeniden çalıştırıldı) |
| Performans denetimi | Yalnız "kullanılmamış indeks" bilgi notları (veri olmadığı için beklenen) |
| Uygulama ↔ veritabanı bağlantısı | **Kuruldu.** `server/.env` dolu olduğunda sunucu restoran, şube, menü ve fiyatları YALNIZ Supabase'ten okur (`server/src/providers/supabaseCatalog.ts`). JSON dosyası yalnız Supabase yapılandırılmamışken ve denetimlerde karşılaştırma için kullanılır; iki kaynak **karışmaz** |
| Yetki testleri (canlı, gerçek veriyle · 4.9) | 10 deneme: ziyaretçi gerçek fiyatı değiştiremedi, şubeyi silemedi, ürün/ek ücret ekleyemedi, teyitsiz fiyatı "güncel" yapamadı (42501); üye ve sahte editör rolü 0 satır etkiledi; başkası adına yorum yazılamadı. Hepsi geri alındı, veri değişmedi |
| Yetki testleri (yerel) | 43 denetim geçti: başka kullanıcının yorumunu/puanını/favorisini değiştirme-silme reddedildi; sıradan kullanıcı fiyat/ek ücret yazamıyor; anon hiçbir şey yazamıyor |

Proje kimliği, URL ve anahtarlar bu dosyada, kaynak kodda, derlemelerde veya raporlarda **yer almaz**.

## Migration'lar

| Dosya | İçerik |
|---|---|
| 001_catalog | restoran, şube, menü kaynağı, kategori, ürün, fiyat (kuruş), görsel eşleme |
| 002_community | yorum (moderasyonlu), puan, puan özeti, favori |
| 003_rls | satır güvenliği politikaları |
| 004_verification | şube doğrulama durumu ve kaynakları, ay hassasiyetli fiyat tarihi |
| 005_private_helpers | Advisor bulgusu düzeltmesi: `branch_is_public` API'ye açık olmayan `private` şemasına taşındı |
| 006_perf_policies | Advisor bulgusu düzeltmesi: çakışan izin politikaları bölündü, eksik yabancı anahtar indeksleri eklendi |
| 007_price_status_fees | fiyat durumu (`current` / `unconfirmed`), ek ücret tablosu (`menu_fees`), bütçe görünümü (`budget_dish_prices`) |
| 008_revoke_view_writes | görünümlerde varsayılan yazma yetkileri kaldırıldı |

Hepsi önce yerel, boş bir Postgres kümesinde (`npm run db:verify`) test edildi, sonra canlıya uygulandı.

## Sizin yapacağınız adımlar (bağlantıyı açmak için)

> Anahtarları **sohbete, e-postaya veya GitHub'a yapıştırmayın.** Yalnız kendi bilgisayarınızdaki `server/.env` dosyasına yazın.

1. Tarayıcıda <https://supabase.com/dashboard> adresine girip oturum açın.
2. Proje listesinden **NEYSEK**'i seçin (diğer iki projeyi açmanıza gerek yok).
3. Sol menüden **Project Settings → API** (bazı arayüzlerde **API Keys** / **Connect**) bölümüne gidin.
4. **Project URL** değerini kopyalayın.
5. **Publishable key** (`sb_publishable_…` ile başlar) değerini kopyalayın. *Secret key*'e şimdilik gerek yok; boş bırakın.
6. `neysek-app-0.6\server\` klasöründe `.env.example` dosyasının bir kopyasını oluşturup adını **`.env`** yapın.
7. `.env` içinde şu iki satırı doldurun, kaydedin:
   ```
   SUPABASE_URL=<4. adımda kopyaladığınız adres>
   SUPABASE_PUBLISHABLE_KEY=<5. adımda kopyaladığınız anahtar>
   ```
8. Komut satırında proje klasöründe `npm run server` çalıştırın. Açılış satırında **`supabase=açık`** yazmalı (anahtar değeri hiçbir zaman yazdırılmaz).
9. Herhangi bir commit'ten önce `npm run check:secrets` çalıştırın; `.env` zaten `.gitignore`'da.

Not: Supabase ücretsiz planında bir süre hiç kullanılmayan projeler duraklatılabilir; bu durumda panelden "Restore" ile yeniden açılır (ücret doğurmaz).

## Bağlantı testi (Aşama 4.8)

```
npm run db:check
```

Salt okunur denetim (`scripts/supabase-check.mjs`): `server/.env` dosyasını sunucuyla aynı yöntemle okur; adres ve anahtarları
YAZDIRMAZ. Doğru projeye (NEYSEK) bağlanıldığını adresteki proje kimliğinin parmak iziyle doğrular; tabloları okur; ziyaretçi
anahtarıyla yazma/silme/değiştirme denemelerinin reddedildiğini kontrol eder. Yazma denemeleri boş gövde ya da hiçbir satırla
eşleşmeyen filtreyle yapılır — izin verilse bile veri değişmez. Gizli (secret) anahtar kullanılmaz. Tüm satırlar ✔ olmalı.

## Bağlantı kurulduğunu nasıl anlarsınız?

`npm run server` çıktısında `supabase=açık` görünmeli. Görünmüyorsa `.env` dosyasının adı (`.env.txt` değil), konumu
(`server` klasörü) ve iki satırın başında boşluk olmadığını kontrol edin.

Veri kaynağını doğrulamak için `npm run api:check`: sunucuyu geçici olarak yalnız bilgisayarınızda (127.0.0.1) başlatır,
`/api/health` yanıtında `dataSource: "supabase"` olduğunu, liste/şube/menü/bütçe uç noktalarının canlı veritabanından
geldiğini ve her menünün doğrulanmış veri setiyle birebir aynı olduğunu denetler. Yanıtlarda `X-Neysek-Data-Source`
başlığı da kaynağı gösterir.

## Sıra düzeltmesi (Aşama 4.9 · api:check bulgusu)

- **Belirti:** `npm run api:check` → "Menüler doğrulanmış veri setiyle birebir aynı — farklı: 2 şube" (Palas Kahve, Callia Coffee).
- **Neden:** `dishes` ve `verification_sources` tablolarında sıra bilgisi yoktu; sunucu rastgele kimliğe göre sıralıyordu.
  İçerik (ürün, fiyat, kategori, açıklama, tür) birebir doğruydu; yalnız ürünler kategori içinde ve doğrulama kaynakları
  karışık sırada geliyordu. Kaynak sırası şubenin ana kaynak bağlantısını da etkiliyordu (bazı şubelerde OSM kaydı öne geçiyordu).
- **Düzeltme:** migration `20261126001000_item_positions.sql` (`position` sütunları) + yalnız sıra sütununu dolduran
  `supabase/fixes/20261126_4_9_sira_duzeltme.sql` (beklenen 279 ürün / 42 kaynak tam eşleşmezse tamamen geri alınır).
  Sunucu `position` ile sıralar; liste, şube seçici ve bütçe kataloğu sırası kaynaktan bağımsız tek kurala bağlandı.
- `api:check` artık şube ayrıntılarını da karşılaştırır ve farkın yerini ("aynı öğeler, FARKLI SIRA" gibi) yazar.

## Supabase'e ulaşılamazsa

- Sunucu son başarılı canlı veriyi (5 dk önbellek) göstermeye devam eder; yanıtta `stale: true` ve `X-Neysek-Stale: 1` olur.
- Hiç canlı veri yoksa `503 catalog_unavailable` döner; **yerel JSON'a ya da demo verisine düşmez**.
- Arayüz bu durumda "Restoran veritabanına şu an ulaşılamıyor. Biraz sonra yeniden dene." mesajını ve "Yeniden dene"
  düğmesini gösterir (tasarım değişmedi).

## Aktarım kaydı (Aşama 4.9)

- Kaynak: `supabase/seed/verified-bandirma.compact.sql` (tam sürümle aynı içerik; yerelde parmak izi eşleşti). Tek işlem
  (begin/commit) olarak çalıştırıldı; aktarım öncesi tüm tablolar boştu.
- Sonrası: `supabase/tests/20_seed_integrity.sql` canlıda **tamam = true** — tekrar ürün/şube 0, şube–kaynak, fiyat–kaynak,
  kategori–şube uyuşmazlığı 0, fiyatsız ürün 0, Kent bütçe görünümünde 0, onay bekleyen işletme 0, kesin sanılan ek ücret 0.
- Canlı veri, yerel test veritabanındaki aynı aktarımla tablo tablo karşılaştırıldı (UTC'de içerik parmak izleri eşit).
- Aktarılmayanlar: onay bekleyen 16 işletme, doğrulanmamış Öncü Döner menüsü.
- Kent Lokantası fiyatı `unconfirmed` olarak kaydedildi (`verified_at` boş); bütçe görünümüne ve önerilere girmez.
- Callia servis ücreti `per = unspecified`; fiyatlara eklenmez, bütçe uygunluğunda en kötü durumda bir kez sayılır.

## Ücretsiz plan sınırları (ek maliyet 0 TL)

Organizasyon planı **free**; kredi kartı tanımlı değil, ücretli eklenti açılmadı. Ücretsiz planda kota aşılırsa Supabase
fatura çıkarmaz, ilgili hizmeti kısıtlar. NEYSEK sunucusu Supabase'e ulaşamazsa son canlı veriyi ya da açık bir hata mesajını
gösterir (JSON'a düşmez). Proje bir süre kullanılmazsa duraklatılabilir; panelden "Restore" ücretsizdir.

## Yorum sistemi için veritabanı kontrolü (Aşama 6 hazırlığı)

| İstenen | Bugünkü şema | Taslakta (uygulanmadı) |
|---|---|---|
| 1–5 genel, lezzet, fiyat-performans, hizmet | `ratings.overall/taste/price_value/service` var | — |
| Öğrenci dostu puanı | yok | `ratings.student_friendly` |
| Yazılı yorum, düzenleme, silme (yalnız sahibi) | var (RLS ile test edildi) | — |
| Moderasyon | var (`reviews.status`, düzenlenince yeniden "pending") | — |
| Şikâyet | yok | `review_reports` |
| Spam önleme | şube başına kullanıcı başı tek yorum/puan + API istek sınırı | — |
| Değerlendirme sayısı, kriter ortalaması | yalnız genel ortalama | kriter bazlı ortalamalar |
| Şube bazlı puan | var (`branch_id`) | — |
| Sentetik veri ayrımı | yok | `is_demo` + gerçek/demo karışmasını engelleyen tetikleyici |
| Yönetici işlem kaydı | yok | `admin_audit_log` (yalnız tetikleyici yazar) |

Taslak: `supabase/drafts/2026_asama6_degerlendirme_yonetim_TASLAK.sql` — yerelde `bash scripts/verify-migrations.sh --drafts` ile sınandı.

## Aşama 6 · Kullanıcı hesabı tabloları (migration 011)

- Dosya: `supabase/migrations/20261127001100_user_accounts.sql`. Yerel testler: `supabase/tests/30_user_accounts.sql` (55 denetim; `npm run db:verify`).
- **Canlıya uygulama yalnız onayla yapılır.** Uygulamadan sonra canlı RLS denetimleri tek bir işlem içinde geçici sentetik kullanıcılarla çalıştırılır ve **geri alınır** (rollback). Gerçek kullanıcı kaydına dokunulmaz.
- Auth ayarları ve e-posta sınırları: `docs/HESAP_KURULUM.md`.

## Aşama 6.1 · Değerlendirmeler (migration 013)

- Dosya: `supabase/migrations/20261127001300_reviews.sql`. Yerel testler: `supabase/tests/40_reviews.sql` (45 denetim; `npm run db:verify`).
- **Canlı durum (2026-11-27, kullanıcı onayıyla):** 012 (hesap silmede son 5 dakika içinde şifre doğrulaması) ve 013 (değerlendirmeler) canlıya uygulandı.
- Uygulama sonrası canlı denetim: 40_reviews denetimleri ve 012 hesap silme denetimleri (toplam 49) geçici sentetik kullanıcı/şubelerle tek işlemde çalıştırıldı, hepsi geçti ve işlem **geri alındı**. Sonrasında ratings, public_reviews, rating_reports, auth.users ve profiles tabloları boş; restoran (21) ve şube (22) sayıları değişmedi.
- Güvenlik denetçisi yalnız `delete_own_account()` için bilinen uyarıyı veriyor (oturum açmış kullanıcının çağırabildiği SECURITY DEFINER fonksiyon). Bu bilinçli bir tasarım: fonksiyon yalnız çağıranın kendi hesabını siler ve 012 ile son 5 dakika içinde şifreyle açılmış oturum ister. 013'teki yeni fonksiyonlar için uyarı yok.
- Not: yorum doğrulamasındaki görünmez/yön karakteri listesi migration dosyasında `\u200B`-biçiminde yazılıdır (canlıyla birebir aynı; anlamı değişmedi).

## Henüz yapılmayanlar (onayınızı bekliyor)

- Onay bekleyen 16 işletmenin doğrulanması ve aktarımı; Öncü Döner menüsünün doğrulanması.
- Kimlik doğrulama ayarları (e-posta doğrulama, şifre kuralları) ve editör rolü ataması.
- Gemini entegrasyonu: Aşama 5'te eklendi — bkz. `docs/GEMINI_KURULUM.md`.

## Aşama 6.3 · Yönetim paneli (migration 014)

- **Dosya:** `supabase/migrations/20261127001400_admin.sql`. Yerel testler: `supabase/tests/50_admin.sql` (`npm run db:verify`).
- **Durum:** 2026-11-28'de kullanıcı onayıyla canlıya uygulandı. `neysek-media` depolama kovası (herkese açık okuma, yalnız WebP, en çok 600 KB) ve depolama politikaları da oluşturuldu.
- **Canlı denetim:** `50_admin.sql` denetimlerinin 50'si geçici kullanıcı ve şubelerle tek işlemde çalıştırıldı; hepsi geçti ve işlem **geri alındı**. Sonrasında 21 marka, 22 şube ve 279 fiyat aynı (parmak izleri değişmedi). İşlem geçmişi, görsel ve depolama nesnesi tabloları boş.
- **Güvenlik denetçisi uyarıları:** `admin_overview`, `admin_users` ve `admin_log_note` için "oturum açmış kullanıcının çağırabildiği SECURITY DEFINER fonksiyon" uyarıları var. Bunlar bilinçli: her fonksiyon ilk satırında rolü denetleyip yetkisiz çağrıyı reddeder (testli). `auth.users` sayımı ve değiştirilemez işlem geçmişine yazma ancak bu yolla mümkün. `delete_own_account` uyarısı 012'den beri biliniyor.
- **İlk yönetici:** Ataması yalnız proje sahibince yapılır: `docs/YONETIM_PANELI.md`.

