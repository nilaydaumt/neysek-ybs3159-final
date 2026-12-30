/** M49: akıllı sepet (Planım'ın görünümü) ve veri odaklı sipariş platformları. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { MealItem } from '../src/domain/types';
import { buildCart, cartItems, orderText, pendingAskable, splitPaid, PENDING_MAX_AGE_MS, type PendingOrder } from '../src/features/cart/cart';
import { LOCAL_DELIVERY, genericOptions, hostAllowed, isAllowedUrl, optionsFor, orderOptions, preferFirst, sanitizeDelivery, validateDelivery, type DeliveryData } from '../src/lib/delivery';

const json = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const TODAY = '2026-12-26';
let seq = 0;
const item = (over: Partial<MealItem> = {}): MealItem => ({
  id: `i${++seq}`, date: TODAY, mealId: 'm1', dishId: 'd1', venueId: 'v1', dishName: 'Whopper Menü', venueName: 'Burger King', price: 46500, priceDate: null,
  source: 'menu', status: 'planned', expenseId: null, createdAt: seq, ...over,
});

test('M49 sepet: yalnız BUGÜNÜN planlanmış kalemleri görünür (geçmiş harcama ve başka gün karışmaz)', () => {
  const items = [item(), item({ status: 'eaten', expenseId: 'e1' }), item({ date: '2026-12-25' }), item({ date: '2026-12-27' })];
  assert.equal(cartItems(items, TODAY).length, 1);
  assert.equal(buildCart(items, TODAY).count, 1);
  assert.equal(buildCart(undefined, TODAY).count, 0);
});

test('M49 sepet: aynı ürün tek satırda adetle; restoranlara göre gruplanır; ara toplam ve toplam tutarlı', () => {
  const items = [item(), item(), item({ dishId: 'd2', dishName: 'Big King Menü', price: 46000 }), item({ venueId: 'v2', venueName: 'Palas Kahve', dishId: 'p1', dishName: 'Türk Kahvesi', price: 14000 })];
  const c = buildCart(items, TODAY);
  assert.equal(c.groups.length, 2);
  assert.equal(c.count, 4);
  const bk = c.groups[0];
  assert.equal(bk.lines.length, 2);
  assert.equal(bk.lines[0].qty, 2);
  assert.equal(bk.lines[0].total, 93000);
  assert.equal(bk.subtotal, 139000);
  assert.equal(c.total, 153000);
  // Sepet yeni kayıt üretmez: satırlardaki kalemler plan kalemlerinin kendisidir
  assert.deepEqual(c.groups.flatMap((g) => g.lines.flatMap((l) => l.items.map((i) => i.id))).sort(), items.map((i) => i.id).sort());
});

test('M49 sepet: farklı fiyat ya da ek ürün ayrı satırdır; ≈ ve P işaretleri taşınır', () => {
  const c = buildCart([item({ estimated: true }), item({ priceKind: 'delivery' }), item({ addOn: { dishId: null, name: 'Ayran', price: 3000 } })], TODAY);
  const lines = c.groups[0].lines;
  assert.equal(lines.length, 3);
  assert.equal(lines[0].estimated, true);
  assert.equal(lines[1].delivery, true);
  assert.equal(lines[2].name, 'Whopper Menü + Ayran');
  assert.equal(lines[2].unit, 49500);
  assert.ok(c.estimated && c.delivery);
});

test('M49: sipariş listesi metni yalnız ad ve adet içerir (fiyat yok)', () => {
  const g = buildCart([item(), item(), item({ dishId: 'd2', dishName: 'Soğan Halkası', price: 9000 })], TODAY).groups[0];
  assert.equal(orderText(g), 'Burger King\n2 × Whopper Menü\n1 × Soğan Halkası');
  assert.doesNotMatch(orderText(g), /₺|\d{3}/);
});

test('M49: ödenen tutar kalemlere orantılı paylaştırılır; toplam TAM olarak ödenen tutardır', () => {
  const items = [item({ price: 46500 }), item({ price: 46500 }), item({ price: 46000 })];
  for (const paid of [139000, 150000, 99990, 100001, 3]) {
    const s = splitPaid(items, paid);
    assert.equal([...s.values()].reduce((a, b) => a + b, 0), paid, String(paid));
    assert.ok([...s.values()].every((v) => v >= 1 && Number.isInteger(v)));
    assert.equal(s.size, 3);
  }
  // Kalem sayısından az kuruş paylaştırılamaz (0 tutarlı harcama oluşmaz)
  assert.equal(splitPaid(items, 2).size, 0);
  assert.equal(splitPaid([], 1000).size, 0);
});

test('M49: sipariş dönüşü sorusu yalnız bir kez, aynı gün ve 6 saat içinde sorulur', () => {
  const p: PendingOrder = { groupKey: 'v1', venueName: 'X', platformId: 'p', platformName: 'P', itemIds: ['a'], expenseIds: { a: 'e' }, date: TODAY, at: 1000, asked: false };
  assert.equal(pendingAskable(p, TODAY, 2000), true);
  assert.equal(pendingAskable({ ...p, asked: true }, TODAY, 2000), false);
  assert.equal(pendingAskable(p, '2026-12-27', 2000), false);
  assert.equal(pendingAskable(p, TODAY, 1000 + PENDING_MAX_AGE_MS + 1), false);
  assert.equal(pendingAskable(null, TODAY, 2000), false);
});

/* ───────── Platform verisi ───────── */

