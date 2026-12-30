import type { AvoidId, DayPlan, Dish, Expense, MealKind, Preferences, Restaurant } from '../domain/types';
import { currentMeal, summarize, type MealStatus } from './budget';
import type { Kurus } from './money';
import type { RestaurantStats } from './ranking';
import { dishCost, worstCaseCost } from './cost';
import { personalCheck, tasteHits } from './allergenCheck';
import { breakfastFit, foodGroup } from './dishKind';

export interface BudgetContext {
  meal?: MealStatus;
  limit: Kurus;
  label: string;
  sentence: string;
}

/** Şu anki öğün için harcanabilecek üst sınır: öğünün kalan planı (gün kalanını aşmadan). */
export function budgetContext(plan: DayPlan, dayExpenses: Expense[], now: Date = new Date()): BudgetContext {
  const s = summarize(plan, dayExpenses);
  const cm = currentMeal(plan, dayExpenses, now);
  const meal = s.meals.find((m) => m.id === cm?.id);
  if (s.remaining <= 0) return { meal, limit: 0, label: 'Bütçe kalmadı', sentence: 'Bugünkü bütçenin tamamı kullanıldı.' };
  if (meal && meal.kind !== 'reserve' && meal.left > 0) {
    const limit = Math.min(meal.left, s.remaining);
    return { meal, limit, label: `${meal.name} bütçene uygun`, sentence: `${meal.name} için ayırdığın tutar` };
  }
  const others = s.meals.filter((m) => !m.closed && m.kind !== 'reserve' && m.id !== meal?.id);
  const reserved = others.reduce((a, m) => a + Math.max(0, m.left), 0);
  return {
    meal,
    limit: Math.max(0, s.remaining - reserved),
    label: 'Kalan bütçene uygun',
    sentence: 'Diğer öğünlerin payı korunarak harcayabileceğin tutar',
  };
}

/* ───────── M55 · Merkezi uygunluk ve öneri ─────────
 * Sıra her zaman aynıdır: (1) BÜTÜN ürünler → (2) ana yemek mi → (3) bütçeye sığıyor mu → (4) kaçınılan içerik →
 * (5) öğün (yalnız kahvaltı) → (6) puanlama → (7) çeşitlendirme → (8) EN SON kart sayısı sınırı.
 * Öğle ve akşam aynı havuzu kullanır; öğün etiketi diye bir süzgeç yoktur. Gizli alt fiyat sınırı yoktur.
 */

/** Bir ürünün önerilmeme nedeni (null = uygun) */
export type Exclusion = 'not_main' | 'over_budget' | 'allergen' | 'allergen_unknown' | 'spicy' | 'meal';

export interface EligibilityContext {
  /** Seçili öğün için kullanılabilir tutar (kuruş). Fiyatı bu tutara EŞİT olan ürün uygundur. */
  limit: Kurus;
  avoid: readonly AvoidId[];
  /** Yalnız 'breakfast' ayrı ele alınır; diğer bütün öğünler aynı genel havuzdur */
  mealKind?: MealKind | null;
}

/**
 * Kaçınılan (alerji / sağlık) içerik denetimi — merkezi değerlendirme: src/lib/allergenCheck.ts.
 *  - doğrulanmış ya da olası eşleşme → 'allergen' (acı için 'spicy')
 *  - eşleşme görünmüyor ama içerik doğrulanmamış → 'allergen_unknown' (GÜVENLİ SAYILMAZ; yalnız kullanıcı isterse ayrı inceleme alanında)
 *  - resmî / beyan edilmiş listede eşleşme yok → null
 */
export function allergenExclusion(d: Dish, avoid: readonly AvoidId[]): Extract<Exclusion, 'allergen' | 'allergen_unknown' | 'spicy'> | null {
  if (!avoid.length) return null;
  const c = personalCheck(d, avoid);
  if (c.level === 'none') return null;
  if (c.level === 'check') return 'allergen_unknown';
  return c.hits.length === 1 && c.hits[0] === 'spicy' ? 'spicy' : 'allergen';
}

