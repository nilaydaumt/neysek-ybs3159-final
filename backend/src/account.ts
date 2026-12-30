/**
 * Hesap ve kişisel veri uç noktaları (Aşama 6).
 *
 * Kimlik doğrulama (Supabase Auth, sunucu üzerinden)
 *   POST /api/auth/signup  {email, password, name?}      → 202 (e-posta doğrulaması) | 200 oturum
 *   POST /api/auth/login   {email, password}             → 200 oturum | 401 | 403 email_not_confirmed
 *   POST /api/auth/refresh {refreshToken}                → 200 oturum | 401
 *   POST /api/auth/logout                                (oturum gerekli) → 204
 *   POST /api/auth/resend  {email}                       → 202 (adres kayıtlı olsun olmasın aynı yanıt)
 *   POST /api/auth/verify  {email, code}                 → 200 oturum (e-postadaki kodla doğrulama)
 *   POST /api/auth/forgot  {email}                       → 202 (aynı yanıt)
 *   POST /api/auth/reset   {email, code, password} | {accessToken, password}  → 204; tüm oturumlar kapanır
 *   POST /api/auth/password {currentPassword, newPassword} (oturum gerekli) → 204; diğer cihazlar kapanır
 *   GET  /auth/callback                                  e-posta bağlantısının döndüğü küçük sayfa
 *
 * Kişisel veri (oturum gerekli; Supabase'e KULLANICININ jetonuyla gidilir → RLS "yalnız sahibi" uygulanır)
 *   GET  /api/account/state · GET /api/account/export
 *   POST /api/account/profile | day | expense | expense/delete | meal-item | meal-item/delete | meal-item/to-expense
 *   POST /api/account/favorite | consent | import | delete
 *
 * İstemcinin gönderdiği user_id hiçbir yerde kullanılmaz: kimlik, jetonun Supabase'e sorulmasıyla belirlenir
 * ve veritabanı tetikleyicisi user_id'yi auth.uid() ile ezer. Şifre, jeton ve e-posta günlüğe yazılmaz.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash } from 'node:crypto';
import type { Config } from './config.ts';
import { bearerToken, HttpError, type AuthUser, type createAuth } from './auth.ts';
import type { Supabase } from './supabase.ts';
import type { createRateLimiter } from './rateLimit.ts';
import * as v from './validate.ts';

type Limiter = ReturnType<typeof createRateLimiter>;
type Auth = ReturnType<typeof createAuth>;

export interface AccountDeps {
  cfg: Config;
  sb: Supabase | null;
  auth: Auth;
  now: () => number;
  log: (line: string) => void;
  send: (res: ServerResponse, status: number, body: unknown, extra?: Record<string, string>) => void;
  readJson: (req: IncomingMessage, max?: number) => Promise<Record<string, unknown>>;
  limit: (lim: Limiter, key: string) => void;
  limiters: { authIp: Limiter; authAccount: Limiter; refresh: Limiter; writes: Limiter; sensitive: Limiter };
}

const IMPORT_MAX = 512 * 1024;
const WEAK = new Set(['12345678', '123456789', '1234567890', 'password', 'password1', 'qwertyui', 'qwerty123', 'sifre123', 'şifre123', '11111111', '00000000', 'abcdefgh', 'neysek123']);
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const JWT_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

/** Supabase Auth hata kodu (GoTrue sürümüne göre error_code ya da code alanında) */
async function authError(r: Response): Promise<string | null> {
  const j = (await r.json().catch(() => ({}))) as { error_code?: unknown; code?: unknown };
  if (typeof j.error_code === 'string') return j.error_code;
  if (typeof j.code === 'string') return j.code;
  return null;
}

/** PostgREST yazma yanıtını güvenli hata koduna çevirir (ham mesaj istemciye/günlüğe gitmez) */
async function checkWrite(r: Response): Promise<void> {
  if (r.ok) return;
  if (r.status === 401) throw new HttpError(401, 'unauthorized');
  const j = (await r.json().catch(() => ({}))) as { code?: unknown };
  const code = typeof j.code === 'string' ? j.code : '';
  if (r.status === 403 || code === '42501') throw new HttpError(403, 'forbidden');
  if (r.status === 409 || code === '23505') throw new HttpError(409, 'conflict');
  if (code === 'P0002') throw new HttpError(404, 'not_found');
  if (r.status >= 400 && r.status < 500) throw new HttpError(400, 'invalid_input');
  throw new HttpError(502, 'upstream_error');
}

export function sessionOut(j: Record<string, unknown>) {
  const u = (j.user ?? {}) as { id?: string; email?: string };
  return {
    accessToken: j.access_token,
    refreshToken: j.refresh_token,
    expiresIn: j.expires_in,
    user: { id: u.id ?? null, email: u.email ?? null },
  };
}

