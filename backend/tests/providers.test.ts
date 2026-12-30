/**
 * Veri sağlayıcı dönüştürücüleri — ağ çağrısı yapılmaz; sentetik test verisi kullanılır
 * ("Test Lokantası" gerçek bir işletme değildir).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGustuMenu, type GustuMenuResponse } from '../src/providers/gustu.ts';
import { osmToVenue, OSM_ATTRIBUTION } from '../src/providers/osm.ts';
import { allergenText, avoidStatus } from '../../ai-app/src/lib/allergens.ts';

const fixture: GustuMenuResponse = {
  restaurant: { id: 'r-test', slug: 'test-lokantasi', name: 'Test Lokantası' },
  branch: { id: 'b1', slug: 'merkez', name: 'Merkez' },
  disclaimer: 'Alerjen bilgileri restoranın beyanıdır.',
  sections: [
    {
      name: 'Ana yemekler',
      items: [
        { id: 'i1', name: 'Test pilav', price: 90, currency: 'TRY', itemType: 'food', allergens: ['milk'], dietTags: [], updatedAt: '2026-11-01T10:00:00Z' },
        { id: 'i2', name: 'Test salata', price: 85.5, currency: 'TRY', itemType: 'food', allergens: [] },
        { id: 'i3', name: 'Fiyatsız ürün', price: null, itemType: 'food' },
        { id: 'i4', name: 'Yabancı para', price: 10, currency: 'EUR', itemType: 'food' },
        { id: 'i5', name: 'Bira', price: 200, currency: 'TRY', itemType: 'alcohol' },
      ],
    },
  ],
};

test('Gustu: fiyat kuruşa çevrilir, bilinmeyen/yabancı fiyat null kalır, alkol çıkarılır', () => {
  const m = normalizeGustuMenu(fixture);
  const byId = Object.fromEntries(m.items.map((i) => [i.name, i]));
  assert.equal(byId['Test pilav'].price, 9000);
  assert.equal(byId['Test salata'].price, 8550);
  assert.equal(byId['Fiyatsız ürün'].price, null);
  assert.equal(byId['Yabancı para'].price, null);
  assert.equal(byId['Bira'], undefined);
  assert.equal(m.disclaimer, fixture.disclaimer);
  assert.equal(byId['Test pilav'].source.verifiedAt, '2026-11-01T10:00:00Z');
  assert.equal(byId['Test pilav'].source.isDemo, false);
});

test('Alerjen: boş liste "Bilinmiyor"; hiçbir zaman "güvenli" denmez', () => {
  const m = normalizeGustuMenu(fixture);
  const salad = m.items.find((i) => i.name === 'Test salata')!;
  const pilav = m.items.find((i) => i.name === 'Test pilav')!;
  assert.equal(salad.allergens.status, 'unknown');
  assert.match(allergenText(salad.allergens), /Bilinmiyor/);
  assert.equal(avoidStatus(salad.allergens, 'dairy'), 'unknown');
  assert.equal(avoidStatus(pilav.allergens, 'dairy'), 'contains');
  assert.equal(avoidStatus(pilav.allergens, 'gluten'), 'not-listed');
  assert.doesNotMatch(allergenText(pilav.allergens), /güvenli|içermez/i);
});

test('Gustu fotoğrafı izin doğrulanmadan "lisanslı" sayılmaz', () => {
  const m = normalizeGustuMenu({ ...fixture, sections: [{ name: 'x', items: [{ id: 'p', name: 'Foto', price: 1, imageUrl: 'https://example.invalid/a.jpg' }] }] });
  assert.equal(m.items[0].photo?.licensed, false);
});

test('OSM: ad yoksa listelenmez; atıf ve lisans taşınır; doğrulanmamış', () => {
  assert.equal(osmToVenue({ type: 'node', id: 1, lat: 40, lon: 28, tags: { amenity: 'cafe' } }), null);
  const v = osmToVenue({ type: 'node', id: 2, lat: 40.35, lon: 27.97, tags: { name: 'Test Kafe', cuisine: 'coffee_shop;burger', opening_hours: 'Mo-Su 08:00-22:00' } })!;
  assert.equal(v.id, 'osm:node/2');
  assert.deepEqual(v.cuisines, ['coffee_shop', 'burger']);
  assert.equal(v.source.attribution, OSM_ATTRIBUTION);
  assert.equal(v.source.license, 'ODbL-1.0');
  assert.equal(v.source.verifiedAt, null);
});
