# M26.1 · Gerçek fiyatların ve menülerin entegrasyonu

Tarih: 14.12.2026 · Dayanak: `docs/M26_GERCEK_FIYAT_RAPORU.md` ve `data-review/m26/` (araştırma baştan tekrarlanmadı; yalnız şube/adres
teyitleri ve kaynağı bulunamayan 7 işletme için ek tarama yapıldı).

**Canlı Supabase'e yazılmadı.** Bütün değişiklikler yerel katmanda (`server/data/estimated-menus.json`) ve uygulama kodundadır.
Yedek: `Downloads\neysek-app-0.7\yedek-m26-1\m26-1-oncesi.zip` (değişen 27 dosyanın önceki hâli) ve
`data-review/m26-1/estimated-menus.m26-oncesi.json`.

## 1. Gerçek fiyat oranı

| | Önce (M26) | Sonra (M26.1) |
|---|---|---|
| Aktif ürün | 529 | 530 |
| Doğrulanmış **restoran içi** fiyat | 275 (%52,0) | **282 (%53,2)** |
| Doğrulanmış **paket servis** fiyatı | 0 | **89 (%16,8)** |
| Gerçek kaynaklı toplam | 275 (%52,0) | **371 (%70,0)** |
| Tahmini fiyat | 254 | 159 |

Aktif ürün sayısı 529 → 530: Neya (13 → 14) ve Snack & Rice (14 → 14) örnek menüleri gerçek ürünlerle değişti.

| İşletme | Restoran içi | Paket servis | Tahmini | Not |
|---|---|---|---|---|
| Palas Kahve | 124 | – | – | değişmedi (fiyatlar güncel) |
| Callia Coffee | 151 | – | – | değişmedi (fiyatlar güncel) |
| Albatros (Albo) Cafe | 7 | – | 7 | resmî site menüsü |
| Burger King (Liman AVM) | – | 20 | 0 | Tıkla Gelsin şube sayfası |
| Arby's (Liman AVM) | – | 16 | 1 | Tıkla Gelsin şube sayfası |
| Popeyes (Liman AVM) | – | 11 | 3 | Tıkla Gelsin şube sayfası |
| Mado (Liman AVM) | – | 12 | 3 | şube resmî listeyle teyit edildi |
| Komagene (Haydar Çavuş) | – | 2 | 6 | şube resmî listeyle teyit edildi |
| Neya Street Food | – | 14 | 0 | gerçek menüden yeni katalog |
| Snack & Rice Food's | – | 14 | 0 | gerçek menüden yeni katalog |
| Baydöner (Liman AVM) | – | – | 13 | şube resmen teyit edilemedi → tahmini kaldı (11 tahmin iyileştirildi) |
| Pasaport Pizza (Liman AVM) | – | – | 19 | şube resmen teyit edilemedi → tahmini kaldı (15 tahmin iyileştirildi) |
| Terra Pizza (Liman AVM) | – | – | 16 | yalnız marka geneli fiyat → tahmini kaldı (14 tahmin iyileştirildi) |
| Kurtuluş Pide, Green Cafe, Bursa Kebap Evi, Tavada Tavuk, Mantı Keyfi, Kumpir Box, Tatlıses | – | – | 91 | gerçek fiyat bulunamadı; tahminler aynen korundu |

Ürün bazında tam liste: `data-review/m26-1/URUN_DURUMU.csv` (durum, fiyat türü, yeni/önceki fiyat, kaynak, kontrol tarihi).

## 2. Şube ve adres teyitleri

