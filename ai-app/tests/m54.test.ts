// M54 · Expo gerektirmeyen paylaşım: kapı kuralları, QR üreticisi, betiklerin güvenlik ilkeleri
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
// @ts-expect-error — saf JS modülleri (tür bildirimi yok)
import { cleanPath, forwardHeaders, isApi, isBlockedApi, isLoopback, isTunnelUrl, staticTarget, visitorIp } from '../paylasim/kurallar.mjs';
// @ts-expect-error — saf JS modülü
import { qrMatrix, qrPng, qrSvg } from '../paylasim/qr.mjs';

const src = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const URL_ = 'https://neysek-deneme-tunel-adresi.trycloudflare.com';

test('M54: kapı yalnız derlenmiş uygulamayı sunar — kaynak kod, .env, yönetim ve sunum sayfaları kapalı', () => {
  assert.equal(staticTarget('/'), 'index.html');
  assert.equal(staticTarget('/index.html'), 'index.html');
  assert.equal(staticTarget('/assets/app-ABC123.js'), 'assets/app-ABC123.js');
  assert.equal(staticTarget('/assets/burger-X.webp'), 'assets/burger-X.webp');
  for (const p of ['/admin.html', '/sunum.html', '/.env', '/server/.env', '/src/main.tsx', '/package.json', '/server/src/index.ts', '/supabase/seed/delivery-links.sql', '/assets/.env', '/assets/.gizli/a.js', '/assets/a.js.map', '/assets/not.md', '/assets/x.ts', '/assets/', '/node_modules/vite/package.json', '/paylasim/paylas.mjs', '/NEYSEK_LINK.txt', '/docs/PROJE_DURUMU.md'])
    assert.equal(staticTarget(p), null, p);
});

test('M54: yol temizleme — üst klasöre çıkış, ters eğik çizgi, boş bayt ve bozuk kodlama reddedilir', () => {
  for (const u of ['/assets/../server/.env', '/assets/%2e%2e/%2e%2e/package.json', '/assets/..%2f..%2fpackage.json', '/a\\b', '/a%00b', '/%E0%A4%A', '//evil.example/x', 'http://evil.example/', '/' + 'a'.repeat(3000)]) assert.equal(cleanPath(u), null, u);
  assert.equal(cleanPath('/api/venues?category=burger'), '/api/venues');
  assert.equal(cleanPath('/assets/t%C3%BCrk.webp'), '/assets/türk.webp');
});

test('M54: yönetim uçları paylaşıma kapalı; uygulamanın kendi uçları açık', () => {
  for (const p of ['/api/admin', '/api/admin/', '/api/admin/status', '/api/ADMIN/users', '/api/Admin']) assert.equal(isBlockedApi(p), true, p);
  for (const p of ['/api/venues', '/api/auth/login', '/api/me', '/api/delivery', '/api/assistant/chat', '/api/administrator-olmayan']) assert.equal(isBlockedApi(p), false, p);
  assert.equal(isApi('/api/health'), true);
  assert.equal(isApi('/apix'), false);
});

test('M54: kapıya yalnız bu bilgisayardan bağlanılır; ziyaretçinin gerçek adresi Cloudflare başlığından alınır, taklit başlıklar atılır', () => {
  assert.equal(isLoopback('127.0.0.1'), true);
  assert.equal(isLoopback('::ffff:127.0.0.1'), true);
  assert.equal(isLoopback('::1'), true);
  for (const a of ['192.168.1.20', '10.0.0.5', '203.0.113.9', undefined]) assert.equal(isLoopback(a), false, String(a));
  assert.equal(visitorIp({ 'cf-connecting-ip': '203.0.113.9', 'x-forwarded-for': '1.2.3.4' }, '127.0.0.1'), '203.0.113.9');
  assert.equal(visitorIp({ 'cf-connecting-ip': 'evil"; drop' }, '::ffff:127.0.0.1'), '127.0.0.1');
  assert.equal(visitorIp({ 'x-forwarded-for': '1.2.3.4' }, '127.0.0.1'), '127.0.0.1', 'ziyaretçinin yazdığı başlığa güvenilmez');
  const h = forwardHeaders({ Host: 'x.trycloudflare.com', 'X-Forwarded-For': '1.2.3.4, 5.6.7.8', Forwarded: 'for=9.9.9.9', 'X-Real-IP': '8.8.8.8', 'CF-Connecting-IP': '203.0.113.9', 'CF-Ray': 'abc', Authorization: 'Bearer t', Origin: URL_, Connection: 'keep-alive' }, '203.0.113.9');
  assert.deepEqual(Object.keys(h).sort(), ['authorization', 'host', 'origin', 'x-forwarded-for']);
  assert.equal(h['x-forwarded-for'], '203.0.113.9');
});

test('M54: tünel adresi yalnız https://<ad>.trycloudflare.com biçiminde kabul edilir', () => {
  assert.equal(isTunnelUrl(URL_), true);
  for (const u of ['http://neysek.trycloudflare.com', 'https://neysek.trycloudflare.com.evil.example', 'https://evil.example/?x=.trycloudflare.com', 'https://neysek.trycloudflare.com/yol', 'https://trycloudflare.com', '', undefined]) assert.equal(isTunnelUrl(u), false, String(u));
});

