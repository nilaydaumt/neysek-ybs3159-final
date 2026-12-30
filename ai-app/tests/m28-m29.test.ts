/** M28 + M29: ürün profili (mutfak etiketleri, olası alerjenler) ve kişisel sıralama. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toRestaurant } from '../src/features/catalog/loadCatalog';
import { rankDishes } from '../src/lib/recommend';
import { ALLERGENS, analyzeFood, avoidConflicts } from '../src/lib/foodProfile';
import type { Menu, Venue } from '../src/data/providers/types';
import type { AvoidId, CuisineId, Preferences } from '../src/domain/types';

const src = { provider: 'verified' as const, sourceId: 'x', url: 'https://ornek.invalid/', retrievedAt: '2026-12-15', verifiedAt: '2026-12-15', verifiedBy: 'team' as const, isDemo: false };
const NAMES = ['Tavuk Şiş', 'Margarita Pizza', 'Whopper Menü', 'Kuru Fasulye Pilav', 'Mercimek Çorbası', 'Izgara Köfte', 'Sebzeli Noodle', 'Falafel Dürüm', 'Tavuklu Pilav', 'Karışık Pizza'];
const venue = (id: string): Venue => ({ id, name: id, location: null, address: null, cuisines: [], openingHours: null, category: 'restaurant', brand: null, distanceM: null, hasMenu: true, source: src });
const menu = (venueId: string, names: string[]): Menu => ({
  venueId, source: src, disclaimer: null, priceDate: null, sourceTitle: 't',
  items: names.map((name, i) => ({ id: `${venueId}__${i}`, venueId, name, description: null, price: 15000, currency: 'TRY', category: 'Ana yemek', dietTags: [], allergens: { status: 'unknown', items: [] }, photo: null, source: src })),
});
// Her ürün ayrı işletmede: çeşitlilik kuralı (işletme başına bir ürün) sıralamayı gizlemesin
const restaurants = NAMES.map((n, i) => toRestaurant(venue(`v${i}`), menu(`v${i}`, [n])));
const P = (cuisines: CuisineId[], avoid: AvoidId[] = []) => ({ cuisines, avoid }) as Preferences;
const top = (p: Preferences, n = 3) => rankDishes(restaurants, new Map(), p, 30000, { max: n }).map((d) => d.name);

test('M28: ürün adından mutfak etiketi çıkar (tavuk, fast food, çorba, ev yemeği, olası etsiz)', () => {
  assert.ok(analyzeFood('Tavuk Şiş').cuisines.includes('chicken'));
  assert.ok(analyzeFood('Whopper Menü').cuisines.includes('fastfood'));
  assert.ok(analyzeFood('Mercimek Çorbası').cuisines.includes('soup'));
  assert.ok(analyzeFood('Kuru Fasulye Pilav').cuisines.includes('homestyle'));
  assert.equal(analyzeFood('Izgara Köfte').vegetarian, 'no');
  assert.equal(analyzeFood('Tavuk Burger').vegetarian, 'no');
  assert.equal(analyzeFood('Çiğ Köfte Dürüm').vegetarian, 'likely'); // "olası etsiz": doğrulanmış değildir
  assert.equal(analyzeFood('Günün menüsü').vegetarian, 'unknown');
});

test('M28: aynı bütçede farklı tercihler farklı öneri sırası üretir', () => {
  const none = top(P([]));
  const pizzaFast = top(P(['fastfood', 'world']));
  const chickenHome = top(P(['chicken', 'homestyle']));
  const veg = top(P(['vegetarian']));
  assert.ok(pizzaFast.some((n) => /Pizza|Whopper/.test(n)), pizzaFast.join());
  assert.ok(chickenHome.every((n) => /Tavuk|Fasulye|Pilav/.test(n)), chickenHome.join());
  assert.ok(veg.every((n) => !/Tavuk|Köfte|Whopper|Karışık/.test(n)), veg.join());
  assert.notDeepEqual(pizzaFast, chickenHome);
  assert.notDeepEqual(chickenHome, veg);
  assert.equal(none.length, 3); // tercih yoksa da öneri var (kimse dışlanmaz)
});

test('M28: beğeni bütçe kuralını delmez — sevilen ama bütçeyi aşan ürün önerilmez', () => {
  assert.deepEqual(rankDishes(restaurants, new Map(), P(['chicken']), 10000), []);
});

test('M29: addan çıkarım yalnız "olası"dır; ad eşleşmese de ürün güvenli sayılmaz', () => {
  const p = analyzeFood('Kaşarlı Tost');
  assert.ok(p.possible.includes('gluten') && p.possible.includes('milk'));
  assert.deepEqual(avoidConflicts(p.possible, ['dairy']), ['milk']);
  assert.deepEqual(avoidConflicts(analyzeFood('Günün menüsü').possible, ['dairy']), []);
  assert.equal(ALLERGENS.length, 14);
  // Alerjeni olan kullanıcıya içeriği doğrulanmamış hiçbir ürün önerilmez (çakışma çıkmayanlar dâhil)
  for (const a of ['gluten', 'dairy', 'egg', 'nuts', 'seafood', 'soy', 'sesame'] as AvoidId[]) assert.deepEqual(top(P(['chicken'], [a])), [], a);
  // "Acı" alerjen değildir ama aynı temkinli kural geçerli: bilgi yoksa öneri yok
  assert.deepEqual(top(P([], ['spicy'])), []);
});

test('M29: katalog ürününde olası alerjenler ayrı alanda tutulur, "içerir" alanı boş ve doğrulanmamış kalır', () => {
  const d = restaurants[1].dishes[0]; // Margarita Pizza
  assert.equal(d.allergensKnown, false);
  assert.deepEqual(d.contains, []);
  assert.ok((d.possibleAllergens ?? []).includes('gluten') && (d.possibleAllergens ?? []).includes('milk'));
});

test('M29: farklı kullanıcıların tercihleri birbirini etkilemez (saf işlev, paylaşılan durum yok)', () => {
  const a1 = top(P(['chicken']));
  top(P(['vegetarian'], ['gluten']));
  assert.deepEqual(top(P(['chicken'])), a1);
});
