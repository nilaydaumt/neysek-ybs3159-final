#!/usr/bin/env node
/**
 * NEYSEK paylaşım kapısı (M54) — internete açılan TEK şey budur.
 *
 *   tünel (cloudflared) ──► 127.0.0.1:<kapı>  ──►  derlenmiş uygulama dosyaları (paylasim/.derleme)
 *                                             └─►  /api/*  →  127.0.0.1:<sunucu>  (yönetim uçları hariç)
 *
 * - Yalnız bu bilgisayardan (tünel istemcisinden) gelen bağlantıları kabul eder; ağa açık bir kapı dinlemez.
 * - Kaynak kod, .env, yönetim paneli, sunum sayfası ve derleme klasörü dışındaki hiçbir dosya sunulmaz.
 * - Ziyaretçinin gerçek adresini (Cloudflare başlığı) sunucuya iletir: mevcut istek sınırları kişi başına işlemeye devam eder.
 * - Uygulamanın sunucu adresini çalışma anında bu adrese sabitler (telefonda localhost'a bağımlılık kalmaz).
 * Yalnız paylasim/paylas.mjs tarafından başlatılır. Gizli bilgi okumaz.
 */
import { createServer, request as httpRequest } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { METHODS, MIME, SECURITY_HEADERS, cleanPath, forwardHeaders, isApi, isBlockedApi, isLoopback, isTunnelUrl, staticTarget, visitorIp } from './kurallar.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const DIST = resolve(process.env.NEYSEK_PAYLASIM_DIST ?? join(HERE, '.derleme'));
const PORT = Number(process.env.NEYSEK_PAYLASIM_KAPI_PORT);
const API_PORT = Number(process.env.NEYSEK_PAYLASIM_API_PORT);
const PUBLIC_URL = process.env.NEYSEK_PAYLASIM_URL ?? '';
if (!Number.isInteger(PORT) || !Number.isInteger(API_PORT) || !isTunnelUrl(PUBLIC_URL) || !existsSync(join(DIST, 'index.html'))) {
  console.error('Bu dosya yalnız NEYSEK_PAYLAS.bat (paylasim/paylas.mjs) ile çalıştırılır.');
  process.exit(1);
}
const PUBLIC_HOST = new URL(PUBLIC_URL).host;
const LOCAL_HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
const MAX_BODY = 1024 * 1024; // 1 MB (sunucunun kendi sınırları ayrıca geçerlidir)

// Uygulamanın sunucu adresi = sayfanın açıldığı adres (çalışma anı ayarı; bkz. src/config/api.ts)
const RUNTIME_JS = 'globalThis.__NEYSEK_RUNTIME__ = { apiUrl: location.origin };\n';
const INDEX = readFileSync(join(DIST, 'index.html'), 'utf8').replace('<head>', '<head>\n    <script src="/neysek-calisma.js"></script>');

// Kapı düzeyinde kaba istek sınırı (kişi başına dakikada 600 istek); asıl sınırlar sunucudadır
const WINDOW = 60_000;
const LIMIT = 600;
const hits = new Map();
function allow(ip, now = Date.now()) {
  const h = hits.get(ip);
  if (!h || now - h.t > WINDOW) {
    hits.set(ip, { t: now, n: 1 });
    if (hits.size > 5000) for (const [k, v] of hits) if (now - v.t > WINDOW) hits.delete(k);
    return true;
  }
  h.n += 1;
  return h.n <= LIMIT;
}

function deny(res, code, msg) {
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
  res.end(msg);
}

const server = createServer((req, res) => {
  if (!isLoopback(req.socket.remoteAddress)) return deny(res, 403, 'kapali');
  const host = String(req.headers.host ?? '').toLowerCase();
  if (host !== PUBLIC_HOST && !LOCAL_HOSTS.has(host)) return deny(res, 403, 'gecersiz adres');
  if (!METHODS.has(req.method ?? '')) return deny(res, 405, 'yontem desteklenmiyor');
  const path = cleanPath(req.url);
  if (!path) return deny(res, 400, 'gecersiz istek');
  const ip = visitorIp(req.headers, req.socket.remoteAddress);
  if (!allow(ip)) return deny(res, 429, 'cok fazla istek');

  if (isApi(path)) {
    if (isBlockedApi(path)) return deny(res, 403, 'bu uc paylasima kapali');
    const len = Number(req.headers['content-length'] ?? 0);
    if (len > MAX_BODY) return deny(res, 413, 'istek cok buyuk');
    const up = httpRequest({ host: '127.0.0.1', port: API_PORT, method: req.method, path: req.url, headers: forwardHeaders(req.headers, ip), timeout: 20_000 }, (r) => {
      const headers = { ...r.headers, ...SECURITY_HEADERS };
      delete headers['x-frame-options']; // sunucununki varsa çakışmasın; aşağıda yeniden yazılır
      res.writeHead(r.statusCode ?? 502, { ...headers, 'X-Frame-Options': 'DENY' });
      r.pipe(res);
    });
    let seen = 0;
    req.on('data', (c) => {
      seen += c.length;
      if (seen > MAX_BODY) {
        up.destroy();
        req.destroy();
      }
    });
    up.on('timeout', () => up.destroy(new Error('zaman asimi')));
    up.on('error', () => {
      if (!res.headersSent) deny(res, 502, 'sunucuya ulasilamadi');
      else res.destroy();
    });
    req.pipe(up);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') return deny(res, 405, 'yontem desteklenmiyor');
  const target = staticTarget(path);
  if (!target) return deny(res, 404, 'bulunamadi');
  if (target === ':calisma') {
    res.writeHead(200, { 'Content-Type': MIME['.js'], 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
    return res.end(req.method === 'HEAD' ? undefined : RUNTIME_JS);
  }
  if (target === ':robots') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
    return res.end('User-agent: *\nDisallow: /\n');
  }
  if (target === 'index.html') {
    res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
    return res.end(req.method === 'HEAD' ? undefined : INDEX);
  }
  const file = resolve(DIST, target);
  if (!file.startsWith(DIST + sep)) return deny(res, 404, 'bulunamadi');
  let st;
  try {
    st = statSync(file);
  } catch {
    return deny(res, 404, 'bulunamadi');
  }
  if (!st.isFile()) return deny(res, 404, 'bulunamadi');
  // Dosya adları içerik özetlidir: uzun süre önbelleğe alınabilir
  res.writeHead(200, { 'Content-Type': MIME[extname(file).toLowerCase()], 'Content-Length': st.size, 'Cache-Control': 'public, max-age=31536000, immutable', ...SECURITY_HEADERS });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
});
server.requestTimeout = 20_000;
server.headersTimeout = 10_000;
server.maxHeadersCount = 80;
// Yalnız 127.0.0.1: yerel ağdan ya da internetten doğrudan erişilemez
server.listen(PORT, '127.0.0.1', () => console.log(`NEYSEK paylaşım kapısı http://127.0.0.1:${PORT} → ${PUBLIC_HOST}`));
