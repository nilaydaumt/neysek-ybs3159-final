/**
 * "Haftanın öğrenci dostu işletmesi" — Aşama 6'da Supabase değerlendirmeleriyle çalışacak SAF algoritma.
 * Henüz arayüze bağlı değildir (bkz. docs/PLAN_4_6.md). Ağırlıklar ve eşikler yapılandırılabilir.
 *
 * Skor = Σ ağırlık × Bayes ortalaması (kriter). Bayes ortalaması az değerlendirmeli şubenin uç puanla öne
 * fırlamasını engeller: (n·ort + m·C) / (n + m), C = dönemdeki tüm değerlendirmelerin kriter ortalaması.
 * Kurallar: yalnız dönem içindeki değerlendirmeler · şube başına minimum sayı · gerçek modda sentetik (isDemo)
 * değerlendirmeler TAMAMEN hariç · hiçbir şube eşiği geçemezse kazanan YOK (ilan edilmez).
 */
export interface WeeklyReview {
  branchId: string;
  at: number; // ms
  isDemo: boolean;
  priceValue: number; // 1–5
  studentFriendly: number;
  taste: number;
  service: number;
}
export interface WeeklyConfig {
  weights: { priceValue: number; studentFriendly: number; taste: number; service: number };
  minReviews: number;
  periodDays: number;
  /** Bayes önsel ağırlığı (sanal değerlendirme sayısı) */
  priorWeight: number;
  /** 'real': sentetik veri yok sayılır · 'demo': YALNIZ sentetik veri (sunum modu) */
  mode: 'real' | 'demo';
}
export const WEEKLY_DEFAULTS: WeeklyConfig = {
  weights: { priceValue: 0.4, studentFriendly: 0.3, taste: 0.2, service: 0.1 },
  minReviews: 5,
  periodDays: 7,
  priorWeight: 5,
  mode: 'real',
};
type K = keyof WeeklyConfig['weights'];
const KEYS: K[] = ['priceValue', 'studentFriendly', 'taste', 'service'];

export interface WeeklyRow {
  branchId: string;
  count: number;
  avg: Record<K, number>;
  score: number;
  eligible: boolean;
}
export function weeklyRanking(reviews: WeeklyReview[], now: number, cfg: WeeklyConfig = WEEKLY_DEFAULTS): { winner: WeeklyRow | null; rows: WeeklyRow[] } {
  const wsum = KEYS.reduce((a, k) => a + cfg.weights[k], 0);
  if (Math.abs(wsum - 1) > 1e-9) throw new Error('Ağırlıkların toplamı 1 olmalı');
  const from = now - cfg.periodDays * 86_400_000;
  const inPeriod = reviews.filter((r) => r.at > from && r.at <= now && r.isDemo === (cfg.mode === 'demo'));
  if (!inPeriod.length) return { winner: null, rows: [] };
  const C = Object.fromEntries(KEYS.map((k) => [k, inPeriod.reduce((a, r) => a + r[k], 0) / inPeriod.length])) as Record<K, number>;
  const by = new Map<string, WeeklyReview[]>();
  for (const r of inPeriod) by.set(r.branchId, [...(by.get(r.branchId) ?? []), r]);
  const rows: WeeklyRow[] = [...by].map(([branchId, list]) => {
    const n = list.length;
    const avg = Object.fromEntries(KEYS.map((k) => [k, list.reduce((a, r) => a + r[k], 0) / n])) as Record<K, number>;
    const bayes = (k: K) => (n * avg[k] + cfg.priorWeight * C[k]) / (n + cfg.priorWeight);
    return { branchId, count: n, avg, score: KEYS.reduce((a, k) => a + cfg.weights[k] * bayes(k), 0), eligible: n >= cfg.minReviews };
  });
  rows.sort((a, b) => b.score - a.score || b.count - a.count || a.branchId.localeCompare(b.branchId));
  return { winner: rows.find((r) => r.eligible) ?? null, rows };
}

/* ───────── Takvim haftası (Aşama 6.1) ───────── */

/** Türkiye saati (UTC+3; 2016'dan beri yaz saati uygulaması yok) */
const TR_OFFSET_MS = 3 * 3_600_000;
const DAY = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * Pazartesi 00:00 – sonraki pazartesi 00:00 (Türkiye saati) aralığı.
 * offset 0 = içinde bulunulan hafta, -1 = tamamlanmış son hafta.
 * Dönen from/to UTC milisaniyedir; startDay/endDay Türkiye takvimindeki ilk ve son gündür (pazartesi, pazar).
 */
export function istanbulWeek(now: number, offset = 0): { from: number; to: number; startDay: string; endDay: string } {
  const local = now + TR_OFFSET_MS; // Türkiye duvar saatini UTC alanlarında temsil et
  const d = new Date(local);
  const dow = (d.getUTCDay() + 6) % 7; // pazartesi = 0
  const mondayLocal = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - dow * DAY + offset * 7 * DAY;
  return { from: mondayLocal - TR_OFFSET_MS, to: mondayLocal + 7 * DAY - TR_OFFSET_MS, startDay: isoDay(mondayLocal), endDay: isoDay(mondayLocal + 6 * DAY) };
}

/** Belirli bir zaman aralığındaki [from, to) değerlendirmelerle sıralama (takvim haftası için) */
export function weeklyRankingWindow(reviews: WeeklyReview[], from: number, to: number, cfg: WeeklyConfig = WEEKLY_DEFAULTS): { winner: WeeklyRow | null; rows: WeeklyRow[] } {
  const inWindow = reviews.filter((r) => r.at >= from && r.at < to);
  // weeklyRanking'in (from, now] penceresi: to - 1 ms ile aynı küme seçilir
  return weeklyRanking(inWindow, to - 1, { ...cfg, periodDays: (to - 1 - from + 1) / DAY });
}

/* ───────── M37 · Haftanın ilk N'i ───────── */

/** Ana sayfadaki hızlı erişim alanında gösterilecek en fazla restoran sayısı */
export const WEEKLY_TOP_N = 5;

/**
 * Sıralamanın ilk N satırı — YALNIZ eşiği geçen (eligible) şubeler. Yeterli değerlendirmesi olmayan şube,
 * puanı ne kadar yüksek olursa olsun listeye girmez. Sıra weeklyRanking'in sırasıdır: skor ↓, değerlendirme sayısı ↓,
 * şube kimliği ↑ (eşit puanlarda her çağrıda aynı sonuç).
 */
export function weeklyTop(rows: WeeklyRow[], n = WEEKLY_TOP_N): WeeklyRow[] {
  return rows.filter((r) => r.eligible).slice(0, Math.max(0, n));
}
