/**
 * M49 · Sipariş platformları — veri odaklı çekirdek (arayüzden bağımsız, saf işlevler).
 *
 * Veri iki dosyadadır: src/data/delivery/platforms.json (platform kataloğu) ve links.json (restoran ↔ platform).
 * Aynı alanlar ileride Supabase'teki delivery_platforms / restaurant_delivery_links tablolarından gelebilir
 * (supabase/migrations/20261226001600_delivery_links.sql); arayüz yalnız buradaki işlevleri kullanır.
 *
 * Güvenlik kuralları:
 *  - Yalnız https ve platformun izinli alan adlarındaki adresler açılır (isAllowedUrl). Başka her şey reddedilir.
 *  - Şubesi doğrulanmamış kayıt ASLA doğrudan restoran bağlantısı olarak sunulmaz; en fazla "Platformda ara" olur.
 *  - Aynı restoran + platform ikinci kez tanımlanamaz (ilk kayıt geçerli; sorun doğrulama raporuna düşer).
 */
import platformsFile from '../data/delivery/platforms.json';
import linksFile from '../data/delivery/links.json';

export type VerificationStatus = 'verified' | 'listed' | 'needs_review' | 'broken' | 'unverified';

export interface DeliveryPlatform {
  id: string;
  name: string;
  /** 'marketplace' = çok restoranlı platform · 'own' = restoranın kendi sipariş sitesi */
  kind: 'marketplace' | 'own';
  /** Kullanımı izinli logo dosyasının anahtarı; yoksa ad tipografik olarak yazılır (uydurma logo çizilmez) */
  logo: string | null;
  brandColor: string | null;
  webUrl: string | null;
  appLinks: { ios: string | null; android: string | null; universal?: boolean } | null;
  isActive: boolean;
  sortOrder: number;
  allowedDomains: string[];
}

export interface RestaurantDeliveryLink {
  restaurantId: string;
  platformId: string;
  restaurantUrl: string | null;
  deepLink: string | null;
  branchVerified: boolean;
  isActive: boolean;
  lastVerifiedAt: string | null;
  verificationStatus: VerificationStatus;
  note?: string;
}

export interface DeliveryData {
  platforms: DeliveryPlatform[];
  links: RestaurantDeliveryLink[];
}

/** Kullanıcıya sunulan seçenek */
export interface OrderOption {
  platform: DeliveryPlatform;
  /**
   * 'direct'  = doğrulanmış şube sayfası
   * 'search'  = restoranın bu platformda bulunduğu görüldü ama şube sayfası kesin değil → platform ana sayfası
   * 'generic' = restoranla ilgili HİÇBİR bilgi yok; yalnız platformun genel sayfası (restoran orada olmayabilir)
   */
  mode: 'direct' | 'search' | 'generic';
  /** Açılacak adres (her zaman izinli alan adında, https) */
  url: string;
}

export const LOCAL_DELIVERY: DeliveryData = {
  platforms: platformsFile.platforms as DeliveryPlatform[],
  links: linksFile.links as RestaurantDeliveryLink[],
};

const hostOf = (url: string): string | null => {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.username && !u.password ? u.hostname.toLowerCase() : null;
  } catch {
    return null;
  }
};

/** Alan adı izinli mi? (tam eşleşme ya da alt alan adı: "www.getir.com" → "getir.com") */
export function hostAllowed(host: string, allowed: readonly string[]): boolean {
  const h = host.toLowerCase();
  return allowed.some((d) => {
    const a = d.toLowerCase();
    return h === a || h.endsWith('.' + a);
  });
}

/** https + izinli alan adı. 'own' türünde izinli alan adı bağlantının kendi kaydından gelmez: links.json'daki kayıt için platforma eklenir. */
export function isAllowedUrl(url: string | null | undefined, platform: Pick<DeliveryPlatform, 'allowedDomains'>): boolean {
  if (!url) return false;
  const host = hostOf(url);
  return !!host && hostAllowed(host, platform.allowedDomains);
}

export const linkKey = (l: Pick<RestaurantDeliveryLink, 'restaurantId' | 'platformId'>) => `${l.restaurantId}|${l.platformId}`;

/** Bir kaydın doğrudan şube bağlantısı olarak sunulabilmesi için TÜM koşullar */
export function isDirect(l: RestaurantDeliveryLink, p: DeliveryPlatform): boolean {
  return l.isActive && p.isActive && l.branchVerified && l.verificationStatus === 'verified' && isAllowedUrl(l.restaurantUrl, p);
}

