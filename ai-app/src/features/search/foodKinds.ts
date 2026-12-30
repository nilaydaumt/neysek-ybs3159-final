/**
 * Aşama 7.2.2 · Ana sayfa yemek türü kategorileri. Ürün adı + menü kategorisine göre eşleşir (Türkçe küçük harf).
 * Ana sayfada yalnız yüklenmiş katalogda en az bir ürünü olan türler gösterilir (uydurma kategori yok).
 */
import type { SearchItem } from '../../lib/search';

export type FoodKindId = 'kahvalti' | 'burger' | 'doner' | 'pizza' | 'ev' | 'tavuk' | 'cigkofte' | 'tatli' | 'kahve';
export interface FoodKind {
  id: FoodKindId;
  label: string;
  test: (it: Pick<SearchItem, 'name' | 'category'>) => boolean;
}

const low = (it: Pick<SearchItem, 'name' | 'category'>) => ({ n: it.name.toLocaleLowerCase('tr'), c: (it.category ?? '').toLocaleLowerCase('tr') });

const DESSERT = /künefe|baklava|sütlaç|kazandibi|profiterol|cheesecake|tiramisu|brownie|browni|sufle|suffle|waffle|dondurma|magnolia|san sebastian|pasta\b|kek\b|tart\b|mozaik|muhallebi|helva/;
const COFFEE = /kahve|latte|espresso|americano|cappuccino|macchiato|mocha|cortado|flat white|filtre|menengiç|cold brew|frappe/;

export const FOOD_KINDS: FoodKind[] = [
  { id: 'kahvalti', label: 'Kahvaltı', test: (it) => { const { n, c } = low(it); return /kahvaltı/.test(c) || /kahvaltı|menemen|omlet|yumurta|simit|poğaça|gözleme|börek/.test(n); } },
  { id: 'burger', label: 'Burger', test: (it) => /burger|whopper|big king/.test(low(it).n) },
  { id: 'doner', label: 'Döner', test: (it) => { const { n } = low(it); return /döner|iskender|tantuni/.test(n) || (/dürüm/.test(n) && !/çiğ köfte|joker/.test(n)); } },
  { id: 'pizza', label: 'Pizza', test: (it) => /pizza/.test(low(it).n) },
  { id: 'ev', label: 'Ev yemekleri', test: (it) => { const { n, c } = low(it); return /günün menüsü|ev yemek|tabldot/.test(n + ' ' + c) || /pilav|çorba|mantı|kuru fasulye|nohut|tavada tavuk|tavuk sote|köfte porsiyon/.test(n); } },
  { id: 'tavuk', label: 'Tavuk', test: (it) => { const { n } = low(it); return /tavuk|chicken|kanat|nugget|tenders|popchicken/.test(n) && !/pilav|çorba|salata/.test(n); } },
  { id: 'cigkofte', label: 'Çiğ köfte', test: (it) => /çiğ köfte|joker/.test(low(it).n) },
  { id: 'tatli', label: 'Tatlı', test: (it) => { const { n, c } = low(it); return /tatlı|pasta/.test(c) || DESSERT.test(n); } },
  { id: 'kahve', label: 'Kahve', test: (it) => { const { n, c } = low(it); return !/kahvaltı/.test(n) && (COFFEE.test(n) || /kahve|espresso|brew bar/.test(c)); } },
];

/** Yüklenen katalogda en az bir ürünü olan türler (sıra korunur) */
export function availableKinds(items: readonly Pick<SearchItem, 'name' | 'category'>[]): FoodKind[] {
  return FOOD_KINDS.filter((k) => items.some((it) => k.test(it)));
}
