// M26.2 · Kapanış: (1) tahmini kalan üç menünün kaynak/belirsizlik notunu kesinleştirir, (2) 530 ürünü kaynak kayıtlarıyla karşılaştırır.
// Fiyat DEĞİŞTİRMEZ. Çalıştırma: node data-review/m26-2/kapanis.mjs  → data-review/m26-2/KONTROL.md
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const EST = path.join(ROOT, 'server/data/estimated-menus.json');
const est = JSON.parse(fs.readFileSync(EST, 'utf8'));
const ver = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/data/verified-bandirma.json'), 'utf8'));
const ARCH = { 'bnd-callia-coffee': ['Matea'], 'bnd-palas-kahve': ['Compana'], 'bnd-liman-avm-arbys': ['Fırsat Menü'], 'bnd-komagene-haydar-cavus': ["Bi' Çift Tatlı Menü"] };
const NOT = {
  'bnd-liman-avm-baydoner': (u, n) => `${n} üründen ${u}'inin tahmini, Migros Yemek "Baydöner, Bandırma (17 Eylül Mah.)" sayfasında 14.12.2026 günü okunan paket servis fiyatına (5 TL'ye yuvarlanarak) dayanır; diğerleri önceki tahminiyle durur. Belirsizlikler: sayfa Liman AVM adını yazmıyor ve markanın şube listesi okunamadı (şube resmen teyitsiz); paket servis fiyatı restoran içi fiyattan farklı olabilir; kaynak fiyat tarihi vermiyor.`,
  'bnd-liman-avm-pasaport-pizza': (u, n) => `${n} üründen ${u}'inin tahmini, Migros Yemek "Pasaport Pizza, Bandırma (17 Eylül Mah.)" sayfasında 14.12.2026 günü okunan paket servis fiyatına (5 TL'ye yuvarlanarak) dayanır; diğerleri önceki tahminiyle durur. Belirsizlikler: sayfa Liman AVM adını yazmıyor ve markanın sitesi açılmadı (şube resmen teyitsiz); paket servis fiyatı restoran içi fiyattan farklı olabilir; kaynak fiyat tarihi vermiyor.`,
  'bnd-liman-avm-terra-pizza': (u, n) => `${n} üründen ${u}'ünün tahmini, markanın resmî sitesinde 14.12.2026 günü okunan ŞUBESİZ genel çevrim içi fiyata dayanır; diğerleri önceki tahminiyle durur. Belirsizlikler: site fiyatların lokasyona göre değişebileceğini yazıyor ve restoran listesinde Bandırma bulunamadı; Bandırma şubesinin fiyatı ve ürünlerin şubede bulunup bulunmadığı doğrulanmadı.`,
};
for (const [vid, f] of Object.entries(NOT)) { const m = est.menus[vid]; m.note = f(m.items.filter((i) => i.prevEstimate != null).length, m.items.length); }
fs.writeFileSync(EST, JSON.stringify(est, null, 2) + '\n');
// ── Kontrol
const ham = (f) => Object.fromEntries(fs.readFileSync(path.join(ROOT, 'data-review/m26/ham', f + '.txt'), 'utf8').split('\n').filter(Boolean).map((l) => { const [, n, p, x] = l.split('|'); return [n, { p: Number(p), kamp: x && /kampanyal/.test(x) ? Number(x.replace(/[^\d.]/g, '')) : null }]; }));
const HAM = { 'bnd-liman-avm-burger-king': 'bk', 'bnd-liman-avm-arbys': 'arbys', 'bnd-liman-avm-popeyes': 'popeyes', 'bnd-liman-avm-mado': 'mado', 'bnd-komagene-haydar-cavus': 'komagene', 'bnd-albatros-cafe': 'albatros', 'bnd-neya-street-food': 'neya', 'bnd-snack-rice-foods': 'snack', 'bnd-liman-avm-baydoner': 'baydoner', 'bnd-liman-avm-pasaport-pizza': 'pasaport', 'bnd-liman-avm-terra-pizza': 'terra', 'bnd-palas-kahve': 'palas', 'bnd-callia-coffee': 'callia' };
const P = []; const sum = { dineIn: 0, delivery: 0, est: 0 }; const rows = [];
const name = Object.fromEntries(ver.venues.map((v) => [v.id, v.name]));
// Doğrulanmış katalog (Palas, Callia): M26 karşılaştırmasında 275/275 fark yok bulunmuştu; burada sayı ve fiyat alanı denetlenir
const cells = (l) => { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === ';') { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
const cmp = fs.readFileSync(path.join(ROOT, 'data-review/m26/FIYAT_KARSILASTIRMA.csv'), 'utf8').split(/\r?\n/).filter((l) => /^bnd-(palas|callia)/.test(l));
for (const v of ver.venues) { if (!v.menu?.items?.length || /kent-lokantasi/.test(v.id)) continue; const act = v.menu.items.filter((i) => !(ARCH[v.id] || []).includes(i.name)); sum.dineIn += act.length; const farkli = cmp.filter((l) => l.startsWith(v.id + ';') && cells(l)[10] !== '0').length; if (farkli) P.push(`${v.id}: resmî menüyle ${farkli} fark`); if (act.some((i) => !Number.isInteger(i.price) || i.price <= 0)) P.push(`${v.id}: geçersiz fiyat`); rows.push([name[v.id], act.length, 0, 0, 'resmî menüyle aynı (M26: fark 0)']); }
for (const [vid, m] of Object.entries(est.menus)) {
  const H = HAM[vid] ? ham(HAM[vid]) : null; const c = { d: 0, p: 0, e: 0 }; let chk = 0;
  for (const it of m.items) {
    if ((ARCH[vid] || []).includes(it.name)) continue;
    const real = !!(m.realSource && it.priceKind);
    if (it.priceKind && !m.realSource) P.push(`${vid} › ${it.name}: fiyat türü var ama gerçek kaynak yok`);
    if (real) {
      if (it.checkedAt !== '2026-12-14') P.push(`${vid} › ${it.name}: kontrol tarihi yok`);
      if (!/^https:\/\//.test(m.realSource.url)) P.push(`${vid} › ${it.name}: kaynak bağlantısı yok`);
      const h = H?.[it.sourceName]; if (!h) P.push(`${vid} › ${it.name}: kaynak satırı (${it.sourceName}) ham kayıtta yok`); else { chk++; if (h.p !== it.price) P.push(`${vid} › ${it.name}: fiyat ${it.price} ≠ kaynak ${h.p}`); if (h.kamp != null && h.kamp === it.price && h.kamp !== h.p) P.push(`${vid} › ${it.name}: kampanyalı fiyat yazılmış`); }
      if (it.priceKind === 'dine_in' && !/albocafe\.com/.test(m.realSource.url)) P.push(`${vid} › ${it.name}: platform fiyatı restoran içi işaretli`);
      if (it.priceKind === 'dine_in') { sum.dineIn++; c.d++; } else { sum.delivery++; c.p++; }
    } else {
      sum.est++; c.e++;
      if (it.checkedAt) P.push(`${vid} › ${it.name}: tahmini üründe kontrol tarihi var`);
      if (it.price % 5 !== 0) P.push(`${vid} › ${it.name}: tahmini fiyat 5 TL katı değil`);
      if (it.prevEstimate != null) { const h = H?.[it.sourceName]; if (!h) P.push(`${vid} › ${it.name}: tahmin kaynağı ham kayıtta yok`); else { chk++; if (Math.round(h.p / 5) * 5 !== it.price) P.push(`${vid} › ${it.name}: tahmin ${it.price} ≠ kaynak ${h.p} (yuvarlanmış)`); } }
    }
  }
  if (m.kind === 'branch' && c.e) P.push(`${vid}: gerçek menü işaretli ama tahmini ürün var`);
  if (m.kind === 'branch' && !(m.replaced?.items?.length >= 13)) P.push(`${vid}: eski örnek ürünler dosyada yok`);
  rows.push([name[vid], c.d, c.p, c.e, chk ? `${chk} ürün ham kaynak kaydıyla yeniden karşılaştırıldı` : 'kaynak yok; tahmin korunuyor']);
}
const total = sum.dineIn + sum.delivery + sum.est; const ok = sum.dineIn === 282 && sum.delivery === 89 && sum.est === 159 && total === 530;
if (!ok) P.push(`toplamlar beklenenden farklı: ${JSON.stringify(sum)}`);
let md = `# M26.2 · Fiyat entegrasyonu kapanış kontrolü\n\nTarih: 15.12.2026 · \`node data-review/m26-2/kapanis.mjs\` çıktısıdır.\n\n| Tür | Ürün |\n|---|---|\n| Doğrulanmış restoran içi | ${sum.dineIn} |\n| Doğrulanmış paket servis | ${sum.delivery} |\n| **Gerçek kaynaklı toplam** | **${sum.dineIn + sum.delivery}** |\n| Tahmini | ${sum.est} |\n| Aktif ürün | ${total} |\n\n**Sonuç: ${P.length ? P.length + ' sorun' : 'sorun yok'}.**\n\nYapılan denetimler: her gerçek fiyat ham kaynak kaydındaki normal (kampanyasız) fiyatla birebir aynı mı; türü, kaynak bağlantısı ve kontrol tarihi var mı; restoran içi işareti yalnız işletmenin kendi menüsünde mi; tahmini üründe kontrol tarihi/tür yok mu; iyileştirilen tahminler kaynağın 5 TL'ye yuvarlanmış hâli mi; Neya ve Snack & Rice'ta tahmini ürün yok ve eski örnek ürünler dosyada mı; pasif dört ürün sayım dışı mı.\n\n**Sınır:** bu denetim kayıtların iç tutarlılığını ve 14.12.2026 günü okunan ham kaynak satırlarıyla uyumunu doğrular. Kaynak siteler bugün yeniden okunmadı; 14.12.2026'dan sonraki fiyat değişiklikleri bu kontrolün dışındadır.\n\n| İşletme | Restoran içi | Paket servis | Tahmini | Denetim |\n|---|---|---|---|---|\n` + rows.map((r) => '| ' + r.join(' | ') + ' |').join('\n') + '\n';
if (P.length) md += '\n## Sorunlar\n\n' + P.map((x) => '- ' + x).join('\n') + '\n';
md += `\n## Tahmini kalan, kaynağa dayanan menüler\n\n` + Object.keys(NOT).map((vid) => `- **${name[vid]}** — kaynak: ${est.menus[vid].sources[0].title} (${est.menus[vid].sources[0].url}). ${est.menus[vid].note}`).join('\n') + '\n';
fs.writeFileSync(path.join(ROOT, 'data-review/m26-2/KONTROL.md'), md);
console.log(sum, 'toplam', total, 'sorun', P.length); if (P.length) console.log(P.slice(0, 20).join('\n'));
