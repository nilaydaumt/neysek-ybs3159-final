// M57 · Alerjen araştırma raporu: işletme tablosu (Markdown) + ürün bazında CSV. Yalnız okur; katalogu ve canlı veriyi değiştirmez.
//   node --import tsx --import ./tests/register-assets.mjs scripts/alerjen-rapor.ts [--yaz]
import { mkdirSync, writeFileSync } from 'node:fs';
import { OFFICIAL } from '../src/data/nutrition/official';
import { dishContent } from '../src/lib/allergenCheck';
import { allergenLabel } from '../src/lib/foodProfile';
import { recommend } from '../src/lib/recommend';
import type { AvoidId, Preferences } from '../src/domain/types';
import { realRestaurants } from './oneri-analiz';

export const M57_PROFILES: { name: string; avoid: AvoidId[]; dislike: AvoidId[] }[] = [
  { name: 'Alerjisi yok', avoid: [], dislike: [] },
  { name: 'Gluten alerjisi', avoid: ['gluten'], dislike: [] },
  { name: 'Süt alerjisi', avoid: ['dairy'], dislike: [] },
  { name: 'Yumurta alerjisi', avoid: ['egg'], dislike: [] },
  { name: 'Birden fazla alerji (süt + yumurta + kuruyemiş)', avoid: ['dairy', 'egg', 'nuts'], dislike: [] },
  { name: 'Yalnız acı sevmiyor', avoid: [], dislike: ['spicy'] },
  { name: 'Yalnız soğan sevmiyor', avoid: [], dislike: ['onion'] },
];

export type Durum = 'dogrulanmis' | 'olasi' | 'eksik';
export async function alerjenEnvanteri() {
  const rs = await realRestaurants();
  const rows = rs.flatMap((r) =>
    r.dishes.map((d) => {
      const c = dishContent(d);
      const src = OFFICIAL[r.id];
      const off = src?.items[d.name];
      const durum: Durum = c.source === 'official' ? 'dogrulanmis' : c.possible.length ? 'olasi' : 'eksik';
      return { r, d, c, durum, kaynak: c.source === 'official' ? (off?.url ?? src.url) : '', kaynakTarihi: c.source === 'official' ? (src.sourceDate ?? '') : '', kontrol: c.source === 'official' ? src.readAt : '', traces: off?.traces ?? [] };
    }),
  );
  return { rs, rows };
}

async function main() {
  const { rs, rows } = await alerjenEnvanteri();
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const csv = ['isletme,kategori,urun,durum,dogrulanmis_alerjenler,olasi_alerjenler,capraz_temas,tipik_veya_dogrulanmis_icerik,icerik_dogrulanmis,kaynak,kaynak_tarihi,kontrol_tarihi']
    .concat(
      rows.map((x) =>
        [q(x.r.name), q(x.d.category ?? ''), q(x.d.name), x.durum, q((x.c.verified ?? []).map(allergenLabel).join('; ')), q(x.c.possible.map(allergenLabel).join('; ')), q(x.traces.map(allergenLabel).join('; ')), q(x.c.ingredients.join('; ')), x.c.ingredientsOfficial ? 'evet' : 'hayir', x.kaynak, x.kaynakTarihi, x.kontrol].join(','),
      ),
    )
    .join('\n');
  const table = ['| İşletme | Toplam ürün | Doğrulanmış alerjen | Olası alerjen | Bilgisi eksik |', '|---|---|---|---|---|'];
  const tot = { n: 0, v: 0, p: 0, e: 0 };
  for (const r of rs) {
    const mine = rows.filter((x) => x.r.id === r.id);
    const v = mine.filter((x) => x.durum === 'dogrulanmis').length, p = mine.filter((x) => x.durum === 'olasi').length, e = mine.length - v - p;
    tot.n += mine.length; tot.v += v; tot.p += p; tot.e += e;
    table.push(`| ${r.name} | ${mine.length} | ${v} | ${p} | ${e} |`);
  }
  table.push(`| **Toplam (${rs.length} işletme)** | **${tot.n}** | **${tot.v}** | **${tot.p}** | **${tot.e}** |`);
  const prof = ['| Profil | Kişisel öneride gösterilen | Alerji eşleşmesiyle elenen | Doğrulanmamış (ayrı alanda gösterilen) |', '|---|---|---|---|'];
  for (const p of M57_PROFILES) {
    const prefs: Preferences = { cuisines: [], avoid: p.avoid, dislike: p.dislike };
    const r = recommend(rs, new Map(), prefs, 48000, { mealKind: 'dinner', max: 6 });
    prof.push(`| ${p.name} | ${r.funnel.eligible} | ${r.funnel.allergenMatch} | ${r.review.length} |`);
  }
  const verified = rows.filter((x) => x.durum === 'dogrulanmis').map((x) => `- ${x.r.name} › ${x.d.name}: ${(x.c.verified ?? []).map(allergenLabel).join(', ')}`);
  const out = { csv, table: table.join('\n'), prof: prof.join('\n'), verified: verified.join('\n'), tot };
  if (process.argv.includes('--yaz')) {
    mkdirSync('docs/alerjen-arastirma', { recursive: true });
    writeFileSync('docs/alerjen-arastirma/M57_urun_alerjenleri.csv', '\uFEFF' + csv + '\n');
    
  }
  console.log(out.table + '\n\n' + out.prof + '\n\n' + out.verified);
}
if (process.argv[1]?.endsWith('alerjen-rapor.ts')) void main();
