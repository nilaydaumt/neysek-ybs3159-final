/**
 * Supabase'e SUNUCU TARAFINDAN erişim (bağımlılıksız; fetch ile PostgREST ve Auth uç noktaları).
 *
 * En az yetki ilkesi:
 *  - Herkese açık okuma: publishable anahtar → RLS'nin "herkes okuyabilir" kuralları geçerli.
 *  - Kullanıcıya ait veri: kullanıcının kendi erişim jetonu (JWT) iletilir → RLS "yalnız kendi satırın" kuralı geçerli.
 *  - Secret / service_role anahtarı RLS'yi aşar; yalnız açık yetki kontrolünden (requireRole) sonra, yönetim işlerinde.
 *
 * Hata mesajları Supabase URL'sini, anahtarı veya ham yanıtı içermez.
 */
import type { SupabaseConfig } from './config.ts';

export type FetchLike = typeof fetch;

export class UpstreamError extends Error {
  status: number;
  constructor(status: number, code: string) {
    super(code);
    this.name = 'UpstreamError';
    this.status = status;
  }
}

export interface SbRequest {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /** Kullanıcının erişim jetonu (RLS kullanıcı adına çalışır) */
  userToken?: string;
  /** true ise secret anahtar kullanılır — YALNIZ requireRole sonrası */
  privileged?: boolean;
  body?: unknown;
  headers?: Record<string, string>;
}

export function createSupabase(cfg: SupabaseConfig, fetchImpl: FetchLike = fetch) {
  const call = async (path: string, opts: SbRequest = {}): Promise<Response> => {
    if (opts.privileged && !cfg.secretKey) throw new UpstreamError(503, 'not_configured');
    const key = opts.privileged ? cfg.secretKey! : cfg.publishableKey;
    const headers: Record<string, string> = { apikey: key, Accept: 'application/json', ...opts.headers };
    if (opts.userToken) headers.Authorization = `Bearer ${opts.userToken}`;
    else if (opts.privileged) headers.Authorization = `Bearer ${key}`;
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    let res: Response;
    try {
      res = await fetchImpl(`${cfg.url}${path}`, {
        method: opts.method ?? 'GET',
        headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new UpstreamError(502, 'upstream_unreachable');
    }
    return res;
  };

  return {
    /** PostgREST: /rest/v1/<path> */
    async rest<T>(path: string, opts: SbRequest = {}): Promise<T> {
      const res = await call(`/rest/v1/${path}`, opts);
      if (!res.ok) throw new UpstreamError(res.status === 401 ? 401 : res.status === 403 ? 403 : 502, res.status === 401 ? 'unauthorized' : 'upstream_error');
      return (await res.json()) as T;
    },
    /** PostgREST ham yanıt (yazma işlemleri; durum kodu çağırana bırakılır) */
    restRaw(path: string, opts: SbRequest = {}) {
      return call(`/rest/v1/${path}`, opts);
    },
    /** Auth (GoTrue): /auth/v1/<path> — yanıt durumu çağırana bırakılır */
    auth(path: string, opts: SbRequest = {}) {
      return call(`/auth/v1/${path}`, opts);
    },
    /** Depolama yükleme (YALNIZ kullanıcının kendi jetonuyla; depolama politikaları yetkiyi denetler) */
    async storageUpload(bucket: string, path: string, bytes: Uint8Array, contentType: string, userToken: string): Promise<Response> {
      try {
        return await fetchImpl(`${cfg.url}/storage/v1/object/${bucket}/${path}`, {
          method: 'POST',
          headers: { apikey: cfg.publishableKey, Authorization: `Bearer ${userToken}`, 'Content-Type': contentType, 'x-upsert': 'false', 'Cache-Control': '31536000' },
          body: bytes,
          signal: AbortSignal.timeout(15000),
        });
      } catch {
        throw new UpstreamError(502, 'upstream_unreachable');
      }
    },
    /** Herkese açık depolama nesnesi (görsel vekili; proje adresi istemciye verilmez) */
    async storagePublic(bucket: string, path: string): Promise<Response> {
      try {
        return await fetchImpl(`${cfg.url}/storage/v1/object/public/${bucket}/${path}`, { signal: AbortSignal.timeout(8000) });
      } catch {
        throw new UpstreamError(502, 'upstream_unreachable');
      }
    },
    /** Depolamadaki nesnenin herkese açık adresi (yalnız veritabanında saklanır; API yanıtlarında yer almaz) */
    storagePublicUrl(bucket: string, path: string) {
      return `${cfg.url}/storage/v1/object/public/${bucket}/${path}`;
    },
  };
}

export type Supabase = ReturnType<typeof createSupabase>;
