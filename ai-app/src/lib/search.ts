/**
 * NEYSEK · Akıllı arama motoru (Aşama 7.1)
 *
 * Saf fonksiyonlar; tarayıcıda, sunum modunda ve testlerde aynı çalışır. Ücretli/harici arama servisi kullanmaz.
 * Yalnız gerçek katalogdan (doğrulanmış işletmeler + menüler) oluşturulan dizinde arar; sonuç UYDURMAZ.
 *
 * - Türkçe karakter toleransı: "doner" → "döner", "cay" → "çay", "IHLAMUR" → "ıhlamur".
 * - Küçük yazım hataları: 4+ harfli sözcüklerde 1, 9+ harflilerde 2 harf farkı (ör. "hamburgr", "kahvsi").
 * - Fiyat ifadeleri: "150 TL altı", "150₺'den ucuz", "en fazla 150", "100-200 TL", "200 TL üstü".
 * - "uygun fiyatlı", "ucuz", "ekonomik", "bütçeme uygun" → bütçeye uygun ürünler.
 * - Tam eşleşme > sözcük başı > içerme > yazım toleranslı eşleşme.
 * - Fiyatı doğrulanmamış ürün fiyat/bütçe filtrelerine GİRMEZ; belirsiz ek ücret kesin fiyat sayılmaz (bütçe
 *   kontrolünde temkinli olarak bir kez eklenir).
 */

export type Kurus = number;

export interface SearchVenue {
  id: string;
  name: string;
  brandName?: string | null;
  branchLabel?: string | null;
  category?: string | null; // restaurant | cafe | fast_food
  cuisines: string[];
  area?: string | null;
  hasMenu: boolean;
}
export interface SearchItem {
  id: string;
  venueId: string;
  name: string;
  category?: string | null;
  /** kuruş; null → fiyat bilinmiyor */
  price: Kurus | null;
  /** fiyat doğrulanmış ve güncel mi (değilse fiyat filtrelerine girmez) */
  priceOk: boolean;
  /** işletmenin yayımladığı ek ücret (uygulanma birimi belirsiz olabilir) */
  fee?: { amount: Kurus; label: string; per: string } | null;
  /** YALNIZ SUNUM MODU: tahmini fiyat ve menü türü (gerçek katalogda hiç bulunmaz) */
  priceEstimated?: boolean;
  menuStatus?: 'brand' | 'sample' | 'branch';
  /** M26.1: doğrulanmış fiyatın türü ('delivery' = paket servis) */
  priceKind?: 'dine_in' | 'delivery';
}
export interface SearchIndex {
  venues: SearchVenue[];
  items: SearchItem[];
}

export interface ParsedQuery {
  /** fiyat ifadeleri ve dolgu sözcükleri çıkarılmış, normalize metin */
  text: string;
  tokens: string[];
  maxPrice?: Kurus;
  minPrice?: Kurus;
  /** "uygun fiyatlı / ucuz / bütçeme uygun" */
  budget: boolean;
}

export interface SearchOptions {
  /** Kalan / ayrılmış bütçe (kuruş). 0 ya da yoksa "ekonomik" sınırı kullanılır. */
  budgetLimit?: Kurus;
  /** Bütçe yokken "uygun fiyatlı" için üst sınır */
  economicMax?: Kurus;
  /** Ek filtreler (arayüz çipleri) */
  category?: string | null;
  maxPrice?: Kurus;
  budget?: boolean;
  sort?: 'relevance' | 'price';
  /** Aşama 7.2.2: yemek türü filtresi (ana sayfa kategorileri). Verilirse yalnız uyan ürünler; sorgu boş olabilir. */
  itemFilter?: (it: SearchItem) => boolean;
}

export interface VenueHit {
  venue: SearchVenue;
  score: number;
  /** fiyat/bütçe filtresi varken: koşula uyan ürün sayısı */
  matchingItems?: number;
}
export interface ItemHit {
  item: SearchItem;
  venue: SearchVenue;
  score: number;
  /** bütçe kontrolünde kullanılan temkinli tutar (fiyat + belirsiz ek ücret) */
  cost: Kurus | null;
}
export interface SearchResult {
  query: ParsedQuery;
  venues: VenueHit[];
  items: ItemHit[];
  /** uygulanan fiyat sınırı (kuruş) ve nedeni — arayüzde kısa açıklama için */
  priceCap?: { max?: Kurus; min?: Kurus; reason: 'query' | 'chip' | 'budget' | 'economic' };
  /** fiyat filtresi nedeniyle dışarıda kalan, fiyatı doğrulanmamış ürün sayısı */
  unverifiedSkipped: number;
}

export const ECONOMIC_MAX_DEFAULT: Kurus = 9000; // 90 ₺ — Keşfet'teki "Ekonomik" filtresiyle aynı