/** TEK uygunluk kuralı: ana sayfa önerileri, Keşfet "Bütçeme uygun", afiş ve asistan aynı sınırı ve aynı sırayı kullanır */
export function dishExclusion(d: Dish, ctx: EligibilityContext): Exclusion | null {
  if (!d.isMain) return 'not_main';
  if (worstCaseCost(d) > ctx.limit) return 'over_budget'; // belirsiz ek ücret bir kez alınsa bile sığmalı (temkinli varsayım)
  const a = allergenExclusion(d, ctx.avoid);
  if (a) return a;
  if (ctx.mealKind === 'breakfast' && breakfastFit(d.name, d.category ?? '') === 'no') return 'meal';
  return null;
}

export interface Funnel {
  /** Katalogdaki bütün ürünler */
  total: number;
  /** Ana yemekler (içecek, tatlı, yan ürün hariç) */
  mains: number;
  /** Bütçeye sığan ana yemekler */
  inBudget: number;
  /** Kaçınılan içerik denetiminden geçenler */
  afterAllergen: number;
  /** Öğün kuralından (yalnız kahvaltı) geçenler = uygun havuz */
  eligible: number;
  /** Bütçeye sığıp alerji nedeniyle elenenler: doğrulanmış ya da olası eşleşme */
  allergenMatch: number;
  /** Bütçeye sığıp içeriği doğrulanmadığı için normal önerilere alınmayanlar (bilinen eşleşme yok) */
  unverified: number;
}
export interface Recommendation {
  picks: Dish[];
  /** Uygun havuzun tamamı (sıralı, sınırlanmamış) */
  pool: Dish[];
  funnel: Funnel;
  /** Öneri çıkmadıysa GERÇEK neden (yanlış "bütçe yetmedi" mesajı gösterilmesin diye) */
  blockedBy: null | 'no_data' | 'budget' | 'allergen' | 'meal';
  /**
   * M55.1 · Uyarılı inceleme alanı: bütçeye ve öğüne uyan, bilinen alerjen eşleşmesi OLMAYAN ama içeriği doğrulanmamış yemekler.
   * Normal önerilerle KARIŞTIRILMAZ; yalnız kullanıcı kendi isteğiyle açarsa, "içeriği doğrulanmamış" başlığı altında gösterilir.
   */
  review: Dish[];
}

export interface RecommendOptions {
  max?: number;
  diverse?: boolean;
  mealKind?: MealKind | null;
  favorites?: { restaurants: readonly string[]; dishes: readonly string[] };
}

