# NEYSEK · 7.3.3 Son revizyon paketi (M20–M25) — 14 Aralık 2026

Canlı Supabase'e yalnız M25'in onaylanan tek güncellemesi yazıldı (iki ürün `is_available = false`) · ücretli hizmet yok · yeni yapay zekâ API'si bağlanmadı · 8. aşamaya geçilmedi.
Tüm testler bu belgedeki ortamda (Linux + Chromium, headless) çalıştırıldı; gerçek iPhone / Android / Windows denemesi YAPILMADI.

| Görev | Durum |
|---|---|
| M20 Değerlendirme ve yorum bölümü düzeni | ✅ Tamamlandı |
| M21 Fiyat yanındaki “Tahmini” kutucukları | ✅ Tamamlandı |
| M22 Menü açıklamalarının sadeleştirilmesi | ✅ Tamamlandı |
| M23 Çiğ köfte görsellerinin çeşitlendirilmesi | ✅ Tamamlandı (ikinci adım: kullanıcının sağladığı görsel paketiyle; `docs/GORSEL_M23.md`) |
| M24 Ollama entegrasyonunun kaldırılması | ✅ Kodda tamamlandı · ⏳ bilgisayardaki 6 dosya boşaltıldı, silmek için `NEYSEK_TEMIZLIK_M24.bat` |
| M25 Dört ürünün pasifleştirilmesi | ✅ Tamamlandı · canlı veritabanında da uygulandı (14 Ara, kullanıcı onayıyla) |

## M20 — Değerlendirme ve yorum bölümü

**Kök neden.** Bölümün kartları ortak bir akışta değildi; her biri kendi kenar boşluğuna bağlıydı: puan özeti → kriter kartı arası 10 px,
kriter kartı → yorum listesi ve “Örnek puanlar” kartı → boş durum kartı arası **0 px** (kartlar bitişik görünüyordu).

**Düzeltme.** (`src/features/reviews/Reviews.tsx`, `src/styles/theme.css` › `.rv-flow`)
- Bölümün blokları tek sütun akışta, aralarında **18 px** boşlukla dizilir (puan özeti, kriterler, “Senin değerlendirmen”, yorum listesi,
  düğmeler). Yorum kartları kendi aralarında 12 px (değişmedi). Google Haritalar düğmesi de 18 px aşağıda.
- **Tek “Değerlendir” düğmesi:** henüz değerlendirme yoksa çağrı yalnız boş durum kartındadır (başlıktaki ikinci düğme kalktı); kendi
  değerlendirmen varsa “Düzenle / Sil” yalnız o kartın üzerindedir (başlıktaki ikinci “Düzenle” kalktı).
- “Örnek puanlar” kartındaki açıklama kısaldı (davet cümlesi boş durum kartında zaten var); etiket ve “Gerçek kullanıcı değerlendirmesi
  değildir” ifadesi yerinde. Sunum modundaki “Örnek değerlendirmeler” etiketi ve “simülasyon verisi” ibaresi aynen duruyor.
- Uzun, boşluksuz yorum ve kullanıcı adları kartı taşırmaz (`overflow-wrap: anywhere`).
- Renkler, yazı tipleri ve puan çubukları değişmedi; bölüm baştan tasarlanmadı.

## M21 — “Tahmini” kutucukları · M22 — Menü açıklamaları

**Neden.** Tahmini fiyatlı her ürünün yanında turuncu “Tahmini” kutucuğu, menü başlığında turuncu “Örnek menü / Marka menüsü” kutucuğu ve
uzun açıklamalar vardı; aynı bilgi her kartta tekrarlanıyordu.

**Yeni bilgilendirme sistemi** (veri katmanı değişmedi: `priceEstimated`, `dataStatus`, kaynak alanları ve sunucu metinleri aynen duruyor):

