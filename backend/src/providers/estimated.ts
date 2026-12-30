/**
 * TAHMİNİ FİYAT KATMANI (Aşama 7.2.7 · M06) — server/data/estimated-menus.json.
 *
 * Normal modda, doğrulanmış menüsü OLMAYAN şubelere etiketli bir menü sağlar. Doğrulanmış veriye asla karışmaz:
 *   - Doğrulanmış menüsü olan şubede bu katman hiç kullanılmaz (providers/verified.ts).
 *   - Her ürün `priceEstimated: true` taşır; kaynağında `verifiedAt: null` ve `provider: 'estimated'` vardır.
 *   - Menü `dataStatus` ile ayrılır: 'brand' (markanın genel menüsü; tarihli kaynak örneklerinden fiyat) ya da
 *     'sample' (menüye ulaşılamadı; ÖRNEK ürünler — işletmede satıldığı iddia edilmez).
 *   - Fiyatlar dosyada sabittir; rastgele üretim yoktur. Canlı veritabanına yazılmaz.
 * Sunum modunun kendi ek menü dosyası ayrıdır ve değişmedi (sunucu ona bağlanmaz).
 */
import { readFileSync } from 'node:fs';
import type { Menu, SourceRef } from '../../../ai-app/src/data/providers/types.ts';
import { isArchivedItem } from '../catalogArchive.ts';

export interface EstimatedDoc {
  meta: { generatedAt: string };
  menus: Record<
    string,
    {
      /** 'branch' (M26.1) = ürünlerin tamamı işletmenin/şubenin gerçek menüsünden; fiyat türü ürün bazında `priceKind` */
      kind: 'brand' | 'sample' | 'branch';
      sources: { title: string; url: string; kind: string; accessedAt: string; publishedAt?: string }[];
      items: {
        name: string;
        category: string;
        price: number;
        description?: string;
        /** M26.1: şubesi doğrulanan kaynaktaki GERÇEK fiyat. Yoksa ürün tahminidir. */
        priceKind?: 'dine_in' | 'delivery';
        checkedAt?: string;
        imageKey?: string;
      }[];
      /** M26.1: doğrulanmış fiyatların kaynağı (ürün bazında `priceKind` taşıyanlar için) */
      realSource?: { title: string; url: string; kind: string; accessedAt: string };
      note?: string;
    }
  >;
}

export const ESTIMATED_DISCLAIMER = {
  brand: 'Marka menüsü: ürünler markanın genel menüsünden alındı. Ürünler şubeye göre değişebilir; fiyatlar tahminidir.',
  sample: 'Örnek menü: işletmenin kendi menüsüne ulaşılamadı. Ürünler mutfak türüne göre seçilmiş örneklerdir, işletmenin gerçek menüsü değildir; fiyatlar tahminidir.',
  branch: 'Ürünler ve fiyatlar şubenin çevrim içi sipariş menüsünden alındı (paket servis fiyatı). Restoran içi fiyatlar farklı olabilir.',
} as const;
/** M26.1: karışık menülerde (gerçek + tahmini) tek cümlelik açıklama */
export const REAL_PRICE_NOTE = {
  delivery: 'İşaretsiz fiyatlar şubenin çevrim içi sipariş menüsündeki paket servis fiyatıdır; restoran içi fiyatlar farklı olabilir.',
  dine_in: 'İşaretsiz fiyatlar işletmenin kendi menüsündeki restoran içi fiyattır.',
} as const;

const slug = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c] ?? c)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function buildEstimatedMenus(doc: EstimatedDoc): Record<string, Menu> {
  const out: Record<string, Menu> = {};
  for (const [venueId, m] of Object.entries(doc.menus)) {
    if (!m.items.length) continue;
    const src = m.sources[0];
    const real = m.realSource;
    // 'branch' menüde menünün kendi kaynağı gerçek kaynaktır; diğerlerinde tahminin dayandığı kaynak (ürün bazında ayrıca işaretlenir)
    const whole = m.kind === 'branch' && real ? real : null;
    const source: SourceRef = { provider: 'estimated', sourceId: `tahmini:${venueId}`, url: (whole ?? src)?.url, retrievedAt: (whole ?? src)?.accessedAt ?? doc.meta.generatedAt, verifiedAt: whole ? whole.accessedAt : null, isDemo: false };
    const seen = new Set<string>();
    const active = m.items.filter((it) => !isArchivedItem(venueId, it));
    const isReal = (it: (typeof m.items)[number]) => !!(real && it.priceKind && it.checkedAt);
    const mix = { dineIn: active.filter((it) => isReal(it) && it.priceKind === 'dine_in').length, delivery: active.filter((it) => isReal(it) && it.priceKind === 'delivery').length, estimated: active.filter((it) => !isReal(it)).length };
    const realKind = mix.delivery ? 'delivery' : mix.dineIn ? 'dine_in' : null;
    const prefix = m.kind === 'branch' ? 'sube' : 'tahmini';
    out[venueId] = {
      venueId,
      // M25: pasif ürünler katmana alınmaz (dosyada kalır). Kimlik üretimi değişmez: kalan ürünlerin kimlikleri aynıdır.
      items: active.map((it) => {
        let id = `${venueId}__${prefix}-${slug(it.category)}-${slug(it.name)}`;
        while (seen.has(id)) id += '-x';
        seen.add(id);
        return {
          id,
          venueId,
          name: it.name,
          description: it.description ?? null,
          price: Math.round(it.price * 100),
          currency: 'TRY' as const,
          category: it.category,
          dietTags: [],
          allergens: { status: 'unknown' as const, items: [] },
          photo: null,
          ...(it.imageKey ? { imageKey: it.imageKey } : {}),
          // M26.1: gerçek fiyatın kaynağı ve kontrol tarihi ürün bazında saklanır; tahmini üründe verifiedAt null kalır
          ...(isReal(it)
            ? { source: { ...source, sourceId: id, url: real!.url, retrievedAt: it.checkedAt!, verifiedAt: it.checkedAt! }, priceKind: it.priceKind, priceSourceTitle: real!.title }
            : { source: { ...source, sourceId: id }, priceEstimated: true }),
        };
      }),
      source,
      disclaimer: (mix.estimated ? ESTIMATED_DISCLAIMER[m.kind === 'branch' ? 'brand' : m.kind] : ESTIMATED_DISCLAIMER.branch) + (realKind && mix.estimated ? ' ' + REAL_PRICE_NOTE[realKind] : '') + (m.note ? ' ' + m.note : ''),
      sourceTitle: m.kind === 'branch' ? real?.title : m.kind === 'brand' ? m.sources.map((s) => s.title).join(' · ') : undefined,
      ...(m.note && mix.estimated ? { estimateNote: m.note } : {}),
      ...(realKind ? { priceMix: mix, realSource: { title: real!.title, url: real!.url, checkedAt: real!.accessedAt } } : {}),
      priceStatus: 'current',
      priceDate: m.kind === 'brand' ? (src?.publishedAt ?? null) : null,
      dataStatus: m.kind,
      fees: [],
    };
  }
  return out;
}

let cached: Record<string, Menu> | null = null;
export function loadEstimatedMenus(path = new URL('../../data/estimated-menus.json', import.meta.url)): Record<string, Menu> {
  if (cached) return cached;
  try {
    cached = buildEstimatedMenus(JSON.parse(readFileSync(path, 'utf8')) as EstimatedDoc);
  } catch {
    cached = {}; // dosya yoksa katman kapalıdır; doğrulanmış katalog aynen çalışır
  }
  return cached;
}
