# M23 · Çiğ köfte görsellerinin çeşitlendirilmesi — TAMAMLANDI (14 Aralık 2026, iki adım)

Canlı Supabase'e yazılmadı · ücretli hizmet yok. Görsellerin tamamı temsilidir; hiçbiri işletmenin kendi fotoğrafı olarak sunulmaz.

## 1. Sonuç: tekrar sayıları

| | Önce | Sonra |
|---|---|---|
| 14 çiğ köfte ürününde kullanılan farklı görsel | **1** | **5** |
| Aynı görseli kullanan en çok ürün | 14 | 5 |
| Komagene (8 ürün) | 1 görsel | 5 görsel (en çok tekrar 2) |
| Tatlıses Çiğ Köfte (6 ürün) | 1 görsel | 3 görsel (en çok tekrar 3) |
| İki işletmenin kapağı | (ilk adımdan sonra) aynı | farklı |

Normal mod (tahmini katman) ve sunum modu (örnek katman) aynı 14 ürünü içerir; eşleşme ikisinde de aynıdır.

## 2. Ürün ürün eşleşme

| İşletme | Ürün (kimlik soneki) | İçerik / kaynak | Görsel |
|---|---|---|---|
| Komagene | Çiğ Köfte Dürüm (`…durumler-cig-kofte-durum`) | tek dürüm | `cig-kofte-durum` |
| Komagene | Mega Dürüm Menü (`…durumler-mega-durum-menu`) | markanın menüsünde “Mega Çiğ Köfte Dürüm” tek dürümdür (125 g, çift lavaş) + içecek | `cig-kofte-durum` |
| Komagene | Yeşil Joker Porsiyon (`…porsiyon-menuler-yesil-joker-porsiyon`) | porsiyon çiğ köfte | `kapak-cig-kofte` (mevcut) |
| Komagene | Kırmızı Joker Porsiyon (`…kirmizi-joker-porsiyon`) | porsiyon çiğ köfte (aynı ürünün seçeneği) | `kapak-cig-kofte` (mevcut) |
| Komagene | Çiğ Köfte Şişi (`…cig-kofte-sisi`) | çubukta çiğ köfte | `cig-kofte-sis` |
| Komagene | Parti Boy Çiğ Köfte 500 g (`…parti-boy-cig-kofte-500-g`) | büyük paylaşım porsiyonu | `cig-kofte-aile-tabagi` |
| Komagene | Parti Boy Çiğ Köfte 1000 g (`…parti-boy-cig-kofte-1000-g`) | aynı ürünün gramaj seçeneği → AYNI görsel | `cig-kofte-aile-tabagi` |
| Komagene | Doritoslu Tako Menü (2'li) (`…doritoslu-tako-menu-2-li`) | 2 tako (tako lavaşı, çiğ köfte, tako peyniri, Meksika fasulyesi, burger sos, Doritos) + ayran | `doritoslu-tako` |
| Tatlıses | Çiğ Köfte Dürüm | tek dürüm | `cig-kofte-durum` |
| Tatlıses | Acılı Çiğ Köfte Dürüm | tek dürüm | `cig-kofte-durum` |
| Tatlıses | Dürüm Menü | 2 dürüm + ayran | `cig-kofte-durum` |
| Tatlıses | Çiğ Köfte Porsiyon (250 g) | porsiyon | `kapak-cig-kofte` (mevcut) |
| Tatlıses | Çiğ Köfte Porsiyon (500 g) | aynı ürünün gramaj seçeneği → AYNI görsel | `kapak-cig-kofte` (mevcut) |
| Tatlıses | Çiğ Köfte Tabağı | “Yeşillik ve nar ekşisiyle” | `cig-kofte-aile-tabagi` |
| Tatlıses | **İşletme kapağı** (Haftanın Öğrenci Dostu kartı dâhil) | — | `cig-kofte-aile-tabagi` |

Kimliklerin başı normal modda `bnd-…__tahmini-`, sunum modunda `bnd-…__ornek-` biçimindedir.

## 3. Paketteki 6 görselin değerlendirmesi

Paket: `NEYSEK_M23_Cig_Kofte_Gorsel_Paketi.zip` — kullanıcının sağladığı, **yapay zekâ ile üretilmiş temsili görseller** (Pexels ya da işletme
fotoğrafı değil). Her biri gözle incelendi ve katalogdaki ürün adı, içeriği ve porsiyon biçimiyle karşılaştırıldı.

| Görsel | Karar | Gerekçe |
|---|---|---|
| `cig-kofte-durum` | ✅ kullanıldı (5 ürün) | Kesilmiş tek dürüm (iki yarım); içinde çiğ köfte ve marul. Dürüm ürünleri ve dürüm menülerinin ana ürünü |
| `cig-kofte-sis` | ✅ kullanıldı (1 ürün) | Çubuğa dizilmiş çiğ köfte; “Çiğ Köfte Şişi” adıyla uyumlu |
| `cig-kofte-aile-tabagi` | ✅ kullanıldı (3 ürün + Tatlıses kapağı) | Büyük tabak: sıkım çiğ köfte, marul, limon, lavaş, nar ekşisi ve sos. Gramaj iddiası yok |
| `doritoslu-tako` | ✅ kullanıldı (1 ürün) | **Katlanmış** açık lavaş; çiğ köfte, fasulye, peynir, sos ve cips görünüyor — markanın tako tanımıyla uyumlu; rulo dürüm değil |
| `cig-kofte-coklu-durum` | ❌ kullanılmadı | **Üç** dürüm gösteriyor. Katalogda üç dürümlü ürün yok: Tatlıses “Dürüm Menü” 2 dürüm + ayran, Komagene “Mega Dürüm Menü” tek mega dürüm. Adet uyuşmadığı için konmadı |
| `doritoslu-cig-kofte-durum` | ❌ kullanılmadı | Cipsli rulo dürüm. Katalogda “Doritoslu dürüm” ürünü yok; tako ürününe konmadı (tako ≠ dürüm) |

Kullanılmayan iki görselin ham dosyaları `gorsel-ham/` altında saklanıyor; uygulamaya ve paketlere girmez. Katalog değişirse
(ör. üç dürümlü menü ya da Doritoslu dürüm eklenirse) kullanılabilir. Yeni ürün EKLENMEDİ.

**Bilinen sınırlar (dürüstlük notu):**
- *Doritoslu Tako Menü (2'li):* görsel TEK tako gösterir; menüdeki ikinci tako ve ayran karede yok. Menünün ana ürününün temsili olarak
  kullanıldı. Karedeki marul ve limon garnitürdür; markanın tanımında geçmez.
- *Tatlıses Dürüm Menü (2 dürüm + ayran):* görsel tek dürümü (iki yarım) gösterir; ikinci dürüm ve ayran karede yok.
- *Çiğ Köfte Tabağı ve Parti Boy:* görsel büyük bir paylaşım tabağıdır; kesin gramajı göstermez. Aynı ürünün 500 g / 1000 g ve
  250 g / 500 g seçenekleri bilerek AYNI görseli kullanır (porsiyon büyüklüğü ima edilmez) — bu tekrarlar kasıtlıdır.
- *Joker Porsiyon ve Porsiyon (4 ürün):* mevcut `kapak-cig-kofte` fotoğrafında kaldı (limonlu, marullu sıkım çiğ köfte; doğru görseldi).
- Tatlıses menüsü örnek menüdür; ürünlerin işletmede bu biçimde sunulduğu iddia edilmez.

## 4. Teknik

- WebP dosyaları paketten **olduğu gibi** alındı (720×540; 83–90 KB; hepsi ≤ 90.000 bayt): yeniden sıkıştırılmadı. Kaynak kaydında hem
  ham JPG'nin hem WebP'nin SHA-256 özeti var; birim testi WebP özetini doğrular.
- **Aktarım üstverisi:** dosyalar bilgisayara yazılırken aktarım aracı her görselin sonuna 5.759 baytlık bir “kaynak bilgisi” (C2PA)
  parçası ekliyor. Görüntü verisi bayt bayt aynıdır (doğrulandı), ama bilgisayardaki dört WebP bu yüzden 89–95 KB görünür (üçü 90.000
  baytın üstünde). Parça `npm run gorsel:temizle` (ya da `NEYSEK_TEMIZLIK_M24.bat`) ile **kayıpsız** silinir; temizlenen dosya paketteki
  dosyayla birebir aynıdır. Boyut ve özet testleri görüntünün kendi baytlarına bakar, bu yüzden temizlikten önce de sonra da geçer.
- Kaynak kaydı: `data-review/gorsel-kaynaklari.json` › `kaynak: "yapay-zeka"`, `aiGenerated: true`, `stage: "M23"` (4 kayıt). Pexels alanı yok.
- Eşleme: `src/data/images/registry.ts` (çiğ köfte kuralları sunum biçimine göre ayrıldı). Sabit atamalar `npm run gorsel:ata` ile
  yenilendi: yalnız 10 çiğ köfte ürününün ataması değişti (normal 275 ürünlük dosya hiç değişmedi; sunum dosyasında 10 satır).
- Tatlıses kapağı: katalogdaki ve canlı veritabanındaki kapak anahtarı (`kapak-cig-kofte-2`) değişmedi; anahtar kod içinde yeni tabağa
  yönlenir. Çiğ et izlenimi veren eski fotoğraf (Pexels #30028943) hiçbir yerde gösterilmez ve pakete girmez.
- Görsel üstüne etiket eklenmedi (M19); mevcut “fotoğraflar temsilidir” bilgilendirmesi aynen geçerli.
- İlk adımda hazırlanan Pexels aday listesi (`data-review/gorsel-adaylari-m23.json`, `NEYSEK_GORSEL_INDIR.bat`) artık gerekli değil;
  indirilmesine gerek yok.

## 5. Testler (Linux + Chromium; gerçek cihaz değil)

Birim 165/165 (+2: aktarım üstverisinin kayıpsız ayıklanması; ürün ürün eşleşme, tekrar sayıları, tako/dürüm ayrımı, kullanılmayan görseller, WebP özeti) · sunucu 122/122 ·
tarayıcı tam tur 233 geçti / 51 atlandı / 0 başarısız · tip denetimi, sunum derlemesi, gizli bilgi ve demo taramaları temiz.
Değişen beklentiler: üç eski test “Çiğ Köfte Dürüm / Mega Dürüm Menü / Doritoslu Tako Menü → genel çiğ köfte fotoğrafı” bekliyordu; yeni,
daha özgül görselleri bekleyecek şekilde güncellendi. Yapay zekâ görseli listesi 5 → 9 kayıt.