test('M49 veri: yerel platform ve bağlantı dosyaları bütün (hata yok), her kimlik katalogda var', () => {
  const venues = json('../server/data/verified-bandirma.json').venues as { id: string }[];
  const issues = validateDelivery(LOCAL_DELIVERY, new Set(venues.map((v) => v.id)));
  assert.deepEqual(issues.filter((i) => i.level === 'error'), []);
  assert.ok(LOCAL_DELIVERY.platforms.length >= 5);
});

test('M49 veri: alan adı denetimi — yalnız https ve izinli alan adı (alt alan adı dahil); benzer adlar reddedilir', () => {
  const p = { allowedDomains: ['getir.com'] };
  assert.ok(isAllowedUrl('https://getir.com/yemek/', p));
  assert.ok(isAllowedUrl('https://www.getir.com/yemek/', p));
  for (const bad of ['http://getir.com/', 'https://getir.com.evil.example/', 'https://evilgetir.com/', 'https://user:pw@getir.com/', 'javascript:alert(1)', 'getir.com', '', null, undefined]) assert.equal(isAllowedUrl(bad as string, p), false, String(bad));
  assert.equal(hostAllowed('GETIR.COM', ['getir.com']), true);
});

const DATA: DeliveryData = {
  platforms: [
    { id: 'a', name: 'A', kind: 'marketplace', logo: null, brandColor: null, webUrl: 'https://a.example/', appLinks: null, isActive: true, sortOrder: 20, allowedDomains: ['a.example'] },
    { id: 'b', name: 'B', kind: 'marketplace', logo: null, brandColor: null, webUrl: 'https://b.example/', appLinks: null, isActive: true, sortOrder: 10, allowedDomains: ['b.example'] },
    { id: 'kapali', name: 'K', kind: 'marketplace', logo: null, brandColor: null, webUrl: 'https://k.example/', appLinks: null, isActive: false, sortOrder: 1, allowedDomains: ['k.example'] },
  ],
  links: [
    { restaurantId: 'r1', platformId: 'a', restaurantUrl: 'https://a.example/r1', deepLink: null, branchVerified: true, isActive: true, lastVerifiedAt: '2026-12-26', verificationStatus: 'verified' },
    { restaurantId: 'r1', platformId: 'b', restaurantUrl: null, deepLink: null, branchVerified: false, isActive: true, lastVerifiedAt: null, verificationStatus: 'listed' },
    { restaurantId: 'r1', platformId: 'kapali', restaurantUrl: 'https://k.example/r1', deepLink: null, branchVerified: true, isActive: true, lastVerifiedAt: null, verificationStatus: 'verified' },
    { restaurantId: 'r2', platformId: 'a', restaurantUrl: 'https://a.example/r2', deepLink: null, branchVerified: false, isActive: true, lastVerifiedAt: null, verificationStatus: 'needs_review' },
    { restaurantId: 'r3', platformId: 'a', restaurantUrl: 'https://a.example/r3', deepLink: null, branchVerified: true, isActive: true, lastVerifiedAt: null, verificationStatus: 'broken' },
    { restaurantId: 'r4', platformId: 'a', restaurantUrl: 'https://baska.example/r4', deepLink: null, branchVerified: true, isActive: true, lastVerifiedAt: null, verificationStatus: 'verified' },
    { restaurantId: 'r5', platformId: 'a', restaurantUrl: 'https://a.example/r5', deepLink: null, branchVerified: true, isActive: false, lastVerifiedAt: null, verificationStatus: 'verified' },
  ],
};

test('M49 veri: seçenekler veriden üretilir — doğrudan bağlantı önce, pasif platform gizli', () => {
  const o = optionsFor('r1', DATA);
  assert.deepEqual(o.map((x) => [x.platform.id, x.mode]), [['a', 'direct'], ['b', 'search']]);
  assert.equal(o[0].url, 'https://a.example/r1');
  assert.equal(o[1].url, 'https://b.example/');
});

