/**
 * NEYSEK backend istemcisi — uygulamanın konuştuğu TEK dış servis.
 *
 * Güvenlik kuralı (docs/GUVENLIK.md): İstemci Supabase'e, OpenStreetMap'e, Gustu'ya veya Gemini'ye doğrudan
 * bağlanmaz. Burada yalnız kendi backend adresimiz bulunur (gizli değildir): VITE_NEYSEK_API_URL.
 * Tanımlı değilse gerçek veri modu kapalıdır ve uygulama yalnız demo veriyle çalışır.
 */
import type { DataProvider, Menu, Venue, VenueCategory, VenuePage } from './types';
import { ProviderNotConfiguredError } from './types';
import type { AreaInfo } from '../../lib/geo';

import { resolveApiBase } from '../../config/api';
import { LOCAL_BASE, localApi } from '../../config/localApi';

// Adres kuralları: src/config/api.ts (geliştirmede otomatik, paylaşım paketinde verilmezse misafir modu)
const BASE = resolveApiBase(import.meta.env);
// Sunum derlemesinde istekler ağa çıkmadan yerel örnek veri katmanına gider (config/localApi.ts)
export const apiConfigured = () => !!localApi() || !!BASE;
export const apiBase = () => (localApi() ? LOCAL_BASE : BASE);
/** Ağ isteği: sunum modunda yerel katman, aksi hâlde fetch (sunum dışı derlemelerde localApi() daima null) */
export function transport(path: string, init: RequestInit): Promise<Response> {
  const local = localApi();
  return local ? local(path, init) : fetch(`${BASE}${path}`, init);
}

/** Oturum açıksa asistan isteklerine erişim jetonu eklenir (kota hesap bazlı tutulur). Bkz. features/account/session.ts */
let authProvider: (() => Promise<string | null>) | null = null;
export function setAuthProvider(fn: (() => Promise<string | null>) | null) {
  authProvider = fn;
}

export class ApiError extends Error {
  status: number;
  /** Sunucunun döndürdüğü hata kodu (ör. 'catalog_unavailable' = veritabanına ulaşılamadı) */
  code: string | null;
  /** 429'da sunucunun önerdiği bekleme (sn) */
  retryAfter?: number;
  constructor(status: number, code: string | null = null) {
    super(`NEYSEK API ${status}`);
    this.status = status;
    this.code = code;
  }
}

/** Bağlantı hatasında kullanıcıya gösterilecek kısa açıklama (teknik ayrıntı/adres içermez). */
export function apiErrorText(e: unknown): string {
  const status = e instanceof ApiError ? e.status : 0;
  const code = e instanceof ApiError ? e.code : null;
  if (code === 'catalog_unavailable') return 'Restoran veritabanına şu an ulaşılamıyor. Biraz sonra yeniden dene.';
  if (status === 429) return `Çok hızlı mesaj gönderiyorsun. ${e instanceof ApiError && e.retryAfter ? `${e.retryAfter} sn sonra` : 'Biraz sonra'} yeniden dene.`;
  if (code === 'busy') return 'Önceki mesajın hâlâ yanıtlanıyor; lütfen bekle.';
  if (code === 'message_too_long') return 'Mesajın çok uzun; en fazla 500 karakter yazabilirsin.';
  if (status === 503) return 'Gerçek veri servisi şu an yapılandırılmamış ya da kullanılamıyor.';
  if (status === 0) return 'NEYSEK sunucusuna ulaşılamadı. İnternet bağlantını kontrol edip yeniden dene.';
  return 'Sunucu beklenmeyen bir hata verdi. Biraz sonra yeniden dene.';
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { signal });
}

/* ───────── Katalog önbelleği (Aşama 7.2.7 · M10) ─────────
   Yalnız HERKESE AÇIK, kişiye özel olmayan katalog GET'leri önbelleğe alınır: işletme listesi, işletme, menü, bütçe kataloğu.
   Bu isteklerde oturum jetonu hiç gönderilmez (credentials: 'omit'), yanıt bütün kullanıcılar için aynıdır; hesap verisi,
   değerlendirme yazma ve asistan istekleri bu yoldan GEÇMEZ. Böylece kullanıcılar/oturumlar arasında veri karışamaz.
   - Aynı adrese eşzamanlı istekler tek ağ isteğinde birleşir.
   - Başarılı yanıt 5 dk bellekte tutulur (sunucunun kendi önbellek süresiyle aynı); hata yanıtı tutulmaz.
   - Yalnız bellekte: uygulama kapanınca silinir; diske/depolamaya yazılmaz. */
const CACHEABLE = /^\/api\/(venues(\/[^/?]+(\/menu)?)?|catalog|areas)(\?|$)/;
const CACHE_TTL_MS = 5 * 60_000;
const CACHE_MAX = 120;
const cache = new Map<string, { at: number; value?: unknown; pending?: Promise<unknown> }>();
export function clearApiCache(): void {
  cache.clear();
}
/** Önbellekte taze yanıt var mı? (ekran, tam ekran yükleme göstermeye gerek olup olmadığına bununla karar verir) */
export function isApiCached(path: string): boolean {
  const hit = cache.get(path);
  return !!hit && hit.value !== undefined && Date.now() - hit.at < CACHE_TTL_MS;
}
const aborted = () => Object.assign(new Error('aborted'), { name: 'AbortError' });

