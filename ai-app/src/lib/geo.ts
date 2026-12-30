/**
 * Konum yardımcıları (Aşama 7.2.8) — saf işlevler; DOM, ağ ya da depolama kullanmaz (Expo'da aynen paylaşılabilir).
 *
 * Gizlilik kuralı (değişmedi): konum yalnız cihazda tutulur ve 3 ondalığa (≈ 100 m) yuvarlanır.
 * Uydurma koordinat yoktur: mahalle "merkezleri" yalnız o mahalledeki doğrulanmış işletmelerin koordinat ortalamasıdır
 * (idari mahalle merkezi değildir) ve yalnız kaba sıralama için kullanılır.
 */
export interface LatLon {
  lat: number;
  lon: number;
}
export interface AreaInfo {
  id: string;
  label: string;
  /** mahalle = idari mahalle adı · yer = AVM gibi bilinen bir nokta */
  kind: 'mahalle' | 'yer';
  count: number;
  /** Doğrulanmış işletmelerin koordinat ortalaması; koordinatlı işletme yoksa null */
  center: LatLon | null;
}

/** Bandırma ilçe merkezi: OpenStreetMap place=town "Bandırma" (node 168425015). Hizmet alanı bu noktanın çevresidir. */
export const BANDIRMA_CENTER: LatLon = { lat: 40.3554705, lon: 27.9697603 };
export const SERVICE_RADIUS_M = 15_000;
/** Bundan kötü doğrulukta (metre) konum "yaklaşık bile değil" sayılır ve mahalle eşlemesi yapılmaz */
export const MAX_ACCURACY_M = 2_000;

