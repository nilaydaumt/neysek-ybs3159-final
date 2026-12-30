# M27 · Gerçek Google Maps değerlendirmeleri — araştırma ve yerel altyapı

Tarih: 15.12.2026 · Durum: **gerçek Google bağlantısı ETKİN DEĞİL** (onayınız ve bir karar gerekiyor). Hesap, API anahtarı ya da
faturalandırma oluşturulmadı; ödeme bilgisi girilmedi; Google puanı hiçbir yere kaydedilmedi.

## 1. Sonuç (kısa)

**Ücretsiz ve izinli bir yöntem doğrulanamadı.** Maps Demo Key kart istemiyor ama Google koşulları onu yalnız "değerlendirme ve test"
için veriyor; üretim kullanımını açıkça yasaklıyor. Ayrıca günde 100 istek sınırı, puanların saklanamaması kuralıyla birlikte
30 kişilik kullanıma yetmiyor. Talimatınız gereği gerçek puan entegrasyonu etkinleştirilmedi; uygulama **Google Maps bağlantısı** ve
**NEYSEK değerlendirme sistemi** ile devam ediyor. Yerel altyapı hazır ve kapalı duruyor.

## 2. İncelenen resmî belgeler

| Belge | Bulgu |
|---|---|
| developers.google.com/maps/demo-key | Demo Key faturalandırma bilgisi istemeden prototip içindir. Yalnız kişisel Google hesabıyla alınır (Workspace hesabı alamaz). Desteklenen web servisleri arasında Places API (New) var; ancak "kullanıcı kaynaklı içerik (fotoğraf, yorum) Demo Key ile sunulmaz". Kota: desteklenen her API için **günde 100 istek**; sınır dolunca ertesi güne kadar durur, ücret oluşmaz. "Test ve prototip içindir, üretim için tasarlanmamıştır." |
| cloud.google.com/terms/maps-platform/demo-project-terms | "Yalnız değerlendirme ve test içindir… **Üretim kullanımı kesinlikle yasaktır.**" Hesap başına tek demo projesi. Google sınırları haber vermeden değiştirebilir/sıfırlayabilir ve erişimi istediği an sonlandırabilir. Son kullanıcıların yaptıklarından anahtar sahibi sorumludur. |
| …/places/web-service/place-details | İstek: `GET https://places.googleapis.com/v1/places/PLACE_ID`, `X-Goog-FieldMask` zorunlu. **`rating` ve `userRatingCount` Enterprise SKU** alanlarıdır; `googleMapsUri` Pro, `id` Essentials (IDs Only). |
| …/places/web-service/policies | Places içeriği **önceden çekilemez, önbelleğe alınamaz, saklanamaz**; istisna: **Place ID süresiz saklanabilir** (enlem/boylam en çok 30 gün). Harita olmadan gösterimde Google logosu ya da (yer darsa) çevrilmeden "Google Maps" yazısı gerekir. Puan/yorum gösterilirken `googleMapsUri` ile kaynağa erişim verilmelidir. Uygulamanın, Google koşullarını içeren herkese açık Kullanım Koşulları ve Gizlilik Politikası olmalıdır. |

## 3. İstenen doğrulamalar

| Soru | Yanıt |
|---|---|
| Kart/ödeme gerektirmeyen Demo Key var mı? | Evet. Ancak **kişisel bir Google hesabıyla sizin almanız** gerekir; bu aşamada hesap/anahtar oluşturulmadı. |
| `rating` ve `userRatingCount` Demo Key ile alınabiliyor mu? | **Doğrulanamadı.** Demo Key sayfası desteklenen alanları/SKU'ları listelemiyor; yalnız "kullanıcı kaynaklı içerik sunulmaz" diyor. Puan, kullanıcı değerlendirmelerinin toplamıdır ve Enterprise alanıdır; Demo Key'de dönüp dönmeyeceği ancak bir anahtarla denenerek görülebilir (anahtar oluşturmadığım için denemedim). |
| Proje kullanım koşulları? | Demo Key yalnız değerlendirme/test içindir. 30 gerçek kullanıcının kullandığı bir uygulama "test" sayılabilir mi belirsiz; yayına açık kullanım **üretimdir ve yasaktır**. |
| Günlük kota / prototip sınırı | API başına 100 istek/gün; Google bunu haber vermeden değiştirebilir. |
| 30 kişi için yeterli mi? | **Hayır.** Puan saklanamadığı için her görüntüleme yeni bir istektir. 20 işletmenin kartlarını bir kez listelemek 16 istek (teyitli şube sayısı) demektir; 6–7 liste açılışı günlük kotayı bitirir. Yalnız detay ekranında gösterilse bile 30 kişi × günde 3–4 işletme ≈ 100 istek eder. |
| Kalıcı çözüm ne olur? | Faturalandırması açık normal bir anahtar (Enterprise SKU ücretlidir; ücretsiz aylık kullanım payı sınırlıdır) — bu "ücretli API kullanma" kuralınıza girer, önerilmiyor. |

