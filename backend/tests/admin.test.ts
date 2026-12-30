/**
 * Aşama 6.3 · Yönetim API'si (sunucu katmanı). Supabase taklit edilir: her isteğin hangi jetonla gittiği kaydedilir.
 * Veritabanı katmanındaki yetki (RLS, tetikleyiciler, işlem geçmişi) supabase/tests/50_admin.sql ile ayrıca sınanır.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type IncomingMessage } from 'node:http';
import { HttpError, type AuthUser } from '../src/auth.ts';
import { createAdmin } from '../src/admin.ts';
import { createRateLimiter } from '../src/rateLimit.ts';
import { webpInfo } from '../src/webp.ts';
import { rowsDigest, validateRows } from '../../ai-app/src/lib/menuImport.ts';

const USERS: Record<string, AuthUser> = {
  'tok.user.x': { id: 'u-1', email: 'kullanici@ornek.test', roles: [], nameHint: null },
  'tok.meta.x': { id: 'u-2', email: 'meta@ornek.test', roles: [], nameHint: 'admin' }, // user_metadata'da "admin" yazsa bile rol değildir
  'tok.editor.x': { id: 'e-1', email: 'editor@ornek.test', roles: ['editor'], nameHint: null },
  'tok.admin.x': { id: 'a-1', email: 'admin@ornek.test', roles: ['admin'], nameHint: null },
};
const auth = {
  async requireUser(h?: string) {
    const t = /^Bearer (.+)$/.exec(h ?? '')?.[1];
    const u = t ? USERS[t] : undefined;
    if (!u) throw new HttpError(401, 'unauthorized');
    return u;
  },
} as never;

interface Call { path: string; method: string; token?: string; body?: unknown }
function fakeSb(reply: (c: Call) => { status?: number; body?: unknown; headers?: Record<string, string> } = () => ({ body: [] })) {
  const calls: Call[] = [];
  const uploads: { path: string; token: string; bytes: number }[] = [];
  const sb = {
    async restRaw(path: string, o: { method?: string; userToken?: string; body?: unknown } = {}) {
      const c = { path, method: o.method ?? 'GET', token: o.userToken, body: o.body };
      calls.push(c);
      const r = reply(c);
      return new Response(r.body === undefined ? '' : JSON.stringify(r.body), { status: r.status ?? 200, headers: r.headers });
    },
    async rest<T>(path: string) {
      calls.push({ path, method: 'GET' });
      return reply({ path, method: 'GET' }).body as T;
    },
    async storageUpload(_b: string, path: string, bytes: Uint8Array, _t: string, token: string) {
      uploads.push({ path, token, bytes: bytes.length });
      return new Response('{}', { status: 200 });
    },
    storagePublicUrl: (b: string, p: string) => `https://depo.ornek.test/${b}/${p}`,
    async storagePublic() {
      return new Response(webp(120, 80), { status: 200 });
    },
  };
  return { sb: sb as never, calls, uploads };
}

async function serve(sb: never) {
  let changed = 0;
  const admin = createAdmin({
    sb,
    auth,
    now: () => Date.parse('2026-11-28T09:00:00Z'),
    log: () => {},
    send: (res, status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(body === undefined ? '' : JSON.stringify(body));
    },
    readJson: async (req: IncomingMessage) => {
      let s = '';
      for await (const ch of req) s += ch;
      return s ? JSON.parse(s) : {};
    },
    limit: () => {},
    writes: createRateLimiter(1000, 60_000, Date.now),
    onCatalogChange: () => changed++,
  });
  const srv = createServer((req, res) => {
    admin
      .handle(req, res, new URL(req.url!, 'http://x'))
      .then((done) => {
        if (!done) res.writeHead(404).end();
      })
      .catch((e) => {
        res.writeHead(e instanceof HttpError ? e.status : 500, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: e.code ?? 'internal' }));
      });
  });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
  const base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
  const call = async (path: string, token?: string, body?: unknown) => {
    const r = await fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = (r.headers.get('content-type') ?? '').includes('json') ? await r.text() : '';
    return { status: r.status, body: text ? JSON.parse(text) : null, headers: r.headers };
  };
  return { call, close: () => srv.close(), changed: () => changed };
}

/** Geçerli küçük bir WebP (VP8X başlığı) */
function webp(w: number, h: number, extra = 0): Uint8Array {
  const b = new Uint8Array(30 + extra);
  const put = (o: number, s: string) => [...s].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
  put(0, 'RIFF');
  new DataView(b.buffer).setUint32(4, b.length - 8, true);
  put(8, 'WEBP');
  put(12, 'VP8X');
  new DataView(b.buffer).setUint32(16, 10, true);
  const u24 = (o: number, v: number) => ((b[o] = v & 255), (b[o + 1] = (v >> 8) & 255), (b[o + 2] = (v >> 16) & 255));
  u24(24, w - 1);
  u24(27, h - 1);
  return b;
}
const B64 = (u: Uint8Array) => Buffer.from(u).toString('base64');
const BRANCH = '21000000-0000-0000-0000-000000000001';
const DISH = '31000000-0000-0000-0000-000000000001';
const SOURCE = '41000000-0000-0000-0000-000000000001';

