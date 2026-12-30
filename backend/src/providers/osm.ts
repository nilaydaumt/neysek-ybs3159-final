/**
 * OpenStreetMap sağlayıcısı — restoran KEŞFİ ve KONUM için (menü/fiyat vermez). SUNUCU TARAFI.
 *
 * Lisans ve atıf: OSM verisi ODbL 1.0 lisanslıdır. OSM verisi gösterilen her ekranda
 * "© OpenStreetMap katkıda bulunanlar" atfı ve https://www.openstreetmap.org/copyright bağlantısı yer almalıdır.
 *
 * Kullanım koşulları (ücretsiz ortak sunucular bağışla çalışır) ve buradaki karşılığı:
 *  - Şehir verisi TEK sorguyla alınır, 24 saat bellekte + diskte önbelleklenir; kullanıcı istekleri Overpass'a gitmez.
 *  - Aynı anda tek istek; iki Overpass isteği arasında en az 60 sn. Hata olursa eski önbellek sunulur (stale).
 *  - Kendini tanıtan User-Agent zorunlu (OSM_USER_AGENT); tanımlı değilse sağlayıcı kapalıdır.
 *  - İstemci OSM'ye doğrudan istek atmaz (güvenlik kuralı: istemci yalnız kendi backend'imizle konuşur).
 *
 * Veri kuralları: eksik alan uydurulmaz. Çalışma saati yoksa null; açık/kapalı iddiası yapılmaz.
 * İsimsiz, kapanmış (disused/abandoned) ve yemekle ilgisiz kayıtlar ile tekrarlar elenir.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Venue, VenueCategory, VenuePage } from '../../../ai-app/src/data/providers/types.ts';
import { nowIso, ProviderNotConfiguredError } from '../../../ai-app/src/data/providers/types.ts';

export const OSM_ATTRIBUTION = '© OpenStreetMap katkıda bulunanlar';
export const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';
export const OSM_LICENSE = 'ODbL-1.0';
export const ATTRIBUTION = { text: OSM_ATTRIBUTION, url: OSM_COPYRIGHT_URL, license: OSM_LICENSE };

const CATEGORIES: VenueCategory[] = ['restaurant', 'cafe', 'fast_food', 'food_court'];
const CACHE_MS = 24 * 60 * 60 * 1000;
const MIN_FETCH_GAP_MS = 60_000;

/** Şehir tanımı: Overpass'ta idari sınır adıyla aranır. */
export const CITY = { id: 'bandirma', name: 'Bandırma' };

