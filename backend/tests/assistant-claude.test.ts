/**
 * M38 · Gerçek yapay zekâ asistanı (Claude API) — GERÇEK Claude API'ye ve Supabase'e BAĞLANMAZ (sahte fetch).
 * Kapsam: açık rıza, anahtarın yalnız başlıkta gitmesi, veri azaltma, gerçek kullanımdan maliyet, kullanıcı başına aylık bütçe,
 * toplam bütçe ve rezerv, kredi bitiş tarihi, kredi bitti hatası, hız sınırı, ağ/zaman aşımı, uydurma ürün koruması,
 * harcama defterinin kalıcılığı ve bozuk defterde güvenli tarafta kalma.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.ts';
import { CLAUDE_PRICES, loadConfig } from '../src/config.ts';
import { toJsonSchema } from '../src/assistant/claude.ts';
import { costMicro, createSpend, estimateTokens, USD } from '../src/assistant/spend.ts';
import { buildTurns, RESPONSE_SCHEMA } from '../src/assistant/prompt.ts';
import { parseInput } from '../src/assistant/engine.ts';
import { createVerifiedCatalog, type VerifiedFile } from '../src/providers/verified.ts';

const raw = JSON.parse(readFileSync(new URL('../data/verified-bandirma.json', import.meta.url), 'utf8')) as VerifiedFile;
const KEY = 'sk-ant-test-placeholder-not-a-real-key';
const HOST = 'api.anthropic.com';
const PRICE = CLAUDE_PRICES['claude-haiku-5-5'];

type Call = { url: string; headers: Record<string, string>; body: string };
type Reply = { status: number; json?: unknown; headers?: Record<string, string> } | 'throw' | 'timeout';
function fakeClaude(calls: Call[], next: (i: number) => Reply) {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (!url.includes(HOST)) throw new Error('beklenmeyen dış istek: ' + url);
    calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string>, body: String(init?.body ?? '') });
    const r = next(calls.length - 1);
    if (r === 'throw') throw new TypeError('fetch failed');
    if (r === 'timeout') throw Object.assign(new Error('t'), { name: 'TimeoutError' });
    return new Response(r.json === undefined ? null : JSON.stringify(r.json), { status: r.status, headers: r.headers });
  }) as typeof fetch;
}
/** Messages API yanıtı: zorunlu araç çağrısı + gerçek kullanım */
const ok = (o: unknown, usage = { input_tokens: 2000, output_tokens: 300 }) => ({ status: 200, json: { type: 'message', role: 'assistant', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'toolu_1', name: 'yanit_ver', input: o }], usage } });
const GOOD = { reply: 'Öğle için doyurucu bir seçenek seçtim.', picks: [{ id: 'u1', reason: 'Doyurucu ve bütçene uygun' }], followups: ['Daha ucuzu var mı?'] };

