/**
 * ÖRNEK PUANLAR (Aşama 7.2.7 · M07) — server/data/sample-ratings.json.
 *
 * Gerçek değerlendirmelerden TAMAMEN ayrıdır:
 *   - API'de ayrı alanlarda döner (`samples`, `sampleSummary`, `sampleWinner`); gerçek `branches`/`brands`/`winner` alanlarına hiç yazılmaz.
 *   - Gerçek ortalamalara ve Haftanın Öğrenci Dostu sıralamasına (weeklyRankingWindow) hiçbir koşulda girmez.
 *   - Bir şubenin gerçek değerlendirmesi varsa arayüz yalnız gerçek olanı gösterir.
 *   - Yorum, kullanıcı adı ya da kimliği içermez; veritabanına yazılmaz; dosya sabittir (rastgele üretim yok).
 */
import { readFileSync } from 'node:fs';
import { isArchivedVenue } from './catalogArchive.ts';
import type { Summary } from '../../ai-app/src/lib/reviewStats.ts';
import { WEEKLY_DEFAULTS } from '../../ai-app/src/lib/weekly.ts';

let cached: Record<string, Summary> | null = null;
export function loadSampleRatings(path = new URL('../data/sample-ratings.json', import.meta.url)): Record<string, Summary> {
  if (cached) return cached;
  try {
    const f = JSON.parse(readFileSync(path, 'utf8')) as { branches: Record<string, Summary> };
    cached = Object.fromEntries(Object.entries(f.branches).filter(([id, s]) => !isArchivedVenue(id) && s.count > 0));
  } catch {
    cached = {};
  }
  return cached;
}

export interface SampleRow {
  branchId: string;
  score: number;
  count: number;
  avg: { priceValue: number; studentFriendly: number; taste: number; service: number };
}

/** Örnek puanlarla, gerçek kuralın AĞIRLIKLARIYLA hesaplanan sıra (en yüksek önce; eşitlikte kimlik sırası). */
export function sampleRanking(samples: Record<string, Summary>, exists: (id: string) => boolean): SampleRow[] {
  const w = WEEKLY_DEFAULTS.weights;
  return Object.entries(samples)
    .filter(([id, s]) => exists(id) && s.avg.priceValue != null && s.avg.studentFriendly != null && s.avg.taste != null && s.avg.service != null)
    .map(([branchId, s]) => {
      const avg = { priceValue: s.avg.priceValue!, studentFriendly: s.avg.studentFriendly!, taste: s.avg.taste!, service: s.avg.service! };
      const score = avg.priceValue * w.priceValue + avg.studentFriendly * w.studentFriendly + avg.taste * w.taste + avg.service * w.service;
      return { branchId, score: Math.round(score * 100) / 100, count: s.count, avg };
    })
    .sort((a, b) => b.score - a.score || a.branchId.localeCompare(b.branchId));
}