/* ───────── Normalizasyon ───────── */

const MAP: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
/** Küçük harf + Türkçe karakter katlama + noktalama temizliği */
export function fold(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâîû]/g, (c) => MAP[c] ?? c)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/₺/g, ' tl ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/* ───────── Sorgu çözümleme ───────── */

const STOP = new Set([
  'yemek', 'yemekler', 'yemekleri', 'yemegi', 'urun', 'urunler', 'urunleri', 'tl', 'lira', 'fiyat', 'fiyatli', 'fiyatlar',
  'ne', 'var', 'icin', 've', 'ile', 'olan', 'en', 'bir', 'bana', 'goster', 'ara', 'secenek', 'secenekler', 'yer', 'yerler',
]);
const BUDGET_RE = /\b(butceme uygun|butceye uygun|butcemi asmayan|uygun fiyat\w*|ucuz\w*|ekonomik|hesapli|cep dostu)\b/g;

export function parseQuery(raw: string): ParsedQuery {
  let s = ' ' + fold(raw) + ' ';
  let maxPrice: number | undefined;
  let minPrice: number | undefined;
  const tl = (n: string) => Math.round(Number(n) * 100);
  // aralık: "100-200 tl" (tire boşluğa dönüşür), "100 ile 200 arasi", "100 200 tl arasi"
  s = s.replace(/\b(\d{1,5})\s*(?:tl\s*)?(?:ile|ila|\s)\s*(\d{1,5})\s*(?:tl\s*arasi\w*|arasi\w*|tl)\b/g, (_m, a, b) => {
    minPrice = tl(String(Math.min(+a, +b)));
    maxPrice = tl(String(Math.max(+a, +b)));
    return ' ';
  });
  // üst sınır: "150 tl alti", "150 den ucuz", "150 e kadar", "en fazla 150", "max 150"
  s = s.replace(/\b(\d{1,5})\s*(?:tl\s*)?(?:ve\s+)?(?:alti\w*|asagi\w*|(?:d|t)(?:a|e)n\s+ucuz\w*|(?:y)?(?:a|e)\s+kadar)\b/g, (_m, a) => {
    maxPrice = tl(a);
    return ' ';
  });
  s = s.replace(/\b(?:en\s+fazla|en\s+cok|max|maks|maksimum)\s+(\d{1,5})\s*(?:tl)?\b/g, (_m, a) => {
    maxPrice = tl(a);
    return ' ';
  });
  // alt sınır: "200 tl ustu", "200 uzeri", "en az 200"
  s = s.replace(/\b(\d{1,5})\s*(?:tl\s*)?(?:ve\s+)?(?:ustu\w*|uzeri\w*|(?:d|t)(?:a|e)n\s+pahali\w*)\b/g, (_m, a) => {
    minPrice = tl(a);
    return ' ';
  });
  s = s.replace(/\ben\s+az\s+(\d{1,5})\s*(?:tl)?\b/g, (_m, a) => {
    minPrice = tl(a);
    return ' ';
  });
  // yalın "150 tl" → üst sınır olarak yorumlanır
  s = s.replace(/\b(\d{1,5})\s*tl\b/g, (_m, a) => {
    maxPrice ??= tl(a);
    return ' ';
  });
  let budget = false;
  s = s.replace(BUDGET_RE, () => {
    budget = true;
    return ' ';
  });
  const tokens = s.split(/\s+/).filter((t) => t && !STOP.has(t));
  return { text: tokens.join(' '), tokens, maxPrice, minPrice, budget };
}

/* ───────── Eşleştirme ───────── */

/** Damerau–Levenshtein (sınırlı): sınırı aşınca erken çıkar */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      rowMin = Math.min(rowMin, d[i][j]);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

/** Tek sözcüğün bir alanla eşleşme puanı (0 = eşleşmedi) */
export function tokenScore(t: string, field: string): number {
  if (!field || !t) return 0;
  const words = field.split(' ');
  let best = 0;
  for (const w of words) {
    if (w === t) return 10;
    if (t.length >= 2 && w.startsWith(t)) best = Math.max(best, 7);
  }
  if (best) return best;
  if (t.length >= 3 && field.replace(/ /g, '').includes(t)) return 5;
  if (/^\d+$/.test(t) || t.length < 4) return 0;
  const tol = t.length >= 9 ? 2 : 1;
  for (const w of words) {
    if (w.length >= 3 && editDistance(t, w, tol) <= tol) return 3;
    // yazarken: "hambur" → "hamburger" (önek + 1 harf hata)
    if (t.length >= 6 && w.length > t.length && editDistance(t, w.slice(0, t.length), 1) <= 1) best = Math.max(best, 2);
  }
  return best;
}

