/* ───────── M55.1 + M56 · Merkezi içerik ve alerjen değerlendirmesi ─────────
 * Küçük yemek kartı, yemek detayı, öneri algoritması ve Yemek Asistanı AYNI işlevi kullanır.
 *
 * VERİ KAYNAKLARI (güvenilirlik sırası; ekranda birbirine karıştırılmaz)
 *  1) declared  : içerik listesi bilinen ürün (sunum/örnek veri) → d.contains
 *  2) official  : markanın yayımladığı alerjen listesi (src/data/nutrition/official.ts) → "doğrulanmış"
 *  3) estimate  : ürün adı + kategoriye göre TİPİK içerik ve OLASI alerjen → her zaman "olası"
 *  4) none      : hiçbir çıkarım yapılamayan ürün
 *
 * GÜVENLİK KURALLARI
 *  - Tahmin hiçbir zaman "içermez" demez. Tahmini listede bulunmayan bir alerjen için sonuç "check"tir (içeriği doğrula).
 *  - Resmî listede bulunmayan alerjen, kaynak çapraz teması da kapsadığını açıkça beyan etmedikçe "eşleşme yok" sayılmaz (M57.2).
 *  - Yalnız içeriği beyan edilmiş (örnek) veride işaretli olmayan içerik "eşleşme yok" sayılır.
 *  - Hiçbir sonuç "güvenli" ya da "alerjine uygun" diye etiketlenmez.
 *  - Damak zevki (dislike) ayrı değerlendirilir: sıralamayı etkiler, eleme yapmaz.
 */
import type { AvoidId, Dish } from '../domain/types';
import { looksSpicy } from './dishKind';
import { AVOID_TO_ALLERGENS, foldTr, type AllergenId } from './foodProfile';
import { OFFICIAL } from '../data/nutrition/official';
import { nutritionFor } from './nutrition';

export type ContentSource = 'declared' | 'official' | 'estimate' | 'none';
export interface DishContent {
  source: ContentSource;
  /** Doğrulanmış alerjen grupları (resmî liste); yoksa null */
  verified: AllergenId[] | null;
  /** Tipik içerikten / addan çıkarılan OLASI alerjen grupları (doğrulanmış değildir) */
  possible: AllergenId[];
  /** Bilinen ya da tipik içerik listesi */
  ingredients: string[];
  ingredientsOfficial: boolean;
  /** Kaynağın "içerebilir / eser miktar" dediği alerjenler */
  traces: AllergenId[];
  /** Kaynak, listede yazmayan alerjenler için çapraz temas olmadığını AÇIKÇA beyan ediyor mu (M57.2) */
  covered: boolean;
}

type DishLike = Pick<Dish, 'name' | 'restaurantId' | 'contains' | 'tags'> & Partial<Pick<Dish, 'category' | 'allergensKnown' | 'possibleAllergens'>>;

const cache = new Map<string, DishContent>();

