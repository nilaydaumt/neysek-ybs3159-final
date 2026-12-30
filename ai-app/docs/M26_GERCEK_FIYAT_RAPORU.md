# M26 · Gerçek QR menü ve fiyat araştırması raporu

Tarih: 14.12.2026 · Kapsam: NEYSEK'teki **20 aktif işletmenin tamamı**, **529 aktif ürün**.

Bu aşamada **hiçbir fiyat, ürün, görsel, uygulama kodu ya da canlı veritabanı kaydı değiştirilmedi**. Çıktılar yalnız rapor ve karşılaştırma dosyalarıdır. M20–M25 ve M23 çalışmaları olduğu gibi duruyor; pasif ürünler (Matea, Compana, Arby's Fırsat Menü, Komagene Bi' Çift Tatlı Menü) ve Kent Lokantası yeniden eklenmedi.

## Özet

| Ölçüt | Değer |
|---|---|
| Fiyat kaynağına ulaşılan işletme | 13 / 20 |
| Bandırma şubesine ait kaynak (düzey 1–4) | 12 işletme |
| Yalnız marka geneli kaynak (düzey 5) | 1 işletme (Terra Pizza) |
| Kaynağına ulaşılamayan (düzey 6) | 7 işletme |
| Okunan fiyatlı satır (GERCEK_FIYATLAR.csv) | 1000 |
| Doğrulanmış ürünlerde fiyat güncelliği | 275 / 275 ürün resmî menüyle aynı (fark: 0) |
| Tahmini ürünlerde şube kaynağıyla kesin eşleşen | 90 ürün (7 restoran içi, 83 paket servis fiyatı) |
| Olası eşleşme (elle teyit gerekir) | 13 ürün |
| Yalnız marka geneli fiyatı bulunan | 15 ürün (gerçek sayılmaz) |
| Yeni ürün adayı (YENI_URUN_ADAYLARI.csv) | 553 |

## Gerçek fiyat oranı (önce / sonra — potansiyel)

| Durum | Gerçek kaynaklı fiyat | Oran |
|---|---|---|
| Bugün (yalnız Palas + Callia) | 275 / 529 | 52,0 % |
| Yalnız restoran içi resmî menüler eklenirse (Albatros) | 282 / 529 | 53,3 % |
| Şube kaynaklı tüm kesin eşleşmeler eklenirse (paket servis fiyatları etiketli) | 365 / 529 | 69,0 % |
| Olası eşleşmeler de elle teyit edilirse (üst sınır) | 378 / 529 | 71,5 % |

Bu oranlar **potansiyeldir**; onayınız olmadan hiçbir fiyat uygulanmadı. Paket servis / platform fiyatları salon fiyatından farklı olabilir; "restoran içi kesin fiyat" olarak gösterilmemelidir. 151 ürün her durumda tahmini kalır.

## İşletme bazında sonuç

