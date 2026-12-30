# NEYSEK · Aşama 4.6 planları (geliştirilmedi — onay ve sonraki aşamalar için)

Tüm planlar **0 TL ek maliyet** kısıtına bağlıdır: yalnız ücretsiz servisler, faturalandırma/kredi kartı gerektiren hiçbir
hizmet yok, Google Places API yok, ücretli görsel üretim API'si yok, otomatik paket yükseltme yok.

## 1. Görseller

### Restoran kapakları (`cover`)
- Kapak, işletme kimliğine bağlı **kalıcı** bir alandır (`server/data/verified-bandirma.json → venues[].cover`; ileride
  `branch_images` tablosu). Liste her açıldığında rastgele değişmez; aynı görsel iki işletmede kullanılmaz (testle korunur).
- Türler: `library` (NEYSEK kütüphanesi, **Temsili görsel** etiketiyle) · `licensed_photo` (izni ve lisans notu kayıtlı
  gerçek fotoğraf) · `none` (uygun görsel yok → marka ikonu; yanlış yemeğin fotoğrafı gösterilmez).
- Gerçek fotoğraf yolu: işletmenin yazılı izni ya da açık lisanslı kaynak (ör. Wikimedia Commons, CC BY/CC BY-SA, atıfla).
  Google Haritalar fotoğrafları izinsiz kullanılmaz.
- Eksik kapaklar: Excel'deki **Eksik Görseller** sayfası (8 işletme: pide/lahmacun, döner, kebap, pizza×2, mantı, kumpir, roast beef).

### Menü ürün görselleri
Öncelik `src/data/images/registry.ts → resolveDishImage`: (1) izinli gerçek ürün fotoğrafı → (2) kimlik eşleşmesi →
(3) ürün adı → (4) menü kategorisi → (5) etiket yedeği → (6) marka ikonu. Final aşamada üretilecek temsili görseller WebP
olarak `assets/food/library/` altına eklenip `LIB`/`KW`/`CATKW` tablolarına yazılınca kod değişmeden eşleşir.
Bozuk bağlantıda `FoodImage` sıradaki görsele, o da yoksa ikona düşer. Eksik ürünler Excel'de kategori bazında listelidir.

## 2. Google yorumları
Detay ekranında **"Google Haritalar'da yorumları incele"** düğmesi. Bağlantı ücretsiz Google Maps URL biçimidir
(`https://www.google.com/maps/search/?api=1&query=<işletme adı, adres, Bandırma>`); API anahtarı gerektirmez, Google
puanı/yorumu NEYSEK'e çekilmez, uydurulmaz. Şube adı ve açık adres sorguya girdiği için doğru şube açılır.

## 3. NEYSEK yorum sistemi (Aşama 6)
Şema kontrolü ve eksikler: `docs/SUPABASE_KURULUM.md` → "Yorum sistemi için veritabanı kontrolü". Taslak şema hazır, uygulanmadı.
Arayüz kuralı: değerlendirme yoksa **"Henüz değerlendirme yok"** (4.6'da detay ekranına eklendi).

## 4. Sentetik değerlendirme veri seti (üretilmedi)
- ~500 kayıt; alanlar: `user_id` (sentetik, `demo-user-###`), `restaurant_id` (YALNIZ demo restoran), `branch_id`,
  `overall/taste/price_value/service/student_friendly` (1–5), `body`, `created_at`, `data_type = 'synthetic'`.
- Dağılım: farklı puan seviyeleri (çoğunluk 3–5, %15 olumsuz), farklı yorum türleri (kısa/uzun, fiyat, porsiyon, hizmet).
- Ayrım: `is_demo = true`; veritabanı tetikleyicisi demo değerlendirmenin gerçek şubeye yazılmasını reddeder;
  haftalık algoritma gerçek modda sentetik kayıtları tamamen yok sayar (`src/lib/weekly.ts`, testli).
- Yalnız açıkça seçilen sunum/test modunda görünür. Gerçek işletmeler için sahte müşteri deneyimi üretilmez.

## 5. Haftanın öğrenci dostu işletmesi
`src/lib/weekly.ts` (arayüze henüz bağlı değil): fiyat-performans %40 · öğrenci dostu %30 · lezzet %20 · hizmet %10;
Bayes ortalaması; `minReviews` (varsayılan 5) ve `periodDays` (varsayılan 7) ayarlanabilir; eşiği geçen yoksa **kazanan yok**.

## 6. Yönetim paneli (geliştirilmedi)
| Özellik | Altyapı durumu | Gerekenler |
|---|---|---|
| Yönetici yetkisi | `is_editor()` = `app_metadata.roles` içinde `editor` (kullanıcı kendine veremez) | Rolü Supabase panelinden/sunucudan atama akışı |
| Restoran/şube/menü/fiyat CRUD | Editör RLS politikaları hazır | Sunucuda `/api/admin/*` uçları (rol + istek sınırı) ve arayüz |
| Kaynak ve doğrulama tarihi | `menu_sources`, `branch_verifications`, `verification_sources` hazır | Form alanları |
| Doğrulama bekleyenler | `branch_verifications.status = pending` | Onay/ret ekranı |
| Görsel yükleme | `image_mappings` (ürün); kapak için taslak `branch_images` | Supabase Storage (ücretsiz kota) + boyut/biçim sınırı, WebP dönüştürme |
| Excel/CSV toplu aktarım | `scripts/verified-to-sql.mjs` mantığı | Önizleme → doğrulama → onay → tek işlemde aktarım; aynı şablon sütunları |
| Yorum moderasyonu | `reviews.status`; taslak `review_reports` | Moderasyon kuyruğu |
| İşlem kaydı | taslak `admin_audit_log` (yalnız tetikleyici yazar, kimse düzenleyemez) | Uygulama |

## 7. Sipariş platformları (Yemeksepeti, Getir, Migros Yemek)
Üçünün de herkese açık, ücretsiz bir menü/fiyat veri arayüzü yok; mevcut entegrasyonlar restoranın kendi siparişlerini
yönetmesine yöneliktir. Sayfalarından otomatik toplama kullanım koşullarına aykırı olduğu için yapılmaz. İzinli ve ücretsiz yollar:
1. İşletmeden yazılı izinle menü (fotoğraf, PDF ya da Excel şablonu) almak — en güvenilir yol.
2. İşletmenin kendi sitesi/QR menüsü (izinle; kaynak ve tarih kaydıyla).
3. Yerinde menü fotoğrafı (`field_visit` dayanağı, tarih ve fotoğrafı çeken kişi kaydıyla).
Platform şube sayfaları yalnız **işletmenin faal olduğunu** doğrulamak için kaynak olarak kullanılır; fiyatı aktarılmaz.

## 8. Final tasarım (bekletilenler)
Bugün NEYSEK? başlığı, açılış logosu/slogan ortalaması, geri düğmeleri, kapak ve ürün görsellerinin tamamlanması,
kart oranları, tipografi, Shneiderman'ın 8 altın kuralı denetimi. KVKK aydınlatma metni ve açık rıza akışı gerçek kullanıcı
verisi toplanmadan ÖNCE tamamlanacak.
