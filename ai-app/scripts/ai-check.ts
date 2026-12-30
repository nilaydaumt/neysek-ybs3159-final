#!/usr/bin/env node
/**
 * NEYSEK · Yapay zekâ asistanı canlı denetimi.  Kullanım:  npm run ai:check
 *
 * Sunucuyu BU İŞLEMİN İÇİNDE, yalnız 127.0.0.1'de geçici bir portta başlatır (server/.env ile) ve asistanı
 * GERÇEK yapay zekâ servisi (M38: Claude API; yoksa eski Gemini yolu) ve canlı Supabase ile bir kez dener (otomatik tekrar yok).
 * Anahtar, adres ve proje bilgileri YAZILMAZ; yalnız sonuç (yapay zekâ / kural tabanlı ve nedeni) gösterilir.
 */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { loadConfig } from '../server/src/config.ts';
import { createApp } from '../server/src/app.ts';

try {
  process.loadEnvFile(new URL('../server/.env', import.meta.url));
} catch {
  /* yoksa ortam değişkenleri */
}

const results: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: boolean, detail = '') => results.push({ name, ok, detail });
const finish = () => {
  const w = Math.max(...results.map((r) => r.name.length));
  for (const r of results) console.log(`${r.ok ? '✔' : '✖'} ${r.name.padEnd(w)}  ${r.detail}`);
  const bad = results.filter((r) => !r.ok).length;
  console.log(bad ? `\n✖ ${bad} denetim başarısız.` : `\n✔ Tüm denetimler geçti (${results.length}).`);
  process.exit(bad ? 1 : 0);
};

const cfg = loadConfig();

/* ───────── M38 · Claude API (gerçek yapay zekâ) ─────────
 * ANTHROPIC_API_KEY tanımlıysa bu bölüm çalışır: asistanı GERÇEK Claude API ile BİR kez dener (yaklaşık 0,001 $'ın altında;
 * harcama deftere yazılır). Anahtar yazdırılmaz. Kredi satın alma / ödeme ile ilgili hiçbir istek atılmaz. */
