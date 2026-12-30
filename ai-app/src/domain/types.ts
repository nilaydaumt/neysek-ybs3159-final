import type { Kurus } from '../lib/money';

/* ───────── Bütçe ve plan ───────── */

export type MealKind = 'breakfast' | 'lunch' | 'dinner' | 'coffee' | 'snack' | 'reserve' | 'custom';

export interface Meal {
  id: string;
  name: string;
  kind: MealKind;
  /** Planlanan bütçe (kuruş). Gerçekleşen harcamadan ayrı tutulur. */
  planned: Kurus;
}

export interface DayPlan {
  date: string; // YYYY-MM-DD
  budget: Kurus;
  meals: Meal[];
}

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD
  mealId: string;
  amount: Kurus;
  restaurantId?: string;
  dishId?: string;
  label?: string;
  createdAt: number;
}

/* ───────── Yemek ve restoran ───────── */

export type CuisineId =
  | 'turkish'
  | 'world'
  | 'fastfood'
  | 'vegetarian'
  | 'chicken'
  | 'meat'
  | 'economic'
  | 'homestyle'
  | 'soup'
  | 'cafe';

export type DishTag = CuisineId | 'vegan' | 'light' | 'spicy';

// M29: isteğe bağlı ek alerjen seçenekleri (soya, susam, kereviz, hardal, acı bakla, sülfit). 'spicy' alerjen değil, tercihtir.
export type AvoidId = 'gluten' | 'dairy' | 'egg' | 'nuts' | 'seafood' | 'spicy' | 'soy' | 'sesame' | 'celery' | 'mustard' | 'lupin' | 'sulphites' | 'onion' | 'garlic';

/** Görsel anahtarı: merkezi kayıttaki yemek kimliği (restoran__yemek) ya da eski takma ad. Bkz. data/images/registry.ts */
export type ImageKey = string;

export interface Dish {
  /** M29: ürün ADINA göre içermesi OLASI alerjen grupları (doğrulanmış DEĞİL; bkz. lib/foodProfile.ts) */
  possibleAllergens?: string[];
  /** M28: adına göre etsiz görünüyor mu ('likely' doğrulanmamıştır) */
  vegetarian?: 'likely' | 'no' | 'unknown';
  id: string;
  restaurantId: string;
  name: string;
  /** M48: menüdeki bölüm adı (kalori/içerik tahmininde son çare olarak kullanılır) */
  category?: string;
  desc: string;
  price: Kurus;
  tags: DishTag[];
  /** Temsili içerik bilgisi — tıbbi güvenlik garantisi değildir. */
  contains: AvoidId[];
  /** 1 = hafif, 2 = orta, 3 = doyurucu */
  filling: 1 | 2 | 3;
  image?: ImageKey;
  isMain: boolean;
  /**
   * Gerçek veri: kaynak alerjen bilgisi yayımlamadıysa false → "Bilinmiyor". `contains` boş olsa bile
   * bu ürün "içermez" ya da "güvenli" sayılmaz. Demo verisinde tanımsızdır.
   */
  allergensKnown?: boolean;
  /** Gerçek veri: fiyat kaynağı ve tarihi */
  source?: { url: string; title: string; priceDate: string | null; checkedAt: string };
  /** İşletmenin yayınladığı ek ücret (servis ücreti vb.). Ayrı alan: menü fiyatına KARIŞTIRILMAZ.
   *  per 'unspecified' = kişi/masa/sipariş başına olduğu belirsiz → kesin toplamda gösterilmez (bkz. lib/cost.ts) */
  possibleFee?: { amount: Kurus; label: string; per: 'item' | 'person' | 'order' | 'unspecified' };
  /** YALNIZ SUNUM MODU: tahmini fiyat (örnek/marka menüsü). Arayüzde "Tahmini"; toplamlar da tahmini sayılır. */
  estimated?: boolean;
  /** M26.1: doğrulanmış fiyatın türü. 'delivery' = paket servis fiyatı (arayüzde küçük "P"); 'dine_in' = restoran içi. Tahmini üründe yoktur. */
  priceKind?: 'dine_in' | 'delivery';
}

export interface SeedProfile {
  count: number;
  overall: number;
  taste: number;
  value: number;
  service: number;
  /** Son 30 günde yazılmış değerlendirme oranı (0–1). */
  recentShare: number;
}