| İşletme | Gerçek QR / işletme menüsü | Doğru Bandırma şubesi | Düzey | Fiyat türü | Okunan fiyat | Güncellenebilir (kesin) | Elle teyit | Tahmini kalan | Otomatik güncelleme |
|---|---|---|---|---|---|---|---|---|---|
| Palas Kahve | evet | evet | 2 | restoran içi | 125 | 0 (zaten gerçek; 124 güncel) | 0 | 0 | Uygun (izin alınarak) |
| Callia Coffee | evet | evet | 2 | restoran içi | 198 | 0 (zaten gerçek; 151 güncel) | 0 | 0 | Uygun (izin alınarak) |
| Komagene (Haydar Çavuş) | hayır | evet | 4 | paket servis | 52 | 2 | 3 | 6 | Önerilmez |
| Kurtuluş Pide & Lahmacun & Kebap | hayır | — | 6 | — | 0 | 0 | 0 | 15 | mümkün değil |
| Albatros (Albo) Cafe | kısmen | evet | 2 | restoran içi | 111 | 7 | 0 | 7 | Kısmen |
| Neya Street Food | hayır | evet | 4 | paket servis | 28 | 0 | 2 | 13 | Önerilmez |
| Snack & Rice Food's | hayır | evet | 4 | paket servis | 29 | 0 | 3 | 14 | Önerilmez |
| Green Cafe Bandırma | hayır | — | 6 | — | 0 | 0 | 0 | 15 | mümkün değil |
| Burger King (Liman AVM) | hayır | evet | 2 | paket servis / çevrim içi sipariş | 106 | 20 | 0 | 0 | Teknik olarak mümkün, izin belirsiz |
| Baydöner (Liman AVM) | hayır | kısmen | 4 | paket servis | 39 | 10 | 2 | 3 | Önerilmez |
| Bursa Kebap Evi (Liman AVM) | hayır | — | 6 | — | 0 | 0 | 0 | 14 | mümkün değil |
| Arby's (Liman AVM) | hayır | evet | 2 | paket servis / çevrim içi sipariş | 106 | 15 | 1 | 2 | Teknik olarak mümkün, izin belirsiz |
| Popeyes (Liman AVM) | hayır | evet | 2 | paket servis / çevrim içi sipariş | 71 | 11 | 0 | 3 | Teknik olarak mümkün, izin belirsiz |
| Tavada Tavuk (Liman AVM) | hayır | — | 6 | — | 0 | 0 | 0 | 12 | mümkün değil |
| Pasaport Pizza (Liman AVM) | hayır | kısmen | 4 | paket servis | 42 | 15 | 0 | 4 | Önerilmez |
| Terra Pizza (Liman AVM) | hayır | hayır | 5 | marka geneli çevrim içi fiyat | 53 | 0 (marka geneli) | — | 16 | Anlamsız |
| Mantı Keyfi (Liman AVM) | hayır | — | 6 | — | 0 | 0 | 0 | 13 | mümkün değil |
| Kumpir Box (Liman AVM) | hayır | — | 6 | — | 0 | 0 | 0 | 11 | mümkün değil |
| Tatlıses Çiğ Köfte (Liman AVM) | hayır | — | 6 | — | 0 | 0 | 0 | 11 | mümkün değil |
| Mado (Liman AVM) | hayır | kısmen | 4 | paket servis | 40 | 10 | 2 | 5 | Önerilmez |

Kaynak bağlantıları ve ayrıntılar: `data-review/m26/ISLETME_KAYNAKLARI.md`.

## Öne çıkan bulgular

- **Palas Kahve ve Callia Coffee fiyatları güncel.** Resmî menülerle 275 ürünün tamamı karşılaştırıldı; fiyat farkı yok. Palas'ın sitesi "Fiyat Değişim Tarihi: 15.11.2026" yazıyor; Callia tarih vermiyor.
- **Liman AVM'deki Burger King, Arby's ve Popeyes** için markanın kendi sipariş platformunda tam şube sayfası bulundu. NEYSEK tahminleri çoğunlukla düşük kalmış (ör. Arby's Beef'n Cheddar Menü 350 → 480 TL, Popeyes Popchicken Menü 300 → 360 TL, Burger King Whopper Menü 445 → 465 TL). Bunlar paket servis fiyatıdır.
- **Baydöner, Mado, Pasaport Pizza** için Migros Yemek'te "Bandırma (17 Eylül Mah.)" şube sayfaları okundu. Mahalle Liman AVM ile aynı; sayfalar AVM adını yazmadığı için şube eşleşmesi "kısmen" işaretlendi. Pasaport Pizza'da NEYSEK tahminleri gerçeğin belirgin üstünde (ör. Margarita Büyük 810 → 480 TL).
- **Albatros (Albo) Cafe** resmî sitesinden 111 fiyat okundu; 14 örnek ürünün 7'si gerçek menüde aynı adla var. Kahvaltı fiyatları sitede yok; yemek sayfası bot doğrulamasına takıldı.
- **Neya Street Food ve Snack & Rice Food's:** örnek menüler gerçek menüyle örtüşmüyor (Neya'da "Klasik Burger" yok, "Neya Burger / Trüf Burger" var; Snack & Rice'ta platformda pilav ürünü görünmedi, makarna var). Gerçek ürünler aday listesinde. Platform fiyatları yüksek göründü (ör. Neya Burger 770 TL); salon fiyatı olarak kullanılmamalı.
- **Komagene (Haydar Çavuş):** Migros Yemek şube sayfasında Çiğ Köfte Dürüm 120 TL (NEYSEK ile aynı), Mega Dürüm Menü 170 TL (NEYSEK 250). Resmî sitede fiyat şube ve teslimat türüne göre değişiyor. Resmî sitede şube adresi "İsmet İnönü Cad. 27", NEYSEK kaydında "15" — kapı numarası teyit edilmeli.
- **Terra Pizza:** yalnız marka geneli fiyat bulundu; NEYSEK tahminleri bunun çok altında (orta boy pizzalar 270–300 → 475–515 TL). Bandırma fiyatı değildir; gerçek fiyat olarak işaretlenemez.
- **7 işletme** (Kurtuluş Pide, Green Cafe, Bursa Kebap Evi, Tavada Tavuk, Mantı Keyfi, Kumpir Box, Tatlıses Çiğ Köfte) için erişilebilir fiyat kaynağı bulunamadı; 91 ürün tahmini kalır.