test('yetki: oturumsuz 401; normal kullanıcı ve user_metadata "admin" 403; editör katalogda, yalnız admin kullanıcı/işlem geçmişinde', async () => {
  const { sb, calls } = fakeSb(() => ({ body: [], headers: { 'Content-Range': '0-0/0' } }));
  const s = await serve(sb);
  try {
    assert.equal((await s.call('/api/admin/overview')).status, 401);
    assert.equal((await s.call('/api/admin/overview', 'tok.user.x')).status, 403);
    assert.equal((await s.call('/api/admin/overview', 'tok.meta.x')).status, 403);
    assert.equal((await s.call('/api/admin/restaurants', 'tok.user.x', { name: 'X', slug: 'x' })).status, 403);
    assert.equal(calls.length, 0, 'yetkisiz istekte veritabanına hiç gidilmez');
    assert.equal((await s.call('/api/admin/restaurants', 'tok.editor.x')).status, 200);
    assert.equal((await s.call('/api/admin/users', 'tok.editor.x')).status, 403);
    assert.equal((await s.call('/api/admin/audit', 'tok.editor.x')).status, 403);
    assert.equal((await s.call('/api/admin/users', 'tok.admin.x')).status, 200);
    assert.equal((await s.call('/api/admin/audit', 'tok.admin.x')).status, 200);
    const me = await s.call('/api/admin/session', 'tok.editor.x');
    assert.deepEqual(me.body.user.roles, ['editor']);
    // Tüm veritabanı istekleri yöneticinin KENDİ jetonuyla (ayrıcalıklı anahtar yok) → RLS ikinci kez denetler
    assert.ok(calls.length > 0 && calls.every((c) => c.token === 'tok.editor.x' || c.token === 'tok.admin.x'));
  } finally {
    s.close();
  }
});

