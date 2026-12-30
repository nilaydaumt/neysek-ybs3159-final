# M57 — Alerjen araştırması (27.12.2026)

Kapsam: aktif katalogdaki **20 işletme, 530 ürün** (önceki sayı doğrulandı). Yalnız markaların Türkiye resmî kaynakları kullanıldı. Erişim engeli aşılmadı; kullanıcıya ait hiçbir bilgi aramalarda kullanılmadı. Ürün bazında döküm: `M57_urun_alerjenleri.csv`.

## Sonuç

| | Önce | Sonra |
|---|---|---|
| Doğrulanmış alerjen bilgisi olan ürün | 3 / 530 (%0,6) | **8 / 530 (%1.5)** |
| Olası alerjen (tipik içerik) | 335 | 328 |
| Bilgisi eksik | 192 | 194 |

Doğrulanmış oran düşük kaldı: Türkiye'de resmî alerjen tablosu yayımlayan tek katalog markası Baydöner çıktı. Tahmini içerikler hiçbir üründe "doğrulanmış" olarak kaydedilmedi.

## İşletme bazında

| İşletme | Toplam ürün | Doğrulanmış alerjen | Olası alerjen | Bilgisi eksik |
|---|---|---|---|---|
| Baydöner (Liman AVM) | 13 | 5 | 3 | 5 |
| Burger King (Liman AVM) | 20 | 0 | 16 | 4 |
| Bursa Kebap Evi (Liman AVM) | 14 | 0 | 10 | 4 |
| Komagene (Haydar Çavuş) | 8 | 0 | 8 | 0 |
| Kurtuluş Pide & Lahmacun & Kebap | 15 | 0 | 11 | 4 |
| Neya Street Food | 14 | 0 | 13 | 1 |
| Pasaport Pizza (Liman AVM) | 19 | 0 | 13 | 6 |
| Popeyes (Liman AVM) | 14 | 0 | 11 | 3 |
| Snack & Rice Food's | 14 | 0 | 10 | 4 |
| Tatlıses Çiğ Köfte (Liman AVM) | 11 | 0 | 9 | 2 |
| Tavada Tavuk (Liman AVM) | 12 | 0 | 7 | 5 |
| Terra Pizza (Liman AVM) | 16 | 3 | 11 | 2 |
| Arby's (Liman AVM) | 17 | 0 | 13 | 4 |
| Callia Coffee | 151 | 0 | 82 | 69 |
| Green Cafe Bandırma | 15 | 0 | 11 | 4 |
| Kumpir Box (Liman AVM) | 11 | 0 | 9 | 2 |
| Mantı Keyfi (Liman AVM) | 13 | 0 | 10 | 3 |
| Palas Kahve | 124 | 0 | 59 | 65 |
| Albatros (Albo) Cafe | 14 | 0 | 10 | 4 |
| Mado (Liman AVM) | 15 | 0 | 12 | 3 |
| **Toplam (20 işletme)** | **530** | **8** | **328** | **194** |

"Olası" = ürün adı ve kategorisine göre tipik içerikten çıkarım (her zaman "içerebilir" diye gösterilir). "Eksik" = hiçbir alerjen çıkarımı yapılamayan ürün (çoğu sade içecek: su, çay, kahve, kola).

### Doğrulanmış ürünler

- Baydöner (Liman AVM) › Tek İskender: Gluten içeren tahıllar, Süt
- Baydöner (Liman AVM) › 1,5 İskender: Gluten içeren tahıllar, Süt
- Baydöner (Liman AVM) › Yoğurt (150 g): Süt
- Baydöner (Liman AVM) › Sufle: Yumurta, Süt, Gluten içeren tahıllar, Soya, Sert kabuklu yemişler
- Baydöner (Liman AVM) › 2'li Sufle: Yumurta, Süt, Gluten içeren tahıllar, Soya, Sert kabuklu yemişler
- Terra Pizza (Liman AVM) › Margarita (Orta): Gluten içeren tahıllar, Süt
- Terra Pizza (Liman AVM) › Vejetaryen (Orta): Gluten içeren tahıllar, Süt
- Terra Pizza (Liman AVM) › Combo Menü: Gluten içeren tahıllar, Süt, Soya

## Bulunan resmî kaynaklar

| Marka | Kaynak | Durum |
|---|---|---|
| Baydöner | https://www.baydoner.com/alerjen-bilgileri (sayfadaki güncelleme tarihi 20.11.2026) | **Kullanıldı.** Sayfada adıyla geçen ve katalogda bulunan 5 ürün işlendi. Sayfada çapraz temas uyarısı yok; personelden bilgi alınması öneriliyor. |
| Terra Pizza | Markanın ürün açıklamaları ("İçindekiler … Alerjen …") | M48'de 3 ürün işlenmişti; değişmedi. Diğer boylar için ayrı satır var ama katalogdaki "Orta" boy ürünlerle birebir eşleşmeyenler kopyalanmadı. |

## Kaynağı bulunamayan işletmeler

