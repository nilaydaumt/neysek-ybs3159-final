/**
 * Konum seçimi — yalnız bu cihazda saklanır (localStorage "neysek.location"). Seçenek her zaman bir MAHALLEDİR (M15).
 * Geliştirici test (demo) modunda gerçek konum alınmaz; kullanıcı mahalle seçer.
 * Gerçek veri modunda konum izniyle YAKLAŞIK konum alınır (3 ondalık ≈ 100 m); yalnız bu cihazda saklanır, mesafe sıralaması
 * ve (açıksa) mahalle tespiti için sunucuya gönderilir. Sunucu konumu kaydetmez.
 */
import mahalleData from '../../../server/data/bandirma-mahalleler.json';
import { classifyFix, mahalleAreas, mahalleId, roundCoords, type AreaInfo, type LatLon, type MahalleDef, type OsPlace } from '../../lib/geo';
import { locateMahalle, type MahalleHit } from '../../lib/mahalleLocate';
import { getPosition } from './position';

export interface Area {
  id: string;
  label: string;
  hint: string;
}
export interface SavedLocation {
  id: string;
  label: string;
  hint?: string;
  area?: string;
  demo?: boolean;
  /** M15: mahalle, telefonun konumundan bulunup kullanıcı tarafından onaylandı (ya da konum paylaşılıp mahalle elle seçildi) */
  gps?: boolean;
  /** Yalnız gerçek konum izniyle alınmışsa (yaklaşık, 3 ondalık ≈ 100 m; yalnız bu cihazda) */
  lat?: number;
  lon?: number;
  /** Aşama 7.2.8: seçilen mahallenin/yerin kaba merkezi (doğrulanmış işletmelerin ortalaması; kullanıcının konumu DEĞİL) */
  center?: { lat: number; lon: number };
}

/**
 * M15: konum seçenekleri YALNIZ Bandırma'nın resmî mahalleleridir (server/data/bandirma-mahalleler.json — yalnız adlar,
 * herkese açık bilgi). "Kampüs çevresi", "Sahil yolu" gibi genel bölgeler ve AVM gibi yerler kaldırıldı.
 * Sunucuya ulaşılamasa da (sunum/çevrimdışı) liste buradan gelir; işletme sayısı ve merkez bilgisi sunucudan eklenir.
 */
export const MAHALLELER: readonly MahalleDef[] = (mahalleData as { mahalleler: MahalleDef[] }).mahalleler;
const MAHALLE_IDS = new Set(MAHALLELER.map((m) => mahalleId(m.name)));
export const isMahalleId = (id: unknown): id is string => typeof id === 'string' && MAHALLE_IDS.has(id);
/** Sunucu yanıtı gelene kadar / gelmezse gösterilen liste (işletme sayısı bilinmiyor) */
export const officialAreas = (): AreaInfo[] => mahalleAreas(MAHALLELER);

/** Mesafe hesabı için koordinat: gerçek (GPS) konum ya da mahalledeki doğrulanmış işletmelerin kaba merkezi; yoksa null. */
export function locationCoords(loc: SavedLocation | null): { lat: number; lon: number } | null {
  if (!loc || loc.demo) return null;
  if (loc.lat != null && loc.lon != null) return { lat: loc.lat, lon: loc.lon };
  return loc.center ?? null;
}

/** Kesin mesafe yalnız gerçek (GPS) konumla gösterilir; mahalle merkezi kullanıcının konumu değildir. */
export function locationPrecision(loc: SavedLocation | null): 'gps' | 'area' | null {
  if (!loc || loc.demo) return null;
  if (loc.lat != null && loc.lon != null) return 'gps';
  return loc.center ? 'area' : null;
}

const KEY = 'neysek.location';

/** Onaylanmamış seçim (bellek içi): kullanıcı geri dönüp yeniden açtığında seçimi korunur. */
let pending: SavedLocation | null = null;
export const getPendingLocation = () => pending;
export const setPendingLocation = (loc: SavedLocation | null) => {
  pending = loc;
};
const DONE = 'neysek.loc.done';

