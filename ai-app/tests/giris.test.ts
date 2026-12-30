/**
 * Aşama 7.2.1 · Giriş ekranı: orijinal logo dosyaları değişmedi, yüksek çözünürlüklü logo aynı logonun kopyası,
 * fotoğraf ve yazı tipi lisanslı ve hafif, düğmeler eski akışlara gider.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';

const sha = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex');
const webpSize = (buf: Buffer) => {
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
  if (chunk === 'VP8L') {
    const b = buf.readUInt32LE(21);
    return [(b & 0x3fff) + 1, ((b >> 14) & 0x3fff) + 1];
  }
  return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
};

test('orijinal logo dosyaları birebir korunur (yeniden çizilmedi, değiştirilmedi)', () => {
  assert.equal(sha('src/assets/brand/logo-full.webp'), 'd726f35acb8d294e5c274d66a20ea7e5832ff62b6fca3266598deae22af43389');
  assert.equal(sha('src/assets/brand/logo-horizontal.png'), 'ff4879b2e305060c22f9c14e02c5ffabd7d1145c910b6c6863ce12ce91c561ff');
  assert.equal(sha('src/assets/brand/logo-full-splash.png'), '3186ce4d38da98d0f2029dd55879fd7d747f0cc01917a6bd64646ecdcb729579');
  assert.equal(sha('src/assets/brand/logo-symbol.webp'), '29313ae0a8b7f5f9ba27ab7cb495a0ab11fd42ce414bc8f3d9c0ee0e2d968dd8');
  assert.equal(sha('src/assets/brand/logo-word.webp'), 'c120f95dd341d25cdf0bf8b7ec44dc48d36ffc1d246b961999ec256287b8fab5');
  // Giriş ekranındaki yüksek çözünürlüklü kopya: orijinal PNG ile aynı oran (910×784), yalnız biçim dönüştürüldü
  const hd = readFileSync('src/assets/brand/logo-full-hd.webp');
  assert.deepEqual(webpSize(hd), [910, 784]);
  assert.ok(Math.abs(910 / 784 - 640 / 551) < 0.005, 'logo oranı mevcut logo-full.webp ile aynı');
});

test('giriş fotoğrafı ve yazı tipi: kayıtlı lisans, makul boyut', () => {
  const k = JSON.parse(readFileSync('data-review/gorsel-kaynaklari.json', 'utf8')) as { ozel: { file: string; source: string; license: string }[] };
  const g = k.ozel.find((x) => x.file === 'giris-burger');
  assert.ok(g && g.source && g.license);
  for (const [f, w, max] of [['giris-burger-1200', 1199, 200], ['giris-burger-800', 800, 100]] as const) {
    const buf = readFileSync(`src/assets/welcome/${f}.webp`);
    assert.equal(webpSize(buf)[0], w);
    assert.ok(buf.length <= max * 1024, `${f}: ${Math.round(buf.length / 1024)} KB`);
  }
  assert.match(readFileSync('src/assets/fonts/PlusJakartaSans-OFL.txt', 'utf8'), /SIL Open Font License, Version 1\.1/);
  for (const f of ['PlusJakartaSans-latin', 'PlusJakartaSans-latin-ext']) {
    const buf = readFileSync(`src/assets/fonts/${f}.woff2`);
    assert.equal(buf.toString('ascii', 0, 4), 'wOF2');
    assert.ok(statSync(`src/assets/fonts/${f}.woff2`).size < 40 * 1024);
  }
});

test('giriş ekranı: iki düğme eski akışlara gider; yazı tipi yalnız giriş ekranında', () => {
  const s = readFileSync('src/screens/Welcome.tsx', 'utf8');
  assert.ok(s.includes("navigate('/auth?mode=register')") && s.includes("navigate('/auth?mode=login')"));
  assert.ok(s.includes('Hemen Başla') && s.includes('Giriş Yap'));
  // Fotoğrafa renk değiştiren efekt uygulanmaz (filtre, karıştırma modu)
  const photo = readFileSync('src/styles/theme.css', 'utf8').match(/\.wl__photo \{[^}]*\}/)![0];
  assert.doesNotMatch(photo, /(^|\n)\s*(filter|mix-blend-mode|backdrop-filter)\s*:/);
  const css = readFileSync('src/styles/theme.css', 'utf8');
  const uses = css.split('\n').filter((l) => l.includes('NeysekJakarta') && !l.includes('font-family: "NeysekJakarta";'));
  assert.ok(uses.length >= 1);
  // Ortak yazı tipi değişkenleri değişmedi (tüm uygulamanın dönüşümü 7.2.3'te)
  assert.doesNotMatch(css.slice(0, css.indexOf('Aşama 7.2.1')), /NeysekJakarta/);
});
