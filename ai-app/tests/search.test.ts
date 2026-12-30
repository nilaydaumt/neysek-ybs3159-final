// Aşama 7.1 · Akıllı arama: Türkçe karakter, yazım hatası, restoran/şube/ürün adı, fiyat ve bütçe, filtreler, sonuçsuz arama.
// Dizin, gerçek kataloğun birebir kopyasından (fixtures/sunum/katalog.json; tests/sunum.test.ts doğrular) kurulur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fold, parseQuery, search, editDistance, type SearchIndex } from '../src/lib/search';
import { menuItems, toSearchVenue } from '../src/features/search/searchIndex';

const k = JSON.parse(fs.readFileSync(new URL('../fixtures/sunum/katalog.json', import.meta.url), 'utf8'));
const ix: SearchIndex = {
  venues: Object.values<any>(k.venues).map(toSearchVenue),
  items: Object.values<any>(k.menus).filter(Boolean).flatMap((m) => menuItems(m)),
};
const vnames = (r: ReturnType<typeof search>) => r.venues.map((h) => h.venue.name);
const inames = (r: ReturnType<typeof search>) => r.items.map((h) => h.item.name);
const realIds = new Set(Object.values<any>(k.menus).filter(Boolean).flatMap((m: any) => m.items.map((i: any) => i.id)));

test('dizin gerçek katalogdan: 22 şube, 279 ürün; Kent menüsünün teyitsiz fiyatları işaretli', () => {
  assert.equal(ix.venues.length, 22);
  assert.equal(ix.items.length, 279);
  assert.equal(ix.items.filter((i) => !i.priceOk).length, 2);
  assert.ok(ix.items.filter((i) => i.venueId === 'bnd-callia-coffee').every((i) => i.fee?.per === 'unspecified'));
});

test('normalizasyon ve Türkçe karakter toleransı', () => {
  assert.equal(fold('İSKENDER Döner ÇAY ığüşöç'), 'iskender doner cay igusoc');
  assert.deepEqual(vnames(search(ix, 'doner')), ['Baydöner (Liman AVM)']);
  assert.deepEqual(vnames(search(ix, 'DÖNER')), ['Baydöner (Liman AVM)']);
  assert.ok(inames(search(ix, 'cay')).includes('Çay'));
  assert.ok(inames(search(ix, 'IHLAMUR')).includes('Ihlamur'));
  assert.ok(inames(search(ix, 'ihlamur')).includes('Ihlamur'));
  assert.ok(inames(search(ix, 'Ice Tea')).includes('Ice Tea'));
});

test('küçük yazım hataları makul ölçüde tolere edilir; anlamsız sorgu sonuç vermez', () => {
  assert.equal(editDistance('hamburgr', 'hamburger'), 1);
  assert.ok(vnames(search(ix, 'hamburgr')).includes('Burger King (Liman AVM)'));
  assert.ok(inames(search(ix, 'türk kahvsi')).includes('Türk Kahvesi'));
  assert.ok(inames(search(ix, 'kruvsan')).includes('Tereyağlı Kruvasan'));
  const none = search(ix, 'zzzz qqq');
  assert.equal(none.venues.length + none.items.length, 0);
  // Gevşek eşleşme yok: "kahvaltı" araması "Kahveli Frappe" getirmez
  assert.ok(!inames(search(ix, 'kahvaltı')).includes('Kahveli Frappe'));
});

test('restoran, marka ve şube adıyla arama; tam eşleşme önce', () => {
  const r = search(ix, 'Palas Kahve');
  assert.equal(r.venues[0].venue.id, 'bnd-palas-kahve');
  // Restoran adı aramasında yalnız adı ya da kategorisi "kahve" olan Palas ürünleri gelir (125 ürünün tamamı değil)
  assert.ok(r.items.length > 0 && r.items.length < 125);
  assert.ok(r.items.every((h) => h.venue.id === 'bnd-palas-kahve' && /kahve/.test(fold(`${h.item.name} ${h.item.category}`))));
  assert.deepEqual(vnames(search(ix, 'Eski Hal')), ['Kent Lokantası (Eski Hal Binası)']);
  assert.equal(search(ix, 'Burger').venues[0].venue.name, 'Burger King (Liman AVM)');
  assert.deepEqual(vnames(search(ix, 'pizza')).sort(), ['Pasaport Pizza (Liman AVM)', 'Terra Pizza (Liman AVM)']);
  assert.equal(search(ix, 'Callia').venues[0].venue.id, 'bnd-callia-coffee');
});

test('ürün, içecek, kategori ve mutfak türüyle arama', () => {
  assert.deepEqual(inames(search(ix, 'simit')), ['Simit Tabağı']);
  assert.ok(inames(search(ix, 'tavuk')).includes('Çıtır Tavuk'));
  assert.ok(vnames(search(ix, 'tavuk')).includes('Popeyes (Liman AVM)'));
  const k1 = search(ix, 'Kahvaltı');
  assert.ok(vnames(k1).includes('Palas Kahve'));
  assert.ok(inames(k1).includes('Serpme Kahvaltı (İki Kişilik)'));
  assert.ok(search(ix, 'içecek').items.length > 100);
  assert.ok(inames(search(ix, 'tatlı')).includes('Tiramisu'));
  assert.ok(vnames(search(ix, 'çiğ köfte')).length === 2);
  assert.ok(inames(search(ix, 'palas latte')).every((n) => /latte/i.test(n)));
});

