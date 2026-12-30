/**
 * M49.1 · Sipariş platformları ve restoran bağlantıları — SUNUCU TARAFI.
 *
 * Kaynak sırası (her istekte):
 *  1) Supabase (delivery_platforms + restaurant_delivery_links): publishable anahtarla, RLS altında okunur →
 *     yalnız AKTİF platformlar ve aktif, bozuk olmayan bağlantılar gelir. 5 dk bellekte tutulur.
 *  2) Supabase'e ulaşılamazsa: son başarılı yanıt (bellek, yoksa diskteki kopya) → stale=true.
 *     Böylece panelden pasifleştirilen bir bağlantı, kesinti sırasında yerel dosyadan geri gelmez.
 *  3) Hiç başarılı okuma yoksa (ya da Supabase yapılandırılmadıysa): depodaki yerel dosyalar (src/data/delivery/*.json).
 *
 * İstemciye gizli hiçbir şey gitmez; Supabase adresi ve anahtarı yalnız sunucudadır. Yanıt, RLS'nin herkese açık
 * gördüğü alanlarla sınırlıdır (yönetici notları gönderilmez).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Supabase } from './supabase.ts';
import type { DeliveryData, DeliveryPlatform, RestaurantDeliveryLink, VerificationStatus } from '../../ai-app/src/lib/delivery.ts';

export type DeliverySource = 'supabase' | 'cache' | 'local';
export interface DeliveryPayload extends DeliveryData {
  source: DeliverySource;
  stale: boolean;
  /** Supabase'ten son başarılı okuma zamanı (ISO); yerel dosyada null */
  fetchedAt: string | null;
}

interface PlatformRow {
  id: string; name: string; kind: string; logo_key: string | null; brand_color: string | null; web_url: string | null;
  allowed_domains: string[] | null; is_active: boolean; sort_order: number;
}
interface LinkRow {
  platform_id: string; restaurant_url: string | null; branch_verified: boolean; is_active: boolean; last_verified_at: string | null;
  verification_status: string; branches: { slug: string | null } | null;
}

const STATUSES: readonly VerificationStatus[] = ['verified', 'listed', 'needs_review', 'broken', 'unverified'];
const HTTPS = /^https:\/\/[^\s]{1,500}$/;

