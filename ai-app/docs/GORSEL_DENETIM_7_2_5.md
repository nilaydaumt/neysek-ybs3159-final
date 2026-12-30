# Aşama 7.2.5 · Yemek görselleri denetimi ve kalite iyileştirmesi

Tarih: 8 Aralık 2026. Kapsam: aktif katalog (20 marka / 20 şube; normal 277 ürün, sunum 529 ürün; Kent Lokantası arşivde).
Canlı veritabanına yazılmadı; fiyat, menü, işletme ve değerlendirme verisi değişmedi; Planım ve bütçe hesaplarına dokunulmadı.

## 1. Kısıt (açık beyan)

Bu aşamada **yeni fotoğraf temin edilemedi ve üretilemedi**: çalışma ortamından Pexels'e erişim kapalıydı, bilgisayara indirme
denemesi izin denetimine takıldı, görsel üretim aracı yok. Bu yüzden yalnız mevcut kütüphane (171 görsel) kullanıldı. Uygun fotoğrafı
olmayan ürüne yanlış fotoğraf konmadı; yer tutucu gösterildi ve ihtiyaç §6'da listelendi.

## 2. Yöntem

1. Kütüphanedeki 171 görselin tamamı gözle incelendi (4:3 kart kırpımı ve kare kırpım ayrı ayrı).
2. 529 ürünün ad ↔ görsel eşleşmesi çıkarıldı; yanlış ve zayıf eşleşmeler düzeltildi.
3. Geliştirme sonrası **bağımsız denetim**: ayrı bir denetçi ajan, dosya adlarını görmeden 18 kontak sayfasında 529 hücreyi inceledi;
   bulduğu 10 "yanlış" eşleşmenin hepsi giderildi (§4), "zayıf" bulguları §6'da.
4. Playwright ile normal ve sunum modunda 320 / 390 / 430 px ve 1280 px'te ana sayfa, Keşfet, 10 restoran detayı, Planım, arama,
   Yemek Asistanı ve haftalık ekran tarandı: kırık görsel 0, esnemiş görsel 0, yatay taşma 0, başarısız görsel isteği 0.

## 3. Ne değişti

- **Sabit görsel ataması** (`scripts/gorsel-ata.ts` → `src/data/images/assignments.ts`, sunum için `src/presentation/gorselAtamalari.ts`):
  her katalog ürününün görseli sabittir. Aynı ürün ana sayfa, Keşfet, detay, arama, Planım ve Yemek Asistanı'nda aynı görseli alır
  (önceden listelerdeki "art arda aynı olmasın" düzeltmesi yüzünden ekrana göre değişebiliyordu). Menü içinde uygun fotoğraflar dengeli
  dağıtılır; bir önceki kartla aynı fotoğraf yalnız başka uygun fotoğraf yoksa gelir. Örnek menü kimlikleri normal pakete girmez.
  Katalog değişince: `npm run gorsel:ata` (test güncel olup olmadığını denetler).
- **Aroma/renk uyumu** (`poolFor`): çikolatalı milkshake koyu, muzlu/vanilyalı açık renkli; mango/blueberry smoothie çok renkli;
  naneli limonata naneli, diğerleri sade; margarita etsiz, sucuklu etli pizza; kıymalı/kaşarlı/karışık pide ayrı fotoğraflar;
  papatyalı fotoğraf yalnız papatya çayında.
- **Tür düzeltmeleri:** Roast Beef Salata (sandviç → salata), Popchicken (burger → çıtır tavuk), 3 Kalp Mini Burger (dana → tavuk burger),
  Iced Chocolate / Iced White Chocolate (çok renkli kavanoz → koyu / krem), Oralet ve Elma Çayı, havuç suyu, Sprite/Gazoz (sarı → renksiz),
  Lotus Cheesecake (kırmızı meyveli → sade), Tavuklu Sandviç, Mercimek Çorbası (gerçek mercimek fotoğrafı), Maxi Ekonomix Menü (içeriği
  açıklamada yazdığı için tavuk burger görseli).
- **Yanlış fotoğraf yerine yer tutucu:** Tırnak Pide, Yayla Çorbası, Pirinç Pilavı, Bulgur Pilavı, Pilav Üstü Döner, Beyaz Sıcak Çikolata,
  Beyaz Çikolata.