const ON = { ANTHROPIC_API_KEY: KEY, AI_BUDGET_FILE: 'none', ASSISTANT_STATE_FILE: 'memory', ALLOWED_ORIGINS: 'http://localhost:5173', ASSISTANT_RATE_LIMIT_PER_MIN: '500', RATE_LIMIT_PER_MIN: '5000' };
const cfg = (env: Record<string, string> = {}) => loadConfig({ ...ON, ...env });
async function start(c: ReturnType<typeof loadConfig>, f: typeof fetch, logs: string[] = [], now?: () => number) {
  const server: Server = createServer(createApp(c, { fetchImpl: f, log: (l) => logs.push(l), verified: createVerifiedCatalog(raw, { archived: () => false }), ...(now ? { now } : {}) }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, close: () => new Promise<void>((r) => server.close(() => r())) };
}
let n = 0;
function body(over: Record<string, unknown> = {}) {
  return {
    message: `Öğle yemeği için ne önerirsin? #${++n}`,
    history: [],
    budget: { limit: 30_000, dayBudget: 50_000, dayRemaining: 45_000, daySpent: 5_000, weekBudget: 350_000, weekSpent: 90_000, meal: { id: 'm2', name: 'Öğle', kind: 'lunch', planned: 30_000, left: 30_000, closed: false }, meals: [{ id: 'm2', name: 'Öğle', kind: 'lunch', planned: 30_000, left: 30_000, closed: false }], calc: [] },
    spent: [{ label: 'Doktor sonrası simit', amount: 5_000, meal: 'Kahvaltı' }],
    prefs: { cuisines: [], avoid: [] },
    request: { categories: [], hungry: false, light: false, economic: false, vegan: false },
    exclude: [],
    area: 'Paşakent Mahallesi',
    hour: 12,
    aiConsent: true,
    ...over,
  };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const post = async (base: string, b: unknown): Promise<{ status: number; j: any }> => {
  const r = await fetch(`${base}/api/assistant/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  return { status: r.status, j: await r.json() };
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const status = async (base: string): Promise<any> => (await fetch(`${base}/api/assistant/status`)).json();
const prices = new Map(raw.venues.flatMap((v) => (v.menu?.items ?? []).map((i) => [i.id, i.price] as const)));

test('yapılandırma: yalnız anahtar varsa açılır; kapatma, izinsiz model, tutarsız bütçe; rezerv hiçbir zaman kullanılmaz', () => {
  assert.equal(loadConfig({ AI_BUDGET_FILE: 'none' }).claude, null);
  assert.equal(loadConfig({ AI_BUDGET_FILE: 'none' }).claudeOff, 'no_key');
  const c = cfg().claude!;
  assert.equal(c.model, 'claude-haiku-5-5');
  assert.deepEqual([c.creditUsd, c.reserveUsd, c.totalBudgetUsd, c.perUserMonthlyUsd], [100, 10, 90, 3], 'varsayılan: 100 $ kredi, 10 $ rezerv, 90 $ kullanım, kullanıcı başına 3 $');
  assert.equal(c.creditExpiresAt, null);
  assert.equal(cfg({ CLAUDE_ENABLED: 'false' }).claudeOff, 'disabled');
  // Fiyatı kayıtlı olmayan (pahalı olabilecek) modele kendiliğinden geçilmez
  assert.equal(cfg({ CLAUDE_MODEL: 'claude-opus-5-6' }).claudeOff, 'model_not_allowed');
  assert.equal(cfg({ CLAUDE_MODEL: 'claude-opus-5-6' }).claude, null);
  // İstenen toplam (kredi − rezerv) tutarını aşamaz
  assert.equal(cfg({ CLAUDE_TOTAL_BUDGET_USD: '500' }).claude!.totalBudgetUsd, 90);
  assert.equal(cfg({ CLAUDE_CREDIT_USD: '100', CLAUDE_RESERVE_USD: '40', CLAUDE_TOTAL_BUDGET_USD: '90' }).claude!.totalBudgetUsd, 60);
  assert.equal(cfg({ CLAUDE_RESERVE_USD: '100' }).claudeOff, 'bad_budget');
  assert.equal(cfg({ CLAUDE_CREDIT_EXPIRES: 'yarın' }).claudeOff, 'bad_budget');
  const e = cfg({ CLAUDE_CREDIT_EXPIRES: '2027-01-08T00:36:00+03:00' }).claude!;
  assert.equal(e.creditExpiresAt, Date.parse('2027-01-07T21:36:00Z'));
  assert.equal(e.periodId, '2027-01-08T00:36:00+03:00');
  // Depodaki bütçe dosyası: gizli bilgi yok, kullanıcının istediği değerler
  const file = JSON.parse(readFileSync(new URL('../data/ai-butce.json', import.meta.url), 'utf8'));
  assert.deepEqual([file.model, file.creditUsd, file.reserveUsd, file.totalBudgetUsd, file.perUserMonthlyUsd], ['claude-haiku-5-5', 100, 10, 90, 3]);
  assert.doesNotMatch(JSON.stringify(file), /sk-ant|api[_-]?key"\s*:/i);
});

test('açık rıza yoksa mesaj dış servise GİTMEZ; kural tabanlı yanıt verilir', async () => {
  const calls: Call[] = [];
  const s = await start(cfg(), fakeClaude(calls, () => ok(GOOD)));
  try {
    for (const consent of [undefined, false, 'true', 1]) {
      const { status: st, j } = await post(s.base, body({ aiConsent: consent }));
      assert.equal(st, 200);
      assert.equal(j.mode, 'rules');
      assert.equal(j.meta.reason, 'no_consent');
      assert.ok(j.cards.length > 0, 'kural tabanlı asistan öneri vermeye devam eder');
    }
    assert.equal(calls.length, 0);
    const stt = await status(s.base);
    assert.deepEqual([stt.configured, stt.provider, stt.consentRequired, stt.ai], [true, 'claude', true, true]);
    assert.ok(!JSON.stringify(stt).includes(KEY));
  } finally {
    await s.close();
  }
});

test('rıza varsa: gerçek yapay zekâ yanıtı; anahtar yalnız başlıkta; fiyat katalogdan; veri azaltma; tek istek', async () => {
  const calls: Call[] = [];
  const logs: string[] = [];
  const s = await start(cfg(), fakeClaude(calls, () => ok(GOOD)), logs);
  try {
    const { status: st, j } = await post(s.base, body({ message: 'Öğle yemeği öner, mailim ali@ornek.com, tel 0555 123 45 67, konum 40.33518, 27.93838' }));
    assert.equal(st, 200);
    assert.equal(j.mode, 'ai');
    assert.equal(j.notice, null);
    assert.equal(j.reply, GOOD.reply);
    assert.equal(calls.length, 1, 'mesaj başına tek istek; otomatik yeniden deneme yok');
    const c = calls[0];
    assert.equal(c.url, 'https://api.anthropic.com/v1/messages');
    assert.equal(c.headers['x-api-key'], KEY);
    assert.equal(c.headers['anthropic-version'], '2023-06-01');
    assert.ok(!c.url.includes(KEY) && !c.body.includes(KEY), 'anahtar URL’de ya da gövdede olmamalı');
    const req = JSON.parse(c.body);
    assert.equal(req.model, 'claude-haiku-5-5');
    assert.equal(req.max_tokens, 700);
    assert.deepEqual(req.tool_choice, { type: 'tool', name: 'yanit_ver' });
    assert.equal(req.tools.length, 1);
    assert.equal(req.tools[0].input_schema.type, 'object');
    assert.match(req.system, /UYDURMA/);
    assert.equal(req.messages[0].role, 'user');
    // Veri azaltma: e-posta/telefon/koordinat, elle yazılan harcama açıklaması ve kaçınılan içerik listesi gönderilmez
    for (const leak of ['ali@ornek.com', '0555 123 45 67', '40.33518', '27.93838', 'Doktor', 'Kaçındıkları']) assert.ok(!c.body.includes(leak), `dış servise gitmemeli: ${leak}`);
    for (const card of j.cards) assert.equal(card.price, prices.get(card.dishId), 'fiyat katalogdan gelmeli');
    assert.ok(!logs.join('\n').includes(KEY) && !JSON.stringify(j).includes(KEY));
  } finally {
    await s.close();
  }
});

test('uydurma ürün ve liste dışı kimlik reddedilir; yanıt yine katalogdan kurulur', async () => {
  const calls: Call[] = [];
  const s = await start(cfg(), fakeClaude(calls, () => ok({ reply: 'Sana 5 TL’ye ıstakoz buldum!', picks: [{ id: 'u999', reason: 'uydurma' }, { id: 'DROP TABLE', reason: 'x' }] })));
  try {
    const { j } = await post(s.base, body());
    for (const card of j.cards) assert.equal(card.price, prices.get(card.dishId));
    assert.ok(!JSON.stringify(j.cards).includes('ıstakoz'));
  } finally {
    await s.close();
  }
});

test('maliyet gerçek kullanımdan hesaplanır; kullanıcı başına aylık bütçe dolunca kural tabanlıya dönülür, başka kullanıcı etkilenmez', () => {
  let t = Date.parse('2026-12-25T10:00:00Z');
  const sp = createSpend({ price: PRICE, totalMicro: 90 * USD, perUserMonthMicro: 3 * USD, periodId: 'p1', expiresAt: null, perMinute: 1e9, now: () => t });
  // 2000 girdi + 300 çıktı belirteci = 2000×0,10 + 300×0,50 = 350 mikro-dolar (0,00035 $)
  assert.equal(costMicro(PRICE, 2000, 300), 350);
  assert.equal(costMicro(PRICE, 1, 0), 1, 'yuvarlama yukarı');
  const worst = costMicro(PRICE, estimateTokens(8000), 700);
  const a = sp.reserve('u:ayse', worst);
  assert.ok(a.ok);
  sp.settle((a as { id: string }).id, 350);
  assert.equal(sp.status('u:ayse').userSpentMicro, 350);
  assert.equal(sp.status('u:ayse').spentMicro, 350);
  // Kullanıcıyı sınıra getir: 3 $ − 350 µ$ kaldı
  const big = sp.reserve('u:ayse', 3 * USD - 350);
  assert.ok(big.ok);
  sp.settle((big as { id: string }).id, 3 * USD - 350);
  assert.deepEqual(sp.reserve('u:ayse', worst), { ok: false, why: 'user_budget' });
  assert.equal(sp.status('u:ayse').userLeftMicro, 0);
  // Başka kullanıcı devam eder
  assert.ok(sp.reserve('u:mehmet', worst).ok);
  // Ay değişince (Türkiye saati) kullanıcı hakkı yenilenir; toplam sayaç aynı kredi döneminde SIFIRLANMAZ
  t = Date.parse('2026-12-31T21:00:01Z'); // 1 Ocak 00:00:01 TR
  assert.ok(sp.reserve('u:ayse', worst).ok);
  assert.equal(sp.status('u:ayse').userSpentMicro, 0);
  assert.equal(sp.status().spentMicro, 3 * USD);
});

test('toplam bütçe: ayrılan (henüz sonuçlanmamış) istekler de sayılır; 90 $ aşılmaz; hata/iptalde ayrılan tutar geri bırakılır', () => {
  const sp = createSpend({ price: PRICE, totalMicro: 1_000_000, perUserMonthMicro: 1e12, periodId: 'p1', expiresAt: null, perMinute: 1e9, now: () => 1 });
  const r1 = sp.reserve('a', 400_000) as { ok: true; id: string };
  const r2 = sp.reserve('b', 400_000) as { ok: true; id: string };
  assert.ok(r1.ok && r2.ok);
  assert.deepEqual(sp.reserve('c', 400_000), { ok: false, why: 'total_budget' }, 'eşzamanlı istekler sınırı aşamaz');
  sp.release(r1.id); // ücretlenmedi
  const r3 = sp.reserve('c', 400_000) as { ok: true; id: string };
  assert.ok(r3.ok);
  sp.settle(r2.id, 100_000); // gerçek kullanım tahminden düşük
  sp.settleWorst(r3.id); // zaman aşımı: en kötü durum sayılır
  assert.equal(sp.status().spentMicro, 500_000);
  sp.settle(r2.id, 100_000); // aynı makbuz iki kez yazılmaz
  assert.equal(sp.status().spentMicro, 500_000);
  assert.equal(sp.status().blocked, null);
  const r4 = sp.reserve('d', 500_000) as { ok: true; id: string };
  sp.settle(r4.id, 500_000);
  assert.equal(sp.status().blocked, 'total_budget');
});

test('kredi bitiş tarihi geçince yapay zekâ kapanır; yeni kredi dönemi toplam sayacı sıfırlar', () => {
  let t = Date.parse('2027-01-07T21:35:00Z');
  const exp = Date.parse('2027-01-07T21:36:00Z');
  const dir = mkdtempSync(join(tmpdir(), 'neysek-spend-'));
  const file = join(dir, 'spend.json');
  const mk = (periodId: string, expiresAt: number | null) => createSpend({ price: PRICE, totalMicro: 1000, perUserMonthMicro: 1e9, periodId, expiresAt, perMinute: 1e9, file, now: () => t });
  let sp = mk('2027-01-08', exp);
  const r = sp.reserve('a', 300) as { ok: true; id: string };
  sp.settle(r.id, 300);
  t = exp;
  assert.deepEqual(sp.reserve('a', 1), { ok: false, why: 'credit_expired' });
  assert.equal(sp.status().blocked, 'credit_expired');
  // Sunucu yeniden başlar: harcama dosyadan okunur (sıfırlanmaz)
  t = exp - 1000;
  sp = mk('2027-01-08', exp);
  assert.equal(sp.status().spentMicro, 300);
  const saved = readFileSync(file, 'utf8');
  assert.doesNotMatch(saved, /"a"|u:|sk-ant/, 'dosyada ham kullanıcı kimliği ya da anahtar yok');
  // Yeni kredi (bitiş tarihi değişti) → toplam sıfırdan başlar
  t = exp + 1000;
  sp = mk('2027-02-08', exp + 31 * 86_400_000);
  assert.ok(sp.reserve('a', 300).ok);
  assert.equal(sp.status().spentMicro, 0);
  // Bozuk defter: harcama bilinmiyor → güvenli tarafta kalınır, yapay zekâ KAPALI
  writeFileSync(file, '{bozuk');
  const logs: string[] = [];
  const bad = createSpend({ price: PRICE, totalMicro: 1000, perUserMonthMicro: 1e9, periodId: 'x', expiresAt: null, perMinute: 1e9, file, now: () => t, log: (l) => logs.push(l) });
  assert.deepEqual(bad.reserve('a', 1), { ok: false, why: 'ledger_unreadable' });
  assert.match(logs.join('\n'), /KAPALI/);
});

test('uçtan uca: bütçe dolunca Claude’a istek atılmaz, kural tabanlı yanıt ve açıklama döner', async () => {
  const calls: Call[] = [];
  // Kullanıcı bütçesi çok küçük (0,002 $): ilk yanıt 0,0019 $ harcar; ikinci istek için en kötü durum payı kalmaz
  const s = await start(cfg({ CLAUDE_USER_MONTHLY_USD: '0.002' }), fakeClaude(calls, () => ok(GOOD, { input_tokens: 19_000, output_tokens: 0 })));
  try {
    assert.equal((await post(s.base, body())).j.mode, 'ai');
    const second = await post(s.base, body());
    assert.equal(second.j.mode, 'rules');
    assert.equal(second.j.meta.reason, 'user_budget');
    assert.match(second.j.notice, /Bu ayki yapay zekâ kullanım hakkın doldu/);
    assert.ok(second.j.cards.length > 0);
    assert.equal(calls.length, 1, 'bütçe dolunca dış istek yok');
    const stt = await status(s.base);
    assert.equal(stt.budget.userLeftPct < 100, true);
  } finally {
    await s.close();
  }
  const calls2: Call[] = [];
  const s2 = await start(cfg({ CLAUDE_CREDIT_USD: '0.0002', CLAUDE_RESERVE_USD: '0.0001', CLAUDE_TOTAL_BUDGET_USD: '0.0001' }), fakeClaude(calls2, () => ok(GOOD)));
  try {
    const r = await post(s2.base, body());
    assert.equal(r.j.mode, 'rules');
    assert.equal(r.j.meta.reason, 'total_budget');
    assert.match(r.j.notice, /bütçesi doldu/);
    assert.equal(calls2.length, 0);
    assert.equal((await status(s2.base)).ai, false);
  } finally {
    await s2.close();
  }
});

test('kredi bitti / geçersiz anahtar / hız sınırı / ağ hatası: kural tabanlıya dönülür ve bekleme süresince yeniden denenmez', async () => {
  const cases: [Reply, string, RegExp][] = [
    [{ status: 400, json: { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } } }, 'no_credit', /kredisi sona erdi/],
    [{ status: 401, json: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } }, 'invalid_key', /anahtarı geçersiz/],
    [{ status: 429, json: { type: 'error', error: { type: 'rate_limit_error', message: 'x' } }, headers: { 'retry-after': '20' } }, 'rate_limit', /yoğun/],
    [{ status: 529, json: { type: 'error', error: { type: 'overloaded_error', message: 'x' } } }, 'overloaded', /yoğun/],
    ['throw', 'network', /ulaşılamadı/],
    ['timeout', 'timeout', /ulaşılamadı/],
    [{ status: 200, json: { content: [{ type: 'text', text: 'araç yok' }], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 } } }, 'bad_response', /geçerli bir yanıt/],
  ];
  for (const [reply, reason, notice] of cases) {
    const calls: Call[] = [];
    const logs: string[] = [];
    const s = await start(cfg(), fakeClaude(calls, () => reply), logs);
    try {
      const a = await post(s.base, body());
      assert.equal(a.status, 200, reason);
      assert.equal(a.j.mode, 'rules', reason);
      assert.equal(a.j.meta.reason, reason);
      assert.match(a.j.notice, notice, reason);
      assert.ok(a.j.cards.length > 0, `${reason}: kullanıcı yine öneri alır`);
      assert.equal(calls.length, 1, `${reason}: otomatik yeniden deneme yok`);
      const b = await post(s.base, body());
      assert.equal(b.j.mode, 'rules');
      if (reason !== 'bad_response') assert.equal(calls.length, 1, `${reason}: bekleme süresinde yeni istek atılmaz`);
      assert.ok(!logs.join('\n').includes(KEY), 'anahtar günlüğe yazılmaz');
      assert.ok(!logs.join('\n').includes('credit balance'), 'ham hata gövdesi günlüğe yazılmaz');
    } finally {
      await s.close();
    }
  }
});

test('şema çevirisi: Gemini biçimi → JSON Schema; otomatik ödeme/kredi satın alma kodu yok', () => {
  const s = toJsonSchema(RESPONSE_SCHEMA) as { type: string; additionalProperties: boolean; properties: { picks: { type: string; items: { type: string; required: string[] } } }; required: string[] };
  assert.equal(s.type, 'object');
  assert.equal(s.additionalProperties, false);
  assert.equal(s.properties.picks.type, 'array');
  assert.equal(s.properties.picks.items.type, 'object');
  assert.deepEqual(s.required, ['reply', 'picks']);
  for (const f of ['claude.ts', 'spend.ts', 'index.ts']) {
    const code = readFileSync(new URL('../src/assistant/' + f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /auto.?reload|purchase|buy.?credit|\/v1\/organizations|billing\//i, f);
    assert.equal((code.match(/api\.anthropic\.com/g) ?? []).length, f === 'claude.ts' ? 1 : 0, `${f}: tek uç nokta (mesaj üretme)`);
  }
});

test('veri azaltma (dış servise giden istem): kaçınılan içerik listesi ve elle yazılan harcama açıklaması yok; tutarlar ve öğün adları var', () => {
  const inp = parseInput(body({ prefs: { cuisines: [], avoid: ['gluten'] }, spent: [{ label: 'Eczane yanındaki büfe', amount: 5_000, meal: 'Kahvaltı' }] }));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pool = { main: [], addOns: [], over: [], venuesWithPrices: 3, allergenBlocked: 4 } as any;
  const full = buildTurns(inp, pool).at(-1)!.text;
  const min = buildTurns(inp, pool, { minimal: true }).at(-1)!.text;
  assert.match(full, /Kaçındıkları: gluten/);
  assert.match(full, /Eczane/);
  assert.doesNotMatch(min, /Kaçındıkları|gluten|Eczane/);
  assert.match(min, /Kahvaltı 50 TL/);
  assert.match(min, /ALERJEN: .*4 ürün çıkarıldı/, 'güvenli öneri yapılamadığı bilgisi (içerik adı olmadan) korunur');
});

test('sohbet: izin varsa selam, günlük sohbet ve bilgi soruları da yapay zekâya gider; öneri istenmediyse kart çıkmaz', async () => {
  const calls: Call[] = [];
  // Model selama ürün seçerek karşılık verse bile kart gösterilmez
  const s = await start(cfg(), fakeClaude(calls, (i) => ok(i === 0 ? { reply: 'Selam! İyiyim, sen nasılsın? Bugün canın ne çekiyor?', picks: [{ id: 'u1', reason: 'x' }] } : { reply: 'Yorucu bir gün olmuş gibi; kendine güzel bir kahve ısmarlamaya ne dersin?', picks: [] })));
  try {
    const hi = await post(s.base, body({ message: 'Selam, nasılsın?' }));
    assert.equal(hi.j.mode, 'ai');
    assert.match(hi.j.reply, /sen nasılsın/);
    assert.deepEqual(hi.j.cards, [], 'selamda ürün kartı yok');
    assert.ok(hi.j.followups.length > 0);
    const chat = await post(s.base, body({ message: 'Bugün derslerden çok yoruldum ya' }));
    assert.equal(chat.j.mode, 'ai');
    assert.match(chat.j.reply, /Yorucu bir gün/);
    assert.deepEqual(chat.j.cards, []);
    assert.equal(calls.length, 2);
    const req = JSON.parse(calls[0].body);
    assert.match(req.system, /SOHBET: Kullanıcıyla doğal, sıcak ve arkadaşça sohbet edebilirsin/);
    assert.match(req.system, /UYDURMA/, 'ürün/fiyat uydurmama kuralı sohbette de geçerli');
    assert.match(req.system, /picks BOŞ kalsın/);
    assert.match(req.messages.at(-1).content, /öneri isteği DEĞİL \(konu: greeting\)/);
    assert.match(req.messages.at(-1).content, /Bugünkü bütçe: 500 TL/, 'bütçe bağlamı sohbette de gider');
  } finally {
    await s.close();
  }
});

test('sohbet: izin yoksa ya da yapay zekâ kullanılamıyorsa selam ve bilgi soruları eskisi gibi kural tabanlı yanıtlanır', async () => {
  const calls: Call[] = [];
  const s = await start(cfg(), fakeClaude(calls, () => 'throw'));
  try {
    const no = await post(s.base, body({ message: 'Selam, nasılsın?', aiConsent: false }));
    assert.equal(no.j.mode, 'rules');
    assert.equal(no.j.meta.reason, 'info:greeting');
    assert.equal(calls.length, 0, 'izin yokken selam da dışarı gitmez');
    // İzin var ama servis yanıt vermiyor → aynı hazır yanıt + açıklama; sohbet kesilmez
    const down = await post(s.base, body({ message: 'Bütçem ne durumda?' }));
    assert.equal(down.j.mode, 'rules');
    assert.equal(down.j.meta.reason, 'network');
    assert.match(down.j.notice, /ulaşılamadı/);
    assert.match(down.j.reply, /450/, 'kalan bütçe kural tabanlı yanıtta');
    assert.deepEqual(down.j.cards, []);
  } finally {
    await s.close();
  }
  // Sohbette uydurma tutar → yanıt gösterilmez, konuya uygun hazır yanıta dönülür
  const calls2: Call[] = [];
  const s2 = await start(cfg(), fakeClaude(calls2, () => ok({ reply: 'Bütçen süper, 9.999 TL kalmış!', picks: [] })));
  try {
    const r = await post(s2.base, body({ message: 'Bütçem ne durumda?' }));
    assert.equal(r.j.mode, 'rules');
    assert.equal(r.j.meta.reason, 'guard:price_mismatch');
    assert.ok(!r.j.reply.includes('9.999'));
  } finally {
    await s2.close();
  }
});
