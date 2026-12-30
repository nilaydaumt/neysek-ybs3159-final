# Aşama 7.2.4 · Görsel ön incelemesi (rapor)

Tarih: 7 Aralık 2026. Salt okunur inceleme: uygulamanın kendi görsel çözümleyicisi (`src/data/images/registry.ts` → `resolveDishImage` + `diversify`) her menü ürününe hangi temsili görseli seçtiğini listeledi. **Bu aşamada görsel değiştirilmedi;** kapsamlı düzeltmeler 7.2.5'e bırakıldı. Canlı veritabanına dokunulmadı.

Kapsam: 22 işletme, 531 menü ürünü (doğrulanmış menüler + yalnız sunum modunda görünen tahmini ek menüler `fixtures/sunum/menuler-ek.json`).

## 1. Özet

| Kontrol | Sonuç |
|---|---|
| Görseli olmayan ürün (ikonla gösteriliyor) | 12 |
| Aynı işletmede aynı görselin birden çok üründe kullanıldığı grup | 111 |
| Kapak görseli olmayan işletme | 0 |
| Aynı kapağı paylaşan işletme | 0 |

## 2. Görseli olmayan ürünler

| İşletme | Menü | Ürün | Kategori |
|---|---|---|---|
| Palas Kahve | doğrulanmış | Compana | Espresso Bazlı Kahveler |
| Callia Coffee | doğrulanmış | Affogato | Espresso Bar |
| Callia Coffee | doğrulanmış | Matea | Matcha & Mate |
| Komagene (Haydar Çavuş) | sunum-ek (tahmini) | Doritoslu Tako Menü (2'li) | Çiğ Köfte Tako |
| Komagene (Haydar Çavuş) | sunum-ek (tahmini) | Bi' Çift Tatlı Menü | Tatlılar |
| Baydöner (Liman AVM) | sunum-ek (tahmini) | Yoğurt (150 g) | Ekstra Lezzetler |
| Arby's (Liman AVM) | sunum-ek (tahmini) | Fırsat Menü | Menüler |
| Popeyes (Liman AVM) | sunum-ek (tahmini) | Maxi Ekonomix Menü | Menüler |
| Pasaport Pizza (Liman AVM) | sunum-ek (tahmini) | Combo Menü | Menüler |
| Pasaport Pizza (Liman AVM) | sunum-ek (tahmini) | Fenomen Menü | Menüler |
| Pasaport Pizza (Liman AVM) | sunum-ek (tahmini) | Çocuk Menü | Menüler |
| Mado (Liman AVM) | sunum-ek (tahmini) | Kazandibi | Tatlılar |

Not: Affogato, Matea ve Compana Aşama 7'de bilerek ikonla bırakılmıştı (uygun temsili görsel yok).

## 3. Olası yanlış ya da zayıf eşleşmeler (gözle kontrol önerilir)

| İşletme | Ürün | Seçilen görsel | Neden şüpheli |
|---|---|---|---|
| Palas Kahve | Sıcak Süt + Bal | `salep` | süt + bal, salep fotoğrafıyla gösteriliyor |
| Callia Coffee | Iced White Chocolate · Aromalı Iced Chocolate | `milkshake` | soğuk çikolata içeceği milkshake fotoğrafıyla |
| Callia Coffee | Sütlü Americano · Sütlü Filtre Kahve | `latte-3` | sütlü filtre/americano latte fotoğrafıyla |
| Komagene · Tatlıses Çiğ Köfte | Çiğ Köfte Dürüm ve porsiyonlar | `kapak-cig-kofte` | 7.2.2.2 incelemesinde dürüm görselinin ızgara et gibi görünebileceği not edilmişti |
| Arby's (Liman AVM) | Roast Beef Salata | `kapak-roast-beef` | salata, sandviç/roast beef fotoğrafıyla |

## 4. Tekrar eden görseller (aynı işletme içinde)

Aynı türde çok ürün bulunan işletmelerde aynı temsili görsel tekrarlanıyor; `diversify` yalnız art arda gelen kartlarda alternatif seçebiliyor. En yoğun gruplar:

| İşletme | Görsel | Ürün sayısı | Örnek ürünler |
|---|---|---|---|
| Palas Kahve | `temsili__filtre-2` | 7 | Americano; Ethiopia; Guatemala; Brazilian … |
| Komagene (Haydar Çavuş) | `temsili__kapak-cig-kofte` | 7 | Çiğ Köfte Dürüm; Mega Dürüm Menü; Yeşil Joker Porsiyon; Kırmızı Joker Porsiyon … |
| Callia Coffee | `temsili__milkshake-2` | 6 | Çikolata Milkshake; Oreo Milkshake; Lotus Milkshake; Espresso Milkshake … |
| Tatlıses Çiğ Köfte (Liman AVM) | `temsili__kapak-cig-kofte` | 6 | Çiğ Köfte Dürüm; Acılı Çiğ Köfte Dürüm; Dürüm Menü; Çiğ Köfte Porsiyon (250 g) … |
| Palas Kahve | `kose-kahve__filtre` | 5 | Sade Filtre Kahve; Kenya; Colombia; French Vanilla … |
| Callia Coffee | `temsili__latte-3` | 5 | Sütlü Americano; Aromalı Latte (Karamel, Vanilya, Fındık, Badem, Cookie, Zebra, White, Tiramisu); Caramel Macchiato; Lotus Latte … |
| Callia Coffee | `temsili__yesil-cay` | 5 | Yeşil Çay; Yaseminli Yeşil Çay; Blend Yeşil Çayı No:13; Mango Yeşil Çay No:18 … |
| Callia Coffee | `temsili__milkshake` | 5 | Vişne Milkshake; Çilek Milkshake; Karamel Milkshake; Karadut Milkshake … |
| Arby's (Liman AVM) | `temsili__kapak-roast-beef` | 5 | Beef'n Cheddar Menü; Beef'n Cheddar; Roast Beef Deluxe; Biftek Klasik … |
| Tavada Tavuk (Liman AVM) | `temsili__kapak-tavuk-sote` | 5 | Tavada Tavuk (Porsiyon); Kaşarlı Tavada Tavuk; Acılı Tavada Tavuk; Tavuk Sote … |
| Palas Kahve | `temsili__salep` | 4 | Sıcak Süt + Bal; Salep; Damla Sakızlı Salep; Çikolatalı Salep |
| Palas Kahve | `temsili__frozen` | 4 | Kavunlu Frozen; Mangolu Frozen; Yeşil Elmalı Frozen; Çilekli Frozen |
| Palas Kahve | `temsili__frozen-2` | 4 | Limonlu Frozen; Böğürtlenli Frozen; Şeftalili Frozen; Kırmızı Orman Meyveli Frozen |
| Callia Coffee | `temsili__filtre-2` | 4 | Americano; Black Eye; Death Eye; Filtre Kahve + Redy |
| Callia Coffee | `kose-kahve__latte` | 4 | Flat White; Salted Caramel; Kavrulmuş Bademli Latte; Pumpkin Spice Latte |
| Callia Coffee | `kose-kahve__filtre` | 4 | Filtre Kahve; Red Eye; Filtre Kahve + Callia; Filtre Kahve + Lotus Dreams |
| Callia Coffee | `temsili__buzlu-latte` | 4 | Ice Latte; Aromalı Ice Latte (Cookie, Zebra, White, Tiramisu); Ice Flat White; Ice Lotus Latte |
| Callia Coffee | `temsili__mocktail-3` | 4 | Bubble Gum; Aurora; Island Serenity; Berry Hibiscus |
| Callia Coffee | `temsili__gazli-icecek` | 4 | Red Bull; Schweppes Original; Schweppes Bitter Lemon; Sprite |
| Callia Coffee | `temsili__magnolia` | 4 | Dolce Triade; Lotus Cup; Lotus Dreams; Lotus Magnolia Cup |

İşletme başına tekrar grubu sayısı: Callia Coffee 44, Palas Kahve 28, Burger King (Liman AVM) 4, Baydöner (Liman AVM) 4, Arby's (Liman AVM) 4, Kurtuluş Pide & Lahmacun & Kebap 3, Popeyes (Liman AVM) 3, Mantı Keyfi (Liman AVM) 3, Kumpir Box (Liman AVM) 3, Snack & Rice Food's 2, Green Cafe Bandırma 2, Tavada Tavuk (Liman AVM) 2, Pasaport Pizza (Liman AVM) 2, Terra Pizza (Liman AVM) 2, Komagene (Haydar Çavuş) 1, Neya Street Food 1, Bursa Kebap Evi (Liman AVM) 1, Tatlıses Çiğ Köfte (Liman AVM) 1, Mado (Liman AVM) 1.

## 5. Ekran düzeyindeki tekrarlar (kayıtlı, 7.2.5'te çözülecek)

- **Aynı burger fotoğrafı üç alanda:** giriş ekranı (onaylı, dokunulmaz), ana sayfadaki "Bugün ne yesek?" afişi ve "Haftanın Öğrenci Dostu" afişinin yedek görseli. Giriş ekranı korunarak diğer iki alana farklı, lisanslı görsel bulunacak.
- Tek fotoğraflı türlerde (künefe, tavuk sote, salep, Sprite) aynı ürün farklı şubelerde art arda gelince aynı görsel görünüyor (7.0.1 kaydı).

## 6. Katalog notu (7.2.4.2 veri revizyonu)

- **Kent Lokantası** yalnız tek bir menü ürününe sahip olduğu için (iki şubede de yalnız "Günün menüsü (3 çeşit yemek)") kullanıcı kararıyla katalogdan çıkarılacak. Bu işlem 7.2.4.2'de güvenli ve geri alınabilir biçimde yapılacak; bu aşamada canlı veritabanına ve yerel kataloğa dokunulmadı.

## 7. Önerilen sıra (7.2.5)

1. §3'teki şüpheli eşleşmeleri gözle doğrula; emin olunamayanları ikona çevir (yanlış fotoğraftan iyidir).
2. §2'deki menü/kombinasyon ürünleri için "menü" türünde lisanslı temsili görsel ekle.
3. §4'teki en yoğun gruplara (filtre kahve, çiğ köfte, milkshake, latte, yeşil çay) 1–2 alternatif görsel ekle.
4. Burger fotoğrafı tekrarını gider (§5).