/* ───────── Dizin alanları ───────── */

const CUISINE_TR: Record<string, string> = {
  burger: 'burger hamburger', pizza: 'pizza', kebab: 'kebap kebab', doner: 'doner', cig_kofte: 'cig kofte', chicken: 'tavuk',
  coffee_shop: 'kahve kafe kahveci', breakfast: 'kahvalti', dessert: 'tatli tatlici', homestyle: 'ev yemekleri lokanta esnaf',
  manti: 'manti', kumpir: 'kumpir patates', sandwich: 'sandvic tost', rice: 'pilav', pasta: 'makarna', pide: 'pide',
  lahmacun: 'lahmacun', ice_cream: 'dondurma', seafood: 'balik deniz', vegetarian: 'vejetaryen', vegan: 'vegan',
};
const CATEGORY_TR: Record<string, string> = { restaurant: 'restoran lokanta', cafe: 'kafe cafe kahve', fast_food: 'fast food hizli' };
/** Menü kategorisinden türetilen arama sözcükleri ("Pastalar" → tatlı, "Soft Drinks" → içecek) */
function kindWords(category: string): string {
  const c = fold(category);
  const out: string[] = [];
  if (/pasta|tatli|dessert|dondurma|kek/.test(c)) out.push('tatli');
  if (/kahve|espresso|brew|coffee|kahveler/.test(c)) out.push('kahve icecek');
  if (/\bcay|caylar|cayi|tea\b/.test(c)) out.push('cay icecek');
  if (/icecek|drink|mesrubat|soft|smoothie|milkshake|frozen|limonata|moctail|mocktail|meyve su|chocolate|frappe/.test(c)) out.push('icecek soguk');
  if (/hot drinks|sicak/.test(c)) out.push('sicak icecek');
  if (/kahvalti/.test(c)) out.push('kahvalti');
  if (/yiyecek|atistirmalik/.test(c)) out.push('atistirmalik yiyecek');
  if (/gunun menusu/.test(c)) out.push('ev yemegi lokanta');
  return out.join(' ');
}

interface Prepared {
  v: { venue: SearchVenue; f: [string, number][]; name: string }[];
  i: { item: SearchItem; venue: SearchVenue; f: [string, number][]; name: string }[];
}
const prepCache = new WeakMap<SearchIndex, Prepared>();
function prepare(ix: SearchIndex): Prepared {
  const hit = prepCache.get(ix);
  if (hit) return hit;
  const byId = new Map(ix.venues.map((v) => [v.id, v]));
  const p: Prepared = {
    v: ix.venues.map((venue) => ({
      venue,
      name: fold(venue.name),
      f: [
        [fold(venue.name), 1],
        [fold(venue.brandName ?? ''), 0.9],
        [fold(venue.branchLabel ?? ''), 0.7],
        [fold(venue.cuisines.map((c) => CUISINE_TR[c] ?? c.replace(/_/g, ' ')).join(' ')), 0.8],
        [fold(CATEGORY_TR[venue.category ?? ''] ?? ''), 0.6],
        [fold(venue.area ?? ''), 0.5],
      ],
    })),
    i: ix.items.flatMap((item) => {
      const venue = byId.get(item.venueId);
      if (!venue) return [];
      return [
        {
          item,
          venue,
          name: fold(item.name),
          f: [
            [fold(item.name), 1],
            [fold(item.category ?? ''), 0.6],
            [fold(kindWords(item.category ?? '')), 0.5],
            [fold(`${venue.name} ${venue.brandName ?? ''}`), 0.45],
          ] as [string, number][],
        },
      ];
    }),
  };
  prepCache.set(ix, p);
  return p;
}

/**
 * Tüm sözcükler (AND) en az bir alanda eşleşmeli; puan = alan ağırlıklı toplam + tam/baş eşleşme bonusu.
 * `own`: ilk `own` alan kaydın KENDİ alanlarıdır (ürün adı/kategorisi). En az bir sözcük bunlarda eşleşmezse kayıt
 * elenir: "Palas Kahve" araması Palas'ın 125 ürününü değil, adında "kahve" geçenleri getirir.
 */
function score(tokens: string[], text: string, fields: [string, number][], name: string, own = fields.length): number {
  if (!tokens.length) return 1;
  let total = 0;
  let ownHit = false;
  for (const t of tokens) {
    let best = 0;
    fields.forEach(([f, w], i) => {
      const s = tokenScore(t, f) * w;
      if (s > 0 && i < own) ownHit = true;
      best = Math.max(best, s);
    });
    if (best === 0) return 0;
    total += best;
  }
  if (!ownHit) return 0;
  // Bonus yalnız tam sözcük eşleşmesinde: "tatli" araması "Tatlıses" adını öne çıkarmaz
  if (name === text) total += 30;
  else if (name.startsWith(text + ' ')) total += 15;
  else if (` ${name} `.includes(` ${text} `)) total += 8;
  return total;
}