- **Zayıf fotoğraflar havuzdan çıkarıldı** (dosyalar duruyor): `espresso-3` (uzakta küçücük fincan), `citir-tavuk-2` (ne olduğu seçilemiyor).
- **Yer tutucu tasarımı:** krem zemin, beyaz rozet içinde marka yeşili ikon; ürün adına göre menü / çorba / kahve / genel ikon.
- **Kadraj:** kare kırpımda ürünü dışarıda kalan 4 fotoğrafa odak (`POS`): çay, kruvasan, mojito, soda-2.

## 4. Önce / sonra

| Ölçü (529 ürün) | Önce | Sonra | Not |
|---|---|---|---|
| Yanlış eşleşme (tür/ana malzeme/renk açıkça çelişiyor) | 5 şüpheli + denetimde bulunan 10 | 0 bilinen | 5 şüphelinin durumu aşağıda |
| Görselsiz (yer tutuculu) ürün | 12 | 18 | 1 ürün görsel kazandı, 7 ürün yanlış fotoğraf yerine yer tutucu aldı |
| Aynı işletmede tekrar eden görsel grubu | 111 | 100 | |
| Tekrar grubundaki fazladan ürün | 196 | 189 | |
| En büyük tekrar grubu | 7 | 7 | çiğ köfte (tek fotoğraf) |
| Art arda aynı görsel | 41 | 57 | **arttı**: aromaya uymayan alternatifler artık kullanılmıyor; kalanların hepsinde başka uygun fotoğraf yok (testle denetlenir) |
| Üründe kullanılan benzersiz görsel | 156 | 151 | 2 zayıf fotoğraf çıkarıldı; bazı alternatifler aroma kısıtıyla devre dışı |
| Kütüphane dosya sayısı / boyutu | 171 / ≈5,7 MB | 171 / ≈5,7 MB | yeni görsel yok, silinen dosya yok |

Önceki raporun 5 şüpheli eşleşmesi:

| Eşleşme | Karar |
|---|---|
| Roast Beef Salata → roast beef sandviç | **Düzeltildi** (yeşil salata; etli salata fotoğrafı yok) |
| Iced (White) Chocolate → milkshake kavanozları | **Düzeltildi** (koyu / krem renkli içecek) |
| Çiğ Köfte Dürüm → çiğ köfte porsiyonu | **Çözülemedi**: fotoğraf gerçekten çiğ köfte ama dürüm değil; dürüm fotoğrafı yok |
| Sütlü Americano / Sütlü Filtre → latte | **Çözülemedi**: aynı aile (sütlü kahve); latte art'sız fotoğraf yok |
| Sıcak Süt + Bal → salep | **Çözülemedi**: aynı aile (sıcak süt); ayrı fotoğraf yok |

## 5. Afişler (kullanıcı kararıyla uygulandı)

- **"Bugün ne yesek?":** hazırlanan A/B/C alternatifleri seçilmedi; kullanıcının yüklediği referans tasarım uygulandı. Afiş gerçek HTML/CSS:
  oran 698×323 (referanstan ölçüldü), dalgalı üst kenar `clipPath`, üstte turuncu → krem şerit (SVG), referanstan örneklenen koyu yeşil
  ışıklı zemin, başlık gerçek metin (`h1`, "Bugün" krem · "ne" turuncu eğik · "yesek" krem · "?" turuncu), fırça darbesi alt çizgi ve üç
  vurgu çizgisi. Ölçüler afiş genişliğine göre (`cqw`) ölçeklenir. Kâse + kumaş kompozisyonu referans görselden ayrılıp saydam zeminli
  WebP yapıldı (`src/assets/banner/afis-kase.webp`, 752×662, ≈116 KB); maske/bulanık geçiş yok, referanstaki konum ve ölçüyle yerleşir.
- **Haftanın Öğrenci Dostu (B):** yay kesimli sağ panel + ince çizgi. Kazanan varsa kazananın kapağı (turuncu çizgi), yoksa tabak halkaları
  içinde kupa çizimi (soluk çizgi; fotoğraf yok, hiçbir restoran kazanan gibi gösterilmez). Metin ve panel ayrı sütunlardır, taşma yok.
