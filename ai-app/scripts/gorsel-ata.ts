/**
 * NEYSEK · Aşama 7.2.5 — katalog ürünlerine SABİT görsel atar ve src/data/images/assignments.ts dosyasını üretir.
 *
 *   npx tsx --import ./tests/register-assets.mjs scripts/gorsel-ata.ts           (üret)
 *   npx tsx --import ./tests/register-assets.mjs scripts/gorsel-ata.ts --check   (güncel mi? tests/gorsel.test.ts de denetler)
 *
 * Neden: görsel önceden ürün kimliğinin özetine göre seçiliyordu; aynı menüde bir fotoğraf 9 ürüne düşerken başka
 * uygun fotoğraflar hiç kullanılmıyordu ve listelerdeki "art arda aynı olmasın" düzeltmesi yüzünden aynı ürün
 * farklı ekranlarda farklı fotoğraf alabiliyordu. Burada her işletmenin menüsü sırayla gezilir; ürünün TÜRÜ ve
 * AROMASI registry kurallarıyla bulunur (yeni kural icat edilmez), uygun fotoğraflar arasından o menüde en az
 * kullanılmış ve bir önceki kartla aynı olmayan seçilir. Uygun fotoğraf yoksa '' yazılır (yer tutucu).
 * Hiçbir veri tabanına bağlanmaz; fiyat, menü ve işletme verisine dokunmaz.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasImage, poolFor, resolveUnassigned, typeImage } from '../src/data/images/registry';
import { isArchivedItem, isArchivedVenue } from '../server/src/catalogArchive';
import { buildExtraMenus } from '../src/presentation/menuExtra';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src/data/images/assignments.ts');
// Örnek/tahmini menülerin atamaları yalnız sunum paketine girer (normal pakette örnek veri kimliği bulunmaz)
const OUT_SUNUM = join(ROOT, 'src/presentation/gorselAtamalari.ts');
interface Item { id: string; name: string; category?: string | null }
interface VenueRow { id: string; cover?: { kind: string; key?: string } | null; menu?: { items: Item[] } | null }

export function buildAssignments(): { real: Record<string, string>; sunum: Record<string, string> } {
  const ver = JSON.parse(readFileSync(join(ROOT, 'server/data/verified-bandirma.json'), 'utf8')) as { venues: VenueRow[] };
  const ek = buildExtraMenus(JSON.parse(readFileSync(join(ROOT, 'fixtures/sunum/menuler-ek.json'), 'utf8')));
  const real: Record<string, string> = {};
  const sunum: Record<string, string> = {};
  let vi = 0;
  for (const v of ver.venues) {
    if (isArchivedVenue(v.id)) continue;
    vi++; // eşitlikte başlangıç fotoğrafı işletmeye göre döner: farklı işletmeler aynı türde farklı fotoğrafla başlar
    // Bir işletmede tek menü gösterilir: doğrulanmış menü varsa o, yoksa (yalnız sunumda) tahmini ek menü
    const isReal = !!v.menu?.items?.length;
    const items: Item[] = isReal ? v.menu!.items : (ek[v.id]?.items ?? []);
    const out = isReal ? real : sunum;
    const cover = v.cover?.kind === 'library' ? v.cover.key : undefined;
    const used = new Map<string, number>();
    const seen = new Map<string, number>();
    let prev = '', prev2 = '';
    for (const d of items) {
      if (isArchivedItem(v.id, d)) continue; // M25: pasif ürüne görsel atanmaz (katalogda görünmez)
      const cat = d.category ?? '';
      const typed = typeImage(d.name, cat);
      const base = typed === undefined ? resolveUnassigned({ name: d.name, category: cat }) : (typed ?? undefined);
      let pick = '';
      if (base && hasImage(base)) {
        const pool = poolFor(base, d.name);
        const n = seen.get(pool.join('|')) ?? vi;
        seen.set(pool.join('|'), n + 1);
        const score = (k: string) => (used.get(k) ?? 0) * 10 + (k === prev ? 1000 : 0) + (k === prev2 ? 4 : 0) + (k === cover ? 6 : 0);
        pick = pool
          .map((k, i) => ({ k, s: score(k), o: (i - n + pool.length * 1000) % pool.length }))
          .sort((a, b) => a.s - b.s || a.o - b.o)[0].k;
        used.set(pick, (used.get(pick) ?? 0) + 1);
      }
      if (!d.id || d.id in out) throw new Error(`Yinelenen ürün kimliği: ${d.id}`);
      out[d.id] = pick;
      prev2 = prev;
      prev = pick;
    }
  }
  return { real, sunum };
}

export function render(map: Record<string, string>, name = 'ASSIGNED'): string {
  const lines = Object.entries(map).map(([id, k]) => `  ${JSON.stringify(id)}: ${JSON.stringify(k)},`);
  return [
    '// OTOMATİK ÜRETİLİR — elle düzenlemeyin. Üretmek için: npm run gorsel:ata  (scripts/gorsel-ata.ts)',
    '// Katalog ürünü → sabit temsili görsel anahtarı. \'\' = uygun fotoğraf yok, yer tutucu gösterilir.',
    `export const ${name}: Record<string, string> = {`,
    ...lines,
    '};',
    '',
  ].join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = buildAssignments();
  const files: [string, string][] = [[OUT, render(a.real)], [OUT_SUNUM, render(a.sunum, 'SUNUM_ASSIGNED')]];
  if (process.argv.includes('--check')) {
    for (const [f, text] of files) {
      const cur = (() => { try { return readFileSync(f, 'utf8'); } catch { return ''; } })();
      if (cur.replace(/\r\n/g, '\n') !== text) {
        console.error(`✘ ${f.slice(ROOT.length + 1)} güncel değil. "npm run gorsel:ata" çalıştırın.`);
        process.exit(1);
      }
    }
    console.log('✔ Görsel atamaları güncel.');
  } else {
    for (const [f, text] of files) writeFileSync(f, text);
    console.log(`✔ Görsel atandı: ${Object.keys(a.real).length} doğrulanmış ürün, ${Object.keys(a.sunum).length} sunum (örnek) ürünü.`);
  }
}
