/**
 * Yönetim paneli istemcisi (Aşama 6.3).
 *  - Uygulamanın oturumundan AYRIDIR: erişim jetonu yalnız bellekte, yenileme jetonu yalnız bu sekmenin oturum deposunda
 *    (sekme kapanınca silinir). Şifre saklanmaz; jetonlar konsola yazılmaz.
 *  - Yetki kontrolü burada yalnız görünüm içindir; asıl denetim sunucu ve veritabanındadır (rol, RLS, işlem geçmişi).
 */
import { resolveApiBase } from '../config/api';

const BASE = resolveApiBase(import.meta.env);
const KEY = 'neysek.admin.v1';
export const apiBase = () => BASE;

export interface AdminUser {
  id: string;
  email: string | null;
  roles: string[];
}
export class AdminApiError extends Error {
  status: number;
  code: string | null;
  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let access: { token: string; exp: number } | null = null;
let refreshing: Promise<string> | null = null;
const expired = new Set<() => void>();
export function onExpired(f: () => void): () => void {
  expired.add(f);
  return () => {
    expired.delete(f);
  };
}

const store = {
  get: (): string | null => {
    try {
      return sessionStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set: (v: string | null) => {
    try {
      if (v) sessionStorage.setItem(KEY, v);
      else sessionStorage.removeItem(KEY);
    } catch {
      /* depolama kapalı: oturum yalnız bellekte */
    }
  },
};

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-posta adresi ya da şifre hatalı.',
  email_not_confirmed: 'E-posta adresi henüz doğrulanmamış.',
  rate_limited: 'Çok fazla deneme yapıldı. Biraz bekleyip yeniden dene.',
  forbidden: 'Bu hesabın yönetim yetkisi yok.',
  unauthorized: 'Oturumun sona erdi. Yeniden giriş yap.',
  session_expired: 'Oturumun sona erdi. Yeniden giriş yap.',
  not_configured: 'Sunucu veritabanına bağlı değil.',
  offline: 'NEYSEK sunucusuna ulaşılamadı. Sunucunun açık olduğunu kontrol et.',
};

async function raw(path: string, init: RequestInit): Promise<Response> {
  if (!BASE) throw new AdminApiError(503, 'not_configured', 'Panel bir NEYSEK sunucu adresiyle derlenmedi.');
  try {
    return await fetch(BASE + path, { credentials: 'omit', ...init });
  } catch {
    throw new AdminApiError(0, 'offline', MESSAGES.offline);
  }
}
async function fail(res: Response): Promise<never> {
  const j = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
  const code = typeof j.error === 'string' ? j.error : null;
  throw new AdminApiError(res.status, code, j.message ?? (code && MESSAGES[code]) ?? (res.status >= 500 ? 'Sunucu şu an yanıt veremiyor.' : 'İşlem tamamlanamadı.'));
}

interface Session {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}
function start(s: Session) {
  access = { token: s.accessToken, exp: Date.now() + Math.max(60, Number(s.expiresIn) || 3600) * 1000 };
  store.set(s.refreshToken);
}
function end() {
  access = null;
  store.set(null);
}

async function token(force = false): Promise<string> {
  if (!force && access && access.exp - Date.now() > 60_000) return access.token;
  const rt = store.get();
  if (!rt) throw new AdminApiError(401, 'session_expired', MESSAGES.session_expired);
  refreshing ??= (async () => {
    const res = await raw('/api/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: rt }) });
    if (!res.ok) {
      end();
      expired.forEach((f) => f());
      throw new AdminApiError(401, 'session_expired', MESSAGES.session_expired);
    }
    const s = (await res.json()) as Session;
    start(s);
    return s.accessToken;
  })().finally(() => (refreshing = null));
  return refreshing;
}

export const hasStoredSession = () => !!store.get();

export async function login(email: string, password: string): Promise<AdminUser> {
  const res = await raw('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  if (!res.ok) await fail(res);
  start((await res.json()) as Session);
  try {
    return await session();
  } catch (e) {
    await logout(); // yetkisiz hesabın oturumu panelde tutulmaz
    throw e;
  }
}
export async function logout(): Promise<void> {
  const t = access?.token;
  end();
  if (t) await raw('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${t}` } }).catch(() => undefined);
}

/** Yönetim API'si çağrısı (GET: body yok · POST: body nesnesi) */
export async function call<T>(path: string, body?: unknown): Promise<T> {
  const go = async (t: string) =>
    raw(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${t}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  let res = await go(await token());
  if (res.status === 401) res = await go(await token(true));
  if (!res.ok) await fail(res);
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
export const session = () => call<{ user: AdminUser }>('/api/admin/session').then((r) => r.user);