| Yer | Önce | Sonra |
|---|---|---|
| Fiyatın yanı (menü, arama, asistan, ana sayfa, keşfet, favoriler) | turuncu “Tahmini” kutucuğu / “tahmini” / “(tahmini)” | tutarın önünde **≈** işareti (yer kaplamaz; ekran okuyucu “tahmini” der) |
| Tahmini fiyat içeren liste | — | bir kez: “≈ işaretli fiyatlar tahminidir.” |
| Menü başlığı | “Menü [Örnek menü]” + “İşletmenin menüsüne ulaşılamadı · örnek ürünler, tahmini fiyatlar” | “Menü” + tek kısa satır |
| Menünün altı | “Tahmini fiyatlar.” + uzun açıklama + kaynak + bütçe cümlesi | tek kısa cümle |

İki durum birbirinden ayrı tutulur ve doğrulanmış menüyle karışmaz:

- **Marka menüsü** (ürünler markanın genel menüsünden; yalnız fiyat tahmini) → “Marka menüsü · ≈ tahmini fiyat”; altta “Marka menüsü: ürünler
  markanın genel menüsünden alındı. Bu şubedeki fiyatlar doğrulanmadı, tahminidir.”
- **Temsili menü** (tamamı örnek ürün) → “Temsili menü · ≈ tahmini fiyat”; altta “Temsili menü: ürünler mutfak türüne göre seçildi,
  işletmenin gerçek menüsü değildir. Fiyatlar tahminidir.”
- **Doğrulanmış menü** → “Kaynak: … · fiyat tarihi …” (değişmedi); ≈ işareti ve not yok.

Karışık listelerde (arama, keşfet, asistan, favoriler) yalnız tahmini fiyatlar ≈ taşır. Keşfet'in sonuç satırı tahmini ürün varken
“doğrulanmış ve tahmini fiyatlı menülerden” der. Planım ve öğün penceresindeki düz yazı ibareleri (“Planlandı · tahmini fiyat”,
“tahmini fiyat”) kutucuk olmadığı için aynen kaldı. Fiyat değerleri değişmedi. Arama sonuçlarındaki “· Örnek menü” ibaresi “· Temsili menü” oldu.

Dosyalar: `src/components/common.tsx` (`EstMark`, `EstNote`), `src/components/cards.tsx`, `src/features/venues/VenueDetail.tsx`,
`src/features/search/SearchScreen.tsx`, `src/screens/Assistant.tsx`, `Home.tsx`, `Discover.tsx`, `Profile.tsx`, `src/styles/theme.css`.

## M23 — Çiğ köfte görselleri (tamamlandı)

> **Güncelleme (14 Aralık 2026, ikinci adım):** kullanıcının sağladığı 6 yapay zekâ üretimi temsili görselden 4'ü eşleştirildi.
> **14 ürün → 1 görsel** olan tekrar **14 ürün → 5 görsel** oldu (Komagene 8 ürün / 5 görsel, Tatlıses 6 ürün / 3 görsel); Tatlıses'in kapağı
> Komagene'ninkinden farklı. Üç dürümlü görsel (katalogda üç dürümlü ürün yok) ve Doritoslu rulo dürüm görseli (katalogda böyle ürün yok)
> kullanılmadı. Doritoslu Tako Menü artık katlanmış tako görselini kullanıyor. Ayrıntı `docs/GORSEL_M23.md`. Aşağıdaki metin ilk adımın kaydıdır.

Ayrıntı ve gereken görseller: `docs/GORSEL_M23.md`.
- **Önce:** 14 çiğ köfte ürünü (Komagene 8, Tatlıses 6) → 1 fotoğraf. **Sonra:** 14 ürün → 1 fotoğraf (değişmedi).
- **Yapılan:** Tatlıses Çiğ Köfte'nin kapağı (Haftanın Öğrenci Dostu kartında da görünen fotoğraf) çiğ et izlenimi veriyordu; kullanımdan
  kaldırıldı ve uygun çiğ köfte fotoğrafına yönlendirildi. Katalog / canlı veritabanı kaydı değişmedi.