/** Bir restoran için sunulacak seçenekler: önce doğrudan bağlantılar, sonra "Platformda ara"; platform sırasına göre */
export function optionsFor(restaurantId: string | null | undefined, data: DeliveryData = LOCAL_DELIVERY): OrderOption[] {
  if (!restaurantId) return [];
  const platforms = new Map(data.platforms.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const out: OrderOption[] = [];
  for (const l of data.links) {
    if (l.restaurantId !== restaurantId) continue;
    const p = platforms.get(l.platformId);
    // Pasif platform/kayıt, bilinmeyen platform, bozuk kayıt ve mükerrer eşleşme sunulmaz
    if (!p || !p.isActive || !l.isActive || l.verificationStatus === 'broken' || l.verificationStatus === 'unverified') continue;
    if (seen.has(linkKey(l))) continue;
    seen.add(linkKey(l));
    if (isDirect(l, p)) out.push({ platform: p, mode: 'direct', url: l.restaurantUrl! });
    // Şubesi kesinleşmemiş ama platformda bulunduğu görülen kayıt: yalnız platformun kendi ana sayfası açılır
    else if ((l.verificationStatus === 'listed' || l.verificationStatus === 'needs_review') && isAllowedUrl(p.webUrl, p)) out.push({ platform: p, mode: 'search', url: p.webUrl! });
  }
  return out.sort((a, b) => (a.mode === b.mode ? a.platform.sortOrder - b.platform.sortOrder : a.mode === 'direct' ? -1 : 1));
}

/**
 * Restoran için hiçbir doğrudan bağlantı yoksa kullanıcı çıkmazda kalmasın diye: aktif platformların GENEL sayfaları.
 * Bu seçenekler restoranın o platformda bulunduğunu söylemez; arayüz bunu açıkça ayrı gösterir.
 * `exclude`: zaten listelenmiş platformlar (iki kez gösterilmez).
 */
export function genericOptions(data: DeliveryData = LOCAL_DELIVERY, exclude: ReadonlySet<string> = new Set()): OrderOption[] {
  return data.platforms
    .filter((p) => p.isActive && p.kind === 'marketplace' && !exclude.has(p.id) && isAllowedUrl(p.webUrl, p))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((p) => ({ platform: p, mode: 'generic' as const, url: p.webUrl! }));
}

/**
 * Sunulacak tam liste: doğrudan → "platformda ara" → kalan BÜTÜN aktif platformların genel sayfaları.
 * M53: doğrudan bağlantı olsa da diğer yemek uygulamaları listelenir (kullanıcı hepsini görmek istiyor). Genel sayfa,
 * restoranın o platformda bulunduğunu ima etmez: ayrı başlık altında ve "Genel sayfa" etiketiyle gösterilir.
 */
export function orderOptions(restaurantId: string | null | undefined, data: DeliveryData = LOCAL_DELIVERY): OrderOption[] {
  const own = optionsFor(restaurantId, data);
  return [...own, ...genericOptions(data, new Set(own.map((o) => o.platform.id)))];
}

const STATUSES: readonly VerificationStatus[] = ['verified', 'listed', 'needs_review', 'broken', 'unverified'];
const str = (v: unknown, max = 600): string | null => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null);

/**
 * Sunucudan (Supabase) ya da cihaz önbelleğinden gelen veriyi güvenli biçime indirger: tanınmayan alanlar atılır,
 * biçimi bozuk kayıtlar düşer. Geçerli tek bir platform bile yoksa null döner (çağıran yedek kaynağa geçer).
 */
