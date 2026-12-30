# M53 — Hızlı sepet erişimi ve fiyat gösterimi

Durum: **uygulandı.** Canlı Supabase'e dokunulmadı; fiyatlar, bütçe hesapları, geçmiş harcamalar ve restoran–platform
eşleşmeleri değişmedi. M54'e geçilmedi.

## 1. "Plana eklendi" bildirimi

- Başlık artık ürünün adı, altında tek kısa satır: "«öğün» planına eklendi".
- Bugüne eklenen üründe birinci düğme **"Sepeti gör"** — M49 sepet penceresini açar (sayfa değişmez).
  "Geri al" duruyor. Ekleme şu an yalnız bugüne yapılabildiği için pratikte hep "Sepeti gör" çıkar; başka bir güne
  ekleme geldiğinde kod "Planı gör"e döner (`MealPlan.tsx` › `forToday`).
- Kutu kompakt: düğmeler yan yana, yükseklik içeriğe göre (≈ 50 px). Bütün zengin bildirimler aynı görünümü kullanır.
- Yemek eklenebilen bütün ekranlar aynı pencereyi (`AddToPlanSheet`) kullandığı için davranış her yerde aynıdır.

## 2. Mini sepet çubuğu (`src/features/cart/MiniCart.tsx`, `src/styles/m53.css`)

- Veri: `buildCart(state.mealItems, today)` — M49 sepetiyle aynı kaynak. Kendi kaydı, anahtarı ya da kopyası yoktur.
- Görünüm: koyu yeşil, 64 px, 18 px köşe, solda turuncu zeminde çanta, ortada adet + tutar (tahmini ürün varsa ≈),
  sağda "Sepeti gör →". Tamamı tek düğmedir.
- Gösterildiği ekranlar (`miniCartRoute`): Ana Sayfa, Keşfet, restoran detayı/menüsü, yemek detayı, Favoriler,
  arama, Yemek Asistanı. Gösterilmediği: giriş/kayıt, karşılama, onboarding, Profil ve ayarlar, Planım, yasal metinler,
  değerlendirme formları, haftalık sayfa.
- Çakışma kuralları (CSS, `:has`): açık pencere varken, bildirim görünürken ve bir yazı alanı odaktayken (klavye)
  çubuk gizlenir. Bildirim çubuğun yerini geçici olarak alır; kapanınca çubuk geri gelir.
- Alt boşluk: çubuk varken `app-main` sınıfına `has-mini` eklenir ve içerik 76 px daha yukarıda biter; çubuk yokken
  boşluk da yoktur. Asistan ekranında yazma alanı çubuğun üstüne taşınır (üst üste binmez).
- Sepet boşalınca aşağı kayarak kaybolur; ilk üründe aşağıdan gelir; ürün eklenince ikon kısa bir hareket yapar.
  "Hareketi azalt" tercihinde hareket yoktur.
- Üstteki sepet düğmeleri (M49) yerinde.

## 3. "P" harfi ve fiyat açıklamaları

- Merkezi bileşen: `components/common.tsx` › `PriceMark` artık yalnız tahmini fiyatta ≈ çizer. `DelMark` kaldırıldı,
  `PriceNote` yalnız ≈ notunu yazar. Bu bileşeni kullanan bütün ekranlar (ana sayfa, keşfet, kartlar, menüler, favoriler,
  arama, asistan, haftalık) tek değişiklikle düzeldi.
- Elle yazılmış yerler de temizlendi: sepet (`cart-mark--p`), Keşfet'teki işaret açıklaması, plana ekleme penceresi,
  Planım satırı, restoran menüsü başlığı ("Paket servis fiyatları"), menü altındaki kaynak cümlesi, yemek detayındaki
  "Paket servis fiyatı · restoran içi farklı olabilir" satırı, Profil ve Hesap ekranlarındaki "P işareti" cümleleri.
- Boş kalan kutular çizilmez (menü başlığı satırı ve menü altı bilgi kutusu içerik yoksa hiç oluşmaz).
- **Yemek detayı:** fiyatın yanında küçük bilgi düğmesi → "Fiyat bilgisi" penceresi: fiyat türü, kaynak, son kontrol
  tarihi ve gerekiyorsa "Restoran içi fiyat farklı olabilir." Yalnız ürünün mevcut verisi gösterilir; kaynak ya da tarih
  yoksa o satır çıkmaz.
- **Sipariş platformu penceresi:** tek kısa cümle — "Fiyatlar platforma göre değişebilir."
- Restoran detayındaki katlanır "Bilgi ve kaynaklar" bölümü duruyor (kaynak adı ve kontrol tarihi orada).

Veri katmanı: `priceKind` ('delivery' / 'dine_in'), `estimated`, `source.url`, `source.checkedAt` alanları ve plan
kalemindeki tür kaydı aynen korunur. Değişen yalnız gösterimdir.

## 4. Yemek uygulamaları listesi

Kullanıcı isteğiyle sipariş platformu penceresi artık her restoranda **bütün aktif uygulamaları** gösterir:
önce şubesi doğrulanmış restoran sayfası, sonra "platformda ara" kayıtları, sonra kalan uygulamaların genel sayfaları
("Diğer platformlar · restoran orada olmayabilir" başlığı ve "Genel sayfa" etiketiyle). Değişiklik yalnız
`src/lib/delivery.ts` › `orderOptions` içindedir; eşleşme verisi ve Supabase kayıtları değişmedi.

Aktif uygulamalar: Yemeksepeti, Uber Eats Trendyol Go, Migros Yemek, Tıkla Gelsin. **GetirYemek pasif duruyor:**
M49.1 araştırmasında Getir'in restoran adresleri Uber Eats Trendyol Go'ya yönleniyordu. Yeniden açmak canlı Supabase
kaydını değiştirmeyi gerektirir ve kullanıcı onayı bekler.

## Testler

`tests/m53.test.ts`, `e2e/m53.spec.ts`. M53'e uyarlanan eski testler: `e2e/m26-1.spec.ts`, `e2e/m47.spec.ts`,
`e2e/m49.spec.ts`, `e2e/planim.spec.ts`, `tests/m49.test.ts` (eski davranışı bekleyen satırlar yeni davranışa göre
yeniden yazıldı; test silinmedi).

Doğrulanmayanlar: gerçek telefon, Expo Go, gerçek klavye davranışı (klavye yerine yazı alanı odağı denendi).
