# M55 — Bütçe ve öğün öneri algoritmasının düzeltilmesi

Tarih: 26.12.2026 · Kapsam: yalnızca öneri algoritması ve bütçe uygunluğu. Tasarım, fiyatlar, restoranlar, kullanıcı kayıtları ve canlı Supabase **değişmedi**.

## 1. Hatanın gerçek kaynağı

"Menülerde 480 ₺ altında ürün bulamadık." mesajı bir bütçe sorunu değildi. Gerçek katalogla (20 işletme, 530 ürün) sayısal olarak yeniden üretildi:

| Aşama | Eski algoritma | Sonuç (480 ₺) |
|---|---|---|
| Fiyatı ≤ 480 ₺ olan ürün | — | 476 |
| "Ana yemek" izin listesi (dar bir kelime listesi) | mantı, kumpir, ızgara, çiğ köfte, sandviç, salata, çorba… listede yoktu | 105 |
| İçerik denetimi | Katalogdaki **bütün** gerçek ürünlerde `allergensKnown: false`. Kural: "içerik bilinmiyorsa ve kullanıcının kaçındığı herhangi bir şey varsa ürünü çıkar" | **0** |
| Boş durum mesajı | Neden ne olursa olsun bütçe cümlesi yazılıyordu | "480 ₺ altında ürün bulamadık" |

Yani iki ayrı kusur üst üste biniyordu:

1. **Yanlış neden mesajı.** Tercihlerde tek bir kaçınılan içerik (ör. "acı", "gluten") seçili olduğunda bütün yemekler içerik denetiminde eleniyor, ekran ise bunu bütçe yetersizliği gibi sunuyordu. Whopper® Menü (465 ₺) bütçeye uyduğu hâlde bu yüzden görünmüyordu.
2. **Dar "ana yemek" izin listesi.** Bir ürünün önerilebilmesi için adının kısa bir kelime listesinden birini içermesi gerekiyordu; 530 ürünün yalnızca 148'i ana yemek sayılıyordu.

Öğün etiketi süzgeci yoktu (öğle = akşam zaten aynıydı); kahvaltıya özel mantık da yoktu (sabah hamburger önerilebiliyordu). Çift bütçe düşümü ya da gizli alt fiyat sınırı bulunmadı.

## 2. Eski ve yeni algoritma

| | Eski | Yeni |
|---|---|---|
| Ana yemek ayrımı | İzin listesi (adında belirli kelime olmalı) | Ürün türü sınıflandırması (`src/lib/dishKind.ts`): yalnızca içecek, tatlı, sos ve yan ürünler dışarıda; geri kalan her yemek ana yemek. 148 → **179** ana yemek (23 yan ürün, 278 içecek, 50 tatlı) |
| Bütçe | `maliyet ≤ sınır` | Aynı (sınır dahil; alt sınır yok) |
| Alerjen / kaçınılan içerik | Bilinmeyen içerik + herhangi bir kaçınma → çıkar | **Aynı sıkılıkta** korunur; ayrıca resmî alerjen listesi yayımlanmış ürünler listelerine göre değerlendirilir. Tek merkezden: `allergenExclusion()` (ana sayfa ve Yemek Asistanı aynı işlevi kullanır) |
| Öğün | Yok | Öğle ve akşam **aynı havuz**. Yalnızca kahvaltıda: kahvaltılıklar (menemen, yumurta, tost, simit, börek, sandviç, kahvaltı tabağı) önce; hamburger, pizza, döner, kebap vb. varsayılan kahvaltı önerisine girmez. Arama ve Keşfet öğüne göre kısıtlanmaz |
| Sıra | Süz → ilk N | Önce **bütün** uygun ürünler → puanla → çeşitlendir → **en son** kart sayısı |
| Puan | Değerlendirme + sevilen mutfak | Gerçek değerlendirmeler, sevilen mutfaklar, favori yemek/restoran, bütçeye yakınlık (küçük ağırlık), görsel; tercihler **eleme yapmaz**, yalnızca sıralar |
| Çeşitlilik | Yok | Restoran başına, yemek grubu başına (burger, pizza, döner, kebap, çorba…) ve fiyat dilimi başına sınır |
| Boş sonuç | Her zaman bütçe mesajı | Gerçek neden: `budget` / `allergen` / `meal` / `no_data` (aşağıda) |
| İzlenebilirlik | Yok | Her çağrı huni döndürür: `{total, mains, inBudget, afterAllergen, eligible}` |

Boş durum metinleri (Ana sayfa › Bütçene uygun öneriler):

