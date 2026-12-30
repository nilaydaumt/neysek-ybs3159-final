/**
 * NEYSEK backend — istemcinin konuştuğu TEK servis.
 * İstemci; Supabase, OpenStreetMap, Gustu (ileride Gemini) ile doğrudan konuşmaz; hepsi buradan geçer.
 *
 * Uç noktalar
 *   GET  /api/health
 *   GET  /api/venues?lat=&lon=&category=&q=&page=&pageSize=     (YALNIZ doğrulanmış işletmeler, sayfalı)
 *   GET  /api/venues/bnd-…?lat=&lon=                             (tek işletme)
 *   GET  /api/catalog                                            (doğrulanmış menüler; bütçe planı için)
 *   GET  /api/venues/:id/menu                                    (menü yoksa { menu: null })
 *   GET  /api/reviews/summary | /api/reviews/weekly | /api/venues/bnd-…/reviews   (değerlendirmeler; bkz. reviews.ts)
 *   GET  /api/reviews/mine · POST /api/reviews | /api/reviews/delete | /api/reviews/report   (oturum gerekli)
 *   POST /api/auth/*  ve  GET/POST /api/account/*              (hesap ve kişisel veri; bkz. account.ts)
 *   GET  /auth/callback                                          (e-posta doğrulama / şifre sıfırlama bağlantısı)
 *   POST /api/assistant/chat                                    (yapay zekâ / kural tabanlı asistan; sıkı sınırlı)
 *   GET  /api/assistant/status                                  (yapay zekâ açık mı; anahtar/değer içermez)
 *   GET  /api/me                                                (oturum gerekli)
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import type { Config } from './config.ts';
import { createAuth, HttpError } from './auth.ts';
import { createRateLimiter } from './rateLimit.ts';
import { createSupabase, UpstreamError, type FetchLike } from './supabase.ts';
import { createSupabaseMenus } from './providers/supabase.ts';
import { createVerifiedCatalog, officialMahalleler, type VerifiedCatalog } from './providers/verified.ts';
import { createLocator } from './geocode.ts';
import { createSupabaseCatalog } from './providers/supabaseCatalog.ts';
import { createDelivery } from './delivery.ts';
import { loadEstimatedMenus } from './providers/estimated.ts';
import { createAssistant } from './assistant/index.ts';
import { createAccount } from './account.ts';
import { createReviews } from './reviews.ts';
import { createGoogleRatings } from './googlePlaces.ts';
import { createAdmin } from './admin.ts';

const CATEGORIES: VenueCategory[] = ['restaurant', 'cafe', 'fast_food', 'food_court'];
import { configureGustu, gustuProvider } from './providers/gustu.ts';
import { ProviderNotConfiguredError, type VenueCategory } from '../../ai-app/src/data/providers/types.ts';
import { AI_ALLERGEN_POLICY } from '../../ai-app/src/lib/allergens.ts';

type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;
export interface AppDeps {
  fetchImpl?: FetchLike;
  now?: () => number;
  log?: (line: string) => void;
  /** Test/araç: sabit katalog verilirse kaynak 'json' sayılır ve Supabase'ten katalog OKUNMAZ */
  verified?: VerifiedCatalog;
  /** Supabase katalog önbellek süresi (ms) */
  catalogTtlMs?: number;
  /** M49.1: sipariş bağlantıları önbellek süresi (ms) ve son başarılı yanıtın saklanacağı dosya (null → yalnız bellek) */
  deliveryTtlMs?: number;
  deliveryCacheFile?: string | null;
  /** M15 test: tersine coğrafi kodlama sağlayıcısına giden istekler (varsayılan: gerçek fetch; yalnız GEOCODER açıkken kullanılır) */
  geocodeFetch?: typeof fetch;
  /** M27: Google Places çağrısı için (testte sahte). Yalnız GOOGLE_RATINGS=on iken kullanılır. */
  googleFetch?: typeof fetch;
}

const MAX_BODY = 16 * 1024;

function send(res: ServerResponse, status: number, body: unknown, extra: Record<string, string> = {}) {
  const json = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, { ...(json ? { 'Content-Type': 'application/json; charset=utf-8' } : {}), ...extra });
  res.end(json);
}

async function readJson(req: IncomingMessage, max = MAX_BODY): Promise<Record<string, unknown>> {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) throw new HttpError(415, 'json_required');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > max) throw new HttpError(413, 'body_too_large');
    chunks.push(c as Buffer);
  }
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error();
    return v as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'invalid_json');
  }
}

const str = (v: unknown, max: number) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null);
const num = (v: string | null, min: number, max: number) => {
  if (v == null || v === '') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, 'invalid_query');
  return n;
};

