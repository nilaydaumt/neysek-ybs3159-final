# NEYSEK · Aşama 5.1 planı (onayınızı bekliyor — uygulanmadı)

## 1. "Planıma ekle": gerçek yemek, restoran, fiyat ve öğün bilgisinin kaydı

**Bugünkü durum:** Uygulamada "öğün için planlanan yemek" kavramı yok. Plan yalnız öğün başına ayrılan **tutarı** tutar
(`DayPlan.meals[].planned`). Bu yüzden asistandaki "Planıma ekle" düğmesi onay penceresinden sonra yalnız öğünün tutarını
günceller; hangi yemeğin seçildiği kaydedilmez.

**Hedef:** Seçilen ürün; restoran, fiyat, öğün ve kaynak bilgisiyle plana kaydedilsin. Bütçe ve harcama yalnız kullanıcı onayıyla değişsin.

### 1.1 Veri modeli (cihazda, `localStorage`; geriye uyumlu)

```ts
// src/domain/types.ts
interface MealPick {
  id: string;
  mealId: string;            // hangi öğün
  dishId: string;            // katalog ürün kimliği (dishes.slug)
  venueId: string;           // şube kimliği (branches.slug)
  dishName: string;          // kayıt anındaki ad (ürün sonradan kalkarsa da okunur)
  venueName: string;
  price: Kurus;              // kayıt anındaki doğrulanmış menü fiyatı (anlık görüntü)
  addOn?: { dishId: string; name: string; price: Kurus };
  possibleFee?: { amount: Kurus; label: string };   // belirsiz ek ücret (ör. Callia)
  priceDate: string | null;  // menü fiyat tarihi
  source: 'assistant' | 'menu';
  status: 'planned' | 'eaten' | 'cancelled';
  expenseId?: string;        // harcamaya dönüştürüldüyse
  createdAt: number;
}
interface DayPlan { date; budget; meals; picks?: MealPick[] }   // picks isteğe bağlı → eski kayıtlar bozulmaz
```

### 1.2 Davranış kuralları

- **Planıma ekle** → onay penceresi iki seçenek sunar: *"Yalnız plana ekle"* (tutar değişmez) ve
  *"Plana ekle ve öğün bütçesini {en kötü durum tutarı} yap"*. Kullanıcı onaylamadan hiçbir şey kaydedilmez.
- Plandaki seçim **harcama sayılmaz**; kalan bütçe yalnız gerçek harcamayla düşer.
- **Harcama olarak kaydet** (Planım ekranındaki seçimden) → harcama formu, seçim bilgileriyle dolu açılır. Kullanıcı "Kaydet"
  derse harcama oluşur, seçim `eaten` olur ve `expenseId` ile bağlanır.
- **Fiyat güncelliği:** Planım açılırken seçimin fiyatı canlı katalogla karşılaştırılır. Fiyat değiştiyse ya da ürün menüden
  kalktıysa "Fiyat değişti: eski → yeni" / "Menüde artık yok" uyarısı gösterilir. Kayıt **sessizce güncellenmez**.
- Teyitsiz fiyatlı ürünler (ör. Kent) plana fiyatla eklenemez.
- Bir öğüne birden fazla seçim eklenebilir. Toplam ve en kötü durum (belirsiz ücret işletme başına bir kez) uygulamada hesaplanır.

### 1.3 Arayüz (mevcut tasarım korunur)

- Planım ekranında her öğün satırının altında küçük seçim satırı: ürün · restoran · fiyat, *Harcama olarak kaydet*, *Kaldır*.
  Mevcut kart ve liste stilleri kullanılır; yeni ekran yok.
- Restoran menüsündeki ürünlerde de aynı "Planıma ekle" (kaynak `menu`).

### 1.4 Testler

Reducer: ekleme/kaldırma/harcamaya dönüştürme; onaysız kayıt olmadığı; eski kayıtların (picks'siz) yüklenmesi; fiyat değişimi
uyarısı; belirsiz ücretin bir kez sayılması; teyitsiz fiyatın reddi.

### 1.5 Kullanıcı hesapları geldiğinde (sonraki aşama)

Supabase'de `meal_plan_items` tablosu (user_id, date, meal_kind, dish_id, branch_id, price_kurus anlık görüntü, status,
expense_id, created_at). RLS: yalnız sahibi okur/yazar. Cihazdaki kayıtlar giriş sonrası onayla aktarılır. Taslak migration
hazırlanır; canlıya onayınız olmadan uygulanmaz.

**Tahmini iş:** 1 aşama (veri modeli + reducer + Planım satırı + asistan/menü bağlantısı + testler).

## 2. Kullanıcı başına günlük yapay zekâ sınırı

- **Uygulandı (Aşama 5 düzeltmesi):** günde 10 mesaj (`AI_USER_DAILY_LIMIT`), Türkiye saatiyle gece yarısı yenilenir.
  Aşınca asistan kural tabanlı yanıt verir ve bunu açıkça söyler. Sayaçlar kalıcı dosyada tutulur (yeniden başlatmada sıfırlanmaz).
- **Sınır:** Hesaplar gelene kadar "kullanıcı" = cihazın bağlandığı IP. Aynı ağdaki (ör. yurt Wi-Fi) kullanıcılar aynı hakkı paylaşır;
  IP değiştiren biri fazladan hak alabilir. Bu yüzden ayrıca genel günlük üst sınır (`GEMINI_MAX_PER_DAY`) vardır.
- **Hesaplardan sonra:** sınır kullanıcı kimliğine bağlanır (sunucu tarafında `ai_usage(user_id, day, count)`); IP yalnız yedek koruma olur.