export function buildCityQuery(cityName = CITY.name): string {
  const n = cityName.replace(/["\\]/g, '');
  return `[out:json][timeout:60];area["name"="${n}"]["boundary"="administrative"]->.a;nwr(area.a)["amenity"~"^(${CATEGORIES.join('|')})$"];out center tags;`;
}

export interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const clean = (s: string | undefined) => {
  const v = s?.replace(/\s+/g, ' ').trim();
  return v ? v : undefined;
};

/** Adres: yalnız OSM'de olan parçalar birleştirilir. Hiçbiri yoksa undefined. */
export function osmAddress(t: Record<string, string>): string | undefined {
  const street = [clean(t['addr:street']), clean(t['addr:housenumber'])].filter(Boolean).join(' No:');
  const parts = [clean(t['addr:full']) ?? (street || undefined), clean(t['addr:neighbourhood']) ?? clean(t['addr:suburb']), clean(t['addr:district'])];
  const out = parts.filter(Boolean).join(', ');
  return out || undefined;
}

export function osmToVenue(e: OsmElement, retrievedAt = nowIso()): Venue | null {
  const t = e.tags ?? {};
  const name = clean(t.name) ?? clean(t['name:tr']);
  if (!name) return null; // adı olmayan mekânlar listelenmez
  const lat = e.lat ?? e.center?.lat;
  const lon = e.lon ?? e.center?.lon;
  const amenity = t.amenity as VenueCategory | undefined;
  return {
    id: `osm:${e.type}/${e.id}`,
    name,
    location:
      lat != null && lon != null
        ? { lat, lon, address: osmAddress(t), area: clean(t['addr:neighbourhood']) ?? clean(t['addr:suburb']) }
        : null,
    cuisines: (t.cuisine ?? '')
      .split(';')
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean),
    openingHours: clean(t.opening_hours) ?? null,
    category: amenity && CATEGORIES.includes(amenity) ? amenity : null,
    brand: clean(t.brand) ?? null,
    distanceM: null,
    source: {
      provider: 'osm',
      sourceId: `${e.type}/${e.id}`,
      url: `https://www.openstreetmap.org/${e.type}/${e.id}`,
      license: OSM_LICENSE,
      attribution: OSM_ATTRIBUTION,
      retrievedAt,
      verifiedAt: null, // OSM topluluk verisidir; NEYSEK tarafından doğrulanmadı
      verifiedBy: 'community',
      isDemo: false,
    },
  };
}

export function distanceM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371e3;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const foldTr = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Kapanmış / yemekle ilgisiz kayıt mı? */
function irrelevant(t: Record<string, string>): boolean {
  if (!t.amenity || !CATEGORIES.includes(t.amenity as VenueCategory)) return true;
  if (t['disused:amenity'] || t['abandoned:amenity'] || t['was:amenity']) return true;
  if (t.disused === 'yes' || t.abandoned === 'yes' || t.opening_hours === 'closed' || t['opening_hours'] === 'off') return true;
  if (t.access === 'private') return true; // kamuya kapalı (ör. yemekhane/personel kantini)
  return false;
}

const richness = (e: OsmElement) => Object.keys(e.tags ?? {}).length;

export interface NormalizeStats {
  raw: number;
  nameless: number;
  irrelevant: number;
  noLocation: number;
  duplicates: number;
  kept: number;
  byCategory: Record<string, number>;
  missing: { address: number; cuisine: number; openingHours: number };
}

/**
 * Ham Overpass öğelerini temizler: isimsiz/ilgisiz/konumsuz kayıtları atar, tekrarları birleştirir.
 * Tekrar: aynı (katlanmış) ad ve 75 m'den yakın → daha çok etiketi olan kayıt kalır.
 */
export function normalizeOsm(elements: OsmElement[], retrievedAt = nowIso()): { venues: Venue[]; stats: NormalizeStats } {
  const stats: NormalizeStats = {
    raw: elements.length,
    nameless: 0,
    irrelevant: 0,
    noLocation: 0,
    duplicates: 0,
    kept: 0,
    byCategory: {},
    missing: { address: 0, cuisine: 0, openingHours: 0 },
  };
  const sorted = [...elements].sort((a, b) => richness(b) - richness(a));
  const kept: { v: Venue; key: string }[] = [];
  const seenIds = new Set<string>();
  for (const e of sorted) {
    const t = e.tags ?? {};
    if (seenIds.has(`${e.type}/${e.id}`)) {
      stats.duplicates++;
      continue;
    }
    seenIds.add(`${e.type}/${e.id}`);
    if (!clean(t.name) && !clean(t['name:tr'])) {
      stats.nameless++;
      continue;
    }
    if (irrelevant(t)) {
      stats.irrelevant++;
      continue;
    }
    const v = osmToVenue(e, retrievedAt);
    if (!v || !v.location) {
      stats.noLocation++;
      continue;
    }
    const key = foldTr(v.name);
    const dup = kept.find((k) => k.key === key && distanceM(k.v.location!, v.location!) < 75);
    if (dup) {
      stats.duplicates++;
      continue;
    }
    kept.push({ v, key });
  }
  const venues = kept.map((k) => k.v).sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  for (const v of venues) {
    stats.byCategory[v.category ?? 'diğer'] = (stats.byCategory[v.category ?? 'diğer'] ?? 0) + 1;
    if (!v.location?.address) stats.missing.address++;
    if (!v.cuisines.length) stats.missing.cuisine++;
    if (!v.openingHours) stats.missing.openingHours++;
  }
  stats.kept = venues.length;
  return { venues, stats };
}

/* ───────────── Şehir veri kümesi: tek sorgu, önbellek, sayfalama ───────────── */

export interface OsmConfig {
  userAgent: string;
  endpoint?: string;
  /** Disk önbelleği (git dışı). Sunucu yeniden başlayınca Overpass'a tekrar gidilmez. */
  cacheFile?: string;
  city?: string;
}

interface Dataset {
  venues: Venue[];
  stats: NormalizeStats;
  retrievedAt: string;
  fetchedAtMs: number;
}

export interface VenueListQuery {
  lat?: number;
  lon?: number;
  category?: VenueCategory;
  q?: string;
  page?: number;
  pageSize?: number;
}

export function createOsmCity(cfg: OsmConfig | null, fetchImpl: typeof fetch = fetch, now: () => number = Date.now) {
  let data: Dataset | null = null;
  let inflight: Promise<Dataset> | null = null;
  let lastAttempt = 0;
  let stale = false;
  const endpoint = cfg?.endpoint || 'https://overpass-api.de/api/interpreter';

  async function loadDisk(): Promise<Dataset | null> {
    if (!cfg?.cacheFile) return null;
    try {
      const d = JSON.parse(await readFile(cfg.cacheFile, 'utf8')) as Dataset;
      return Array.isArray(d.venues) ? d : null;
    } catch {
      return null;
    }
  }

  async function fetchFresh(): Promise<Dataset> {
    lastAttempt = now();
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': cfg!.userAgent, Accept: 'application/json' },
      body: 'data=' + encodeURIComponent(buildCityQuery(cfg!.city)),
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) throw new Error(`overpass_${res.status}`);
    const json = (await res.json()) as { elements?: OsmElement[] };
    const retrievedAt = new Date(now()).toISOString();
    const { venues, stats } = normalizeOsm(json.elements ?? [], retrievedAt);
    const d: Dataset = { venues, stats, retrievedAt, fetchedAtMs: now() };
    if (cfg?.cacheFile) {
      await mkdir(dirname(cfg.cacheFile), { recursive: true }).catch(() => {});
      await writeFile(cfg.cacheFile, JSON.stringify(d)).catch(() => {});
    }
    return d;
  }

  async function dataset(): Promise<Dataset> {
    if (!cfg) throw new ProviderNotConfiguredError('osm');
    if (!data) data = await loadDisk();
    const fresh = data && now() - data.fetchedAtMs < CACHE_MS;
    if (fresh) return data!;
    // Overpass'a nazik davran: eşzamanlı tek istek, denemeler arası en az 60 sn
    if (data && now() - lastAttempt < MIN_FETCH_GAP_MS) return data;
    if (!inflight) {
      inflight = fetchFresh()
        .then((d) => {
          data = d;
          stale = false;
          return d;
        })
        .catch((err) => {
          if (data) {
            stale = true;
            return data;
          }
          throw err;
        })
        .finally(() => {
          inflight = null;
        });
    }
    return inflight;
  }

  return {
    isConfigured: () => !!cfg,
    async list(q: VenueListQuery): Promise<VenuePage> {
      const d = await dataset();
      const term = q.q ? foldTr(q.q) : '';
      const here = q.lat != null && q.lon != null ? { lat: q.lat, lon: q.lon } : null;
      let list = d.venues.filter((v) => (!q.category || v.category === q.category) && (!term || foldTr(`${v.name} ${v.brand ?? ''} ${v.cuisines.join(' ')}`).includes(term)));
      list = list.map((v) => ({ ...v, distanceM: here && v.location ? Math.round(distanceM(here, v.location)) : null }));
      if (here) list.sort((a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity));
      const pageSize = Math.min(Math.max(q.pageSize ?? 20, 1), 30);
      const page = Math.max(q.page ?? 1, 1);
      const slice = list.slice((page - 1) * pageSize, page * pageSize);
      return {
        venues: slice,
        page,
        pageSize,
        total: list.length,
        hasMore: page * pageSize < list.length,
        attribution: ATTRIBUTION,
        retrievedAt: d.retrievedAt,
        stale,
      };
    },
    async get(id: string, here?: { lat: number; lon: number }): Promise<Venue | null> {
      const d = await dataset();
      const v = d.venues.find((x) => x.id === id);
      if (!v) return null;
      return { ...v, distanceM: here && v.location ? Math.round(distanceM(here, v.location)) : null };
    },
    async stats() {
      const d = await dataset();
      return { ...d.stats, retrievedAt: d.retrievedAt, stale };
    },
  };
}

export type OsmCity = ReturnType<typeof createOsmCity>;
