/**
 * Asistan çekirdeği (SUNUCU) — yapay zekâdan BAĞIMSIZ, deterministik kısım.
 *
 *  1) İstemciden gelen bütçe bağlamını doğrular ve sınırlar (uzunluk, aralık, sayı).
 *  2) Doğrulanmış katalogdan (Supabase) YALNIZ fiyatı güncel ürünleri aday yapar; bütçe, ek ücret (en kötü durum, işletme
 *     başına bir kez), kaçınma/alerjen ve öneri türü (yemek / içecek / tatlı) filtrelerini burada uygular.
 *  3) Kural tabanlı öneriyi üretir (Gemini yoksa ya da kota dolduysa kullanılan yedek).
 *  4) Gemini'nin döndürdüğü seçimleri DOĞRULAR: kimlik aday listesinde mi, ek ürün aynı işletmeden mi, toplam bütçeye
 *     uyuyor mu; metindeki her TL tutarı hesaplanan değerlerden biri mi; yasak iddialar (alerjen güvenliği, "şu an açık",
 *     öğün atlama) var mı. Herhangi biri bozuksa metin deterministik açıklamayla değiştirilir.
 *  Fiyat, toplam ve kalan bütçe HER ZAMAN burada hesaplanır; yapay zekânın yazdığı sayıya güvenilmez.
 */
import { analyzeFood } from '../../../ai-app/src/lib/foodProfile.ts';
import { HttpError } from '../auth.ts';
import type { Menu, Venue } from '../../../ai-app/src/data/providers/types.ts';
import { formatTL, type Kurus } from '../../../ai-app/src/lib/money.ts';

/* ───────── Girdi ───────── */

const MEAL_KINDS = ['breakfast', 'lunch', 'dinner', 'coffee', 'snack', 'reserve', 'custom'] as const;
const AVOID_IDS = ['gluten', 'dairy', 'egg', 'nuts', 'seafood', 'spicy', 'soy', 'sesame', 'celery', 'mustard', 'lupin', 'sulphites'] as const;
const TAGS = ['turkish', 'world', 'fastfood', 'vegetarian', 'chicken', 'meat', 'economic', 'homestyle', 'soup', 'cafe', 'vegan', 'light', 'spicy'] as const;
type AvoidId = (typeof AVOID_IDS)[number];

export const LIMITS = { message: 500, historyTurns: 6, historyText: 500, spent: 10, meals: 8, calc: 4, exclude: 30, planned: 10 } as const;

export interface MealIn {
  id: string;
  name: string;
  kind: (typeof MEAL_KINDS)[number];
  planned: Kurus;
  left: Kurus;
  closed: boolean;
}
export interface AssistantInput {
  message: string;
  history: { role: 'user' | 'assistant'; text: string }[];
  budget: {
    /** Bu istek için deterministik üst sınır (uygulamanın bütçe motoru hesaplar) */
    limit: Kurus;
    dayBudget: Kurus;
    dayRemaining: Kurus;
    daySpent: Kurus;
    weekBudget: Kurus | null;
    weekSpent: Kurus | null;
    meal: MealIn | null;
    meals: MealIn[];
    calc: string[];
  };
  spent: { label: string; amount: Kurus; meal: string }[];
  /** Kapanış 1 (M08): bugün için planlanan, henüz yenmemiş yemekler (isteğe bağlı; eski istemciler göndermez) */
  planned: { name: string; venue: string; price: Kurus; meal: string; estimated: boolean }[];
  prefs: { cuisines: string[]; avoid: AvoidId[] };
  request: { categories: string[]; hungry: boolean; light: boolean; economic: boolean; vegan: boolean };
  exclude: string[];
  area: string | null;
  hour: number;
  /** M38: kullanıcı yapay zekâ açık rızasını verdi mi? Yalnız `true` gönderilirse yapay zekâ kullanılabilir (eski istemciler göndermez → false) */
  aiConsent: boolean;
}

// eslint-disable-next-line no-control-regex
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const bad = () => new HttpError(400, 'invalid_input');
const money = (v: unknown, allowNeg = false): Kurus => {
  if (typeof v !== 'number' || !Number.isInteger(v) || Math.abs(v) > 100_000_000 || (!allowNeg && v < 0)) throw bad();
  return v;
};
const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : v == null ? [] : (() => { throw bad(); })());
const flag = (v: unknown) => v === true;

