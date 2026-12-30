/**
 * Backend güvenlik testleri — gerçek Supabase'e bağlanmaz; sahte fetch kullanılır.
 * Sahte değerler kasıtlı olarak gerçek anahtar biçiminde DEĞİLDİR.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.ts';
import { loadConfig, type Config } from '../src/config.ts';
import { createRateLimiter } from '../src/rateLimit.ts';
import { requireRole, bearerToken, type AuthUser } from '../src/auth.ts';
import { createVerifiedCatalog } from '../src/providers/verified.ts';
import { readFileSync } from 'node:fs';

const FAKE_URL = 'https://fake-project.example.test';
const FAKE_PUB = 'test-publishable-placeholder';
const FAKE_SECRET = 'test-secret-placeholder';
const TOKEN = 'aaa.bbb.ccc';

function cfg(over: Partial<Config> = {}, env: Record<string, string> = {}): Config {
  return {
    ...loadConfig({
      SUPABASE_URL: FAKE_URL,
      SUPABASE_PUBLISHABLE_KEY: FAKE_PUB,
      SUPABASE_SECRET_KEY: FAKE_SECRET,
      ALLOWED_ORIGINS: 'http://localhost:5173',
      ...env,
    }),
    ...over,
  };
}

type Call = { url: string; headers: Record<string, string>; body?: string };
function fakeFetch(calls: Call[], respond: (url: string) => { status: number; json?: unknown }) {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string>, body: init?.body as string | undefined });
    const r = respond(url);
    return new Response(r.json === undefined ? null : JSON.stringify(r.json), { status: r.status });
  }) as typeof fetch;
}

async function start(c: Config, f: typeof fetch, logs: string[] = [], verified?: ReturnType<typeof createVerifiedCatalog>) {
  const server: Server = createServer(createApp(c, { fetchImpl: f, log: (l) => logs.push(l), ...(verified ? { verified } : {}) }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, close: () => new Promise<void>((r) => server.close(() => r())) };
}

const userResp = (url: string) =>
  url.endsWith('/auth/v1/user')
    ? { status: 200, json: { id: 'u1', email: 'a@b.co', app_metadata: { roles: ['editor'] }, user_metadata: { roles: ['admin'] } } }
    : { status: 404 };

test('korumalı uç nokta: jetonsuz ve bozuk jetonla 401', async () => {
  const calls: Call[] = [];
  const s = await start(cfg(), fakeFetch(calls, userResp));
  try {
    assert.equal((await fetch(`${s.base}/api/me`)).status, 401);
    assert.equal((await fetch(`${s.base}/api/me`, { headers: { Authorization: 'Bearer not-a-jwt' } })).status, 401);
    assert.equal(calls.length, 0, 'bozuk jeton Supabase’e hiç gönderilmez');
  } finally {
    await s.close();
  }
});

test('geçerli jeton: kullanıcı döner, roller yalnız app_metadata’dan', async () => {
  const calls: Call[] = [];
  const s = await start(cfg(), fakeFetch(calls, userResp));
  try {
    const r = await fetch(`${s.base}/api/me`, { headers: { Authorization: `Bearer ${TOKEN}` } });
    assert.equal(r.status, 200);
    const j = (await r.json()) as { user: AuthUser };
    assert.deepEqual(j.user, { id: 'u1', email: 'a@b.co', roles: ['editor'] });
    // Supabase çağrısı publishable anahtarla ve kullanıcının jetonuyla yapılır; secret anahtar kullanılmaz
    assert.equal(calls[0].headers.apikey, FAKE_PUB);
    assert.equal(calls[0].headers.Authorization, `Bearer ${TOKEN}`);
    // Önbellek: ikinci istek Supabase'e gitmez
    await fetch(`${s.base}/api/me`, { headers: { Authorization: `Bearer ${TOKEN}` } });
    assert.equal(calls.length, 1);
  } finally {
    await s.close();
  }
});

test('yetkilendirme: rol yoksa 403', () => {
  const u: AuthUser = { id: 'u1', email: null, roles: ['user'] };
  assert.throws(() => requireRole(u, 'editor'), /forbidden/);
  assert.doesNotThrow(() => requireRole({ ...u, roles: ['editor'] }, 'editor'));
});

test('yanıtlar ve günlükler Supabase URL’sini, anahtarları veya jetonu içermez', async () => {
  const calls: Call[] = [];
  const logs: string[] = [];
  const s = await start(
    cfg(),
    fakeFetch(calls, () => {
      throw new Error(`boom ${FAKE_URL} ${FAKE_SECRET}`);
    }),
    logs,
  );
  try {
    const r1 = await fetch(`${s.base}/api/me`, { headers: { Authorization: `Bearer ${TOKEN}` } });
    const r2 = await fetch(`${s.base}/api/venues/sb%3A11111111-1111-4111-8111-111111111111/menu`);
    const r3 = await fetch(`${s.base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.co', password: 'cokgizlisifre' }),
    });
    const bodies = [await r1.text(), await r2.text(), await r3.text()].join('\n');
    const all = bodies + '\n' + logs.join('\n') + '\n' + [...r1.headers, ...r2.headers, ...r3.headers].join('\n');
    for (const secret of [FAKE_URL, 'fake-project', FAKE_PUB, FAKE_SECRET, TOKEN, 'cokgizlisifre', 'a@b.co']) {
      assert.ok(!all.includes(secret), `sızıntı: ${secret}`);
    }
    assert.ok([502, 503].includes(r1.status) && [502, 503].includes(r2.status) && [502, 503].includes(r3.status));
  } finally {
    await s.close();
  }
});

test('Supabase yapılandırılmadıysa 503 (sunucu çökmez)', async () => {
  const s = await start(cfg({ supabase: null }), fakeFetch([], () => ({ status: 500 })));
  try {
    assert.equal((await fetch(`${s.base}/api/venues`)).status, 200); // doğrulanmış katalog veri tabanına bağlı değil
    assert.equal((await fetch(`${s.base}/api/me`, { headers: { Authorization: `Bearer ${TOKEN}` } })).status, 503);
    assert.equal((await fetch(`${s.base}/api/health`)).status, 200);
  } finally {
    await s.close();
  }
});

test('CORS: izin listesi dışındaki köken 403, "null" köken varsayılan kapalı', async () => {
  const s = await start(cfg(), fakeFetch([], () => ({ status: 200, json: [] })));
  try {
    const bad = await fetch(`${s.base}/api/health`, { headers: { Origin: 'https://kotu.example' } });
    assert.equal(bad.status, 403);
    assert.equal(bad.headers.get('access-control-allow-origin'), null);
    assert.equal((await fetch(`${s.base}/api/health`, { headers: { Origin: 'null' } })).status, 403);
    const ok = await fetch(`${s.base}/api/health`, { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.equal(ok.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(ok.headers.get('cache-control'), 'no-store');
  } finally {
    await s.close();
  }
});

test('istek sınırı: giriş denemeleri IP başına sınırlı (429 + Retry-After)', async () => {
  const s = await start(cfg(), fakeFetch([], () => ({ status: 400, json: {} })));
  try {
    const login = () =>
      fetch(`${s.base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'x@y.co', password: 'yanlis-sifre' }),
      });
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) statuses.push((await login()).status);
    assert.deepEqual(statuses.slice(0, 5), [401, 401, 401, 401, 401]);
    const last = await login();
    assert.equal(last.status, 429);
    assert.ok(Number(last.headers.get('retry-after')) >= 1);
  } finally {
    await s.close();
  }
});

test('kayıt: var olan/yeni e-posta aynı yanıtı alır (hesap tespiti yok)', async () => {
  const s = await start(cfg(), fakeFetch([], () => ({ status: 422, json: { msg: 'User already registered' } })));
  try {
    const r = await fetch(`${s.base}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'var@olan.co', password: 'yeterince-uzun' }),
    });
    assert.equal(r.status, 202);
    assert.ok(!(await r.text()).includes('already'));
  } finally {
    await s.close();
  }
});

test('girdi doğrulama: JSON dışı gövde 415, büyük gövde 413, kısa şifre 400', async () => {
  const s = await start(cfg(), fakeFetch([], () => ({ status: 200, json: {} })));
  try {
    const post = (body: string, type = 'application/json') =>
      fetch(`${s.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': type }, body });
    assert.equal((await post('a=b', 'application/x-www-form-urlencoded')).status, 415);
    assert.equal((await post(JSON.stringify({ x: 'y'.repeat(20000) }))).status, 413);
    assert.equal((await post(JSON.stringify({ email: 'a@b.co', password: 'kisa' }))).status, 400);
  } finally {
    await s.close();
  }
});

test('kayan pencere sınırlayıcı', () => {
  let t = 0;
  const rl = createRateLimiter(2, 1000, () => t);
  assert.ok(rl.hit('k').ok && rl.hit('k').ok);
  assert.equal(rl.hit('k').ok, false);
  t = 1001;
  assert.ok(rl.hit('k').ok);
});

test('bearerToken yalnız JWT biçimini kabul eder', () => {
  assert.equal(bearerToken(`Bearer ${TOKEN}`), TOKEN);
  assert.equal(bearerToken('Basic abc'), null);
  assert.equal(bearerToken(`Bearer ${'a'.repeat(5000)}.b.c`), null);
});

test('arama dizini: /api/venues?group=0 şubeleri tek tek verir (22), varsayılan marka gruplu (21)', async () => {
  // Motor kuralı (çok şubeli marka tek kart) Kent örneğiyle; arşivden bağımsız (arşivli varsayılan aşağıda)
  const s = await start(cfg({ supabase: null }), fakeFetch([], () => ({ status: 500 })), [], createVerifiedCatalog(undefined, { archived: () => false }));
  try {
    const all = (await (await fetch(`${s.base}/api/venues?group=0&pageSize=30`)).json()) as { venues: { id: string; branchCount?: number }[]; total: number };
    const grouped = (await (await fetch(`${s.base}/api/venues?pageSize=30`)).json()) as { total: number };
    assert.equal(all.total, 22);
    assert.equal(grouped.total, 21);
    assert.ok(all.venues.some((v) => v.id === 'bnd-kent-lokantasi-hal') && all.venues.some((v) => v.id === 'bnd-kent-lokantasi-kurtulus'));
    assert.ok(all.venues.every((v) => (v.branchCount ?? 1) === 1));
  } finally {
    await s.close();
  }
});

test('Aşama 7.2.4.2: varsayılan katalogda Kent Lokantası arşivde (20 şube, detay 404); veri dosyası değişmedi', async () => {
  const s = await start(cfg({ supabase: null }), fakeFetch([], () => ({ status: 500 })));
  try {
    const all = (await (await fetch(`${s.base}/api/venues?group=0&pageSize=30`)).json()) as { venues: { id: string }[]; total: number };
    assert.equal(all.total, 20);
    assert.ok(all.venues.every((v) => !v.id.startsWith('bnd-kent')));
    for (const id of ['bnd-kent-lokantasi-kurtulus', 'bnd-kent-lokantasi-hal']) {
      assert.equal((await fetch(`${s.base}/api/venues/${id}`)).status, 404);
      // Menü ucu bilinmeyen şubede mevcut sözleşmeyle 200 + { menu: null } döner (arayüz "menü yok" gösterir)
      assert.equal(((await (await fetch(`${s.base}/api/venues/${id}/menu`)).json()) as { menu: unknown }).menu, null);
    }
    const q = (await (await fetch(`${s.base}/api/venues?q=kent&pageSize=30`)).json()) as { venues: unknown[] };
    assert.equal(q.venues.length, 0);
    const raw = JSON.parse(readFileSync(new URL('../data/verified-bandirma.json', import.meta.url), 'utf8')) as { venues: { id: string }[] };
    assert.equal(raw.venues.length, 22, 'kalıcı silme yok: veri dosyasında 22 şube duruyor');
  } finally {
    await s.close();
  }
});
