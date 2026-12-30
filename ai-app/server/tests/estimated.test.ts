// Aşama 7.2.7 · M06: tahmini fiyat katmanı — doğrulanmış veriyle karışmaz, sabittir, etiketlidir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildEstimatedMenus, loadEstimatedMenus, type EstimatedDoc } from '../src/providers/estimated.ts';
import { createVerifiedCatalog, loadVerified } from '../src/providers/verified.ts';
import { isArchivedVenue } from '../src/catalogArchive.ts';

const doc = JSON.parse(readFileSync(new URL('../data/estimated-menus.json', import.meta.url), 'utf8')) as EstimatedDoc;
const est = loadEstimatedMenus();
const plain = createVerifiedCatalog(loadVerified());
const withEst = createVerifiedCatalog(loadVerified(), { estimated: est });

test('tahmini katman: yalnız gerçek, aktif ve doğrulanmış menüsü olmayan şubeler için tanımlı', () => {
  for (const id of Object.keys(doc.menus)) {
    assert.ok(plain.get(id), `${id} katalogda yok (kurgusal işletme olamaz)`);
    assert.equal(isArchivedVenue(id), false);
    assert.equal(plain.menu(id), null, `${id} için doğrulanmış menü var; tahmini katman üzerine yazamaz`);
  }
});

test('tahmini katman: doğrulanmış menüler ve fiyatlar birebir aynı kalır', () => {
  for (const id of ['bnd-palas-kahve', 'bnd-callia-coffee']) {
    assert.deepEqual(withEst.menu(id), plain.menu(id));
    assert.ok(withEst.menu(id)!.items.every((i) => !i.priceEstimated && i.source.verifiedAt));
  }
  // Doğrulanmış menüsü olan şubeye tahmini veri verilse bile yok sayılır
  const forced = createVerifiedCatalog(loadVerified(), { estimated: { 'bnd-palas-kahve': est[Object.keys(est)[0]] } });
  assert.deepEqual(forced.menu('bnd-palas-kahve'), plain.menu('bnd-palas-kahve'));
});