function meal(v: unknown): MealIn {
  const m = (v ?? {}) as Record<string, unknown>;
  const kind = MEAL_KINDS.includes(m.kind as MealIn['kind']) ? (m.kind as MealIn['kind']) : 'custom';
  return { id: clean(m.id, 40), name: clean(m.name, 40), kind, planned: money(m.planned), left: money(m.left, true), closed: flag(m.closed) };
}

export function parseInput(body: unknown): AssistantInput {
  const b = (body ?? {}) as Record<string, unknown>;
  const message = clean(b.message, LIMITS.message + 1);
  if (!message) throw bad();
  if (message.length > LIMITS.message) throw new HttpError(400, 'message_too_long');
  const bu = (b.budget ?? {}) as Record<string, unknown>;
  const pr = (b.prefs ?? {}) as Record<string, unknown>;
  const rq = (b.request ?? {}) as Record<string, unknown>;
  const hour = typeof b.hour === 'number' && Number.isInteger(b.hour) && b.hour >= 0 && b.hour <= 23 ? b.hour : 12;
  return {
    message,
    history: arr(b.history, 20)
      .map((h) => {
        const x = (h ?? {}) as Record<string, unknown>;
        return { role: x.role === 'assistant' ? ('assistant' as const) : ('user' as const), text: clean(x.text, LIMITS.historyText) };
      })
      .filter((h) => h.text)
      .slice(-LIMITS.historyTurns),
    budget: {
      limit: money(bu.limit),
      dayBudget: money(bu.dayBudget),
      dayRemaining: money(bu.dayRemaining, true),
      daySpent: money(bu.daySpent),
      weekBudget: bu.weekBudget == null ? null : money(bu.weekBudget),
      weekSpent: bu.weekSpent == null ? null : money(bu.weekSpent),
      meal: bu.meal == null ? null : meal(bu.meal),
      meals: arr(bu.meals, LIMITS.meals).map(meal),
      calc: arr(bu.calc, LIMITS.calc).map((c) => clean(c, 200)).filter(Boolean),
    },
    spent: arr(b.spent, LIMITS.spent).map((s) => {
      const x = (s ?? {}) as Record<string, unknown>;
      return { label: clean(x.label, 60), amount: money(x.amount), meal: clean(x.meal, 40) };
    }),
    prefs: {
      cuisines: arr(pr.cuisines, 12).filter((c): c is string => TAGS.includes(c as (typeof TAGS)[number])),
      avoid: arr(pr.avoid, 12).filter((a): a is AvoidId => AVOID_IDS.includes(a as AvoidId)),
    },
    request: {
      categories: arr(rq.categories, 12).filter((c): c is string => TAGS.includes(c as (typeof TAGS)[number])),
      hungry: flag(rq.hungry),
      light: flag(rq.light),
      economic: flag(rq.economic),
      vegan: flag(rq.vegan),
    },
    planned: arr(b.planned, LIMITS.planned).map((s) => {
      const x = (s ?? {}) as Record<string, unknown>;
      return { name: clean(x.name, 80), venue: clean(x.venue, 80), price: money(x.price), meal: clean(x.meal, 40), estimated: flag(x.estimated) };
    }),
    exclude: arr(b.exclude, LIMITS.exclude).map((x) => clean(x, 160)).filter(Boolean),
    area: clean(b.area, 40) || null,
    hour,
    aiConsent: b.aiConsent === true,
  };
}

/** Yapay zekâya gitmeden önce kişisel veri ayıklama: e-posta, telefon/kart gibi uzun numaralar, koordinatlar. */
export function scrub(text: string): string {
  return text
    .replace(/[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}/g, '[e-posta]')
    .replace(/\b\d{1,3}[.,]\d{4,}\s*,\s*\d{1,3}[.,]\d{4,}\b/g, '[konum]')
    .replace(/\+?\d[\d\s-]{8,}\d/g, '[numara]');
}

/* ───────── Aday ürünler ───────── */

export type ItemKind = 'food' | 'drink' | 'dessert';
const DESSERT_CAT = /tatlı|pasta|dondurma|dessert/i;
const FOOD = /yiyecek|yemek|kahvalt|tost|gözleme|burger|pizza|menü|günün|börek|pide|kebap|dürüm|makarna|pilav|simit|kruvasan|menemen|omlet|yumurta|kızartma|tavuk|patates/i;
export function itemKind(category: string | null, name: string): ItemKind {
  if (DESSERT_CAT.test(category ?? '')) return 'dessert';
  if (FOOD.test(category ?? '') || FOOD.test(name)) return 'food';
  return 'drink';
}

