/**
 * Aşama 6.1 · Değerlendirme uç noktaları — GERÇEK Supabase'e BAĞLANMAZ (sahte fetch). Tüm değerlendirmeler SENTETİK test verisidir.
 * Veritabanı kuralları (RLS, tek kayıt, gizleme, sentetik ayrımı, enjeksiyon) ayrıca supabase/tests/40_reviews.sql ile sınanır.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createVerifiedCatalog, type VerifiedFile } from '../src/providers/verified.ts';
import { brandSummary, cleanComment, type Summary } from '../src/reviews.ts';

const raw = JSON.parse(readFileSync(new URL('../data/verified-bandirma.json', import.meta.url), 'utf8')) as VerifiedFile;
const FAKE_URL = 'https://fake-project.example.test';
const PUB = 'test-publishable-placeholder';
const TOK = 'tokA.userA.sig';
const USER = '0000000a-0000-4000-8000-00000000000a';
// 26 Kasım 2026 Perşembe 12:00 (TR). Tamamlanan son hafta: 16–22 Kasım.
const NOW = Date.parse('2026-11-26T09:00:00Z');

type Call = { method: string; url: string; headers: Record<string, string>; body: unknown };
interface Fake { calls: Call[]; pub: Record<string, unknown>[]; down?: boolean }
const st = (count: number, avg: number, student: number | null, studentCount: number, slug: string, brand: string) => ({
  rating_count: count, avg_overall: avg, avg_taste: avg, avg_price_value: avg, avg_service: avg, avg_student: student, student_count: studentCount,
  c1: 0, c2: 0, c3: 0, c4: count, c5: 0, branch: { slug, restaurant: { slug: brand } },
});

function fake(f: Fake): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    f.calls.push({ method, url, headers, body });
    if (f.down) throw new TypeError('fetch failed');
    const json = (s: number, j?: unknown) => new Response(j === undefined ? null : JSON.stringify(j), { status: s });
    const path = decodeURIComponent(url.slice(FAKE_URL.length));
    const bearer = headers.Authorization?.replace(/^Bearer /, '');
    if (path === '/auth/v1/user') return bearer === TOK ? json(200, { id: USER, email: 'a@ornek.test', app_metadata: {} }) : json(401, {});
    if (path.startsWith('/rest/v1/branches?select=id&slug=eq.')) return path.includes('bnd-yok') ? json(200, []) : json(200, [{ id: '21000000-0000-4000-8000-0000000000' + (path.includes('hal') ? '02' : '01') }]);
    if (path.startsWith('/rest/v1/branch_rating_stats')) {
      return json(200, [st(4, 4.5, 4.0, 4, 'bnd-kent-lokantasi-kurtulus', 'kent-lokantasi'), st(12, 3.5, 3.0, 10, 'bnd-kent-lokantasi-hal', 'kent-lokantasi'), st(3, 4.0, null, 0, 'bnd-palas-kahve', 'bnd-palas-kahve')]);
    }
    if (path.startsWith('/rest/v1/public_reviews')) {
      if (path.includes('updated_at=gte.')) {
        const from = /updated_at=gte\.([^&]+)/.exec(path)![1];
        const to = /updated_at=lt\.([^&]+)/.exec(path)![1];
        return json(200, f.pub.filter((r) => (r.updated_at as string) >= from && (r.updated_at as string) < to));
      }
      return json(200, f.pub.filter((r) => path.includes(`branch_id=eq.${r.branch_uuid}`)).map(({ branch_uuid, branch, ...r }) => r));
    }
    if (path.startsWith('/rest/v1/ratings') && method === 'GET') {
      if (bearer !== TOK) return json(401, {});
      return json(200, [{ id: 'aaaaaaaa-0000-4000-8000-000000000001', overall: 2, taste: 2, price_value: 2, service: 2, student_friendly: 2, comment: 'Gizlenen yorumum', author_name: 'Ayşe K.', created_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T10:00:00Z', status: 'hidden', branch: { slug: 'bnd-palas-kahve', name: 'Palas Kahve' } }]);
    }
    if (path.startsWith('/rest/v1/')) return bearer === TOK ? json(method === 'DELETE' ? 204 : 201) : json(401, {});
    return json(404, {});
  }) as typeof fetch;
}

async function start(f: Fake) {
  const cfg = loadConfig({ SUPABASE_URL: FAKE_URL, SUPABASE_PUBLISHABLE_KEY: PUB, ALLOWED_ORIGINS: 'http://localhost:5173', ASSISTANT_STATE_FILE: 'memory', RATE_LIMIT_PER_MIN: '500' });
  const server: Server = createServer(createApp(cfg, { fetchImpl: fake(f), now: () => NOW, log: () => {}, verified: createVerifiedCatalog(raw) }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, close: () => new Promise<void>((r) => server.close(() => r())) };
}
const post = (base: string, path: string, body: unknown, token?: string) =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
const pubRow = (n: number, branch: string, at: string, v: number, over: Record<string, unknown> = {}) => ({
  rating_id: `bbbbbbbb-0000-4000-8000-${String(n).padStart(12, '0')}`, overall: v, taste: v, price_value: v, service: v, student_friendly: v,
  comment: n === 1 ? 'Öğrenciye uygun fiyat.' : null, author_name: 'Kullanıcı ' + n, created_at: at, updated_at: at,
  branch: { slug: branch }, branch_uuid: '21000000-0000-4000-8000-000000000001', ...over,
});

test('yorum temizliği: HTML/kod reddedilir, boşluklar sadeleşir, uzunluk sınırlı', () => {
  assert.equal(cleanComment('  çok   güzel\n\n\n\nyemek  '), 'çok güzel\n\nyemek');
  assert.equal(cleanComment('   '), null);
  assert.equal(cleanComment(null), null);
  assert.equal(cleanComment('Fiyat <3 performans'), 'Fiyat <3 performans');
  for (const bad of ['<script>alert(1)</script>', '< img src=x onerror=alert(1)>', '</b>', '<!-- x -->', 'a'.repeat(501), 'ab', 'gizli‮yön']) {
    assert.throws(() => cleanComment(bad), Error, bad.slice(0, 20));
  }
});

test('marka geneli puan: şube ortalamalarının değerlendirme sayısına göre ağırlıklı ortalaması', () => {
  const s = (count: number, overall: number, student: number | null, studentCount: number): Summary => ({
    count, avg: { overall, taste: overall, priceValue: overall, service: overall, studentFriendly: student }, studentCount, dist: [0, 0, 0, count, 0],
  });
  const b = brandSummary([s(4, 4.5, 4.0, 4), s(12, 3.5, 3.0, 10)]);
  assert.equal(b.count, 16);
  assert.equal(b.avg.overall, 3.75); // (4·4,5 + 12·3,5) / 16 — basit ortalama 4,0 OLMAZ
  assert.equal(b.avg.studentFriendly, 3.29); // (4·4 + 10·3) / 14
  assert.deepEqual(b.dist, [0, 0, 0, 16, 0]);
});

test('özet: şubeler AYRI, marka geneli ayrıca; kimlik ya da e-posta yok', async () => {
  const s = await start({ calls: [], pub: [] });
  try {
    const r = await fetch(`${s.base}/api/reviews/summary`);
    assert.equal(r.status, 200);
    const j = (await r.json()) as { branches: Record<string, Summary>; brands: Record<string, Summary & { branches: number }> };
    assert.equal(j.branches['bnd-kent-lokantasi-kurtulus'].avg.overall, 4.5);
    assert.equal(j.branches['bnd-kent-lokantasi-hal'].avg.overall, 3.5);
    assert.equal(j.brands['kent-lokantasi'].avg.overall, 3.75);
    assert.equal(j.brands['kent-lokantasi'].branches, 2);
    assert.equal(j.branches['bnd-palas-kahve'].avg.studentFriendly, null, 'öğrenci dostu verisi yoksa uydurulmaz');
    assert.equal(j.branches['bnd-callia-coffee'], undefined, 'değerlendirmesi olmayan şubeye puan verilmez');
  } finally {
    await s.close();
  }
});

test('haftalık öğrenci dostu: takvim haftası (pazartesi, TR saati), en az 5 farklı kullanıcı, ağırlıklar %40/%30/%20/%10', async () => {
  const inWeek = '2026-11-18T12:00:00.000Z';
  const f: Fake = { calls: [], pub: [] };
  // 4 değerlendirme: eşik altı → kazanan YOK
  f.pub = [1, 2, 3, 4].map((n) => pubRow(n, 'bnd-palas-kahve', inWeek, 5));
  let s = await start(f);
  try {
    const j = (await (await fetch(`${s.base}/api/reviews/weekly`)).json()) as { winner: unknown; week: { start: string; end: string }; rule: { minReviews: number } };
    assert.deepEqual(j.week, { start: '2026-11-16', end: '2026-11-22' });
    assert.equal(j.winner, null, '5 farklı kullanıcı yoksa kazanan uydurulmaz');
    assert.equal(j.rule.minReviews, 5);
    const q = f.calls.find((c) => c.url.includes('public_reviews'))!;
    // Pazartesi 00:00 TR = pazar 21:00 UTC
    assert.match(decodeURIComponent(q.url), /updated_at=gte\.2026-11-15T21:00:00\.000Z&updated_at=lt\.2026-11-22T21:00:00\.000Z/);
  } finally {
    await s.close();
  }
  // 5 farklı kullanıcı + hafta dışı kayıtlar → kazanan, yalnız hafta içi kayıtlarla
  f.pub = [
    ...[1, 2, 3, 4, 5].map((n) => pubRow(n, 'bnd-palas-kahve', inWeek, 4)),
    ...[6, 7, 8, 9, 10, 11].map((n) => pubRow(n, 'bnd-callia-coffee', '2026-11-23T10:00:00.000Z', 5)), // bu hafta: sayılmaz
  ];
  s = await start(f);
  try {
    const j = (await (await fetch(`${s.base}/api/reviews/weekly`)).json()) as { winner: { branchId: string; score: number; count: number; name: string } };
    assert.equal(j.winner.branchId, 'bnd-palas-kahve');
    assert.equal(j.winner.count, 5);
    assert.equal(j.winner.score, 4);
    assert.equal(j.winner.name, 'Palas Kahve');
  } finally {
    await s.close();
  }
});

test('liste: sayfalı (10), sıralama seçenekli; kimlik yok; oturum varsa kendi (gizlenmiş) kaydı ayrı döner', async () => {
  const f: Fake = { calls: [], pub: Array.from({ length: 12 }, (_, i) => pubRow(i + 1, 'bnd-palas-kahve', '2026-11-18T12:00:00.000Z', (i % 5) + 1)) };
  const s = await start(f);
  try {
    const r = await fetch(`${s.base}/api/venues/bnd-palas-kahve/reviews?sort=high&page=1`);
    const j = (await r.json()) as { items: Record<string, unknown>[]; hasMore: boolean; mine: unknown };
    assert.equal(j.items.length, 10);
    assert.equal(j.hasMore, true);
    assert.equal(j.mine, null);
    assert.ok(!JSON.stringify(j).match(/user_id|@|branch_uuid/), 'kimlik/e-posta yok');
    const call = f.calls.find((c) => c.url.includes('public_reviews') && c.url.includes('order='))!;
    assert.match(call.url, /order=overall\.desc,updated_at\.desc,rating_id\.asc&limit=11&offset=0/);
    assert.equal((await fetch(`${s.base}/api/venues/bnd-palas-kahve/reviews?sort=hack`)).status, 400);
    const mine = (await (await fetch(`${s.base}/api/venues/bnd-palas-kahve/reviews`, { headers: { Authorization: `Bearer ${TOK}` } })).json()) as { mine: { hidden: boolean; mine: boolean } };
    assert.deepEqual([mine.mine.hidden, mine.mine.mine], [true, true]);
    assert.equal((await fetch(`${s.base}/api/venues/bnd-palas-kahve/reviews`, { headers: { Authorization: 'Bearer sahte.jeton.imza' } })).status, 401);
  } finally {
    await s.close();
  }
});

test('yazma: oturum gerekli; geçersiz yıldız ve kod içeren yorum Supabase\'e gitmez; kullanıcı jetonu kullanılır, user_id gönderilmez', async () => {
  const f: Fake = { calls: [], pub: [] };
  const s = await start(f);
  const ok = { branchId: 'bnd-palas-kahve', overall: 5, taste: 4, priceValue: 5, service: 4, studentFriendly: 5, comment: 'Uygun fiyat, hızlı servis.' };
  try {
    assert.equal((await post(s.base, '/api/reviews', ok)).status, 401, 'misafir yazamaz');
    assert.equal((await post(s.base, '/api/reviews', ok, 'sahte.kimlik.imza')).status, 401, 'sahte kimlik reddedilir');
    for (const b of [{ ...ok, overall: 0 }, { ...ok, studentFriendly: 6 }, { ...ok, taste: 4.5 }, { ...ok, service: '5' }, { ...ok, comment: '<script>x</script>' }, { ...ok, comment: 'x'.repeat(600) }]) {
      assert.equal((await post(s.base, '/api/reviews', b, TOK)).status, 400, JSON.stringify(b).slice(0, 60));
    }
    assert.equal(f.calls.filter((c) => c.url.includes('/rest/v1/ratings')).length, 0, 'geçersiz istek veritabanına gitmedi');
    assert.equal((await post(s.base, '/api/reviews', { ...ok, branchId: 'bnd-yok' }, TOK)).status, 404);
    assert.equal((await post(s.base, '/api/reviews', { ...ok, user_id: 'baska', userId: 'baska', status: 'visible', isSynthetic: true }, TOK)).status, 204);
    const w = f.calls.find((c) => c.method === 'POST' && c.url.includes('/rest/v1/ratings'))!;
    assert.match(w.url, /on_conflict=branch_id,user_id/, 'şube başına tek kayıt: var olan güncellenir');
    assert.equal(w.headers.Authorization, `Bearer ${TOK}`);
    assert.deepEqual(Object.keys(w.body as object).sort(), ['branch_id', 'comment', 'overall', 'price_value', 'service', 'student_friendly', 'taste']);
    assert.equal((await post(s.base, '/api/reviews/delete', { branchId: 'bnd-palas-kahve' }, TOK)).status, 204);
    const del = f.calls.find((c) => c.method === 'DELETE')!;
    assert.equal(del.headers.Authorization, `Bearer ${TOK}`, 'silme kullanıcının jetonuyla (RLS: yalnız kendi kaydı)');
  } finally {
    await s.close();
  }
});

test('bildirim: geçerli neden ve kimlik zorunlu; otomatik gizleme yok', async () => {
  const f: Fake = { calls: [], pub: [] };
  const s = await start(f);
  try {
    const id = 'bbbbbbbb-0000-4000-8000-000000000001';
    assert.equal((await post(s.base, '/api/reviews/report', { reviewId: id, reason: 'spam' })).status, 401);
    assert.equal((await post(s.base, '/api/reviews/report', { reviewId: 'x', reason: 'spam' }, TOK)).status, 400);
    assert.equal((await post(s.base, '/api/reviews/report', { reviewId: id, reason: 'begenmedim' }, TOK)).status, 400);
    assert.equal((await post(s.base, '/api/reviews/report', { reviewId: id, reason: 'hakaret', note: 'Küfür var' }, TOK)).status, 204);
    const c = f.calls.find((x) => x.url.includes('rating_reports'))!;
    assert.deepEqual(c.body, { rating_id: id, reason: 'hakaret', note: 'Küfür var' });
    assert.ok(!f.calls.some((x) => x.method === 'PATCH' || (x.method === 'DELETE' && x.url.includes('ratings'))), 'bildirim değerlendirmeyi gizlemez/silmez');
  } finally {
    await s.close();
  }
});

test('Supabase kesintisi: özet ve liste 502; sunucu çökmez', async () => {
  const f: Fake = { calls: [], pub: [], down: true };
  const s = await start(f);
  try {
    assert.equal((await fetch(`${s.base}/api/reviews/summary`)).status, 502);
    assert.equal((await fetch(`${s.base}/api/reviews/weekly`)).status, 502);
    assert.equal((await fetch(`${s.base}/api/health`)).status, 200);
  } finally {
    await s.close();
  }
});

test('M37 · ilk 5: gerçek liste yalnız eşiği geçen şubelerle; örnek liste AYRI alanda ve yalnız gerçek liste boşken; arşivli şube girmez', async () => {
  const inWeek = '2026-11-18T12:00:00.000Z';
  const f: Fake = { calls: [], pub: [] };
  // Gerçek değerlendirme yok → gerçek liste boş, örnek liste (en fazla 5, puana göre sıralı, etiketli) dolu
  let s = await start(f);
  try {
    const j = (await (await fetch(`${s.base}/api/reviews/weekly`)).json()) as { winner: unknown; top: unknown[]; sampleTop: { branchId: string; score: number; sample: boolean; name: string }[]; sampleWinner: { branchId: string } };
    assert.equal(j.winner, null);
    assert.deepEqual(j.top, []);
    assert.equal(j.sampleTop.length, 5);
    assert.ok(j.sampleTop.every((r) => r.sample === true && r.name.length > 0 && !r.branchId.includes('kent-lokantasi')));
    assert.ok(j.sampleTop.every((r, i) => i === 0 || j.sampleTop[i - 1].score >= r.score));
    assert.equal(j.sampleTop[0].branchId, j.sampleWinner.branchId);
  } finally {
    await s.close();
  }
  // Gerçek: iki şube eşiği geçer, biri 4 değerlendirmeyle geçemez, arşivli şube (Kent Lokantası) hiç sayılmaz
  let n = 0;
  f.pub = [
    ...[1, 2, 3, 4, 5].map(() => pubRow(++n, 'bnd-palas-kahve', inWeek, 4)),
    ...[1, 2, 3, 4, 5, 6].map(() => pubRow(++n, 'bnd-callia-coffee', inWeek, 5)),
    ...[1, 2, 3, 4].map(() => pubRow(++n, 'bnd-kurtulus-pide', inWeek, 5)),
    ...[1, 2, 3, 4, 5, 6, 7].map(() => pubRow(++n, 'bnd-kent-lokantasi-kurtulus', inWeek, 5)),
  ];
  s = await start(f);
  try {
    const j = (await (await fetch(`${s.base}/api/reviews/weekly`)).json()) as { winner: { branchId: string }; top: { branchId: string; count: number; score: number }[]; sampleTop: unknown[]; sampleWinner: unknown };
    assert.deepEqual(j.top.map((r) => r.branchId), ['bnd-callia-coffee', 'bnd-palas-kahve']);
    assert.equal(j.winner.branchId, 'bnd-callia-coffee');
    assert.deepEqual(j.top.map((r) => r.count), [6, 5]);
    assert.deepEqual(j.sampleTop, [], 'gerçek liste varken örnek liste dönmez (birleşmez)');
    assert.equal(j.sampleWinner, null);
  } finally {
    await s.close();
  }
});
