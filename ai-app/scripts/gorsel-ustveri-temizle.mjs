#!/usr/bin/env node
/**
 * NEYSEK · Kütüphane görsellerinden aktarım sırasında eklenen "kaynak bilgisi" (C2PA) parçasını KAYIPSIZ çıkarır.
 *
 *   node scripts/gorsel-ustveri-temizle.mjs            → src/assets/food/library altındaki .webp dosyalarını temizler
 *   node scripts/gorsel-ustveri-temizle.mjs --check    → yalnız raporlar, dosya değiştirmez
 *
 * Neden: dosyalar bu bilgisayara aktarılırken sonlarına ~5,8 KB'lık bir C2PA üstveri parçası eklenebiliyor. Görüntü verisi
 * (VP8) değişmez; ama dosya büyür ve 90.000 baytlık kütüphane sınırını aşabilir. Bu betik yalnız o parçayı siler ve RIFF
 * boyut alanını düzeltir: görüntü YENİDEN SIKIŞTIRILMAZ, tek pikseli değişmez. Ağ kullanmaz; başka dosyaya dokunmaz.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** WebP (RIFF) arabelleğinden C2PA parçalarını çıkarır; parça yoksa aynı arabelleği döndürür */
export function stripC2pa(buf) {
  if (buf.length < 12 || buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') return buf;
  const keep = [];
  let removed = false;
  for (let i = 12; i + 8 <= buf.length; ) {
    const size = buf.readUInt32LE(i + 4);
    const end = Math.min(i + 8 + size + (size & 1), buf.length);
    if (buf.toString('latin1', i, i + 4) === 'C2PA') removed = true;
    else keep.push(buf.subarray(i, end));
    i = end;
  }
  if (!removed) return buf;
  const body = Buffer.concat(keep);
  const head = Buffer.from(buf.subarray(0, 12));
  head.writeUInt32LE(body.length + 4, 4);
  return Buffer.concat([head, body]);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const DIR = path.join(ROOT, 'src', 'assets', 'food', 'library');
  const check = process.argv.includes('--check');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.webp') ? [path.join(d, e.name)] : []));
  let n = 0, saved = 0;
  for (const f of walk(DIR)) {
    const buf = fs.readFileSync(f);
    const out = stripC2pa(buf);
    if (out === buf) continue;
    n++;
    saved += buf.length - out.length;
    if (!check) fs.writeFileSync(f, out);
  }
  console.log(n ? `${n} görselde aktarım üstverisi ${check ? 'var' : 'temizlendi'} (${(saved / 1024).toFixed(0)} KB${check ? '; temizlemek için --check olmadan çalıştırın' : ' kazanıldı; görüntü verisi değişmedi'}).` : 'Temizlenecek üstveri yok.');
}
