/** Doğrulanmış katalog ve API testleri (server/data/verified-bandirma.json). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createVerifiedCatalog } from '../src/providers/verified.ts';

const raw = JSON.parse(readFileSync(new URL('../data/verified-bandirma.json', import.meta.url), 'utf8'));
// Motor kuralları (marka/şube, teyitsiz fiyat) Kent Lokantası örneğiyle yazıldı; arşivden bağımsız sınanır.
// Uygulamanın varsayılanı (Kent arşivde) dosya sonundaki "Aşama 7.2.4.2" testinde ayrıca doğrulanır.
const cat = createVerifiedCatalog(undefined, { archived: () => false });

test('veri dosyası kuralları: her işletme kaynaklı ve tarihli; fiyatlar pozitif kuruş; uydurma alan yok', () => {
  for (const v of raw.venues) {
    assert.equal(v.verification.status, 'verified');
    assert.ok(v.verification.sources.some((s: { kind: string }) => s.kind !== 'osm'), `${v.id}: OSM dışı bağımsız kaynak yok`);
    assert.match(v.verification.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    for (const it of v.menu?.items ?? []) {
      assert.ok(Number.isInteger(it.price) && it.price > 0 && it.price <= 10_000_000, it.id);
      assert.ok(!('allergens' in it), 'alerjen uydurulmamalı');
    }
    if (v.menu) assert.ok(v.menu.source.url.startsWith('https://'));
  }
  const names = raw.venues.map((v: { name: string }) => v.name);
  for (const hidden of ['Popcorn-Su', 'Beşiktaşlılar Kahvesi', 'Latife']) assert.ok(!names.includes(hidden), hidden);
});

test('liste yalnız doğrulanmışları döner; mesafe yalnız konum verilince', () => {
  const all = cat.list({ pageSize: 30, groupBrands: false });
  assert.equal(all.total, raw.venues.length);
  assert.ok(all.venues.every((v) => v.distanceM === null && v.source.isDemo === false));
  const near = cat.list({ lat: 40.3554705, lon: 27.9697603, pageSize: 30, groupBrands: false });
  const withLoc = near.venues.filter((v) => v.location);
  assert.ok(withLoc.every((v) => typeof v.distanceM === 'number'));
  assert.ok(near.venues.filter((v) => !v.location).every((v) => v.distanceM === null));
  const d = withLoc.map((v) => v.distanceM!);
  assert.deepEqual(d, [...d].sort((a, b) => a - b));
  assert.equal(cat.list({ q: 'salep' }).venues.some((v) => v.id === 'bnd-palas-kahve'), true); // menüde arama
});

test('menü: kaynak, fiyat tarihi ve "bilinmiyor" alerjen', () => {
  const m = cat.menu('bnd-palas-kahve')!;
  assert.equal(m.priceDate, '2026-11-15');
  assert.ok(m.items.length > 100);
  assert.ok(m.items.every((i) => i.allergens.status === 'unknown'));
  assert.equal(m.items.find((i) => i.name === 'Türk Kahvesi')?.price, 14000);
  assert.equal(cat.menu('bnd-komagene-haydar-cavus'), null); // platform menüsü aktarılmadı
});

test('API: /api/venues, /api/venues/:id, /menu, /api/catalog', async () => {
  const server = createServer(createApp(loadConfig({}), { log: () => {}, verified: cat }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const list = (await (await fetch(`${base}/api/venues?pageSize=5`)).json()) as { venues: { id: string }[]; total: number; hasMore: boolean };
    assert.equal(list.venues.length, 5);
    assert.equal(list.hasMore, true);
    const one = await fetch(`${base}/api/venues/bnd-callia-coffee`);
    assert.equal(one.status, 200);
    assert.equal((await fetch(`${base}/api/venues/osm%3Anode%2F13681643475`)).status, 404); // ham OSM kaydı açılmaz
    const menu = (await (await fetch(`${base}/api/venues/bnd-kent-lokantasi-hal/menu`)).json()) as { menu: { items: { price: number }[]; priceDate: string } };
    assert.equal(menu.menu.items[0].price, 8000);
    assert.equal(menu.menu.priceDate, '2026-03');
    const none = (await (await fetch(`${base}/api/venues/bnd-neya-street-food/menu`)).json()) as { menu: unknown };
    assert.equal(none.menu, null);
    const catalog = (await (await fetch(`${base}/api/catalog`)).json()) as { entries: { venue: { id: string }; menu: { priceStatus: string } }[] };
    // Teyit edilmemiş (haber kaynaklı) Kent Lokantası fiyatı bütçe kataloğuna girmez
    assert.deepEqual(catalog.entries.map((e) => e.venue.id).sort(), ['bnd-callia-coffee', 'bnd-palas-kahve']);
    assert.ok(catalog.entries.every((e) => e.menu.priceStatus === 'current'));
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
});

test('4.5: fiyat durumu, ek ücret, onay bekleyenler ve önerilen adaylar arayüze sızmaz', () => {
  const kent = cat.menu('bnd-kent-lokantasi-kurtulus')!;
  assert.equal(kent.priceStatus, 'unconfirmed'); // detayda uyarıyla gösterilir
  const palas = cat.menu('bnd-palas-kahve')!;
  assert.equal(palas.priceStatus, 'current');
  assert.deepEqual(palas.fees, []);
  const callia = cat.menu('bnd-callia-coffee')!;
  assert.equal(callia.fees?.[0]?.amount, 6000);
  assert.equal(callia.fees?.[0]?.per, 'unspecified');
  // Haber kaynaklı her menü açıkça teyitsiz işaretli olmalı
  for (const v of raw.venues) if (v.menu?.source.kind === 'news') assert.equal(v.menu.source.priceStatus, 'unconfirmed', v.id);
  // 16 bekleyen ve yeni aday (Öncü) API'den dönmez; durumları değişmedi
  const ids = new Set(cat.list({ pageSize: 30 }).venues.map((v) => v.id));
  assert.equal(raw.pending.length, 16);
  for (const p of raw.proposed) assert.ok(!ids.has(p.id), p.id);
  assert.equal(cat.get('bnd-oncu-doner'), null);
  // Liman AVM kiracıları: resmî AVM listesi + OSM; menü yok → yapay zekâ önerisine girmez
  const avm = raw.venues.filter((v: { id: string }) => v.id.startsWith('bnd-liman-avm-'));
  assert.equal(avm.length, 12);
  for (const v of avm) {
    assert.equal(v.menu, null);
    assert.equal(v.verification.basis, 'official_site');
  }
  assert.ok(cat.catalog().every((e) => !e.venue.id.startsWith('bnd-liman-avm-')));
});

test('4.6: marka/şube — Kent Lokantası listede tek kart, detayda iki şube; menüler karışmaz', () => {
  const all = cat.list({ pageSize: 30 });
  const kent = all.venues.filter((v) => v.brandId === 'kent-lokantasi');
  assert.equal(kent.length, 1);
  assert.equal(kent[0].branchCount, 2);
  assert.equal(all.total, raw.venues.length - 1); // 22 şube → 21 kart
  assert.equal(cat.list({ pageSize: 30, groupBrands: false }).total, raw.venues.length);
  const d = cat.get('bnd-kent-lokantasi-hal')!;
  assert.deepEqual(d.branches!.map((b) => b.branchLabel).sort(), ['Eski Hal Binası', 'Kurtuluş Caddesi']);
  const m1 = cat.menu('bnd-kent-lokantasi-hal')!, m2 = cat.menu('bnd-kent-lokantasi-kurtulus')!;
  assert.ok(m1.items.every((i) => i.venueId === 'bnd-kent-lokantasi-hal'));
  assert.ok(m2.items.every((i) => i.venueId === 'bnd-kent-lokantasi-kurtulus'));
  assert.notEqual(m1.items[0].id, m2.items[0].id); // ürün kimlikleri şubeye bağlı
});

test('4.6: kalıcı kapaklar — aynı görsel iki işletmede yok, eksikler açıkça "none"; harita bağlantısı API anahtarsız', () => {
  const keys = raw.venues.filter((v: { cover: { kind: string } }) => v.cover.kind === 'library').map((v: { cover: { key: string } }) => v.cover.key);
  assert.equal(keys.length, new Set(keys).size);
  for (const v of raw.venues) assert.ok(['library', 'none', 'licensed_photo'].includes(v.cover.kind), v.id);
  const cafes = raw.venues.filter((v: { category: string }) => v.category === 'cafe').map((v: { cover: { key: string } }) => v.cover.key);
  assert.equal(cafes.length, new Set(cafes).size); // her kafeye aynı kahve fotoğrafı atanmaz
  const bk = cat.get('bnd-liman-avm-burger-king')!;
  assert.match(bk.mapsUrl!, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.ok(decodeURIComponent(bk.mapsUrl!).includes('Liman AVM'));
  // M27: teyitli şubede bağlantı Google kaydına (Place ID) sabitlenir; hâlâ anahtarsız bir Maps URL'sidir (Places API çağrısı değil)
  assert.ok(!/key=/i.test(bk.mapsUrl!));
  assert.match(bk.mapsUrl!, /&query_place_id=ChIJ[A-Za-z0-9_-]+$/);
});
