# M26.2 · Fiyat entegrasyonu kapanış kontrolü

Tarih: 15.12.2026 · `node data-review/m26-2/kapanis.mjs` çıktısıdır.

| Tür | Ürün |
|---|---|
| Doğrulanmış restoran içi | 282 |
| Doğrulanmış paket servis | 89 |
| **Gerçek kaynaklı toplam** | **371** |
| Tahmini | 159 |
| Aktif ürün | 530 |

**Sonuç: sorun yok.**

Yapılan denetimler: her gerçek fiyat ham kaynak kaydındaki normal (kampanyasız) fiyatla birebir aynı mı; türü, kaynak bağlantısı ve kontrol tarihi var mı; restoran içi işareti yalnız işletmenin kendi menüsünde mi; tahmini üründe kontrol tarihi/tür yok mu; iyileştirilen tahminler kaynağın 5 TL'ye yuvarlanmış hâli mi; Neya ve Snack & Rice'ta tahmini ürün yok ve eski örnek ürünler dosyada mı; pasif dört ürün sayım dışı mı.

**Sınır:** bu denetim kayıtların iç tutarlılığını ve 14.12.2026 günü okunan ham kaynak satırlarıyla uyumunu doğrular. Kaynak siteler bugün yeniden okunmadı; 14.12.2026'dan sonraki fiyat değişiklikleri bu kontrolün dışındadır.

| İşletme | Restoran içi | Paket servis | Tahmini | Denetim |
|---|---|---|---|---|
| Palas Kahve | 124 | 0 | 0 | resmî menüyle aynı (M26: fark 0) |
| Callia Coffee | 151 | 0 | 0 | resmî menüyle aynı (M26: fark 0) |
| Burger King (Liman AVM) | 0 | 20 | 0 | 20 ürün ham kaynak kaydıyla yeniden karşılaştırıldı |
| Popeyes (Liman AVM) | 0 | 11 | 3 | 11 ürün ham kaynak kaydıyla yeniden karşılaştırıldı |
| Arby's (Liman AVM) | 0 | 16 | 1 | 16 ürün ham kaynak kaydıyla yeniden karşılaştırıldı |
| Baydöner (Liman AVM) | 0 | 0 | 13 | 11 ürün ham kaynak kaydıyla yeniden karşılaştırıldı |
| Pasaport Pizza (Liman AVM) | 0 | 0 | 19 | 15 ürün ham kaynak kaydıyla yeniden karşılaştırıldı |
| Komagene (Haydar Çavuş) | 0 | 2 | 6 | 2 ürün ham kaynak kaydıyla yeniden karşılaştırıldı |
| Terra Pizza (Liman AVM) | 0 | 0 | 16 | 14 ürün ham kaynak kaydıyla yeniden karşılaştırıldı |
| Tatlıses Çiğ Köfte (Liman AVM) | 0 | 0 | 11 | kaynak yok; tahmin korunuyor |
| Mado (Liman AVM) | 0 | 12 | 3 | 12 ürün ham kaynak kaydıyla yeniden karşılaştırıldı |
| Bursa Kebap Evi (Liman AVM) | 0 | 0 | 14 | kaynak yok; tahmin korunuyor |
| Tavada Tavuk (Liman AVM) | 0 | 0 | 12 | kaynak yok; tahmin korunuyor |
| Mantı Keyfi (Liman AVM) | 0 | 0 | 13 | kaynak yok; tahmin korunuyor |
| Kumpir Box (Liman AVM) | 0 | 0 | 11 | kaynak yok; tahmin korunuyor |
| Kurtuluş Pide & Lahmacun & Kebap | 0 | 0 | 15 | kaynak yok; tahmin korunuyor |
| Neya Street Food | 0 | 14 | 0 | 14 ürün ham kaynak kaydıyla yeniden karşılaştırıldı |
| Snack & Rice Food's | 0 | 14 | 0 | 14 ürün ham kaynak kaydıyla yeniden karşılaştırıldı |
| Green Cafe Bandırma | 0 | 0 | 15 | kaynak yok; tahmin korunuyor |
| Albatros (Albo) Cafe | 7 | 0 | 7 | 7 ürün ham kaynak kaydıyla yeniden karşılaştırıldı |

## Tahmini kalan, kaynağa dayanan menüler

- **Baydöner (Liman AVM)** — kaynak: Migros Yemek — Baydöner, Bandırma (17 Eylül Mah.) (https://www.migros.com.tr/yemek/baydoner-iskender-bandirma-17-eylul-mah-st-1e41e). 13 üründen 11'inin tahmini, Migros Yemek "Baydöner, Bandırma (17 Eylül Mah.)" sayfasında 14.12.2026 günü okunan paket servis fiyatına (5 TL'ye yuvarlanarak) dayanır; diğerleri önceki tahminiyle durur. Belirsizlikler: sayfa Liman AVM adını yazmıyor ve markanın şube listesi okunamadı (şube resmen teyitsiz); paket servis fiyatı restoran içi fiyattan farklı olabilir; kaynak fiyat tarihi vermiyor.
- **Pasaport Pizza (Liman AVM)** — kaynak: Migros Yemek — Pasaport Pizza, Bandırma (17 Eylül Mah.) (https://www.migros.com.tr/yemek/pasaport-pizza-bandirma-17-eylul-mah-st-1c91c). 19 üründen 15'inin tahmini, Migros Yemek "Pasaport Pizza, Bandırma (17 Eylül Mah.)" sayfasında 14.12.2026 günü okunan paket servis fiyatına (5 TL'ye yuvarlanarak) dayanır; diğerleri önceki tahminiyle durur. Belirsizlikler: sayfa Liman AVM adını yazmıyor ve markanın sitesi açılmadı (şube resmen teyitsiz); paket servis fiyatı restoran içi fiyattan farklı olabilir; kaynak fiyat tarihi vermiyor.
- **Terra Pizza (Liman AVM)** — kaynak: Terra Pizza resmî sitesi — şubesiz marka fiyatları (https://www.terrapizza.com.tr/tum-urunler). 16 üründen 14'ünün tahmini, markanın resmî sitesinde 14.12.2026 günü okunan ŞUBESİZ genel çevrim içi fiyata dayanır; diğerleri önceki tahminiyle durur. Belirsizlikler: site fiyatların lokasyona göre değişebileceğini yazıyor ve restoran listesinde Bandırma bulunamadı; Bandırma şubesinin fiyatı ve ürünlerin şubede bulunup bulunmadığı doğrulanmadı.
