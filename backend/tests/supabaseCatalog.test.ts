/**
 * Supabase katalog kaynağı testleri — gerçek Supabase'e BAĞLANMAZ.
 * Sahte PostgREST, doğrulanmış JSON'dan seed ile AYNI eşlemeyle tablo satırları üretir;
 * böylece "canlı veritabanından okunan katalog = doğrulanmış veri seti" eşdeğerliği sınanır.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createSupabase } from '../src/supabase.ts';
import { createSupabaseCatalog } from '../src/providers/supabaseCatalog.ts';
import { createVerifiedCatalog, type VerifiedFile } from '../src/providers/verified.ts';
import { fakeRest, tables, type Call } from './fixtures/fakeSupabase.ts';

const FAKE_URL = 'https://fake-project.example.test';
const FAKE_PUB = 'test-publishable-placeholder';
const raw = JSON.parse(readFileSync(new URL('../data/verified-bandirma.json', import.meta.url), 'utf8')) as VerifiedFile;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const body = async (r: Response): Promise<any> => r.json();

const sbCfg = loadConfig({ SUPABASE_URL: FAKE_URL, SUPABASE_PUBLISHABLE_KEY: FAKE_PUB, ALLOWED_ORIGINS: 'http://localhost:5173' });

async function start(f: typeof fetch, now?: () => number) {
  const server: Server = createServer(createApp(sbCfg, { fetchImpl: f, log: () => {}, now }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, close: () => new Promise<void>((r) => server.close(() => r())) };
}

test('Supabase katalog = doğrulanmış veri seti (liste, şube, menü, bütçe kataloğu birebir)', async () => {
  const calls: Call[] = [];
  const sb = createSupabase(sbCfg.supabase!, fakeRest(tables(raw.venues), calls));
  const { catalog: live } = await createSupabaseCatalog(sb, { pageSize: 40 }).get(); // küçük sayfa: sayfalama da sınanır
  const json = createVerifiedCatalog(raw);
  const strip = <T>(x: T) => JSON.parse(JSON.stringify(x, (k, v) => (k === 'retrievedAt' && typeof v === 'string' && v.length > 10 ? undefined : v)));
  for (const groupBrands of [true, false]) {
    const a = live.list({ pageSize: 30, groupBrands }), b = json.list({ pageSize: 30, groupBrands });
    assert.deepEqual(a.venues.map((v) => v.id), b.venues.map((v) => v.id));
    assert.deepEqual(strip(a.venues), strip(b.venues));
  }
  for (const v of raw.venues) {
    assert.deepEqual(live.get(v.id), json.get(v.id), `şube ${v.id}`);
    assert.deepEqual(live.menu(v.id), json.menu(v.id), `menü ${v.id}`);
  }
  assert.deepEqual(live.catalog(), json.catalog());
  // sayfalama gerçekten kullanıldı (ürün tablosu 40'tan büyük)
  assert.ok(calls.filter((c) => c.url.startsWith('/rest/v1/dishes')).length > 1);
});

test('kurallar canlı kaynakta da korunur: Kent tek kart/iki şube, teyitsiz fiyat bütçede yok, Callia ücreti belirsiz', async () => {
  const sb = createSupabase(sbCfg.supabase!, fakeRest(tables(raw.venues), []));
  // Motor kuralı (marka/şube, teyitsiz fiyat) Kent örneğiyle; arşivden bağımsız
  const { catalog: live } = await createSupabaseCatalog(sb, { archived: () => false }).get();
  const kent = live.list({ pageSize: 30 }).venues.filter((v) => v.brandId === 'kent-lokantasi');
  assert.equal(kent.length, 1);
  assert.equal(kent[0].branchCount, 2);
  assert.equal(live.get('bnd-kent-lokantasi-hal')!.branches!.length, 2);
  assert.equal(live.menu('bnd-kent-lokantasi-hal')!.priceStatus, 'unconfirmed');
  const ids = live.catalog().map((e) => e.venue.id);
  assert.ok(!ids.some((i) => i.startsWith('bnd-kent-lokantasi')), 'teyitsiz fiyat bütçe kataloğuna girmemeli');
  assert.deepEqual(ids.sort(), ['bnd-callia-coffee', 'bnd-palas-kahve']);
  const fee = live.menu('bnd-callia-coffee')!.fees!;
  assert.equal(fee.length, 1);
  assert.equal(fee[0].per, 'unspecified');
  assert.equal(fee[0].amount, 6000);
});

test('API: kaynak Supabase; yerel JSON ile KARIŞMAZ; yalnız ziyaretçi anahtarıyla GET', async () => {
  const calls: Call[] = [];
  const only = raw.venues.filter((v) => v.id === 'bnd-palas-kahve'); // veritabanında yalnız 1 şube varmış gibi
  const s = await start(fakeRest(tables(only), calls));
  try {
    const h = await body(await fetch(`${s.base}/api/health`));
    assert.equal(h.dataSource, 'supabase');
    const r = await fetch(`${s.base}/api/venues?pageSize=30`);
    assert.equal(r.headers.get('x-neysek-data-source'), 'supabase');
    const page = await body(r);
    assert.equal(page.total, 1, 'JSON verisi eklenmemeli');
    assert.equal(page.venues[0].id, 'bnd-palas-kahve');
    assert.equal(page.dataSource, 'supabase');
    assert.equal((await fetch(`${s.base}/api/venues/bnd-callia-coffee`)).status, 404); // JSON'da var, DB'de yok → 404
    const cat = await body(await fetch(`${s.base}/api/catalog`));
    assert.deepEqual(cat.entries.map((e: { venue: { id: string } }) => e.venue.id), ['bnd-palas-kahve']);
    assert.ok(calls.length > 0);
    for (const c of calls) {
      assert.equal(c.method, 'GET');
      assert.equal(c.headers.apikey, FAKE_PUB);
      assert.ok(!('Authorization' in c.headers), 'ziyaretçi okumasında Authorization gönderilmez');
    }
  } finally {
    await s.close();
  }
});

test('Supabase kapalıysa: önbellek yoksa 503 catalog_unavailable (JSON yedeği YOK); varsa son canlı veri (stale)', async () => {
  const state = { down: true };
  let t = 1_000_000;
  const s = await start(fakeRest(tables(raw.venues), [], state), () => t);
  try {
    for (const path of ['/api/venues', '/api/catalog', '/api/venues/bnd-palas-kahve', '/api/venues/bnd-palas-kahve/menu']) {
      const r = await fetch(s.base + path);
      assert.equal(r.status, 503, path);
      assert.deepEqual(await body(r), { error: 'catalog_unavailable' });
    }
    assert.equal((await body(await fetch(`${s.base}/api/health`))).catalog, 'error');
    state.down = false;
    const ok = await fetch(`${s.base}/api/venues`);
    assert.equal(ok.status, 200);
    assert.equal((await body(ok)).stale, false);
    state.down = true;
    t += 10 * 60_000; // önbellek süresi doldu, yenileme başarısız
    const st = await fetch(`${s.base}/api/venues`);
    assert.equal(st.status, 200);
    assert.equal(st.headers.get('x-neysek-stale'), '1');
    assert.equal((await body(st)).stale, true);
  } finally {
    await s.close();
  }
});

test('önbellek: süre dolmadan tekrar sorgu atılmaz', async () => {
  const calls: Call[] = [];
  let t = 0;
  const sb = createSupabase(sbCfg.supabase!, fakeRest(tables(raw.venues), calls));
  const c = createSupabaseCatalog(sb, { now: () => t });
  await Promise.all([c.get(), c.get(), c.get()]);
  const first = calls.length;
  t += 60_000;
  await c.get();
  assert.equal(calls.length, first);
  t += 5 * 60_000;
  await c.get();
  assert.ok(calls.length > first);
});

test('Aşama 7.2.4.2: canlı kaynakta da arşivlenen şube (Kent Lokantası) listede, detayda, menüde ve bütçe kataloğunda yok', async () => {
  const sb = createSupabase(sbCfg.supabase!, fakeRest(tables(raw.venues), []));
  const { catalog: live } = await createSupabaseCatalog(sb).get();
  const ids = live.list({ pageSize: 30, groupBrands: false }).venues.map((v) => v.id);
  assert.equal(ids.length, 20);
  for (const id of ['bnd-kent-lokantasi-kurtulus', 'bnd-kent-lokantasi-hal']) {
    assert.ok(!ids.includes(id));
    assert.equal(live.get(id), null);
    assert.equal(live.menu(id), null);
  }
  assert.ok(live.catalog().every((e) => !e.venue.id.startsWith('bnd-kent')));
  assert.equal(live.list({ pageSize: 30, q: 'kent' }).venues.length, 0);
});