- **Engel:** bu ortamdan görsel indirilemiyor, görsel üretilemiyor; kütüphanede dürüm / menü / şiş / tako gösteren çiğ köfte fotoğrafı yok.
  Yanlış ürün fotoğrafı kullanılmadı. Porsiyon/tabak için 9 Pexels adayı hazır (`NEYSEK_GORSEL_INDIR.bat`); dürüm, dürüm menü, şiş ve
  Doritoslu Tako için gereken görsellerin özellikleri belgede.

## M24 — Ollama entegrasyonunun kaldırılması

Kaldırılanlar:

| Bileşen | Dosya | Durum |
|---|---|---|
| Bağlantı modülü, istek kuyruğu, kullanıcı sınırları, sağlık denetimi | `server/src/assistant/ollama.ts` | silindi |
| Ollama testleri (10 test) | `server/tests/ollama.test.ts` | silindi |
| Kurulum ve gerçek model test betikleri | `scripts/yz-kur.mjs`, `scripts/yz-test.ts`, `NEYSEK_YAPAY_ZEKA_KUR.bat` | silindi |
| Belge | `docs/YEREL_YAPAY_ZEKA.md` | silindi |
| Yapılandırma | `server/src/config.ts` (`ollama`, `ollamaOff`, `OLLAMA_*`), `server/.env.example` | çıkarıldı |
| Asistan akışındaki yerel model dalı ve durum yanıtı | `server/src/assistant/index.ts`, `server/src/app.ts` | çıkarıldı |
| Başlatma betiğindeki Ollama denetimi / başlatma / kapatma | `mobil-onizleme/baslat.mjs`, `NEYSEK_BASLAT.bat` | çıkarıldı |
| `npm run yz:kur`, `npm run yz:test` | `package.json` | çıkarıldı |
| Arayüz açıklaması (“yerel yapay zekâ ile hazırlanır…”) ve `provider` alanı | `src/screens/Assistant.tsx`, `src/features/assistant/remote.ts` | çıkarıldı |

Bağımlılık: Ollama için npm paketi hiç eklenmemişti (yerleşik `fetch` kullanılıyordu); kaldırılacak bağımlılık yok.

**Bilgisayardaki dosyalar.** Bu oturumun köprüsü dosya SİLEMEZ; yalnız yazabilir. Bu yüzden yukarıdaki 6 dosya bilgisayarda **içi boşaltılmış**
hâlde duruyor (içlerinde Ollama kodu yok; hiçbir yerden kullanılmıyorlar). Kalıcı olarak silmek için proje klasöründeki
**`NEYSEK_TEMIZLIK_M24.bat`** çalıştırılır (yalnız bu dosyaları siler, onay sorar). `server/.env` dosyasına dokunulmadı; içinde eski
`OLLAMA_*` satırı varsa yok sayılır. Bilgisayardaki başka hiçbir program ya da proje etkilenmedi (Ollama zaten kurulu değildi).

**Korunanlar (testlerle doğrulandı).** Kural tabanlı asistan, sohbet arayüzü ve bağlamı, günlük/haftalık bütçe yanıtları, gerçek harcama ve
kalan bütçe, restoran/yemek önerileri, ürün kartları ve “Planıma ekle”, IP ve kullanıcı bazlı istek sınırları, ürün/fiyat doğrulaması
(`validateModel`), hata yönetimi, alerjen denetimi, öğün atlatmayan öneriler. Asistan hiçbir dış adrese istek atmaz.

**Genişletilebilirlik.** Harici model yolu (bugün kapalı Gemini sağlayıcısı) ve sağlayıcı sözleşmesi (`generateJson({ system, turns, schema })`
→ çıktı doğrulama → kural tabanlı geri dönüş) yerinde bırakıldı; ileride bir API seçilirse aynı noktaya bağlanır. Bu aşamada hiçbir API
bağlanmadı, anahtar oluşturulmadı.

## M25 — Pasifleştirilen ürünler

