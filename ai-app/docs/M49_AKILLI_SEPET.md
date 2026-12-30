# M49 · Akıllı sepet ve yemek platformlarına yönlendirme (26.12.2026)

İstek metninde bu iş "M46" olarak geçiyor; M46 adı Tavada Tavuk görselleri için kullanıldığından dosyalarda **M49** adını taşıyor.

## Ne eklendi

1. **Sepet düğmesi** — Ana Sayfa ve Keşfet'in sağ üstünde, restoran ve yemek detayında favori düğmesinin yanında. Mevcut ikon
   ailesinden çanta; ürün varsa turuncu adet göstergesi, boşken gösterge yok. Ürün eklenince kısa bir sıçrama. Alt menüye sekme eklenmedi.
2. **Sepet = Planım'ın hızlı görünümü.** Sepetin kendi kaydı yoktur: bugünün "planlandı" kalemlerini gösterir. Geçmiş harcamalar ve
   başka günlerin planları görünmez. Adet artırmak Planım'a aynı üründen bir kalem ekler, azaltmak son kalemi siler. Bu yüzden iki
   taraf her zaman aynıdır ve aynı tutar iki kez sayılamaz.
3. **Sepet penceresi** — aşağıdan açılır, en çok ekranın %85'i. Ürünler restorana göre gruplu; her grubun ara toplamı ayrı. Birden
   fazla restoran varsa her grubun kendi "Bu restorandan sipariş ver" düğmesi ve "Her restoranın siparişi ayrı verilir." notu var.
   Altta toplam, kalan bütçe, bütçeye uygunluk, "Siparişe geç" ve "Planımı görüntüle". ≈ ve P işaretleri aynen kullanılıyor.
4. **Platform seçimi** — "Nereden sipariş vereceksin?" Seçenekler veriden üretilir (`docs/M49_TESLIMAT_YONETIMI.md`). Doğrulanmış
   şube sayfaları önce; şubesi kesin olmayanlar "Platformda ara" olarak ayrı (platformun ana sayfası açılır, restoran adı
   kopyalanabilir). Seçilen kart yeşil çerçeve ve onay işareti alır; düğme "… ile devam et" olur. Son seçilen platform cihazda
   hatırlanır. "Sipariş listesini kopyala" ürün adlarını ve adetleri kopyalar.
5. **Sipariş dönüşü** — yönlendirmeden sonra uygulamaya dönülünce bir kez "Siparişini verdin mi? Harcamana ekleyelim mi?" sorulur.
   Ödenen tutar düzenlenebilir. "Harcamaya ekle" mevcut plan → harcama eylemini kullanır, tutarı kalemlere paylaştırır, yalnız o
   restoranın ürünlerini sepetten çıkarır. "Sipariş vermedim" ya da pencereyi kapatmak hiçbir kaydı değiştirmez. Yalnız bağlantının
   açılması sipariş sayılmaz. Soru aynı gün, en çok 6 saat içinde ve yalnız bir kez sorulur.
6. **Boş sepet** — maskot, "Sepetin henüz boş", "Bugün ne yemek istersin?", "Yemekleri keşfet" (Keşfet → Yemekler) ve "Asistana sor".

## Platform logoları

Logo kullanım izni kayıtlı olmadığı için hiçbir platform logosu eklenmedi; adlar düz yazıyla, yanında küçük bir renk noktasıyla
gösteriliyor. İzinli logo dosyası gelirse `platforms.json` içindeki `logo` alanı bunun için hazır.

> **M49.1 güncellemesi (aynı gün):** aşağıdaki tablo ilk araştırmadır. GetirYemek bağlantıları kalktı, veriler canlı Supabase'e
> taşındı, bağlantısız restoranlarda genel platform sayfaları sunuluyor. Güncel durum: `docs/M49_1_SUPABASE.md`.

## Restoran ↔ platform tablosu (26.12.2026, ilk araştırma)

"Doğrudan" = doğru Bandırma şubesinin sayfası. "Ara" = platformda bulunduğu görüldü ama şube sayfası kesinleşmedi.

| İşletme | Doğrudan | Ara | Not |
|---|---|---|---|
| Burger King (Liman AVM) | Tıkla Gelsin, GetirYemek | Yemeksepeti | |
| Arby's (Liman AVM) | Tıkla Gelsin | | |
| Popeyes (Liman AVM) | Migros Yemek | Tıkla Gelsin | Tıkla Gelsin sayfası yalnız "Liman AVM" diyor, şehir yazmıyor |
| Baydöner (Liman AVM) | Migros Yemek | Yemeksepeti | |
| Pasaport Pizza (Liman AVM) | Migros Yemek | | |
| Mado (Liman AVM) | Migros Yemek | | |
| Komagene (Haydar Çavuş) | Migros Yemek | | Yemeksepeti'ndeki Bandırma şubeleri başka mahallelerde; eklenmedi |
| Neya Street Food | Migros Yemek | | |
| Snack & Rice Food's | Migros Yemek | | |
| Kurtuluş Pide & Lahmacun & Kebap | GetirYemek | Yemeksepeti | |
| Green Cafe Bandırma | Yemeksepeti | | |
| Terra Pizza (Liman AVM) | — | — | Migros Yemek'teki Bandırma şubesi Haydar Çavuş Mah.; farklı şube olabileceği için eklenmedi |
| Palas Kahve, Callia Coffee, Albatros Cafe | — | — | Sipariş platformunda bulunamadı |
| Bursa Kebap Evi, Tavada Tavuk, Mantı Keyfi, Kumpir Box, Tatlıses (Liman AVM) | — | — | Bandırma şubesi hiçbir platformda bulunamadı |