test('işletme/şube: yeni kayıt her zaman taslak; girdi doğrulama (HTML, adres, koordinat); arşiv gerekçe ister', async () => {
  const { sb, calls } = fakeSb((c) => (c.method === 'POST' ? { status: 201, body: [{ id: BRANCH }] } : { body: [{ id: BRANCH }] }));
  const s = await serve(sb);
  try {
    const ok = await s.call('/api/admin/restaurants', 'tok.editor.x', { name: 'Yeni İşletme', slug: 'yeni-isletme', status: 'published' });
    assert.equal(ok.status, 200);
    const ins = calls.find((c) => c.method === 'POST' && c.path.startsWith('restaurants'));
    assert.equal((ins!.body as { status: string }).status, 'draft', 'doğrulanmamış işletme otomatik yayınlanmaz');
    assert.equal((await s.call('/api/admin/restaurants', 'tok.editor.x', { name: '<b>X</b>', slug: 'x' })).body.error, 'invalid_input');
    assert.equal((await s.call('/api/admin/restaurants', 'tok.editor.x', { name: 'X', slug: 'X Y' })).status, 400);
    assert.equal((await s.call('/api/admin/restaurants', 'tok.editor.x', { name: 'X', slug: 'x', website: 'http://guvensiz.test' })).status, 400);
    const br = await s.call('/api/admin/branches', 'tok.editor.x', { restaurantId: BRANCH, name: 'Şube', category: 'restaurant', slug: 'bnd-yeni', lat: 40.3 });
    assert.match(br.body.message, /Enlem ve boylam birlikte/);
    assert.equal((await s.call('/api/admin/branches', 'tok.editor.x', { restaurantId: BRANCH, name: 'Şube', category: 'bar', slug: 'bnd-yeni' })).status, 400);
    assert.equal((await s.call('/api/admin/status', 'tok.editor.x', { table: 'branches', id: BRANCH, status: 'archived' })).status, 400, 'gerekçesiz arşiv yok');
    const arch = await s.call('/api/admin/status', 'tok.editor.x', { table: 'branches', id: BRANCH, status: 'archived', reason: 'İşletme kapandı' });
    assert.equal(arch.status, 200);
    assert.ok(calls.some((c) => c.path === 'rpc/admin_log_note' && (c.body as { p_reason: string }).p_reason === 'archived: İşletme kapandı'), 'gerekçe işlem geçmişine');
    assert.equal((await s.call('/api/admin/verification', 'tok.editor.x', { branchId: BRANCH, status: 'verified', basis: 'osm_only', checkedAt: '2026-11-27' })).status, 400, 'yalnız OSM ile doğrulandı denemez');
    assert.ok(s.changed() >= 2, 'katalog önbelleği yenilenir');
  } finally {
    s.close();
  }
});

test('veritabanı kural iletileri anlaşılır döner (yayın engeli, yetki)', async () => {
  const { sb } = fakeSb((c) =>
    c.method === 'PATCH'
      ? { status: 400, body: { code: '23514', message: 'Doğrulanmamış şube yayınlanamaz: doğrulanmış kayıt ve en az bir kaynak gerekir.' } }
      : { body: [] },
  );
  const s = await serve(sb);
  try {
    const r = await s.call('/api/admin/status', 'tok.editor.x', { table: 'branches', id: BRANCH, status: 'published', reason: 'Doğrulandı' });
    assert.equal(r.status, 409);
    assert.match(r.body.message, /Doğrulanmamış şube yayınlanamaz/);
  } finally {
    s.close();
  }
});

test('fiyat: yeni fiyat yeni satır (geçmiş korunur); doğrulanmamış kaynaktan gelen fiyat "doğrulandı" sayılmaz; belirsiz ek ücret açıklama ister', async () => {
  let status = 'unconfirmed';
  const { sb, calls } = fakeSb((c) => (c.path.startsWith('menu_sources?id=eq.') ? { body: [{ price_status: status, verified_at: status === 'current' ? '2026-11-27' : null }] } : { status: 201, body: [{ id: SOURCE }] }));
  const s = await serve(sb);
  try {
    const a = await s.call('/api/admin/prices', 'tok.editor.x', { dishId: DISH, sourceId: SOURCE, priceKurus: 12500 });
    assert.equal(a.body.verified, false);
    assert.equal((calls.findLast((c) => c.path === 'dish_prices')!.body as { verified_at: unknown }).verified_at, null);
    status = 'current';
    const b = await s.call('/api/admin/prices', 'tok.editor.x', { dishId: DISH, sourceId: SOURCE, priceKurus: 13000 });
    assert.equal(b.body.verified, true);
    assert.equal(calls.filter((c) => c.path === 'dish_prices' && c.method === 'POST').length, 2, 'güncelleme değil, yeni satır');
    assert.equal(calls.filter((c) => c.path.startsWith('dish_prices') && c.method === 'PATCH').length, 0);
    assert.equal((await s.call('/api/admin/prices', 'tok.editor.x', { dishId: DISH, sourceId: SOURCE, priceKurus: -5 })).status, 400);
    assert.equal((await s.call('/api/admin/prices', 'tok.editor.x', { dishId: DISH, sourceId: SOURCE, priceKurus: 12.5 })).status, 400);
    // "Güncel" fiyat kaynağı doğrulanmadan açılamaz
    assert.equal((await s.call('/api/admin/sources', 'tok.editor.x', { branchId: BRANCH, kind: 'restaurant', url: 'https://ornek.test/menu', title: 'Menü', priceStatus: 'current' })).status, 400);
    // Callia türü belirsiz servis ücreti: açıklamasız kaydedilemez
    const fee = { branchId: BRANCH, sourceId: SOURCE, label: 'Servis ücreti', amountKurus: 6000, per: 'unspecified' };
    assert.equal((await s.call('/api/admin/fees', 'tok.editor.x', fee)).status, 400);
    assert.equal((await s.call('/api/admin/fees', 'tok.editor.x', { ...fee, note: 'Kişi, masa ya da sipariş başına olduğu belirtilmemiş.' })).status, 200);
  } finally {
    s.close();
  }
});

