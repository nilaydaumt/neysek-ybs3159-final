/**
 * Konum alma soyutlaması (Aşama 7.2.8).
 *
 * İki kaynak, tek arayüz:
 *  - Tarayıcı / EXE: navigator.geolocation (yalnız güvenli bağlamda — https ya da localhost — çalışır).
 *  - Expo Go kabuğu: sayfa yerel ağ adresinden (http) açıldığı için tarayıcı konumu KAPALIDIR; konum, kabuğun yerel
 *    konum izni üzerinden istenir (window.ReactNativeWebView köprüsü; yanıt "neysek:gps" olayıyla gelir).
 * Konum hiçbir zaman sunucuya ham hâliyle gönderilmez; çağıran 3 ondalığa yuvarlar ve yalnız cihazda saklar.
 */
import type { OsPlace } from '../../lib/geo';

export interface PositionFix {
  lat: number;
  lon: number;
  accuracyM: number | null;
  /** 7.3.1: telefonun kendi konum servisinden adres parçaları (yalnız Expo kabuğunda ve özellik açıksa) */
  place?: OsPlace | null;
}
export type PositionErrorCode = 'denied' | 'unavailable' | 'timeout' | 'unsupported';
export class PositionError extends Error {
  code: PositionErrorCode;
  constructor(code: PositionErrorCode) {
    super(code);
    this.code = code;
  }
}

type Bridge = { postMessage: (s: string) => void };
const bridge = (): Bridge | null => {
  const w = window as Window & { ReactNativeWebView?: Bridge };
  return w.ReactNativeWebView && document.documentElement.classList.contains('is-native') ? w.ReactNativeWebView : null;
};

/** Konum kaynağı var mı? (düğmenin anlamlı olup olmadığı) */
export const positionSupported = (): boolean => !!bridge() || ('geolocation' in navigator && window.isSecureContext !== false);

/** Kabuktan gelen adres parçaları: yalnız dört kısa metin alanı kabul edilir */
function readPlace(x: unknown): OsPlace | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const f = (k: string) => (typeof o[k] === 'string' && (o[k] as string).length <= 80 ? (o[k] as string) : null);
  const p = { district: f('district'), subregion: f('subregion'), city: f('city'), region: f('region') };
  return p.district || p.city ? p : null;
}
/** Kabuk, telefonun kendi konum servisiyle mahalle bulmayı açık bildirdi mi? (izin metni için) */
export const osGeocoderOn = (): boolean => !!bridge() && document.documentElement.dataset.osGeocoder === '1';

function fromBridge(b: Bridge, timeoutMs: number): Promise<PositionFix> {
  return new Promise((resolve, reject) => {
    const id = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const done = (fn: () => void) => {
      window.clearTimeout(t);
      window.removeEventListener('neysek:gps', on as EventListener);
      fn();
    };
    const on = (e: CustomEvent<{ id?: string; ok?: boolean; lat?: number; lon?: number; accuracy?: number | null; error?: string; place?: unknown }>) => {
      const d = e.detail;
      if (!d || d.id !== id) return;
      if (d.ok && typeof d.lat === 'number' && typeof d.lon === 'number') done(() => resolve({ lat: d.lat!, lon: d.lon!, accuracyM: typeof d.accuracy === 'number' ? d.accuracy : null, place: readPlace(d.place) }));
      else done(() => reject(new PositionError(d.error === 'denied' ? 'denied' : d.error === 'timeout' ? 'timeout' : 'unavailable')));
    };
    const t = window.setTimeout(() => done(() => reject(new PositionError('timeout'))), timeoutMs);
    window.addEventListener('neysek:gps', on as EventListener);
    // geo: kullanıcı "Mevcut konumumu kullan"a basıp izin penceresinde açık onay verdi (getPosition yalnız o akıştan çağrılır).
    // Kabuk, bu işaret olmadan telefonun adres servisine HİÇBİR ŞEY sormaz.
    b.postMessage(JSON.stringify({ t: 'gps', id, geo: true }));
  });
}

function fromBrowser(timeoutMs: number): Promise<PositionFix> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new PositionError('unsupported'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, accuracyM: Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : null }),
      (e) => reject(new PositionError(e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable')),
      // Mahalle bulmak için GPS doğruluğu gerekir: kaba (Wi-Fi/baz istasyonu) konum komşu mahalleye düşebilir.
      // Eski konum en çok 1 dk kabul edilir; yalnız kullanıcı düğmeye bastığında bir kez sorulur (izleme yok).
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}

export function getPosition(timeoutMs = 15_000): Promise<PositionFix> {
  const b = bridge();
  return b ? fromBridge(b, timeoutMs + 3_000) : fromBrowser(timeoutMs);
}

/** Kullanıcıya gösterilecek kısa açıklama */
export function positionErrorText(code: PositionErrorCode | 'outside' | 'low_accuracy'): string {
  switch (code) {
    case 'denied':
      return 'Konum izni verilmedi · bir mahalle seçebilirsin';
    case 'timeout':
      return 'Konum zamanında alınamadı · yeniden dene ya da mahalle seç';
    case 'outside':
      return 'Bandırma dışında görünüyorsun · bir mahalle seçebilirsin';
    case 'low_accuracy':
      return 'Konum yeterince kesin değil · bir mahalle seçebilirsin';
    case 'unsupported':
      return 'Bu cihazda konum kullanılamıyor · bir mahalle seçebilirsin';
    default:
      return 'Konum alınamadı · bir mahalle seçebilirsin';
  }
}
