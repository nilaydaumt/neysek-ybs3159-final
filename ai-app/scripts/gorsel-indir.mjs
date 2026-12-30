#!/usr/bin/env node
/**
 * NEYSEK · Aşama 7 — temsili görsellerin ham hâllerini indirir (yalnız geliştirici bilgisayarında, bir kez).
 *
 *   node scripts/gorsel-indir.mjs
 *
 * - Liste: data-review/gorsel-kaynaklari.json (her görselin kaynağı, fotoğrafçısı ve lisansı kayıtlı)
 * - Yalnız images.pexels.com adresinden indirir (Pexels Lisansı: ücretsiz, ticari kullanım ve düzenleme serbest).
 * - Ham dosyalar gorsel-ham/ klasörüne yazılır. Bu klasör uygulamaya, paylaşım paketlerine ve GitHub'a GİRMEZ;
 *   uygulamaya yalnız küçültülmüş WebP kopyaları (src/assets/food/library/) eklenir.
 * - Hiçbir anahtar, hesap veya ücretli servis kullanmaz. Var olan dosyayı yeniden indirmez.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIST = path.join(ROOT, 'data-review', 'gorsel-kaynaklari.json');
const OUT = path.join(ROOT, 'gorsel-ham');
const ALLOWED_HOSTS = new Set(['images.pexels.com']);
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = /^image\/(jpeg|png|webp)$/;

const { gorseller, ozel = [] } = JSON.parse(fs.readFileSync(LIST, 'utf8'));
// Aşama 7.2.1: kütüphane dışı özel görseller (ör. giriş ekranı) → gorsel-ham/ozel/<ad>.jpg
const items = [...gorseller, ...ozel.map((g) => ({ ...g, file: `ozel/${g.file}.webp` }))];
fs.mkdirSync(path.join(OUT, 'ozel'), { recursive: true });

let ok = 0, skipped = 0, total = 0;
const failed = [];
for (const g of items) {
  const name = g.file.replace(/\.webp$/, '.jpg');
  if (!/^(ozel\/)?[a-z0-9-]+\.jpg$/.test(name)) { failed.push(`${g.file}: geçersiz dosya adı`); continue; }
  const target = path.join(OUT, name);
  if (fs.existsSync(target) && fs.statSync(target).size > 0) { skipped++; total += fs.statSync(target).size; continue; }
  // M16.1: kullanıcının sağladığı yapay zekâ görselleri indirilmez; ham dosya kullanıcı paketinden gelir
  if (g.kaynak === 'yapay-zeka') { failed.push(`${name}: ham dosya yok (kullanıcının sağladığı görsel; indirilemez)`); continue; }
  let url;
  try { url = new URL(g.download); } catch { failed.push(`${name}: geçersiz adres`); continue; }
  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname)) { failed.push(`${name}: izin verilmeyen adres`); continue; }
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: 'follow' });
    const type = (res.headers.get('content-type') ?? '').split(';')[0];
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (!TYPES.test(type)) throw new Error(`beklenmeyen tür ${type}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_BYTES) throw new Error('dosya çok büyük');
    fs.writeFileSync(target, buf);
    ok++; total += buf.length;
    process.stdout.write(`✓ ${name} (${Math.round(buf.length / 1024)} KB)\n`);
  } catch (e) {
    failed.push(`${name}: ${e instanceof Error ? e.message : e}`);
  }
  await new Promise((r) => setTimeout(r, 250)); // siteye yük bindirmemek için kısa ara
}

console.log(`\nİndirilen: ${ok} · Zaten vardı: ${skipped} · Hatalı: ${failed.length} · Toplam: ${(total / 1024 / 1024).toFixed(1)} MB`);
console.log(`Klasör: ${OUT}`);
if (failed.length) { console.log('Hatalar:\n  ' + failed.join('\n  ')); process.exitCode = 1; }
