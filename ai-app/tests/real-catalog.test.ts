/** 4.5 veri kalitesi kuralları: teyitsiz fiyat bütçeye girmez, servis ücreti bütçeye eklenir. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toRestaurant } from '../src/features/catalog/loadCatalog';
import { rankDishes } from '../src/lib/recommend';
import { dishCost, fitStatus, orderTotal, uncertainFee, worstCaseCost } from '../src/lib/cost';
import type { Menu, Venue } from '../src/data/providers/types';
import type { Preferences } from '../src/domain/types';

const src = { provider: 'verified' as const, sourceId: 'x', url: 'https://ornek.invalid/', retrievedAt: '2026-11-26', verifiedAt: '2026-11-26', verifiedBy: 'team' as const, isDemo: false };
const venue = (id: string): Venue => ({
  id, name: id, location: null, address: null, cuisines: [], openingHours: null, category: 'restaurant', brand: null,
  distanceM: null, hasMenu: true, source: src,
});
const menu = (venueId: string, extra: Partial<Menu>, price = 10000): Menu => ({
  venueId, source: src, disclaimer: null, priceDate: null, sourceTitle: 't',
  items: [{ id: `${venueId}__a`, venueId, name: 'Günün menüsü', description: null, price, currency: 'TRY', category: 'Yemek', dietTags: [], allergens: { status: 'unknown', items: [] }, photo: null, source: src }],
  ...extra,
});
const prefs = { avoid: [], cuisines: [] } as unknown as Preferences;

test('teyit edilmemiş fiyatlı menü bütçe kataloğuna ürün olarak girmez', () => {
  const r = toRestaurant(venue('kent'), menu('kent', { priceStatus: 'unconfirmed', priceDate: '2026-03' }, 8000));
  assert.equal(r.dishes.length, 0);
  assert.deepEqual(rankDishes([r], new Map(), prefs, 100000), []);
});

test('belirsiz servis ücreti fiyata eklenmez, ayrı tutulur; uygunluk en kötü durumla değerlendirilir', () => {
  const r = toRestaurant(venue('cafe'), menu('cafe', { priceStatus: 'current', fees: [{ label: 'Servis ücreti', amount: 6000, per: 'unspecified' }] }, 11000));
  const d = r.dishes[0];
  assert.equal(d.price, 11000); // menüde yazan fiyat değişmez
  assert.equal(dishCost(d), 11000); // kesin tutar: yalnız menü fiyatı
  assert.equal(uncertainFee(d), 6000); // ayrı alan
  assert.equal(worstCaseCost(d), 17000);
  assert.equal(fitStatus(d, 15000), 'maybe'); // ücret alınırsa aşabilir — kesin "uygun" denmez
  assert.equal(fitStatus(d, 17000), 'fits');
  assert.equal(fitStatus(d, 10000), 'over');
  assert.equal(rankDishes([r], new Map(), prefs, 15000).length, 0); // öneri kullanıcıyı bütçe dışına itmez
  assert.equal(rankDishes([r], new Map(), prefs, 17000).length, 1);
});

test('aynı işletmeden birden çok ürün: belirsiz ücret YALNIZ BİR KEZ sayılır', () => {
  const r = toRestaurant(venue('cafe'), menu('cafe', { priceStatus: 'current', fees: [{ label: 'Servis ücreti', amount: 6000, per: 'unspecified' }] }, 11000));
  const d = r.dishes[0];
  const t = orderTotal([{ dish: d, qty: 2 }, { dish: d }]);
  assert.deepEqual(t, { certain: 33000, uncertain: 6000, max: 39000 });
  const other = toRestaurant(venue('baska'), menu('baska', { priceStatus: 'current' }, 9000)).dishes[0];
  assert.deepEqual(orderTotal([{ dish: d }, { dish: other }]), { certain: 20000, uncertain: 6000, max: 26000 });
});

test('alerjen bilgisi bilinmeyen ürün kaçınılan malzeme varken önerilmez', () => {
  const r = toRestaurant(venue('v'), menu('v', { priceStatus: 'current' }, 9000));
  assert.equal(r.dishes[0].allergensKnown, false);
  assert.equal(rankDishes([r], new Map(), { ...prefs, avoid: ['gluten'] } as Preferences, 100000).length, 0);
});

test('görsel eşleştirme yanıltmaz: pizza/simit/çay için yanlış fotoğraf yok, Türkçe "pasta" tatlıdır', async () => {
  // Aşama 7: önceden bu ürünler için kütüphanede görsel yoktu (yanlış fotoğraf yerine ikon). Artık her biri KENDİ türünün
  // temsili görselini alır; yanlış fotoğraf (pizzaya tost, çaya latte, pastaya makarna) hâlâ hiçbir zaman atanmaz.
  const { resolveDishImage } = await import('../src/data/images/registry');
  assert.equal(resolveDishImage({ name: 'Karışık Pizza', category: 'Atıştırmalıklar', tags: ['cafe'] }), 'temsili__pizza');
  assert.equal(resolveDishImage({ name: 'Kalem (Sigara) Böreği', category: 'Kahvaltı', tags: ['cafe'] }), 'temsili__sigara-boregi');
  assert.equal(resolveDishImage({ name: 'Simit Tabağı', category: 'Kahvaltı', tags: ['cafe'] }), 'temsili__simit');
  assert.equal(resolveDishImage({ name: 'Demlik Çay', category: 'Sıcak İçecekler', tags: ['cafe'] }), 'temsili__cay');
  assert.equal(resolveDishImage({ name: 'Çikolatalı Pasta', category: 'Pastalar', tags: ['cafe'] }), 'temsili__pasta-dilim');
  assert.equal(resolveDishImage({ name: 'Iced Latte', category: 'Soğuk Kahveler', tags: ['cafe'] }), 'temsili__buzlu-latte');
  assert.equal(resolveDishImage({ name: 'Kremalı Tavuklu Makarna', tags: [] }), 'makarna-atolyesi__tavuklu-kremali');
  // Aşama 7.0.1: lahmacun artık kendi türünün görselini alır (pizzaya düşmez)
  assert.equal(resolveDishImage({ name: 'Lahmacun', category: 'Atıştırmalıklar', tags: ['cafe'] }), 'temsili__lahmacun');
  // M16.1: kazandibi artık kendi görselini alır (sütlaç/muhallebi ya da pasta fotoğrafı DEĞİL)
  assert.equal(resolveDishImage({ name: 'Kazandibi', category: 'Tatlılar', tags: ['cafe'] }), 'temsili__kazandibi');
  // Kütüphanede karşılığı hâlâ olmayan ürün yanlış fotoğrafa düşmez
  assert.equal(resolveDishImage({ name: 'Su Muhallebisi', category: 'Atıştırmalıklar', tags: ['cafe'] }), undefined);
});

// M26.1: fiyat türü teknik katmanda ayrıdır — paket servis fiyatı tahmini sayılmaz ama restoran içi fiyat gibi de taşınmaz
test('M26.1 · fiyat türü bütçe kataloğuna ürün bazında taşınır: paket servis ≠ tahmini ≠ restoran içi; kaynak ve kontrol tarihi ürünle gelir', () => {
  const est = { provider: 'estimated' as const, sourceId: 'x', url: 'https://tahmin.invalid/', retrievedAt: '2026-12-08', verifiedAt: null, isDemo: false };
  const base = menu('avm', { priceStatus: 'current', dataStatus: 'brand', sourceTitle: 'tahmin kaynağı' }).items[0];
  const m: Menu = {
    ...menu('avm', { priceStatus: 'current', dataStatus: 'brand', sourceTitle: 'tahmin kaynağı' }),
    source: est,
    items: [
      { ...base, id: 'avm__paket', name: 'Tavuk Burger Menü', price: 46500, source: { ...est, url: 'https://siparis.invalid/sube', verifiedAt: '2026-12-14' }, priceKind: 'delivery', priceSourceTitle: 'şube sipariş menüsü', imageKey: 'liman-burger__tavuk-burger' },
      { ...base, id: 'avm__ici', name: 'Menemen', price: 12000, source: { ...est, url: 'https://isletme.invalid/', verifiedAt: '2026-12-14' }, priceKind: 'dine_in', priceSourceTitle: 'işletme menüsü' },
      { ...base, id: 'avm__tahmini', name: 'Salata', price: 10000, source: est, priceEstimated: true },
    ],
  };
  const [paket, ici, tahmini] = toRestaurant(venue('avm'), m).dishes;
  assert.equal(paket.priceKind, 'delivery');
  assert.equal(paket.estimated, undefined);
  assert.deepEqual(paket.source, { url: 'https://siparis.invalid/sube', title: 'şube sipariş menüsü', priceDate: null, checkedAt: '2026-12-14' });
  assert.equal(paket.image, 'liman-burger__tavuk-burger'); // veride açıkça seçilen, içeriğe uygun görsel
  assert.equal(ici.priceKind, 'dine_in');
  assert.equal(ici.source?.checkedAt, '2026-12-14');
  assert.equal(tahmini.estimated, true);
  assert.equal(tahmini.priceKind, undefined);
  assert.equal(tahmini.source?.checkedAt, ''); // tahmini ürünün kontrol tarihi yoktur
  // Fiyatlar aynen taşınır (yuvarlama ya da dönüştürme yok)
  assert.deepEqual([paket.price, ici.price, tahmini.price], [46500, 12000, 10000]);
});

// M26.1: Neya ve Snack & Rice gerçek menü ürünleri — "görseli olmayan aktif ürün oluşturma" kuralı veri düzeyinde denetlenir
test('M26.1 · Neya ve Snack & Rice: aktif her ürünün kütüphanede var olan bir görseli var; açık görsel anahtarları geçerli', async () => {
  const { readFileSync } = await import('node:fs');
  // Sunucu modülü arayüzün tür denetimi kapsamı dışındadır (.ts uzantılı içe aktarımlar): yol değişkenle verilir
  const serverModule = '../server/src/providers/estimated.ts';
  const { buildEstimatedMenus } = (await import(serverModule)) as { buildEstimatedMenus: (d: unknown) => Record<string, Menu> };
  const { hasImage } = await import('../src/data/images/registry');
  const doc = JSON.parse(readFileSync(new URL('../server/data/estimated-menus.json', import.meta.url), 'utf8'));
  const menus = buildEstimatedMenus(doc);
  for (const id of ['bnd-neya-street-food', 'bnd-snack-rice-foods']) {
    const r = toRestaurant(venue(id), menus[id]);
    assert.equal(r.dishes.length, 14);
    for (const d of r.dishes) {
      assert.ok(d.image && hasImage(d.image), `${id} › ${d.name}: görsel yok`);
      assert.equal(d.priceKind, 'delivery');
      assert.equal(d.source?.checkedAt, '2026-12-14');
    }
  }
  // Katmandaki bütün açık görsel anahtarları kütüphanede var (yazım hatası yer tutucuya düşmesin)
  for (const m of Object.values(menus)) for (const it of m.items) if (it.imageKey) assert.ok(hasImage(it.imageKey), `${it.name}: ${it.imageKey} kütüphanede yok`);
  // Tavuklu burger tavuk burger görseliyle, kremalı makarna kremalı makarna görseliyle eşleşir (içerikle uyuşmayan görsel yok)
  const neya = toRestaurant(venue('bnd-neya-street-food'), menus['bnd-neya-street-food']).dishes;
  assert.equal(neya.find((d) => d.name === 'Neya Soslu Chicken Burger')!.image, 'liman-burger__tavuk-burger');
  const snack = toRestaurant(venue('bnd-snack-rice-foods'), menus['bnd-snack-rice-foods']).dishes;
  assert.equal(snack.find((d) => d.name === 'Kremalı Mantarlı Tavuklu Makarna')!.image, 'makarna-atolyesi__tavuklu-kremali');
});
