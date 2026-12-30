# NEYSEK · Görsel kütüphanesi (Aşama 7)

Tarih: 28.11.2026. Bu belge yemek ve kapak görsellerinin kaynağını, eşleştirme kurallarını ve bakımını anlatır.

## 1. Sonuç

| Ölçü | Aşama 7 öncesi | Aşama 7 sonrası |
|---|---|---|
| Görselsiz ürün (279 gerçek üründen) | 145 | 3 (bilerek ikon: Affogato, Matea, Compana) |
| Yanlış türde görsel | 47+ (Türk kahvesine filtre kahve, tatlılara brownie, yumurtaya tost…) | 0 (otomatik testle denetlenir) |
| En çok kullanılan tek görsel | Latte: 71 ürün | En fazla 20 ürün (aynı türün varyasyonları, ör. aromalı milkshake'ler) |
| Kapağı olmayan şube (22'den) | 8 | 0 |
| Aynı kapağı paylaşan şube | — | 0 |
| Yeni görsel | — | 71 WebP · 2,07 MB (6–82 KB, ortalama 29 KB) |

Marka, şube, menü, fiyat ve değerlendirme verilerine dokunulmadı. Yalnız 13 şubenin `cover_key` (temsili kapak) alanı değişti.

## 2. Kaynak araştırması

| Kaynak | Karar | Neden |
|---|---|---|
| Menü Haritası (menuharitasi.com) | Kullanılmadı | Site menü ve fotoğrafların restoranlardan ve QR menü sağlayıcılarından alındığını belirtiyor; görsellerin sahibi değil ve yeniden kullanım izni vermiyor ("Tüm hakları saklıdır"). |
| Restoranların resmî siteleri ve dijital menüleri | Kullanılmadı | Yeniden dağıtım izni yok. Yazılı izin alınırsa görsel yönetim panelinden "İşletmenin gerçek fotoğrafı" olarak, kaynak bağlantısıyla yüklenebilir. |
| Mevcut NEYSEK kütüphanesi (yapay zekâ ile üretilmiş 30 görsel) | Korundu | Doğru eşleşenler (latte, filtre kahve, brownie, tost, ayran, patates, menü kapakları) değiştirilmedi. |
| Pexels | **Kullanıldı** | Pexels Lisansı: ücretsiz, ticari kullanım ve düzenleme serbest, atıf zorunlu değil. Yasak olanlar: düzenlenmemiş kopyayı satmak, kişilerin/markaların ürünü desteklediğini ima etmek, başka stok sitelerinde yeniden dağıtmak. NEYSEK bunların hiçbirini yapmaz. |
| Unsplash | Kullanılmadı | Lisans uygun, ancak aramalarda ücretli "Unsplash+" görselleri karışıyor; tek kaynakla ilerlemek kaydı sadeleştirdi. |

Ücretli API, hesap, anahtar veya otomatik toplu veri çekme kullanılmadı. Adaylar Pexels'in arama sayfalarından tek tek incelendi; seçilen her fotoğraf küçük önizlemeyle gözle kontrol edildi. Başlığı yanıltıcı ya da marka logosu içeren adaylar elendi.

**Kayıt:** `data-review/gorsel-kaynaklari.json` — her görselin dosya adı, Pexels kimliği, başlığı, fotoğrafçısı, kaynak sayfası ve lisansı.

## 3. Temsili görsel ilkesi

- Bu görsellerin hiçbiri işletmenin kendi mekânı veya porsiyonu değildir. Arayüzde her zaman **"Temsili görsel"** etiketiyle gösterilir.
- Gerçek restoran fotoğrafı yalnız işletme izni ve kaynak bağlantısıyla, yönetim panelinden yüklenir.
- Emin olunamayan ürünlerde yanlış fotoğraf yerine NEYSEK ikonu gösterilir. Örneğin Affogato için uygun ve markasız bir fotoğraf bulunamadı.

## 4. Eşleştirme kuralları (`src/data/images/registry.ts`)

`resolveDishImage` sırası:

1. İzinli gerçek fotoğraf.
2. Kimlikle eşleşen kütüphane görseli.
3. **Ürün türü kuralları (`TYPE_RULES`)**.
4. Eski ad ve kategori kuralları.
5. İkon.

Türk ve İngilizce küçük harf birlikte denenir ("Ice Tea" ve "Ihlamur" doğru eşleşir).

| Tür | Görsel | Örnek ürünler |
|---|---|---|
| Türk kahvesi | `turk-kahvesi` | Türk kahvesi, duble, aromalı, damla sakızlı, dibek, menengiç, sütlü kahve |
| Espresso | `espresso` | Espresso, double, macchiato, cortado |
| Sütlü sıcak kahve | latte (mevcut), `cappuccino`, `kremali-kahve` | Latte çeşitleri, flat white / cappuccino / mocha, viennese, con panna |
| Filtre / demleme | filtre (mevcut), `demleme-kahve` | Filtre kahveler, americano / V60, Chemex |
| Buzlu kahve | `buzlu-latte`, `buzlu-siyah-kahve`, `frappe` | Ice latte, ice mocha / ice americano, cold brew / frappe |
| Matcha | `matcha-latte`, `buzlu-matcha` | Sıcak ve soğuk ayrı |
| Çay | `cay`, `yesil-cay`, `bitki-cayi`, `meyve-cayi`, `chai-latte` | Çay, fincan çay / yeşil, oolong / papatya, ıhlamur / kuşburnu, hibiscus / chai, sütlü çay |
| Sıcak süt bazlı | `salep`, `sicak-cikolata` | Salep, ballı süt / sıcak çikolata |
| Soğuk | `limonata`, `mojito`, `mocktail`, `frozen`, `smoothie`, `milkshake`, `ice-tea` | — |
| Meyve suyu / su / gazlı | `portakal-suyu`, `nar-suyu`, `meyve-suyu`, `su`, `soda`, `kola`, `gazli-icecek` | Markasız görseller |
| Hamur işi | `pogaca`, `simit`, `borek`, `sigara-boregi`, `kruvasan`, `kruvasan-tabagi`, `pizza` | — |
| Kahvaltı / yumurta | `kahvalti-tabagi`, `serpme-kahvalti`, `sahanda-yumurta`, `sucuklu-yumurta`, `menemen`, `omlet` | — |
| Atıştırmalık | `kizartma-tabagi`, `citir-tavuk` | Tost (mevcut sandviç), patates (mevcut) |
| Tatlı | `tiramisu`, `cheesecake`, `san-sebastian`, `magnolia`, `sufle`, `mus-dome`, `mozaik-pasta`, `pasta-dilim`, `kek`, `yaban-mersinli-tart`, `dondurma` | Brownie (mevcut) yalnız brownie'de |
| Lokanta | `tabldot` | Kent Lokantası günün menüsü |

**Kapaklar** (`temsili__kapak-*`):

| Şube | Kapak |
|---|---|
| Kurtuluş Pide | Pide |
| Baydöner | Döner |
| Bursa Kebap Evi | İskender |
| Arby's | Roast beef sandviç |
| Pasaport Pizza / Terra Pizza | İki farklı pizza |
| Mantı Keyfi | Mantı |
| Kumpir Box | Kumpir |
| Komagene / Tatlıses | İki farklı çiğ köfte |
| Popeyes | Çıtır tavuk |
| Tavada Tavuk | Tavuk sote |
| Mado | Dondurma |

Diğer 9 şubenin mevcut doğru kapakları korundu.

## 5. Kalite ve performans

- 4:3 oranında **esnetmeden** kırpılır, 720×540 piksel, WebP (kalite 74; 90 KB üstündeyse kademeli düşer). EXIF ve konum verisi yazılmaz.
- Yemeğin kenarda kaldığı fotoğraflar için kırpma odağı: `data-review/gorsel-odak.json`.
- Kartlarda `object-fit: cover`; görsele özel `object-position` gerekirse `registry.ts` içindeki `POS` tablosunda.
- Görseller uygulamanın içine gömülür. Supabase Storage kotası kullanılmaz, dış bağlantıya bağımlılık yoktur, kırık bağlantı oluşmaz. `<img loading="lazy" decoding="async">` ile ekrana gelince yüklenir. Bir görsel yüklenemezse FoodImage sıradakine, o da yoksa ikona düşer.
- Her dosya bir kez içe aktarılır. Tek dosyalık paylaşım derlemesinde de bir kez gömülür.

## 6. Yeni görsel ekleme

1. Pexels'te uygun, markasız ve yazısız bir fotoğraf seç. `data-review/gorsel-kaynaklari.json` dosyasına ekle (dosya, Pexels kimliği, fotoğrafçı, sayfa, lisans).
2. `node scripts/gorsel-indir.mjs` — yalnız `images.pexels.com` adresinden ham dosyayı `gorsel-ham/` klasörüne indirir. Bu klasör git, paket ve ZIP dışındadır.
3. `python3 scripts/gorsel-isle.py` — WebP üretir (Pillow gerekir).
4. `registry.ts` içine içe aktarma ve `LIB` kaydını ekle; gerekiyorsa `TYPE_RULES` kuralını ekle.
5. `npm test` — `tests/gorsel.test.ts` dosya, boyut, lisans kaydı, tür eşleşmesi, sıcak/soğuk ayrımı ve kapak tekrarını denetler.

Yönetim panelinde şube düzenlerken "Temsili kapak" alanı kütüphane listesinden seçilir ve önizlenir. Kütüphanede olmayan anahtar için uyarı gösterilir.

## 7. Aşama 7.0.1 · Yeni türler ve çeşitlilik

- **70 yeni fotoğraf** (toplam 141 temsili, ≈4,0 MB): burger/burger menü/cheeseburger, tavuk sandviç, kanat, soğan halkası, peynir çubuğu, şalgam, dilim pizza, künefe, baklava, sütlaç, profiterol, Adana kebap, gözleme, waffle, lahmacun, tavuk dürüm, mercimek çorbası, çoban/mevsim salata, kaşarlı tost, sandviç, ızgara köfte; ayrıca kahve, çay, soğuk içecek, tatlı, iskender, kumpir, pide, mantı, roast beef, çıtır tavuk için alternatifler. Hepsi Pexels Lisansı; kayıt `data-review/gorsel-kaynaklari.json` (`stage: "7.0.1"`).
- Marka logosu görünen iki fotoğraf kırpıldı (`data-review/gorsel-odak.json`, 3. değer yakınlaştırma).
- **Alternatif havuzu (`ALTS`)**: yalnız aynı türü gösteren fotoğraflar. `variantFor` ürün kimliğine göre sabit seçer (aynı ürün her ekranda aynı görsel). `diversify` listede önceki kartla aynı görsel gelirse aynı türün başka fotoğrafına geçer. Havuzu tek fotoğraf olan türlerde (ör. künefe, tavuk sote) tekrar kaçınılmazdır.
- İçeriği belirsiz kampanya menüleri (Combo, Fenomen, Fırsat, Çocuk menü), tako, kazandibi, yoğurt: yanlış fotoğraf yerine ikon.
- **Ölçüm** (gerçek 4 menü, 279 ürün): farklı görsel 65 → 97; art arda aynı görsel 139 → 15; bir görselin en çok kullanıldığı ürün sayısı 20 → 11. Sunum ek menüleri (252 ürün): 92 farklı görsel, art arda 15, ikon 9.
- Son görsel denetimi Aşama 7.2.5'te yapılacak.

## 8. Aşama 7.2.1 · Giriş ekranı görseli

- Kullanıcının NEYSEK giriş ekranı için hazırlayıp sağladığı görsel (PNG, 1199×1312). Kırpılmadı, renkleri değiştirilmedi; yalnız WebP'ye dönüştürüldü: `giris-burger-1200.webp` (≈170 KB) ve `giris-burger-800.webp` (≈86 KB). Kayıt `gorsel-kaynaklari.json` › `ozel` (özgün dosyanın SHA-256 özeti dahil).
- Önceki denemelerdeki Pexels fotoğrafları (#18713428, #19247579) artık kullanılmıyor.
- Yalnız giriş ekranında dekoratif (alt metin boş) olarak kullanılır; bir işletmeye ait fotoğraf olarak sunulmaz.

## 9. Aşama 7.2.5 · Sabit atama ve aroma uyumu

- Katalog ürünlerinin görseli `scripts/gorsel-ata.ts` ile üretilen sabit tablodan gelir (`src/data/images/assignments.ts`; örnek menüler
  `src/presentation/gorselAtamalari.ts`). Tür kuralı ya da katalog değişince `npm run gorsel:ata`; `tests/gorsel.test.ts` güncelliği denetler.
- `poolFor(tür, ad)`: aynı türün alternatifleri arasından aromaya/malzemeye uyanlar (`TONE`). Kural doğrudan bir alternatifi gösteriyorsa o fotoğraf sabittir.
- Tabloda olmayan (yeni/dinamik) ürünler eskisi gibi tür kuralı + kimlik özetiyle çözülür.
- Dürüst karşılığı olmayan ürün `null` kuralıyla yer tutucu alır. Ayrıntı ve ihtiyaç listesi: `docs/GORSEL_DENETIM_7_2_5.md`.

## 10. M16.1 · Eksik ürün görselleri (8 Aralık 2026)

- **7 yeni temsili fotoğraf** (toplam 148): `affogato`, `tirnak-pide`, `yogurt`, `pirinc-pilavi`, `bulgur-pilavi`, `sarimsakli-ekmek`, `dilim-pizza-tabak`.
- 11 ürün görsel aldı; 6 ürün (Pilav Üstü Döner, Yayla Çorbası, Beyaz Çikolata, Matea, Fırsat Menü, Bi' Çift Tatlı Menü) ve Compana,
  Beyaz Sıcak Çikolata, Kazandibi bilerek yer tutucuda. Ayrıntı, gereken fotoğraflar ve hedef dosya yolları: `docs/GORSEL_M16_1.md`.
- Aday indirme yardımcıları: `NEYSEK_GORSEL_INDIR.bat`, `scripts/gorsel-aday-indir.mjs`, `data-review/gorsel-adaylari-m16-1.json`.
- **2. tur — kullanıcının sağladığı 5 görsel** (toplam 153): `pilav-ustu-doner`, `yayla-corbasi`, `beyaz-cikolata`, `beyaz-sicak-cikolata`,
  `kazandibi`. Bunlar yapay zekâ ile üretilmiştir (Pexels değil); `gorsel-kaynaklari.json` içinde `kaynak: "yapay-zeka"`, `aiGenerated: true`
  ve özgün dosya SHA-256 özetiyle kayıtlıdır. `scripts/gorsel-indir.mjs` bunları indirmeye çalışmaz; ham dosyalar `gorsel-ham/` altında.
  Paketteki tako görseli ürünle uyuşmadığı için kullanılmadı. Görselsiz kalan: Matea, Compana, Fırsat Menü, Bi' Çift Tatlı Menü.

## 11. 7.3.3 · M23 ve M25 (14 Aralık 2026)

- **M25:** görselsiz kalan dört ürün (Matea, Compana, Fırsat Menü, Bi' Çift Tatlı Menü) pasifleştirildi → aktif katalogda görselsiz ürün
  yok (atama dosyaları 275 + 250 ürün; boş değer yok). Bu ürünler için görsel aranmadı.
- **M23:** `kapak-cig-kofte-2` (Pexels #30028943) çiğ et izlenimi verdiği için KULLANIM DIŞI; anahtar `registry.ts` içinde
  `kapak-cig-kofte` fotoğrafına yönlenir, dosya pakete girmez (kaynak kaydında `kullanim` notu). Kullanılan temsili görsel sayısı 153 → 152.
  Çiğ köfte ürünlerinin çeşitlendirilmesi yeni fotoğraf bekliyor: adaylar `data-review/gorsel-adaylari-m23.json`
  (`NEYSEK_GORSEL_INDIR.bat`), gereken görseller `docs/GORSEL_M23.md`.
- `scripts/gorsel-aday-indir.mjs` artık liste adı alır (`m23` varsayılan, `m16-1` eski liste).
- **M23 ikinci adım (14 Ara):** kullanıcının sağladığı 4 yapay zekâ üretimi temsili çiğ köfte görseli eklendi (`cig-kofte-durum`,
  `cig-kofte-sis`, `cig-kofte-aile-tabagi`, `doritoslu-tako`); kullanılan temsili görsel sayısı 152 → 156, yapay zekâ üretimi kayıt 5 → 9.
  14 çiğ köfte ürünü 1 → 5 farklı görsel kullanıyor. `kapak-cig-kofte-2` anahtarı artık `cig-kofte-aile-tabagi` görseline yönlenir
  (Tatlıses kapağı). Paketteki iki görsel (üç dürüm, Doritoslu rulo dürüm) eşleşen ürün olmadığı için kayıt defterine alınmadı.
- **Aktarım üstverisi (C2PA):** bu bilgisayara aktarılan görsellerin sonunda ~5,8 KB'lık kaynak bilgisi parçası bulunabilir (görüntü
  verisi değişmez). `npm run gorsel:temizle` kütüphanedeki tüm `.webp` dosyalarından bu parçayı kayıpsız siler (`--check` yalnız raporlar).