export function passwordOk(p: string): string {
  const pw = v.newPassword(p);
  if (WEAK.has(pw.toLocaleLowerCase('tr')) || /^(.)\1+$/.test(pw)) throw new HttpError(400, 'weak_password');
  return pw;
}

/* ───────── E-posta bağlantısı dönüş sayfası (kendi içinde; dış kaynak yok) ───────── */
const CB_STYLE = `body{margin:0;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;background:#fbf7f1;color:#2a211b;display:grid;place-items:center;min-height:100vh}
main{max-width:420px;margin:24px;padding:28px;border-radius:20px;background:#fff;box-shadow:0 8px 30px rgba(60,30,10,.08)}
h1{font-size:22px;margin:0 0 8px}p{margin:8px 0}label{display:block;margin:14px 0 6px;font-weight:600}
input{box-sizing:border-box;width:100%;padding:12px 14px;border:1px solid #e2d6c8;border-radius:12px;font:inherit}
button{margin-top:16px;width:100%;padding:13px;border:0;border-radius:12px;background:#e4572e;color:#fff;font:600 16px system-ui;cursor:pointer}
.err{color:#b3261e}.ok{color:#1f7a3a}.muted{color:#7a6a5c;font-size:14px}[hidden]{display:none}`;
const CB_SCRIPT = `(function(){
var h=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search);
try{history.replaceState(null,'',location.pathname)}catch(e){}
var t=h.get('type'),at=h.get('access_token'),err=h.get('error_description')||q.get('error_description')||h.get('error')||q.get('error');
var msg=document.getElementById('msg'),form=document.getElementById('f'),title=document.getElementById('t');
function say(a,b,c){title.textContent=a;msg.textContent=b;msg.className=c||''}
if(err){say('Bağlantı kullanılamadı','Bağlantı geçersiz ya da süresi dolmuş olabilir. Uygulamadan yeni bir bağlantı ya da kod iste.','err');return}
if(t==='recovery'&&at){say('Yeni şifre belirle','Yeni şifren en az 8 karakter olmalı; harf, rakam ve simgeden en az ikisini içermeli.');form.hidden=false;
form.addEventListener('submit',function(e){e.preventDefault();var p=document.getElementById('p').value,p2=document.getElementById('p2').value;
if(p.length<8){say('Yeni şifre belirle','Şifre en az 8 karakter olmalı.','err');return}
var k=0;if(/\\p{L}/u.test(p))k++;if(/\\d/.test(p))k++;if(/[^\\p{L}\\d\\s]/u.test(p))k++;
if(p.length>72){say('Yeni şifre belirle','Şifre en fazla 72 karakter olabilir.','err');return}
if(k<2){say('Yeni şifre belirle','Şifre harf, rakam ve simgeden en az ikisini içermeli.','err');return}
if(p!==p2){say('Yeni şifre belirle','Şifreler aynı değil.','err');return}
form.querySelector('button').disabled=true;
fetch('/api/auth/reset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({accessToken:at,password:p})}).then(function(r){
if(r.status===204){form.hidden=true;at=null;say('Şifren güncellendi','Tüm cihazlardaki oturumlar kapatıldı. NEYSEK uygulamasına dönüp yeni şifrenle giriş yapabilirsin.','ok')}
else{form.querySelector('button').disabled=false;r.json().catch(function(){return{}}).then(function(j){say('Şifre güncellenemedi',j&&j.error==='weak_password'?'Bu şifre çok zayıf; daha uzun ve tahmini zor bir şifre seç.':j&&j.error==='same_password'?'Yeni şifre eskisiyle aynı olamaz.':'Bağlantının süresi dolmuş olabilir. Uygulamadan yeniden şifre sıfırlama iste.','err')})}
}).catch(function(){form.querySelector('button').disabled=false;say('Sunucuya ulaşılamadı','NEYSEK sunucusunun açık olduğundan emin olup yeniden dene.','err')})});return}
if(at){fetch('/api/auth/logout',{method:'POST',headers:{Authorization:'Bearer '+at}}).catch(function(){});at=null;
say('E-posta adresin doğrulandı','NEYSEK uygulamasına dönüp e-posta adresin ve şifrenle giriş yapabilirsin.','ok');return}
say('NEYSEK','Bu sayfa yalnız e-posta doğrulama ve şifre sıfırlama bağlantıları içindir.')})();`;
const sha = (s: string) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;
const CB_HTML = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>NEYSEK? · Hesap</title><style>${CB_STYLE}</style></head>
<body><main><h1 id="t">NEYSEK</h1><p id="msg">Yükleniyor…</p>
<form id="f" hidden><label for="p">Yeni şifre</label><input id="p" type="password" autocomplete="new-password" minlength="8" maxlength="72" required>
<label for="p2">Yeni şifre (tekrar)</label><input id="p2" type="password" autocomplete="new-password" minlength="8" maxlength="72" required><button type="submit">Şifreyi güncelle</button></form>
<p class="muted">Bu sayfa bağlantıdaki bilgiyi adres çubuğundan hemen siler ve hiçbir yere kaydetmez.</p></main><script>${CB_SCRIPT}</script></body></html>`;
/** M42 testi için: sayfadaki betik (gizli bilgi içermez) */
export const CALLBACK_SCRIPT = CB_SCRIPT;
export const CALLBACK_CSP = `default-src 'none'; script-src ${sha(CB_SCRIPT)}; style-src ${sha(CB_STYLE)}; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`;

/* ───────── Satır dönüşümleri (veritabanı ↔ istemci) ───────── */
interface ProfileRow {
  display_name: string | null; region: string | null; budget_period: 'daily' | 'weekly'; daily_budget_kurus: number | null;
  weekly_budget_kurus: number | null; cuisines: string[]; meal_template: v.MealRow[]; onboarding_step: string; onboarded_at: string | null;
  settings: Record<string, unknown>; local_import: string | null; local_import_at: string | null; created_at: string; updated_at: string;
}
const profileOut = (p: ProfileRow | undefined) =>
  p
    ? {
        displayName: p.display_name, region: p.region, budgetPeriod: p.budget_period, dailyBudget: p.daily_budget_kurus,
        weeklyBudget: p.weekly_budget_kurus, cuisines: p.cuisines, mealTemplate: p.meal_template, onboardingStep: p.onboarding_step,
        onboardedAt: p.onboarded_at, settings: p.settings, localImport: p.local_import, localImportAt: p.local_import_at,
        createdAt: p.created_at, updatedAt: p.updated_at,
      }
    : null;
interface ExpenseRow { id: string; day: string; meal_key: string; amount_kurus: number; label: string | null; venue_ref: string | null; dish_ref: string | null; plan_item_id: string | null; created_at: string }
const expenseOut = (e: ExpenseRow) => ({
  id: e.id, day: e.day, mealKey: e.meal_key, amount: e.amount_kurus, label: e.label, venueRef: e.venue_ref, dishRef: e.dish_ref, planItemId: e.plan_item_id, createdAt: e.created_at,
});
interface ItemRow {
  id: string; day: string; meal_key: string; dish_name: string; venue_name: string; venue_ref: string | null; dish_ref: string | null;
  addon_name: string | null; addon_ref: string | null; addon_price_kurus: number | null; price_kurus: number; price_checked_at: string | null;
  fee_label: string | null; fee_kurus: number | null; source: string; status: 'planned' | 'eaten'; expense_id: string | null; created_at: string; updated_at: string;
}
const itemOut = (i: ItemRow) => ({
  id: i.id, day: i.day, mealKey: i.meal_key, dishName: i.dish_name, venueName: i.venue_name, venueRef: i.venue_ref, dishRef: i.dish_ref,
  addOn: i.addon_name ? { name: i.addon_name, ref: i.addon_ref, price: i.addon_price_kurus } : null,
  price: i.price_kurus, priceCheckedAt: i.price_checked_at, fee: i.fee_label ? { label: i.fee_label, amount: i.fee_kurus } : null,
  source: i.source, status: i.status, expenseId: i.expense_id, createdAt: i.created_at, updatedAt: i.updated_at,
});
interface FavRow { branch: { slug: string } | null; dish: { id: string; slug: string | null; branch: { slug: string } | null } | null }

/* ───────── İstemci gövdesi → satır (yalnız izinli alanlar) ───────── */
function expenseRow(b: Record<string, unknown>) {
  return {
    id: v.uuid(b.id), day: v.day(b.day), meal_key: v.mealKey(b.mealKey), amount_kurus: v.kurus(b.amount),
    label: v.optText(b.label, 120), venue_ref: v.venueRef(b.venueRef), dish_ref: v.dishRef(b.dishRef),
  };
}
function itemRow(b: Record<string, unknown>) {
  const addOn = b.addOn as Record<string, unknown> | null | undefined;
  const fee = b.fee as Record<string, unknown> | null | undefined;
  if ((addOn != null && typeof addOn !== 'object') || (fee != null && typeof fee !== 'object')) throw new HttpError(400, 'invalid_input');
  return {
    id: v.uuid(b.id), day: v.day(b.day), meal_key: v.mealKey(b.mealKey), dish_name: v.text(b.dishName, 1, 120), venue_name: v.text(b.venueName, 1, 120),
    venue_ref: v.venueRef(b.venueRef), dish_ref: v.dishRef(b.dishRef),
    addon_name: addOn ? v.text(addOn.name, 1, 120) : null, addon_ref: addOn ? v.dishRef(addOn.ref) : null, addon_price_kurus: addOn ? v.kurus(addOn.price) : null,
    price_kurus: v.kurus(b.price), price_checked_at: b.priceCheckedAt == null ? null : v.day(b.priceCheckedAt),
    fee_label: fee ? v.text(fee.label, 1, 60) : null, fee_kurus: fee ? v.kurus(fee.amount, 1, 1_000_000) : null,
    source: v.oneOf(b.source ?? 'menu', ['assistant', 'menu', 'import'] as const),
  };
}
function profileRow(b: Record<string, unknown>, nowIso: string) {
  const row: Record<string, unknown> = {};
  if ('displayName' in b) row.display_name = b.displayName == null ? null : v.text(b.displayName, 2, 30);
  if ('region' in b) row.region = v.region(b.region);
  if ('budgetPeriod' in b) row.budget_period = v.oneOf(b.budgetPeriod, ['daily', 'weekly'] as const);
  if ('dailyBudget' in b) row.daily_budget_kurus = b.dailyBudget == null ? null : v.kurus(b.dailyBudget, 100);
  if ('weeklyBudget' in b) row.weekly_budget_kurus = b.weeklyBudget == null ? null : v.kurus(b.weeklyBudget, 700, 70_000_000);
  if ('cuisines' in b) row.cuisines = v.cuisines(b.cuisines);
  if ('mealTemplate' in b) row.meal_template = v.meals(b.mealTemplate);
  if ('onboardingStep' in b) {
    row.onboarding_step = v.oneOf(b.onboardingStep, v.ONBOARDING_STEPS);
    if (row.onboarding_step === 'done') row.onboarded_at = nowIso;
  }
  if ('settings' in b) row.settings = v.settings(b.settings);
  return row;
}

export function createAccount(d: AccountDeps) {
  const { sb, auth, cfg, send, readJson, limit, limiters: L } = d;
  const need = () => {
    if (!sb) throw new HttpError(503, 'auth_not_configured');
    return sb;
  };
  const redirect = encodeURIComponent(cfg.authRedirectUrl);
  const accountKey = (email: string) => createHash('sha256').update(email.trim().toLowerCase()).digest('hex');

  async function who(req: IncomingMessage): Promise<{ user: AuthUser; token: string }> {
    const user = await auth.requireUser(req.headers.authorization);
    return { user, token: bearerToken(req.headers.authorization)! };
  }

  /**
   * Şifreyi yeniden doğrular (hassas işlemler için). keep=false: doğrulama için açılan geçici oturum hemen kapatılır.
   * keep=true: taze oturumun jetonu döner (hesap silme, veritabanında "son 5 dk içinde şifreyle açılmış oturum" şartı arar).
   */
  async function reauth(user: AuthUser, password: unknown, keep = false): Promise<string | null> {
    const s = need();
    if (typeof password !== 'string' || !password || password.length > 128 || !user.email) throw new HttpError(400, 'invalid_input');
    limit(L.authAccount, accountKey(user.email));
    const r = await s.auth('token?grant_type=password', { method: 'POST', body: { email: user.email, password } });
    if (r.status >= 500) throw new HttpError(502, 'auth_upstream_error');
    if (!r.ok) throw new HttpError(401, 'invalid_credentials');
    const j = (await r.json().catch(() => ({}))) as { access_token?: string; user?: { id?: string } };
    if (j.user?.id !== user.id) throw new HttpError(401, 'invalid_credentials');
    if (keep) return j.access_token ?? null;
    if (j.access_token) await s.auth('logout?scope=local', { method: 'POST', userToken: j.access_token }).catch(() => undefined);
    return null;
  }

  const rest = <T>(path: string, token: string) => need().rest<T>(path, { userToken: token });
  const write = async (path: string, token: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown, prefer = 'return=minimal') =>
    checkWrite(await need().restRaw(path, { method, userToken: token, body, headers: { Prefer: prefer } }));

  async function loadAll(token: string, full: boolean) {
    const today = d.now();
    const since = (days: number) => isoDay(today - days * 86_400_000);
    const [profiles, consents, days, expenses, items, favs] = await Promise.all([
      rest<ProfileRow[]>('profiles?select=*&limit=1', token),
      rest<{ document: string; version: string; action: string; created_at: string }[]>(
        `consent_records?select=document,version,action,created_at&order=created_at.desc&limit=${full ? 1000 : 100}`, token),
      rest<{ day: string; budget_kurus: number; meals: v.MealRow[] }[]>(
        `day_plans?select=day,budget_kurus,meals${full ? '' : `&day=gte.${since(90)}`}&order=day.desc&limit=${full ? 5000 : 120}`, token),
      rest<ExpenseRow[]>(
        `expenses?select=id,day,meal_key,amount_kurus,label,venue_ref,dish_ref,plan_item_id,created_at${full ? '' : `&day=gte.${since(365)}`}&order=created_at.desc&limit=${full ? 20000 : 2000}`, token),
      rest<ItemRow[]>(`meal_plan_items?select=*${full ? '' : `&day=gte.${since(90)}`}&order=day.desc,created_at.asc&limit=${full ? 5000 : 500}`, token),
      rest<FavRow[]>('favorites?select=branch:branches(slug),dish:dishes(id,slug,branch:branches(slug))&limit=1000', token),
    ]);
    const venues: string[] = [];
    const dishes: string[] = [];
    for (const f of favs) {
      if (f.branch?.slug) venues.push(f.branch.slug);
      else if (f.dish) dishes.push(f.dish.slug ?? `${f.dish.branch?.slug ?? 'x'}__${f.dish.id}`);
    }
    return {
      profile: profileOut(profiles[0]),
      consents: consents.map((c) => ({ document: c.document, version: c.version, action: c.action, at: c.created_at })),
      days: days.map((x) => ({ day: x.day, budget: x.budget_kurus, meals: x.meals })),
      expenses: expenses.map(expenseOut),
      mealItems: items.map(itemOut),
      favorites: { venues, dishes },
    };
  }

  async function resolveFav(kind: 'venue' | 'dish', ref: string, token: string): Promise<{ col: 'branch_id' | 'dish_id'; id: string }> {
    if (kind === 'venue') {
      const r = await rest<{ id: string }[]>(`branches?select=id&slug=eq.${encodeURIComponent(ref)}&limit=1`, token);
      if (!r[0]) throw new HttpError(404, 'not_found');
      return { col: 'branch_id', id: r[0].id };
    }
    const m = /__([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.exec(ref);
    const r = await rest<{ id: string }[]>(m ? `dishes?select=id&id=eq.${m[1]}&limit=1` : `dishes?select=id&slug=eq.${encodeURIComponent(ref)}&limit=1`, token);
    if (!r[0]) throw new HttpError(404, 'not_found');
    return { col: 'dish_id', id: r[0].id };
  }

  async function setFavorite(kind: 'venue' | 'dish', ref: string, on: boolean, token: string) {
    const f = await resolveFav(kind, ref, token);
    if (on) {
      try {
        await write('favorites', token, 'POST', { [f.col]: f.id });
      } catch (e) {
        if (!(e instanceof HttpError && e.status === 409)) throw e; // zaten favoride
      }
    } else await write(`favorites?${f.col}=eq.${f.id}`, token, 'DELETE');
  }

  /* ───────── Kimlik doğrulama akışları ───────── */
  async function authRoute(req: IncomingMessage, res: ServerResponse, path: string, ip: string): Promise<boolean> {
    const s = need();
    if (path === '/api/auth/logout') {
      const { token } = await who(req);
      await s.auth('logout', { method: 'POST', userToken: token }).catch(() => undefined);
      auth.forget(token);
      send(res, 204, undefined);
      return true;
    }
    if (path === '/api/auth/refresh') {
      limit(L.refresh, 'refresh:' + ip);
      const body = await readJson(req);
      const rt = typeof body.refreshToken === 'string' && body.refreshToken.length <= 512 ? body.refreshToken : null;
      if (!rt) throw new HttpError(400, 'invalid_input');
      const r = await s.auth('token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: rt } });
      if (r.status >= 500) throw new HttpError(502, 'auth_upstream_error');
      if (!r.ok) throw new HttpError(401, 'unauthorized');
      send(res, 200, sessionOut((await r.json()) as Record<string, unknown>));
      return true;
    }
    if (path === '/api/auth/password') {
      limit(L.authIp, 'auth:' + ip);
      const { user, token } = await who(req);
      const body = await readJson(req);
      const next = passwordOk(body.newPassword as string);
      if (next === body.currentPassword) throw new HttpError(400, 'same_password');
      await reauth(user, body.currentPassword);
      const r = await s.auth('user', { method: 'PUT', userToken: token, body: { password: next } });
      if (!r.ok) {
        const code = await authError(r);
        if (code === 'same_password') throw new HttpError(400, 'same_password');
        if (code === 'weak_password') throw new HttpError(400, 'weak_password');
        if (code === 'reauthentication_needed') throw new HttpError(403, 'reauth_required');
        throw new HttpError(r.status >= 500 ? 502 : 400, r.status >= 500 ? 'auth_upstream_error' : 'invalid_input');
      }
      // Diğer cihazlardaki oturumlar kapatılır; bu cihazdaki oturum sürer
      await s.auth('logout?scope=others', { method: 'POST', userToken: token }).catch(() => undefined);
      d.log('[hesap] şifre değiştirildi');
      send(res, 204, undefined);
      return true;
    }

    limit(L.authIp, 'auth:' + ip);
    const body = await readJson(req);

    if (path === '/api/auth/reset' && typeof body.accessToken === 'string') {
      // E-posta bağlantısından gelen kurtarma jetonu (yalnız /auth/callback sayfası gönderir)
      const at = body.accessToken.length <= 4096 && JWT_RE.test(body.accessToken) ? body.accessToken : null;
      if (!at) throw new HttpError(400, 'invalid_input');
      const pw = passwordOk(body.password as string);
      await finishReset(s, at, pw);
      send(res, 204, undefined);
      return true;
    }

    const email = v.email(body.email);
    limit(L.authAccount, accountKey(email));

    if (path === '/api/auth/login') {
      const password = typeof body.password === 'string' && body.password.length >= 8 && body.password.length <= 128 ? body.password : null;
      if (!password) throw new HttpError(400, 'invalid_input');
      const r = await s.auth('token?grant_type=password', { method: 'POST', body: { email, password } });
      if (r.status >= 500) throw new HttpError(502, 'auth_upstream_error');
      if (!r.ok) {
        // Supabase bu kodu yalnız şifre DOĞRUYSA döndürür; doğrulanmamış hesabı yönlendirmek için ayrı kod
        if ((await authError(r)) === 'email_not_confirmed') throw new HttpError(403, 'email_not_confirmed');
        throw new HttpError(401, 'invalid_credentials'); // hesabın var olup olmadığını belli etmeyen tek tip hata
      }
      send(res, 200, sessionOut((await r.json()) as Record<string, unknown>));
      return true;
    }
    if (path === '/api/auth/signup') {
      if (typeof body.password !== 'string' || body.password.length < 8) throw new HttpError(400, 'invalid_input');
      const password = passwordOk(body.password);
      const name = body.name == null || body.name === '' ? null : v.text(body.name, 2, 30);
      const r = await s.auth(`signup?redirect_to=${redirect}`, {
        method: 'POST',
        body: { email, password, ...(name ? { data: { display_name: name } } : {}) },
      });
      if (r.status === 429) throw new HttpError(429, 'email_rate_limited');
      if (r.status >= 500) throw new HttpError(502, 'auth_upstream_error');
      const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
      if (r.ok && j.access_token) {
        send(res, 200, sessionOut(j));
        return true;
      }
      // E-posta doğrulaması açıksa ya da adres zaten kayıtlıysa AYNI yanıt (hesap tespiti engellenir)
      if (r.ok || r.status === 400 || r.status === 422) {
        send(res, 202, { ok: true, confirmEmail: true });
        return true;
      }
      throw new HttpError(400, 'invalid_input');
    }
    if (path === '/api/auth/resend' || path === '/api/auth/forgot') {
      const r =
        path === '/api/auth/resend'
          ? await s.auth(`resend?redirect_to=${redirect}`, { method: 'POST', body: { type: 'signup', email } })
          : await s.auth(`recover?redirect_to=${redirect}`, { method: 'POST', body: { email } });
      if (r.status === 429) throw new HttpError(429, 'email_rate_limited');
      if (r.status >= 500) throw new HttpError(502, 'auth_upstream_error');
      send(res, 202, { ok: true }); // adres kayıtlı olsun olmasın aynı yanıt
      return true;
    }
    const code = typeof body.code === 'string' && /^\d{6,10}$/.test(body.code.trim()) ? body.code.trim() : null;
    if (path === '/api/auth/verify') {
      if (!code) throw new HttpError(400, 'invalid_input');
      const r = await s.auth('verify', { method: 'POST', body: { type: 'signup', email, token: code } });
      if (r.status >= 500) throw new HttpError(502, 'auth_upstream_error');
      if (!r.ok) throw new HttpError(400, 'invalid_code');
      send(res, 200, sessionOut((await r.json()) as Record<string, unknown>));
      return true;
    }
    if (path === '/api/auth/reset') {
      if (!code) throw new HttpError(400, 'invalid_input');
      const pw = passwordOk(body.password as string);
      const r = await s.auth('verify', { method: 'POST', body: { type: 'recovery', email, token: code } });
      if (r.status >= 500) throw new HttpError(502, 'auth_upstream_error');
      if (!r.ok) throw new HttpError(400, 'invalid_code');
      const j = (await r.json()) as { access_token?: string };
      if (!j.access_token) throw new HttpError(400, 'invalid_code');
      await finishReset(s, j.access_token, pw);
      send(res, 204, undefined);
      return true;
    }
    return false;
  }

  async function finishReset(s: Supabase, token: string, pw: string) {
    const r = await s.auth('user', { method: 'PUT', userToken: token, body: { password: pw } });
    if (!r.ok) {
      const code = await authError(r);
      if (code === 'same_password') throw new HttpError(400, 'same_password');
      if (code === 'weak_password') throw new HttpError(400, 'weak_password');
      throw new HttpError(r.status >= 500 ? 502 : 401, r.status >= 500 ? 'auth_upstream_error' : 'unauthorized');
    }
    // Şifre sıfırlandıktan sonra TÜM oturumlar kapanır (bağlantıyı kullanan oturum dahil)
    await s.auth('logout?scope=global', { method: 'POST', userToken: token }).catch(() => undefined);
    auth.forget(token);
    d.log('[hesap] şifre sıfırlandı');
  }

  /* ───────── Kişisel veri ───────── */
  async function accountRoute(req: IncomingMessage, res: ServerResponse, path: string, m: string): Promise<boolean> {
    if (m === 'GET' && path === '/api/account/state') {
      const { user, token } = await who(req);
      const data = await loadAll(token, false);
      // Profil henüz yoksa kayıtta yazılan ad öneri olarak döner (istemci profili oluştururken kullanır)
      send(res, 200, { ...data, hint: { displayName: data.profile?.displayName ? null : (user.nameHint ?? null) } }, { 'Cache-Control': 'no-store' });
      return true;
    }
    if (m === 'GET' && path === '/api/account/export') {
      const { user, token } = await who(req);
      limit(L.sensitive, 'export:' + user.id);
      const data = await loadAll(token, true);
      const [reviews, ratings, reports] = await Promise.all([
        rest<unknown[]>('reviews?select=body,status,created_at,updated_at,branch:branches(slug)&user_id=eq.' + user.id, token),
        rest<unknown[]>('ratings?select=overall,taste,price_value,portion,service,student_friendly,comment,author_name,status,created_at,updated_at,branch:branches(slug)&user_id=eq.' + user.id, token),
        rest<unknown[]>('rating_reports?select=reason,note,status,created_at&reporter_id=eq.' + user.id, token),
      ]);
      const out = {
        format: 'neysek-kisisel-veri/1',
        exportedAt: new Date(d.now()).toISOString(),
        account: { email: user.email },
        note: 'Bu dosya hesabındaki kişisel verilerin kopyasıdır. Cihazında tutulan alerji/kaçınılan içerik tercihleri sunucuda saklanmadığı için burada yer almaz.',
        ...data,
        reviews,
        ratings,
        reports,
      };
      send(res, 200, out, { 'Content-Disposition': 'attachment; filename="neysek-verilerim.json"', 'Cache-Control': 'no-store' });
      return true;
    }
    if (m !== 'POST') return false;

    const { user, token } = await who(req);
    limit(L.writes, 'w:' + user.id);

    if (path === '/api/account/import') {
      limit(L.sensitive, 'import:' + user.id);
      const body = await readJson(req, IMPORT_MAX);
      // Cihazdaki veriler YALNIZ kullanıcının açık seçimiyle aktarılır
      if (body.consent !== true) throw new HttpError(400, 'consent_required');
      const arr = (x: unknown, max: number) => {
        if (x === undefined) return [];
        if (!Array.isArray(x) || x.length > max) throw new HttpError(400, 'invalid_input');
        return x as Record<string, unknown>[];
      };
      const expenses = arr(body.expenses, 2000).map(expenseRow);
      const days = arr(body.days, 120).map((x) => ({ day: v.day(x.day), budget_kurus: v.kurus(x.budget, 0), meals: v.meals(x.meals) }));
      const items = arr(body.mealItems, 500).map((x) => {
        const row = itemRow({ ...x, source: x.source ?? 'import' }) as Record<string, unknown>;
        const exp = x.expenseId == null ? null : v.uuid(x.expenseId);
        if (exp && expenses.some((e) => e.id === exp)) Object.assign(row, { status: 'eaten', expense_id: exp });
        return row;
      });
      const favs = arr(body.favorites, 200).map((f) => ({
        kind: v.oneOf(f.kind, ['venue', 'dish'] as const),
        ref: (f.kind === 'venue' ? v.venueRef(f.ref) : v.dishRef(f.ref)) ?? (() => { throw new HttpError(400, 'invalid_input'); })(),
      }));
      const prof = body.profile && typeof body.profile === 'object' ? profileRow(body.profile as Record<string, unknown>, new Date(d.now()).toISOString()) : {};
      delete (prof as Record<string, unknown>).onboarding_step;
      delete (prof as Record<string, unknown>).onboarded_at;

      // Çoğalma yok: aynı kimlikli kayıt varsa ATLANIR (üzerine yazılmaz)
      const ignore = 'resolution=ignore-duplicates,return=minimal';
      if (expenses.length) await write('expenses?on_conflict=id', token, 'POST', expenses, ignore);
      if (days.length) await write('day_plans?on_conflict=user_id,day', token, 'POST', days, ignore);
      if (items.length) await write('meal_plan_items?on_conflict=id', token, 'POST', items, ignore);
      let favOk = 0;
      for (const f of favs) {
        try {
          await setFavorite(f.kind, f.ref, true, token);
          favOk++;
        } catch (e) {
          if (!(e instanceof HttpError && e.status === 404)) throw e; // artık listede olmayan işletme/ürün atlanır
        }
      }
      await write('profiles?on_conflict=user_id', token, 'POST', { ...prof, local_import: 'imported', local_import_at: new Date(d.now()).toISOString() },
        'resolution=merge-duplicates,return=minimal');
      d.log('[hesap] cihaz verisi aktarıldı');
      send(res, 200, { ok: true, imported: { expenses: expenses.length, days: days.length, mealItems: items.length, favorites: favOk }, skippedFavorites: favs.length - favOk });
      return true;
    }

    const body = await readJson(req);
    switch (path) {
      case '/api/account/profile': {
        const row = profileRow(body, new Date(d.now()).toISOString());
        if ('localImport' in body && body.localImport === 'declined') Object.assign(row, { local_import: 'declined', local_import_at: new Date(d.now()).toISOString() });
        if (!Object.keys(row).length) throw new HttpError(400, 'invalid_input');
        await write('profiles?on_conflict=user_id', token, 'POST', row, 'resolution=merge-duplicates,return=minimal');
        break;
      }
      case '/api/account/day':
        await write('day_plans?on_conflict=user_id,day', token, 'POST', { day: v.day(body.day), budget_kurus: v.kurus(body.budget, 0), meals: v.meals(body.meals) },
          'resolution=merge-duplicates,return=minimal');
        break;
      case '/api/account/expense':
        await write('expenses?on_conflict=id', token, 'POST', expenseRow(body), 'resolution=merge-duplicates,return=minimal');
        break;
      case '/api/account/expense/delete':
        await write(`expenses?id=eq.${v.uuid(body.id)}`, token, 'DELETE');
        break;
      case '/api/account/meal-item':
        await write('meal_plan_items?on_conflict=id', token, 'POST', itemRow(body), 'resolution=merge-duplicates,return=minimal');
        break;
      case '/api/account/meal-item/delete':
        await write(`meal_plan_items?id=eq.${v.uuid(body.id)}`, token, 'DELETE');
        break;
      case '/api/account/meal-item/to-expense': {
        const r = await need().restRaw('rpc/meal_item_to_expense', {
          method: 'POST', userToken: token,
          body: { p_item: v.uuid(body.id), p_expense: v.uuid(body.expenseId), p_amount: v.kurus(body.amount), p_day: v.day(body.day), p_meal_key: v.mealKey(body.mealKey), p_label: v.optText(body.label, 120) },
        });
        await checkWrite(r);
        const expenseId = (await r.json().catch(() => null)) as string | null;
        send(res, 200, { ok: true, expenseId });
        return true;
      }
      case '/api/account/favorite': {
        const kind = v.oneOf(body.kind, ['venue', 'dish'] as const);
        const ref = (kind === 'venue' ? v.venueRef(body.ref) : v.dishRef(body.ref)) ?? (() => { throw new HttpError(400, 'invalid_input'); })();
        if (typeof body.on !== 'boolean') throw new HttpError(400, 'invalid_input');
        await setFavorite(kind, ref, body.on, token);
        break;
      }
      case '/api/account/consent': {
        const document = v.oneOf(body.document, v.DOCUMENTS);
        const action = v.oneOf(body.action, ['shown', 'accepted', 'granted', 'revoked'] as const);
        await write('consent_records', token, 'POST', { document, version: v.docVersion(body.version), action });
        break;
      }
      case '/api/account/delete': {
        limit(L.sensitive, 'delete:' + user.id);
        if (body.confirm !== 'HESABIMI SİL') throw new HttpError(400, 'confirm_required');
        // Silme, şifre doğrulamasıyla AÇILAN TAZE oturumun jetonuyla yapılır (eski/çalınmış jetonla silinemez)
        const fresh = await reauth(user, body.password, true);
        if (!fresh) throw new HttpError(502, 'auth_upstream_error');
        const r = await need().restRaw('rpc/delete_own_account', { method: 'POST', userToken: fresh, body: {} });
        if (!r.ok) await need().auth('logout?scope=local', { method: 'POST', userToken: fresh }).catch(() => undefined);
        await checkWrite(r);
        auth.forget(token);
        d.log('[hesap] hesap silindi'); // kimlik/e-posta yazılmaz
        send(res, 204, undefined);
        return true;
      }
      default:
        return false;
    }
    send(res, 204, undefined);
    return true;
  }

  return {
    async handle(req: IncomingMessage, res: ServerResponse, url: URL, ip: string): Promise<boolean> {
      const { pathname } = url;
      const m = req.method ?? 'GET';
      if (pathname.startsWith('/api/auth/') && m === 'POST') return authRoute(req, res, pathname, ip);
      if (pathname.startsWith('/api/account/')) return accountRoute(req, res, pathname, m);
      return false;
    },
    callbackPage(res: ServerResponse) {
      res.setHeader('Content-Security-Policy', CALLBACK_CSP);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(CB_HTML);
    },
  };
}