async function request<T>(path: string, opts: { signal?: AbortSignal; body?: unknown } = {}): Promise<T> {
  if (!apiConfigured()) throw new ProviderNotConfiguredError('api');
  if (opts.body !== undefined || !CACHEABLE.test(path)) return fetchJson<T>(path, opts);
  if (opts.signal?.aborted) throw aborted();
  const now = Date.now();
  let hit = cache.get(path);
  if (hit && hit.value !== undefined && now - hit.at >= CACHE_TTL_MS) hit = undefined;
  if (!hit) {
    // Paylaşılan istek çağıranın iptal sinyaline bağlanmaz: bir ekran kapanınca diğerinin beklediği yanıt düşmesin
    const pending = fetchJson<T>(path, {}).then(
      (value) => {
        cache.set(path, { at: Date.now(), value });
        if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
        return value;
      },
      (e) => {
        cache.delete(path);
        throw e;
      },
    );
    hit = { at: now, pending };
    cache.set(path, hit);
  }
  if (hit.value !== undefined) return hit.value as T;
  const signal = opts.signal;
  if (!signal) return hit.pending as Promise<T>;
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(aborted());
    signal.addEventListener('abort', onAbort, { once: true });
    (hit!.pending as Promise<T>).then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

async function fetchJson<T>(path: string, opts: { signal?: AbortSignal; body?: unknown } = {}): Promise<T> {
  const { signal, body } = opts;
  const token = path.startsWith('/api/assistant/') && authProvider ? await authProvider().catch(() => null) : null;
  let res: Response;
  try {
    res = await transport(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: 'omit',
      signal,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
    throw new ApiError(0); // ağ / bağlantı hatası
  }
  if (!res.ok) {
    let code: string | null = null;
    try {
      const j = (await res.json()) as { error?: unknown };
      code = typeof j?.error === 'string' && /^[a-z_]{1,40}$/.test(j.error) ? j.error : null;
    } catch {
      /* gövde JSON değil */
    }
    const ra = Number(res.headers.get('Retry-After'));
    throw Object.assign(new ApiError(res.status, code), Number.isFinite(ra) && ra > 0 ? { retryAfter: ra } : {});
  }
  return (await res.json()) as T;
}

export interface VenueListParams {
  lat?: number;
  lon?: number;
  category?: VenueCategory;
  q?: string;
  page?: number;
  pageSize?: number;
  /** 0 → marka gruplaması yok (her şube ayrı) */
  group?: 0;
}

const qs = (o: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '') p.set(k, String(v));
  return p.toString();
};

export const api = {
  /** M49.1: sipariş platformları ve restoran bağlantıları (sunucu Supabase'ten okur; istemcide anahtar yoktur) */
  delivery: (signal?: AbortSignal) => get<{ platforms: unknown[]; links: unknown[]; source: 'supabase' | 'cache' | 'local'; stale: boolean; fetchedAt: string | null }>('/api/delivery', signal),
  venues: (p: VenueListParams, signal?: AbortSignal) => get<VenuePage>(`/api/venues?${qs({ ...p })}`, signal),
  venue: (id: string, here?: { lat: number; lon: number } | null, signal?: AbortSignal) =>
    get<{ venue: Venue; attribution: VenuePage['attribution'] }>(`/api/venues/${encodeURIComponent(id)}?${qs({ lat: here?.lat, lon: here?.lon })}`, signal),
  /** Aşama 7.2.8: konum seçimi için mahalle/yer listesi */
  areas: (signal?: AbortSignal) => get<{ areas: AreaInfo[]; locate?: 'off' | 'nominatim' }>('/api/areas', signal),
  /** M15: yaklaşık konum (3 ondalık) → resmî mahalle. Sunucu konumu kaydetmez. */
  locateArea: (c: { lat: number; lon: number }, signal?: AbortSignal) =>
    request<{ status: 'found' | 'unknown' | 'outside' | 'disabled' | 'unavailable'; mahalle?: { id: string; label: string }; attribution?: string }>('/api/areas/locate', { body: c, signal }),
  catalog: (signal?: AbortSignal) => get<{ generatedAt: string; entries: { venue: Venue; menu: Menu }[] }>('/api/catalog', signal),
  menu: (id: string, signal?: AbortSignal) => get<{ menu: Menu | null; allergenNotice: string }>(`/api/venues/${encodeURIComponent(id)}/menu`, signal),
  /** Asistan: yanıt sunucuda üretilir (Gemini anahtarı tarayıcıya hiç gelmez) */
  assistantChat: <T>(body: unknown, signal?: AbortSignal) => request<T>('/api/assistant/chat', { body, signal }),
  assistantStatus: <T>(signal?: AbortSignal) => get<T>('/api/assistant/status', signal),
};

export const apiProvider: DataProvider = {
  id: 'api',
  label: 'NEYSEK sunucusu',
  isDemo: false,
  capabilities: { discovery: true, menus: true, prices: true, allergens: true },
  isConfigured: apiConfigured,
  async findVenues(q) {
    return (await api.venues({ lat: q.near?.lat, lon: q.near?.lon, q: q.cuisine, pageSize: q.limit })).venues;
  },
  async getMenu(venueId) {
    return (await api.menu(venueId)).menu;
  },
};
