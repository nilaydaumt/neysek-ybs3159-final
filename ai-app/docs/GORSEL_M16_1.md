# M16.1 · Eksik ürün görselleri (8 Aralık 2026, iki tur)

Kapsam: görselsiz kalan 17 ürün + kataloğun (normal ve sunum) yeniden taranması. Canlı veritabanına yazılmadı, ücretli hizmet kullanılmadı.
Yeni görsellerin tamamı **temsilidir**: 1. turdakiler Pexels Lisanslı fotoğraflar, 2. turdakiler kullanıcının sağladığı yapay zekâ üretimi
görseller. Hiçbiri bir işletmenin kendi fotoğrafı olarak sunulmaz. Kaynak/lisans kayıtları:
`data-review/gorsel-kaynaklari.json` (aşama `M16.1`). Ham dosyalar `gorsel-ham/<ad>.jpg`, işlenmiş hâli
`src/assets/food/library/temsili/<ad>.webp` (720×540, 4:3, ≤ 90 KB; kadraj `data-review/gorsel-odak.json`).

## 1. Birinci tur: tamamlanan 11 ürün (Pexels)

| Ürün | İşletme | İçerik (kaynak) | Görsel | Pexels |
|---|---|---|---|---|
| Affogato | Callia Coffee | "Dondurma Espresso" (işletme menüsü) | `affogato.webp` (yeni) | #32972513 |
| Tırnak Pide | Baydöner | sade pide ekmeği | `tirnak-pide.webp` (yeni) | #20645732 |
| Yoğurt (150 g) | Baydöner | sade yoğurt | `yogurt.webp` (yeni) | #10809221 |
| Pirinç Pilavı | Bursa Kebap Evi | sade pilav | `pirinc-pilavi.webp` (yeni) | #14518996 |
| Bulgur Pilavı | Tavada Tavuk | sade bulgur pilavı | `bulgur-pilavi.webp` (yeni) | #35578778 |
| Sarımsaklı Ekmek | Terra Pizza | sarımsaklı ekmek | `sarimsakli-ekmek.webp` (yeni) | #13062441 |
| Combo Menü | Terra Pizza, Pasaport Pizza | parça/dilim pizza + patates + kutu içecek | `dilim-pizza-tabak.webp` (yeni) | #35181407 |
| Şampiyon Menü | Terra Pizza | büyük dilim pizza + patates + 2 içecek | `dilim-pizza-tabak.webp` | aynı |
| Çocuk Menü | Pasaport Pizza | parça pizza + 2 küp tavuk + patates + içecek + oyuncak | `dilim-pizza-tabak.webp` | aynı |
| Fenomen Menü | Pasaport Pizza | 2 orta pizza + 1 L içecek | `kapak-pizza-1.webp` (mevcut, bütün pizza) | — |
| Doritoslu Tako Menü (2'li) | Komagene | 2 Doritoslu çiğ köfte tako + ayran | `kapak-cig-kofte.webp` (mevcut) | — |

Sınırlar (dürüstlük notu):
- Menü fotoğrafları menünün **ana ürününü** gösterir; patates ve içecek karede yoktur.
- Doritoslu Tako Menü için taco biçiminde çiğ köfte fotoğrafı bulunamadı; içeriğin ana malzemesi olan çiğ köfte fotoğrafı kullanıldı.
- Menü içerikleri zincirlerin genel menü sayfalarından alındı; Bandırma şubelerinde ayrıca doğrulanmadı. Fiyat ve "Tahmini" etiketleri değişmedi.

## 2. İkinci tur: kullanıcının sağladığı görseller (5 ürün daha tamamlandı)

Kullanıcı 6 görsellik bir paket sağladı (`NEYSEK_M16_1_Gorsel_Tamamlama.zip`). Paketteki açıklamaya göre görseller **ChatGPT ile
üretilmiş temsili görsellerdir**; işletmelerin gerçek fotoğrafı değildir. Kaynak kayıtlarında `kaynak: "yapay-zeka"`, `aiGenerated: true`
olarak yazıldı; Pexels kaynağı olarak gösterilmez, özgün dosyaların SHA-256 özeti kayıtlıdır. Fotoğraf üstüne etiket eklenmedi (M19);
mevcut "temsili görsel" bilgilendirmesi aynen geçerli.

| Ürün | İşletme | Doğrulama | Görsel |
|---|---|---|---|
| Pilav Üstü Döner | Bursa Kebap Evi (örnek menü) | Menüde "Et Döner Dürüm" ve "Tavuk Döner Dürüm" ayrı; adsız "Döner" et döner | `pilav-ustu-doner.webp` — pilav üstünde et döner |
| Yayla Çorbası | Mantı Keyfi (örnek menü) | Beyaz, yoğurtlu, pirinçli çorba | `yayla-corbasi.webp` — nane serpilmiş beyaz çorba |
| Beyaz Çikolata | Callia Coffee | Katalogda "Hot Drinks" kategorisinde → beyaz çikolatalı sıcak içecek | `beyaz-cikolata.webp` — saplı cam bardakta, kremalı |
| Beyaz Sıcak Çikolata | Palas Kahve | Ad doğrudan söylüyor | `beyaz-sicak-cikolata.webp` — kupada, kremalı |
| Kazandibi | Mado (yalnız sunum) | — | `kazandibi.webp` |

**Kullanılmayan:** `doritoslu-tako-menu.jpg`. Komagene'nin ürün tanımına göre tako; ikiye katlanmış tako lavaşı, çiğ köfte, tako peyniri,
Meksika fasulyesi, burger sos ve Doritos'tan oluşur. Görselde ise marul ve domatesli, rulo sarılmış iki dürüm var; peynir ve fasulye
görünmüyor. Bu daha çok markanın ayrı bir ürünü olan "Doritos'lu dürüm"e benzediği için kullanılmadı. Doritoslu Tako Menü mevcut çiğ köfte
görselinde kaldı.

## 3. Hâlâ tamamlanamayan ürünler

> **Güncelleme (14 Aralık 2026 · M25):** aşağıdaki dört ürün kullanıcı kararıyla PASİFLEŞTİRİLDİ; menülerde görünmüyor ve artık görsel
> aranmıyor (`docs/REVIZYON_7_3_3.md`). Tablo geçmiş kayıt olarak duruyor.

| Ürün | İşletme | Neden | Gereken |
|---|---|---|---|
| Matea | Callia Coffee | İçeriği doğrulanamadı ("MATE" kategorisi, açıklama yok; sıcak/soğuk belli değil) | İşletmeden içerik bilgisi, sonra uygun görsel → `gorsel-ham/matea.jpg` |
| Fırsat Menü | Arby's | Menünün içeriği kaynaklarda yazmıyor | İçerik bilgisi; sonra ana ürünün görseli |
| Bi' Çift Tatlı Menü | Komagene | İçeriği doğrulanamadı | İçerik bilgisi |
| Compana (17'nin dışında) | Palas Kahve | İçeriği belirsiz ("Espresso Con Panna" ayrı ürün olarak listede) | İçerik bilgisi |

Fotoğraf eklemek için: dosyayı `gorsel-ham/` altına koyun, `data-review/gorsel-kaynaklari.json` içine kaynak/lisans kaydını ekleyin,
`python scripts/gorsel-isle.py` ile WebP üretin, `registry.ts` içinde ilgili `null` kuralını yeni anahtara çevirin, `npm run gorsel:ata` ve `npm test`.

## 4. Yöntem (1. tur)

Bu ortamdan görsel indirilemediği için adaylar `data-review/gorsel-adaylari-m16-1.json` dosyasına yazıldı (26 aday, yalnız Pexels);
`NEYSEK_GORSEL_INDIR.bat` bunları bilgisayarda `gorsel-ham/aday/` klasörüne indirdi (25/26). Her aday gözle incelendi: 7'si kabul edildi,
kalanı reddedildi (marka/yazı görünen, ürünü yanlış gösteren ya da kartta iyi kırpılmayan kareler). Görsel üretim modeli kullanılmadı.
Pexels arama sayfalarının çoğu otomatik erişime kapalı olduğundan ikinci tur aday araması yapılamadı; engel aşılmaya çalışılmadı.

## 5. Görselsiz ürün sayıları

| Katman | M16.1 öncesi | 1. tur sonrası | 2. tur sonrası | Kalanlar |
|---|---|---|---|---|
| Doğrulanmış katalog (277 ürün) | 5 | 4 | **2** | Compana, Matea |
| Normal mod tahmini menüler (256 ürün) | 15 | 4 | **2** | Fırsat Menü, Bi' Çift Tatlı Menü |
| Sunum ek menüleri (252 ürün) | 13 | 5 | **2** | Fırsat Menü, Bi' Çift Tatlı Menü |

Her iki turda da mevcut atamalar değişmedi: `npm run gorsel:ata` çıktısında yalnız daha önce boş olan kimlikler değer aldı.

## 6. Testler (Linux + Chromium, bu ortam)

**1. tur:** birim 158/158 · sunucu 126/126 · tarayıcı tam tur 202 geçti / 42 bilinçli atlandı / 0 başarısız.

**2. tur:** birim **160/160** (2 yeni test: kullanıcının sağladığı görsellerin doğru ürünlere gitmesi ve benzer adlı ürünlere
sızmaması; yapay zekâ kayıtlarının Pexels olarak gösterilmemesi. Pexels kayıtlarının eski denetimleri aynen duruyor; çözülen ürünlerin
"yer tutucu kalır" beklentileri doğru görsel beklentisiyle değiştirildi, çözülmeyenler için korundu) · sunucu 126/126 · tip denetimi ·
görsel atama denetimi · tarayıcı tam tur **202 geçti / 42 bilinçli atlandı / 0 başarısız** · sunum derlemesi · gizli bilgi (depo + sunum
derlemesi) ve demo veri taramaları temiz. Derlenmiş önizlemede normal + sunum, telefon (390 px) ve masaüstü genişliğinde 6 ürün kartında
görsellerin gerçekten yüklendiği (720×540) ölçüldü, kart kırpımı gözle kontrol edildi. **Gerçek telefonda bakılmadı.**