const cKey = (process.env.ANTHROPIC_API_KEY ?? '').trim();
if (cKey || cfg.claude) {
  check('ANTHROPIC_API_KEY tanımlı', !!cKey, cKey ? '(değer gizli)' : 'server/.env içinde boş');
  check('Anahtar biçimi', !cKey || /^sk-ant-[A-Za-z0-9_-]{20,}$/.test(cKey), cKey && !/^sk-ant-/.test(cKey) ? 'Claude Console anahtarı "sk-ant-" ile başlar (satırda boşluk/tırnak olmasın)' : '');
  check('Yapay zekâ açık', !!cfg.claude, cfg.claude ? `model ${cfg.claude.model}` : `kapalı (${cfg.claudeOff ?? '?'})`);
  if (cfg.claude) {
    const c = cfg.claude;
    check('Bütçe', c.totalBudgetUsd > 0 && c.totalBudgetUsd <= c.creditUsd - c.reserveUsd, `kredi ${c.creditUsd} $ · rezerv ${c.reserveUsd} $ · kullanılabilir ${c.totalBudgetUsd} $ · kullanıcı başına aylık ${c.perUserMonthlyUsd} $`);
    check('Kredi süresi', c.creditExpiresAt == null || c.creditExpiresAt > Date.now(), c.creditExpiresAt == null ? 'bitiş tarihi tanımlı değil (server/data/ai-butce.json)' : `bitiş: ${new Date(c.creditExpiresAt).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}`);
  }
  check('Supabase yapılandırılmış', !!cfg.supabase, cfg.supabase ? '(değerler gizli)' : 'server/.env içinde Supabase bilgileri boş');
  if (!cfg.claude || !cfg.supabase) finish();
  const srv = createServer(createApp({ ...cfg, host: '127.0.0.1' }, { log: () => {} }));
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  const b = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  const ask = async (aiConsent: boolean) => {
    const r = await fetch(`${b}/api/assistant/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: aiConsent ? '250 TL bütçem var, öğle için ne yiyebilirim?' : '250 TL bütçem var, öğle için ne önerirsin?',
        history: [],
        budget: { limit: 25_000, dayBudget: 50_000, dayRemaining: 50_000, daySpent: 0, weekBudget: 350_000, weekSpent: 0, meal: { id: 'ogle', name: 'Öğle', kind: 'lunch', planned: 25_000, left: 25_000, closed: false }, meals: [], calc: [] },
        spent: [],
        prefs: { cuisines: [], avoid: [] },
        request: { categories: [], hungry: false, light: false, economic: false, vegan: false },
        exclude: [],
        area: null,
        hour: 12,
        ...(aiConsent ? { aiConsent: true } : {}),
      }),
      signal: AbortSignal.timeout(45_000),
    });
    const text = await r.text();
    return { status: r.status, text, j: JSON.parse(text) };
  };
  try {
    const st = (await (await fetch(`${b}/api/assistant/status`)).json()) as { ai: boolean; model: string | null; reason: string | null; provider?: string };
    check('Asistan durumu: yapay zekâ kullanılabilir', st.ai === true && st.provider === 'claude', st.ai ? `model ${st.model}` : `kapalı (${st.reason ?? '?'})`);
    const no = await ask(false);
    check('İzin yokken mesaj dışarı gitmez (kural tabanlı)', no.status === 200 && no.j.mode === 'rules' && no.j.meta?.reason === 'no_consent', `mod: ${no.j.mode}`);
    const t0 = Date.now();
    const yes = await ask(true);
    check('Asistan yanıtı', yes.status === 200, `HTTP ${yes.status}${yes.j?.error ? ' ' + yes.j.error : ''} · ${Date.now() - t0} ms`);
    check('Yanıt gerçek yapay zekâdan', yes.j.mode === 'ai', yes.j.mode === 'ai' ? 'Claude yanıt verdi' : `kural tabanlı — ${yes.j.notice ?? yes.j.meta?.reason ?? '?'}`);
    check('Öneri kartları menüden', Array.isArray(yes.j.cards) && yes.j.cards.length > 0, `${yes.j.cards?.length ?? 0} kart`);
    check('Yanıtta anahtar yok', !yes.text.includes(cKey) && !no.text.includes(cKey));
    if (yes.j.mode === 'ai') console.log(`\nÖrnek yanıt: ${String(yes.j.reply).slice(0, 300)}\n`);
  } catch (e) {
    check('Beklenmeyen hata', false, (e as Error)?.name ?? 'Error');
  } finally {
    srv.close();
  }
  finish();
}

const key = (process.env.GEMINI_API_KEY ?? '').trim();
if (cfg.geminiOff === 'disabled') {
  // Bilerek kapalı: hata değil. Gemini'ye istek atılmaz, kota harcanmaz.
  console.log('ℹ Yapay zekâ bilerek KAPALI (GEMINI_ENABLED=false). Asistan kural tabanlı çalışıyor; canlı Gemini denetimi atlandı.');
  console.log('  Açmak için: docs/GEMINI_KURULUM.md → GEMINI_ENABLED=true, GEMINI_PLAN=free, GEMINI_TERMS_CONFIRMED=true');
  process.exit(0);
}
check('GEMINI_API_KEY tanımlı', !!key, key ? '(değer gizli)' : 'server/.env içinde boş — docs/GEMINI_KURULUM.md');
check('Anahtar biçimi', !key || /^AIza[0-9A-Za-z_-]{35}$/.test(key), key && !/^AIza/.test(key) ? 'Google AI Studio anahtarı "AIza" ile başlar' : '');
check('GEMINI_PLAN=free (faturalandırma yok beyanı)', cfg.geminiOff !== 'plan_not_free' && !!key, cfg.geminiOff === 'plan_not_free' ? 'projenin ücretsiz katmanda olduğunu doğrulayıp GEMINI_PLAN=free yazın' : '');
check('GEMINI_TERMS_CONFIRMED=true (koşullar gözden geçirildi)', cfg.geminiOff !== 'terms_not_confirmed' && !!key, cfg.geminiOff === 'terms_not_confirmed' ? 'docs/GEMINI_KURULUM.md koşullarını okuyup onaylayın' : '');
check('Model ücretsiz listede', cfg.geminiOff !== 'model_not_allowed', cfg.gemini?.model ?? (cfg.geminiOff === 'model_not_allowed' ? 'izinli değil' : '—'));
check('Supabase yapılandırılmış', !!cfg.supabase, cfg.supabase ? '(değerler gizli)' : 'server/.env içinde Supabase bilgileri boş');
if (!cfg.gemini || !cfg.supabase) finish();

const server = createServer(createApp({ ...cfg, host: '127.0.0.1' }, { log: () => {} }));
await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
try {
  const st = (await (await fetch(`${base}/api/assistant/status`)).json()) as { ai: boolean; model: string | null; reason: string | null };
  check('Asistan durumu: yapay zekâ açık', st.ai === true, st.ai ? `model ${st.model}` : `kapalı (${st.reason ?? '?'})`);
  const t0 = Date.now();
  const r = await fetch(`${base}/api/assistant/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: '250 TL bütçem var, öğle için ne yiyebilirim?',
      history: [],
      budget: { limit: 25_000, dayBudget: 50_000, dayRemaining: 50_000, daySpent: 0, weekBudget: 350_000, weekSpent: 0, meal: { id: 'ogle', name: 'Öğle', kind: 'lunch', planned: 25_000, left: 25_000, closed: false }, meals: [], calc: [] },
      spent: [],
      prefs: { cuisines: [], avoid: [] },
      request: { categories: [], hungry: false, light: false, economic: false, vegan: false },
      exclude: [],
      area: null,
      hour: 12,
    }),
    signal: AbortSignal.timeout(40_000),
  });
  const text = await r.text();
  const j = JSON.parse(text);
  check('Asistan yanıtı', r.status === 200, `HTTP ${r.status}${j?.error ? ' ' + j.error : ''} · ${Date.now() - t0} ms`);
  check('Yanıt gerçek yapay zekâdan', j.mode === 'ai', j.mode === 'ai' ? 'Gemini yanıt verdi' : `kural tabanlı — ${j.notice ?? j.meta?.reason ?? '?'}`);
  check('Öneri kartları doğrulanmış menüden', Array.isArray(j.cards) && j.cards.length > 0, `${j.cards?.length ?? 0} kart`);
  check('Yapay zekâ çıktısı koruma kontrolünden geçti', j.mode !== 'ai' || j.meta?.guard == null, j.meta?.guard ? `koruma: ${j.meta.guard} (metin deterministik yanıtla değiştirildi)` : '');
  check('Yanıtta anahtar yok', !text.includes(key));
  if (j.mode === 'ai') console.log(`\nÖrnek yanıt: ${String(j.reply).slice(0, 300)}\n`);
} catch (e) {
  check('Beklenmeyen hata', false, (e as Error)?.name ?? 'Error');
} finally {
  server.close();
}
finish();