test('M49 veri: şubesi doğrulanmamış, bozuk, izinsiz alan adlı ya da pasif kayıt DOĞRUDAN bağlantı olarak sunulmaz', () => {
  // şube kesin değil → yalnız platform ana sayfası ("Platformda ara"); restoran adresi açılmaz
  assert.deepEqual(optionsFor('r2', DATA).map((x) => [x.mode, x.url]), [['search', 'https://a.example/']]);
  assert.deepEqual(optionsFor('r3', DATA), []);
  assert.deepEqual(optionsFor('r4', DATA), []);
  assert.deepEqual(optionsFor('r5', DATA), []);
  assert.deepEqual(optionsFor('yok', DATA), []);
  assert.deepEqual(optionsFor(null, DATA), []);
});

test('M49 veri: yeni platform yalnız veri ekleyerek görünür (kod değişmeden)', () => {
  const d: DeliveryData = {
    platforms: [...DATA.platforms, { id: 'yeni', name: 'Yeni Platform', kind: 'marketplace', logo: null, brandColor: '#123456', webUrl: 'https://yeni.example/', appLinks: null, isActive: true, sortOrder: 5, allowedDomains: ['yeni.example'] }],
    links: [...DATA.links, { restaurantId: 'r1', platformId: 'yeni', restaurantUrl: 'https://yeni.example/r1', deepLink: null, branchVerified: true, isActive: true, lastVerifiedAt: '2026-12-26', verificationStatus: 'verified' }],
  };
  assert.deepEqual(optionsFor('r1', d).map((x) => x.platform.name), ['Yeni Platform', 'A', 'B']);
});

test('M49 veri: mükerrer eşleşme, bilinmeyen platform ve izinsiz adres doğrulamada hata verir; mükerrer kayıt iki kez sunulmaz', () => {
  const d: DeliveryData = { platforms: DATA.platforms, links: [...DATA.links, { ...DATA.links[0] }, { ...DATA.links[0], platformId: 'yok-platform' }] };
  const msgs = validateDelivery(d).filter((i) => i.level === 'error').map((i) => i.message);
  assert.ok(msgs.some((m) => /mükerrer/.test(m)));
  assert.ok(msgs.some((m) => /Bilinmeyen platform/.test(m)));
  assert.ok(msgs.some((m) => /izinli alan adlarında değil/.test(m)));
  assert.equal(optionsFor('r1', d).filter((x) => x.platform.id === 'a').length, 1);
});

test('M49 veri: son tercih edilen platform öne gelir ama doğrudan bağlantının önüne geçmez', () => {
  const o = optionsFor('r1', DATA);
  assert.deepEqual(preferFirst(o, 'b').map((x) => x.platform.id), ['a', 'b']);
  const two: DeliveryData = { platforms: DATA.platforms, links: [DATA.links[0], { ...DATA.links[0], platformId: 'b', restaurantUrl: 'https://b.example/r1' }] };
  assert.deepEqual(optionsFor('r1', two).map((x) => x.platform.id), ['b', 'a']);
  assert.deepEqual(preferFirst(optionsFor('r1', two), 'a').map((x) => x.platform.id), ['a', 'b']);
});

test('M49 veri: gerçek katalog — doğrudan bağlantılı restoran sayısı ve örnek eşleşmeler', () => {
  const venues = (json('../server/data/verified-bandirma.json').venues as { id: string; active?: boolean }[]).map((v) => v.id);
  const direct = venues.filter((id) => optionsFor(id).some((o) => o.mode === 'direct'));
  // M49.1: GetirYemek web sayfaları kalktı → 10 işletmede doğrulanmış şube bağlantısı
  assert.equal(direct.length, 10);
  // M57.3 (kullanıcı isteği): Getir Yemek platform olarak etkin, Uber Eats Trendyol Go pasif. Getir'in RESTORAN bağlantıları pasif kalır (sayfalar kalktı)
  assert.equal(LOCAL_DELIVERY.platforms.find((p) => p.id === 'getir-yemek')!.isActive, true);
  assert.equal(LOCAL_DELIVERY.platforms.find((p) => p.id === 'trendyol-yemek')!.isActive, false);
  assert.ok(!optionsFor('bnd-liman-avm-burger-king').some((o) => o.platform.id === 'getir-yemek'));
  assert.deepEqual(optionsFor('bnd-liman-avm-arbys').map((o) => [o.platform.id, o.mode]), [['tikla-gelsin', 'direct']]);
  // Şehri sayfada yazmayan Popeyes / Tıkla Gelsin kaydı doğrudan sunulmaz
  assert.deepEqual(optionsFor('bnd-liman-avm-popeyes').map((o) => [o.platform.id, o.mode]), [['migros-yemek', 'direct'], ['tikla-gelsin', 'search']]);
  assert.deepEqual(optionsFor('bnd-palas-kahve'), []);
  // Arayüz bileşenlerinde sabit platform adresi yok
  for (const f of ['../src/features/cart/CartHost.tsx', '../src/features/cart/CartButton.tsx', '../src/features/cart/cart.ts'])
    assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), 'utf8'), /yemeksepeti|getir\.com|migros|tiklagelsin|trendyol/i, f);
});