export interface Restaurant {
  id: string;
  name: string;
  tagline: string;
  description: string;
  cuisines: CuisineId[];
  images: ImageKey[];
  /** Örnek yürüme süresi (dk). Doğrulanmış konum verisi değildir. */
  sampleWalkMin: number;
  area: string;
  hours: string;
  dishes: Dish[];
  seed: SeedProfile;
  /** Gerçek veri: doğrulanmış işletme (konumu bilinmiyorsa null) */
  real?: { category: string; location: { lat: number; lon: number } | null; address: string | null; checkedAt: string };
}

export interface ReviewScores {
  overall: number;
  taste: number;
  value: number;
  service: number;
}

export interface Review extends ReviewScores {
  id: string;
  restaurantId: string;
  authorId: string;
  authorName: string;
  text?: string;
  createdAt: number;
  mine?: boolean;
}

/* ───────── Uygulama durumu ───────── */

export interface Preferences {
  cuisines: CuisineId[];
  /** ALERJİ ve sağlık kaynaklı kaçınılan içerikler: sıkı kural (eşleşen ve içeriği doğrulanmamış ürün önerilmez). Yalnız cihazda saklanır. */
  avoid: AvoidId[];
  /** M55.1 · Damak zevki: sevilmeyen içerikler. Eleme yapmaz, yalnız sıralamayı etkiler. Yalnız cihazda saklanır. */
  dislike?: AvoidId[];
}

export interface Session {
  /** guest: hesapsız, veriler yalnız bu cihazda · demo: geliştirici test modu · account: Supabase hesabı */
  mode: 'guest' | 'demo' | 'account';
  name: string;
  /** Yalnız hesapta: sunucunun doğruladığı kimlik ve e-posta (şifre/jeton BURADA TUTULMAZ) */
  userId?: string;
  email?: string;
}

/** Öğün planı kalemi: seçilen yemek; kayıt anındaki fiyatın anlık görüntüsü. HARCAMA SAYILMAZ. */
export interface MealItem {
  id: string; // UUID
  date: string; // YYYY-MM-DD
  mealId: string;
  dishId: string | null;
  venueId: string | null;
  dishName: string;
  venueName: string;
  price: Kurus;
  /** Menü fiyatının kaynak/doğrulama tarihi (YYYY-MM-DD) */
  priceDate: string | null;
  addOn?: { dishId: string | null; name: string; price: Kurus } | null;
  /** Nasıl uygulandığı belirsiz olası ek ücret (ör. servis ücreti). Toplama KESİN olarak eklenmez. */
  fee?: { label: string; amount: Kurus } | null;
  source: 'assistant' | 'menu' | 'import';
  /** Tahmini fiyatlı ürün (yalnız sunum modunda oluşur) */
  estimated?: boolean;
  /** M26.1: plana eklendiği andaki fiyat türü ('delivery' = paket servis fiyatı) */
  priceKind?: 'dine_in' | 'delivery';
  status: 'planned' | 'eaten';
  expenseId?: string | null;
  createdAt: number;
}

export type OnboardingStep = 'privacy' | 'location' | 'budget' | 'prefs' | 'done';
export type DocId = 'aydinlatma' | 'gizlilik' | 'kullanim_kosullari' | 'acik_riza_yapay_zeka';
export interface DocRecord {
  version: string;
  action: 'shown' | 'accepted' | 'granted' | 'revoked';
  at: string;
}

export interface NotificationPrefs {
  mealReminders: boolean;
  budgetAlerts: boolean;
  weeklyPick: boolean;
}

export interface AppState {
  version: 1;
  onboarded: boolean;
  session: Session | null;
  prefs: Preferences;
  defaultBudget: Kurus;
  template: Meal[];
  plans: Record<string, DayPlan>;
  expenses: Expense[];
  favorites: { restaurants: string[]; dishes: string[] };
  myReviews: Review[];
  notifications: NotificationPrefs;
  /* ── Aşama 6 (isteğe bağlı alanlar: eski kayıtlar bozulmaz) ── */
  mealItems?: MealItem[];
  onboardingStep?: OnboardingStep;
  budgetPeriod?: 'daily' | 'weekly';
  weeklyBudget?: Kurus | null;
  /** Bölge (AREAS kimliği). GPS koordinatı burada TUTULMAZ. */
  region?: string | null;
  /** Konum izni yalnız bu cihazda kullanılıyor mu (kullanıcı tercihi) */
  locationOnDevice?: boolean;
  /** Gizlilik belgelerinin son kaydı (sürüm ve tarih) */
  docs?: Partial<Record<DocId, DocRecord>>;
  /** Cihazdaki (misafir) verilerin hesaba aktarımı kararı */
  localImport?: 'imported' | 'declined' | null;
}