## Kampanya ve fiyat türü ayrımı

- Platformlarda üstü çizili/indirimli görünen fiyatlar `kampanyali_fiyat_tl` sütununa ayrı yazıldı; `gercek_fiyat_tl` her zaman normal (liste) fiyattır.
- "Migros Yemek Özel", "Tıkla Gelsin Özel" gibi platforma özel menüler NEYSEK ürünleriyle eşleştirilmedi (tek istisna Baydöner "İskender & Turşu Menü": olası eşleşme, elle teyit).
- Hiçbir ürüne tahmin gerçek fiyat olarak yazılmadı; başka şehir şubesinin fiyatı kullanılmadı.

## Ücretsiz otomatik fiyat güncelleme değerlendirmesi

| Kaynak | Herkese açık | Otomatik kullanım izni | Ücret | Biçim | Önerilen sıklık | Sonuç |
|---|---|---|---|---|---|---|
| palaskahve.com | evet, giriş yok | belirtilmemiş → işletmeden onay alınmalı | ücretsiz | tek sayfa HTML | günde 1 | uygun |
| calliacoffee.com/menu | evet, giriş yok | belirtilmemiş → işletmeden onay alınmalı | ücretsiz | tek sayfa HTML | günde 1 | uygun |
| albocafe.com | kısmen (bazı sayfalar bot doğrulamalı) | belirtilmemiş | ücretsiz | HTML | haftada 1, yalnız açık sayfalar | kısmen |
| tiklagelsin.com şube sayfaları | evet, giriş yok | açık izin yok; belgelenmiş açık veri uç noktası yok | ücretsiz | istemci tarafında çizilen sayfa | — | otomasyon önerilmez; ayda 1 elle |
| Migros Yemek şube sayfaları | evet, giriş yok | açık izin yok | ücretsiz | istemci tarafında çizilen sayfa | — | otomasyon önerilmez; ayda 1 elle |
| Yemeksepeti, Getir Yemek | otomatik erişim reddediliyor | hayır | — | — | — | kullanılmaz |

Ücretli API ya da hizmet gerekmiyor ve önerilmiyor.

### Bilgisayar açıkken çalışan denetleyici nasıl kurulur (KURULMADI — yalnız tasarım)