export function sanitizeDelivery(raw: unknown): DeliveryData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { platforms?: unknown; links?: unknown };
  if (!Array.isArray(r.platforms) || !Array.isArray(r.links)) return null;
  const platforms: DeliveryPlatform[] = [];
  for (const x of r.platforms as Record<string, unknown>[]) {
    const id = str(x?.id, 40);
    const name = str(x?.name, 60);
    if (!id || !name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || platforms.some((p) => p.id === id)) continue;
    const domains = Array.isArray(x.allowedDomains) ? (x.allowedDomains as unknown[]).filter((d): d is string => typeof d === 'string' && /^[a-z0-9.-]{3,80}$/i.test(d)) : [];
    const color = str(x.brandColor, 7);
    platforms.push({
      id,
      name,
      kind: x.kind === 'own' ? 'own' : 'marketplace',
      logo: str(x.logo, 120),
      brandColor: color && /^#[0-9a-f]{6}$/i.test(color) ? color : null,
      webUrl: str(x.webUrl),
      appLinks: null,
      isActive: x.isActive !== false,
      sortOrder: Number.isFinite(x.sortOrder) ? Number(x.sortOrder) : 100,
      allowedDomains: domains,
    });
  }
  const ids = new Set(platforms.map((p) => p.id));
  const links: RestaurantDeliveryLink[] = [];
  for (const x of r.links as Record<string, unknown>[]) {
    const restaurantId = str(x?.restaurantId, 120);
    const platformId = str(x?.platformId, 40);
    if (!restaurantId || !platformId || !ids.has(platformId)) continue;
    const status = STATUSES.includes(x.verificationStatus as VerificationStatus) ? (x.verificationStatus as VerificationStatus) : 'unverified';
    links.push({ restaurantId, platformId, restaurantUrl: str(x.restaurantUrl), deepLink: null, branchVerified: x.branchVerified === true, isActive: x.isActive !== false, lastVerifiedAt: str(x.lastVerifiedAt, 10), verificationStatus: status });
  }
  return { platforms, links };
}

/** Son tercih edilen platform öne alınır (yalnız aynı türdeki seçenekler arasında; doğrudan bağlantı her zaman önce) */
export function preferFirst(options: OrderOption[], preferredId: string | null): OrderOption[] {
  if (!preferredId) return options;
  const rank = { direct: 0, search: 1, generic: 2 } as const;
  return [...options].sort((a, b) => rank[a.mode] - rank[b.mode] || Number(b.platform.id === preferredId) - Number(a.platform.id === preferredId));
}

export interface DeliveryIssue {
  level: 'error' | 'warn';
  where: string;
  message: string;
}

/** Veri bütünlüğü denetimi (birim testi ve doğrulama betiği aynı kuralları kullanır) */
export function validateDelivery(data: DeliveryData, knownRestaurantIds?: ReadonlySet<string>): DeliveryIssue[] {
  const issues: DeliveryIssue[] = [];
  const ids = new Set<string>();
  for (const p of data.platforms) {
    if (ids.has(p.id)) issues.push({ level: 'error', where: p.id, message: 'Platform kimliği mükerrer' });
    ids.add(p.id);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id)) issues.push({ level: 'error', where: p.id, message: 'Platform kimliği küçük harf/rakam/tire olmalı' });
    if (p.webUrl && !isAllowedUrl(p.webUrl, p)) issues.push({ level: 'error', where: p.id, message: 'Resmî web adresi izinli alan adlarında değil ya da https değil' });
    if (p.kind === 'marketplace' && !p.allowedDomains.length) issues.push({ level: 'error', where: p.id, message: 'İzinli alan adı tanımlı değil' });
  }
  const seen = new Set<string>();
  for (const l of data.links) {
    const where = linkKey(l);
    const p = data.platforms.find((x) => x.id === l.platformId);
    if (!p) {
      issues.push({ level: 'error', where, message: 'Bilinmeyen platform' });
      continue;
    }
    if (seen.has(where)) issues.push({ level: 'error', where, message: 'Aynı restoran + platform eşleşmesi mükerrer' });
    seen.add(where);
    if (knownRestaurantIds && !knownRestaurantIds.has(l.restaurantId)) issues.push({ level: 'error', where, message: 'Katalogda böyle bir restoran kimliği yok' });
    if (l.restaurantUrl && !isAllowedUrl(l.restaurantUrl, p)) issues.push({ level: 'error', where, message: 'Restoran adresi platformun izinli alan adlarında değil ya da https değil' });
    if (l.deepLink && !/^[a-z][a-z0-9+.-]*:\/\//i.test(l.deepLink)) issues.push({ level: 'error', where, message: 'Uygulama bağlantısı geçerli bir adres değil' });
    if (l.branchVerified && !l.restaurantUrl) issues.push({ level: 'error', where, message: 'Şube doğrulandı denmiş ama restoran adresi yok' });
    if (l.verificationStatus === 'verified' && !l.branchVerified) issues.push({ level: 'warn', where, message: 'Durum "verified" ama şube doğrulanmamış: doğrudan bağlantı olarak sunulmaz' });
    if (l.lastVerifiedAt && !/^\d{4}-\d{2}-\d{2}$/.test(l.lastVerifiedAt)) issues.push({ level: 'error', where, message: 'Son kontrol tarihi YYYY-AA-GG olmalı' });
  }
  return issues;
}