const rad = (d: number) => (d * Math.PI) / 180;
export function distanceM(a: LatLon, b: LatLon): number {
  const R = 6_371_000;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const validCoords = (c: Partial<LatLon> | null | undefined): c is LatLon =>
  !!c && typeof c.lat === 'number' && typeof c.lon === 'number' && Number.isFinite(c.lat) && Number.isFinite(c.lon) && Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180;

/** Cihazda saklanan / sunucuya giden konum: 3 ondalık (≈ 100 m) */
export const roundCoords = (c: LatLon): LatLon => ({ lat: Math.round(c.lat * 1000) / 1000, lon: Math.round(c.lon * 1000) / 1000 });

export const inServiceArea = (c: LatLon): boolean => distanceM(c, BANDIRMA_CENTER) <= SERVICE_RADIUS_M;

/** En yakın alan (merkezi bilinenler arasında). Eşitlikte: işletme sayısı çok olan, sonra ad sırası. */
export function nearestArea(c: LatLon, areas: readonly AreaInfo[]): { area: AreaInfo; distanceM: number } | null {
  let best: { area: AreaInfo; distanceM: number } | null = null;
  for (const a of areas) {
    if (!a.center) continue;
    const d = Math.round(distanceM(c, a.center));
    if (!best || d < best.distanceM || (d === best.distanceM && (a.count > best.area.count || (a.count === best.area.count && a.label.localeCompare(best.area.label, 'tr') < 0)))) best = { area: a, distanceM: d };
  }
  return best;
}

export type FixStatus = 'ok' | 'low_accuracy' | 'outside' | 'invalid';
/** Alınan konumun kullanılabilirliği */
export function classifyFix(fix: { lat: number; lon: number; accuracyM?: number | null }): FixStatus {
  if (!validCoords(fix)) return 'invalid';
  if (!inServiceArea(fix)) return 'outside';
  if (fix.accuracyM != null && fix.accuracyM > MAX_ACCURACY_M) return 'low_accuracy';
  return 'ok';
}

/** "350 m", "1,2 km" */
export function formatDistance(m: number): string {
  return m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(Math.round(m / 100) / 10).toFixed(1).replace('.', ',')} km`;
}

/** Mahalle/yer adı için kararlı kimlik */
export const areaId = (label: string): string =>
  'mah:' +
  label
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşü]/g, (ch) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Kaynaktaki yazımı sadeleştirir: parantez içi notları atar, "Mah." → "Mahallesi" */
export function normalizeAreaName(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\bMah\.?(?=\s|$)/g, 'Mahallesi').replace(/\s+/g, ' ').trim();
  return s && s.toLocaleLowerCase('tr') !== 'null' ? s : null;
}

/** Eşleştirme anahtarı: yazım farklarını (boşluk, büyük/küçük harf, "Mah.") yok sayar — "Haydar Çavuş Mahallesi" = "Haydarçavuş" */
export const areaKey = (label: string): string =>
  (normalizeAreaName(label) ?? '')
    .toLocaleLowerCase('tr')
    .replace(/\s*mahallesi$/, '')
    .replace(/[çğıöşü]/g, (ch) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, '');

/* ───────── M15 · Resmî mahalle listesi (server/data/bandirma-mahalleler.json) ───────── */
export interface MahalleDef {
  /** Görünen ad (Bandırma Belediyesi yazımı), "Mahallesi" eki olmadan */
  name: string;
  /** Diğer resmî/günlük yazımlar — yalnız eşleştirme için */
  aka?: string[];
}
/** "Aksakal" → "Aksakal Mahallesi"; "Yeni" → "Yeni Mahalle" (resmî adı böyle) */
export const mahalleLabel = (name: string): string => (name === 'Yeni' ? 'Yeni Mahalle' : `${name} Mahallesi`);
export const mahalleId = (name: string): string => areaId(mahalleLabel(name));

/** Serbest yazılmış bir adı (adres, harita servisi yanıtı) resmî listedeki mahalleyle eşleştirir; emin değilse null. */
export function findMahalle<T extends MahalleDef>(raw: string | null | undefined, defs: readonly T[]): T | null {
  const k = raw ? areaKey(raw) : '';
  if (!k) return null;
  return defs.find((d) => [d.name, mahalleLabel(d.name), ...(d.aka ?? [])].some((n) => areaKey(n) === k)) ?? null;
}

/** Listeyi mahalle seçeneklerine çevirir (işletme sayısı/merkez bilinmiyorsa 0/null) — alfabetik (Türkçe, sayılar sayı sırasıyla) */
export function mahalleAreas(defs: readonly MahalleDef[], stats?: (d: MahalleDef) => { count: number; center: LatLon | null } | undefined): AreaInfo[] {
  return defs
    .map((d): AreaInfo => ({ id: mahalleId(d.name), label: mahalleLabel(d.name), kind: 'mahalle', count: stats?.(d)?.count ?? 0, center: stats?.(d)?.center ?? null }))
    .sort((a, b) => a.label.localeCompare(b.label, 'tr', { numeric: true }));
}

/* ───────── 7.3.1 · Telefonun kendi konum servisi (isteğe bağlı; Expo kabuğunda varsayılan KAPALI) ───────── */
/** Telefonun işletim sisteminin döndürdüğü adres parçaları (expo-location: district = semt/mahalle, subregion = ilçe) */
export interface OsPlace {
  district?: string | null;
  subregion?: string | null;
  city?: string | null;
  region?: string | null;
}
/**
 * İşletim sistemi adresinden resmî mahalle. YALNIZ ilçe/şehir alanlarından biri "Bandırma" ise ve semt/mahalle (ya da kırsal
 * mahallelerde yerleşim adı) listedeki bir adla birebir eşleşiyorsa döner; aksi hâlde null (tahmin yok, kullanıcı listeden seçer).
 */
export function mahalleFromPlace<T extends MahalleDef>(p: OsPlace | null | undefined, defs: readonly T[]): T | null {
  if (!p) return null;
  const inBandirma = [p.subregion, p.city, p.region].some((v) => typeof v === 'string' && areaKey(v) === 'bandirma');
  if (!inBandirma) return null;
  const clean = (v?: string | null) => (typeof v === 'string' ? v.replace(/\bMh\.?(?=\s|$)/g, 'Mahallesi') : null);
  return findMahalle(clean(p.district), defs) ?? (areaKey(p.city ?? '') !== 'bandirma' ? findMahalle(clean(p.city), defs) : null);
}