/** Eski sürümden kalan, artık seçenek olmayan bir kayıt bulundu mu? (genel bölge, AVM, mahallesiz "mevcut konum") */
let legacyFound = false;
export const hadLegacyLocation = (): boolean => legacyFound;

/**
 * Kayıtlı konum. YALNIZ resmî listedeki bir mahalle geçerlidir; eski kayıtlar (kampus/merkez/carsi/sahil, Liman AVM,
 * mahallesiz GPS) yok sayılır ve kullanıcıdan yeniden mahalle seçmesi istenir (kayıt silinmez; yeni seçim üzerine yazar).
 */
export function loadLocation(): SavedLocation | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null') as SavedLocation | null;
    if (!v || typeof v !== 'object') return null;
    if (!isMahalleId(v.id)) {
      legacyFound = true;
      return null;
    }
    return v;
  } catch {
    return null;
  }
}
export function saveLocation(loc: SavedLocation): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(loc));
  } catch {
    /* yok say */
  }
}
/** Konum adımı bu oturumda tamamlandı mı? (sessionStorage) */
export function isLocationStepDone(): boolean {
  try {
    return sessionStorage.getItem(DONE) === '1';
  } catch {
    return false;
  }
}
export function setLocationStepDone(done: boolean): void {
  try {
    if (done) sessionStorage.setItem(DONE, '1');
    else sessionStorage.removeItem(DONE);
  } catch {
    /* yok say */
  }
}
export function locationLabel(loc: SavedLocation | null): string {
  return loc && isMahalleId(loc.id) ? loc.label : 'Mahalle seç';
}

/** Mahalle listesinden seçim: merkez varsa kaba mesafe sıralaması için saklanır (kullanıcının konumu sayılmaz). */
export function areaToLocation(a: AreaInfo): SavedLocation {
  return { id: a.id, label: a.label, hint: a.count > 0 ? `${a.count} doğrulanmış işletme` : 'Tüm katalog gösterilir', ...(a.center ? { center: a.center } : {}) };
}

/**
 * Gerçek konum (position.ts — tarayıcı izni ya da Expo kabuğunun yerel izni; telefonun GPS/konum servisi).
 * Yaklaşık: 3 ondalığa (≈ 100 m) yuvarlanır; kesin koordinat hiçbir yerde saklanmaz. Bandırma dışındaysa ya da doğruluk çok
 * düşükse kabul edilmez.
 * Mahalle CİHAZDA bulunur (lib/mahalleLocate.ts — uygulamayla gelen mahalle sınırları; konum bunun için hiçbir yere gitmez).
 * Karşılaştırma, yuvarlanmadan önceki konumla bellekte yapılır; geriye yalnız yuvarlanmış konum ve mahalle ÖNERİSİ döner.
 * Mahalle kullanıcı onaylamadan seçilmez; sınırların dışındaysa null (kullanıcı listeden seçer).
 * Hata: PositionError (denied / unavailable / timeout / unsupported) ya da Error('outside' | 'low_accuracy').
 */
export async function currentFix(): Promise<LatLon & { place?: OsPlace | null; mahalle: MahalleHit | null; accuracyM: number | null }> {
  const fix = await getPosition();
  const status = classifyFix(fix);
  const mahalle = status === 'ok' || status === 'outside' ? locateMahalle(fix) : null;
  // İlçenin uzak (kırsal) mahalleleri merkezden 15 km'den uzaktır: bir mahalle sınırının içindeyse "dışarıda" sayılmaz
  if (status !== 'ok' && !(status === 'outside' && mahalle)) throw new Error(status === 'invalid' ? 'unavailable' : status);
  return { ...roundCoords(fix), place: fix.place ?? null, mahalle, accuracyM: fix.accuracyM };
}