// M26.1: katmandaki her ürün TAM OLARAK bir türdedir — tahmini (priceEstimated, verifiedAt yok) ya da şubesi doğrulanan kaynaktan
// gerçek fiyat (priceKind = restoran içi / paket servis, kaynak + kontrol tarihi var). İkisi asla aynı üründe birleşmez.
test('tahmini katman: her ürün veri düzeyinde işaretli — tahmini (verifiedAt yok) ya da türü, kaynağı ve kontrol tarihi olan gerçek fiyat', () => {
  const n = { est: 0, dineIn: 0, delivery: 0 };
  for (const [id, m] of Object.entries(est)) {
    const menu = withEst.menu(id)!;
    assert.ok(menu.dataStatus === 'brand' || menu.dataStatus === 'sample' || menu.dataStatus === 'branch');
    const estItems = menu.items.filter((i) => i.priceEstimated);
    if (estItems.length) assert.match(menu.disclaimer ?? '', /tahmini/i);
    else assert.match(menu.disclaimer ?? '', /paket servis fiyatı/);
    for (const it of menu.items) {
      assert.equal(it.source.provider, 'estimated');
      assert.ok(Number.isInteger(it.price) && it.price! > 0);
      if (it.priceEstimated) {
        assert.equal(it.priceKind, undefined, `${it.name}: tahmini ürün gerçek fiyat türü taşıyamaz`);
        assert.equal(it.source.verifiedAt, null);
        assert.ok(it.price! % 500 === 0, `${it.name}: tahmini fiyat 5 TL katı olmalı`);
        n.est += 1;
      } else {
        assert.ok(it.priceKind === 'dine_in' || it.priceKind === 'delivery', `${it.name}: işaretsiz ürünün fiyat türü olmalı`);
        assert.match(it.source.verifiedAt ?? '', /^\d{4}-\d{2}-\d{2}$/, `${it.name}: kontrol tarihi yok`);
        assert.match(it.source.url ?? '', /^https:\/\//, `${it.name}: kaynak bağlantısı yok`);
        assert.ok(it.priceSourceTitle, `${it.name}: kaynak adı yok`);
        if (it.priceKind === 'dine_in') n.dineIn += 1;
        else n.delivery += 1;
      }
    }
    // Menü özeti ürünlerle tutarlı; gerçek fiyat içeren menüde kaynak + kontrol tarihi var
    const real = menu.items.length - estItems.length;
    if (real) {
      assert.deepEqual(menu.priceMix, { dineIn: menu.items.filter((i) => i.priceKind === 'dine_in').length, delivery: menu.items.filter((i) => i.priceKind === 'delivery').length, estimated: estItems.length });
      assert.ok(menu.realSource?.url && menu.realSource.checkedAt);
    } else assert.equal(menu.priceMix, undefined);
    // 'branch' = tamamı şubenin gerçek menüsünden: tahmini ürün içermez
    if (menu.dataStatus === 'branch') assert.equal(estItems.length, 0);
    assert.equal(withEst.get(id)!.hasMenu, true);
    if (m.dataStatus === 'sample') assert.match(menu.disclaimer ?? '', /gerçek menüsü değildir/);
  }
  // M26.1 (14.12.2026): 7 restoran içi (Albatros) · 89 paket servis (Burger King 20, Arby's 16, Popeyes 11, Mado 12, Komagene 2, Neya 14, Snack & Rice 14) · 159 tahmini
  assert.deepEqual(n, { est: 159, dineIn: 7, delivery: 89 });
});

test('M26.1 · paket servis fiyatı restoran içi fiyatla karışmaz; Neya ve Snack & Rice eski örnek ürünleri dosyada durur ama aktif değildir', () => {
  // Restoran içi gerçek fiyat yalnız işletmenin kendi menüsünden (Albatros); platform kaynaklı hiçbir fiyat 'dine_in' değildir
  for (const menu of Object.values(est)) for (const it of menu.items) if (it.priceKind === 'dine_in') assert.match(it.source.url ?? '', /albocafe\.com/);
  for (const id of ['bnd-neya-street-food', 'bnd-snack-rice-foods']) {
    const raw = doc.menus[id] as unknown as { kind: string; items: { name: string }[]; replaced: { items: { name: string }[] } };
    assert.equal(raw.kind, 'branch');
    assert.ok(raw.replaced.items.length >= 13, 'eski örnek ürünler kalıcı silinmedi');
    const active = new Set(est[id].items.map((i) => i.name));
    assert.ok(raw.replaced.items.every((o) => !active.has(o.name)), 'eski örnek ürün aktif menüde yok');
    assert.ok(est[id].items.every((i) => i.priceKind === 'delivery' && i.id.includes('__sube-')));
  }
  // Şubesi resmen teyit edilemeyen kaynaklar (Baydöner, Pasaport) ve marka geneli (Terra) gerçek fiyat SAYILMAZ
  for (const id of ['bnd-liman-avm-baydoner', 'bnd-liman-avm-pasaport-pizza', 'bnd-liman-avm-terra-pizza']) assert.ok(est[id].items.every((i) => i.priceEstimated && !i.priceKind));
  // Pasif ürünler (M25) geri gelmedi
  assert.equal(est['bnd-liman-avm-arbys'].items.some((i) => i.name === 'Fırsat Menü'), false);
  assert.equal(est['bnd-komagene-haydar-cavus'].items.some((i) => /Çift Tatlı/.test(i.name)), false);
});

test('tahmini katman: fiyatlar sabittir (her yüklemede aynı), kimlikler benzersizdir', () => {
  const a = buildEstimatedMenus(doc);
  const b = buildEstimatedMenus(doc);
  assert.deepEqual(a, b);
  const ids = Object.values(a).flatMap((m) => m.items.map((i) => i.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('tahmini katman: bütçe kataloğuna yalnız açıkça istenirse girer; varsayılan (asistan) yalnız doğrulanmış veridir', () => {
  assert.deepEqual(withEst.catalog().map((e) => e.venue.id), plain.catalog().map((e) => e.venue.id));
  const all = withEst.catalog({ includeEstimated: true });
  assert.equal(all.length, plain.catalog().length + Object.keys(est).length);
  for (const e of all) {
    // M26.1: katman menüsünde gerçek ve tahmini ürün yan yana olabilir ama ÜRÜN düzeyinde asla karışmaz (her ürün tek türdedir);
    // doğrulanmış katalog menülerine ise tahmini ya da paket servis fiyatı hiç girmez
    const layer = !!est[e.venue.id] && !plain.menu(e.venue.id);
    assert.equal(e.menu.items.some((i) => i.source.provider === 'estimated'), layer);
    if (layer) assert.ok(e.menu.items.every((i) => !!i.priceEstimated !== !!i.priceKind), 'her ürün ya tahmini ya da türü belli gerçek fiyattır');
    else assert.ok(e.menu.items.every((i) => !i.priceEstimated && !i.priceKind));
  }
});

test('tahmini katman: 20 aktif şubenin tamamında menü görünür; arama tahmini ürün adlarını da bulur', () => {
  const page = withEst.list({ pageSize: 30, groupBrands: false });
  assert.equal(page.total, 20);
  assert.ok(page.venues.every((v) => v.hasMenu));
  assert.ok(withEst.list({ q: 'whopper', groupBrands: false }).venues.some((v) => v.id === 'bnd-liman-avm-burger-king'));
  assert.equal(plain.list({ q: 'whopper', groupBrands: false }).total, 0);
});

// Aşama 7.2.8: /api/areas ucu
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createServer } from 'node:http';

test('GET /api/areas: mahalle listesi döner; yanıt kişiye özel değildir', async () => {
  const srv = createServer(createApp(loadConfig({ ALLOWED_ORIGINS: 'http://localhost:5173' }), { verified: createVerifiedCatalog(loadVerified()), log: () => {} }));
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const { port } = srv.address() as { port: number };
    const res = await fetch(`http://127.0.0.1:${port}/api/areas`);
    assert.equal(res.status, 200);
    const j = (await res.json()) as { areas: { id: string; label: string; count: number; center: unknown }[]; basis: string };
    // M15: seçenekler yalnız resmî mahallelerdir (Liman AVM gibi yerler artık seçenek değil; işletmeleri katalogda kalır)
    assert.equal(j.basis, 'official_mahalle_list');
    assert.equal(j.areas.length, 55);
    assert.equal(j.areas.some((a) => a.label === 'Liman AVM'), false);
    assert.ok(j.areas.some((a) => a.label === 'Haydar Çavuş Mahallesi' && a.count === 3));
    assert.match(res.headers.get('cache-control') ?? '', /max-age=300/);
  } finally {
    srv.close();
  }
});
