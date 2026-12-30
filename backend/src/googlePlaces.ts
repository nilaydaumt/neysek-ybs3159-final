/**
 * M27 · Google Maps eşleştirmeleri ve (VARSAYILAN KAPALI) Google puanı vekili.
 *
 * - `server/data/google-places.json` yalnız Place ID ve NEYSEK'in eşleştirme notunu tutar (Place ID süresiz saklanabilir).
 * - Puan (rating) ve değerlendirme sayısı (userRatingCount) HİÇBİR YERE yazılmaz: diske, veritabanına, günlüğe ya da kalıcı
 *   önbelleğe girmez (Places API politikası: Place ID dışındaki içerik saklanamaz/önbelleğe alınamaz). İstek geldiğinde
 *   Google'dan okunur ve yanıtla birlikte unutulur; yalnız aynı anda gelen eş isteklerin tek çağrıya indirgenmesi vardır.
 * - Özellik yalnız GOOGLE_RATINGS=on VE GOOGLE_MAPS_API_KEY tanımlıysa açılır. Anahtar yalnız sunucudadır; arayüze,
 *   yanıtlara, günlüklere ya da hata iletilerine yazılmaz.
 * - Yalnız 'confirmed' eşleşmeler sorgulanır: şubesi kesinleşmemiş işletme için Google puanı gösterilmez.
 * - Günlük istek tavanı (varsayılan 90; Demo Key sınırı 100) aşılınca dış çağrı yapılmaz; arayüz bağlantıya düşer.
 */
import { readFileSync } from 'node:fs';

export interface GooglePlaceEntry {
  placeId: string | null;
  status: 'confirmed' | 'unverified';
  note?: string;
}
export interface GoogleRatingsConfig {
  apiKey: string;
  dailyLimit: number;
  timeoutMs: number;
}
export type GoogleRatingResult =
  | { enabled: false }
  | { enabled: true; available: false; reason: 'unverified_place' | 'daily_limit' | 'upstream' | 'no_rating' }
  | { enabled: true; available: true; rating: number; count: number; mapsUri: string; attribution: 'Google Maps' };

let cached: Record<string, GooglePlaceEntry> | null = null;
export function loadGooglePlaces(path = new URL('../data/google-places.json', import.meta.url)): Record<string, GooglePlaceEntry> {
  if (cached) return cached;
  try {
    cached = (JSON.parse(readFileSync(path, 'utf8')) as { places: Record<string, GooglePlaceEntry> }).places;
  } catch {
    cached = {};
  }
  return cached;
}
/** Yalnız doğru şubeye ait olduğu teyit edilmiş Place ID döner; aksi hâlde null (yanlış şube bağlantısı/puanı üretilmez). */
export function confirmedPlaceId(venueId: string, places = loadGooglePlaces()): string | null {
  const p = places[venueId];
  return p && p.status === 'confirmed' && p.placeId && /^[A-Za-z0-9_-]{10,200}$/.test(p.placeId) ? p.placeId : null;
}

const FIELDS = 'rating,userRatingCount,googleMapsUri';

export function createGoogleRatings(cfg: GoogleRatingsConfig | null, deps: { fetchImpl?: typeof fetch; now?: () => number; places?: Record<string, GooglePlaceEntry> } = {}) {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const now = deps.now ?? Date.now;
  const places = deps.places ?? loadGooglePlaces();
  let day = '';
  let used = 0;
  const inflight = new Map<string, Promise<GoogleRatingResult>>();
  const today = () => new Date(now() + 3 * 3600_000).toISOString().slice(0, 10); // Europe/Istanbul günü

  async function fetchOne(placeId: string): Promise<GoogleRatingResult> {
    if (!cfg) return { enabled: false };
    if (day !== today()) { day = today(); used = 0; }
    if (used >= cfg.dailyLimit) return { enabled: true, available: false, reason: 'daily_limit' };
    used += 1;
    try {
      const r = await fetchImpl(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
        headers: { 'X-Goog-Api-Key': cfg.apiKey, 'X-Goog-FieldMask': FIELDS, Accept: 'application/json' },
        signal: AbortSignal.timeout(cfg.timeoutMs),
      });
      if (!r.ok) return { enabled: true, available: false, reason: 'upstream' };
      const j = (await r.json()) as { rating?: unknown; userRatingCount?: unknown; googleMapsUri?: unknown };
      const rating = typeof j.rating === 'number' && j.rating >= 1 && j.rating <= 5 ? Math.round(j.rating * 10) / 10 : null;
      const count = typeof j.userRatingCount === 'number' && j.userRatingCount > 0 ? Math.floor(j.userRatingCount) : null;
      const uri = typeof j.googleMapsUri === 'string' && /^https:\/\/(maps\.google\.com|www\.google\.com\/maps|maps\.app\.goo\.gl)\//.test(j.googleMapsUri) ? j.googleMapsUri : null;
      // Google politikası: puanın yanında kaynağa (googleMapsUri) erişim verilmelidir; bağlantı yoksa puan gösterilmez
      if (rating == null || count == null || !uri) return { enabled: true, available: false, reason: 'no_rating' };
      return { enabled: true, available: true, rating, count, mapsUri: uri, attribution: 'Google Maps' };
    } catch {
      return { enabled: true, available: false, reason: 'upstream' }; // hata ayrıntısı (anahtar içerebilir) dışarı verilmez
    }
  }

  return {
    enabled: !!cfg,
    status: () => ({ enabled: !!cfg }),
    async rating(venueId: string): Promise<GoogleRatingResult> {
      if (!cfg) return { enabled: false };
      const placeId = confirmedPlaceId(venueId, places);
      if (!placeId) return { enabled: true, available: false, reason: 'unverified_place' };
      const pending = inflight.get(placeId);
      if (pending) return pending;
      const p = fetchOne(placeId).finally(() => inflight.delete(placeId));
      inflight.set(placeId, p);
      return p;
    },
    /** Yalnız testler için: bugün yapılan dış çağrı sayısı */
    usedToday: () => (day === today() ? used : 0),
  };
}