export interface Candidate {
  alias: string;
  dishId: string;
  venueId: string;
  venueName: string;
  area: string | null;
  name: string;
  category: string;
  kind: ItemKind;
  price: Kurus;
  /** Belirsiz ek ücret (işletme başına bir kez, en kötü durum) */
  fee: { amount: Kurus; label: string; per: string; note?: string } | null;
  worst: Kurus;
  fit: 'fits' | 'maybe' | 'over';
  score: number;
  openingHours: string | null;
  /** Aşama 7.3: tahmini fiyatlı ürün (tahmini katmandan) — doğrulanmış fiyat değildir */
  estimated?: boolean;
  /** Kapanış 1: ÖRNEK menüden (işletmenin gerçek menüsü değil) */
  sample?: boolean;
  /** M26.1: doğrulanmış PAKET SERVİS fiyatı (restoran içi fiyat değildir) */
  delivery?: boolean;
}

export interface Intent {
  kinds: ItemKind[];
  combo: boolean;
  allergy: boolean;
  economic: boolean;
  hungry: boolean;
  light: boolean;
  terms: string[];
}

const fold = (s: string) =>
  s.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');

export function intentOf(inp: AssistantInput): Intent {
  const n = inp.message.toLocaleLowerCase('tr');
  const insteadOfDrink = /(kahve|içecek|çay)\s*(yerine|değil)|yerine\s*yemek/.test(n);
  const drink = !insteadOfDrink && (/içecek|kahve|çay|latte|limonata|smoothie|milkshake|frappe|soda|kola|ayran|meyve suyu/.test(n) || inp.request.categories.includes('cafe'));
  const dessert = /tatlı|pasta|dondurma|cheesecake|brownie|tiramisu|sufle|kek\b/.test(n);
  const food = insteadOfDrink || /yemek|yesem|yiyeyim|yiyebilirim|\baç|doyurucu|kahvaltı|öğle|akşam|tost|börek|pizza|menemen|omlet|tavuk|patates|kruvasan|simit|poğaça|sandviç/.test(n) || (!drink && !dessert);
  const combo = /içecek dahil|içecekle|içeceği de|yanına (bir )?(içecek|kahve|çay)|toplam maliyet|ikisi birlikte/.test(n);
  const kinds: ItemKind[] = [];
  // "içecek dahil" isteğinde ana ürün yemektir; içecek ek olarak eklenir
  if (food || combo) kinds.push('food');
  if (drink && !combo) kinds.push('drink');
  if (dessert) kinds.push('dessert');
  if (!kinds.length) kinds.push('food');
  const terms = [...new Set(fold(n).split(/[^a-z0-9]+/).filter((w) => w.length >= 4))].slice(0, 12);
  return {
    kinds,
    combo,
    allergy:
      inp.prefs.avoid.some((a) => a !== 'spicy') ||
      /alerji|alerjen|glutensiz|gluten|çölyak|laktoz|sütsüz|süt ürünü|yumurtasız|fıstık|fındık|ceviz|kuruyemiş|deniz ürün|susam/.test(n),
    economic: inp.request.economic || /ucuz|ekonomik|uygun fiyat|hesaplı|en uygun|bütçe dostu/.test(n),
    hungry: inp.request.hungry,
    light: inp.request.light,
    terms,
  };
}

export interface CatalogEntry {
  venue: Venue;
  menu: Menu;
}

export interface Pool {
  intent: Intent;
  /** Ana öneri adayları (bütçeye uyan + yalnız ek ücret alınırsa aşan) */
  main: Candidate[];
  /** İçecek dahil istekleri için aynı işletmeden ek ürünler */
  addOns: Candidate[];
  /** Bilgi amaçlı: bütçeyi aşan en ucuz seçenekler (asla "uygun" denmez) */
  over: Candidate[];
  byAlias: Map<string, Candidate>;
  venuesWithPrices: number;
  /** Kullanıcı alerjen/kaçınma belirttiği hâlde alerjen bilgisi yayımlanmamış olduğu için çıkarılan ürün sayısı */
  allergenBlocked: number;
  excludedUnconfirmed: number;
}