test('toplu aktarım: önizleme hatalı/tekrar eden satırları gösterir; onaysız, eski önizlemeyle ya da hatalı satırla uygulanmaz; tek işlemde uygulanır', async () => {
  const existing = [{ name: 'Mercimek Çorbası', description: null, is_available: true, category: { name: 'Çorbalar' }, dish_prices: [{ price_kurus: 4500 }] }];
  const { sb, calls } = fakeSb((c) => (c.path.startsWith('dishes?branch_id') ? { body: existing } : c.path === 'rpc/admin_import_menu' ? { body: { inserted: 1, updated: 0, prices: 2, unchanged: 0 } } : { body: [] }));
  const s = await serve(sb);
  try {
    const rows = [
      { category: 'Çorbalar', name: 'mercimek  ÇORBASI', price: '50,00 ₺' },
      { category: 'Çorbalar', name: 'Ezogelin', price: '45' },
      { category: 'Çorbalar', name: 'Ezogelin', price: '46' },
      { category: '', name: '<script>', price: 'abc' },
    ];
    const pv = await s.call('/api/admin/import/preview', 'tok.editor.x', { branchId: BRANCH, rows });
    assert.equal(pv.status, 200);
    assert.equal(pv.body.summary.errors, 2);
    assert.equal(pv.body.summary.price, 1, 'mevcut ürün (büyük/küçük harf ve boşluk farkıyla) eşleşir: yalnız fiyat değişir');
    assert.equal(pv.body.rows.find((r: { name: string }) => r.name === 'mercimek ÇORBASI').oldPriceKurus, 4500);
    assert.ok(!calls.some((c) => c.path === 'rpc/admin_import_menu'), 'önizleme hiçbir şey yazmaz');
    const src = { kind: 'restaurant', url: 'https://ornek.test/menu', title: 'İşletme menüsü', priceStatus: 'current' };
    assert.equal((await s.call('/api/admin/import/apply', 'tok.editor.x', { branchId: BRANCH, rows, source: src, confirm: true, digest: pv.body.digest })).status, 400, 'hatalı satırla uygulanmaz');
    const good = rows.slice(0, 2);
    const { rows: clean } = validateRows(good);
    assert.equal((await s.call('/api/admin/import/apply', 'tok.editor.x', { branchId: BRANCH, rows: good, source: src, digest: rowsDigest(clean) })).status, 400, 'onaysız uygulanmaz');
    const stale = await s.call('/api/admin/import/apply', 'tok.editor.x', { branchId: BRANCH, rows: good, source: src, confirm: true, digest: 'eski' });
    assert.equal(stale.status, 409);
    const ok = await s.call('/api/admin/import/apply', 'tok.editor.x', { branchId: BRANCH, rows: good, source: src, confirm: true, digest: rowsDigest(clean) });
    assert.equal(ok.status, 200);
    const rpc = calls.filter((c) => c.path === 'rpc/admin_import_menu');
    assert.equal(rpc.length, 1, 'tek veritabanı işlemi');
    assert.equal((rpc[0].body as { p_rows: unknown[] }).p_rows.length, 2);
    assert.equal(rpc[0].token, 'tok.editor.x');
  } finally {
    s.close();
  }
});