/* ───────── M49.1 ───────── */

test('M49.1: bağlantısı olmayan restoranda kullanıcı çıkmazda kalmaz — aktif platformların GENEL sayfaları sunulur', () => {
  const o = orderOptions('bnd-palas-kahve');
  assert.ok(o.length >= 3);
  assert.ok(o.every((x) => x.mode === 'generic'));
  // Genel sayfa = platformun kendi ana adresi; restoran adresi değil
  for (const x of o) assert.equal(x.url, x.platform.webUrl);
  // Pasif platform genel listede de yok (M57.3: pasif olan Uber Eats Trendyol Go; Getir Yemek genel sayfasıyla listede)
  assert.ok(!o.some((x) => x.platform.id === 'trendyol-yemek'));
  assert.ok(o.some((x) => x.platform.id === 'getir-yemek' && x.mode === 'generic'));
});

test('M49.1 → M53: her restoranda BÜTÜN aktif platformlar listelenir; doğrudan bağlantı önce, kalanlar "genel sayfa"; platform yinelenmez', () => {
  const active = LOCAL_DELIVERY.platforms.filter((p) => p.isActive).map((p) => p.id).sort();
  for (const id of ['bnd-liman-avm-arbys', 'bnd-kurtulus-pide', 'bnd-liman-avm-burger-king', 'kaydi-olmayan-restoran']) {
    const o = orderOptions(id);
    assert.deepEqual(o.map((x) => x.platform.id).sort(), active, id);
    assert.equal(new Set(o.map((x) => x.platform.id)).size, o.length);
    // Sıra: doğrudan → ara → genel
    const rank = { direct: 0, search: 1, generic: 2 } as const;
    assert.deepEqual(o.map((x) => rank[x.mode]), o.map((x) => rank[x.mode]).sort(), id);
  }
  // Doğrudan bağlantı yalnız şubesi doğrulanmış kayıttan gelir; genel sayfa platformun ana sayfasıdır (restoran sayfası uydurulmaz)
  const a = orderOptions('bnd-liman-avm-arbys');
  assert.deepEqual(a.filter((x) => x.mode === 'direct').map((x) => x.platform.id), optionsFor('bnd-liman-avm-arbys').filter((x) => x.mode === 'direct').map((x) => x.platform.id));
  for (const g of a.filter((x) => x.mode === 'generic')) assert.equal(new URL(g.url).pathname.replace(/\/$/, ''), new URL(g.platform.webUrl ?? g.url).pathname.replace(/\/$/, ''));
  const k = orderOptions('bnd-kurtulus-pide');
  assert.deepEqual(k.filter((x) => x.mode === 'search').map((x) => x.platform.id), ['yemeksepeti']);
  assert.ok(!k.some((x) => x.mode === 'direct'));
  // Pasif platform (M57.3: Uber Eats Trendyol Go) hiçbir restoranda sunulmaz; Getir Yemek yalnız genel sayfasıyla sunulur
  assert.ok(!active.includes('trendyol-yemek'));
  assert.ok(active.includes('getir-yemek'));
  for (const id of ['bnd-liman-avm-arbys', 'bnd-kurtulus-pide', 'bnd-liman-avm-burger-king']) {
    assert.ok(!orderOptions(id).some((x) => x.platform.id === 'trendyol-yemek'), id);
    assert.deepEqual(orderOptions(id).filter((x) => x.platform.id === 'getir-yemek').map((x) => x.mode), ['generic'], id);
  }
});

test('M49.1: şubesi kesinleşmeyen kayıt (Burger King / Yemeksepeti) adresi olsa bile doğrudan sunulmaz', () => {
  const bk = optionsFor('bnd-liman-avm-burger-king');
  const ys = bk.find((o) => o.platform.id === 'yemeksepeti')!;
  assert.equal(ys.mode, 'search');
  assert.equal(ys.url, 'https://www.yemeksepeti.com/');
  assert.deepEqual(bk.filter((o) => o.mode === 'direct').map((o) => o.platform.id), ['tikla-gelsin']);
});