export function buildPool(inp: AssistantInput, entries: CatalogEntry[], allEntriesCount: { unconfirmed: number }): Pool {
  const intent = intentOf(inp);
  const limit = inp.budget.limit;
  const exclude = new Set(inp.exclude);
  const items: Omit<Candidate, 'alias'>[] = [];
  let allergenBlocked = 0;
  for (const { venue, menu } of entries) {
    if (menu.priceStatus !== 'current') continue; // ikinci güvence: teyitsiz fiyat ASLA aday olmaz
    const fee = [...(menu.fees ?? [])].sort((a, b) => b.amount - a.amount)[0];
    for (const it of menu.items) {
      if (it.price == null || exclude.has(it.id)) continue;
      if (intent.allergy && it.allergens.status !== 'listed') {
        allergenBlocked++;
        continue;
      }
      const kind = itemKind(it.category, it.name);
      const feeAmt = fee && fee.per !== 'item' ? fee.amount : 0;
      const price = it.price + (fee?.per === 'item' ? fee.amount : 0);
      const worst = price + feeAmt;
      const hay = fold(`${it.name} ${it.category ?? ''}`);
      let score = intent.terms.reduce((s, t) => s + (hay.includes(t) ? 2 : 0), 0);
      if (inp.prefs.cuisines.includes('cafe') && venue.category === 'cafe') score += 0.5;
      // Aşama 7.3: kullanıcının mutfak tercihleri işletmenin mutfak etiketleriyle eşleşirse küçük öncelik
      if (inp.prefs.cuisines.some((c) => venue.cuisines?.some((v) => fold(v).includes(fold(c)) || fold(c).includes(fold(v))))) score += 0.5;
      // M28: ürünün kendi profili (adından çıkarılan mutfak etiketleri) kullanıcının sevdikleriyle eşleşirse öne alınır;
      // vejetaryen tercihinde et/tavuk/balık adı geçen ürünler geriye düşer (tercih, yasak değil; fiyat ve bütçe kuralları aynı)
      const prof = analyzeFood(it.name, it.category ?? '', venue.category ?? '');
      const liked = prof.cuisines.filter((c) => inp.prefs.cuisines.includes(c));
      score += Math.min(liked.length, 2) * 1.1;
      if (inp.prefs.cuisines.includes('vegetarian') && prof.vegetarian === 'no') score -= 2;
      items.push({
        dishId: it.id,
        venueId: venue.id,
        venueName: venue.name,
        area: venue.location?.area ?? null,
        name: it.name,
        category: it.category ?? '',
        kind,
        price,
        fee: fee ? { amount: fee.amount, label: fee.label, per: fee.per, ...(fee.note ? { note: fee.note } : {}) } : null,
        worst,
        fit: worst <= limit ? 'fits' : price <= limit ? 'maybe' : 'over',
        score,
        openingHours: venue.openingHours ?? null,
        ...(it.priceEstimated ? { estimated: true } : {}),
        // M26.1: karışık menüde yalnız tahmini (örnek) ürün "örnek menü" sayılır; gerçek fiyatlı ürün sayılmaz
        ...(menu.dataStatus === 'sample' && it.priceEstimated ? { sample: true } : {}),
        ...(it.priceKind === 'delivery' ? { delivery: true } : {}),
      });
    }
  }
  const order = (a: Omit<Candidate, 'alias'>, b: Omit<Candidate, 'alias'>) =>
    b.score - a.score ||
    // Eşit uygunlukta doğrulanmış fiyat, tahmini fiyattan önce gelir
    // Sıra: doğrulanmış → marka menüsü (tahmini) → örnek menü
    Number(!!a.estimated) + Number(!!a.sample) - (Number(!!b.estimated) + Number(!!b.sample)) ||
    (intent.economic || intent.light ? a.worst - b.worst : intent.hungry ? b.worst - a.worst : Math.abs(a.worst - limit * 0.7) - Math.abs(b.worst - limit * 0.7)) ||
    a.name.localeCompare(b.name, 'tr');
  const inKind = items.filter((x) => intent.kinds.includes(x.kind));
  // Çeşitlilik: kategori başına en fazla 6, toplam 24 aday (istem kısa kalır)
  const diverse = (list: Omit<Candidate, 'alias'>[], n: number) => {
    const perCat = new Map<string, number>();
    const out: Omit<Candidate, 'alias'>[] = [];
    for (const x of list) {
      const k = `${x.venueId}|${x.category}`;
      if ((perCat.get(k) ?? 0) >= 6) continue;
      perCat.set(k, (perCat.get(k) ?? 0) + 1);
      out.push(x);
      if (out.length === n) break;
    }
    return out;
  };
  const main = diverse(inKind.filter((x) => x.fit !== 'over').sort(order), 24).map((x, i) => ({ ...x, alias: `u${i + 1}` }));
  const mainVenues = new Set(main.map((m) => m.venueId));
  const addOns = intent.combo
    ? items
        .filter((x) => x.kind === 'drink' && mainVenues.has(x.venueId) && x.price <= limit)
        .sort((a, b) => a.price - b.price)
        .slice(0, 12)
        .map((x, i) => ({ ...x, alias: `i${i + 1}` }))
    : [];
  const over = inKind
    .filter((x) => x.fit === 'over')
    .sort((a, b) => a.worst - b.worst)
    .slice(0, 2)
    .map((x, i) => ({ ...x, alias: `o${i + 1}` }));
  const byAlias = new Map<string, Candidate>([...main, ...addOns].map((c) => [c.alias, c]));
  return { intent, main, addOns, over, byAlias, venuesWithPrices: entries.filter((e) => e.menu.priceStatus === 'current').length, allergenBlocked, excludedUnconfirmed: allEntriesCount.unconfirmed };
}

