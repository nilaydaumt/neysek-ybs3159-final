// M26.2 · Güncel fiyatların SUNUM katmanına (fixtures/sunum/menuler-ek.json) yansıtılması.
// Kaynak: server/data/estimated-menus.json (M26.1). Yalnız menü/fiyat verisidir; sunumun örnek kullanıcıları, örnek değerlendirmeleri
// (fixtures/sunum/degerlendirmeler.json) ve gerçek kullanıcı verileri bu betikle hiçbir şekilde ilişkili değildir, değişmez.
// Çalıştırma: node data-review/m26-2/sunum-uygula.mjs   (önceki dosya: data-review/m26-2/menuler-ek.m26-2-oncesi.json)
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const est = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/data/estimated-menus.json'), 'utf8'));
const old = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-review/m26-2/menuler-ek.m26-2-oncesi.json'), 'utf8'));
const out = { meta: { ...old.meta, m262: { appliedAt: '2026-12-15', note: 'M26.2: sunum menüleri normal modun güncel katmanıyla (server/data/estimated-menus.json, M26.1) eşitlendi. Ürün bazında priceKind (dine_in = restoran içi, delivery = paket servis) taşıyanlar şubesi doğrulanan kaynaktaki gerçek fiyattır; diğerleri tahminidir. Sunumda daha önce farklı örnek ürünleri olan menülerin eski ürünleri replacedInSunum alanında durur (silinmedi).' } }, menus: {} };
const log = [];
for (const [vid, o] of Object.entries(old.menus)) {
  const n = est.menus[vid]; if (!n) { out.menus[vid] = o; continue; }
  const m = JSON.parse(JSON.stringify(n));
  const names = new Set(m.items.map((i) => i.name));
  const dropped = o.items.filter((i) => !names.has(i.name));
  if (dropped.length) m.replacedInSunum = { since: '2026-12-15', reason: 'M26.2: sunumdaki eski örnek ürünler normal moddaki güncel menüyle değiştirildi (kalıcı silinmedi).', previousKind: o.kind, items: o.items };
  const oldBy = new Map(o.items.map((i) => [i.name, i.price]));
  const ch = m.items.filter((i) => oldBy.has(i.name) && oldBy.get(i.name) !== i.price).length;
  log.push(`${vid.padEnd(34)} ${o.kind}→${m.kind}  ürün ${o.items.length}→${m.items.length}  fiyatı değişen ${ch}  gerçek ${m.items.filter((i) => i.priceKind && m.realSource).length}  eski örnekten çıkan ${dropped.length}`);
  out.menus[vid] = m;
}
fs.writeFileSync(path.join(ROOT, 'fixtures/sunum/menuler-ek.json'), JSON.stringify(out, null, 2) + '\n');
console.log(log.join('\n'));
