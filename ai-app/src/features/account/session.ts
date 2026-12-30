/**
 * Hesap oturumu (istemci).
 *
 *  - Erişim jetonu YALNIZ bellekte tutulur (sayfa kapanınca silinir).
 *  - Oturumun kalıcı olması için yenileme jetonu bu cihazda saklanır ("neysek.auth.v1"); çıkışta silinir.
 *    Supabase her yenilemede yeni bir yenileme jetonu verir (eskisi geçersizleşir).
 *  - Şifre hiçbir zaman saklanmaz. Jetonlar konsola/günlüğe yazılmaz.
 *  - Oturum süresi dolarsa (yenileme reddedilir) dinleyiciler uyarılır; uygulama giriş ekranına döner.
 *  - İstekler yalnız kendi NEYSEK sunucumuza gider; Supabase'e tarayıcıdan doğrudan bağlanılmaz.
 */
import { apiBase, setAuthProvider, transport } from '../../data/providers/api';

const KEY = 'neysek.auth.v1';
interface Stored {
  v: 1;
  refreshToken: string;
  userId: string;
  email: string;
}
export interface SessionPayload {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: { id: string; email: string | null };
}

export class AccountError extends Error {
  status: number;
  code: string | null;
  constructor(status: number, code: string | null) {
    super(`hesap ${status}`);
    this.status = status;
    this.code = code;
  }
}

let memoryStore: string | null = null;
function readStored(): Stored | null {
  try {
    const raw = (typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null) ?? memoryStore;
    const j = raw ? (JSON.parse(raw) as Stored) : null;
    return j && j.v === 1 && typeof j.refreshToken === 'string' && typeof j.userId === 'string' ? j : null;
  } catch {
    return null;
  }
}
function writeStored(s: Stored | null) {
  memoryStore = s ? JSON.stringify(s) : null;
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {
    /* depolama yoksa yalnız bellek */
  }
}

let stored: Stored | null = readStored();
let access: { token: string; exp: number } | null = null;
let refreshing: Promise<string | null> | null = null;
const expiredListeners = new Set<() => void>();

export const storedAccount = () => (stored ? { userId: stored.userId, email: stored.email } : null);
export function onSessionExpired(cb: () => void): () => void {
  expiredListeners.add(cb);
  return () => expiredListeners.delete(cb);
}

export function startSession(p: SessionPayload): void {
  if (!p.accessToken || !p.refreshToken || !p.user?.id) throw new AccountError(502, 'bad_session');
  access = { token: p.accessToken, exp: Date.now() + Math.max(60, Number(p.expiresIn) || 3600) * 1000 };
  stored = { v: 1, refreshToken: p.refreshToken, userId: p.user.id, email: p.user.email ?? '' };
  writeStored(stored);
}

/** Oturumu bu cihazdan siler (jetonlar dahil). Sunucuya çıkış isteğini çağıran gönderir. */
export function endSession(): void {
  access = null;
  stored = null;
  refreshing = null;
  writeStored(null);
}

function expire() {
  endSession();
  for (const cb of [...expiredListeners]) cb();
}

async function raw(path: string, init: RequestInit): Promise<Response> {
  if (!apiBase()) throw new AccountError(503, 'not_configured');
  try {
    return await transport(path, { credentials: 'omit', ...init });
  } catch {
    throw new AccountError(0, 'offline');
  }
}

async function errorOf(res: Response): Promise<AccountError> {
  let code: string | null = null;
  try {
    const j = (await res.json()) as { error?: unknown };
    code = typeof j?.error === 'string' && /^[a-z_]{1,40}$/.test(j.error) ? j.error : null;
  } catch {
    /* gövde yok */
  }
  return new AccountError(res.status, code);
}

