// Aşama 7.2.7 · M10: katalog önbelleği — tekrar eden istekler birleşir; kişiye özel yollar önbelleğe girmez.
import { test } from 'node:test';
import assert from 'node:assert/strict';

(globalThis as { __NEYSEK_RUNTIME__?: { apiUrl?: string } }).__NEYSEK_RUNTIME__ = { apiUrl: 'http://127.0.0.1:9' };
const calls: string[] = [];
let fail = false;
globalThis.fetch = (async (url: string, init?: RequestInit) => {
  calls.push(`${init?.method ?? 'GET'} ${new URL(url).pathname}${new URL(url).search}`);
  await new Promise((r) => setTimeout(r, 5));
  if (fail) return new Response('{"error":"catalog_unavailable"}', { status: 503 });
  const path = new URL(url).pathname;
  const body = path === '/api/venues' ? { venues: [], total: 0, page: 1, pageSize: 20, hasMore: false } : path.endsWith('/menu') ? { menu: null } : path === '/api/catalog' ? { entries: [] } : { venue: { id: 'x' } };
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
}) as typeof fetch;

const { api, clearApiCache, isApiCached } = await import('../src/data/providers/api');

test('önbellek: aynı katalog isteği eşzamanlı ve art arda yalnız BİR kez ağa çıkar', async () => {
  clearApiCache();
  calls.length = 0;
  await Promise.all([api.venue('bnd-palas-kahve'), api.venue('bnd-palas-kahve'), api.menu('bnd-palas-kahve')]);
  await api.venue('bnd-palas-kahve');
  await api.menu('bnd-palas-kahve');
  assert.deepEqual(calls.sort(), ['GET /api/venues/bnd-palas-kahve', 'GET /api/venues/bnd-palas-kahve/menu']);
  assert.equal(isApiCached('/api/venues/bnd-palas-kahve/menu'), true);
});

test('önbellek: farklı sorgu (kategori, arama, konum) ayrı tutulur', async () => {
  clearApiCache();
  calls.length = 0;
  await api.venues({ category: 'cafe' });
  await api.venues({ category: 'restaurant' });
  await api.venues({ category: 'cafe' });
  assert.equal(calls.length, 2);
});

test('önbellek: hata yanıtı tutulmaz; sonraki deneme ağa yeniden çıkar (sonsuz hata durumu oluşmaz)', async () => {
  clearApiCache();
  calls.length = 0;
  fail = true;
  await assert.rejects(api.venue('bnd-x'));
  fail = false;
  await api.venue('bnd-x');
  assert.equal(calls.length, 2);
});

test('önbellek: iptal edilen çağrı paylaşılan isteği düşürmez; diğer bekleyen yanıtı alır', async () => {
  clearApiCache();
  calls.length = 0;
  const ac = new AbortController();
  const a = api.venue('bnd-y', null, ac.signal);
  const b = api.venue('bnd-y');
  ac.abort();
  await assert.rejects(a, { name: 'AbortError' });
  assert.ok(await b);
  assert.equal(calls.length, 1);
});

test('önbellek: yalnız herkese açık katalog yolları; hesap, değerlendirme ve asistan yolları eşleşmez', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/data/providers/api.ts', import.meta.url), 'utf8');
  const re = new RegExp(/const CACHEABLE = \/(.+)\/;/.exec(src)![1]);
  for (const ok of ['/api/venues', '/api/venues?category=cafe', '/api/venues/bnd-a', '/api/venues/bnd-a/menu', '/api/catalog']) assert.ok(re.test(ok), ok);
  for (const no of ['/api/account/data', '/api/me', '/api/reviews/mine', '/api/venues/bnd-a/reviews', '/api/assistant/status', '/api/auth/login', '/api/admin/status']) assert.ok(!re.test(no), no);
});