| İşletme | Sonuç | Dayanak |
|---|---|---|
| Mado | **Teyit edildi** | mado.com.tr şube listesi: Bandırma'da iki şube — "Bandırma Liman AVM Mado · 17 Eylül Mah. Gönen Cad. No:2/1" ve Paşakent Mah. Migros Yemek sayfası "Bandırma (17 Eylül Mah.)"; o mahalledeki tek Mado Liman AVM. |
| Komagene | **Teyit edildi** (şube) | komagene.com.tr şube seçicisi: Bandırma'da 7 şube; Haydar Çavuş Mah.'de tek şube ("Bandırma Çarşı · İsmet İnönü Cad. 27"). |
| Baydöner | **Teyit edilemedi** | baydoner.com restoran sayfası yalnız harita gösteriyor, şube listesi okunamadı. Liman AVM'nin kendi sitesi Baydöner'i kiracı olarak listeliyor ve Migros Yemek'te Bandırma'da tek Baydöner (17 Eylül Mah.) var; bu güçlü ama resmî teyit değil. |
| Pasaport Pizza | **Teyit edilemedi** | pasaportpizza.com.tr HTTP 500 veriyor. Durum Baydöner ile aynı. |

- Kural gereği Baydöner ve Pasaport Pizza fiyatları **kesin fiyat olarak uygulanmadı**. Tahminler, aynı sayfalardaki tutarlara
  (5 TL'ye yuvarlanarak) çekildi ve **≈ tahmini** olarak kaldı. Örn. Pasaport Margarita (Büyük) 810 → ≈ 480 TL.
- **Komagene adres farkı:** NEYSEK kaydı "İsmet İnönü Caddesi 15" (OpenStreetMap), resmî site "İsmet İnönü Cad. 27". Mahalle ve cadde aynı;
  kapı numarası yerinde görülmeden kesinleşmez. Adres değiştirilmedi; onaylarsanız uygulanacak SQL hazır (bkz. §8).
- Liman AVM adresi resmî kaynaklarda "17 Eylül Mah. Gönen (Yolu) Cad. No:2/1" olarak geçiyor; NEYSEK kayıtlarında "Atatürk Caddesi 150"
  yazıyor. Fiyatla ilgili değil; ayrıca teyit edilmesi önerilir (değiştirilmedi).

## 3. Elle teyit bekleyen 13 olası eşleşme

| Ürün | Karar | Gerekçe |
|---|---|---|
| Arby's · Ayran (Büyük) → Ayran (30 cl) 50 TL | Kabul | Şubede yalnız 20 cl ve 30 cl var; büyük boy 30 cl. |
| Mado · Izgara Kasap Köfte → Kasap Köfte 1.060 TL | Kabul | Aynı ana yemek; diğerleri püreli/beğendili/yoğurtlu çeşitleri. |
| Mado · Ayran (30 cl) → Ayran 130 TL | Kabul | Tek ayran ürünü; fiyat da aynı. |
| Baydöner · 1,5 İskender → Bir Buçuk İskender (100 g) | Kabul (tahmini olarak) | Tek–bir buçuk farkı iki kaynakta da 170 TL. Şube teyitsiz olduğu için ≈ kaldı. |
| Baydöner · Tek İskender & Turşu Menü | Ret | Kaynaktaki karşılığı "Migros Yemek Özel Menü"; platforma özel ürün normal menüyle karıştırılmadı. |
| Komagene · Yeşil Joker, Kırmızı Joker Porsiyon | Ret | Resmî kampanya sayfaları içerik göstermiyor; hangi porsiyona karşılık geldiği doğrulanamadı. |
| Komagene · Doritoslu Tako Menü (2'li) | Ret | "Tako Menü 1" içeriği doğrulanamadı. |
| Terra · Süper Sucuklu | Ret | Kaynaktaki ad "Sweet Chili Süper Sucuklu"; farklı ürün olabilir. |
| Neya (2), Snack & Rice (3) | Geçersiz | Örnek ürünler gerçek menüyle değiştirildi. |

Reddedilenler tahmini fiyatıyla duruyor.

## 4. Kampanya ve kaynak koşulları

- Platformlarda indirimli/üstü çizili görünen tutarlar kullanılmadı; her yerde normal (liste) fiyat yazıldı. "Tıkla Gelsin Özel" ve
  "Migros Yemek Özel" menüleri eklenmedi.
- **Yeniden kullanım koşulları:** Tıkla Gelsin ana sayfasında kullanım koşulları bağlantısı yok (yalnız KVKK/çerez metinleri);
  Migros'un kullanım koşulları sayfası metin olarak okunamadı. Yani fiyatların üçüncü taraflarca yeniden yayımlanmasına **açık izin de
  açık yasak da doğrulanamadı**. Alınan önlemler: yalnız ürün adı ve fiyat (olgu) alındı; açıklama metinleri, görseller ve yorumlar
  kopyalanmadı; her fiyatın kaynak bağlantısı ve kontrol tarihi saklanıyor; otomatik çekim kurulmadı. Uygulama yayına açılmadan önce
  TAB Gıda (Tıkla Gelsin) ve Migros Yemek'ten ya da doğrudan işletmelerden yazılı izin alınması önerilir. Bu, sizin kararınıza bırakılan
  bir risktir; daha önce projede "sipariş platformu fiyatları izinsiz aktarılmaz" ilkesi vardı ve bu aşamada talimatınızla esnetildi.

## 5. Fiyat gösterimi

Veri katmanında üç tür ayrıdır (ürün bazında):

| Tür | Veri | Arayüz |
|---|---|---|
| Doğrulanmış restoran içi | `priceKind: 'dine_in'` (ya da doğrulanmış katalog) + kaynak + `verifiedAt` | işaretsiz |
| Doğrulanmış paket servis | `priceKind: 'delivery'` + kaynak + `verifiedAt` | karışık listelerde tutarın önünde küçük **P** |
| Tahmini | `priceEstimated: true`, `verifiedAt: null` | **≈** (değişmedi) |

- **Menü başlığı** (tek kısa satır): "Paket servis fiyatları · kontrol 14.12.2026", gerekiyorsa "· ≈ işaretliler tahmini";
  Albatros'ta "İşletme menüsü fiyatları · kontrol 14.12.2026 · ≈ işaretliler tahmini".
- **Menünün altında tek cümle:** "Fiyatlar şubenin çevrim içi sipariş menüsünden alındı (paket servis fiyatı). Restoran içi fiyatlar farklı olabilir."
- **Karışık listeler** (ana sayfa önerileri, arama, Keşfet, favoriler, Yemek Asistanı): paket servis fiyatı küçük "P" ile, anlamı bölümde
  bir kez yazılır. Ürün başına kutucuk ya da büyük etiket eklenmedi.
- **Yemek Asistanı** (kural tabanlı; değişmedi): gerekçeye "paket servis fiyatı" yazar, yanıt ve notlarda restoran içi fiyatın farklı
  olabileceğini belirtir. Paket servis fiyatlı ürün "tahmini" ya da "örnek menü" diye sunulmaz.
- **Plan:** ürün plana fiyat türüyle eklenir ("paket servis fiyatı").
- "Kaynak ve doğrulama bilgileri" bölümü fiyat kaynağını, türünü ve kontrol tarihini gösterir.

## 6. Neya Street Food ve Snack & Rice Food's

Örnek menüler gerçek menüyle uyuşmuyordu (Neya'da "Klasik Burger" yok; Snack & Rice'ta okunan menüde pilav ürünü yok). İki işletme
artık şubenin gerçek menüsünden seçilen ürünlerle listeleniyor (Migros Yemek şube sayfası; paket servis fiyatı).

- **Neya (14):** 6 burger, 2 menü, Tenders, 6'lı Soğan Halkası, Kajunlu Patates, 2 ayran, Coca-Cola. 50–870 TL.
- **Snack & Rice (14):** 4 makarna + mega boyları, 6 içecek. 40–535 TL.
- **Alınmayanlar (uygun görsel yok ya da içerik belirsiz):** Hotdog Amerikan, Mozarella Stick, Popcorn Karides, Tiftik Dana Kaburga Burger,
  Cheddarlı Patates, Neya Bowl, Çıtır Tavuklu Makarna Bowl; Köri / Pesto / Barbekü soslu makarnalar. Uygun görsel sağlanırsa eklenebilir.
- Her aktif ürünün kütüphanede içeriğine uyan bir görseli var (tavuklu burger → tavuk burger görseli, kremalı makarna → kremalı makarna
  görseli vb.); testle denetleniyor. Yeni görsel dosyası eklenmedi.
- Eski 27 örnek ürün **silinmedi**: `estimated-menus.json` içinde `replaced` alanında duruyor, aktif değil. Geçmiş harcamalar ve plan
  kalemleri adını ve tutarını kendi kaydında tuttuğu için etkilenmez (testle doğrulandı).
- Not: platform fiyatları yüksek (ör. Neya Burger 770 TL). Bunlar gerçek paket servis fiyatlarıdır; salon fiyatı daha düşük olabilir.
  Bu iki işletme bütçeye uygun önerilerde eskisinden daha az çıkacaktır.

## 7. Kaynağı bulunamayan 7 işletme

Kurtuluş Pide, Green Cafe, Bursa Kebap Evi, Tavada Tavuk, Mantı Keyfi, Kumpir Box, Tatlıses Çiğ Köfte için üç ek web araması
yapıldı (işletme adı + Bandırma + menü/fiyat). Bandırma şubesine ait fiyatlı bir sayfa, tarihli menü fotoğrafı ya da resmî paylaşım
çıkmadı; sonuçlar başka şehir şubelerine (ör. Bursa Kebap Evi Avcılar/Urla/Karşıyaka) aitti ve kullanılmadı. Köfte Sözlük, Gitmeden
Bi Bak ve Restoran Fiyatı'ndan bu işletmelere ait sonuç gelmedi; **bu siteler tek tek gezilmedi**, Instagram ve Google Haritalar
fotoğrafları da giriş/otomasyon kısıtı nedeniyle taranmadı. Yani "kaynak yok" değil, "erişilebilir kaynak bulunamadı" demektir.
**Mevcut tahmini fiyatlar aynen korundu; yeni fiyat üretilmedi.** En sağlıklı yol yerinde menü fotoğrafıdır.

## 8. Canlı Supabase

Fiyat güncellemeleri için **canlı veritabanında değişiklik gerekmiyor**: güncellenen bütün ürünler sunucunun yerel katmanından okunur;
canlıdaki 279 ürün ve fiyat kaydı (Palas, Callia) güncel ve dokunulmadı. Hazırlanan tek SQL isteğe bağlıdır ve fiyatla ilgili değildir:
`data-review/m26-1/canli-onay-bekleyen.sql` (Komagene kapı numarası 15 → 27). **Uygulanmadı; onayınızı bekliyor.**

## 9. Pasifleştirilmesi önerilen ürünler (uygulanmadı — karar sizde)

Şubenin okunan gerçek menüsünde bulunmayan, hâlâ tahmini duran ürünler:

- Arby's: Akdeniz Salata
- Popeyes: Smoky XL Sandviç Menü, 3 Kalp Mini Burger Menü, 4 Parça Tavuk Menü
- Mado: Maraş Peynirli Su Böreği (Porsiyon), Köy Tavuklu Pilav, Mado Mantı
- Komagene: Çiğ Köfte Şişi, Parti Boy Çiğ Köfte (500 g), Parti Boy Çiğ Köfte (1000 g)

Salon menüsünde bulunup paket serviste olmayabilirler; bu yüzden onaysız kaldırılmadı.

## 10. Bütçe ve asistan entegrasyonu

| Alan | Durum | Nasıl doğrulandı |
|---|---|---|
| Restoran menüleri | yeni fiyat + tür başlığı | tarayıcı testi (Burger King, Arby's, Albatros, Neya, Snack & Rice, Pasaport, Palas) |
| Yemek Asistanı | yeni fiyat, "paket servis fiyatı" gerekçesi ve notu | sunucu testi + tarayıcı testi |
| Planım | yeni eklemeler türüyle; eski kayıt değişmez, güncel fiyat bildirilir | tarayıcı testi |
| Favoriler | P işareti + tek açıklama | tarayıcı testi |
| Arama | P işareti + tek açıklama; doğrulanmış restoran içi fiyat işaretsiz | tarayıcı testi |
| Bütçeye uygun öneriler | katalogdaki yeni fiyat kullanılır; kart "paket servis fiyatıyla" der | birim testi (katalog dönüşümü) + mevcut öneri testleri |

- **Geçmiş harcamalar geriye dönük değişmez** (tutar harcama kaydında saklı). Testte 445 TL'lik eski kayıt 445 TL olarak kaldı.
- **Mevcut plan kalemleri sessizce değişmez.** Planım'da kalemin altında tek satır çıkar: "Menüdeki güncel fiyat 465 ₺ (paket servis) ·
  kaydın değiştirilmedi". (Bu bildirim öğün ayrıntısında zaten vardı; Planım kartına bu aşamada eklendi.)

## 11. Korunanlar

M20–M25 revizyonları, M23 çiğ köfte görselleri, pasif dört ürün, giriş ekranı, ana sayfa ve marka tasarımı, Expo Go altyapısı ve kural
tabanlı asistan değişmedi. Yeni yapay zekâ entegrasyonu, ücretli API ya da otomatik fiyat çekimi eklenmedi. **Sunum modunun örnek menü
katmanı (`fixtures/sunum/menuler-ek.json`) bilerek değiştirilmedi**; sunum modunda eski tahmini fiyatlar görünür (mod ayrımı korunuyor).
İsterseniz aynı fiyatlar sunum katmanına da ayrı bir adımda işlenebilir.

## 12. Değişen dosyalar

- Veri: `server/data/estimated-menus.json`
- Sunucu: `server/src/providers/estimated.ts`, `server/src/assistant/engine.ts`, `server/src/assistant/dialog.ts`
- Arayüz: `src/data/providers/types.ts`, `src/domain/types.ts`, `src/components/common.tsx`, `src/components/cards.tsx`,
  `src/features/catalog/loadCatalog.ts`, `src/lib/search.ts`, `src/features/search/searchIndex.ts`, `src/features/search/SearchScreen.tsx`,
  `src/features/venues/VenueDetail.tsx`, `src/features/mealplan/MealPlan.tsx`, `src/screens/Home.tsx`, `Discover.tsx`, `Assistant.tsx`,
  `Profile.tsx`, `Planner.tsx`, `src/styles/theme.css`
- Testler: `server/tests/estimated.test.ts`, `server/tests/assistant-dialog.test.ts`, `tests/real-catalog.test.ts`,
  `e2e/m26-1.spec.ts` (yeni), `e2e/revizyon-733.spec.ts`, `e2e/mobil-revizyon.spec.ts`
- Kayıt: `data-review/m26-1/` (uygula.mjs, listele.mjs, degisiklikler.json, URUN_DURUMU.csv, ozet.json, canli-onay-bekleyen.sql,
  estimated-menus.m26-oncesi.json)

**Güncellenen eski testler (gevşetilmedi, yeni veriye göre yeniden yazıldı):** "her tahmini ürün verifiedAt taşımaz" kuralı artık
"her ürün ya tahmini ya da türü, kaynağı ve kontrol tarihi olan gerçek fiyattır" biçiminde denetleniyor; Burger King'i tahmini marka
menüsü örneği olarak kullanan üç tarayıcı testi ve iki asistan testi aynı beklentiyle Terra Pizza / Kurtuluş Pide'ye taşındı; Terra
"Combo Menü" beklenen tutarı 180 → 305 TL oldu. Referans ekran görüntüleri yeniden üretilmedi.

## 13. Geri alma

`data-review/m26-1/estimated-menus.m26-oncesi.json` dosyasını `server/data/estimated-menus.json` üzerine kopyalamak fiyatları ve
menüleri M26 öncesine döndürür (kod, eski dosyayla da çalışır: işaretsiz veride bütün ürünler tahmini sayılır).