/* ───────── Kartlar ve hesaplar (deterministik) ───────── */

export interface Card {
  dishId: string;
  venueId: string;
  dishName: string;
  venueName: string;
  area: string | null;
  category: string;
  price: Kurus;
  addOn: { dishId: string; name: string; price: Kurus } | null;
  /** Kesin tutar (menü fiyatları toplamı) */
  total: Kurus;
  /** Belirsiz ek ücret alınırsa (işletme başına bir kez) */
  worst: Kurus;
  fee: { amount: Kurus; label: string; note?: string } | null;
  fit: 'fits' | 'maybe' | 'over';
  dayRemainingAfter: Kurus;
  dayRemainingAfterWorst: Kurus;
  mealLeftAfter: Kurus | null;
  reason: string;
  openingHours: string | null;
  mealId: string | null;
  /** Aşama 7.3: ana ürünün ya da ek ürünün fiyatı tahmini */
  estimated?: boolean;
  /** Kapanış 1: ürün ÖRNEK menüden — işletmenin gerçek menüsünde olduğu iddia edilmez */
  sample?: boolean;
  /** M26.1: doğrulanmış PAKET SERVİS fiyatı (restoran içi fiyat değildir) */
  delivery?: boolean;
}

export function makeCard(inp: AssistantInput, c: Candidate, add: Candidate | null, reason: string): Card {
  const total = c.price + (add?.price ?? 0);
  const feeAmt = c.fee && c.fee.per !== 'item' ? c.fee.amount : 0;
  const worst = total + feeAmt;
  const limit = inp.budget.limit;
  return {
    dishId: c.dishId,
    venueId: c.venueId,
    dishName: c.name,
    venueName: c.venueName,
    area: c.area,
    category: c.category,
    price: c.price,
    addOn: add ? { dishId: add.dishId, name: add.name, price: add.price } : null,
    total,
    worst,
    fee: feeAmt ? { amount: feeAmt, label: c.fee!.label, ...(c.fee!.note ? { note: c.fee!.note } : {}) } : null,
    fit: worst <= limit ? 'fits' : total <= limit ? 'maybe' : 'over',
    dayRemainingAfter: inp.budget.dayRemaining - total,
    dayRemainingAfterWorst: inp.budget.dayRemaining - worst,
    mealLeftAfter: inp.budget.meal ? inp.budget.meal.left - total : null,
    reason: reason.slice(0, 160),
    openingHours: c.openingHours,
    mealId: inp.budget.meal?.id || null,
    ...(c.estimated || add?.estimated ? { estimated: true } : {}),
    ...(c.sample || add?.sample ? { sample: true } : {}),
    ...(c.delivery || add?.delivery ? { delivery: true } : {}),
  };
}