export function loadLocalDelivery(): DeliveryData {
  const read = (name: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../ai-app/src/data/delivery/${name}`, import.meta.url)), 'utf8'));
  const strip = ({ note: _n, ...rest }: Record<string, unknown>) => rest;
  return {
    platforms: (read('platforms.json').platforms as Record<string, unknown>[]).map(strip) as unknown as DeliveryPlatform[],
    links: (read('links.json').links as Record<string, unknown>[]).map(strip) as unknown as RestaurantDeliveryLink[],
  };
}

function mapRows(platforms: PlatformRow[], links: LinkRow[]): DeliveryData {
  const ps: DeliveryPlatform[] = platforms
    .filter((p) => typeof p.id === 'string' && typeof p.name === 'string')
    .map((p) => ({
      id: p.id,
      name: p.name,
      kind: p.kind === 'own' ? 'own' : 'marketplace',
      logo: p.logo_key ?? null,
      brandColor: p.brand_color ?? null,
      webUrl: p.web_url && HTTPS.test(p.web_url) ? p.web_url : null,
      appLinks: null,
      isActive: p.is_active !== false,
      sortOrder: Number.isFinite(p.sort_order) ? p.sort_order : 100,
      allowedDomains: Array.isArray(p.allowed_domains) ? p.allowed_domains.filter((d) => typeof d === 'string') : [],
    }));
  const ids = new Set(ps.map((p) => p.id));
  const seen = new Set<string>();
  const ls: RestaurantDeliveryLink[] = [];
  for (const l of links) {
    const slug = l.branches?.slug;
    if (!slug || !ids.has(l.platform_id)) continue;
    const key = `${slug}|${l.platform_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    ls.push({
      restaurantId: slug,
      platformId: l.platform_id,
      restaurantUrl: l.restaurant_url && HTTPS.test(l.restaurant_url) ? l.restaurant_url : null,
      deepLink: null,
      branchVerified: l.branch_verified === true,
      isActive: l.is_active !== false,
      lastVerifiedAt: l.last_verified_at ?? null,
      verificationStatus: STATUSES.includes(l.verification_status as VerificationStatus) ? (l.verification_status as VerificationStatus) : 'unverified',
    });
  }
  return { platforms: ps, links: ls };
}

export interface DeliveryOptions {
  ttlMs?: number;
  now?: () => number;
  /** Son başarılı Supabase yanıtının saklanacağı dosya; null → yalnız bellek */
  cacheFile?: string | null;
  /** Testler: yerel yedek veri */
  local?: DeliveryData;
}

export function createDelivery(sb: Supabase | null, opts: DeliveryOptions = {}) {
  const ttl = opts.ttlMs ?? 5 * 60_000;
  const now = opts.now ?? Date.now;
  const cacheFile = opts.cacheFile ?? null;
  let mem: { at: number; data: DeliveryData } | null = null;
  let inflight: Promise<DeliveryData> | null = null;
  let lastError: string | null = null;

  const local = (): DeliveryPayload => ({ ...(opts.local ?? loadLocalDelivery()), source: 'local', stale: false, fetchedAt: null });

  function readDisk(): { at: number; data: DeliveryData } | null {
    if (!cacheFile) return null;
    try {
      const j = JSON.parse(readFileSync(cacheFile, 'utf8')) as { at?: number; data?: DeliveryData };
      return typeof j.at === 'number' && Array.isArray(j.data?.platforms) && Array.isArray(j.data?.links) ? { at: j.at, data: j.data as DeliveryData } : null;
    } catch {
      return null;
    }
  }
  function writeDisk(entry: { at: number; data: DeliveryData }) {
    if (!cacheFile) return;
    try {
      mkdirSync(dirname(cacheFile), { recursive: true });
      writeFileSync(cacheFile, JSON.stringify(entry));
    } catch {
      /* disk yazılamazsa bellek yeterli */
    }
  }

  async function load(s: Supabase): Promise<DeliveryData> {
    const [platforms, links] = await Promise.all([
      s.rest<PlatformRow[]>('delivery_platforms?select=id,name,kind,logo_key,brand_color,web_url,allowed_domains,is_active,sort_order&order=sort_order,id'),
      s.rest<LinkRow[]>('restaurant_delivery_links?select=platform_id,restaurant_url,branch_verified,is_active,last_verified_at,verification_status,branches!inner(slug)&order=platform_id'),
    ]);
    if (!Array.isArray(platforms) || !Array.isArray(links)) throw new Error('bad_shape');
    return mapRows(platforms, links);
  }

  return {
    lastError: () => lastError,
    invalidate() {
      if (mem) mem = { ...mem, at: 0 };
    },
    async get(): Promise<DeliveryPayload> {
      if (!sb) return local();
      if (mem && now() - mem.at < ttl) return { ...mem.data, source: 'supabase', stale: false, fetchedAt: new Date(mem.at).toISOString() };
      try {
        inflight ??= load(sb).finally(() => (inflight = null));
        const data = await inflight;
        mem = { at: now(), data };
        lastError = null;
        writeDisk(mem);
        return { ...data, source: 'supabase', stale: false, fetchedAt: new Date(mem.at).toISOString() };
      } catch (e) {
        lastError = e instanceof Error ? e.message : 'error';
        // Son başarılı canlı veri (bellek → disk); yerel dosyaya yalnız hiç başarılı okuma yoksa düşülür
        const last = mem ?? readDisk();
        if (last) return { ...last.data, source: mem ? 'supabase' : 'cache', stale: true, fetchedAt: new Date(last.at).toISOString() };
        return local();
      }
    },
  };
}
