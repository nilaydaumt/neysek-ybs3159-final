# M50 — Animasyonlu ana sayfa afişleri

Durum: **uygulandı, kullanıcının görsel değerlendirmesi bekleniyor.** Beş afiş, kullanıcının sağladığı 17 şeffaf
görsel katmanıyla (NEYSEK_M50_PNG.zip, 26.12.2026) ve beş referans GIF'e göre kuruldu. Maskot ve tavuklu kâse
projenin kendi varlıklarıdır, değişmedi. M51'e geçilmedi.

## Dosyalar

| Dosya | Görev |
|---|---|
| `src/screens/home/banners/banners.ts` | **Merkezi veri.** Beş afişin sırası, teması, başlığı, düğmesi, hedefi. Yeni afiş = bu listeye bir kayıt. |
| `src/screens/home/banners/BannerArt.tsx` | Görsel alanı: her nesne ayrı katman ve kendi hareketi. |
| `src/screens/home/HeroCarousel.tsx` | Kaydırma, otomatik geçiş, duraklatma, hareketin bir kez oynatılması, ön yükleme. |
| `src/styles/m50.css` | Afiş kabuğu, tipografi, katman konumları, hareketler. Ölçüler afiş genişliğine göre (`cqw`). |
| `src/assets/banner/m50/*.webp` | 17 şeffaf görsel katmanı (`src/data/images.ts` › `M50_ART`). |

Eski dört afişin (`HeroBanner`, "Bütçen belli", "Kararsız mısın?", "Yeni lezzetler keşfet") kodu kaldırıldı;
`anasayfa.css` içindeki eski `.hm-hero*` kuralları kullanılmıyor ama silinmedi (geri dönüş kolay olsun diye).

## Afişler

| # | Başlık | Düğme | Hedef |
|---|---|---|---|
| 1 | «kalan tutar» ₺ ile / ne yesek? | Yemekleri gör → | Keşfet → Yemekler, "Bütçeme uygun" süzgeci açık |
| 2 | Sen söyle, / ben bulayım! | Asistana sor → | Yemek Asistanı |
| 3 | Öğünlerini / planla | Planımı aç → | Planım |
| 4 | Harcamalarını / takip et | Bütçemi gör → | Planım (bütçe ve harcama ekranı) |
| 5 | Yemeğini seç, / siparişe geç | Sepetime git → | M49 sepet penceresi (boşsa boş durum) |

Bütçe afişi kuralları:

- Tutar bütçe sisteminden gelir: **bütçe − bugünkü gerçek harcama** (`summary.remaining`). Sabit sayı yoktur.
- Bütçe tanımlı değilse: "Bugün / ne yesek?" → Keşfet → Yemekler (süzgeçsiz).
- Bütçe tükendiyse yemek önerilmez: "Bugünkü bütçen / doldu" → "Bütçemi gör →" → Planım.
- Tutar ilk gösterimde 0'dan gerçek değere sayar (~0,9 sn). Hareket kapalıysa doğrudan yazılır.
- Uzun tutarlarda (5+ karakter) üst satırın yazı boyu kademeli küçülür; satır bölünmez.
- Not: Keşfet'teki "Bütçeme uygun" süzgeci uygulamanın mevcut kuralını kullanır (o anki öğüne ayrılan pay).
  Bu yüzden afişteki günlük kalan tutar ile süzgeçteki sınır farklı olabilir. Bütçe hesapları değiştirilmedi.

## Kaydırma ve otomatik geçiş

- Sağa/sola kaydırma tarayıcının doğal yatay kaydırmasıdır; dikey kaydırma kilitlenmez.
- Otomatik geçiş 6 sn. Kullanıcı dokunur/kaydırır/noktaya basarsa 12 sn bekler, sonra sürer.
- Son afişten ilkine yumuşak kaydırmayla döner.
- Noktaların yanında küçük duraklat/sürdür düğmesi vardır (erişilebilirlik).
- Sekme arka plandayken ve afiş alanı ekranda değilken sayaç çalışmaz.

## Hareket kuralları

- Her afiş, etkin olduğu ilk seferde **bir kez** oynar (≈ 2,4 sn), sonra sabit kalır. Yalnızca üzerinden geçilen
  afiş oynamaz (240 ms etkin kalma şartı).
- Hareket eden yalnız görsel katmanlardır; başlık, tutar ve düğme hiç hareket etmez.
- Sürekli dönen (sonsuz) hareket yoktur. Kullanılan özellikler yalnız `transform`, `opacity`, `stroke-dash*`.
- "Hareketi azalt" tercihinde ve düşük donanımda (≤ 2 çekirdek ya da ≤ 2 GB bellek bildiren cihaz) hareket ve
  otomatik geçiş kapalıdır; sabit kompozisyon gösterilir.