/** Geçerli erişim jetonu; süresi dolmak üzereyse yenilenir. Oturum yoksa null. */
export async function accessToken(force = false): Promise<string | null> {
  if (!stored) return null;
  if (!force && access && access.exp - Date.now() > 60_000) return access.token;
  if (!refreshing) {
    const rt = stored.refreshToken;
    refreshing = (async () => {
      const res = await raw('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
      });
      if (res.status === 401 || res.status === 400) {
        expire();
        throw new AccountError(401, 'session_expired');
      }
      if (!res.ok) throw await errorOf(res);
      const p = (await res.json()) as SessionPayload;
      if (stored && p.user?.id !== stored.userId) {
        expire();
        throw new AccountError(401, 'session_expired');
      }
      startSession(p);
      return p.accessToken;
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

/** Asistan istekleri de (kota hesap bazlı) oturum jetonunu kullanır */
setAuthProvider(() => (stored ? accessToken() : Promise.resolve(null)));

export interface CallOpts {
  method?: 'GET' | 'POST';
  body?: unknown;
  /** Oturum gerekli mi (varsayılan: evet) */
  auth?: boolean;
  token?: string;
}

/** NEYSEK sunucusuna istek. 401'de bir kez jeton yenilenip tekrar denenir; yine 401 ise oturum sona erer. */
export async function call<T = void>(path: string, opts: CallOpts = {}): Promise<T> {
  const needAuth = opts.auth !== false;
  const go = async (token: string | null) =>
    raw(path, {
      method: opts.method ?? (opts.body === undefined ? 'GET' : 'POST'),
      headers: {
        Accept: 'application/json',
        ...(opts.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(opts.body === undefined ? {} : { body: JSON.stringify(opts.body) }),
    });
  let token = opts.token ?? (needAuth ? await accessToken() : null);
  if (needAuth && !token) throw new AccountError(401, 'session_expired');
  let res = await go(token);
  if (res.status === 401 && needAuth && !opts.token) {
    token = await accessToken(true);
    res = await go(token);
    if (res.status === 401) {
      expire();
      throw new AccountError(401, 'session_expired');
    }
  }
  if (!res.ok) throw await errorOf(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Kullanıcıya gösterilecek Türkçe hata açıklaması (teknik ayrıntı/adres içermez) */
export function accountErrorText(e: unknown): string {
  const err = e instanceof AccountError ? e : null;
  switch (err?.code) {
    case 'offline':
      return 'NEYSEK sunucusuna ulaşılamadı. İnternet bağlantını ve sunucunun açık olduğunu kontrol et.';
    case 'invalid_credentials':
      return 'E-posta adresi ya da şifre hatalı.';
    case 'email_not_confirmed':
      return 'E-posta adresin henüz doğrulanmadı. Gelen kutundaki bağlantıya tıkla ya da koddan doğrula.';
    case 'weak_password':
      return 'Şifre çok zayıf: en az 8 karakter olmalı; harf, rakam ve simgeden en az ikisini içermeli.';
    case 'same_password':
      return 'Yeni şifre eskisiyle aynı olamaz.';
    case 'invalid_code':
      return 'Kod hatalı ya da süresi dolmuş. Yeni bir kod iste.';
    case 'email_rate_limited':
      return 'Şu an e-posta gönderilemiyor (gönderim sınırı). Bir süre sonra yeniden dene.';
    case 'rate_limited':
      return 'Çok fazla deneme yapıldı. Biraz bekleyip yeniden dene.';
    case 'session_expired':
    case 'unauthorized':
      return 'Oturumun sona erdi. Lütfen yeniden giriş yap.';
    case 'reauth_required':
      return 'Bu işlem için yeniden giriş yapman gerekiyor.';
    case 'consent_required':
      return 'Aktarım için açık seçimin gerekiyor.';
    case 'confirm_required':
      return 'Onay metnini eksiksiz yaz.';
    case 'auth_not_configured':
    case 'not_configured':
      return 'Hesap sistemi bu sunucuda yapılandırılmamış.';
    case 'invalid_input':
      return 'Girilen bilgilerden biri geçersiz. Kontrol edip yeniden dene.';
    case 'forbidden':
      return 'Bu işlem için yetkin yok.';
  }
  if (err && (err.status === 502 || err.status === 503)) return 'Hesap servisine şu an ulaşılamıyor. Değişikliklerin bu cihazda bekletiliyor.';
  return 'Beklenmeyen bir hata oluştu. Biraz sonra yeniden dene.';
}