/* ───────── Arama ───────── */

export function search(ix: SearchIndex, raw: string, opts: SearchOptions = {}): SearchResult {
  const q = parseQuery(raw);
  const p = prepare(ix);
  const cat = opts.category || null;
  // Fiyat sınırı: sorgudaki ifade ve arayüz çipi birlikte → daha sıkı olan geçerli
  const caps = [q.maxPrice, opts.maxPrice].filter((x): x is number => x != null);
  let max = caps.length ? Math.min(...caps) : undefined;
  let reason: NonNullable<SearchResult['priceCap']>['reason'] | undefined = q.maxPrice != null && q.maxPrice === max ? 'query' : max != null ? 'chip' : undefined;
  const wantsBudget = q.budget || !!opts.budget;
  if (wantsBudget) {
    const limit = opts.budgetLimit && opts.budgetLimit > 0 ? opts.budgetLimit : opts.economicMax ?? ECONOMIC_MAX_DEFAULT;
    if (max == null || limit < max) {
      max = limit;
      reason = opts.budgetLimit && opts.budgetLimit > 0 ? 'budget' : 'economic';
    }
  }
  const min = q.minPrice;
  const priceFilter = max != null || min != null;
  // Bütçe/fiyat kontrolü: fiyat + belirsiz ek ücret (temkinli, bir kez)
  const costOf = (it: SearchItem): number | null => (it.price == null ? null : it.price + (it.fee?.amount ?? 0));
  let unverifiedSkipped = 0;
  const priceOk = (it: SearchItem): boolean => {
    if (!priceFilter) return true;
    if (!it.priceOk || it.price == null) return false;
    const c = costOf(it)!;
    // Alt sınır ürünün kendi fiyatına göre, üst sınır temkinli tutara göre
    return (max == null || c <= max) && (min == null || it.price >= min);
  };

  const kind = opts.itemFilter;
  const items: ItemHit[] = [];
  for (const e of p.i) {
    if (cat && e.venue.category !== cat) continue;
    if (kind && !kind(e.item)) continue;
    const s = q.tokens.length || !kind ? score(q.tokens, q.text, e.f, e.name, 3) : 1;
    if (!s) continue;
    if (!priceOk(e.item)) {
      if (priceFilter && (!e.item.priceOk || e.item.price == null)) unverifiedSkipped++;
      continue;
    }
    items.push({ item: e.item, venue: e.venue, score: s, cost: costOf(e.item) });
  }
  const byPrice = (a: ItemHit, b: ItemHit) => (a.cost ?? Infinity) - (b.cost ?? Infinity);
  items.sort((a, b) =>
    opts.sort === 'price' || (!q.tokens.length && priceFilter)
      ? byPrice(a, b) || b.score - a.score
      : b.score - a.score || byPrice(a, b) || a.item.name.localeCompare(b.item.name, 'tr'),
  );

  const itemGate = priceFilter || !!kind;
  const qualifying = new Map<string, number>();
  if (itemGate) for (const h of items) qualifying.set(h.venue.id, (qualifying.get(h.venue.id) ?? 0) + 1);
  const ok = (it: SearchItem) => priceOk(it) && (!kind || kind(it));
  const venues: VenueHit[] = [];
  for (const e of p.v) {
    if (cat && e.venue.category !== cat) continue;
    const s = q.tokens.length ? score(q.tokens, q.text, e.f, e.name) : itemGate ? 1 : 0;
    if (!s) continue;
    if (itemGate) {
      // Fiyat/tür koşulu: işletmenin menüsünde koşula uyan en az bir ürün olmalı (menüsüz işletme için bilinmez)
      const n = q.tokens.length ? countQualifying(p, e.venue.id, ok, cat) : qualifying.get(e.venue.id) ?? 0;
      if (!n) continue;
      venues.push({ venue: e.venue, score: s, matchingItems: n });
    } else venues.push({ venue: e.venue, score: s });
  }
  venues.sort((a, b) => b.score - a.score || (b.matchingItems ?? 0) - (a.matchingItems ?? 0) || a.venue.name.localeCompare(b.venue.name, 'tr'));

  return { query: q, venues, items, priceCap: max != null || min != null ? { max, min, reason: reason ?? 'query' } : undefined, unverifiedSkipped };
}

function countQualifying(p: Prepared, venueId: string, ok: (it: SearchItem) => boolean, cat: string | null): number {
  let n = 0;
  for (const e of p.i) if (e.venue.id === venueId && (!cat || e.venue.category === cat) && ok(e.item)) n++;
  return n;
}