test('M54: QR üreticisi — sürüm seçimi, bulucu desenler, kod çözücüyle doğrulanmış çıktı, PNG ve SVG', () => {
  const q = qrMatrix(URL_);
  assert.equal(q.version, 4);
  assert.equal(q.size, 33);
  // Üç köşedeki bulucu desen (7×7: dış çerçeve koyu, iç halka açık, 3×3 çekirdek koyu)
  const finder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) assert.equal(q.modules[r0 + r][c0 + c], r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4), `bulucu ${r0},${c0} @ ${r},${c}`);
  };
  finder(0, 0);
  finder(0, 26);
  finder(26, 0);
  // Bu çıktı bağımsız bir kod çözücüyle (OpenCV) okunup doğrulandı; değişirse yeniden doğrulanmalı
  const hash = createHash('sha256').update(q.modules.map((r: boolean[]) => r.map((x) => (x ? 1 : 0)).join('')).join('\n')).digest('hex');
  assert.equal(hash, 'efd02a71a9049343760c6761fb990b9d9c286619380b56f0e5a26ed51048b77b');
  assert.equal(qrMatrix('a').version, 1);
  assert.equal(qrMatrix('x'.repeat(100)).version, 6);
  assert.equal(qrMatrix('x'.repeat(107)).version, 7);
  assert.equal(qrMatrix('x'.repeat(180)).version, 9);
  assert.throws(() => qrMatrix('x'.repeat(181)));
  // PNG: imza, ölçü (sessiz bölge 4 modül), 1 bit gri; veri açılabilir
  const png = qrPng(URL_, { scale: 20, margin: 4 });
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const dim = (33 + 8) * 20;
  assert.equal(png.readUInt32BE(16), dim);
  assert.equal(png.readUInt32BE(20), dim);
  assert.equal(png[24], 1);
  const idatLen = png.readUInt32BE(33);
  assert.equal(inflateSync(png.subarray(41, 41 + idatLen)).length, (Math.ceil(dim / 8) + 1) * dim);
  const svg = qrSvg(URL_);
  assert.match(svg, /^<svg[^>]+viewBox="0 0 41 41"/);
  assert.match(svg, /fill="#ffffff"\/><path d="M/);
});

test('M54: betikler — sunucu ve kapı yalnız 127.0.0.1; server/.env değiştirilmez; sunum moduna geçilmez; yalnız kendi süreçleri kapatılır', () => {
  const p = src('paylasim/paylas.mjs');
  const k = src('paylasim/kapi.mjs');
  assert.match(k, /server\.listen\(PORT, '127\.0\.0\.1'/);
  assert.match(p, /HOST: '127\.0\.0\.1', PORT: String\(apiPort\), ALLOWED_ORIGINS: allowed, ALLOW_NULL_ORIGIN: 'false', TRUST_PROXY: 'true'/);
  assert.match(p, /qrServer\.listen\(qrPort, '127\.0\.0\.1'\)/);
  // server/.env: yalnız PORT ve ALLOWED_ORIGINS satırları okunur; hiçbir yere yazılmaz
  assert.match(p, /\/\^\\s\*\(PORT\|ALLOWED_ORIGINS\)\\s\*=/);
  for (const f of [p, k, src('paylasim/kapat.mjs')]) assert.doesNotMatch(f, /writeFileSync\([^)]*\.env|SUPABASE|SERVICE_ROLE|ANTHROPIC|sb_secret/);
  // Güvenlik denetimi geçmezse ya da derleme sunum/yönetim içeriyorsa paylaşım başlamaz; sunum derlemesi hiç kullanılmaz
  assert.match(p, /Güvenlik denetimi geçmedi; paylaşım başlatılmadı/);
  assert.match(p, /Sunum moduna geçilmedi/);
  assert.doesNotMatch(p + src('paylasim/vite.paylasim.config.mjs'), /build:sunum|mode: 'sunum'|dist-sunum/);
  // İndirme yalnız kullanıcı onayıyla ve resmî kaynaktan
  assert.match(p, /İndirilsin mi\? \(E\/H\)/);
  assert.match(p, /https:\/\/github\.com\/cloudflare\/cloudflared\/releases\/latest\/download\/cloudflared-windows-amd64\.exe/);
  // Kapatma: kayıtlı ve hâlâ bu paylaşıma ait süreçler; ada ya da kapıya göre toplu kapatma yok
  const kapat = src('paylasim/kapat.mjs');
  assert.match(kapat, /if \(!isOurs\(p, st\)\) \{\s*skipped \+= 1;/);
  assert.doesNotMatch(kapat + src('paylasim/surec.mjs'), /taskkill[^\n]*\/im|killall|pkill/i);
  // Uygulamanın sunucu adresi çalışma anında sayfanın adresine sabitlenir
  assert.match(k, /__NEYSEK_RUNTIME__ = \{ apiUrl: location\.origin \}/);
  // Çift tıklanan dosyalar
  assert.match(src('NEYSEK_PAYLAS.bat'), /node paylasim\\paylas\.mjs %\*/);
  assert.match(src('NEYSEK_PAYLASIMI_KAPAT.bat'), /node paylasim\\kapat\.mjs/);
  // Mevcut Expo önizlemesi yerinde
  assert.match(src('NEYSEK_BASLAT.bat'), /node mobil-onizleme\\baslat\.mjs/);
});
