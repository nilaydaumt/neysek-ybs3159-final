// M25 (7.3.3): pasif ürünler — menü, arama, bütçe kataloğu ve tahmini katmanda görünmez; veri silinmez; ilgisiz ürün etkilenmez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARCHIVED_ITEMS, isArchivedDishId, isArchivedItem, withoutArchivedItems } from '../src/catalogArchive.ts';
import { loadEstimatedMenus, type EstimatedDoc } from '../src/providers/estimated.ts';
import { createVerifiedCatalog, loadVerified, type VerifiedFile } from '../src/providers/verified.ts';

const raw = loadVerified();
const est = loadEstimatedMenus();
const catalog = createVerifiedCatalog(raw, { estimated: est });
const estDoc = JSON.parse(readFileSync(new URL('../data/estimated-menus.json', import.meta.url), 'utf8')) as EstimatedDoc;

test('M25: pasif liste tam olarak dört ürün; her biri veri dosyasında gerçekten var (kimlik + işletme + ad doğrulaması)', () => {
  assert.deepEqual(ARCHIVED_ITEMS.map((i) => `${i.venueId}|${i.name}`).sort(), ["bnd-callia-coffee|Matea", "bnd-komagene-haydar-cavus|Bi' Çift Tatlı Menü", "bnd-liman-avm-arbys|Fırsat Menü", 'bnd-palas-kahve|Compana'].sort());
  for (const a of ARCHIVED_ITEMS) {
    const v = raw.venues.find((x) => x.id === a.venueId);
    assert.ok(v, a.venueId + ' katalogda olmalı');
    const inVerified = v!.menu?.items.find((i) => i.name === a.name);
    const inEstimated = estDoc.menus[a.venueId]?.items.find((i) => i.name === a.name);
    assert.ok(inVerified || inEstimated, `${a.venueName} › ${a.name} veri dosyasında bulunamadı (silinmemeli)`);
    if (inVerified) assert.ok(a.ids.includes(inVerified.id), a.name + ' kimliği');
    assert.ok(a.ids.every((id) => id.startsWith(a.venueId + '__')));
  }
});

test('M25: pasif ürünler menüde, aramada ve bütçe kataloğunda yok; aynı işletmenin diğer ürünleri duruyor', () => {
  for (const a of ARCHIVED_ITEMS) {
    const menu = catalog.menu(a.venueId)!;
    assert.ok(menu.items.length > 5, a.venueId);
    assert.ok(!menu.items.some((i) => i.name === a.name || a.ids.includes(i.id)), `${a.name} menüde görünmemeli`);
    const hits = catalog.list({ q: a.name, pageSize: 30, groupBrands: false }).venues.map((v) => v.id);
    assert.ok(!hits.includes(a.venueId), `"${a.name}" araması ${a.venueId} döndürmemeli`);
  }
  const all = catalog.catalog({ includeEstimated: true }).flatMap((e) => e.menu.items);
  assert.ok(all.length > 400);
  assert.ok(!all.some((i) => isArchivedDishId(i.id) || isArchivedItem(i.venueId, i)));
  // Sayılar: doğrulanmış 279 → 277 görünür (Matea, Compana); komşu ürünler yerinde
  const plain = createVerifiedCatalog(raw);
  const active = raw.venues.filter((v) => plain.get(v.id)); // arşivli şubeler (Kent) hariç
  const inFile = active.reduce((n, v) => n + (v.menu?.items.length ?? 0), 0);
  const shown = active.reduce((n, v) => n + (plain.menu(v.id)?.items.length ?? 0), 0);
  assert.deepEqual([inFile, shown], [277, 275]);
  assert.ok(catalog.menu('bnd-callia-coffee')!.items.some((i) => i.name === 'Affogato'));
  assert.ok(catalog.menu('bnd-palas-kahve')!.items.some((i) => /con panna/i.test(i.name)), 'Espresso Con Panna (ayrı ürün) kaldırılmamalı');
});

test('M25: eşleşme yalnız aynı şubede birebir ad ya da bilinen kimlikle; ilgisiz ve benzer adlı ürünler etkilenmez', () => {
  assert.equal(isArchivedItem('bnd-liman-avm-arbys', { name: 'Fırsat Menü' }), true);
  assert.equal(isArchivedItem('bnd-liman-avm-arbys', { name: 'fırsat  menü ' }), true); // yazım farkı (boşluk/büyük harf)
  assert.equal(isArchivedItem('bnd-komagene-haydar-cavus', { name: 'Bi’ Çift Tatlı Menü' }), true); // tipografik kesme işareti
  assert.equal(isArchivedItem('bnd-liman-avm-pasaport-pizza', { name: 'Fırsat Menü' }), false); // başka işletme
  assert.equal(isArchivedItem('bnd-liman-avm-arbys', { name: 'Süper Fırsat Menü' }), false); // benzer ad
  assert.equal(isArchivedItem('bnd-palas-kahve', { name: 'Matea' }), false); // Matea yalnız Callia'da pasif
  assert.equal(isArchivedItem('bnd-callia-coffee', { name: 'Matcha Latte' }), false);
  assert.equal(isArchivedDishId('bnd-callia-coffee__matcha-mate-matea'), true);
  assert.equal(isArchivedDishId(null), false);
  const list = [{ name: 'Matea' }, { name: 'Latte' }];
  assert.deepEqual(withoutArchivedItems('bnd-callia-coffee', list), [{ name: 'Latte' }]);
  assert.equal(withoutArchivedItems('bnd-palas-kahve', list), list); // değişmediyse aynı dizi
});

test('M25: canlı veri yeniden okunsa da süzme geçerli (kaynak ürünü geri getirse bile gösterilmez); dosya verisi değişmez', () => {
  // "Canlıdan yeni okunmuş" veri: ürünler yerinde, hatta yeni kimlikle gelmiş olsun
  const fresh: VerifiedFile = JSON.parse(JSON.stringify(raw));
  const callia = fresh.venues.find((v) => v.id === 'bnd-callia-coffee')!;
  const matea = callia.menu!.items.find((i) => i.name === 'Matea')!;
  matea.id = 'bnd-callia-coffee__yeni-kimlik';
  const c = createVerifiedCatalog(fresh);
  assert.ok(!c.menu('bnd-callia-coffee')!.items.some((i) => i.name === 'Matea'));
  assert.ok(callia.menu!.items.some((i) => i.name === 'Matea'), 'girdi verisi değiştirilmemeli');
  // Geri alınabilirlik: fikstür üreticisinin kullandığı seçenekle ürünler yerinde
  const keep = createVerifiedCatalog(raw, { keepArchivedItems: true });
  assert.ok(keep.menu('bnd-callia-coffee')!.items.some((i) => i.name === 'Matea'));
  assert.ok(keep.menu('bnd-palas-kahve')!.items.some((i) => i.name === 'Compana'));
});