test('M49.1: genericOptions yalnız aktif, izinli adresli pazar yerlerini verir', () => {
  const d: DeliveryData = { platforms: [...DATA.platforms, { id: 'own', name: 'Kendi', kind: 'own', logo: null, brandColor: null, webUrl: 'https://own.example/', appLinks: null, isActive: true, sortOrder: 1, allowedDomains: ['own.example'] }, { id: 'bozuk', name: 'B', kind: 'marketplace', logo: null, brandColor: null, webUrl: 'https://baska.example/', appLinks: null, isActive: true, sortOrder: 2, allowedDomains: ['bozuk.example'] }], links: [] };
  assert.deepEqual(genericOptions(d).map((o) => o.platform.id), ['b', 'a']);
  assert.deepEqual(genericOptions(d, new Set(['b'])).map((o) => o.platform.id), ['a']);
});

test('M49.1: sunucudan/cihazdan gelen veri güvenli biçime indirgenir; bozuk kayıtlar düşer, tehlikeli adres açılmaz', () => {
  assert.equal(sanitizeDelivery(null), null);
  assert.equal(sanitizeDelivery({ platforms: 'x', links: [] }), null);
  const d = sanitizeDelivery({
    platforms: [
      { id: 'a', name: 'A', webUrl: 'https://a.example/', allowedDomains: ['a.example'], sortOrder: 2, isActive: true, brandColor: 'red' },
      { id: 'A B', name: 'geçersiz kimlik' },
      { id: 'a', name: 'mükerrer' },
      { name: 'kimliksiz' },
    ],
    links: [
      { restaurantId: 'r1', platformId: 'a', restaurantUrl: 'https://a.example/r1', branchVerified: true, isActive: true, verificationStatus: 'verified', note: 'gizli not', deepLink: 'x://y' },
      { restaurantId: 'r2', platformId: 'yok', restaurantUrl: 'https://a.example/r2', branchVerified: true, verificationStatus: 'verified' },
      { restaurantId: 'r3', platformId: 'a', restaurantUrl: 'javascript:alert(1)', branchVerified: true, verificationStatus: 'verified' },
      { restaurantId: 'r4', platformId: 'a', restaurantUrl: 'https://a.example/r4', branchVerified: 'evet', verificationStatus: 'verified' },
    ],
  })!;
  assert.deepEqual(d.platforms.map((p) => p.id), ['a']);
  assert.equal(d.platforms[0].brandColor, null);
  assert.deepEqual(d.links.map((l) => l.restaurantId), ['r1', 'r3', 'r4']);
  assert.equal('note' in d.links[0], false);
  assert.equal(d.links[0].deepLink, null);
  assert.deepEqual(optionsFor('r1', d).map((o) => o.mode), ['direct']);
  // javascript: adresi ve "evet" gibi boolean olmayan değer doğrudan bağlantı üretmez
  assert.deepEqual(optionsFor('r3', d), []);
  assert.deepEqual(optionsFor('r4', d), []);
});

test('M49.1: aktarım SQL dosyası yerel veriyle eş, yalnız ASCII ve yeniden çalıştırmaya dayanıklı (on conflict do nothing)', () => {
  const sql = readFileSync(new URL('../supabase/seed/delivery-links.sql', import.meta.url), 'utf8');
  assert.match(sql, /^[\x0a\x20-\x7e]*$/);
  assert.equal((sql.match(/insert into public\.delivery_platforms/g) ?? []).length, LOCAL_DELIVERY.platforms.length);
  assert.equal((sql.match(/insert into public\.restaurant_delivery_links/g) ?? []).length, LOCAL_DELIVERY.links.length);
  assert.equal((sql.match(/on conflict \([a-z_, ]+\) do nothing/g) ?? []).length, LOCAL_DELIVERY.platforms.length + LOCAL_DELIVERY.links.length);
  assert.doesNotMatch(sql, /do update|delete from|truncate|drop /i);
});

test('M49.1: istemci kodunda Supabase adresi ya da anahtarı yok; veri yalnız NEYSEK sunucusundan okunur', () => {
  for (const f of ['../src/features/cart/deliveryStore.ts', '../src/features/cart/CartHost.tsx', '../src/lib/delivery.ts']) {
    const code = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(code, /supabase\.co|sb_secret|sb_publishable|service_role|apikey/i, f);
  }
  assert.match(readFileSync(new URL('../src/features/cart/deliveryStore.ts', import.meta.url), 'utf8'), /api\s*\.delivery\(\)|api\n\s*\.delivery\(\)/);
});