/** Bir ürünün içerik bilgisi ve güvenilirlik düzeyi */
export function dishContent(d: DishLike): DishContent {
  const key = `${d.restaurantId}|${d.name}|${d.category ?? ''}|${d.allergensKnown === false ? 0 : 1}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let out: DishContent;
  if (d.allergensKnown !== false) out = { source: 'declared', verified: null, possible: [], ingredients: [], ingredientsOfficial: true, traces: [], covered: true };
  else {
    const nut = nutritionFor({ name: d.name, category: d.category ?? null, restaurantId: d.restaurantId });
    const fromName = (d.possibleAllergens ?? []) as AllergenId[];
    const official = nut?.allergens?.official ? nut.allergens.list : null;
    const possible = [...new Set<AllergenId>([...(nut?.allergens && !nut.allergens.official ? nut.allergens.list : []), ...fromName])];
    out = {
      source: official ? 'official' : possible.length || nut?.ingredients ? 'estimate' : 'none',
      verified: official,
      possible,
      ingredients: nut?.ingredients?.list ?? [],
      ingredientsOfficial: !!nut?.ingredients?.official,
      traces: nut?.traces ?? [],
      covered: !!official && OFFICIAL[d.restaurantId]?.crossContactCovered === true,
    };
  }
  cache.set(key, out);
  return out;
}

/** Alerjen grubu olmayan içerikler (ürün adında ya da içerik listesinde aranır) */
const WORDS: Partial<Record<AvoidId, RegExp>> = {
  onion: / (sogan|soganli|sogansiz)/,
  garlic: / (sarimsak|sarimsakli|sarmisak)/,
};
function ingredientSeen(d: DishLike, c: DishContent, id: AvoidId): boolean {
  if (id === 'spicy') return d.tags.includes('spicy') || looksSpicy(d.name) || c.ingredients.some((i) => looksSpicy(i));
  const re = WORDS[id];
  if (!re) return false;
  // "soğansız" ürün adı içeriğin OLMADIĞINI söyler; o durumda eşleşme sayılmaz
  const name = foldTr(d.name);
  if (id === 'onion' && / sogansiz/.test(name)) return false;
  return re.test(name) || c.ingredients.some((i) => re.test(foldTr(i)));
}

export type MatchLevel = 'none' | 'check' | 'possible' | 'verified';
const RANK: Record<MatchLevel, number> = { none: 0, check: 1, possible: 2, verified: 3 };

/** Tek bir kaçınılan içerik için sonuç */
export function matchOne(d: DishLike, id: AvoidId): MatchLevel {
  const c = dishContent(d);
  const groups = AVOID_TO_ALLERGENS[id] ?? [];
  if (c.source === 'declared') {
    if (d.contains.includes(id)) return 'verified';
    return groups.length === 0 && ingredientSeen(d, c, id) ? 'possible' : 'none';
  }
  if (groups.length === 0) {
    // Acı, soğan, sarımsak: alerjen listesinde yer almaz; yalnız ad/içerik listesinden anlaşılır
    if (ingredientSeen(d, c, id)) return c.ingredientsOfficial && id !== 'spicy' ? 'verified' : 'possible';
    return 'check';
  }
  if (c.verified) {
    if (c.verified.some((a) => groups.includes(a))) return 'verified';
    if (c.traces.some((a) => groups.includes(a))) return 'possible';
    // M57.2: resmî listede YAZMAMASI çapraz temas olmadığı anlamına gelmez. Kaynak bunu açıkça beyan etmediyse "içeriği doğrula".
    return c.covered ? 'none' : 'check';
  }
  return c.possible.some((a) => groups.includes(a)) ? 'possible' : 'check';
}

export const AVOID_SHORT: Record<AvoidId, string> = {
  gluten: 'gluten', dairy: 'süt', egg: 'yumurta', nuts: 'kuruyemiş', seafood: 'deniz ürünü', spicy: 'acı', soy: 'soya', sesame: 'susam',
  celery: 'kereviz', mustard: 'hardal', lupin: 'acı bakla', sulphites: 'sülfit', onion: 'soğan', garlic: 'sarımsak',
};
const cap = (s: string) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
function joinTr(ids: AvoidId[]): string {
  const n = ids.map((i) => AVOID_SHORT[i]);
  if (n.length <= 1) return n[0] ?? '';
  if (n.length === 2) return `${n[0]} ve ${n[1]}`;
  return `${n[0]}, ${n[1]} +${n.length - 2}`;
}

export interface PersonalCheck {
  /** En güçlü sonuç: verified (kırmızı) › possible (turuncu) › check (içeriği doğrula) › none (etiket yok) */
  level: MatchLevel;
  /** Eşleşen kaçınılan içerikler (level'e ait olanlar) */
  hits: AvoidId[];
  /** Kısa kart etiketi: "Süt içerir" · "Gluten içerebilir" · "İçeriği doğrula"; etiket gerekmiyorsa null */
  label: string | null;
}

/** Kullanıcının ALERJİ / sağlık kaynaklı kaçındıklarına göre ürün değerlendirmesi */
export function personalCheck(d: DishLike, avoid: readonly AvoidId[]): PersonalCheck {
  if (!avoid.length) return { level: 'none', hits: [], label: null };
  let level: MatchLevel = 'none';
  const by: Record<MatchLevel, AvoidId[]> = { none: [], check: [], possible: [], verified: [] };
  for (const id of avoid) {
    const m = matchOne(d, id);
    by[m].push(id);
    if (RANK[m] > RANK[level]) level = m;
  }
  const hits = by[level];
  const label = level === 'verified' ? `${cap(joinTr(hits))} içerir` : level === 'possible' ? (hits.length === 1 && hits[0] === 'spicy' ? 'Acı olabilir' : `${cap(joinTr(hits))} içerebilir`) : level === 'check' ? 'İçeriği doğrula' : null;
  return { level, hits: level === 'none' ? [] : hits, label };
}

/** Damak zevki: sevilmeyen içeriklerden ürün adında / içeriğinde görülenler (eleme yapılmaz, sıralamada kullanılır) */
export function tasteHits(d: DishLike, dislike: readonly AvoidId[]): AvoidId[] {
  if (!dislike.length) return [];
  return dislike.filter((id) => {
    const m = matchOne(d, id);
    return m === 'verified' || m === 'possible';
  });
}

/**
 * M57.2 · Plan kalemi, sepet satırı ve favori gibi yalnız adı/işletmesi bilinen kayıtlar için aynı değerlendirme.
 * Katalogda karşılığı varsa (`dish`) o ürünün verisi kullanılır; yoksa içerik bilinmiyor kabul edilir.
 */
export function personalCheckFor(ref: { name: string; restaurantId?: string | null; category?: string | null }, dish: DishLike | undefined, avoid: readonly AvoidId[]): PersonalCheck {
  if (dish) return personalCheck(dish, avoid);
  return personalCheck({ name: ref.name, category: ref.category ?? undefined, restaurantId: ref.restaurantId ?? '', contains: [], tags: [], allergensKnown: false, possibleAllergens: [] }, avoid);
}

/** Katalog denetimi için sayım */
export function auditContent(dishes: DishLike[]): { total: number; verified: number; typical: number; possible: number; unknown: number } {
  const out = { total: dishes.length, verified: 0, typical: 0, possible: 0, unknown: 0 };
  for (const d of dishes) {
    const c = dishContent(d);
    if (c.source === 'official' || c.source === 'declared') out.verified += 1;
    if (c.ingredients.length) out.typical += 1;
    if (c.possible.length) out.possible += 1;
    if (c.source === 'none') out.unknown += 1;
  }
  return out;
}