- Görsel alanı, içindeki görseller yüklenince tek parça görünür (parça parça belirmez). İlk afişin görseli
  öncelikli yüklenir; diğerleri ekran açıldıktan sonra boşta hazırlanır (M33 ile uyumlu).

## Görsel katmanlar

Kaynak: `NEYSEK_M50_PNG.zip` (17 PNG; paketteki nota göre yapay zekâyla üretilmiş). Kayıt:
`data-review/gorsel-kaynaklari.json › ozel` (`m50/...`). İşlem: saydam kenar kırpıldı, ekranda gösterildiği
boyutun yaklaşık 3 katına orantılı küçültüldü, şeffaflık korunarak WebP'ye çevrildi (`src/assets/banner/m50/`).
17 dosyanın toplamı ≈ 345 KB (bilgisayara aktarılan kopyalarda ≈ 450 KB) (özgün PNG'ler ≈ 13 MB). Paketteki bazı PNG'ler büyütülmüş olduğu için kalite
gerçek gösterim boyutunda denetlendi: her katman ekrandaki boyutunun en az 2 katı çözünürlükte (otomatik test).

| Afiş | Katmanlar (arkadan öne) | Hareket |
|---|---|---|
| 1 · Bütçe | patates × 3, fesleğen, hamburger, bütçe rozeti (metin) | Hamburger yerine oturur; patatesler ve fesleğen arkasından çıkar; rozet belirir; tutar sayar |
| 2 · Asistan | soru işareti (metin), pizza, suşi, maskot | Maskot yükselir ve el sallar; pizza ve suşi süzülerek gelir; soru işareti belirir |
| 3 · Plan | takvim, onay işareti (SVG çizgisi), takvim yaprağı, fesleğen, tavuklu kâse | Yaprak üst kenarından çevrilir; onay işareti çizilir ve oturur |
| 4 · Bütçe yönetimi | kahve, ₺ para (cüzdanın arkasında), cüzdan, kruvasan | Para düz bir çizgide düşer, cüzdanın arkasına girer (yarısı görünür kalır) ve hafifçe yaylanır; cüzdan esner |
| 5 · Sepet | kumaş, paket (maskeli), sepet, kulp, ürün sayısı rozeti (yalnız sepet doluyken) | Paket sepetin ön kenarının arkasına iner; kulp bağlantı noktalarından kalkar ve sallanarak durur |

Yerleşim notları:

- Dış öğe (`.pb-l--ad`) yalnız konum/ölçü/açı taşır; hareket içteki görsele uygulanır. Bir katmanı taşımak için
  `m50.css` içinde o satırdaki `right / top / width` (afiş genişliğinin yüzdesi, `cqw`) değiştirilir.
- Takvim yaprağı takvim görselinin yüzdeleriyle hizalanır (`.pb-cal__page`). Para ve paket, üst kenarı afişin
  dışında, alt kenarı cüzdan/sepet kenarında olan bir maske kutusunun içindedir (`.pb-coinbox`, `.pb-packbox`).
- Hiçbir katman afişin kenarından kesilmez ve yazıya/düğmeye girmez (320–430 px'te otomatik test). Maskot
  yalnız alttan zemine oturur; kâse görseli kendi kırpımı gereği sağ alt köşeye yaslıdır.
- Henüz gösterilmemiş afiş, hareketin ilk karesinde bekler (`.is-pre`); afiş görünür olunca nesneler yerine
  hareketle gelir. Hareket kapalıyken doğrudan sabit kompozisyon gösterilir.
- Zemin desenleri (ışınlar, dalga, krem/turuncu geçiş), fırça darbesi ve tırtıklı rozet CSS/SVG ile çizilir;
  görsel dosyası değildir.

## Doğrulananlar ve doğrulanmayanlar

- Otomatik testler: `tests/m50.test.ts`, `e2e/m50.spec.ts` ve M50'ye uyarlanan eski afiş testleri
  (`e2e/m34-m37.spec.ts`, `e2e/m43-m45.spec.ts`, `e2e/m33.spec.ts`, `tests/home.test.ts`, `tests/gorsel.test.ts`,
  `tests/m34-m37.test.ts`). 320/360/390/430 px genişliklerde ölçülür.
- **Gerçek telefonda, Expo Go'da ve Windows uygulamasında denenmedi.** 60 FPS ölçümü yapılmadı; hareketler
  yalnız bileşik (compositor) özellikleriyle yazıldı.