test('fiyat ifadeleri: üst/alt sınır, aralık; teyitsiz fiyat ve belirsiz ek ücret', () => {
  assert.equal(parseQuery('150 TL altı').maxPrice, 15000);
  assert.equal(parseQuery("150₺'den ucuz").maxPrice, 15000);
  assert.equal(parseQuery('en fazla 90 tl').maxPrice, 9000);
  assert.deepEqual([parseQuery('100-200 tl').minPrice, parseQuery('100-200 tl').maxPrice], [10000, 20000]);
  assert.equal(parseQuery('200 TL üstü').minPrice, 20000);
  const r = search(ix, '150 TL altı');
  assert.ok(r.items.length > 0);
  assert.ok(r.items.every((h) => h.item.priceOk && h.cost! <= 15000), 'her sonuç sınırın altında (ek ücret dahil)');
  assert.deepEqual(r.items.map((h) => h.cost), [...r.items.map((h) => h.cost)].sort((a, b) => a! - b!), 'fiyata göre artan');
  assert.equal(r.unverifiedSkipped, 2, 'Kent Lokantası’nın teyitsiz fiyatları filtreye girmez');
  assert.ok(!r.items.some((h) => h.venue.id.startsWith('bnd-kent')));
  // Callia: belirsiz 60 ₺ servis ücreti temkinli olarak eklenir → 80 ₺ dondurma "100 ₺ altı"na girmez
  const callia = search(ix, 'dondurma 100 tl altı');
  assert.equal(callia.items.length, 0);
  assert.ok(inames(search(ix, 'dondurma 150 tl altı')).includes('Dondurma (top başı, en az iki top)'));
  // Fiyat filtresi yokken teyitsiz ürün listelenir (bilgi olarak), fiyat filtresiyle listelenmez
  assert.equal(search(ix, 'günün menüsü').items.length, 2);
  assert.equal(search(ix, 'günün menüsü 200 tl altı').items.length, 0);
  // Aralık + alt sınır
  assert.ok(search(ix, '200 tl üstü').items.every((h) => h.item.price! >= 20000));
});

test('bütçeye uygun: kalan bütçe varsa ona, yoksa ekonomik sınıra göre; restoranlarda uygun ürün sayısı', () => {
  const withBudget = search(ix, 'Uygun fiyatlı yemekler', { budgetLimit: 12000 });
  assert.equal(withBudget.priceCap?.reason, 'budget');
  assert.ok(withBudget.items.every((h) => h.cost! <= 12000 && h.item.priceOk));
  const noBudget = search(ix, 'ucuz', { budgetLimit: 0 });
  assert.equal(noBudget.priceCap?.reason, 'economic');
  assert.ok(noBudget.items.every((h) => h.cost! <= 9000));
  assert.ok(withBudget.venues.every((h) => (h.matchingItems ?? 0) > 0), 'menüsü olmayan işletme fiyat filtresinde listelenmez');
});

test('arama ve filtreler birlikte: kategori, fiyat çipi, sıralama', () => {
  const cafe = search(ix, 'tavuk', { category: 'cafe' });
  assert.ok(cafe.venues.every((h) => h.venue.category === 'cafe'));
  assert.ok(cafe.items.every((h) => h.venue.category === 'cafe'));
  assert.ok(!vnames(cafe).includes('Popeyes (Liman AVM)'));
  const chip = search(ix, 'kahve', { maxPrice: 20000 });
  assert.ok(chip.items.every((h) => h.cost! <= 20000));
  // Sorgudaki sınır ile çip birlikte → daha sıkı olan geçerli
  assert.equal(search(ix, 'kahve 300 tl altı', { maxPrice: 15000 }).priceCap?.max, 15000);
  const cheap = search(ix, 'latte', { sort: 'price' });
  assert.deepEqual(cheap.items.map((h) => h.cost), [...cheap.items.map((h) => h.cost)].sort((a, b) => a! - b!));
});

test('sonuçlar uydurulmaz: her ürün ve işletme gerçek katalogda var', () => {
  for (const q of ['burger', 'pizza', 'kahve', '150 tl altı', 'uygun fiyatlı', 'tatlı', 'döner']) {
    const r = search(ix, q, { budgetLimit: 20000 });
    for (const h of r.items) assert.ok(realIds.has(h.item.id), h.item.id);
    for (const h of r.venues) assert.ok(k.venues[h.venue.id], h.venue.id);
  }
});

test('sunum modu: arama dizini aynı uçlardan (group=0) aktif 20 şubeyle kurulur (Kent Lokantası arşivde); puanlar dizine karışmaz', async () => {
  const { createPresentationApi } = await import('../src/presentation/localApi');
  const reviews = JSON.parse(fs.readFileSync(new URL('../fixtures/sunum/degerlendirmeler.json', import.meta.url), 'utf8'));
  const api = createPresentationApi(k, reviews, () => Date.parse('2026-11-28T12:00:00Z'));
  const flat = api.handle('GET', '/api/venues?group=0&pageSize=30').body as { venues: { id: string }[]; total: number };
  const grouped = api.handle('GET', '/api/venues?pageSize=30').body as { total: number };
  const { isArchivedVenue } = await import('../server/src/catalogArchive');
  assert.equal(flat.total, 20);
  assert.equal(grouped.total, 20);
  assert.deepEqual(new Set(flat.venues.map((v) => v.id)), new Set(Object.keys(k.venues).filter((id) => !isArchivedVenue(id))));
  // Dizin kayıtlarında puan/yorum alanı yoktur (arama yalnız katalog verisiyle çalışır)
  assert.ok(ix.venues.every((v) => !('rating' in v) && !('reviews' in v)));
});