- **Teknik kısıtlar:** (1) kâse görselinin kaynağı referans ekran görüntüsü; kâse alanı ≈376×331 px olduğundan 2 kat büyütülerek kaydedildi,
  3x ekranlarda ve masaüstünde hafif yumuşak görünür — daha yüksek çözünürlüklü özgün dosya gelirse aynı adla değiştirilebilir. (2) Font
  ailesinde italik dosya yok; "ne" aynı fontun eğik çizimiyle (`skewX`) gösterilir. (3) Referanstaki zemin dokusu (ince gren) uygulanmadı.
  (4) Afiş referans oranına geçtiği için ≈35 px yükseldi; altındaki içerik o kadar aşağı kaydı. (5) `cqw` birimi eski tarayıcılarda yoksa
  `vw` tabanlı yedek ölçüler devreye girer.
- Giriş ekranına dokunulmadı. Seçilmeyen alternatiflerin prototipi kayıt için `data-review/asama-7-2-5/afis-prototip/` altında duruyor (pakete girmez).

## 6. Çözülemeyen görsel ihtiyaçları (yeni fotoğraf gerekir)

- **Yer tutuculu 18 ürün:** Compana, Affogato, Matea (içeriği bilinmiyor / fotoğraf yok); Beyaz Sıcak Çikolata, Beyaz Çikolata;
  Doritoslu Tako Menü, Bi' Çift Tatlı Menü; Yoğurt, Tırnak Pide; Pilav Üstü Döner, Pirinç Pilavı, Bulgur Pilavı; Fırsat Menü,
  Combo Menü, Fenomen Menü, Çocuk Menü (içerikleri bilinmiyor); Yayla Çorbası; Kazandibi.
- **Tek fotoğraflı türler (tekrar kaçınılmaz):** çiğ köfte (13 ürün), tavuk sote (5), salep (4), yeşil çay (5), sufle, künefe, sütlaç,
  kumpir (2 fotoğraf / 6 ürün), mantı, gözleme, waffle.
- **Zayıf ama aynı türde kalanlar:** çiğ köfte dürüm; sütlü filtre/americano/Nescafe; ballı süt; macchiato/cortado (sade espresso);
  White Mocha (koyu); çilekli/yaban mersinli limonata ve meyveli sodalar (sade); meyveli milkshake'ler (çok renkli kavanozlar);
  sarı/yeşil/mor frozen (çok renkli üçlü bardak); curly/tırtıklı patates (düz patates); Roast Chicken (çıtır tavuk burger);
  kızarmış mantı, su böreği, gözleme (pişirme anı), dondurmalı irmik helvası; şişe/kutu içecekler (bardakta);
  etli pizza fotoğrafı soluk; markaya özel kokteyl ve kup tatlı adları (içerik bilinmiyor, genel fotoğraf).
- **Düşük çözünürlük:** ilk 30 görsel (yapay zekâ ile üretilmiş, ≈347×437) kartlarda yeterli; büyük kapak alanında yumuşak görünür.
  7 şubenin kapağı bu gruptan. Yeniden üretim/değişim gerekir.
- **Kapak:** Tatlıses Çiğ Köfte kapağı (`kapak-cig-kofte-2`) çiğ et gibi görünebiliyor. Kapak anahtarı canlı veride tutulduğu için
  bu aşamada değiştirilmedi (canlıya yazma yasak); değişiklik onay gerektirir.
- Kullanılmayan 16 kütüphane görseli (eski demo yemekleri, `tabldot`, çıkarılan 2 zayıf fotoğraf vb.) silinmedi.

## 7. Kaynak ve lisans

Yeni görsel eklenmedi. Mevcut kayıt değişmedi: 141 Pexels görseli `data-review/gorsel-kaynaklari.json` (Pexels Lisansı), 30 görsel önceki
aşamalarda yapay zekâ ile üretilmiş kütüphane, giriş ekranı görseli kullanıcı tarafından sağlandı. Hepsi "Temsili görsel" etiketiyle gösterilir.
Afiş prototiplerindeki tabak kesimleri mevcut Pexels ham dosyalarından (ızgara köfte, omlet, salata) türetilmiştir; onaylanırsa kayda eklenecek.

## 8. Testler

`npm test` 129/129 (7.2.5 için 5 yeni test: atamalar güncel ve 529 ürünü kapsıyor; her atama türüne/aromasına uygun havuzdan; listeler
sabit görseli değiştirmiyor ve kaçınılabilir art arda tekrar 0; düzeltme örnekleri). Sunucu testleri 82/82. Playwright 92 geçti / 4 atlandı
(afiş değiştiği için ana sayfa üst bölüm referansı 4 projede incelenip yenilendi; diğer referanslar değişmedi). Tür denetimi, sunum fikstürü, sunum derlemesi, gizli bilgi ve demo-veri taramaları temiz.
