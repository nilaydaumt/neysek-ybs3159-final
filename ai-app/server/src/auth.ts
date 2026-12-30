/**
 * Kimlik doğrulama ve yetkilendirme.
 *
 *  - İstemci yalnız kendi backend'imize "Authorization: Bearer <erişim jetonu>" gönderir.
 *  - Jeton, Supabase Auth'a SUNUCUDAN sorularak doğrulanır (GET /auth/v1/user). Kısa süreli önbellek
 *    (en çok 60 sn) jetonun kendisini değil SHA-256 özetini anahtar olarak tutar.
 *  - Roller YALNIZ app_metadata.roles alanından okunur. user_metadata'yı kullanıcı kendisi değiştirebildiği
 *    için yetki kararında ASLA kullanılmaz.
 */
import { createHash } from 'node:crypto';
import type { Supabase } from './supabase.ts';

export interface AuthUser {
  id: string;
  email: string | null;
  roles: string[];
  /** Kayıtta yazılan görünen ad (user_metadata) — YALNIZ görüntüleme önerisi; yetki kararında ASLA kullanılmaz */
  nameHint?: string | null;
}

export class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

const TOKEN_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const CACHE_MS = 60_000;

export function bearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const m = /^Bearer ([^\s]+)$/.exec(header);
  if (!m || m[1].length > 4096 || !TOKEN_RE.test(m[1])) return null;
  return m[1];
}

export function createAuth(sb: Supabase | null, now: () => number = Date.now) {
  const cache = new Map<string, { at: number; user: AuthUser }>();
  const digest = (t: string) => createHash('sha256').update(t).digest('hex');

  async function verify(token: string): Promise<AuthUser | null> {
    if (!sb) throw new HttpError(503, 'auth_not_configured');
    const k = digest(token);
    const hit = cache.get(k);
    if (hit && now() - hit.at < CACHE_MS) return hit.user;
    const res = await sb.auth('user', { userToken: token });
    if (res.status === 401 || res.status === 403) return null;
    if (!res.ok) throw new HttpError(502, 'auth_upstream_error');
    const u = (await res.json()) as { id?: string; email?: string; app_metadata?: { roles?: unknown }; user_metadata?: { display_name?: unknown } };
    if (!u.id) return null;
    const roles = Array.isArray(u.app_metadata?.roles) ? u.app_metadata!.roles.filter((r): r is string => typeof r === 'string') : [];
    const dn = u.user_metadata?.display_name;
    const nameHint = typeof dn === 'string' && /^[^\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]{2,30}$/.test(dn.trim()) ? dn.trim() : null;
    const user: AuthUser = { id: u.id, email: u.email ?? null, roles, nameHint };
    if (cache.size > 5000) cache.clear();
    cache.set(k, { at: now(), user });
    return user;
  }

  return {
    /** Kimlik doğrulama zorunlu; geçersiz/eksik jeton → 401 */
    async requireUser(authorization: string | undefined): Promise<AuthUser> {
      const token = bearerToken(authorization);
      if (!token) throw new HttpError(401, 'unauthorized');
      const user = await verify(token);
      if (!user) throw new HttpError(401, 'unauthorized');
      return user;
    },
    forget(token: string) {
      cache.delete(digest(token));
    },
  };
}

/** Yetkilendirme: rol yoksa 403. (ör. menü/fiyat doğrulama → 'editor') */
export function requireRole(user: AuthUser, role: string): void {
  if (!user.roles.includes(role)) throw new HttpError(403, 'forbidden');
}

/** Sahiplik kontrolü: kullanıcı yalnız kendi kaydına erişir (RLS'ye ek, ikinci savunma hattı). */
export function requireOwner(user: AuthUser, ownerId: string): void {
  if (user.id !== ownerId) throw new HttpError(403, 'forbidden');
}
