#!/usr/bin/env node
/**
 * NEYSEK · ADAY fotoğrafları indirir (yalnız geliştirici bilgisayarında). M16.1'de eklendi; M23'te liste seçilebilir oldu.
 *
 *   node scripts/gorsel-aday-indir.mjs [liste]     (ya da NEYSEK_GORSEL_INDIR.bat)
 *   liste: m23 (varsayılan) | m16-1  →  data-review/gorsel-adaylari-<liste>.json (her adayın Pexels sayfası ve lisansı kayıtlı).
 * - YALNIZ https://images.pexels.com adresinden indirir; başka adres reddedilir. Hesap, anahtar, ücret yok.
 * - Dosyalar gorsel-ham/aday/ klasörüne yazılır (yalnız .jpg; en çok 8 MB). Bu klasör uygulamaya, paketlere ve GitHub'a girmez.
 * - Hiçbir şey çalıştırmaz, başka dosyaya dokunmaz; var olan dosyayı yeniden indirmez.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'gorsel-ham', 'aday');
const LIST = /^[a-z0-9-]{1,20}$/.test(process.argv[2] ?? '') ? process.argv[2] : 'm23';
const listFile = path.join(ROOT, 'data-review', `gorsel-adaylari-${LIST}.json`);
if (!fs.existsSync(listFile)) { console.error(`Liste bulunamadı: data-review/gorsel-adaylari-${LIST}.json`); process.exit(1); }
const { adaylar } = JSON.parse(fs.readFileSync(listFile, 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
let ok = 0, skipped = 0, total = 0;
const failed = [];
for (const g of adaylar) {
  if (!/^[a-z0-9-]+\.jpg$/.test(g.file)) { failed.push(`${g.file}: geçersiz dosya adı`); continue; }
  const target = path.join(OUT, g.file);
  if (fs.existsSync(target) && fs.statSync(target).size > 0) { skipped++; total += fs.statSync(target).size; continue; }
  let url;
  try { url = new URL(g.download); } catch { failed.push(`${g.file}: geçersiz adres`); continue; }
  if (url.protocol !== 'https:' || url.hostname !== 'images.pexels.com') { failed.push(`${g.file}: izin verilmeyen adres`); continue; }
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: 'follow' });
    if (!res.ok) { failed.push(`${g.file}: HTTP ${res.status}`); continue; }
    if (!/^image\/jpeg/.test(res.headers.get('content-type') ?? '')) { failed.push(`${g.file}: JPEG değil`); continue; }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 8 * 1024 * 1024 || buf.length < 2000 || buf[0] !== 0xff || buf[1] !== 0xd8) { failed.push(`${g.file}: beklenmeyen içerik/boyut`); continue; }
    fs.writeFileSync(target, buf);
    ok++; total += buf.length;
    console.log(`indirildi  ${g.file}  (${Math.round(buf.length / 1024)} KB)  ← Pexels #${g.pexelsId}`);
  } catch (e) {
    failed.push(`${g.file}: ${e?.name === 'TimeoutError' ? 'zaman aşımı' : 'bağlantı hatası'}`);
  }
}
console.log(`\n${ok} yeni, ${skipped} zaten vardı, ${failed.length} indirilemedi · toplam ${(total / 1048576).toFixed(1)} MB → gorsel-ham\\aday`);
for (const f of failed) console.log('  ! ' + f);