| Ürün | İşletme | Katman | Ürün kimliği |
|---|---|---|---|
| Matea | Callia Coffee (`bnd-callia-coffee`) | doğrulanmış (canlı veritabanında var) | `bnd-callia-coffee__matcha-mate-matea` |
| Compana | Palas Kahve (`bnd-palas-kahve`) | doğrulanmış (canlı veritabanında var) | `bnd-palas-kahve__espresso-baz-compana` |
| Fırsat Menü | Arby's (`bnd-liman-avm-arbys`) | tahmini (normal) + örnek (sunum) dosyaları | `…__tahmini-menuler-firsat-menu`, `…__ornek-menuler-firsat-menu` |
| Bi' Çift Tatlı Menü | Komagene (`bnd-komagene-haydar-cavus`) | tahmini (normal) + örnek (sunum) dosyaları | `…__tahmini-tatlilar-bi-cift-tatli-menu`, `…__ornek-tatlilar-bi-cift-tatli-menu` |

**Yöntem.** `server/src/catalogArchive.ts` › `ARCHIVED_ITEMS` (Kent Lokantası arşiviyle aynı desen). Süzme tek noktalardadır:
doğrulanmış katalog (`createVerifiedCatalog` — yerel JSON **ve canlı Supabase** okuması buradan geçer), tahmini katman
(`buildEstimatedMenus`), sunum ek menüleri (`buildExtraMenus`) ve sunum kataloğu (`withoutArchived`: menü, bütçe kataloğu, arama metni).
Böylece ürünler işletme menüsünde, aramada, ana sayfa ve keşfet önerilerinde, Yemek Asistanı'nda görünmez; katalogda olmadıkları için
yeni öğün planına eklenemezler. Favorilerde gösterilmez ve sayılmaz (kayıt silinmez; “kaldırılmış kayıt” uyarısı da çıkmaz).

**Güvenlik.** Eşleşme yalnız aynı şubede, bilinen kimlik ya da BİREBİR adla yapılır: başka işletmedeki “Fırsat Menü”, “Süper Fırsat Menü”
ya da Palas'taki “Espresso Con Panna” etkilenmez. Veri silinmedi: JSON dosyaları, sunum fikstürleri, fiyat kayıtları yerinde. Geçmiş
harcamalar ve mevcut plan kalemleri adını ve tutarını kendi kaydında tuttuğu için aynen görünür (tarayıcı testi var). Geri almak için
kaydı listeden çıkarmak yeterlidir.

**Canlı veritabanı.** `data-review/m25/canli-onay-bekleyen.sql` iki doğrulanmış ürünü `is_available = false` yapar (silme yok; fiyat
geçmişi durur; geri alma komutu dosyada). Yerel, geçici Postgres kümesinde bütün migration'lar + aktarım dosyasıyla sınandı: 279 ürün
satırı / 279 fiyat kaydı aynı kaldı, görünür ürün 279 → 277, başka ürün etkilenmedi, ikinci kez çalıştırmak zararsız. **14 Aralık 2026'da kullanıcı onayıyla canlı NEYSEK projesine UYGULANDI.** Önce: iki ürün kimlikleriyle doğrulandı (Matea → Callia Coffee, Compana → Palas Kahve;
ikisi de `published` ve mevcut; aynı adlı başka ürün yok) ve satırları + fiyat kayıtları `data-review/m25/canli-yedek-oncesi.json` dosyasına
yedeklendi. Sonra: yalnız bu iki ürün `is_available = false`; ürün satırı 279 ve fiyat kaydı 279 aynı, mevcut ürün 279 → 277; diğer 277
ürünün ve bütün fiyat kayıtlarının parmak izi işlemden önce ve sonra aynı. Hiçbir satır silinmedi; kullanıcı, harcama, plan ve favori
tablolarına dokunulmadı. Veritabanının kendi `dishes_updated` / `dishes_audit` tetikleyicileri bu iki satır için `updated_at` ve denetim
kaydı yazdı (beklenen davranış). Canlı veri yeniden çekildiğinde de kod düzeyindeki süzme geçerlidir (testi var).

