/**
 * Aşama 7.0.1 · Sunum menü zenginleştirmesi: menüsü olmayan 18 şube için marka/örnek menüler.
 * Doğrulanmış veri ile tahmini/örnek veri AYRI katmanlarda durur; gerçek menü ve fiyatlar asla değişmez.
 */
import { isArchivedVenue } from '../server/src/catalogArchive';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import katalogJson from '../fixtures/sunum/katalog.json';
import reviewsJson from '../fixtures/sunum/degerlendirmeler.json';
import ekJson from '../fixtures/sunum/menuler-ek.json';
import { createPresentationApi, type SunumCatalog, type SunumReviews } from '../src/presentation/localApi';
import { buildExtraMenus, EXTRA_DISCLAIMER, type ExtraMenuDoc } from '../src/presentation/menuExtra';
import { search, type SearchItem, type SearchVenue } from '../src/lib/search';
import type { Menu } from '../src/data/providers/types';

const cat = katalogJson as unknown as SunumCatalog;
const data = reviewsJson as unknown as SunumReviews;
const doc = ekJson as unknown as ExtraMenuDoc;
const extra = buildExtraMenus(doc);
const NOW = Date.parse('2026-11-25T09:00:00Z');
const api = createPresentationApi(cat, data, () => NOW, extra);
const plain = createPresentationApi(cat, data, () => NOW);
const get = <T>(a: typeof api, path: string) => {
  const r = a.handle('GET', path);
  assert.equal(r.status, 200, path);
  return r.body as T;
};
const withMenu = Object.keys(cat.menus).filter((id) => cat.menus[id]);
const without = Object.keys(cat.venues).filter((id) => !cat.menus[id]);

test('kapsam: menüsü olmayan 18 şubenin her birine tam bir ek menü; menüsü olan 4 şubeye hiç', () => {
  assert.equal(withMenu.length, 4);
  assert.equal(without.length, 18);
  assert.deepEqual(Object.keys(extra).sort(), without.sort());
  for (const id of withMenu) assert.equal(extra[id], undefined);
  const items = Object.values(extra).flatMap((m) => m.items);
  // M26.2: sunum menüleri normal modun güncel katmanıyla eşitlendi → 257 ürün; M25'in 2 pasif ürünü (Arby's › Fırsat Menü,
  // Komagene › Bi' Çift Tatlı Menü) fikstürde durur, gösterilmez
  assert.equal(items.length, 255);
  assert.equal(Object.values(ekJson.menus).reduce((a: number, m: any) => a + m.items.length, 0), 257);
  assert.equal(new Set(items.map((i) => i.id)).size, items.length, 'ürün kimlikleri tekil');
  // Gerçek katalogda örnek ürün yok, örnek menülerde gerçek kimlik yok
  const realIds = new Set(withMenu.flatMap((id) => cat.menus[id]!.items.map((i) => i.id)));
  for (const it of items) assert.ok(!realIds.has(it.id));
  assert.doesNotMatch(JSON.stringify(cat), /__ornek-|priceEstimated|sunum-menu-zenginlestirme/);
});

