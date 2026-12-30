// M27 · Google Maps eşleştirmeleri ve (varsayılan kapalı) puan vekili. Gerçek Google'a bağlanmaz; sahte fetch kullanılır.
// Sahte anahtar kasıtlı olarak gerçek anahtar biçiminde DEĞİLDİR.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFileSync } from 'node:fs';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { confirmedPlaceId, createGoogleRatings, loadGooglePlaces } from '../src/googlePlaces.ts';
import { createVerifiedCatalog, loadVerified } from '../src/providers/verified.ts';
import { isArchivedVenue } from '../src/catalogArchive.ts';

const FAKE_KEY = 'test-google-key-placeholder-000';
const raw = loadVerified();
const catalog = createVerifiedCatalog(raw);
const places = loadGooglePlaces();
const active = raw.venues.map((v) => v.id).filter((id) => !isArchivedVenue(id));

type Call = { url: string; headers: Record<string, string> };
const google = (calls: Call[], body: unknown = { rating: 4.26, userRatingCount: 864, googleMapsUri: 'https://maps.google.com/?cid=123' }, status = 200) =>
  (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), headers: (init?.headers ?? {}) as Record<string, string> });
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;

async function start(env: Record<string, string>, calls: Call[], body?: unknown, status?: number) {
  const cfg = loadConfig({ ALLOWED_ORIGINS: 'http://localhost:5173', ASSISTANT_STATE_FILE: 'memory', RATE_LIMIT_PER_MIN: '500', ...env });
  const logs: string[] = [];
  const server: Server = createServer(createApp(cfg, { googleFetch: google(calls, body, status), log: (...a: unknown[]) => logs.push(JSON.stringify(a)), verified: catalog }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, logs, close: () => new Promise<void>((r) => server.close(() => r())) };
}

test('M27 · eşleştirme dosyası: 20 aktif işletmenin tamamı kayıtlı; yalnız Place ID ve not var, puan/yorum/sayı saklanmıyor', () => {
  assert.deepEqual(Object.keys(places).sort(), [...active].sort());
  const text = readFileSync(new URL('../data/google-places.json', import.meta.url), 'utf8');
  assert.doesNotMatch(text, /"rating"|userRatingCount|"reviews?"|rating_count|"phone/i);
  const ids = new Set<string>();
  for (const [id, p] of Object.entries(places)) {
    assert.deepEqual(Object.keys(p).sort(), ['note', 'placeId', 'status'], id);
    if (p.status === 'confirmed') {
      assert.match(p.placeId ?? '', /^ChIJ[A-Za-z0-9_-]{20,}$/, id);
      assert.ok(!ids.has(p.placeId!), `${id}: aynı Place ID iki işletmede`);
      ids.add(p.placeId!);
    } else assert.equal(p.placeId, null, `${id}: teyitsiz işletmede Place ID tutulmaz`);
  }
  assert.equal(ids.size, 16);
});

test('M27 · yanlış şube engeli: teyitsiz işletme için Place ID dönmez; Maps bağlantısı yalnız teyitli şubede Place ID taşır ve anahtar içermez', () => {
  for (const id of ['bnd-liman-avm-terra-pizza', 'bnd-liman-avm-tatlises-cigkofte', 'bnd-snack-rice-foods', 'bnd-green-cafe']) {
    assert.equal(confirmedPlaceId(id), null);
    const url = catalog.get(id)!.mapsUrl!;
    assert.match(url, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    assert.doesNotMatch(url, /query_place_id|key=/);
  }
  assert.equal(confirmedPlaceId('bnd-yok'), null);
  // Mado: Liman AVM şubesinin kaydı (Paşakent şubesi değil); Komagene: Haydar Çavuş kaydı
  for (const id of ['bnd-liman-avm-mado', 'bnd-komagene-haydar-cavus', 'bnd-palas-kahve']) {
    const url = catalog.get(id)!.mapsUrl!;
    assert.ok(url.endsWith(`&query_place_id=${places[id].placeId}`), id);
    assert.doesNotMatch(url, /key=/);
  }
});

test('M27 · varsayılan KAPALI: anahtar ya da GOOGLE_RATINGS=on yoksa dış çağrı yapılmaz', async () => {
  for (const env of [{}, { GOOGLE_RATINGS: 'on' }, { GOOGLE_MAPS_API_KEY: FAKE_KEY }, { GOOGLE_RATINGS: 'off', GOOGLE_MAPS_API_KEY: FAKE_KEY }] as Record<string, string>[]) {
    const calls: Call[] = [];
    const s = await start(env, calls);
    try {
      assert.deepEqual(await (await fetch(`${s.base}/api/google/status`)).json(), { enabled: false });
      const r = await fetch(`${s.base}/api/google/rating?venue=bnd-palas-kahve`);
      assert.equal(r.status, 200);
      assert.deepEqual(await r.json(), { enabled: false });
      assert.equal(calls.length, 0, 'kapalıyken Google çağrılmaz');
    } finally {
      await s.close();
    }
  }
});

test('M27 · açıkken: yalnız rating + userRatingCount + googleMapsUri istenir; anahtar yanıta, adrese ve günlüğe sızmaz; yanıt saklanmaz', async () => {
  const calls: Call[] = [];
  const s = await start({ GOOGLE_RATINGS: 'on', GOOGLE_MAPS_API_KEY: FAKE_KEY }, calls);
  try {
    assert.deepEqual(await (await fetch(`${s.base}/api/google/status`)).json(), { enabled: true });
    const r = await fetch(`${s.base}/api/google/rating?venue=bnd-liman-avm-burger-king`);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    const text = await r.text();
    assert.deepEqual(JSON.parse(text), { enabled: true, available: true, rating: 4.3, count: 864, mapsUri: 'https://maps.google.com/?cid=123', attribution: 'Google Maps' });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `https://places.googleapis.com/v1/places/${places['bnd-liman-avm-burger-king'].placeId}`);
    assert.equal(calls[0].headers['X-Goog-FieldMask'], 'rating,userRatingCount,googleMapsUri');
    assert.equal(calls[0].headers['X-Goog-Api-Key'], FAKE_KEY);
    assert.ok(!calls[0].url.includes(FAKE_KEY) && !text.includes(FAKE_KEY) && !s.logs.join('').includes(FAKE_KEY));
    // Önbellek yok: ikinci istek yeniden Google'a gider (puan sunucuda tutulmaz)
    await fetch(`${s.base}/api/google/rating?venue=bnd-liman-avm-burger-king`);
    assert.equal(calls.length, 2);
    // Teyitsiz şube: Google çağrılmaz, puan dönmez
    assert.deepEqual(await (await fetch(`${s.base}/api/google/rating?venue=bnd-liman-avm-terra-pizza`)).json(), { enabled: true, available: false, reason: 'unverified_place' });
    assert.equal(calls.length, 2);
    assert.equal((await fetch(`${s.base}/api/google/rating?venue=../x`)).status, 400);
  } finally {
    await s.close();
  }
});

test('M27 · günlük tavan aşılınca ve Google hata verince puan uydurulmaz; kaynak bağlantısı yoksa puan gösterilmez', async () => {
  let t = Date.parse('2026-12-15T09:00:00Z');
  const calls: Call[] = [];
  const g = createGoogleRatings({ apiKey: FAKE_KEY, dailyLimit: 2, timeoutMs: 1000 }, { fetchImpl: google(calls), now: () => t });
  assert.equal((await g.rating('bnd-palas-kahve')).enabled && true, true);
  await g.rating('bnd-callia-coffee');
  assert.deepEqual(await g.rating('bnd-neya-street-food'), { enabled: true, available: false, reason: 'daily_limit' });
  assert.equal(calls.length, 2);
  assert.equal(g.usedToday(), 2);
  t += 24 * 3600_000; // ertesi gün sayaç sıfırlanır
  assert.equal((await g.rating('bnd-neya-street-food') as { available: boolean }).available, true);
  const bad = createGoogleRatings({ apiKey: FAKE_KEY, dailyLimit: 5, timeoutMs: 1000 }, { fetchImpl: google([], { error: { message: 'API key not valid: ' + FAKE_KEY } }, 403) });
  assert.deepEqual(await bad.rating('bnd-palas-kahve'), { enabled: true, available: false, reason: 'upstream' });
  const noUri = createGoogleRatings({ apiKey: FAKE_KEY, dailyLimit: 5, timeoutMs: 1000 }, { fetchImpl: google([], { rating: 4.1, userRatingCount: 10 }) });
  assert.deepEqual(await noUri.rating('bnd-palas-kahve'), { enabled: true, available: false, reason: 'no_rating' });
  const noCount = createGoogleRatings({ apiKey: FAKE_KEY, dailyLimit: 5, timeoutMs: 1000 }, { fetchImpl: google([], { googleMapsUri: 'https://maps.google.com/?cid=1' }) });
  assert.deepEqual(await noCount.rating('bnd-palas-kahve'), { enabled: true, available: false, reason: 'no_rating' });
  assert.deepEqual(await createGoogleRatings(null).rating('bnd-palas-kahve'), { enabled: false });
});

test('M27 · SAMPLE_RATINGS=off: örnek puan ve örnek kazanan dönmez; gerçek değerlendirme yoksa kazanan uydurulmaz (varsayılan değişmedi)', async () => {
  const sb = (async (input: string | URL | Request) => {
    const url = String(input);
    return new Response(JSON.stringify(/branch_rating_stats|public_reviews/.test(url) ? [] : {}), { status: 200 });
  }) as typeof fetch;
  const run = async (env: Record<string, string>) => {
    const cfg = loadConfig({ SUPABASE_URL: 'https://fake-project.example.test', SUPABASE_PUBLISHABLE_KEY: 'test-publishable-placeholder', ALLOWED_ORIGINS: 'http://localhost:5173', ASSISTANT_STATE_FILE: 'memory', RATE_LIMIT_PER_MIN: '500', ...env });
    const server: Server = createServer(createApp(cfg, { fetchImpl: sb, log: () => {}, verified: catalog }));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const sum = (await (await fetch(`${base}/api/reviews/summary`)).json()) as { branches: object; samples: object };
      const wk = (await (await fetch(`${base}/api/reviews/weekly`)).json()) as { winner: unknown; sampleWinner: unknown };
      return { samples: Object.keys(sum.samples).length, real: Object.keys(sum.branches).length, winner: wk.winner, sampleWinner: wk.sampleWinner };
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  };
  const on = await run({});
  assert.equal(on.samples, 20);
  assert.equal(on.winner, null);
  assert.ok(on.sampleWinner, 'varsayılan davranış (M07) korunur');
  const off = await run({ SAMPLE_RATINGS: 'off' });
  assert.deepEqual(off, { samples: 0, real: 0, winner: null, sampleWinner: null });
});
