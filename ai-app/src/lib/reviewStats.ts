/**
 * Değerlendirme özeti hesapları — SAF fonksiyonlar (import yok; sunucu da aynı dosyayı kullanır).
 * Gerçek modda şube özeti veritabanında (branch_rating_stats) hesaplanır; aynı kural burada da uygulanır:
 * yalnız görünür (gizlenmemiş) değerlendirmeler, ortalama 2 basamağa yuvarlanır, dağılım genel memnuniyete göredir.
 */
export interface Summary {
  count: number;
  avg: { overall: number | null; taste: number | null; priceValue: number | null; service: number | null; studentFriendly: number | null };
  studentCount: number;
  dist: [number, number, number, number, number];
}

export interface StatInput {
  overall: number;
  taste: number | null;
  priceValue: number | null;
  service: number | null;
  studentFriendly: number | null;
}

/** Postgres round(x::numeric, 2) ile aynı sonuç (pozitif değerler; kayan nokta hatasına karşı küçük düzeltme) */
export const round2 = (x: number) => Math.round(x * 100 + 1e-9) / 100;

function mean(list: (number | null)[]): number | null {
  const v = list.filter((x): x is number => x !== null);
  return v.length ? round2(v.reduce((a, b) => a + b, 0) / v.length) : null;
}

/** Bir şubenin özeti (çağıran, gizlenen/geçersiz kayıtları önceden ayıklar) */
export function summarize(list: StatInput[]): Summary {
  const dist: Summary['dist'] = [0, 0, 0, 0, 0];
  for (const r of list) dist[r.overall - 1]++;
  return {
    count: list.length,
    avg: {
      overall: mean(list.map((r) => r.overall)),
      taste: mean(list.map((r) => r.taste)),
      priceValue: mean(list.map((r) => r.priceValue)),
      service: mean(list.map((r) => r.service)),
      studentFriendly: mean(list.map((r) => r.studentFriendly)),
    },
    studentCount: list.filter((r) => r.studentFriendly !== null).length,
    dist,
  };
}

/** Marka geneli: şube ortalamalarının DEĞERLENDİRME SAYISINA göre ağırlıklı ortalaması */
export function brandSummary(list: Summary[]): Summary {
  const w = (pick: (s: Summary) => number | null, count: (s: Summary) => number) => {
    let n = 0;
    let sum = 0;
    for (const s of list) {
      const v = pick(s);
      const c = count(s);
      if (v !== null && c > 0) {
        n += c;
        sum += v * c;
      }
    }
    return n ? Math.round((sum / n) * 100) / 100 : null;
  };
  const total = (s: Summary) => s.count;
  return {
    count: list.reduce((a, s) => a + s.count, 0),
    avg: {
      overall: w((s) => s.avg.overall, total),
      taste: w((s) => s.avg.taste, total),
      priceValue: w((s) => s.avg.priceValue, total),
      service: w((s) => s.avg.service, total),
      studentFriendly: w((s) => s.avg.studentFriendly, (s) => s.studentCount),
    },
    studentCount: list.reduce((a, s) => a + s.studentCount, 0),
    dist: [0, 1, 2, 3, 4].map((i) => list.reduce((a, s) => a + s.dist[i], 0)) as Summary['dist'],
  };
}
