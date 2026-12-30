/**
 * SUNUM MODU · Menü zenginleştirme (Aşama 7.0.1). fixtures/sunum/menuler-ek.json → sunucu biçiminde Menu.
 *
 * Gerçek kataloğa (doğrulanmış menüler) DOKUNMAZ; yalnız menüsü olmayan şubeler için ayrı bir veri katmanıdır:
 *   - 'brand'  = markanın genel menüsündeki ürünler; Bandırma şubesinde mevcudiyet ve fiyat doğrulanmadı.
 *   - 'sample' = gerçek menü bulunamadı; işletmenin mutfak türüne uygun ÖRNEK menü.
 * Her iki durumda da tüm fiyatlar TAHMİNİDİR (priceEstimated) ve arayüzde öyle etiketlenir.
 * Normal uygulama bu dosyayı hiç içe aktarmaz (yalnız src/presentation/install.ts).
 */
import type { Menu } from '../data/providers/types';
import { isArchivedItem } from '../../server/src/catalogArchive';

export interface ExtraMenuDoc {
  meta: { generatedAt: string };
  menus: Record<
    string,
    {
      /** 'branch' (M26.2) = ürünlerin tamamı şubenin gerçek menüsünden (normal modla aynı) */
      kind: 'brand' | 'sample' | 'branch';
      sources: { title: string; url: string; kind: string; accessedAt: string }[];
      /** M26.2: priceKind + checkedAt = şubesi doğrulanan kaynaktaki gerçek fiyat (dine_in restoran içi · delivery paket servis) */
      items: { name: string; category: string; price: number; description?: string; priceKind?: 'dine_in' | 'delivery'; checkedAt?: string; imageKey?: string }[];
      realSource?: { title: string; url: string; kind: string; accessedAt: string };
      note?: string;
    }
  >;
}

export const EXTRA_DISCLAIMER = {
  brand: 'Marka menüsü: ürünler markanın genel menüsünden alındı. Ürünler şubeye göre değişebilir; fiyatlar tahminidir.',
  sample: 'Örnek menü: işletmenin gerçek menüsü bulunamadı. Ürünler mutfak türüne göre seçilmiş örneklerdir; fiyatlar tahminidir.',
  branch: 'Ürünler ve fiyatlar şubenin çevrim içi sipariş menüsünden alındı (paket servis fiyatı). Restoran içi fiyatlar farklı olabilir.',
} as const;

const slug = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c] ?? c)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function buildExtraMenus(doc: ExtraMenuDoc): Record<string, Menu> {
  const out: Record<string, Menu> = {};
  for (const [venueId, m] of Object.entries(doc.menus)) {
    const src = m.sources[0];
    const source = {
      provider: 'presentation' as const,
      sourceId: `ornek:${venueId}`,
      url: src?.url,
      retrievedAt: src?.accessedAt ?? doc.meta.generatedAt,
      verifiedAt: null,
      isDemo: true,
    };
    const seen = new Set<string>();
    // M26.2: fiyat türü ayrımı normal modla aynı kurala göre (server/src/providers/estimated.ts). Veri yine sunum katmanıdır (isDemo).
    const real = m.realSource;
    const active = m.items.filter((it) => !isArchivedItem(venueId, it));
    const isReal = (it: (typeof m.items)[number]) => !!(real && it.priceKind && it.checkedAt);
    const mix = { dineIn: active.filter((it) => isReal(it) && it.priceKind === 'dine_in').length, delivery: active.filter((it) => isReal(it) && it.priceKind === 'delivery').length, estimated: active.filter((it) => !isReal(it)).length };
    const realKind = mix.delivery ? 'delivery' : mix.dineIn ? 'dine_in' : null;
    const prefix = m.kind === 'branch' ? 'sube' : 'ornek';
    out[venueId] = {
      venueId,
      // M25: pasif ürünler sunumda da gösterilmez (fikstür dosyası değişmez)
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
          ...(isReal(it)
            ? { source: { ...source, sourceId: id, url: real!.url, retrievedAt: it.checkedAt!, verifiedAt: it.checkedAt! }, priceKind: it.priceKind, priceSourceTitle: real!.title }
            : { source: { ...source, sourceId: id }, priceEstimated: true }),
        };
      }),
      source,
      disclaimer: (mix.estimated ? EXTRA_DISCLAIMER[m.kind === 'branch' ? 'brand' : m.kind] : EXTRA_DISCLAIMER.branch) + (m.note ? ' ' + m.note : ''),
      sourceTitle: m.kind === 'branch' ? real?.title : m.kind === 'brand' ? m.sources.map((s) => s.title).join(' · ') : 'Örnek menü (sunum)',
      ...(m.note && mix.estimated ? { estimateNote: m.note } : {}),
      ...(realKind ? { priceMix: mix, realSource: { title: real!.title, url: real!.url, checkedAt: real!.accessedAt } } : {}),
      priceStatus: 'current',
      priceDate: null,
      dataStatus: m.kind,
    };
  }
  return out;
}