- **Doğrudan restorana yönlendirilebilen işletme: 11 / 20** (12 doğrudan bağlantı). "Platformda ara": 4 kayıt. Bağlantısız: 9 işletme.
- **Trendyol Yemek:** Bandırma'da hiçbir işletmemiz bulunamadı; platform katalogda duruyor ama kimseye gösterilmiyor.
- **Sayfası buradan açılıp şubesi görülenler (9):** Migros Yemek'teki 7 bağlantı ve Tıkla Gelsin'deki Burger King ile Arby's.
- **Yalnız platformun dizinlenen sayfa başlığından doğrulananlar (3):** GetirYemek'teki Burger King ve Kurtuluş Pide,
  Yemeksepeti'ndeki Green Cafe. Bu sayfalar buradan doğrudan açılamadı (erişim engeli; aşılmadı). Telefonda bir kez elle denenmeli.
- Markaların kendi sipariş siteleri (Komagene, Baydöner, Mado, Terra, Pasaport, Tatlıses) için şubeye özel, doğrulanabilir bir
  sipariş adresi bulunamadı; eklenmedi. Yapı bunu destekliyor.
- Platformların menü ve fiyatları toplanmadı.

## Uygulama bağlantıları ve sepet aktarımı

- Hiçbir platform için resmî olarak belgelenmiş, restorana götüren özel uygulama bağlantısı ya da ürün/sepet aktarımı bulunamadı.
  Bunlar iş ortaklığı ya da özel API gerektirir; **yapılmadı ve yapılmış gibi gösterilmedi.**
- Yönlendirme, platformun https restoran adresini yeni sekmede/dış tarayıcıda açar (restoran sayfasındaki "Yol tarifi" ile aynı
  yöntem). Uygulama yüklüyse telefon bu adresi uygulamada açabilir; bu platforma ve cihaza bağlıdır, buradan doğrulanamadı.
- NEYSEK açık kalır; sepet ve ekran durumu korunur. Sayfa açılmadıysa pencere "tekrar dene" ve "bağlantıyı kopyala" sunar.
- İzinli alan adında olmayan ya da https olmayan adres hiç açılmaz.

## Dosyalar

Yeni: `src/lib/delivery.ts`, `src/data/delivery/platforms.json`, `src/data/delivery/links.json`, `src/features/cart/{cart.ts,cartUi.ts,
CartButton.tsx,CartHost.tsx}`, `src/styles/m49.css`, `scripts/teslimat-baglanti-kontrol.ts`, `supabase/drafts/m49_delivery_links_TASLAK.sql`,
`tests/m49.test.ts`, `e2e/m49.spec.ts`, `data-review/teslimat/{RAPOR.md,rapor.json}`, `docs/M49_TESLIMAT_YONETIMI.md`.

Değişen: `src/App.tsx` (sepet pencereleri), `src/screens/Home.tsx`, `src/screens/Discover.tsx`, `src/features/venues/VenueDetail.tsx`,
`src/features/dishes/DishDetail.tsx` (sepet düğmesi), `src/components/Icon.tsx` (çanta, kopyala, dış bağlantı ikonları),
`src/components/Sheet.tsx` (başlık yanı bilgi ve sınıf), `src/main.tsx`, `package.json` (`teslimat:kontrol`).

Plan, harcama ve bütçe hesaplama kodu **değişmedi**; sepet mevcut `ADD_MEAL_ITEM`, `REMOVE_MEAL_ITEM` ve `MEAL_ITEM_EATEN`
eylemlerini kullanır. Sunucu, canlı Supabase ve kullanıcı verisi yapısı değişmedi. Cihazda yalnız iki küçük tercih saklanır
(son platform, bekleyen yönlendirme): `neysek.sepet.v1`.

## Bilinen sınırlar

- Gerçek telefonda, Expo Go'da ve Windows EXE'de denenmedi: dış bağlantının uygulamayı açması, geri dönüşün algılanması ve
  panodaki kopyalama gerçek cihazda doğrulanmalı.
- Geri dönüş, sayfanın yeniden görünür olması ya da pencerenin odağı geri almasıyla algılanır. Algılanmazsa soru uygulamanın bir
  sonraki açılışında (aynı gün, 6 saat içinde) sorulur.
- Ödenen tutar kalemlere orantılı paylaştırılır; her ürün ayrı harcama kaydı olur (mevcut Planım davranışıyla aynı).
- Sepet yalnız bugünü gösterir; gece yarısından sonra dünün planı sepette görünmez (Planım'da durur).