| İşletme | Ne arandı | Sonuç |
|---|---|---|
| Burger King | Resmî site besin değerleri sayfası, "alerjen" aramaları | Türkiye için resmî alerjen tablosu bulunamadı; resmî siteye bu oturumda erişilemedi (sunucu hatası). Kıbrıs'a ait tablo var, **kullanılmadı** (farklı ülke formülü). |
| Popeyes | Resmî site, "alerjen tablosu" aramaları | Türkiye için resmî tablo bulunamadı; siteye erişilemedi. ABD'ye ait sayfalar kullanılmadı. |
| Arby's | "alerjen tablosu" aramaları | Türkiye için resmî tablo bulunamadı. ABD belgesi kullanılmadı. |
| Pasaport Pizza | "alerjen listesi", resmî site aramaları | Resmî alerjen bilgisi bulunamadı (yalnız malzeme listeleri, platform sayfalarında). |
| Mado | Resmî site ana sayfası, menü PDF'i | Sitede alerjen/içindekiler bölümü yok; menü PDF'i açılamadı. |
| Komagene | Resmî site ana sayfası ve bir ürün sayfası | Alerjen ya da içindekiler bilgisi yok. |
| Tatlıses Çiğ Köfte | "alerjen", "içindekiler" aramaları | Resmî kaynak bulunamadı. |
| Bursa Kebap Evi, Tavada Tavuk, Kumpir Box, Mantı Keyfi | Marka adıyla alerjen aramaları | Resmî kaynak bulunamadı (çıkan sonuçlar başka işletmelere ait). |
| Kurtuluş Pide, Palas Kahve, Callia Coffee, Albatros Cafe, Green Cafe, Neya Street Food, Snack & Rice Food's | — | Yerel işletmeler; yayımlanmış alerjen bilgisi yok. Tek güvenilir yol işletmenin kendi beyanı (yönetim panelindeki alerjen alanı ya da QR menüsü). |

## Kullanılmayan kaynaklar ve nedeni

- **Sipariş platformlarındaki ürün açıklamaları:** bazı markalar için alerjen cümlesi içeriyor; ancak platform verisini yeniden kullanma izni doğrulanmadığı için (mevcut yayın engeli) yeni kayıt eklenmedi.
- **Başka ülkelerin tabloları** (Burger King Kıbrıs, Arby's/Popeyes ABD): ürün formülü farklı olabilir; aktarılmadı.
- **Benzer ürünler** (ör. Tavuk Dünyası tablosu → Tavada Tavuk; paketli çiğ köfte etiketleri → Komagene/Tatlıses): farklı işletme/ürün; kopyalanmadı.

## Çelişkili kaynaklar

Çelişki saptanmadı. Baydöner sayfasında "tahin" yazıyor; susam olarak işlenecek bir ürün katalogda bulunmadığından yorum gerekmedi.

## Manuel doğrulama gerektirenler

- Baydöner: sayfada adı geçmeyen **Acılı Atom Tek İskender, Tırnak Pide** ve bütün menüler (menü = birden çok bileşen; tek bileşenin doğrulanmış olması menüyü doğrulamaz).
- Burger King, Popeyes, Arby's: restoranda bulunan alerjen bilgilendirme tablosu (sitede yayımlanmıyor).
- Kafeler (Callia Coffee, Palas Kahve): 275 ürünün 134'ünde çıkarım yok; özellikle şuruplu/sütlü içecekler ve pastane ürünleri.
- Bütün yerel işletmeler: işletme beyanı.

## 480 ₺ akşam bütçesinde profiller

| Profil | Kişisel öneride gösterilen | Alerji eşleşmesiyle elenen | Doğrulanmamış (ayrı alanda gösterilen) |
|---|---|---|---|
| Alerjisi yok | 129 | 0 | 0 |
| Gluten alerjisi | 0 | 101 | 28 |
| Süt alerjisi | 0 | 77 | 52 |
| Yumurta alerjisi | 0 | 62 | 67 |
| Birden fazla alerji (süt + yumurta + kuruyemiş) | 0 | 93 | 36 |
| Yalnız acı sevmiyor | 129 | 0 | 0 |
| Yalnız soğan sevmiyor | 129 | 0 | 0 |

"Doğrulanmamış" sütunundaki yemekler ana sayfada **"Bütçene uygun diğer yemekler"** başlığı altında, ve her kartta "İçeriği doğrula" etiketiyle doğrudan gösterilir (M57.2: ayrı açıklama satırı kaldırıldı). Bilinen ya da olası eşleşmesi olanlar bu alanda da yer almaz.

## M57.2 notu: resmî liste ve çapraz temas

Resmî listede bir alerjenin yazmaması, çapraz temas olmadığı anlamına gelmez. Bulunan kaynakların hiçbiri listede yazmayan alerjenler için çapraz temas beyanı içermiyor; bu yüzden resmî listeli 8 ürün de, listesinde bulunmayan bir alerjen soran kullanıcıya "İçeriği doğrula" ile ve ayrı alanda gösterilir. Bir kaynak bunu açıkça beyan ederse `crossContactCovered` alanı işaretlenir ve etiket kalkar.

## Yeniden üretme

    node --import tsx --import ./tests/register-assets.mjs scripts/alerjen-rapor.ts --yaz
