/**
 * NEYSEK paylaşım kapısı — saf güvenlik kuralları (M54). Hem kapi.mjs hem testler kullanır.
 * İlke: internete yalnız DERLENMİŞ uygulama dosyaları ve uygulamanın kendi /api uçları açılır.
 * Yönetim uçları, kaynak kod, .env, yedekler ve derleme klasörü dışındaki her şey kapalıdır.
 */
import { extname } from 'node:path';

/** Sunulmasına izin verilen statik dosya türleri (derleme çıktısında bulunanlar) */
export const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

export const METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);

/** İstek yolunu çözer; geçersizse null */
export function cleanPath(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length > 2048 || !rawUrl.startsWith('/')) return null;
  let p;
  try {
    p = decodeURIComponent(rawUrl.split('?')[0]);
  } catch {
    return null;
  }
  if (/[\0\\]/.test(p) || p.includes('..') || p.includes('//')) return null;
  return p;
}

/** /api altında dışarıya KAPALI uçlar (yönetim paneli uçları) */
export const isBlockedApi = (p) => /^\/api\/admin(\/|$)/i.test(p);

export const isApi = (p) => p === '/api' || p.startsWith('/api/');

/**
 * Statik dosya isteği → derleme klasörüne göre göreli yol; izin yoksa null.
 * Yalnız kök sayfa ve /assets/ altındaki bilinen türde dosyalar. Nokta ile başlayan hiçbir parça sunulmaz.
 */
export function staticTarget(p) {
  if (p === '/' || p === '/index.html') return 'index.html';
  if (p === '/neysek-calisma.js') return ':calisma';
  if (p === '/robots.txt') return ':robots';
  if (!p.startsWith('/assets/')) return null;
  const rel = p.slice(1);
  if (rel.split('/').some((seg) => !seg || seg.startsWith('.'))) return null;
  if (!MIME[extname(rel).toLowerCase()]) return null;
  if (/\.(env|map|ts|tsx|md|bat|sql|log)$/i.test(rel)) return null;
  return rel;
}

/** Kapıya yalnız bu bilgisayardaki tünel istemcisi bağlanabilir */
export const isLoopback = (addr) => {
  const a = (addr ?? '').replace(/^::ffff:/, '');
  return a === '127.0.0.1' || a === '::1';
};

const IP_RE = /^(?:\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f:]{2,45})$/i;
/** Ziyaretçinin gerçek adresi: Cloudflare'in eklediği başlık (ziyaretçi bunu taklit edemez); yoksa bağlantı adresi */
export function visitorIp(headers, socketAddr) {
  const cf = headers['cf-connecting-ip'];
  const v = (Array.isArray(cf) ? cf[0] : cf)?.trim();
  return v && IP_RE.test(v) ? v : (socketAddr ?? 'unknown').replace(/^::ffff:/, '');
}

/** Sunucuya aktarılacak başlıklar: ziyaretçinin gönderdiği vekil başlıkları atılır, gerçek adres tek başlıkla yazılır */
export function forwardHeaders(headers, ip) {
  const out = {};
  for (const [k, v] of Object.entries(headers)) {
    const key = k.toLowerCase();
    if (['x-forwarded-for', 'x-real-ip', 'forwarded', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'proxy-authorization', 'proxy-connection', 'te', 'trailer'].includes(key)) continue;
    if (key.startsWith('cf-') || key === 'cdn-loop') continue;
    out[key] = v;
  }
  out['x-forwarded-for'] = ip;
  return out;
}

/** Tünel adresi: yalnız https://<ad>.trycloudflare.com biçimi kabul edilir */
export const TUNNEL_RE = /https:\/\/[a-z0-9]+(?:-[a-z0-9]+)*\.trycloudflare\.com/;
export const isTunnelUrl = (u) => typeof u === 'string' && new RegExp('^' + TUNNEL_RE.source + '$').test(u);

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow',
  'Permissions-Policy': 'camera=(), microphone=(), payment=()',
};
