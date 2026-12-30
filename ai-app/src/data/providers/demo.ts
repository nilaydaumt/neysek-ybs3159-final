/**
 * Demo sağlayıcı — prototipteki TEMSİLİ örnek veri (data/restaurants.ts).
 * Gerçek Bandırma işletmeleri değildir; isDemo = true. Gerçek sağlayıcıların sonuçlarıyla aynı listede gösterilmez.
 */
import { RESTAURANTS } from '../restaurants';
import { allergensFromList } from '../../lib/allergens';
import type { DataProvider, Menu, SourceRef, Venue } from './types';

const DEMO_SOURCE = (id: string): SourceRef => ({
  provider: 'demo',
  sourceId: id,
  retrievedAt: '2026-11-25T00:00:00.000Z',
  verifiedAt: null,
  isDemo: true,
});

export const demoProvider: DataProvider = {
  id: 'demo',
  label: 'Örnek veri (prototip)',
  isDemo: true,
  capabilities: { discovery: true, menus: true, prices: true, allergens: true },
  isConfigured: () => true,
  async findVenues(q) {
    const list: Venue[] = RESTAURANTS.filter((r) => !q.cuisine || r.cuisines.includes(q.cuisine as never)).map((r) => ({
      id: 'demo:' + r.id,
      name: r.name,
      location: { lat: NaN, lon: NaN, area: r.area }, // örnek veride koordinat yok
      cuisines: [...r.cuisines],
      openingHours: r.hours,
      source: DEMO_SOURCE(r.id),
    }));
    return q.limit ? list.slice(0, q.limit) : list;
  },
  async getMenu(venueId) {
    const r = RESTAURANTS.find((x) => 'demo:' + x.id === venueId);
    if (!r) return null;
    const menu: Menu = {
      venueId,
      source: DEMO_SOURCE(r.id),
      disclaimer: 'Örnek veri: içerik ve alerjen bilgileri temsilidir.',
      items: r.dishes.map((d) => ({
        id: 'demo:' + d.id,
        venueId,
        name: d.name,
        description: d.desc,
        price: d.price,
        currency: 'TRY',
        category: null,
        dietTags: d.tags.filter((t) => t === 'vegan' || t === 'vegetarian'),
        allergens: allergensFromList(d.contains, 'Örnek veri: alerjen bilgisi temsilidir.'),
        photo: null,
        source: DEMO_SOURCE(d.id),
      })),
    };
    return menu;
  },
};