export function createApp(cfg: Config, deps: AppDeps = {}): Handler {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? ((l: string) => console.log(l));
  const sb = cfg.supabase ? createSupabase(cfg.supabase, deps.fetchImpl ?? fetch) : null;
  const auth = createAuth(sb, now);
  const menus = createSupabaseMenus(sb);
  // Veri kaynağı TEKTİR, karışım yok: Supabase yapılandırıldıysa katalog YALNIZ oradan okunur
  // (yerel JSON/demo yedeği yoktur; ulaşılamazsa son canlı veri ya da 503). Yapılandırılmadıysa yerel doğrulanmış JSON.
  const sbCatalog = !deps.verified && sb ? createSupabaseCatalog(sb, { now, ttlMs: deps.catalogTtlMs, estimated: loadEstimatedMenus() }) : null;
  const staticCatalog: VerifiedCatalog | null = sbCatalog ? null : (deps.verified ?? createVerifiedCatalog(undefined, { estimated: loadEstimatedMenus() }));
  const dataSource: 'supabase' | 'json' = sbCatalog ? 'supabase' : 'json';
  // M49.1: platformlar ve restoran bağlantıları (Supabase → son başarılı yanıt → yerel dosya)
  const delivery = createDelivery(sb, { now, ttlMs: deps.deliveryTtlMs, cacheFile: deps.deliveryCacheFile ?? null });
  const catalog = async (): Promise<{ catalog: VerifiedCatalog; stale: boolean }> =>
    sbCatalog ? sbCatalog.get() : { catalog: staticCatalog!, stale: false };
  const assistant = createAssistant(cfg, { fetchImpl: deps.fetchImpl, now, log, catalog });
  const assistantIp = createRateLimiter(cfg.rate.assistant, 60_000, now);
  // M15: konumdan mahalle bulma (varsayılan kapalı). IP başına dakikada en çok 6 deneme.
  const locator = createLocator(cfg.geocoder ?? null, { fetchImpl: deps.geocodeFetch, now, mahalleler: officialMahalleler });
  const locateIp = createRateLimiter(6, 60_000, now);
  // M27: Google puanı vekili (varsayılan kapalı). IP başına dakikada en çok 30 istek; puan hiçbir yere kaydedilmez.
  const googleRatings = createGoogleRatings(cfg.googleRatings ?? null, { fetchImpl: deps.googleFetch, now });
  const googleIp = createRateLimiter(30, 60_000, now);
  const srcHeaders = (stale: boolean) => ({ 'X-Neysek-Data-Source': dataSource, ...(stale ? { 'X-Neysek-Stale': '1' } : {}) });
  configureGustu(cfg.gustuEnabled);

  const general = createRateLimiter(cfg.rate.general, cfg.rate.windowMs, now);
  const authIp = createRateLimiter(cfg.rate.auth, cfg.rate.windowMs, now);
  const authAccount = createRateLimiter(cfg.rate.authPerAccount, 15 * 60_000, now);

  const clientIp = (req: IncomingMessage) => {
    if (cfg.trustProxy) {
      const xff = req.headers['x-forwarded-for'];
      const first = (Array.isArray(xff) ? xff[0] : xff)?.split(',')[0]?.trim();
      if (first) return first;
    }
    return req.socket.remoteAddress ?? 'unknown';
  };

  const limit = (lim: ReturnType<typeof createRateLimiter>, key: string) => {
    const r = lim.hit(key);
    if (!r.ok) {
      const e = new HttpError(429, 'rate_limited') as HttpError & { retryAfter?: number };
      e.retryAfter = r.retryAfterSec;
      throw e;
    }
  };

  const account = createAccount({
    cfg, sb, auth, now, log, send, readJson, limit,
    limiters: {
      authIp,
      authAccount,
      refresh: createRateLimiter(20, 60_000, now),
      writes: createRateLimiter(cfg.rate.accountWrites, 60_000, now),
      sensitive: createRateLimiter(10, 15 * 60_000, now),
    },
  });

  const reviews = createReviews({ sb, auth, now, log, send, readJson, limit, catalog, writes: createRateLimiter(20, 60 * 60_000, now), sampleRatings: cfg.sampleRatings !== false });
  const admin = createAdmin({ sb, auth, now, log, send, readJson, limit, writes: createRateLimiter(600, 60 * 60_000, now), onCatalogChange: () => sbCatalog?.invalidate() });

  /** Asistan kotası: oturum açıksa DOĞRULANMIŞ kullanıcı kimliği, değilse cihazın IP'si. Geçersiz jeton → 401 (sahte kimlikle kota aşılamaz). */
  const quotaKey = async (req: IncomingMessage, ip: string) =>
    req.headers.authorization ? 'u:' + (await auth.requireUser(req.headers.authorization)).id : ip;

  async function route(req: IncomingMessage, res: ServerResponse, url: URL, ip: string) {
    const { pathname } = url;
    const m = req.method;

    if (m === 'GET' && pathname === '/api/health')
      return send(res, 200, { ok: true, dataSource, catalog: sbCatalog ? (sbCatalog.lastError() ? 'error' : 'ok') : 'ok' });

    // Arayüze YALNIZ doğrulanmış işletmeler gider (bkz. providers/verified.ts). Ham OSM listesi açılmaz.
    const here = () => {
      const lat = num(url.searchParams.get('lat'), -90, 90);
      const lon = num(url.searchParams.get('lon'), -180, 180);
      return lat !== undefined && lon !== undefined ? { lat, lon } : null;
    };

    if (m === 'GET' && pathname === '/api/venues') {
      const cat = url.searchParams.get('category');
      if (cat && !CATEGORIES.includes(cat as VenueCategory)) throw new HttpError(400, 'invalid_query');
      const h = here();
      const { catalog: verified, stale } = await catalog();
      const page = verified.list({
        lat: h?.lat,
        lon: h?.lon,
        category: (cat as VenueCategory) || undefined,
        q: str(url.searchParams.get('q'), 60) ?? undefined,
        page: num(url.searchParams.get('page'), 1, 1000),
        pageSize: num(url.searchParams.get('pageSize'), 1, 30),
        // group=0 → şubeler tek tek (Aşama 7.1 arama dizini: şube adıyla arama); varsayılan marka gruplaması
        groupBrands: url.searchParams.get('group') !== '0',
      });
      return send(res, 200, { ...page, stale, dataSource }, { 'Cache-Control': 'private, max-age=60', ...srcHeaders(stale) });
    }

    // Aşama 7.2.8: konum seçimi için mahalle/yer listesi (doğrulanmış işletmelerin adreslerinden türetilir)
    // M27: Google puanı. Kapalıyken dış çağrı yapılmaz ve {enabled:false} döner. Yanıt önbelleğe ALINMAZ (no-store).
    if (m === 'GET' && pathname === '/api/google/status') return send(res, 200, googleRatings.status(), { 'Cache-Control': 'private, max-age=300' });
    if (m === 'GET' && pathname === '/api/google/rating') {
      if (!googleRatings.enabled) return send(res, 200, { enabled: false }, { 'Cache-Control': 'no-store' });
      const venue = (url.searchParams.get('venue') ?? '').trim();
      if (!/^[a-z0-9][a-z0-9-]{2,80}$/.test(venue)) throw new HttpError(400, 'bad_request');
      limit(googleIp, 'g:' + ip);
      return send(res, 200, await googleRatings.rating(venue), { 'Cache-Control': 'no-store' });
    }

    if (m === 'GET' && pathname === '/api/areas') {
      const { catalog: verified, stale } = await catalog();
      // locate: konumdan mahalle bulma açık mı (arayüz izin metnini buna göre gösterir)
      return send(res, 200, { areas: verified.areas(), basis: 'official_mahalle_list', locate: locator.provider, dataSource, stale }, { 'Cache-Control': 'private, max-age=300', ...srcHeaders(stale) });
    }

    // M15: yaklaşık konum → resmî mahalle. POST: koordinat adres çubuğuna/sorgu dizgisine yazılmaz. Konum kaydedilmez, günlüğe yazılmaz.
    if (m === 'POST' && pathname === '/api/areas/locate') {
      limit(locateIp, ip);
      const b = await readJson(req, 200);
      const out = await locator.locate(b.lat, b.lon);
      if (!out) throw new HttpError(400, 'invalid_query');
      return send(res, 200, out, { 'Cache-Control': 'no-store' });
    }

    if (m === 'GET' && pathname === '/api/delivery') {
      const out = await delivery.get();
      return send(res, 200, out, { 'Cache-Control': 'private, max-age=120', 'X-Neysek-Delivery-Source': out.source, ...(out.stale ? { 'X-Neysek-Stale': '1' } : {}) });
    }

    if (m === 'GET' && pathname === '/api/catalog') {
      const { catalog: verified, stale } = await catalog();
      return send(
        res,
        200,
        { generatedAt: verified.generatedAt, entries: verified.catalog({ includeEstimated: true }), allergenNotice: AI_ALLERGEN_POLICY, dataSource, stale },
        { 'Cache-Control': 'private, max-age=300', ...srcHeaders(stale) },
      );
    }

    const menu = /^\/api\/venues\/([^/]{1,120})\/menu$/.exec(pathname);
    if (m === 'GET' && menu) {
      const id = decodeURIComponent(menu[1]);
      let out = null;
      if (id.startsWith('gustu:')) out = cfg.gustuEnabled ? await gustuProvider.getMenu(id) : null;
      else if (id.startsWith('sb:')) out = await menus.getMenu(id);
      else if (/^bnd-[a-z0-9-]{1,80}$/.test(id)) out = (await catalog()).catalog.menu(id);
      else throw new HttpError(404, 'not_found');
      // Menü yoksa 200 + null: arayüz "Menü bilgisi henüz mevcut değil" gösterir (uydurma yok)
      return send(res, 200, { menu: out, allergenNotice: AI_ALLERGEN_POLICY });
    }

    const one = /^\/api\/venues\/(bnd-[a-z0-9-]{1,80})$/.exec(pathname);
    if (m === 'GET' && one) {
      const { catalog: verified, stale } = await catalog();
      const v = verified.get(one[1], here());
      if (!v) throw new HttpError(404, 'not_found');
      return send(res, 200, { venue: v, dataSource, stale }, srcHeaders(stale));
    }

    if (m === 'GET' && pathname === '/api/assistant/status') return send(res, 200, assistant.status(await quotaKey(req, ip)), { 'Cache-Control': 'no-store' });
    if (m === 'POST' && pathname === '/api/assistant/chat') {
      limit(assistantIp, 'ai:' + ip);
      const key = await quotaKey(req, ip);
      const body = await readJson(req);
      return send(res, 200, await assistant.chat(body, key), { 'Cache-Control': 'no-store' });
    }

    if (await admin.handle(req, res, url)) return;
    if (await reviews.handle(req, res, url)) return;
    if (await account.handle(req, res, url, ip)) return;

    if (m === 'GET' && pathname === '/api/me') {
      const { id, email, roles } = await auth.requireUser(req.headers.authorization);
      return send(res, 200, { user: { id, email, roles } });
    }

    throw new HttpError(404, 'not_found');
  }

  return async (req, res) => {
    const started = now();
    const reqId = randomUUID();
    const ip = clientIp(req);
    let url: URL;
    try {
      url = new URL(req.url ?? '/', 'http://localhost');
    } catch {
      return send(res, 400, { error: 'bad_request' });
    }

    // Güvenlik başlıkları (JSON API; gömülme, MIME tahmini ve önbellek kapalı)
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Request-Id', reqId);

    // CORS: yalnız izin listesindeki kökenler. Origin başlığı olmayan (sunucudan sunucuya) istekler
    // CORS kapsamında değildir; kimlik doğrulama ve sınırlandırma onlara da uygulanır.
    const origin = req.headers.origin;
    // /auth/callback sayfası (bu sunucunun kendi kökeni) yalnız şifre sıfırlama ve oturum kapatma çağırabilir
    const selfCall = origin === `http://${req.headers.host}` && (url.pathname === '/api/auth/reset' || url.pathname === '/api/auth/logout');
    if (origin !== undefined && !selfCall) {
      const ok = cfg.allowedOrigins.includes(origin) || (origin === 'null' && cfg.allowNullOrigin);
      if (!ok) return send(res, 403, { error: 'origin_not_allowed' });
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') {
        return send(res, 204, undefined, {
          'Access-Control-Allow-Methods': 'GET, POST',
          'Access-Control-Allow-Headers': 'Authorization, Content-Type',
          'Access-Control-Max-Age': '600',
        });
      }
    }

    let status = 500;
    try {
      if (req.method === 'GET' && url.pathname === '/auth/callback') {
        account.callbackPage(res);
        log(`GET /auth/callback 200 ${now() - started}ms ${reqId}`); // adres parçası (#…) sunucuya hiç gelmez
        return;
      }
      if (!url.pathname.startsWith('/api/')) throw new HttpError(404, 'not_found');
      limit(general, 'ip:' + ip);
      await route(req, res, url, ip);
      status = res.statusCode;
    } catch (err) {
      if (err instanceof HttpError) {
        status = err.status;
        const ra = (err as HttpError & { retryAfter?: number }).retryAfter;
        send(res, status, { error: err.code }, ra ? { 'Retry-After': String(ra) } : {});
      } else if (err instanceof ProviderNotConfiguredError) {
        status = 503;
        send(res, 503, { error: 'not_configured' });
      } else if (err instanceof UpstreamError) {
        status = err.status;
        send(res, status, { error: err.message });
      } else {
        status = 500;
        // Ham hata mesajı yanıta ve günlüğe yazılmaz (URL/anahtar sızabilir); yalnız türü.
        log(`[err] ${reqId} ${(err as Error)?.name ?? 'Error'}`);
        send(res, 500, { error: 'internal' });
      }
    }
    // Günlükte başlık, gövde, sorgu dizesi ve jeton YOK.
    log(`${req.method} ${url.pathname} ${status} ${now() - started}ms ${reqId}`);
  };
}
