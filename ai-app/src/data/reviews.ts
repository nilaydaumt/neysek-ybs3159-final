/**
 * TEMSİLİ ÖRNEK DEĞERLENDİRMELER
 * Gerçek kullanıcı verisi yoktur. Değerlendirmeler, her restoranın örnek profiline göre
 * deterministik olarak üretilir; tarihleri her açılışta "bugüne" göre konumlanır.
 */
import type { Restaurant, Review } from '../domain/types';
import { DAY_MS } from '../lib/date';
import { hashString, mulberry32 } from '../lib/prng';

const NAMES = [
  'Ayşe K.', 'Mehmet D.', 'Zeynep A.', 'Can Y.', 'Elif S.', 'Burak T.', 'Ece M.', 'Emre Ö.', 'Selin B.', 'Deniz Ç.',
  'Kaan E.', 'Irmak U.', 'Yusuf G.', 'Derya P.', 'Onur K.', 'Melis H.', 'Berk A.', 'Nazlı İ.', 'Arda Ş.', 'Gizem R.',
];

const GOOD = [
  'Porsiyon doyurucu, fiyatı da öğrenci bütçesine uygun.',
  'Ders arasında hızlıca yetişiyor, servis çok hızlı.',
  'Sıcak ve lezzetli geldi, tekrar geleceğim.',
  'Fiyat/performans olarak çevrede en iyilerden.',
  'Çalışanlar çok güler yüzlü, ortam temiz.',
  'Akşam için bütçe bırakmak isteyince ilk tercihim burası.',
];
const MID = [
  'Lezzet iyi ama öğle saatinde kalabalık oluyor.',
  'Porsiyon biraz küçük geldi, yine de fena değil.',
  'Fiyatlar son dönemde biraz artmış ama hâlâ makul.',
  'Güzeldi; sadece oturacak yer bulmak zor.',
];
const BAD = [
  'Bu sefer yemek ılık geldi, beklediğim gibi değildi.',
  'Servis yavaştı, ders arasına yetişemedim.',
];

function gauss(rng: () => number): number {
  // Yaklaşık normal dağılım (Irwin–Hall), ortalama 0, sapma ≈ 1
  return rng() + rng() + rng() + rng() + rng() + rng() - 3;
}

const clampScore = (x: number) => Math.min(5, Math.max(1, Math.round(x)));

export function generateSeedReviews(r: Restaurant, now: number): Review[] {
  const rng = mulberry32(hashString(r.id));
  const out: Review[] = [];
  const { seed } = r;
  for (let i = 0; i < seed.count; i++) {
    const recent = rng() < seed.recentShare;
    const ageDays = recent ? rng() * 29 : 30 + rng() * 85;
    const shared = gauss(rng) * 0.45;
    const s = (mean: number) => clampScore(mean + shared + gauss(rng) * 0.4);
    const overall = s(seed.overall);
    const review: Review = {
      id: `seed_${r.id}_${i}`,
      restaurantId: r.id,
      authorId: `seed_${i % NAMES.length}_${r.id}`,
      authorName: NAMES[Math.floor(rng() * NAMES.length)],
      overall,
      taste: s(seed.taste),
      value: s(seed.value),
      service: s(seed.service),
      createdAt: now - Math.round(ageDays * DAY_MS),
    };
    if (rng() < 0.32) {
      const pool = overall >= 4 ? GOOD : overall === 3 ? MID : BAD;
      review.text = pool[Math.floor(rng() * pool.length)];
    }
    out.push(review);
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

export function generateAllSeedReviews(restaurants: Restaurant[], now: number): Review[] {
  return restaurants.flatMap((r) => generateSeedReviews(r, now));
}
