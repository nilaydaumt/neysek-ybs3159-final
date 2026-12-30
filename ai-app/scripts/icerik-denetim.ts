// M55.1 · Katalog içerik denetimi ve profil karşılaştırması (yalnız okur; hiçbir kaydı değiştirmez)
//   node --import tsx --import ./tests/register-assets.mjs scripts/icerik-denetim.ts
import { auditContent, dishContent } from '../src/lib/allergenCheck';
import { recommend } from '../src/lib/recommend';
import type { AvoidId, Preferences } from '../src/domain/types';
import { realRestaurants } from './oneri-analiz';

export const PROFILES: { name: string; avoid: AvoidId[]; dislike: AvoidId[] }[] = [
  { name: 'Kısıtlaması yok', avoid: [], dislike: [] },
  { name: 'Acı sevmiyor', avoid: [], dislike: ['spicy'] },
  { name: 'Soğan sevmiyor', avoid: [], dislike: ['onion'] },
  { name: 'Süt alerjisi', avoid: ['dairy'], dislike: [] },
  { name: 'Gluten alerjisi', avoid: ['gluten'], dislike: [] },
  { name: 'Birden fazla alerji (süt + yumurta + kuruyemiş)', avoid: ['dairy', 'egg', 'nuts'], dislike: [] },
];

async function main() {
  const rs = await realRestaurants();
  const all = rs.flatMap((r) => r.dishes);
  const a = auditContent(all);
  const mains = auditContent(all.filter((d) => d.isMain));
  console.log(`Katalog: ${rs.length} işletme, ${a.total} ürün (${mains.total} ana yemek)\n`);
  console.log('| | Tüm ürünler | Ana yemekler |\n|---|---|---|');
  console.log(`| Doğrulanmış (resmî) alerjen listesi | ${a.verified} | ${mains.verified} |`);
  console.log(`| Tipik içeriği belirlenebilen | ${a.typical} | ${mains.typical} |`);
  console.log(`| Olası alerjen bilgisi bulunan | ${a.possible} | ${mains.possible} |`);
  console.log(`| Tamamen belirsiz | ${a.unknown} | ${mains.unknown} |`);
  const byRest = rs.map((r) => ({ r: r.name, n: r.dishes.length, v: r.dishes.filter((d) => dishContent(d).source === 'official').length })).filter((x) => x.v);
  console.log('\nResmî listesi olan işletmeler:', byRest.map((x) => `${x.r} ${x.v}/${x.n}`).join(' · ') || '-');
  console.log('\n480 ₺ akşam\n| Profil | Normal öneri havuzu | Alerji eşleşmesiyle elenen | Uyarılı inceleme alanı | İlk öneriler |\n|---|---|---|---|---|');
  for (const p of PROFILES) {
    const prefs: Preferences = { cuisines: [], avoid: p.avoid, dislike: p.dislike };
    const r = recommend(rs, new Map(), prefs, 48000, { mealKind: 'dinner', max: 6 });
    console.log(`| ${p.name} | ${r.funnel.eligible} | ${r.funnel.allergenMatch} | ${r.review.length} | ${r.picks.map((d) => d.name).join(' · ') || '—'} |`);
  }
}
if (process.argv[1]?.endsWith('icerik-denetim.ts')) void main();