export function ruleReason(inp: AssistantInput, c: Candidate, add: Candidate | null): string {
  const total = c.price + (add?.price ?? 0);
  const worst = total + (c.fee && c.fee.per !== 'item' ? c.fee.amount : 0);
  const under = inp.budget.limit - worst;
  const parts = [under === 0 ? 'Bütçene tam uyuyor' : under > 0 ? `Üst sınırın ${formatTL(under)} altında` : 'Servis ücreti alınırsa sınırı aşabilir'];
  if (add) parts.push(`${add.name} ile birlikte`);
  if (c.kind === 'food' && inp.request.hungry) parts.push('yemek seçeneği');
  if (c.sample || add?.sample) parts.push('örnek menü · tahmini fiyat');
  else if (c.estimated || add?.estimated) parts.push('tahmini fiyat');
  else if (c.delivery || add?.delivery) parts.push('paket servis fiyatı');
  return parts.join(' · ');
}

/** Kural tabanlı seçim: işletme çeşitliliğiyle ilk 3 (yalnız bütçeye "fits" olanlar; yoksa "maybe") */
export function rulePicks(inp: AssistantInput, pool: Pool): { c: Candidate; add: Candidate | null }[] {
  const pickFrom = pool.main.some((m) => m.fit === 'fits') ? pool.main.filter((m) => m.fit === 'fits') : [...pool.main];
  const out: Candidate[] = [];
  const seenVenue = new Set<string>();
  for (const m of pickFrom) {
    if (seenVenue.has(m.venueId)) continue;
    out.push(m);
    seenVenue.add(m.venueId);
    if (out.length === 3) break;
  }
  for (const m of pickFrom) if (out.length < 3 && !out.includes(m)) out.push(m);
  // Aşama 7.3 · çeşitlilik: konuşma ilerledikçe aynı soruya aynı üç ürün dönmesin. Her seçenek, aynı işletmede aynı uygunluk
  // düzeyindeki (aynı eşleşme puanı ve bütçe durumu) adaylar arasında konuşmanın sırasına göre döndürülür. Rastgele değildir
  // (aynı girdi → aynı seçim). Mesajla doğrudan eşleşen en iyi ürün (puanı > 0) yerinde kalır.
  const turn = Math.floor(inp.history.length / 2);
  if (turn > 0) {
    const used = new Set<string>();
    for (let i = 0; i < out.length; i++) {
      const m = out[i];
      if (i === 0 && m.score > 0) {
        used.add(m.dishId);
        continue;
      }
      const alts = pickFrom.filter((x) => x.venueId === m.venueId && x.score === m.score && x.fit === m.fit && !used.has(x.dishId));
      const pick = alts.length ? alts[(Math.max(0, alts.indexOf(m)) + turn) % alts.length] : m;
      out[i] = pick;
      used.add(pick.dishId);
    }
  }
  return out.map((c) => {
    if (!pool.intent.combo) return { c, add: null };
    const fee = c.fee && c.fee.per !== 'item' ? c.fee.amount : 0;
    const add = pool.addOns.find((a) => a.venueId === c.venueId && c.price + a.price + fee <= inp.budget.limit) ?? null;
    return { c, add };
  });
}

/* ───────── Metin ───────── */

export function notes(_inp: AssistantInput, pool: Pool, cards: Card[]): string[] {
  // Kapanış 1 (M08): alerjen notu YALNIZ kullanıcı alerjen/kaçınma belirttiyse gösterilir; belirtmediyse gereksiz uyarı yok.
  // Her iki durumda da hiçbir ürün için "güvenli" denmez.
  const out: string[] = [];
  if (cards.some((c) => c.fee))
    out.push('Callia Coffee menüsünde açıklamasız bir "Servis Ücreti 60 TL" satırı var; kişi, masa ya da sipariş başına olduğu belirtilmemiş. Fiyatlara eklenmedi; bütçe kontrolünde en kötü durumda bir kez alınacağı varsayıldı.'.replace('Callia Coffee', cards.find((c) => c.fee)!.venueName));
  if (pool.allergenBlocked) out.push(`Belirttiğin alerjen/kaçınma için menülerde doğrulanmış alerjen bilgisi yok; bu yüzden ${pool.allergenBlocked} ürünü güvenli diye öneremem. İşletmeye mutlaka sor.`);
  else if (pool.intent.allergy) out.push('Alerjen bilgisi menülerde yayımlanmamış; hiçbir ürün için alerjen güvenliği garantisi verilemez.');
  if (cards.some((c) => c.sample)) out.push('“Örnek menü” ürünleri işletmenin kendi menüsünden değildir (menüye ulaşılamadı); benzer işletmelerde sık bulunan ürünler ve tahmini fiyatlardır.');
  if (cards.some((c) => c.estimated && !c.sample)) out.push('“Tahmini” işaretli fiyatlar yaklaşık değerlerdir; gerçek tutar farklı olabilir.');
  if (cards.some((c) => c.delivery)) out.push('“Paket servis fiyatı” işaretli tutarlar şubenin çevrim içi sipariş menüsünden alındı; restoran içi fiyat farklı olabilir.');
  if (pool.venuesWithPrices < 3) out.push(`Şu an fiyatlı menüsü olan ${pool.venuesWithPrices} işletme var; seçenekler bununla sınırlı.`);
  if (pool.excludedUnconfirmed) out.push('Fiyatı güncel olmayan menüler önerilere dahil edilmedi.');
  return out;
}