test('görsel: yalnız gerçek WebP, 600 KB ve 64–4096 px; gerçek fotoğraf kaynak ister; yükleme yöneticinin jetonuyla; vekil yalnız WebP döner', async () => {
  const { sb, calls, uploads } = fakeSb((c) => (c.path.startsWith('media_assets?id=eq.') ? { body: [{ storage_path: 'covers/x/y.webp' }] } : { status: 201, body: [] }));
  const s = await serve(sb);
  try {
    const base = { kind: 'cover', branchId: BRANCH, license: 'NEYSEK temsili görsel', isRepresentative: true };
    assert.equal((await s.call('/api/admin/media', 'tok.editor.x', { ...base, dataBase64: Buffer.from('\x89PNG....').toString('base64') })).status, 400, 'WebP olmayan dosya');
    assert.equal((await s.call('/api/admin/media', 'tok.editor.x', { ...base, dataBase64: B64(webp(32, 32)) })).status, 400, 'çok küçük');
    assert.equal((await s.call('/api/admin/media', 'tok.editor.x', { ...base, dataBase64: B64(webp(800, 600, 600_001)) })).status, 400, '600 KB üstü');
    assert.equal((await s.call('/api/admin/media', 'tok.editor.x', { ...base, isRepresentative: false, dataBase64: B64(webp(800, 600)) })).status, 400, 'gerçek fotoğraf kaynaksız');
    assert.equal((await s.call('/api/admin/media', 'tok.user.x', { ...base, dataBase64: B64(webp(800, 600)) })).status, 403);
    const ok = await s.call('/api/admin/media', 'tok.editor.x', { ...base, dataBase64: B64(webp(800, 600)) });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.match(ok.body.url, /^\/api\/media\/[0-9a-f-]{36}$/, 'istemciye depolama adresi verilmez');
    assert.equal(uploads[0].token, 'tok.editor.x');
    assert.match(uploads[0].path, /^covers\/21000000-0000-0000-0000-000000000001\/[0-9a-f-]{36}\.webp$/);
    const rec = calls.find((c) => c.path === 'media_assets' && c.method === 'POST')!.body as Record<string, unknown>;
    assert.deepEqual([rec.mime, rec.width, rec.height, rec.is_representative], ['image/webp', 800, 600, true]);
    // Herkese açık görsel vekili: depolama adresi gizli, yalnız WebP
    const id = ok.body.url.split('/').pop();
    const img = await s.call(`/api/media/${id}`);
    assert.equal(img.status, 200);
    assert.equal(img.headers.get('content-type'), 'image/webp');
  } finally {
    s.close();
  }
  assert.equal(webpInfo(webp(120, 80))?.width, 120);
  assert.equal(webpInfo(new Uint8Array([...webp(120, 80)].slice(0, 29))), null);
});

test('moderasyon: gerekçe zorunlu; yalnız gerçek (sentetik olmayan) değerlendirmeler; bildirim sonucu kaydedilir', async () => {
  const { sb, calls } = fakeSb((c) => (c.method === 'PATCH' ? { body: [{ id: DISH }] } : { body: [], headers: { 'Content-Range': '0-0/0' } }));
  const s = await serve(sb);
  try {
    assert.equal((await s.call('/api/admin/reviews/moderate', 'tok.editor.x', { id: DISH, action: 'hide' })).status, 400);
    const ok = await s.call('/api/admin/reviews/moderate', 'tok.editor.x', { id: DISH, action: 'hide', reason: 'Hakaret içeriyor' });
    assert.equal(ok.status, 200);
    const patch = calls.find((c) => c.method === 'PATCH')!;
    assert.match(patch.path, /is_synthetic=eq\.false/, 'sentetik kayıtlar moderasyonla gerçeğe karışmaz');
    assert.deepEqual(patch.body, { status: 'hidden', hidden_reason: 'Hakaret içeriyor' }, 'puan ve yorum gönderilmez');
    await s.call('/api/admin/reviews', 'tok.editor.x');
    assert.ok(calls.some((c) => c.path.startsWith('ratings?') && c.path.includes('is_synthetic=eq.false') && c.method === 'GET'));
    assert.equal((await s.call('/api/admin/reports/resolve', 'tok.editor.x', { id: DISH, resolution: 'deleted' })).status, 400);
    assert.equal((await s.call('/api/admin/reports/resolve', 'tok.editor.x', { id: DISH, resolution: 'kept' })).status, 200);
  } finally {
    s.close();
  }
});