export function recommend(restaurants: Restaurant[], stats: Map<string, RestaurantStats>, prefs: Preferences, limit: Kurus, opts: RecommendOptions = {}): Recommendation {
  const { max = 8, diverse = true, mealKind = null, favorites } = opts;
  const funnel: Funnel = { total: 0, mains: 0, inBudget: 0, afterAllergen: 0, eligible: 0, allergenMatch: 0, unverified: 0 };
  const dislike = (prefs.dislike ?? []).filter((x) => !prefs.avoid.includes(x));
  const reviewScored: { d: Dish; score: number }[] = [];
  const favDish = new Set(favorites?.dishes ?? []);
  const favRest = new Set(favorites?.restaurants ?? []);
  const scored: { d: Dish; score: number; bf: 'yes' | 'neutral' | 'no' }[] = [];
  for (const r of restaurants) {
    const st = stats.get(r.id);
    for (const d of r.dishes) {
      funnel.total += 1;
      if (!d.isMain) continue;
      funnel.mains += 1;
      if (worstCaseCost(d) > limit) continue;
      funnel.inBudget += 1;
      const ex = allergenExclusion(d, prefs.avoid);
      if (ex && ex !== 'allergen_unknown') {
        funnel.allergenMatch += 1;
        continue;
      }
      const bf = mealKind === 'breakfast' ? breakfastFit(d.name, d.category ?? '') : 'yes';
      if (ex === 'allergen_unknown') {
        funnel.unverified += 1;
        if (bf === 'no') continue;
      } else {
        funnel.afterAllergen += 1;
        if (bf === 'no') continue;
        funnel.eligible += 1;
      }
      // Puan: gerçek değerlendirmeler (varsa) + sevilen kategoriler + favoriler. Süzgeçler yukarıda, beğeniden ÖNCE uygulanır.
      let score = (st?.bayes.value ?? 3.5) + (st?.bayes.overall ?? 3.5) * 0.5;
      const liked = prefs.cuisines.filter((c) => d.tags.includes(c)).length;
      score += Math.min(liked, 2) * 1.1;
      if (favDish.has(d.id)) score += 1.6;
      if (favRest.has(r.id)) score += 0.8;
      if (prefs.cuisines.includes('vegetarian') && d.vegetarian === 'no') score -= 2;
      // Damak zevki: sevilmeyen içerik görülen yemek ELENMEZ, listenin sonuna düşer
      if (dislike.length) score -= tasteHits(d, dislike).length * 6;
      score += (dishCost(d) / Math.max(limit, 1)) * 0.15; // doyurucu seçenekler çok hafif öne (süzgeç değil: ucuz ürün de önerilir)
      // Kahvaltı tabakları öğle/akşam önerilerinde geriye düşer (elenmez)
      if (mealKind !== 'breakfast' && breakfastFit(d.name, d.category ?? '') === 'yes' && / kahvalti/.test(` ${d.name.toLocaleLowerCase('tr').replace(/ı/g, 'i')} `)) score -= 1.5;
      score += d.image ? 0.2 : 0;
      if (bf === 'yes' && mealKind === 'breakfast') score += 3; // kahvaltılıklar önce; hafif seçenekler (çorba, salata) yedek
      if (ex === 'allergen_unknown') {
        reviewScored.push({ d, score });
        continue;
      }
      scored.push({ d, score, bf });
    }
  }
  scored.sort((a, b) => b.score - a.score || a.d.id.localeCompare(b.d.id));
  const pool = scored.map((x) => x.d);
  let picks: Dish[];
  if (!diverse) picks = pool.slice(0, max);
  else {
    // Çeşitlendirme: önce her restorandan bir, her yemek grubundan ve her fiyat diliminden en çok iki; sonra kurallar
    // kademeli gevşer. Kahvaltıda önce kahvaltılıklar ('yes') tüketilir, hafif seçenekler (çorba, salata) yalnız yer kalırsa girer.
    picks = [];
    const perRest = new Map<string, number>();
    const perGroup = new Map<string, number>();
    const perBand = new Map<string, number>();
    const band = (d: Dish) => {
      const u = dishCost(d) / Math.max(limit, 1);
      return u > 0.8 ? 'ust' : u > 0.45 ? 'orta' : 'alt';
    };
    const take = (list: Dish[], restMax: number, groupMax: number, bandMax: number) => {
      for (const d of list) {
        if (picks.length >= max) return;
        if (picks.includes(d)) continue;
        const g = foodGroup(d.name, d.category ?? '');
        const b = band(d);
        if ((perRest.get(d.restaurantId) ?? 0) >= restMax || (perGroup.get(g) ?? 0) >= groupMax || (perBand.get(b) ?? 0) >= bandMax) continue;
        picks.push(d);
        perRest.set(d.restaurantId, (perRest.get(d.restaurantId) ?? 0) + 1);
        perGroup.set(g, (perGroup.get(g) ?? 0) + 1);
        perBand.set(b, (perBand.get(b) ?? 0) + 1);
      }
    };
    const tiers = mealKind === 'breakfast' ? [scored.filter((x) => x.bf === 'yes').map((x) => x.d), pool] : [pool];
    for (const list of tiers) {
      const g = mealKind === 'breakfast' ? Infinity : 2; // kahvaltıda grup sınırı uygulanmaz (hepsi kahvaltılık)
      take(list, 1, g, 2);
      take(list, 2, g, 3);
      take(list, 2, Math.max(g, 3), Infinity);
      take(list, Infinity, Infinity, Infinity);
    }
  }
  const blockedBy: Recommendation['blockedBy'] =
    picks.length > 0 ? null : funnel.mains === 0 ? 'no_data' : funnel.inBudget === 0 ? 'budget' : funnel.afterAllergen === 0 ? 'allergen' : 'meal';
  reviewScored.sort((a, b) => b.score - a.score || a.d.id.localeCompare(b.d.id));
  return { picks, pool, funnel, blockedBy, review: reviewScored.map((x) => x.d) };
}

/** Geriye dönük uyumlu kısa yol: yalnız önerilen ürünler */
export function rankDishes(
  restaurants: Restaurant[],
  stats: Map<string, RestaurantStats>,
  prefs: Preferences,
  limit: Kurus,
  opts: RecommendOptions = {},
): Dish[] {
  return recommend(restaurants, stats, prefs, limit, opts).picks;
}
