/**
 * Arama dizini (Aşama 7.1): yalnız gerçek katalogdan — doğrulanmış şubeler (/api/venues?group=0) ve menüleri
 * (/api/venues/:id/menu). Bir kez yüklenir, 5 dk bellekte tutulur; yazarken sunucuya istek GİTMEZ.
 * Sunum modunda aynı uçlar yerel katmandan (src/presentation/localApi.ts) yanıtlanır.
 */
import { api, ApiError } from '../../data/providers/api';
import type { Menu, Venue } from '../../data/providers/types';
import type { SearchIndex, SearchItem, SearchVenue } from '../../lib/search';
import { venueArea } from '../venues/format';

export interface LoadedIndex {
  ix: SearchIndex;
  venues: Map<string, Venue>;
  /** bazı menüler yüklenemedi (sonuçlar eksik olabilir) */
  partial: boolean;
  at: number;
}
export type IndexError = 'offline' | 'server';

const TTL = 5 * 60_000;
let cache: LoadedIndex | null = null;
let inflight: Promise<LoadedIndex> | null = null;

export const toSearchVenue = (v: Venue): SearchVenue => ({
  id: v.id,
  name: v.name,
  brandName: v.brandName ?? null,
  branchLabel: v.branchLabel ?? null,
  category: v.category ?? null,
  cuisines: v.cuisines ?? [],
  area: venueArea(v),
  hasMenu: !!v.hasMenu,
});

export function menuItems(m: Menu): SearchItem[] {
  // Birden fazla ek ücret yayımlanmışsa en temkinli (en yüksek) olanı (loadCatalog ile aynı kural)
  const fee = [...(m.fees ?? [])].sort((a, b) => b.amount - a.amount)[0] ?? null;
  return m.items.map((it) => ({
    id: it.id,
    venueId: m.venueId,
    name: it.name,
    category: it.category ?? null,
    price: it.price ?? null,
    priceOk: m.priceStatus !== 'unconfirmed' && !it.priceUnverified && it.price != null,
    // Yalnız sunum modunda: örnek/marka menülerinin tahmini fiyatları (etiketli)
    ...(it.priceEstimated ? { priceEstimated: true } : {}),
    ...(it.priceKind ? { priceKind: it.priceKind } : {}),
    ...(m.dataStatus && m.dataStatus !== 'verified' ? { menuStatus: m.dataStatus } : {}),
    fee: fee ? { amount: fee.amount, label: fee.label, per: fee.per } : null,
  }));
}

async function build(): Promise<LoadedIndex> {
  const venues: Venue[] = [];
  for (let page = 1; page <= 10; page++) {
    const r = await api.venues({ page, pageSize: 30, group: 0 });
    venues.push(...r.venues);
    if (!r.hasMore) break;
  }
  const withMenu = venues.filter((v) => v.hasMenu);
  const items: SearchItem[] = [];
  let failed = 0;
  // En fazla 4 eşzamanlı menü isteği
  for (let i = 0; i < withMenu.length; i += 4) {
    const got = await Promise.allSettled(withMenu.slice(i, i + 4).map((v) => api.menu(v.id)));
    for (const g of got) {
      if (g.status === 'fulfilled') {
        if (g.value.menu) items.push(...menuItems(g.value.menu));
      } else failed++;
    }
  }
  if (withMenu.length && failed === withMenu.length) throw new ApiError(0);
  return { ix: { venues: venues.map(toSearchVenue), items }, venues: new Map(venues.map((v) => [v.id, v])), partial: failed > 0, at: Date.now() };
}

export function cachedIndex(): LoadedIndex | null {
  return cache && Date.now() - cache.at < TTL ? cache : null;
}

export function loadSearchIndex(force = false): Promise<LoadedIndex> {
  const c = !force && cachedIndex();
  if (c) return Promise.resolve(c);
  inflight ??= build()
    .then((r) => (cache = r))
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Kullanıcıya teknik ayrıntı göstermeden hata türü */
export function indexErrorKind(_e: unknown): IndexError {
  // Cihaz çevrimdışıysa "internet yok"; çevrimiçiyken ulaşılamayan ya da hata veren sunucu → "sunucu"
  return typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'server';
}

/** Testler için */
export function _resetSearchIndex() {
  cache = null;
  inflight = null;
}