// M26.2: sunum katmanı fiyat türünü normal modla aynı kuralla taşır. Her ürün TEK türdedir: tahmini (doğrulama tarihi yok) ya da
// şubesi doğrulanan kaynaktaki gerçek fiyat (tür + kaynak + kontrol tarihi). Veri yine sunum katmanıdır (provider presentation, isDemo).
test('etiketler: her ek menü "marka", "örnek" ya da "şube menüsü"; her ürün ya tahmini ya da türü ve kontrol tarihi olan gerçek fiyat; kaynak uydurulmaz', () => {
  const n = { est: 0, dineIn: 0, delivery: 0 };
  for (const m of Object.values(extra) as Menu[]) {
    assert.ok(m.dataStatus === 'brand' || m.dataStatus === 'sample' || m.dataStatus === 'branch', m.venueId);
    const est = m.items.filter((i) => i.priceEstimated);
    assert.ok(m.disclaimer?.startsWith(est.length ? EXTRA_DISCLAIMER[m.dataStatus === 'branch' ? 'brand' : (m.dataStatus as 'brand' | 'sample')] : EXTRA_DISCLAIMER.branch), m.venueId);
    assert.equal(m.source.verifiedAt, null, 'menünün geneli doğrulanmış görünmemeli; doğrulama ürün bazındadır');
    assert.equal(m.source.provider, 'presentation');
    assert.equal(m.source.isDemo, true);
    if (m.dataStatus === 'sample') {
      assert.ok(m.items.length >= 8 && m.items.length <= 20, `${m.venueId}: örnek menü 8–20 ürün`);
      assert.equal(m.sourceTitle, 'Örnek menü (sunum)');
    }
    if (m.dataStatus === 'branch') assert.equal(est.length, 0, `${m.venueId}: şube menüsünde tahmini ürün olmaz`);
    for (const it of m.items) {
      assert.ok(it.id.startsWith(m.venueId + (m.dataStatus === 'branch' ? '__sube-' : '__ornek-')), it.id);
      assert.ok(Number.isInteger(it.price) && it.price! > 0 && it.price! <= 200_000, `${it.id}: ${it.price}`);
      assert.equal(it.source.provider, 'presentation');
      if (it.priceEstimated) {
        assert.equal(it.priceKind, undefined, it.id);
        assert.equal(it.source.verifiedAt, null, it.id);
        n.est += 1;
      } else {
        assert.ok(it.priceKind === 'dine_in' || it.priceKind === 'delivery', it.id);
        assert.match(it.source.verifiedAt ?? '', /^\d{4}-\d{2}-\d{2}$/, it.id);
        assert.match(it.source.url ?? '', /^https:\/\//, it.id);
        assert.ok(it.priceSourceTitle, it.id);
        if (it.priceKind === 'dine_in') n.dineIn += 1;
        else n.delivery += 1;
      }
    }
    const real = m.items.length - est.length;
    if (real) assert.deepEqual(m.priceMix, { dineIn: m.items.filter((i) => i.priceKind === 'dine_in').length, delivery: m.items.filter((i) => i.priceKind === 'delivery').length, estimated: est.length });
    else assert.equal(m.priceMix, undefined);
  }
  // Normal modun katmanıyla aynı döküm (M26.1): 7 restoran içi · 89 paket servis · 159 tahmini
  assert.deepEqual(n, { est: 159, dineIn: 7, delivery: 89 });
  // Marka menülerinin her kaynağı gerçek bir bağlantı ve erişim tarihi taşır
  for (const [id, m] of Object.entries(doc.menus)) {
    if (m.kind !== 'brand') continue;
    assert.ok(m.sources.length >= 1, id);
    for (const s of m.sources) {
      assert.match(s.url, /^https:\/\//, id);
      assert.match(s.accessedAt, /^\d{4}-\d{2}-\d{2}$/, id);
    }
  }
});

test('tahmini fiyatlar tutarlı: aynı ürün türü için gerçek menülerdeki fiyat aralığından kopuk değil', () => {
  const price = (re: RegExp, menus: (Menu | null)[]) => menus.flatMap((m) => (m?.items ?? []).filter((i) => re.test(i.name) && i.price).map((i) => i.price!));
  const extraMenus = Object.values(extra);
  // Çay, ayran ve Türk kahvesi: tahminler 10–250 TL arasında ve aynı türde en pahalı tahmin en ucuzun 6 katını geçmez
  for (const re of [/^çay$/i, /^ayran/i, /^türk kahvesi$/i]) {
    const p = price(re, extraMenus);
    assert.ok(p.length >= 2, String(re));
    assert.ok(Math.min(...p) >= 1000 && Math.max(...p) <= 25_000, `${re}: ${p}`);
    assert.ok(Math.max(...p) <= Math.min(...p) * 6, `${re}: ${p}`);
  }
});

test('sunum API: gerçek menü önceliklidir; ek menüler yalnız menüsüz şubede, gerçek fiyatlar değişmez', () => {
  // Arşivlenen şubeler (Aşama 7.2.4.2, Kent Lokantası) aktif API'de yoktur; diğer gerçek menüler değişmez
  for (const id of withMenu) {
    if (isArchivedVenue(id)) {
      assert.equal(api.handle('GET', `/api/venues/${id}/menu`).status, 404, id);
      continue;
    }
    const a = get<{ menu: Menu }>(api, `/api/venues/${id}/menu`).menu;
    const b = get<{ menu: Menu }>(plain, `/api/venues/${id}/menu`).menu;
    assert.deepEqual(a, b, id);
    assert.ok(a.items.every((i) => !i.priceEstimated));
  }
  const mado = get<{ menu: Menu }>(api, '/api/venues/bnd-liman-avm-mado/menu').menu;
  // M26.2: Mado sunumda da normal moddaki menüyle listelenir (marka menüsü; 12 ürün şubenin paket servis fiyatıyla, 3 ürün tahmini)
  assert.equal(mado.dataStatus, 'brand');
  assert.deepEqual(mado.priceMix, { dineIn: 0, delivery: 12, estimated: 3 });
  assert.ok(mado.items.some((i) => /ravioli/i.test(i.name)));
  // Ek menü olmadan (eski davranış) menü yok
  assert.equal(get<{ menu: Menu | null }>(plain, '/api/venues/bnd-liman-avm-mado/menu').menu, null);
  // Bütçe/plan kataloğu: 2 güncel gerçek menü + 18 ek menü; ek menülerin hepsi tahmini işaretli
  const entries = get<{ entries: { venue: { id: string; hasMenu?: boolean }; menu: Menu }[] }>(api, '/api/catalog').entries;
  assert.equal(entries.length, 2 + 18);
  for (const e of entries.slice(2)) {
    assert.equal(e.venue.hasMenu, true);
    // M26.2: ek menüdeki her ürün ya tahmini ya da türü belli gerçek fiyattır (ikisi birden olmaz)
    assert.ok(e.menu.items.every((i) => !!i.priceEstimated !== !!i.priceKind));
  }
  // Liste araması yeni ürünleri bulur (yalnız ek menülü istemcide)
  const ids = (a: typeof api) => get<{ venues: { id: string }[] }>(a, '/api/venues?q=ravioli&group=0&pageSize=30').venues.map((v) => v.id);
  assert.ok(ids(api).includes('bnd-liman-avm-mado'));
  assert.ok(!ids(plain).includes('bnd-liman-avm-mado'));
});

test('arama: tahmini ürün bulunur, işaretli kalır ve fiyat filtresinde tahmini olarak yer alır', () => {
  const venues: SearchVenue[] = [{ id: 'bnd-liman-avm-mado', name: 'MADO', category: 'cafe', cuisines: ['dessert'], hasMenu: true }];
  const items: SearchItem[] = [
    { id: 'm1', venueId: 'bnd-liman-avm-mado', name: 'Künefe', category: 'Tatlılar', price: 22_000, priceOk: true, priceEstimated: true, menuStatus: 'sample' },
    { id: 'm2', venueId: 'bnd-liman-avm-mado', name: 'Fıstıklı Künefe', category: 'Tatlılar', price: 40_000, priceOk: false },
  ];
  const r = search({ venues, items }, 'künefe');
  assert.equal(r.items[0]?.item.name, 'Künefe');
  assert.equal(r.items[0]?.item.priceEstimated, true);
  assert.equal(r.items[0]?.item.menuStatus, 'sample');
  const f = search({ venues, items }, 'künefe 300 tl altı');
  assert.deepEqual(f.items.map((h) => h.item.id), ['m1']);
  assert.equal(f.unverifiedSkipped, 1);
});

test('izolasyon: ek menü verisi yalnız sunum giriş noktasından yüklenir; normal paket ve sunucu ona bağlanmaz', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  const users = walk('src').filter((f) => /\.(ts|tsx)$/.test(f) && readFileSync(f, 'utf8').includes('menuler-ek.json'));
  assert.ok(users.length >= 1 && users.every((f) => f.startsWith(join('src', 'presentation'))), users.join(', '));
  for (const f of walk('server/src')) assert.doesNotMatch(readFileSync(f, 'utf8'), /menuler-ek|menuExtra/, f);
  // Doğrulanmış sunucu verisinde tahmini/örnek kayıt yok
  assert.doesNotMatch(readFileSync('server/data/verified-bandirma.json', 'utf8'), /priceEstimated|__ornek-|Örnek menü/);
});

test('M25: sunum modunda pasif dört ürün menüde, bütçe kataloğunda ve aramada yok; fikstür dosyaları değişmedi', async () => {
  const { ARCHIVED_ITEMS, isArchivedItem } = await import('../server/src/catalogArchive');
  const get = (p: string) => api.handle('GET', p).body as any;
  for (const a of ARCHIVED_ITEMS) {
    const items = get(`/api/venues/${a.venueId}/menu`).menu.items as { id: string; name: string }[];
    assert.ok(items.length > 5);
    assert.ok(!items.some((i) => i.name === a.name || a.ids.includes(i.id)), `${a.venueName} › ${a.name}`);
    const hits = (get(`/api/venues?q=${encodeURIComponent(a.name)}&pageSize=30&group=0`).venues as { id: string }[]).map((v) => v.id);
    assert.ok(!hits.includes(a.venueId), `"${a.name}" araması`);
  }
  const all = (get('/api/catalog').entries as { venue: { id: string }; menu: { items: { id: string; name: string }[] } }[]).flatMap((e) => e.menu.items.map((i) => ({ v: e.venue.id, ...i })));
  assert.ok(all.length > 300);
  assert.ok(!all.some((i) => isArchivedItem(i.v, i)));
  // Aynı işletmenin başka ürünleri aramada bulunur (arama metni bozulmadı)
  assert.ok((get('/api/venues?q=affogato&pageSize=30&group=0').venues as { id: string }[]).some((v) => v.id === 'bnd-callia-coffee'));
  // Fikstürler geri alınabilirlik için ürünleri içermeye devam eder
  assert.ok(cat.menus['bnd-callia-coffee']!.items.some((i) => i.name === 'Matea'));
  assert.ok(doc.menus['bnd-liman-avm-arbys'].items.some((i) => i.name === 'Fırsat Menü'));
});