1. **Kapsam:** yalnız işletmenin kendi sitesi olan ve izni alınan kaynaklar (Palas, Callia; onay verirse Albatros).
2. **Çalışma:** mevcut Node sunucusuna dokunmadan ayrı bir betik (`scripts/fiyat-denetle.mjs`), Windows Görev Zamanlayıcı ile günde 1 kez ya da `NEYSEK_BASLAT.bat` açılışında çalışır. Ek kütüphane, anahtar ya da ücret gerekmez.
3. **Nezaket:** kaynak başına günde en fazla 1 istek, tanımlayıcı User-Agent, robots.txt denetimi, 15 sn zaman aşımı, başarısızlıkta ertesi güne kadar yeniden deneme yok.
4. **Güvenli karşılaştırma:** sayfa `data-review/m26/uret.mjs` ile aynı ad eşleştirmesinden geçer; sonuç yalnız `data-review/fiyat-denetim/<tarih>.json` dosyasına "değişiklik önerisi" olarak yazılır. **Katalog ve canlı veritabanı otomatik değişmez.**
5. **Hata koruması:** okunan ürün sayısı öncekinden %20'den fazla düşerse ya da bir fiyat %40'tan fazla değişirse sonuç "şüpheli" işaretlenir ve öneri üretilmez (site tasarımı değişmiş olabilir).
6. **Onay:** öneriler yönetim panelinde ya da bir raporda gösterilir; fiyat ancak sizin onayınızla ve mevcut yerel test → onay → canlı akışıyla güncellenir.

## Dosyalar

- `data-review/m26/ISLETME_KAYNAKLARI.md` — işletme başına kaynak, şube, düzey, tarih, otomasyon notu
- `data-review/m26/GERCEK_FIYATLAR.csv` — okunan tüm fiyatlı satırlar (1000)
- `data-review/m26/FIYAT_KARSILASTIRMA.csv` — 529 aktif NEYSEK ürününün tamamı: eski fiyat, gerçek fiyat, fark, eşleşme türü, öneri
- `data-review/m26/DOGRULANAMAYAN_URUNLER.csv` — gerçek fiyatı bulunamayan 136 ürün ve nedeni
- `data-review/m26/YENI_URUN_ADAYLARI.csv` — gerçek menüde olup NEYSEK'te olmayan ürünler (onaysız eklenmedi)
- `data-review/m26/ham/*.txt` — kaynaklardan okunan ham satırlar · `uret.mjs`, `uret-rapor.mjs` — raporu yeniden üreten betikler (yalnız okur)

CSV dosyaları noktalı virgül ayraçlı ve UTF-8 (BOM) biçimindedir; Excel'de doğrudan açılır.

## Sınırlar

- Ham dosyalarda bazı kaynakların tüm satırları değil, NEYSEK ürünleriyle ilgili olanlar ve seçilmiş diğer ürünler yer alır (Pasaport Pizza, Mado, Komagene, Popeyes, Burger King'de içecek/sos çeşitleri kısaltıldı). Aday listesi bu yüzden eksiksiz menü değildir.
- Ürün açıklamaları yalnız birkaç satırda kaydedildi; porsiyon/boyut ürün adındaki bilgiden alındı.
- Platform fiyatları 14.12.2026 günü okundu; kaynaklar tarih vermiyor.
- Köfte Sözlük, Gitmeden Bi Bak, Restoran Fiyatı, Google Haritalar fotoğrafları ve Instagram bu turda sistemli taranamadı.

## Onayınızı bekleyen kararlar

1. Albatros'un 7 ürününde resmî menü fiyatına geçilsin mi (restoran içi, düzey 2)?
2. Liman AVM markalarında (Burger King, Arby's, Popeyes; Baydöner, Mado, Pasaport) paket servis fiyatları "≈ tahmini" yerine "paket servis fiyatı" etiketiyle mi gösterilsin, yoksa tahminler yalnız bu değerlere mi yaklaştırılsın?
3. Neya ve Snack & Rice'ta örnek ürünler gerçek menü ürünleriyle değiştirilsin mi?
4. Kaynağı bulunamayan 7 işletme için yerinde menü fotoğrafı sağlanabilir mi?

8. aşamaya geçilmedi.
