/**
 * M49.1 · Sipariş bağlantıları: Supabase'ten okuma, önbellek, kesinti davranışı ve yerel yedek — gerçek Supabase'e BAĞLANMAZ.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createSupabase } from '../src/supabase.ts';
import { createDelivery, loadLocalDelivery } from '../src/delivery.ts';
import { createVerifiedCatalog } from '../src/providers/verified.ts';

const FAKE_URL = 'https://fake-project.example.test';
const FAKE_PUB = 'test-publishable-placeholder';
const cfg = loadConfig({ SUPABASE_URL: FAKE_URL, SUPABASE_PUBLISHABLE_KEY: FAKE_PUB, ALLOWED_ORIGINS: 'http://localhost:5173' });

interface Db {
  platforms: Record<string, unknown>[];
  links: Record<string, unknown>[];
  down: boolean;
  calls: { url: string; headers: Record<string, string> }[];
}
const P = (id: string, over: Record<string, unknown> = {}) => ({ id, name: id.toUpperCase(), kind: 'marketplace', logo_key: null, brand_color: '#123456', web_url: `https://${id}.example/`, allowed_domains: [`${id}.example`], is_active: true, sort_order: 10, ...over });
const L = (slug: string, platform: string, over: Record<string, unknown> = {}) => ({ platform_id: platform, restaurant_url: `https://${platform}.example/${slug}`, branch_verified: true, is_active: true, last_verified_at: '2026-12-26', verification_status: 'verified', branches: { slug }, ...over });
const db = (): Db => ({ platforms: [P('a'), P('b', { sort_order: 20 })], links: [L('bnd-x', 'a'), L('bnd-x', 'b'), L('bnd-y', 'a')], down: false, calls: [] });

function fake(d: Db) {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    d.calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    if (d.down) throw new TypeError('network down');
    // RLS'nin yaptığını taklit eder: ziyaretçi yalnız aktif kayıtları görür
    const active = new Set(d.platforms.filter((p) => p.is_active).map((p) => p.id));
    if (url.includes('/rest/v1/delivery_platforms')) return new Response(JSON.stringify(d.platforms.filter((p) => p.is_active)), { status: 200 });
    if (url.includes('/rest/v1/restaurant_delivery_links')) return new Response(JSON.stringify(d.links.filter((l) => l.is_active && active.has(l.platform_id as string) && !['broken', 'unverified'].includes(l.verification_status as string))), { status: 200 });
    return new Response('[]', { status: 200 });
  }) as typeof fetch;
}
const keys = (p: { links: { restaurantId: string; platformId: string }[] }) => p.links.map((l) => `${l.restaurantId}|${l.platformId}`).sort();

test('M49.1: Supabase satırları uygulama biçimine çevrilir; yalnız publishable anahtar kullanılır', async () => {
  const d = db();
  const out = await createDelivery(createSupabase(cfg.supabase!, fake(d))).get();
  assert.equal(out.source, 'supabase');
  assert.equal(out.stale, false);
  assert.deepEqual(out.platforms.map((p) => p.id), ['a', 'b']);
  assert.deepEqual(keys(out), ['bnd-x|a', 'bnd-x|b', 'bnd-y|a']);
  assert.deepEqual(out.links[0], { restaurantId: 'bnd-x', platformId: 'a', restaurantUrl: 'https://a.example/bnd-x', deepLink: null, branchVerified: true, isActive: true, lastVerifiedAt: '2026-12-26', verificationStatus: 'verified' });
  assert.equal(d.calls.length, 2);
  for (const c of d.calls) {
    assert.equal(c.headers.apikey, FAKE_PUB);
    assert.equal(c.headers.Authorization, undefined, 'ziyaretçi olarak okunur (RLS geçerli)');
  }
});

test('M49.1: 5 dk önbellek; süre dolunca güncellenen ve pasifleştirilen kayıtlar yansır', async () => {
  const d = db();
  let t = 1_000_000;
  const svc = createDelivery(createSupabase(cfg.supabase!, fake(d)), { now: () => t });
  await svc.get();
  await svc.get();
  assert.equal(d.calls.length, 2, 'önbellek süresinde tekrar sorgu yok');
  // Yönetici bir bağlantının adresini günceller, birini pasifleştirir
  d.links[0].restaurant_url = 'https://a.example/yeni';
  d.links[1].is_active = false;
  t += 5 * 60_000 + 1;
  const out = await svc.get();
  assert.equal(out.links.find((l) => l.restaurantId === 'bnd-x' && l.platformId === 'a')!.restaurantUrl, 'https://a.example/yeni');
  assert.deepEqual(keys(out), ['bnd-x|a', 'bnd-y|a']);
  // Platform pasifleşince bağlantıları da gelmez
  d.platforms[0].is_active = false;
  svc.invalidate();
  const out2 = await svc.get();
  assert.deepEqual(out2.platforms.map((p) => p.id), ['b']);
  assert.deepEqual(keys(out2), []);
});

test('M49.1: kesintide SON BAŞARILI veri döner (stale); pasifleştirilen bağlantı yerel dosyadan geri GELMEZ', async () => {
  const d = db();
  let t = 1_000_000;
  const local = { platforms: [], links: [] };
  const svc = createDelivery(createSupabase(cfg.supabase!, fake(d)), { now: () => t, local });
  d.links[2].is_active = false; // bnd-y|a pasif
  const ok = await svc.get();
  assert.deepEqual(keys(ok), ['bnd-x|a', 'bnd-x|b']);
  d.down = true;
  t += 10 * 60_000;
  const out = await svc.get();
  assert.equal(out.stale, true);
  assert.equal(out.source, 'supabase');
  assert.deepEqual(keys(out), ['bnd-x|a', 'bnd-x|b']);
  assert.equal(svc.lastError() !== null, true);
  // Bağlantı geri gelince güncel veri
  d.down = false;
  assert.equal((await svc.get()).stale, false);
});

test('M49.1: yeniden başlatma + kesinti → diskteki son başarılı yanıt; hiç başarılı okuma yoksa yerel dosya', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'neysek-delivery-'));
  try {
    const file = join(dir, 'delivery.json');
    const d = db();
    d.links[2].is_active = false;
    await createDelivery(createSupabase(cfg.supabase!, fake(d)), { cacheFile: file }).get();
    assert.doesNotMatch(readFileSync(file, 'utf8'), /apikey|publishable|fake-project/);
    d.down = true;
    // Yeni süreç (bellek boş): disk kopyası kullanılır, yerel dosya DEĞİL
    const again = await createDelivery(createSupabase(cfg.supabase!, fake(d)), { cacheFile: file, local: { platforms: [], links: [] } }).get();
    assert.equal(again.source, 'cache');
    assert.equal(again.stale, true);
    assert.deepEqual(keys(again), ['bnd-x|a', 'bnd-x|b']);
    // Hiç başarılı okuma yok ve disk kopyası yok → yerel dosya
    const first = await createDelivery(createSupabase(cfg.supabase!, fake(d)), { cacheFile: join(dir, 'yok.json') }).get();
    assert.equal(first.source, 'local');
    assert.ok(first.platforms.length >= 4);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('M49.1: Supabase yapılandırılmadıysa yerel dosya; yönetici notları istemciye gitmez', async () => {
  const out = await createDelivery(null).get();
  assert.equal(out.source, 'local');
  assert.equal(out.fetchedAt, null);
  assert.ok(out.links.length >= 10);
  assert.doesNotMatch(JSON.stringify(out), /"note"/);
  assert.deepEqual(loadLocalDelivery().platforms.map((p) => p.id).sort(), out.platforms.map((p) => p.id).sort());
});

test('M49.1: bozuk satırlar (şubesiz, bilinmeyen platform, https olmayan adres, mükerrer) güvenle ayıklanır', async () => {
  const d = db();
  d.links.push(L('bnd-z', 'yok'), { ...L('bnd-q', 'a'), branches: null }, L('bnd-x', 'a'), L('bnd-w', 'a', { restaurant_url: 'http://a.example/w' }), L('bnd-v', 'a', { verification_status: 'tuhaf' }));
  const out = await createDelivery(createSupabase(cfg.supabase!, fake(d))).get();
  assert.deepEqual(keys(out), ['bnd-v|a', 'bnd-w|a', 'bnd-x|a', 'bnd-x|b', 'bnd-y|a']);
  assert.equal(out.links.find((l) => l.restaurantId === 'bnd-w')!.restaurantUrl, null);
  assert.equal(out.links.find((l) => l.restaurantId === 'bnd-v')!.verificationStatus, 'unverified');
});

test('M49.1: GET /api/delivery — veri, kaynak başlığı; yanıtta anahtar ya da Supabase adresi yok', async () => {
  const d = db();
  const server: Server = createServer(createApp(cfg, { fetchImpl: fake(d), log: () => {}, verified: createVerifiedCatalog(), deliveryTtlMs: 0 }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const res = await fetch(`${base}/api/delivery`, { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-neysek-delivery-source'), 'supabase');
    const text = await res.text();
    assert.doesNotMatch(text, new RegExp(`${FAKE_PUB}|fake-project`));
    assert.equal(JSON.parse(text).platforms.length, 2);
    d.down = true;
    const res2 = await fetch(`${base}/api/delivery`, { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(res2.headers.get('x-neysek-stale'), '1');
    assert.equal(((await res2.json()) as { links: unknown[] }).links.length, 3);
    // Yazma uç noktası yok: istemci bu yoldan hiçbir şeyi değiştiremez
    const post = await fetch(`${base}/api/delivery`, { method: 'POST', headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json' }, body: '{}' });
    assert.ok([404, 405].includes(post.status));
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
});