## 4. Place ID eşleştirmeleri (`server/data/google-places.json`)

20 aktif işletmenin tamamı tarandı. Dosyada **yalnız Place ID ve NEYSEK'in eşleştirme notu** var; puan, değerlendirme sayısı, yorum,
Google'daki ad/adres metni saklanmıyor.

| İşletme | Durum | Not |
|---|---|---|
| Palas Kahve | teyitli | ad + adres (Cumhuriyet Meydanı No:1) |
| Callia Coffee | teyitli | Google'da "Callia"; Paşakent |
| Albatros (Albo) Cafe | teyitli | Google'da "Albatros nargile cafe"; Atatürk Cd. No:9 D:3 |
| Komagene (Haydar Çavuş) | teyitli | "Bandırma Komagene (Haydarçavuş)", İsmet İnönü Cd. **No:15** |
| Kurtuluş Pide & Lahmacun & Kebap | teyitli | Paşamescit, Kurtuluş Cd. 77/A |
| Neya Street Food | teyitli | Hacı Yusuf |
| Burger King, Arby's, Popeyes (Liman AVM) | teyitli | kayıt adlarında "Liman Avm" |
| Baydöner (Liman AVM) | teyitli | Google'da "Bay Doner"; Liman AVM adresi |
| Pasaport Pizza (Liman AVM) | teyitli | "Pasaport Pizza Liman AVM" |
| Mado (Liman AVM) | teyitli | "MADO Bandırma Liman Avm" (Paşakent şubesi değil) |
| Bursa Kebap Evi, Tavada Tavuk, Mantı Keyfi, Kumpir Box (Liman AVM) | teyitli | Liman AVM adresleri |
| **Terra Pizza (Liman AVM)** | **teyitsiz** | AVM'de bulunan kayıt "Pizza Pizza" adını taşıyor |
| **Tatlıses Çiğ Köfte (Liman AVM)** | **teyitsiz** | bulunan kaydın adresi/konumu AVM ile tutmuyor |
| **Snack & Rice Food's** | **teyitsiz** | Google'da bu adla kayıt bulunamadı |
| **Green Cafe Bandırma** | **teyitsiz** | bulunan kayıt "Green Coffee"; NEYSEK'te açık adres yok |

**16 teyitli, 4 teyitsiz.** Yan bulgular:
- Komagene'nin Google kaydı kapı numarasını **15** yazıyor (NEYSEK ile aynı); markanın sitesi 27 yazıyor. İki kaynak çeliştiği için
  adres yine değiştirilmedi.
