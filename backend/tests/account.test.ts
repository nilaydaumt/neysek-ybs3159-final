/**
 * Aşama 6 · Hesap ve kişisel veri uç noktaları — GERÇEK Supabase'e BAĞLANMAZ (sahte fetch).
 * Kapsam: kayıt/giriş/doğrulama/şifre sıfırlama/oturum yenileme/çıkış, hesap tespiti engeli, kişisel veri isteklerinin
 * KULLANICI jetonuyla gitmesi (gizli anahtar asla), istemcinin user_id'sinin yok sayılması, izinsiz aktarımın reddi,
 * hesap silmenin şifre doğrulaması, hesap bazlı yapay zekâ kotası, Supabase kesintisi, günlüklerde gizli bilgi olmaması.
 * Veritabanı tarafındaki RLS (başkasının verisi) ayrıca supabase/tests/30_user_accounts.sql ile sınanır.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createVerifiedCatalog, type VerifiedFile } from '../src/providers/verified.ts';

const raw = JSON.parse(readFileSync(new URL('../data/verified-bandirma.json', import.meta.url), 'utf8')) as VerifiedFile;
const FAKE_URL = 'https://fake-project.example.test';
const PUB = 'test-publishable-placeholder';
const SECRET = 'test-secret-placeholder';
const TOK_A = 'tokA.userA.sig';
const TOK_B = 'tokB.userB.sig';
const USERS: Record<string, { id: string; email: string; password: string }> = {
  [TOK_A]: { id: '0000000a-0000-4000-8000-00000000000a', email: 'ayse@ornek.test', password: 'Gizli-sifre-1' },
  [TOK_B]: { id: '0000000b-0000-4000-8000-00000000000b', email: 'bora@ornek.test', password: 'Baska-sifre-2' },
};

type Call = { method: string; url: string; headers: Record<string, string>; body: unknown };
interface Fake {
  calls: Call[];
  down?: boolean;
  unconfirmed?: Set<string>;
}

function fake(f: Fake): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    if (url.includes('generativelanguage.googleapis.com')) {
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ reply: 'Tamam.', picks: [{ id: 'u1', reason: 'a' }] }) }] }, finishReason: 'STOP' }] }), { status: 200 });
    }
    f.calls.push({ method, url, headers, body });
    if (f.down) throw new TypeError('fetch failed');
    const path = url.slice(FAKE_URL.length);
    const bearer = headers.Authorization?.replace(/^Bearer /, '');
    const json = (status: number, j?: unknown) => new Response(j === undefined ? null : JSON.stringify(j), { status });
    const session = (u: { id: string; email: string }) => ({ access_token: 'new.session.tok', refresh_token: 'r-' + u.id, expires_in: 3600, user: { id: u.id, email: u.email } });

    if (path === '/auth/v1/user' && method === 'GET') {
      const u = bearer ? USERS[bearer] : undefined;
      return u ? json(200, { id: u.id, email: u.email, app_metadata: {}, user_metadata: { roles: ['editor'] } }) : json(401, {});
    }
    if (path === '/auth/v1/user' && method === 'PUT') return json(200, {});
    if (path.startsWith('/auth/v1/logout')) return json(204);
    if (path === '/auth/v1/token?grant_type=password') {
      const u = Object.values(USERS).find((x) => x.email === body.email);
      if (!u || u.password !== body.password) return json(400, { error_code: 'invalid_credentials' });
      if (f.unconfirmed?.has(u.email)) return json(400, { error_code: 'email_not_confirmed' });
      return json(200, session(u));
    }
    if (path === '/auth/v1/token?grant_type=refresh_token') return body.refresh_token === 'r-ok' ? json(200, session(USERS[TOK_A])) : json(400, {});
    if (path.startsWith('/auth/v1/signup')) return json(200, { id: 'x', email: body.email }); // doğrulama açık: oturum yok
    if (path.startsWith('/auth/v1/resend') || path.startsWith('/auth/v1/recover')) return json(200, {});
    if (path === '/auth/v1/verify') return body.token === '123456' ? json(200, { access_token: 'rec.over.tok', refresh_token: 'r', user: { id: USERS[TOK_A].id, email: body.email } }) : json(403, { error_code: 'otp_expired' });

    if (path.startsWith('/rest/v1/')) {
      // 'new.session.tok' = şifre doğrulamasıyla az önce açılan oturum (A kullanıcısı)
      if (!bearer || (!USERS[bearer] && bearer !== 'new.session.tok')) return json(401, { code: 'PGRST301' });
      const t = path.slice(9);
      if (method === 'GET') {
        if (t.startsWith('branches?select=id&slug=eq.bnd-')) return json(200, [{ id: '20000000-0000-4000-8000-000000000001' }]);
        if (t.startsWith('branches?') || t.startsWith('dishes?')) return json(200, []);
        if (t.startsWith('profiles?')) return json(200, [{ display_name: 'Ayşe', region: null, budget_period: 'daily', daily_budget_kurus: 30000, weekly_budget_kurus: null, cuisines: [], meal_template: [], onboarding_step: 'budget', onboarded_at: null, settings: {}, local_import: null, local_import_at: null, created_at: 'x', updated_at: 'x' }]);
        return json(200, []);
      }
      if (t === 'rpc/meal_item_to_expense') return json(200, body.p_expense);
      if (t === 'rpc/delete_own_account') return json(204);
      return json(method === 'DELETE' ? 204 : 201);
    }
    return json(404, {});
  }) as typeof fetch;
}

function cfg(env: Record<string, string> = {}) {
  return loadConfig({
    SUPABASE_URL: FAKE_URL, SUPABASE_PUBLISHABLE_KEY: PUB, SUPABASE_SECRET_KEY: SECRET, ALLOWED_ORIGINS: 'http://localhost:5173',
    ASSISTANT_STATE_FILE: 'memory', AUTH_RATE_LIMIT_PER_MIN: '100', AUTH_RATE_LIMIT_PER_ACCOUNT_15MIN: '100', RATE_LIMIT_PER_MIN: '500', ...env,
  });
}
async function start(f: Fake, env: Record<string, string> = {}, logs: string[] = []) {
  const server: Server = createServer(createApp(cfg(env), { fetchImpl: fake(f), log: (l) => logs.push(l), verified: createVerifiedCatalog(raw) }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, close: () => new Promise<void>((r) => server.close(() => r())) };
}
const post = (base: string, path: string, body: unknown, token?: string, extra: Record<string, string> = {}) =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra }, body: JSON.stringify(body) });
const rest = (f: Fake) => f.calls.filter((c) => c.url.includes('/rest/v1/'));

test('kayıt: doğrulama e-postası dönüş adresiyle istenir; şifre/ad günlüğe yazılmaz; zayıf şifre ve geçersiz e-posta reddedilir', async () => {
  const f: Fake = { calls: [] };
  const logs: string[] = [];
  const s = await start(f, {}, logs);
  try {
    const r = await post(s.base, '/api/auth/signup', { email: 'Yeni@Ornek.test', password: 'Sağlam-şifre9', name: 'Yeni Kişi' });
    assert.equal(r.status, 202);
    assert.deepEqual(await r.json(), { ok: true, confirmEmail: true });
    const call = f.calls.find((c) => c.url.includes('/auth/v1/signup'))!;
    assert.match(call.url, /redirect_to=http%3A%2F%2Flocalhost%3A8787%2Fauth%2Fcallback/);
    assert.equal(call.body && (call.body as { email: string }).email, 'yeni@ornek.test', 'e-posta küçük harfe çevrilir');
    assert.equal((await post(s.base, '/api/auth/signup', { email: 'gecersiz', password: 'Sağlam-şifre9' })).status, 400);
    const weak = await post(s.base, '/api/auth/signup', { email: 'a@ornek.test', password: '12345678' });
    assert.equal(weak.status, 400);
    assert.equal(((await weak.json()) as { error: string }).error, 'weak_password');
    assert.equal((await post(s.base, '/api/auth/signup', { email: 'a@ornek.test', password: 'abcdefghij' })).status, 400, 'tek karakter türü yetmez');
    const all = logs.join('\n');
    for (const secret of ['Sağlam-şifre9', 'yeni@ornek.test', 'Yeni Kişi']) assert.ok(!all.includes(secret), 'günlükte: ' + secret);
  } finally {
    await s.close();
  }
});

test('giriş: yanlış şifre 401, doğrulanmamış e-posta 403, doğru şifre oturum döner; yenileme ve çıkış çalışır', async () => {
  const f: Fake = { calls: [], unconfirmed: new Set() };
  const s = await start(f);
  try {
    const bad = await post(s.base, '/api/auth/login', { email: 'ayse@ornek.test', password: 'yanlis-sifre' });
    assert.equal(bad.status, 401);
    const nobody = await post(s.base, '/api/auth/login', { email: 'yok@ornek.test', password: 'yanlis-sifre' });
    assert.deepEqual([nobody.status, await nobody.json()], [401, { error: 'invalid_credentials' }], 'olmayan hesap aynı yanıtı alır');
    f.unconfirmed!.add('ayse@ornek.test');
    const unc = await post(s.base, '/api/auth/login', { email: 'ayse@ornek.test', password: 'Gizli-sifre-1' });
    assert.deepEqual([unc.status, await unc.json()], [403, { error: 'email_not_confirmed' }]);
    f.unconfirmed!.clear();
    const ok = await post(s.base, '/api/auth/login', { email: 'AYSE@ornek.test', password: 'Gizli-sifre-1' });
    assert.equal(ok.status, 200);
    const j = (await ok.json()) as Record<string, unknown>;
    assert.deepEqual(Object.keys(j).sort(), ['accessToken', 'expiresIn', 'refreshToken', 'user']);
    assert.equal((await post(s.base, '/api/auth/refresh', { refreshToken: 'r-ok' })).status, 200);
    assert.equal((await post(s.base, '/api/auth/refresh', { refreshToken: 'suresi-dolmus' })).status, 401, 'süresi dolan oturum 401');
    assert.equal((await post(s.base, '/api/auth/logout', {}, TOK_A)).status, 204);
    assert.equal((await post(s.base, '/api/auth/logout', {})).status, 401);
  } finally {
    await s.close();
  }
});

test('e-posta kodu ile doğrulama; yeniden gönderme ve şifremi unuttum hesap varlığını belli etmez', async () => {
  const f: Fake = { calls: [] };
  const s = await start(f);
  try {
    assert.equal((await post(s.base, '/api/auth/verify', { email: 'ayse@ornek.test', code: '000000' })).status, 400);
    assert.equal((await post(s.base, '/api/auth/verify', { email: 'ayse@ornek.test', code: '123456' })).status, 200);
    for (const email of ['ayse@ornek.test', 'hic-kayitli-degil@ornek.test']) {
      const a = await post(s.base, '/api/auth/resend', { email });
      const b = await post(s.base, '/api/auth/forgot', { email });
      assert.deepEqual([a.status, await a.json(), b.status, await b.json()], [202, { ok: true }, 202, { ok: true }]);
    }
    assert.ok(f.calls.some((c) => c.url.includes('/auth/v1/recover?redirect_to=')));
  } finally {
    await s.close();
  }
});

test('şifre sıfırlama: kodla ya da bağlantıdan; ardından TÜM oturumlar kapatılır; zayıf şifre reddedilir', async () => {
  const f: Fake = { calls: [] };
  const s = await start(f);
  try {
    assert.equal((await post(s.base, '/api/auth/reset', { email: 'ayse@ornek.test', code: '123456', password: 'kisa' })).status, 400);
    assert.equal((await post(s.base, '/api/auth/reset', { email: 'ayse@ornek.test', code: '999999', password: 'Yeni-sifre-77' })).status, 400);
    const r = await post(s.base, '/api/auth/reset', { email: 'ayse@ornek.test', code: '123456', password: 'Yeni-sifre-77' });
    assert.equal(r.status, 204);
    const put = f.calls.find((c) => c.url.endsWith('/auth/v1/user') && c.method === 'PUT')!;
    assert.equal(put.headers.Authorization, 'Bearer rec.over.tok');
    assert.ok(f.calls.some((c) => c.url.includes('/auth/v1/logout?scope=global')));
    // Bağlantıdaki kurtarma jetonu: yalnız sunucunun kendi sayfası (aynı köken) çağırabilir
    const host = new URL(s.base).host;
    const self = await post(s.base, '/api/auth/reset', { accessToken: 'rec.over.tok', password: 'Yeni-sifre-77' }, undefined, { Origin: `http://${host}` });
    assert.equal(self.status, 204);
    const foreign = await post(s.base, '/api/auth/reset', { accessToken: 'rec.over.tok', password: 'Yeni-sifre-77' }, undefined, { Origin: 'https://kotu.example' });
    assert.equal(foreign.status, 403);
  } finally {
    await s.close();
  }
});

test('/auth/callback sayfası: sıkı CSP, dış kaynak yok, jeton içermez', async () => {
  const s = await start({ calls: [] });
  try {
    const r = await fetch(`${s.base}/auth/callback`);
    assert.equal(r.status, 200);
    const csp = r.headers.get('content-security-policy')!;
    assert.match(csp, /default-src 'none'/);
    assert.match(csp, /script-src 'sha256-/);
    assert.ok(!csp.includes('unsafe-inline'));
    const html = await r.text();
    assert.ok(!/https?:\/\//.test(html.replace(/<meta[^>]*>/g, '')), 'dış adres yok');
    assert.match(html, /replaceState/, 'adres çubuğundaki bağlantı bilgisi silinir');
  } finally {
    await s.close();
  }
});

test('kişisel veri: Supabase\'e kullanıcının KENDİ jetonuyla gidilir; gizli anahtar asla kullanılmaz; user_id gönderilmez', async () => {
  const f: Fake = { calls: [] };
  const s = await start(f);
  try {
    assert.equal((await fetch(`${s.base}/api/account/state`)).status, 401);
    assert.equal((await fetch(`${s.base}/api/account/state`, { headers: { Authorization: 'Bearer sahte.jeton.imza' } })).status, 401);
    const st = await fetch(`${s.base}/api/account/state`, { headers: { Authorization: `Bearer ${TOK_A}` } });
    assert.equal(st.status, 200);
    const j = (await st.json()) as { profile: { displayName: string; onboardingStep: string } };
    assert.equal(j.profile.displayName, 'Ayşe');
    const id = '51000000-0000-4000-8000-000000000001';
    const w = [
      await post(s.base, '/api/account/profile', { displayName: 'Ayşe K', user_id: USERS[TOK_B].id, userId: USERS[TOK_B].id, role: 'editor' }, TOK_A),
      await post(s.base, '/api/account/expense', { id, day: '2026-11-27', mealKey: 'lunch', amount: 9000, label: 'Pilav', user_id: USERS[TOK_B].id }, TOK_A),
      await post(s.base, '/api/account/day', { day: '2026-11-27', budget: 30000, meals: [{ id: 'm1', name: 'Öğle', kind: 'lunch', planned: 15000 }] }, TOK_A),
      await post(s.base, '/api/account/expense/delete', { id }, TOK_A),
      await post(s.base, '/api/account/consent', { document: 'kullanim_kosullari', version: '2026-11-27', action: 'accepted' }, TOK_A),
      await post(s.base, '/api/account/favorite', { kind: 'venue', ref: 'bnd-test', on: true }, TOK_A),
    ];
    assert.deepEqual(w.map((r) => r.status), [204, 204, 204, 204, 204, 204]);
    for (const c of rest(f)) {
      assert.equal(c.headers.Authorization, `Bearer ${TOK_A}`, 'kullanıcının jetonu: ' + c.url);
      assert.equal(c.headers.apikey, PUB, 'yalnız herkese açık anahtar');
      assert.ok(!JSON.stringify(c).includes(SECRET), 'gizli anahtar kullanılmaz');
      assert.ok(!JSON.stringify(c.body ?? {}).includes(USERS[TOK_B].id), 'istemcinin gönderdiği user_id iletilmez');
      assert.ok(!JSON.stringify(c.body ?? {}).includes('editor'), 'rol alanı iletilmez');
    }
    const prof = rest(f).find((c) => c.url.includes('profiles?on_conflict'))!;
    assert.deepEqual(prof.body, { display_name: 'Ayşe K' });
  } finally {
    await s.close();
  }
});

test('girdi doğrulama: geçersiz tutar, tarih, öğün ve kimlik Supabase\'e hiç gitmez', async () => {
  const f: Fake = { calls: [] };
  const s = await start(f);
  try {
    const id = '51000000-0000-4000-8000-000000000001';
    const bad = [
      { id, day: '2026-11-27', mealKey: 'lunch', amount: -100 },
      { id, day: '2026-11-27', mealKey: 'lunch', amount: 10.5 },
      { id, day: '2026-02-30', mealKey: 'lunch', amount: 100 },
      { id: 'e_123', day: '2026-11-27', mealKey: 'lunch', amount: 100 },
      { id, day: '2026-11-27', mealKey: 'lunch', amount: 100, label: 'a‮b' },
      { id, day: '2026-11-27', mealKey: '<script>', amount: 100 },
    ];
    for (const b of bad) assert.equal((await post(s.base, '/api/account/expense', b, TOK_A)).status, 400, JSON.stringify(b));
    assert.equal((await post(s.base, '/api/account/day', { day: '2026-11-27', budget: 100, meals: [{ id: 'm', name: 'x', kind: 'hack', planned: 1 }] }, TOK_A)).status, 400);
    assert.equal((await post(s.base, '/api/account/profile', { settings: { isAdmin: true } }, TOK_A)).status, 400);
    assert.equal((await post(s.base, '/api/account/profile', {}, TOK_A)).status, 400);
    assert.equal((await post(s.base, '/api/account/consent', { document: 'aydinlatma', version: 'latest', action: 'shown' }, TOK_A)).status, 400);
    assert.equal(rest(f).length, 0);
  } finally {
    await s.close();
  }
});

test('cihaz verisi aktarımı: açık onay yoksa reddedilir ve hiçbir şey yazılmaz; onayla çoğalmasız (ignore-duplicates) yazılır', async () => {
  const f: Fake = { calls: [] };
  const s = await start(f);
  try {
    const data = {
      expenses: [{ id: '51000000-0000-4000-8000-000000000009', day: '2026-11-26', mealKey: 'lunch', amount: 12000, label: 'Döner' }],
      days: [{ day: '2026-11-26', budget: 30000, meals: [{ id: 'm1', name: 'Öğle', kind: 'lunch', planned: 15000 }] }],
      favorites: [{ kind: 'venue', ref: 'bnd-test' }, { kind: 'dish', ref: 'bnd-kalkan__yok' }],
      profile: { dailyBudget: 30000, cuisines: ['soup'], onboardingStep: 'done' },
    };
    const no = await post(s.base, '/api/account/import', data, TOK_A);
    assert.deepEqual([no.status, await no.json()], [400, { error: 'consent_required' }]);
    assert.equal(rest(f).filter((c) => c.method !== 'GET').length, 0);
    const yes = await post(s.base, '/api/account/import', { ...data, consent: true }, TOK_A);
    assert.equal(yes.status, 200);
    const j = (await yes.json()) as { imported: { expenses: number; favorites: number }; skippedFavorites: number };
    assert.deepEqual([j.imported.expenses, j.imported.favorites, j.skippedFavorites], [1, 1, 1]);
    const ex = rest(f).find((c) => c.url.includes('expenses?on_conflict=id'))!;
    assert.match(ex.headers.Prefer, /ignore-duplicates/, 'aynı kayıt ikinci kez aktarılırsa çoğalmaz ve üzerine yazılmaz');
    const prof = rest(f).find((c) => c.url.includes('profiles?on_conflict'))!;
    assert.equal((prof.body as Record<string, unknown>).onboarding_step, undefined, 'aktarım başlangıç adımlarını atlatmaz');
    assert.equal((prof.body as Record<string, unknown>).local_import, 'imported');
  } finally {
    await s.close();
  }
});

test('öğün planı: kalem kaydı ve harcamaya dönüştürme (tek işlem RPC)', async () => {
  const f: Fake = { calls: [] };
  const s = await start(f);
  try {
    const item = { id: '52000000-0000-4000-8000-000000000001', day: '2026-11-27', mealKey: 'm2', dishName: 'Tavuk dürüm', venueName: 'Callia', venueRef: 'bnd-callia', dishRef: 'bnd-callia__tavuk-durum', price: 25000, priceCheckedAt: '2026-11-20', fee: { label: 'Servis ücreti', amount: 6000 }, source: 'assistant', status: 'eaten', expenseId: '51000000-0000-4000-8000-000000000077' };
    assert.equal((await post(s.base, '/api/account/meal-item', item, TOK_A)).status, 204);
    const up = rest(f).find((c) => c.url.includes('meal_plan_items?on_conflict'))!;
    assert.equal((up.body as Record<string, unknown>).status, undefined, 'durum doğrudan "yenildi" yapılamaz');
    assert.equal((up.body as Record<string, unknown>).expense_id, undefined);
    const conv = await post(s.base, '/api/account/meal-item/to-expense', { id: item.id, expenseId: '51000000-0000-4000-8000-000000000001', amount: 25000, day: '2026-11-27', mealKey: 'm2', label: 'Tavuk dürüm · Callia' }, TOK_A);
    assert.deepEqual([conv.status, await conv.json()], [200, { ok: true, expenseId: '51000000-0000-4000-8000-000000000001' }]);
  } finally {
    await s.close();
  }
});

test('hesap silme: onay metni ve şifre doğrulaması zorunlu; yanlış şifrede hiçbir şey silinmez; yeni yönetim anahtarı kullanılmaz', async () => {
  const f: Fake = { calls: [] };
  const logs: string[] = [];
  const s = await start(f, {}, logs);
  try {
    assert.equal((await post(s.base, '/api/account/delete', { password: 'Gizli-sifre-1' }, TOK_A)).status, 400);
    assert.equal((await post(s.base, '/api/account/delete', { password: 'yanlis-sifre', confirm: 'HESABIMI SİL' }, TOK_A)).status, 401);
    assert.ok(!f.calls.some((c) => c.url.includes('delete_own_account')), 'yanlış şifrede silme çağrılmaz');
    // B'nin şifresiyle A'nın hesabı silinemez
    assert.equal((await post(s.base, '/api/account/delete', { password: 'Baska-sifre-2', confirm: 'HESABIMI SİL' }, TOK_A)).status, 401);
    const ok = await post(s.base, '/api/account/delete', { password: 'Gizli-sifre-1', confirm: 'HESABIMI SİL' }, TOK_A);
    assert.equal(ok.status, 204);
    const del = f.calls.find((c) => c.url.includes('rpc/delete_own_account'))!;
    // Eski oturum jetonu değil, şifre doğrulamasıyla az önce açılan TAZE oturum kullanılır (veritabanı bunu şart koşar)
    assert.equal(del.headers.Authorization, 'Bearer new.session.tok');
    assert.equal(del.headers.apikey, PUB);
    assert.ok(!f.calls.some((c) => JSON.stringify(c.headers).includes(SECRET)));
    const all = logs.join('\n');
    assert.ok(!all.includes('Gizli-sifre-1') && !all.includes('ayse@ornek.test') && !all.includes(USERS[TOK_A].id));
  } finally {
    await s.close();
  }
});

test('şifre değiştirme: mevcut şifre doğrulanır, diğer cihazlardaki oturumlar kapatılır', async () => {
  const f: Fake = { calls: [] };
  const s = await start(f);
  try {
    assert.equal((await post(s.base, '/api/auth/password', { currentPassword: 'yanlis', newPassword: 'Yeni-sifre-77' }, TOK_A)).status, 401);
    assert.equal((await post(s.base, '/api/auth/password', { currentPassword: 'Gizli-sifre-1', newPassword: 'Gizli-sifre-1' }, TOK_A)).status, 400);
    assert.equal((await post(s.base, '/api/auth/password', { currentPassword: 'Gizli-sifre-1', newPassword: 'Yeni-sifre-77' })).status, 401);
    assert.equal((await post(s.base, '/api/auth/password', { currentPassword: 'Gizli-sifre-1', newPassword: 'Yeni-sifre-77' }, TOK_A)).status, 204);
    assert.ok(f.calls.some((c) => c.url.includes('/auth/v1/logout?scope=others') && c.headers.Authorization === `Bearer ${TOK_A}`));
  } finally {
    await s.close();
  }
});

test('Supabase kesintisi: kişisel veri isteği 502 döner, sunucu çökmez', async () => {
  const f: Fake = { calls: [] };
  const s = await start(f);
  try {
    // Jeton doğrulaması önbellekteyken bile yazma isteği kesintiyi bildirir
    assert.equal((await fetch(`${s.base}/api/account/state`, { headers: { Authorization: `Bearer ${TOK_A}` } })).status, 200);
    f.down = true;
    const r = await post(s.base, '/api/account/expense', { id: '51000000-0000-4000-8000-000000000001', day: '2026-11-27', mealKey: 'lunch', amount: 100 }, TOK_A);
    assert.equal(r.status, 502);
    assert.equal((await fetch(`${s.base}/api/health`)).status, 200);
  } finally {
    await s.close();
  }
});

test('yapay zekâ kotası HESAP bazlı: A hakkını bitirince B etkilenmez; sahte jetonla kota aşılamaz (401)', async () => {
  const f: Fake = { calls: [] };
  const env = { GEMINI_ENABLED: 'true', GEMINI_API_KEY: 'test-gemini-key-placeholder', GEMINI_PLAN: 'free', GEMINI_TERMS_CONFIRMED: 'true', AI_USER_DAILY_LIMIT: '2', ASSISTANT_RATE_LIMIT_PER_MIN: '50', GEMINI_MAX_PER_MIN: '50' };
  const s = await start(f, env);
  let n = 0;
  const chat = async (token?: string) => {
    const r = await post(s.base, '/api/assistant/chat', {
      message: `Öğle için ne önerirsin? #${++n}`, history: [],
      budget: { limit: 30_000, dayBudget: 50_000, dayRemaining: 45_000, daySpent: 5_000, weekBudget: 350_000, weekSpent: 90_000, meal: { id: 'm2', name: 'Öğle', kind: 'lunch', planned: 30_000, left: 30_000, closed: false }, meals: [], calc: [] },
      spent: [], prefs: { cuisines: [], avoid: [] }, request: { categories: [], hungry: false, light: false, economic: false, vegan: false }, exclude: [], area: 'Kampüs çevresi', hour: 12,
    }, token);
    return { status: r.status, mode: ((await r.json()) as { mode?: string }).mode };
  };
  try {
    assert.deepEqual([await chat(TOK_A), await chat(TOK_A), await chat(TOK_A)].map((x) => x.mode), ['ai', 'ai', 'rules']);
    assert.deepEqual([await chat(TOK_B), await chat(TOK_B)].map((x) => x.mode), ['ai', 'ai'], 'B\'nin hakkı ayrı');
    assert.equal((await chat('sahte.kimlik.imza')).status, 401, 'sahte jeton reddedilir');
    const st = (await (await fetch(`${s.base}/api/assistant/status`, { headers: { Authorization: `Bearer ${TOK_A}` } })).json()) as { quota: { userRemaining: number } };
    assert.equal(st.quota.userRemaining, 0);
    // Misafir (jetonsuz) cihaz kotası hesaplardan ayrıdır
    assert.equal((await chat()).mode, 'ai');
  } finally {
    await s.close();
  }
});
