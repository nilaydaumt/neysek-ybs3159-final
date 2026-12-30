/**
 * M15 · Konumdan mahalle bulma (tersine coğrafi kodlama) — İSTEĞE BAĞLI, varsayılan KAPALI.
 *
 * Neden sunucuda: telefon konumu doğrudan üçüncü tarafa göndermez; sağlayıcı yalnız bu sunucuyu görür (kullanıcı kimliği,
 * IP ya da oturum bilgisi iletilmez). Koordinat 3 ondalığa (≈ 100 m) yuvarlanır; Bandırma dışındaki konum sağlayıcıya HİÇ gitmez.
 * Sunucu konumu günlüğe yazmaz, veritabanına kaydetmez; yalnız bellekte kısa süreli önbellek tutulur (yuvarlanmış konum → mahalle adı).
 *
 * Sağlayıcı: OpenStreetMap Nominatim (ücretsiz). Kullanım politikası: https://operations.osmfoundation.org/policies/nominatim/
 *  - en çok saniyede 1 istek (burada istekler sıraya alınır, arada ≥ 1,1 sn),
 *  - uygulamayı tanıtan User-Agent zorunlu (OSM_USER_AGENT; kütüphane varsayılanı kabul edilmez),
 *  - sonuçlar önbelleğe alınır, otomatik tamamlama / toplu sorgu yapılmaz (yalnız kullanıcı düğmeye basınca tek sorgu),
 *  - hizmet yazılım güncellemesi olmadan kapatılabilir (GEOCODER değişkeni silinir),
 *  - veri © OpenStreetMap katkıda bulunanlar (ODbL) — atıf arayüzde gösterilir.
 * Politika "kişisel veri gönderilmemesini" ister; bu yüzden yalnız kimliksiz, yuvarlanmış koordinat gider. Çok kullanıcılı
 * yayında herkese açık sunucu yerine kendi Nominatim kurulumu ya da doğrulanmış mahalle sınırı verisi kullanılmalıdır.
 *
 * Mahalle adı YALNIZ resmî listedeki bir adla birebir eşleşirse döner; eşleşmezse "unknown" (tahmin/rastgele atama yok).
 */
import { areaKey, findMahalle, inServiceArea, mahalleId, mahalleLabel, roundCoords, validCoords, type LatLon, type MahalleDef } from '../../ai-app/src/lib/geo.ts';

export interface GeocoderConfig {
  provider: 'nominatim';
  endpoint: string;
  userAgent: string;
  timeoutMs: number;
}
export type LocateResult =
  | { status: 'found'; mahalle: { id: string; label: string }; source: 'nominatim'; attribution: string }
  | { status: 'unknown' | 'outside' | 'disabled' | 'unavailable' };

export const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org';
export const GEOCODER_ATTRIBUTION = '© OpenStreetMap katkıda bulunanlar';
const MIN_GAP_MS = 1_100;
const CACHE_TTL_MS = 24 * 60 * 60_000;
const CACHE_MAX = 500;
/** Yanıttaki adres alanlarından yalnız yerleşim/idari birim olanlara bakılır (sokak, işletme adı vb. mahalle sayılmaz) */
const PLACE_KEYS = ['suburb', 'neighbourhood', 'quarter', 'city_district', 'district', 'borough', 'subdivision', 'residential', 'village', 'hamlet', 'isolated_dwelling', 'town', 'municipality'];
const DISTRICT_KEYS = ['county', 'town', 'city', 'municipality', 'province', 'state_district', 'city_district', 'district'];

/** Nominatim "address" nesnesinden resmî mahalleyi bulur; ilçe Bandırma değilse ya da ad listede yoksa null. */
export function mahalleFromAddress(address: unknown, defs: readonly MahalleDef[]): MahalleDef | null {
  if (!address || typeof address !== 'object') return null;
  const a = address as Record<string, unknown>;
  const val = (k: string) => (typeof a[k] === 'string' ? (a[k] as string) : null);
  if (!DISTRICT_KEYS.some((k) => areaKey(val(k) ?? '') === 'bandirma')) return null;
  for (const k of PLACE_KEYS) {
    const d = findMahalle(val(k), defs);
    if (d) return d;
  }
  return null;
}

export function createLocator(cfg: GeocoderConfig | null, deps: { fetchImpl?: typeof fetch; now?: () => number; mahalleler: () => readonly MahalleDef[]; sleep?: (ms: number) => Promise<void> }) {
  const now = deps.now ?? Date.now;
  const doFetch = deps.fetchImpl ?? fetch;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const cache = new Map<string, { at: number; value: LocateResult }>();
  let queue: Promise<unknown> = Promise.resolve();
  let lastCall = 0;

  async function ask(c: LatLon): Promise<LocateResult> {
    const wait = lastCall + MIN_GAP_MS - now();
    if (wait > 0) await sleep(wait);
    lastCall = now();
    const u = new URL('/reverse', cfg!.endpoint);
    u.search = new URLSearchParams({ format: 'jsonv2', lat: String(c.lat), lon: String(c.lon), zoom: '17', addressdetails: '1', 'accept-language': 'tr' }).toString();
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), cfg!.timeoutMs);
    try {
      const r = await doFetch(u, { headers: { 'User-Agent': cfg!.userAgent, Accept: 'application/json' }, signal: ctl.signal });
      if (!r.ok) return { status: 'unavailable' };
      const j = (await r.json()) as { address?: unknown };
      const d = mahalleFromAddress(j?.address, deps.mahalleler());
      return d ? { status: 'found', mahalle: { id: mahalleId(d.name), label: mahalleLabel(d.name) }, source: 'nominatim', attribution: GEOCODER_ATTRIBUTION } : { status: 'unknown' };
    } catch {
      return { status: 'unavailable' };
    } finally {
      clearTimeout(t);
    }
  }

  return {
    enabled: !!cfg,
    provider: cfg ? cfg.provider : ('off' as const),
    /** Geçersiz koordinatta null döner (çağıran 400 verir). */
    async locate(lat: unknown, lon: unknown): Promise<LocateResult | null> {
      const raw = { lat, lon } as Partial<LatLon>;
      if (!validCoords(raw)) return null;
      const c = roundCoords(raw);
      if (!inServiceArea(c)) return { status: 'outside' };
      if (!cfg) return { status: 'disabled' };
      const key = `${c.lat},${c.lon}`;
      const hit = cache.get(key);
      if (hit && now() - hit.at < CACHE_TTL_MS) return hit.value;
      const job = queue.then(() => ask(c));
      queue = job.catch(() => undefined);
      const value = await job;
      if (value.status === 'found' || value.status === 'unknown') {
        if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
        cache.set(key, { at: now(), value });
      }
      return value;
    },
  };
}
