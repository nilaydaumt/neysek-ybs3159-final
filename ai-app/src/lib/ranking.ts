/**
 * "Haftanın Öğrenci Dostu" seçim algoritması.
 *
 * Rastgele seçim veya ayrı oylama yoktur; skor mevcut değerlendirmelerden hesaplanır.
 *
 *   Skor = 0,40 · FP + 0,30 · GM + 0,20 · L + 0,10 · G
 *
 *   FP, GM, L : Son 90 gündeki Fiyat/Performans, Genel memnuniyet ve Lezzet puanlarının
 *               Bayes ortalaması:  (n · x̄ + m · C) / (n + m),  m = 10,
 *               C = aynı dönemde tüm restoranların o kategorideki genel ortalaması.
 *               Az değerlendirmeli restoranın ortalaması genel ortalamaya çekilir.
 *   G         : Güncel değerlendirmeler. Son 30 gündeki genel memnuniyet puanlarının
 *               zamana göre ağırlıklı Bayes ortalaması. Ağırlık w = 0,5^(gün / 14)
 *               (yarı ömür 14 gün):  (Σ wᵢ · xᵢ + 3 · C) / (Σ wᵢ + 3).
 *
 *   Asgari eşik: son 90 günde en az 10, son 30 günde en az 3 değerlendirme.
 *   Eşiği geçen restoran yoksa "henüz belirlenmedi" gösterilir.
 *   Eşitlikte daha çok değerlendirmesi olan önde gelir.
 */
import type { Restaurant, Review } from '../domain/types';
import { DAY_MS } from './date';

export const RANKING = {
  WINDOW_DAYS: 90,
  RECENT_DAYS: 30,
  HALF_LIFE_DAYS: 14,
  MIN_REVIEWS: 10,
  MIN_RECENT: 3,
  PRIOR_M: 10,
  PRIOR_RECENT_M: 3,
  WEIGHTS: { value: 0.4, overall: 0.3, taste: 0.2, recent: 0.1 },
  STUDENT_FRIENDLY_VALUE: 4.2,
  STUDENT_FRIENDLY_MAX_PRICE: 10_000, // 100 ₺ (kuruş)
} as const;

type Cat = 'overall' | 'taste' | 'value' | 'service';
const CATS: Cat[] = ['overall', 'taste', 'value', 'service'];

export interface RestaurantStats {
  id: string;
  count: number;
  avg: Record<Cat, number>;
  windowCount: number;
  recentCount: number;
  bayes: { overall: number; taste: number; value: number };
  recentScore: number;
  score: number;
  eligible: boolean;
  ineligibleReason?: string;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function computeStats(restaurants: Restaurant[], reviews: Review[], now: number): Map<string, RestaurantStats> {
  const windowStart = now - RANKING.WINDOW_DAYS * DAY_MS;
  const recentStart = now - RANKING.RECENT_DAYS * DAY_MS;
  const inWindow = reviews.filter((r) => r.createdAt >= windowStart && r.createdAt <= now + DAY_MS);
  const C: Record<Cat, number> = {
    overall: mean(inWindow.map((r) => r.overall)) || 3,
    taste: mean(inWindow.map((r) => r.taste)) || 3,
    value: mean(inWindow.map((r) => r.value)) || 3,
    service: mean(inWindow.map((r) => r.service)) || 3,
  };
  const bayes = (xs: number[], prior: number, m: number) => (xs.reduce((a, b) => a + b, 0) + m * prior) / (xs.length + m);

  const out = new Map<string, RestaurantStats>();
  for (const rest of restaurants) {
    const all = reviews.filter((r) => r.restaurantId === rest.id);
    const win = inWindow.filter((r) => r.restaurantId === rest.id);
    const recent = win.filter((r) => r.createdAt >= recentStart);
    const avg = Object.fromEntries(CATS.map((c) => [c, mean(all.map((r) => r[c]))])) as Record<Cat, number>;

    let wSum = 0;
    let wxSum = 0;
    for (const r of recent) {
      const ageDays = Math.max(0, (now - r.createdAt) / DAY_MS);
      const w = Math.pow(0.5, ageDays / RANKING.HALF_LIFE_DAYS);
      wSum += w;
      wxSum += w * r.overall;
    }
    const recentScore = (wxSum + RANKING.PRIOR_RECENT_M * C.overall) / (wSum + RANKING.PRIOR_RECENT_M);
    const b = {
      overall: bayes(win.map((r) => r.overall), C.overall, RANKING.PRIOR_M),
      taste: bayes(win.map((r) => r.taste), C.taste, RANKING.PRIOR_M),
      value: bayes(win.map((r) => r.value), C.value, RANKING.PRIOR_M),
    };
    const W = RANKING.WEIGHTS;
    const score = W.value * b.value + W.overall * b.overall + W.taste * b.taste + W.recent * recentScore;

    let ineligibleReason: string | undefined;
    if (win.length < RANKING.MIN_REVIEWS)
      ineligibleReason = `Son ${RANKING.WINDOW_DAYS} günde ${win.length} değerlendirme var (en az ${RANKING.MIN_REVIEWS} gerekli).`;
    else if (recent.length < RANKING.MIN_RECENT)
      ineligibleReason = `Son ${RANKING.RECENT_DAYS} günde ${recent.length} değerlendirme var (en az ${RANKING.MIN_RECENT} gerekli).`;

    out.set(rest.id, {
      id: rest.id,
      count: all.length,
      avg,
      windowCount: win.length,
      recentCount: recent.length,
      bayes: b,
      recentScore,
      score,
      eligible: !ineligibleReason,
      ineligibleReason,
    });
  }
  return out;
}

export interface WeeklyPick {
  winner?: RestaurantStats;
  ranking: RestaurantStats[];
  ineligible: RestaurantStats[];
}

export function pickWeekly(stats: Map<string, RestaurantStats>): WeeklyPick {
  const list = [...stats.values()];
  const ranking = list
    .filter((s) => s.eligible)
    .sort((a, b) => b.score - a.score || b.windowCount - a.windowCount || a.id.localeCompare(b.id));
  return { winner: ranking[0], ranking, ineligible: list.filter((s) => !s.eligible) };
}

/** Öğrenci Dostu rozeti: Bayes F/P ≥ 4,2 ve 100 ₺ ya da altında ana yemek. */
export function isStudentFriendly(rest: Restaurant, s: RestaurantStats | undefined): boolean {
  if (!s || s.windowCount < RANKING.MIN_REVIEWS) return false;
  const cheapestMain = Math.min(...rest.dishes.filter((d) => d.isMain).map((d) => d.price));
  return s.bayes.value >= RANKING.STUDENT_FRIENDLY_VALUE && cheapestMain <= RANKING.STUDENT_FRIENDLY_MAX_PRICE;
}

/** 1–5 skorunu 0–100'e çevirir (gösterim için). */
export const toPercent = (score: number) => Math.round(((score - 1) / 4) * 100);