- Baydöner ve Pasaport Pizza'nın Liman AVM'de bulunduğu Google kayıtlarıyla da görüldü. Bu, Migros Yemek sayfasının o şubeye ait
  olduğunu **kanıtlamaz** (markanın Bandırma'da başka şubesi olmadığı hâlâ resmî kaynakla teyitsiz); fiyatlar tahmini kaldı.

### Yanlış şube puanı engeli

- Yalnız `status: "confirmed"` kayıtlar kullanılır; teyitsiz işletme için ne Place ID'li bağlantı üretilir ne puan sorulur.
- Çok şubeli marka kartında (marka geneli) Google puanı gösterilmez; yalnız şubenin kendi kartında/detayında.
- Aynı Place ID iki işletmeye atanamaz (testle denetleniyor).

## 5. Bu aşamada etkin olan (dış servis çağrısı yok)

**Google Maps bağlantısı.** Detay ekranındaki "Google Haritalar'da yorumları incele" düğmesi teyitli 16 şubede artık Google'ın o şubeye
ait kaydına gider (`…/maps/search/?api=1&query=…&query_place_id=…`). Bu, anahtarsız ve ücretsiz bir Maps URL'sidir; Places API çağrısı
değildir. Teyitsiz 4 işletmede eskisi gibi ad + adres araması yapılır.

**NEYSEK değerlendirmeleri** ayrı bölümde, değişmeden duruyor. Haftanın Öğrenci Dostu kazananı yalnız gerçek NEYSEK
değerlendirmelerinden hesaplanır; yeterli gerçek değerlendirme yoksa gerçek kazanan yoktur (bu kural zaten vardı).

**Örnek puanlar kapatılabilir.** `server/.env` dosyasına `SAMPLE_RATINGS=off` yazılırsa normal modda "Örnek" etiketli puanlar ve
"örnek kazanan" hiç gösterilmez; şube "Henüz değerlendirme yok", ana sayfa "Bu hafta henüz belirlenmedi" yazar. Varsayılan değişmedi
(açık); `.env` dosyanıza dokunulmadı.

## 6. Hazır ama KAPALI olan (onayınızla açılır)

- Sunucu: `server/src/googlePlaces.ts`, uç noktalar `/api/google/status` ve `/api/google/rating?venue=…`.
  Yalnız `GOOGLE_RATINGS=on` **ve** `GOOGLE_MAPS_API_KEY` birlikte tanımlıysa çalışır. Anahtar yalnız sunucuda durur; arayüze, pakete,
  yanıtlara ya da günlüklere yazılmaz. İstenen alanlar yalnız `rating,userRatingCount,googleMapsUri`.
- Puan **hiçbir yere kaydedilmez** (disk, Supabase, tarayıcı deposu, önbellek yok; yanıt `no-store`). Günlük tavan varsayılan 90 istek;
  aşılınca puan gösterilmez, bağlantı kalır. Google hata verirse ya da kaynak bağlantısı dönmezse puan uydurulmaz.
- Arayüz: kartta "★ 4,5 (1.864) Google Maps", detayda puan + "1.864 değerlendirme" + çevrilmeyen "Google Maps" ibaresi + "Yorumları
  Google Maps'te incele" bağlantısı; NEYSEK değerlendirmelerinden ayrı kutuda. Özellik kapalıyken hiçbir şey çizilmez ve hiçbir istek
  atılmaz. Sunum modunda hiç yoktur.

## 7. Açmadan önce gerekenler (karar sizde)

1. Kullanımın Google'ın "yalnız değerlendirme ve test" koşuluna uyduğuna siz karar vermelisiniz; yayına açık kullanım için Demo Key
   kullanılamaz.
2. Demo Key'i kişisel Google hesabınızla siz almalısınız (ben hesap/anahtar oluşturmadım).
3. Anahtar alınınca ilk iş `rating` alanının gerçekten dönüp dönmediği denenmeli (belgeler bunu açık yazmıyor).
4. Google kuralı gereği uygulamanın herkese açık Kullanım Koşulları ve Gizlilik Politikası, Google'ın koşullarına atıf içermeli.
5. Günde 100 istek 30 kişiye yetmeyeceği için gösterim yalnız detay ekranıyla sınırlanmalı ya da kullanıcı düğmeye basınca yüklenmeli.

## 8. Araştırma sırasında yapılan ve yapılmayan

- Place ID eşleştirmesi için 20 işletme bir kez Google Places aramasıyla tarandı (bu oturumdaki yerleşik arama aracıyla; NEYSEK'e ait
  bir anahtar ya da hesap kullanılmadı). Arama sonuçlarındaki puanlar ve yorumlar **projeye yazılmadı**.
- Canlı Supabase'e yazılmadı; ücretli hizmet kullanılmadı; tasarım değişmedi.