**Aktif katalogda kalan görsel eksiği: YOK.** Doğrulanmış 275, normal moddaki tahmini 254 ve sunumdaki örnek 250 ürünün hepsinin görseli
var (birim testi: boş atama yok). Başka ürün kaldırılmadı.

## Testler

| Takım | Önce | Sonra | Açıklama |
|---|---|---|---|
| Birim | 160 / 160 | **165 / 165** | +2 M25 (favoriler, sunum), +3 M23 |
| Sunucu | 126 / 126 | **122 / 122** | −10 Ollama testi (modülle birlikte kaldırıldı), +4 M25, +2 M24 |
| Tarayıcı | 202 geçti / 42 atlandı / 0 başarısız | **233 geçti / 51 atlandı / 0 başarısız** | +10 yeni test × 4 proje (31 geçti, 9 bilinçli atlandı: moda/genişliğe özel) |

Ayrıca: tip denetimi, sunum derlemesi, gizli bilgi taraması (depo + sunum derlemesi), demo veri taraması, görsel atama denetimi temiz;
canlı SQL yerel Postgres'te sınandı. Bilgisayarda temizlik betiği çalıştırılana kadar sunucu takımı boş `ollama.test.ts` dosyasını da
sayar (123 / 123).

**Değişen beklentiler (gevşetme değil; gerekçeleriyle):**
- *M25 sayıları:* atama dosyası 277 → 275 ve 252 → 250; sunum ek menü ürünü 252 → 250; tahmini katman 256 → 254; Palas menüsü 125 → 124.
  Dosyalardaki ham sayılar (279 / 256 / 252 / 125) ayrıca doğrulanıyor.
- *M25 görselsiz listeleri:* “yalnız Compana ve Matea görselsiz” / “yalnız Fırsat Menü ve Bi' Çift Tatlı Menü görselsiz” beklentileri
  “aktif katalogda görselsiz ürün yok” oldu (daha sıkı).
- *M21/M22 (kullanıcı kararı):* `e2e/mobil-revizyon.spec.ts` M06 testlerinde `.badge--est` (“Marka menüsü” / “Örnek menü”) ve `.est-badge`
  (“Tahmini”) beklentileri, yeni durum satırı (`menu-durum`), ≈ işareti (`[data-est]`) ve kısa not beklentileriyle değiştirildi.
  “işletmenin gerçek menüsü değildir” ve “doğrulanmış menüde tahmini işareti yok” denetimleri korundu.
- *M24:* Ollama'ya özel 10 test, sınadıkları modül kaldırıldığı için silindi; yerine “eski ortam değişkenleri yok sayılır, asistan dış
  istek atmadan kural tabanlı çalışır” ve “depoda Ollama bileşeni kalmadı” testleri eklendi. Diğer asistan testlerinin hiçbiri değişmedi.

**Simülasyonla doğrulananlar:** 320 / 360 / 390 / 430 px ve masaüstünde değerlendirme kartı aralıkları (16–20 px), uzun yorum taşması,
menü başlığı ve fiyat satırı taşması; normal + sunum modunda kutucukların yokluğu, ≈ işareti ve notlar; pasif ürünlerin menü / arama /
favorilerde görünmemesi; geçmiş harcama ve plan kaleminin korunması; asistanın öneri, “Planıma ekle” ve bütçe yanıtı.

**Doğrulanamayanlar (gerçek cihaz / Windows):** `NEYSEK_BASLAT.bat` ve `NEYSEK_DURDUR.bat` bu ortamda ÇALIŞTIRILAMADI (Windows yok);
`baslat.mjs` yalnız sözdizimi denetiminden geçti ve Ollama adımları dışında değişmedi. Gerçek iPhone/Android'de görünüm (≈ işaretinin
yazı tipinde görünüşü, kart aralıkları, geri tuşu) ve Expo Go önizlemesi kullanıcı tarafından denenmeli. Windows görsel temel
karşılaştırmaları bu ortamda yok.
