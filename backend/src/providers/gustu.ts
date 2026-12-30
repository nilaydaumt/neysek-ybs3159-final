/**
 * Gustu sağlayıcısı (OPSİYONEL) — https://gustu.ai/developers
 *
 * Bandırma'da şu an Gustu'da restoran bulunmadığı için ana kaynak değildir; Gustu'ya katılan bir işletme
 * olursa menüsü buradan okunabilir.
 *  - SUNUCU TARAFI modülüdür; istemci Gustu'ya doğrudan istek atmaz. GUSTU_ENABLED=true değilse kapalıdır.
 *  - Menü: GET https://menu.gustu.ai/api/public/v1/restaurants/{slug}/menu?branch=&lang=  (anahtarsız, CORS açık,
 *    IP başına 60 istek/dk, yanıtlar 5 dk önbellekli). Çok şubelide branch yoksa 300 + şube listesi döner.
 *  - Keşif yalnız MCP (find_restaurants) ile; MCP sunucu tarafından çağrılmalıdır (burada uygulanmadı).
 *  - Chat API anahtarı (gk_live_…) restoran sahibine aittir ve yalnız sunucuda kullanılır — istemciye konmaz.
 *  - Her yanıttaki "disclaimer" gösterilmelidir; boş alerjen listesi "Bilinmiyor" demektir.
 *  - Ürün fotoğrafları (imageUrl) restoranındır; yeniden kullanım izni doğrulanmadıkça licensed = false
 *    (görsel kaydı yerel temsili görsele düşer).
 */
import { TL } from '../../../ai-app/src/lib/money.ts';
import { allergensFromList } from '../../../ai-app/src/lib/allergens.ts';
import type { DataProvider, Menu, MenuItem } from '../../../ai-app/src/data/providers/types.ts';
import { nowIso } from '../../../ai-app/src/data/providers/types.ts';

const BASE = 'https://menu.gustu.ai/api/public/v1';
let enabled = false;
export const configureGustu = (on: boolean) => {
  enabled = on;
};

interface GustuItem {
  id: string;
  name: string;
  description?: string | null;
  price?: number | null;
  currency?: string | null;
  url?: string;
  itemType?: string;
  imageUrl?: string | null;
  category?: string | null;
  dietTags?: string[];
  allergens?: string[];
  updatedAt?: string;
}
export interface GustuMenuResponse {
  restaurant: { id: string; slug: string; name: string };
  branch: { id: string; slug: string; name: string; address?: string | null; latitude?: number | null; longitude?: number | null };
  sections: { name: string; items: GustuItem[] }[];
  disclaimer?: string;
}

/** venueId biçimi: "gustu:{slug}@{branch}" */
export const gustuVenueId = (slug: string, branch?: string) => `gustu:${slug}${branch ? '@' + branch : ''}`;

export function normalizeGustuMenu(j: GustuMenuResponse, opts: { excludeAlcohol?: boolean } = {}): Menu {
  const venueId = gustuVenueId(j.restaurant.slug, j.branch?.slug);
  const at = nowIso();
  const items: MenuItem[] = [];
  for (const s of j.sections) {
    for (const it of s.items) {
      if (opts.excludeAlcohol !== false && it.itemType === 'alcohol') continue; // öğrenci önerilerinde alkol yok
      items.push({
        id: `gustu:${j.restaurant.id}:${it.id}`,
        venueId,
        name: it.name,
        description: it.description ?? null,
        // Yalnız TRY kabul; fiyat yoksa ya da başka para birimiyse null (uydurulmaz)
        price: typeof it.price === 'number' && (it.currency ?? 'TRY') === 'TRY' ? TL(it.price) : null,
        currency: 'TRY',
        category: it.category ?? s.name ?? null,
        dietTags: it.dietTags ?? [],
        allergens: allergensFromList(it.allergens, j.disclaimer),
        photo: it.imageUrl ? { url: it.imageUrl, licensed: false } : null,
        source: {
          provider: 'gustu',
          sourceId: it.id,
          url: it.url,
          attribution: 'Menü verisi: Gustu',
          retrievedAt: at,
          verifiedAt: it.updatedAt ?? null, // restoranın Gustu'daki son güncellemesi
          verifiedBy: 'restaurant',
          isDemo: false,
        },
      });
    }
  }
  return {
    venueId,
    items,
    disclaimer: j.disclaimer ?? null,
    source: { provider: 'gustu', sourceId: j.restaurant.id, url: `https://menu.gustu.ai/r/${j.restaurant.slug}`, attribution: 'Menü verisi: Gustu', retrievedAt: at, verifiedAt: null, verifiedBy: 'restaurant', isDemo: false },
  };
}

export const gustuProvider: DataProvider = {
  id: 'gustu',
  label: 'Gustu (opsiyonel)',
  isDemo: false,
  capabilities: { discovery: false, menus: true, prices: true, allergens: true },
  isConfigured: () => enabled,
  async findVenues() {
    return []; // REST keşif yok; MCP find_restaurants sunucu tarafında kullanılmalı
  },
  async getMenu(venueId) {
    const m = /^gustu:([a-z0-9-]+)(?:@([a-z0-9-]+))?$/.exec(venueId);
    if (!enabled || !m) return null;
    const qs = new URLSearchParams({ lang: 'tr' });
    if (m[2]) qs.set('branch', m[2]);
    const res = await fetch(`${BASE}/restaurants/${m[1]}/menu?${qs}`);
    if (res.status === 300) throw new Error('Gustu: şube seçilmeli (branch)');
    if (!res.ok) throw new Error(`Gustu ${res.status}`);
    return normalizeGustuMenu((await res.json()) as GustuMenuResponse);
  },
};
