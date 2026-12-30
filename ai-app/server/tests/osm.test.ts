/**
 * OSM şehir veri kümesi testleri. Fikstür: GERÇEK Bandırma OSM verisinden 15 öğe (bkz. fixtures/*.json, ODbL).
 * Overpass'a gerçek istek atılmaz; sahte fetch fikstürü döner.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCityQuery, createOsmCity, normalizeOsm, distanceM, type OsmElement } from '../src/providers/osm.ts';
import { dishRowToMenuItem, type DishRow } from '../src/providers/supabase.ts';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/overpass-bandirma-sample.json', import.meta.url), 'utf8')) as { elements: OsmElement[] };
const MERKEZ = { lat: 40.3554705, lon: 27.9697603 }; // OSM: place=town "Bandırma" (node 168425015)

function overpass(calls: { n: number }, fail = false) {
  return (async () => {
    calls.n++;
    if (fail) throw new Error('ağ hatası');
    return new Response(JSON.stringify(fixture), { status: 200 });
  }) as unknown as typeof fetch;
}

test('normalizeOsm: isimsizler elenir, eksik alanlar uydurulmaz', () => {
  const { venues, stats } = normalizeOsm(fixture.elements, '2026-11-26T00:00:00Z');
  assert.equal(stats.raw, 15);
  assert.equal(stats.nameless, 2);
  assert.equal(stats.kept, 13);
  const onon = venues.find((v) => v.name === 'On On Kafe')!;
  assert.equal(onon.location?.address, 'Bandırma-Balıkesir Karayolu Caddesi, Doğruca Mahallesi, Bandırma'); // kapı no yok → eklenmez
  const kristal = venues.find((v) => v.name === 'Kristal Cafe')!;
  assert.equal(kristal.openingHours, null); // saat bilinmiyor → null
  assert.deepEqual(kristal.cuisines, []);
  assert.equal(kristal.category, 'restaurant'); // OSM'deki kategori korunur (adında "Cafe" geçse de)
  assert.equal(kristal.location?.lat, 40.3545121); // way → center
  const sb = venues.find((v) => v.name === 'Starbucks')!;
  assert.equal(sb.brand, 'Starbucks');
  assert.equal(sb.openingHours, 'Mo-Su 08:30-23:30');
  assert.ok(venues.every((v) => v.source.isDemo === false && v.source.verifiedAt === null));
});

test('normalizeOsm: tekrar kayıtlar (aynı ad, 75 m içinde) birleşir; kapanmış ve ilgisiz kayıt elenir', () => {
  const base = fixture.elements.find((e) => e.tags?.name === 'Fish Club')!;
  const synthetic: OsmElement[] = [
    base,
    { type: 'way', id: 1, center: { lat: base.lat! + 0.0002, lon: base.lon! }, tags: { amenity: 'restaurant', name: 'FISH CLUB' } },
    { type: 'node', id: 2, lat: 40.35, lon: 27.97, tags: { amenity: 'restaurant', name: 'Eski Lokanta', 'disused:amenity': 'restaurant' } },
    { type: 'node', id: 3, lat: 40.35, lon: 27.97, tags: { amenity: 'pharmacy', name: 'Eczane' } },
    { type: 'node', id: 4, lat: 40.35, lon: 27.97, tags: { amenity: 'restaurant', name: 'Personel Yemekhanesi', access: 'private' } },
  ];
  const { venues, stats } = normalizeOsm(synthetic);
  assert.equal(venues.length, 1);
  assert.equal(venues[0].id, `osm:node/${base.id}`); // daha çok etiketli kayıt kalır
  assert.equal(stats.duplicates, 1);
  assert.equal(stats.irrelevant, 3);
});

test('şehir sorgusu Bandırma idari sınırını ve 4 yemek kategorisini kullanır', () => {
  const q = buildCityQuery();
  assert.match(q, /area\["name"="Bandırma"\]\["boundary"="administrative"\]/);
  assert.match(q, /restaurant\|cafe\|fast_food\|food_court/);
});

test('sayfalama, mesafe sıralaması, kategori ve arama', async () => {
  const calls = { n: 0 };
  const city = createOsmCity({ userAgent: 'NEYSEK-test' }, overpass(calls));
  const p1 = await city.list({ ...MERKEZ, pageSize: 5 });
  assert.equal(p1.total, 13);
  assert.equal(p1.venues.length, 5);
  assert.equal(p1.hasMore, true);
  assert.ok(p1.attribution?.text.includes('OpenStreetMap'));
  const d = p1.venues.map((v) => v.distanceM!);
  assert.deepEqual(d, [...d].sort((a, b) => a - b));
  const p3 = await city.list({ ...MERKEZ, pageSize: 5, page: 3 });
  assert.equal(p3.venues.length, 3);
  assert.equal(p3.hasMore, false);
  assert.equal((await city.list({ category: 'fast_food' })).total, 3);
  assert.equal((await city.list({ q: 'balik' })).venues[0]?.name, 'ByBalık Lokantası'); // Türkçe katlama
  const noLoc = await city.list({});
  assert.ok(noLoc.venues.every((v) => v.distanceM === null)); // konum yoksa mesafe iddiası yok
  assert.equal(calls.n, 1, 'Overpass yalnız bir kez çağrıldı (önbellek)');
});

test('Overpass hatasında eski önbellek sunulur (stale); hiç veri yoksa hata', async () => {
  let t = 0;
  const calls = { n: 0 };
  let fail = false;
  const f = (async () => {
    calls.n++;
    if (fail) throw new Error('down');
    return new Response(JSON.stringify(fixture), { status: 200 });
  }) as unknown as typeof fetch;
  const city = createOsmCity({ userAgent: 'NEYSEK-test' }, f, () => t);
  await city.list({});
  fail = true;
  t = 25 * 3600_000; // önbellek süresi doldu
  const p = await city.list({});
  assert.equal(p.stale, true);
  assert.equal(p.total, 13);
  await city.list({}); // 60 sn dolmadan tekrar denenmez
  assert.equal(calls.n, 2);
  const empty = createOsmCity({ userAgent: 'x' }, overpass({ n: 0 }, true));
  await assert.rejects(() => empty.list({}));
});

test('mesafe hesabı (haversine) makul', () => {
  const km = distanceM(MERKEZ, { lat: 40.3351808, lon: 27.9383839 }) / 1000; // OSM: BANÜ yerleşkesi
  assert.ok(km > 3 && km < 4, String(km));
});

test('Supabase menü satırı: en son fiyat, temsili görsel anahtarı, bilinmeyen alerjen', () => {
  const row: DishRow = {
    id: '40000000-0000-0000-0000-000000000001',
    branch_id: 'b',
    name: 'Test pilav',
    description: null,
    diet_tags: [],
    allergens: [],
    allergen_status: 'unknown',
    is_available: true,
    menu_categories: { name: 'Ana yemek', position: 0 },
    menu_sources: { kind: 'team', url: null, verified_at: '2026-11-20T10:00:00Z' },
    dish_prices: [
      { price_kurus: 8000, observed_at: '2026-11-01T00:00:00Z', verified_at: null },
      { price_kurus: 9000, observed_at: '2026-11-20T00:00:00Z', verified_at: '2026-11-20T10:00:00Z' },
    ],
    image_mappings: { kind: 'library', library_key: 'pilavci-usta__tavuklu-pilav', photo_url: null, licensed: false },
  };
  const m = dishRowToMenuItem(row, 'osm:node/1');
  assert.equal(m.price, 9000);
  assert.equal(m.imageKey, 'pilavci-usta__tavuklu-pilav');
  assert.equal(m.photo, null);
  assert.equal(m.allergens.status, 'unknown');
  assert.equal(m.source.verifiedBy, 'team');
  assert.equal(dishRowToMenuItem({ ...row, dish_prices: [] }, 'x').price, null); // fiyat yoksa null
});