- Yükleniyor → mevcut yükleme görünümü.
- Menülere ulaşılamıyor → "Yeniden dene" (bütçe cümlesi yazılmaz).
- Kaçınılan içerik → "Bütçene uyan N yemek var; ancak kaçındığın içerikler nedeniyle öneremiyoruz. İçeriği doğrulanmamış ürünleri güvenli saymıyoruz." + "Tercihlerimi düzenle" / "Uyarılarıyla gör".
- Kahvaltı → kahvaltılık bulunamadı + "Tüm yemekleri gör".
- Gerçekten bütçe → "Menülerde X ve altında yemek yok."

Boş durum kutusu tek düzen kullanır: simge + başlık + açıklama + tam genişlikte ana eylem düğmesi, altında (varsa) ikincil bağlantı. 320–430 px'te taşma yok; dokunma alanları 44/40 px.

## 3. Uygun ürün sayıları (gerçek katalog, kaçınılan içerik yok)

| Bütçe | Kahvaltı | Öğle | Akşam |
|---|---|---|---|
| 100 ₺ | 7 | 12 | 12 |
| 150 ₺ | 16 | 24 | 24 |
| 200 ₺ | 23 | 39 | 39 |
| 250 ₺ | 30 | 51 | 51 |
| 300 ₺ | 35 | 75 | 75 |
| 400 ₺ | 38 | 103 | 103 |
| 465 ₺ | 39 | 122 | 122 |
| 480 ₺ | 39 | 129 | 129 |
| 500 ₺ | 42 | 136 | 136 |
| 1000 ₺ | 47 | 175 | 175 |

480 ₺ akşam hunisi: 530 ürün → 179 ana yemek → 129 bütçeye sığan → 129 içerik denetiminden geçen → **129 uygun**. Whopper® Menü (465 ₺) havuzda. Tabloyu yeniden üretmek için:

    node --import tsx --import ./tests/register-assets.mjs scripts/oneri-analiz.ts

## 4. Tercihlerin etkisi (aynı 480 ₺, aynı 129 ürünlük havuz)

| Profil | İlk 6 öneri |
|---|---|
| Hamburger + tavuk seven | 3 Parça Tavuk Menü (445) · Kajun Baharatlı Kremalı Mantarlı Tavuklu Makarna (435) · Chicken Big King® Menü (360) · Roast Chicken Deluxe (355) · Tavuklu Sandviç (210) · Tavuk Döner Dürüm (200) |
| Ev yemeği + çorba + etsiz seven | Mercimek Çorbası (110) · Mercimek Çorbası (100) · Margarita Büyük (480) · Margarita Orta (475) · Parti Boy Çiğ Köfte (300) · Çiğ Köfte Porsiyon (290) |
| Tercihsiz | Beef'n Cheddar Menü (480) · Köy Tavuklu Pilav (480) · Adana Kebap (380) · Pilav Üstü Döner (380) · Avokadolu Tost (210) · Tavuklu Sandviç (210) |

## 5. Ekranlar arası tutarlılık

Tek sınır: `budgetContext(plan, dayExpenses).limit` (şu anki öğün için kullanılabilir tutar). Bunu kullananlar: Ana sayfa önerileri, Keşfet › "Bütçeme uygun", M50 bütçe afişi (**M55'te bağlandı**: afiş daha önce günün kalanını yazıyordu, öneriler öğün payını kullanıyordu; artık aynı tutar), restoran menüsü ve yemek detayı uygunluk işaretleri. İçerik kuralı için tek işlev: `allergenExclusion` (Ana sayfa + Yemek Asistanı). Planım ve Akıllı Sepet kendi bütçe toplamlarını kullanmaya devam eder; hesapları değiştirilmedi.

Afişte bütçe bittiğinde metin "Bu öğünün payı doldu" olarak güncellendi (tutar artık öğün payı olduğu için).

## 6. Karar bekleyen konu

Kaçınılan içerik seçmiş kullanıcılar, katalogdaki ürünlerin içerikleri doğrulanmadığı için hâlâ çok az öneri görür ya da hiç görmez; talimat gereği kural gevşetilmedi. Ekran artık nedeni doğru söylüyor ve çıkış yolu veriyor. İstenirse (onayla) adından olası çakışma görünmeyen yemekler "içerik doğrulanmadı" uyarısıyla ayrı bir satırda gösterilebilir.

## 7. Dosyalar

Yeni: `src/lib/dishKind.ts`, `scripts/oneri-analiz.ts`, `tests/m55.test.ts`, `e2e/m55.spec.ts`.
Değişen: `src/lib/recommend.ts`, `src/lib/assistant.ts`, `src/features/catalog/loadCatalog.ts`, `src/screens/Home.tsx`, `src/screens/home/HeroCarousel.tsx`, `src/screens/home/banners/banners.ts`, `src/styles/m53.css`, `e2e/m50.spec.ts`.
