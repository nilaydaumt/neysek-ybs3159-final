// Aşama 7.2.6 · Favoriler: kimlik yardımcıları, çift kayıt temizliği, arşiv süzgeci, durum geçişleri.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeDishFavs, activeVenueFavs, favoriteCounts, uniqueIds, venueIdOfDish } from '../src/features/favorites/favorites';
import { hydrateFrom, reducer } from '../src/state/store';

test('ürün kimliğinden şube kimliği; tekrarsız liste', () => {
  assert.equal(venueIdOfDish('bnd-palas-kahve__turk-kahvesi-turk-kahvesi'), 'bnd-palas-kahve');
  assert.deepEqual(uniqueIds(['a', 'b', 'a', '', null, 3, 'b']), ['a', 'b']);
  assert.deepEqual(uniqueIds(undefined), []);
});

test('arşivlenen şube ve ürünleri favori olarak gösterilmez; kayıt silinmez', () => {
  const f = { restaurants: ['bnd-palas-kahve', 'bnd-kent-lokantasi-hal'], dishes: ['bnd-kent-lokantasi-hal__gunun-menusu', 'bnd-palas-kahve__x'] };
  assert.deepEqual(activeVenueFavs(f.restaurants), ['bnd-palas-kahve']);
  assert.deepEqual(activeDishFavs(f.dishes), ['bnd-palas-kahve__x']);
  assert.deepEqual(favoriteCounts(f), { venues: 1, dishes: 1 });
  assert.equal(f.restaurants.length, 2); // girdiler değişmez
});

test('favori ekle/çıkar: aynı kimlik iki kez eklenmez; çıkarınca tamamen kalkar', () => {
  let s = hydrateFrom(null);
  s = reducer(s, { type: 'TOGGLE_FAV_RESTAURANT', id: 'bnd-kurtulus-pide' });
  s = reducer(s, { type: 'TOGGLE_FAV_DISH', id: 'bnd-palas-kahve__a' });
  assert.deepEqual(s.favorites, { restaurants: ['bnd-kurtulus-pide'], dishes: ['bnd-palas-kahve__a'] });
  s = reducer(s, { type: 'TOGGLE_FAV_RESTAURANT', id: 'bnd-kurtulus-pide' });
  assert.deepEqual(s.favorites.restaurants, []);
  s = reducer(s, { type: 'TOGGLE_FAV_RESTAURANT', id: 'bnd-kurtulus-pide' });
  s = reducer(s, { type: 'TOGGLE_FAV_RESTAURANT', id: 'bnd-palas-kahve' });
  assert.deepEqual(s.favorites.restaurants, ['bnd-kurtulus-pide', 'bnd-palas-kahve']);
});

test('kayıttan yüklerken çift/bozuk favori kayıtları temizlenir', () => {
  const s = hydrateFrom({ version: 1, favorites: { restaurants: ['a', 'a', 'b', null], dishes: 'bozuk' } } as never);
  assert.deepEqual(s.favorites, { restaurants: ['a', 'b'], dishes: [] });
});

test('M25: pasif ürün favori olarak gösterilmez ve sayılmaz; kayıt silinmez, aynı işletmenin diğer favorileri durur', async () => {
  const { ARCHIVED_ITEMS } = await import('../server/src/catalogArchive');
  const passive = ARCHIVED_ITEMS.flatMap((i) => i.ids);
  assert.ok(passive.length >= 6);
  const f = { restaurants: ['bnd-callia-coffee'], dishes: [...passive, 'bnd-callia-coffee__espresso-bar-affogato', 'bnd-liman-avm-arbys__tahmini-menuler-baska-menu'] };
  assert.deepEqual(activeDishFavs(f.dishes), ['bnd-callia-coffee__espresso-bar-affogato', 'bnd-liman-avm-arbys__tahmini-menuler-baska-menu']);
  assert.deepEqual(favoriteCounts(f), { venues: 1, dishes: 2 });
  assert.equal(f.dishes.length, passive.length + 2); // kayıt silinmez
  // Durum (state) içindeki favori kaydı ve geçmiş harcama / plan kalemi pasifleştirmeden etkilenmez
  let s = hydrateFrom(null);
  s = reducer(s, { type: 'TOGGLE_FAV_DISH', id: passive[0] });
  assert.deepEqual(s.favorites.dishes, [passive[0]]);
});
