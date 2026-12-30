/**
 * Konumdan mahalle bulma — CİHAZDA (GPS düzeltmesi).
 *
 * Kullanıcının konumu bunun için hiçbir yere gönderilmez: nokta, uygulamayla birlikte gelen mahalle sınırlarıyla
 * (src/data/mahalle-sinirlari.json — OpenStreetMap, ODbL; © OpenStreetMap katkıda bulunanlar) karşılaştırılır.
 * Saf işlevler: DOM, ağ ya da depolama kullanmaz.
 *
 * Sınırlar sadeleştirilmiştir ve resmî kadastro sınırı değildir; sonuç bir ÖNERİDİR — arayüz kullanıcıya sorar,
 * kullanıcı onaylamadan mahalle seçilmez. Hiçbir sınırın içinde/yakınında değilse null döner (tahmin yok).
 */
import sinirlar from '../data/mahalle-sinirlari.json';
import { mahalleId, type LatLon } from './geo';

type Pt = readonly [number, number]; // [lat, lon]
interface Shape {
  name: string;
  id: string;
  ring: Pt[];
  box: [number, number, number, number]; // minLat, minLon, maxLat, maxLon
  area: number;
}

export const MAHALLE_SINIR_KAYNAK: string = (sinirlar as { meta: { attribution: string } }).meta.attribution;
/** Sınırın dışında ama bu kadar yakınındaysa (m) en yakın mahalle önerilir (sadeleştirme payı + kıyı/iskele) */
export const NEAR_M = 150;

function decode(d: string): Pt[] {
  let la = 0;
  let lo = 0;
  return d.split(' ').map((s) => {
    const [a, b] = s.split(',').map(Number);
    la += a;
    lo += b;
    return [la / 1e5, lo / 1e5] as const;
  });
}

let cache: Shape[] | null = null;
function shapes(): Shape[] {
  if (cache) return cache;
  cache = (sinirlar as { items: { name: string; d: string }[] }).items.map((it) => {
    const ring = decode(it.d);
    const lats = ring.map((p) => p[0]);
    const lons = ring.map((p) => p[1]);
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][1] * ring[i][0] - ring[i][1] * ring[j][0];
    return { name: it.name, id: mahalleId(it.name), ring, box: [Math.min(...lats), Math.min(...lons), Math.max(...lats), Math.max(...lons)], area: Math.abs(a) / 2 };
  });
  return cache;
}

/** Nokta çokgenin içinde mi? (ışın yöntemi) */
function inside(c: LatLon, ring: readonly Pt[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i];
    const [yj, xj] = ring[j];
    if (yi > c.lat !== yj > c.lat && c.lon < ((xj - xi) * (c.lat - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const M_PER_DEG = 111_320;
/** Noktanın halkanın kenarlarına en kısa uzaklığı (m; küçük alanda düzlem yaklaşımı) */
function edgeDistanceM(c: LatLon, ring: readonly Pt[]): number {
  const kx = Math.cos((c.lat * Math.PI) / 180) * M_PER_DEG;
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = (ring[j][1] - c.lon) * kx;
    const ay = (ring[j][0] - c.lat) * M_PER_DEG;
    const bx = (ring[i][1] - c.lon) * kx;
    const by = (ring[i][0] - c.lat) * M_PER_DEG;
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

export interface MahalleHit {
  /** Resmî listedeki ad ("Mahallesi" eki olmadan) ve seçenek kimliği */
  name: string;
  id: string;
  /** inside = sınırın içinde · near = sınırın hemen dışında (≤ NEAR_M) */
  how: 'inside' | 'near';
  /** Sınıra uzaklık (m): inside ise sınırdan ne kadar içeride, near ise ne kadar dışarıda */
  edgeM: number;
}

/**
 * Konumun düştüğü mahalle. İki sınır (sadeleştirme yüzünden) üst üste biniyorsa noktanın sınırdan en içeride kaldığı
 * mahalle seçilir. Hiçbirinin içinde değilse ve en yakın sınır NEAR_M içindeyse o mahalle "near" olarak döner; değilse null.
 */
export function locateMahalle(c: LatLon | null | undefined): MahalleHit | null {
  if (!c || !Number.isFinite(c.lat) || !Number.isFinite(c.lon)) return null;
  const pad = 0.003; // ≈ 300 m: kutu ön elemesi
  const near = shapes().filter((s) => c.lat >= s.box[0] - pad && c.lat <= s.box[2] + pad && c.lon >= s.box[1] - pad && c.lon <= s.box[3] + pad);
  let best: MahalleHit | null = null;
  for (const s of near) {
    if (!inside(c, s.ring)) continue;
    const edgeM = Math.round(edgeDistanceM(c, s.ring));
    if (!best || edgeM > best.edgeM) best = { name: s.name, id: s.id, how: 'inside', edgeM };
  }
  if (best) return best;
  for (const s of near) {
    const edgeM = Math.round(edgeDistanceM(c, s.ring));
    if (edgeM <= NEAR_M && (!best || edgeM < best.edgeM)) best = { name: s.name, id: s.id, how: 'near', edgeM };
  }
  return best;
}

/** Denetim/test: sınırı yüklü mahalle sayısı ve her birinin köşe sayısı */
export const mahalleShapeStats = (): { name: string; id: string; points: number }[] => shapes().map((s) => ({ name: s.name, id: s.id, points: s.ring.length }));
