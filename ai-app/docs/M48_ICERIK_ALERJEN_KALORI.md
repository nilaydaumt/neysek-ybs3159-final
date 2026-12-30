# M48 · İçerik, alerjen ve kalori bilgisi (26.12.2026)

İstek: "içerik ve alerjen bilgisi ekleyelim her yemeğe, bir de kalori". Seçilen kapsam: **zincirlerde gerçek değer, yerel işletmelerde
tahmin**; gösterim: **"≈" işaretiyle, kısa**.

## Ekranda ne var

- **Restoran menüsü** (her satır): kalori satırı (`765 kcal` ya da `≈ 500–800 kcal`) ve altında alerjen satırı
  (`Olası alerjen: gluten, süt`). Bilgi üretilemeyen üründe kalori satırı hiç çıkmaz; alerjen için "Alerjen bilgisi yok" yazar.
- **Yemek detayı** ("İçerik ve alerjen" kutusu): Kalori · İçerik / Tipik içerik · Alerjen / Olası alerjen. Altında tek kısa not:
  "≈ yaklaşık bilgidir; işletmeye göre değişir. Alerjin varsa işletmeye sor." Kullanıcının kaçındığı bir içerik listede varsa
  turuncu "Kaçındığın içerik olabilir: …" satırı çıkar.

## İki kaynak, karıştırılmaz

| | Kaynak | Ekranda |
|---|---|---|
| Resmî | Markanın kendi sitesi — `src/data/nutrition/official.ts` | işaretsiz: `765 kcal`, "İçerik", "Alerjen" |
| Tahmin | Ürün adı ve bölümüne göre kural — `src/lib/nutrition.ts` | `≈ 500–800 kcal`, "Tipik içerik", "Olası alerjen" |

Resmî kayıt yalnız kendi işletmesinde geçerlidir; aynı adlı ürün başka işletmede tahmin olarak gösterilir.

### Resmî veri (26.12.2026'da okundu) — 36 ürün

| Marka | Kaynak | Ne alındı |
|---|---|---|
| Burger King | burgerking.com.tr "Besin Değerleri" ve ürün sayfaları | 15 üründe kalori; 2 üründe içerik |
| Popeyes | popeyes.com.tr ürün sayfaları | 10 üründe kalori |
| Arby's | arbys.com.tr ürün sayfaları | 8 üründe kalori; 3 üründe içerik |
| Terra Pizza | markanın Migros Yemek sayfalarındaki ürün açıklamaları | 3 üründe içerik ve alerjen (kalori 100 g başına verildiği için alınmadı) |

- "Menü" satırlarının bir kısmı markanın yayımladığı **toplamdır** (ör. Whopper® Menü 1279 kcal = sandviç + orta patates + orta
  Coca-Cola). Bir kısmı resmî bileşen değerlerinden **toplanarak** hesaplandı (ör. Double Whopper® Menü); bunlar ekranda "Resmî bileşen
  değerlerinin toplamı; içecek seçimine göre değişir." notunu taşır. Parça başı değerden hesaplananlar da notludur.
- **Burger King, Popeyes ve Arby's Türkiye sitelerinde alerjen tablosu bulunamadı.** Bu yüzden bu markalarda alerjen satırı resmî
  değildir, "Olası alerjen" olarak yazılır.
- **Resmî kaynak bulunamayan zincirler:** Mado, Baydöner, Komagene, Tatlıses Çiğ Köfte, Pasaport Pizza, Tavada Tavuk. Hepsi tahminle
  gösteriliyor. Başka ülkenin (ABD, Kıbrıs) ya da başka markanın tabloları kullanılmadı.

### Tahmin nasıl yapılıyor

- Ürün adı yaklaşık 110 kuraldan biriyle eşleşir (ör. "iskender", "latte", "lahmacun"); kural tipik porsiyon için kalori aralığı,
  tipik içerik ve olası alerjen verir. Ad tanınmazsa menü bölümüne bakılır (tatlı, mocktail); o da yoksa **hiçbir şey yazılmaz**.
- Düzeltmeler: "1,5 / duble / XL / büyük" yukarı, "mini / küçük / kids" aşağı; "Menü" sözcüğü patates + içecek ekler; "(1000 g)" gibi
  gramaj yazan çiğ köftede kalori gramajdan; "A + B + C" biçimindeki adlarda parçalar toplanır.
- Olası alerjen listesi, kuralın listesi ile M29'daki ad taramasının (`analyzeFood`) birleşimidir.
- Kapsam: 536 üründen 522'sinde kalori bilgisi var (36'sı resmî). Kalorisiz kalan 14 ürün içeriği belli olmayan kampanya menüleridir
  ("Fırsat Menü", "Combo Menü", "Günün menüsü" gibi).

## Sınırlar (bilerek)

- Tahmin **hiçbir zaman** "alerjen yok / içermez" demez; liste boşsa satır yazılmaz. Birim testi bunu kod düzeyinde de denetler.
- Kalori aralıkları ölçüm değildir; genel porsiyon bilgisine dayanır. Yerel işletmelerin gerçek tarifleri bilinmiyor.
- Bütçe önerileri ve "kaçındıklarım" filtresi **değişmedi** (M29 mantığı aynen duruyor); bu çalışma yalnız gösterim ekler.
- Veritabanı şeması, sunucu, fiyatlar ve canlı Supabase değişmedi. Bilgi uygulama içinde hesaplanır.

## Dosyalar

Yeni: `src/lib/nutrition.ts`, `src/data/nutrition/official.ts`, `src/styles/m48.css`, `tests/m48.test.ts`, `e2e/m48.spec.ts`.
Değişen: `src/features/dishes/DishDetail.tsx`, `src/features/venues/VenueDetail.tsx`, `src/features/catalog/loadCatalog.ts`
(ürüne `category` alanı), `src/domain/types.ts`, `src/main.tsx`, `e2e/m39-m42.spec.ts` (yemek detayı beklentisi).

Resmî değer eklemek için: `official.ts` içinde işletme kimliği altına menüdeki **tam ürün adıyla** kayıt eklenir; birim testi adın
menüde bulunduğunu ve kaynak adresinin markanın alanı olduğunu denetler.