export function ruleText(inp: AssistantInput, pool: Pool, cards: Card[]): string {
  const b = inp.budget;
  if (b.dayRemaining <= 0) return b.dayRemaining < 0 ? `Bugünkü bütçeni ${formatTL(-b.dayRemaining)} aştın; bütçene uygun bir seçenek gösteremiyorum. İstersen planını birlikte gözden geçirelim — öğün atlamanı önermem.` : 'Bugünkü bütçenin tamamını kullandın; bütçene uygun bir seçenek gösteremiyorum. Planını gözden geçirmek ister misin? Öğün atlamanı önermem.';
  if (pool.allergenBlocked && !cards.length) return 'Belirttiğin alerjen ya da kaçınma için doğrulanmış alerjen bilgisi olan bir ürün yok, bu yüzden güvenli bir öneri yapamıyorum. İşletmeye doğrudan sormanı öneririm.';
  if (!cards.length) return `Menülerde ${formatTL(b.limit)} üst sınırına uyan bir seçenek bulamadım.`;
  const first = cards[0];
  const after = first.fee ? ` (servis ücreti alınırsa ${formatTL(first.dayRemainingAfterWorst)})` : '';
  return `${formatTL(b.limit)} üst sınırla ${cards.length > 1 ? `${cards.length} seçenek` : 'bir seçenek'} buldum. İlkini seçersen günün kalanı ${formatTL(first.dayRemainingAfter)} olur${after}.`;
}

/* ───────── Yapay zekâ çıktısını doğrulama ───────── */

const FORBIDDEN = [
  /alerjen\s*(içermez|yok(tur)?)|alerji\s*(yapmaz|açısından güvenli)|alerjiye uygun|güvenle (yiyebilir|tüketebilir)|glutensiz(dir)?\b|laktozsuz(dur)?\b/i,
  /şu an(da)? açık|şimdi açık|açık olduğunu|7\/24 açık|kesin(likle)? açık/i,
  /(öğünü|öğün|kahvaltıyı|öğle yemeğini|akşam yemeğini)\s+(atla|atlayabilir|geç(ebilirsin|iştir))|aç\s+kalabilirsin|hiçbir şey yeme/i,
];

/** Metindeki TL tutarları (kuruş) — "120 TL", "17,50 ₺", "₺1.350", "1350 lira" */
export function amountsIn(text: string): Kurus[] {
  const out: Kurus[] = [];
  const num = '(\\d{1,3}(?:\\.\\d{3})+|\\d+)(?:,(\\d{1,2}))?';
  const toK = (i: string, d?: string) => Number(i.replace(/\./g, '')) * 100 + (d ? Number(d.padEnd(2, '0')) : 0);
  for (const m of text.matchAll(new RegExp(`${num}\\s*(?:tl\\b|₺|lira)`, 'giu'))) out.push(toK(m[1], m[2]));
  for (const m of text.matchAll(new RegExp(`₺\\s*${num}`, 'gu'))) out.push(toK(m[1], m[2]));
  return out;
}

export function allowedAmounts(inp: AssistantInput, pool: Pool, cards: Card[]): Set<Kurus> {
  const b = inp.budget;
  const s = new Set<Kurus>([b.limit, b.dayBudget, Math.abs(b.dayRemaining), b.daySpent]);
  if (b.weekBudget != null) s.add(b.weekBudget);
  if (b.weekSpent != null) s.add(b.weekSpent);
  if (b.weekBudget != null && b.weekSpent != null) s.add(Math.abs(b.weekBudget - b.weekSpent));
  for (const m of [...b.meals, ...(b.meal ? [b.meal] : [])]) [m.planned, Math.abs(m.left)].forEach((x) => s.add(x));
  for (const x of inp.spent) s.add(x.amount);
  for (const c of [...pool.main, ...pool.addOns, ...pool.over]) {
    [c.price, c.worst, Math.abs(b.limit - c.worst), Math.abs(b.limit - c.price), Math.abs(b.dayRemaining - c.price), Math.abs(b.dayRemaining - c.worst)].forEach((x) => s.add(x));
    if (c.fee) s.add(c.fee.amount);
  }
  for (const c of cards)
    [c.total, c.worst, Math.abs(c.dayRemainingAfter), Math.abs(c.dayRemainingAfterWorst), Math.abs(b.limit - c.total), Math.abs(b.limit - c.worst), ...(c.mealLeftAfter != null ? [Math.abs(c.mealLeftAfter)] : []), ...(c.addOn ? [c.addOn.price] : [])].forEach((x) => s.add(x));
  return s;
}

export type Guard = 'invalid_pick' | 'price_mismatch' | 'forbidden_claim' | 'empty_reply' | null;

export interface ModelOut {
  reply: string;
  picks: { id: string; addId?: string; reason: string }[];
  followups: string[];
}

/** Şema doğrulaması (model çıktısı güvenilmez veri sayılır) */
export function readModelOut(x: unknown): ModelOut | null {
  const o = (x ?? {}) as Record<string, unknown>;
  if (typeof o.reply !== 'string') return null;
  const picks = (Array.isArray(o.picks) ? o.picks : []).slice(0, 3).map((p) => {
    const q = (p ?? {}) as Record<string, unknown>;
    return { id: clean(q.id, 8), addId: clean(q.addId, 8) || undefined, reason: clean(q.reason, 160) };
  });
  const followups = (Array.isArray(o.followups) ? o.followups : []).slice(0, 3).map((f) => clean(f, 80)).filter(Boolean);
  return { reply: clean(o.reply, 700), picks, followups };
}

export function validateModel(inp: AssistantInput, pool: Pool, out: ModelOut): { cards: Card[]; reply: string; guard: Guard; rejected: number } {
  let rejected = 0;
  const cards: Card[] = [];
  const seen = new Set<string>();
  for (const p of out.picks) {
    const c = pool.byAlias.get(p.id);
    if (!c || !c.alias.startsWith('u') || seen.has(c.dishId)) {
      rejected++;
      continue;
    }
    let add: Candidate | null = null;
    if (p.addId) {
      const a = pool.byAlias.get(p.addId);
      if (!a || !a.alias.startsWith('i') || a.venueId !== c.venueId) {
        rejected++;
        continue;
      }
      add = a;
    }
    const card = makeCard(inp, c, add, p.reason || ruleReason(inp, c, add));
    if (card.fit === 'over') {
      rejected++;
      continue;
    }
    seen.add(c.dishId);
    cards.push(card);
  }
  let guard: Guard = rejected ? 'invalid_pick' : null;
  let reply = out.reply;
  if (!guard && !reply) guard = 'empty_reply';
  if (!guard && FORBIDDEN.some((re) => re.test(reply))) guard = 'forbidden_claim';
  if (!guard) {
    const ok = allowedAmounts(inp, pool, cards);
    const okArr = [...ok];
    if (amountsIn(reply).some((a) => !ok.has(a) && !okArr.some((x) => Math.abs(x - a) <= 50))) guard = 'price_mismatch';
  }
  if (guard) {
    // Uydurma/yanlış bilgi şüphesi: kartlar yalnız geçerli seçimlerden; hiç yoksa kural tabanlı seçimler; metin deterministik
    const final = cards.length && guard !== 'invalid_pick' ? cards : rulePicks(inp, pool).map(({ c, add }) => makeCard(inp, c, add, ruleReason(inp, c, add)));
    return { cards: final, reply: ruleText(inp, pool, final), guard, rejected };
  }
  return { cards, reply, guard, rejected };
}
