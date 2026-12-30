// Aşama 7 · Görsel kütüphanesi denetimi: doğru tür eşleşmesi, kırık bağlantı, dosya boyutu, kapaklar, lisans kaydı.
import { test } from 'node:test';
import { createHash } from 'node:crypto';
// Dosyalar bilgisayara aktarılırken sonlarına ~5,8 KB'lık C2PA "kaynak bilgisi" parçası eklenebiliyor (görüntü verisi aynı kalır).
// Aşağıda özellikle belirtilen denetimler görüntünün KENDİ baytlarına bakar; parça `npm run gorsel:temizle` ile kayıpsız silinir.
// @ts-expect-error — tip bildirimi olmayan küçük yardımcı betik
import { stripC2pa } from '../scripts/gorsel-ustveri-temizle.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { diversify, imagePool, imageSrc, isRepresentative, libraryIds, mealImageKey, poolFor, registerImageAssignments, resolveDishImage, typeImage, variantFor } from '../src/data/images/registry';
import { ASSIGNED } from '../src/data/images/assignments';
import { SUNUM_ASSIGNED } from '../src/presentation/gorselAtamalari';
import { buildAssignments, render } from '../scripts/gorsel-ata';
import { ARCHIVED_ITEMS, isArchivedVenue } from '../server/src/catalogArchive';

// Sunum paketi açılışta aynı kaydı yapar (src/presentation/install.ts)
registerImageAssignments(SUNUM_ASSIGNED);
import { buildExtraMenus } from '../src/presentation/menuExtra';

const ROOT = new URL('../', import.meta.url);
const read = (p: string) => JSON.parse(fs.readFileSync(new URL(p, ROOT), 'utf8'));
const katalog = read('fixtures/sunum/katalog.json');
const verified = read('server/data/verified-bandirma.json');
const kaynaklar = read('data-review/gorsel-kaynaklari.json').gorseller as { file: string; pexelsId: number; license: string; photographer: string; page: string; kaynak?: string; aiGenerated?: boolean; source?: string; sha256Original?: string; download?: string; representative?: boolean }[];
/** M16.1: kullanıcının sağladığı yapay zekâ üretimi görseller Pexels değildir; kendi denetimleri ayrıdır (aşağıda) */
const pexels = kaynaklar.filter((g) => g.kaynak !== 'yapay-zeka');
const yapayZeka = kaynaklar.filter((g) => g.kaynak === 'yapay-zeka');

/** Alternatif fotoğraf → türün taban görseli (aile denetimleri tabana göre yapılır) */
const base = (k: string | undefined) => (k ? imagePool(k)[0] ?? k : k);
/** Gerçek katalogdaki her ürün: { ad, kategori, görselin türü } */
const items = Object.entries<any>(katalog.menus)
  .filter(([, m]) => m)
  .flatMap(([, m]) => m.items.map((it: any) => ({ name: it.name as string, category: it.category as string, key: base(resolveDishImage({ id: it.id, name: it.name, category: it.category })) })));

const webpSize = (buf: Buffer) => {
  // VP8 / VP8L / VP8X başlığından genişlik-yükseklik
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
  if (chunk === 'VP8L') { const b = buf.readUInt32LE(21); return [(b & 0x3fff) + 1, ((b >> 14) & 0x3fff) + 1]; }
  return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
};

test('kütüphanedeki her görsel diskte var, WebP ve makul boyutta (kırık bağlantı yok)', () => {
  let temsili = 0;
  for (const k of libraryIds()) {
    const src = imageSrc(k);
    assert.ok(src, `${k}: kaynak yok`);
    const file = fileURLToPath(src);
    assert.ok(fs.existsSync(file), `${k}: dosya yok (${file})`);
    const buf = fs.readFileSync(file);
    assert.ok(buf.length <= 120 * 1024, `${k}: ${Math.round(buf.length / 1024)} KB (sınır 120 KB)`);
    if (k.startsWith('temsili__')) {
      temsili++;
      assert.deepEqual(webpSize(buf), [720, 540], `${k}: 720×540 olmalı (esnetilmemiş 4:3 kırpım)`);
    }
    assert.ok(isRepresentative(k), `${k}: "Temsili görsel" etiketi taşımalı`);
  }
  assert.equal(temsili, kaynaklar.length);
});

test('her temsili görselin kaynağı, fotoğrafçısı ve lisansı kayıtlı; aynı dosya iki kez yok', () => {
  const ids = new Set<number>();
  const files = new Set<string>();
  for (const g of pexels) {
    assert.match(g.license, /Pexels/);
    assert.ok(g.photographer && g.page.startsWith('https://www.pexels.com/photo/'));
    assert.ok(!ids.has(g.pexelsId), `aynı fotoğraf iki kez: ${g.pexelsId}`);
    assert.ok(!files.has(g.file));
    ids.add(g.pexelsId);
    files.add(g.file);
    assert.ok(libraryIds().includes('temsili__' + g.file.replace(/\.webp$/, '')), `${g.file} kayıt defterinde yok`);
  }
});

test('ürün türü doğru eşleşir (kruvasan≠tost, Türk kahvesi≠filtre, tatlılar≠brownie, sıcak≠soğuk)', () => {
  const cases: [string, string, string | null][] = [
    ['Tereyağlı Kruvasan', 'Yiyecek & Atıştırmalıklar', 'temsili__kruvasan'],
    ['Mini Kruvasan Tabağı (İki Kişilik)', 'Tatlılar', 'temsili__kruvasan-tabagi'],
    ['Türk Kahvesi', 'Türk Kahveleri', 'temsili__turk-kahvesi'],
    ['Sütlü Kahve', 'Türk Kahveleri', 'temsili__turk-kahvesi'],
    ['Sütlü Menengiç', 'Hot Drinks', 'temsili__turk-kahvesi'],
    ['Ethiopia', 'Filtre Kahveler', 'kose-kahve__filtre'],
    ['V60', 'Brew Bar', 'temsili__demleme-kahve'],
    ['Latte', 'Espresso Bar', 'kose-kahve__latte'],
    ['Ice Latte', 'Ice Coffee', 'temsili__buzlu-latte'],
    ['Ice Americano', 'Ice Coffee', 'temsili__buzlu-siyah-kahve'],
    ['Tiramisu Latte', 'Espresso Bar', 'kose-kahve__latte'],
    ['Matcha Latte', 'Matcha & Mate', 'temsili__matcha-latte'],
    ['Ice Matcha Latte', 'Matcha & Mate', 'temsili__buzlu-matcha'],
    ['Çay', 'Hot Drinks', 'temsili__cay'],
    ['Ice Tea', 'Su & Meşrubatlar', 'temsili__ice-tea'],
    ['Sıcak Çikolata', 'Hot Drinks', 'temsili__sicak-cikolata'],
    ['Iced Chocolate', 'Iced Chocolate & Frozen', 'temsili__milkshake-2'], // 7.2.5: koyu çikolatalı içecek görseli (çok renkli kavanozlar değil)
    ['Iced White Chocolate', 'Iced Chocolate & Frozen', 'temsili__milkshake-3'],
    ['Espresso Milkshake', 'Smoothie & Milkshake', 'temsili__milkshake'],
    ['Tiramisu', 'Tatlılar', 'temsili__tiramisu'],
    ['San Sebastian', 'Tatlılar', 'temsili__san-sebastian'],
    ['Lotus Cheesecake', 'Tatlılar', 'temsili__san-sebastian'], // 7.2.5: sade cheesecake görseli (kırmızı meyveli dilim değil)
    ['Suffle', 'Tatlılar', 'temsili__sufle'],
    ['Browni', 'Pastalar', 'kose-kahve__brownie'],
    ['Dilim Kek', 'Pastalar', 'temsili__kek'],
    ['Çıtır Tavuk', 'Yiyecek & Atıştırmalıklar', 'temsili__citir-tavuk'],
    ['Sucuklu Yumurta', 'Yiyecek & Atıştırmalıklar', 'temsili__sucuklu-yumurta'],
    ['Yağda Yumurta', 'Yiyecek & Atıştırmalıklar', 'temsili__sahanda-yumurta'],
    ['Kalem (Sigara) Böreği', 'Yiyecek & Atıştırmalıklar', 'temsili__sigara-boregi'],
    ['Kahvaltı Tabağı + Sınırsız Çay + Türk Kahvesi', 'Kahvaltılar', 'temsili__kahvalti-tabagi'],
    ['Serpme Kahvaltı (İki Kişilik)', 'Kahvaltılar', 'temsili__serpme-kahvalti'],
    ['Karışık Pizza', 'Yiyecek & Atıştırmalıklar', 'temsili__pizza'],
    ['Tost Tabağı', 'Yiyecek & Atıştırmalıklar', 'kose-kahve__sandvic'],
    ['Ayran', 'Su & Meşrubatlar', 'pilavci-usta__ayran'],
    ['Günün menüsü (3 çeşit yemek)', 'Günün Menüsü', 'temsili__tabldot'],
    ['Aromalı Ice Latte (Karamel, Vanilya, Fındık, Badem)', 'Ice Coffee', 'temsili__buzlu-latte'],
    ['Aromalı Ice Matcha Latte (Lavanta, Mango, Çilek)', 'Matcha & Mate', 'temsili__buzlu-matcha'],
    ['Chocolate Raspberry', 'Filtre Kahveler', 'kose-kahve__filtre'],
    ['Çikolatalı Pasta', 'Pastalar', 'temsili__pasta-dilim'],
    ['Affogato', 'Espresso Bar', 'temsili__affogato'], // M16.1: Callia "Dondurma Espresso"
  ];
  for (const [name, category, want] of cases) {
    assert.equal(resolveDishImage({ name, category }) ?? null, want, `${name}`);
  }
  assert.equal(typeImage('Bilinmeyen Ürün', 'Diğer'), undefined);
});

test('gerçek katalog: görselsiz yalnız bilerek ikon bırakılan ürünler; yanlış görsel aileleri yok', () => {
  assert.equal(items.length, 279);
  const none = items.filter((i) => !i.key).map((i) => i.name).sort();
  // Fikstür dosyası pasif ürünleri de içerir (geri alınabilirlik). M25: görselsiz kalan iki ürün (Compana, Matea) pasifleştirildi;
  // dosyadaki görselsizler TAM OLARAK pasif listedekilerdir → aktif doğrulanmış katalogda görselsiz ürün yoktur.
  assert.deepEqual(none, ['Compana', 'Matea'].sort());
  assert.ok(ARCHIVED_ITEMS.some((a) => a.name === 'Compana' && a.venueId === 'bnd-palas-kahve') && ARCHIVED_ITEMS.some((a) => a.name === 'Matea' && a.venueId === 'bnd-callia-coffee'));
  assert.deepEqual(Object.entries(ASSIGNED).filter(([, k]) => !k), [], 'aktif doğrulanmış katalogda görselsiz ürün kalmamalı');
  const by = (k: string) => items.filter((i) => i.key === k).map((i) => i.name);
  // Brownie görseli yalnız brownie'de; tost görseli yalnız tostta; filtre görseli Türk kahvesinde yok
  for (const n of by('kose-kahve__brownie')) assert.match(n, /brown/i);
  for (const n of by('kose-kahve__sandvic')) assert.match(n, /tost|sandviç/i);
  for (const n of by('kose-kahve__filtre')) assert.doesNotMatch(n, /türk|menengiç|dibek|ice|ıce/i);
  // Soğuk ürün sıcak içecek görseli almaz, sıcak ürün buzlu görsel almaz
  const cold = /(^| )(ice|ıce) |iced |frozen|milkshake|smoothie|frappe|limonata|mojito|soda|cola|sprite|gazoz|schweppes|red bull|cold brew/i;
  const hotKeys = ['temsili__turk-kahvesi', 'temsili__cay', 'temsili__bitki-cayi', 'temsili__salep', 'temsili__sicak-cikolata', 'temsili__matcha-latte', 'temsili__cappuccino', 'kose-kahve__latte'];
  for (const i of items) if (cold.test(i.name)) assert.ok(!hotKeys.includes(i.key ?? ''), `${i.name} → ${i.key}`);
  for (const i of items) if (/(^| )(ice|ıce) /i.test(i.name)) assert.match(i.key ?? '', /buzlu|ice-tea|frappe/, i.name);
  // "Chocolate" / "Çikolatalı" adları kola görseli almaz
  for (const n of by('temsili__kola')) assert.match(n, /cola/i);
  // Hiçbir görsel 30'dan fazla farklı ürüne yayılmaz (eski durumda latte 71 ürüne düşüyordu)
  const count = new Map<string, number>();
  for (const i of items) if (i.key) count.set(i.key, (count.get(i.key) ?? 0) + 1);
  for (const [k, n] of count) assert.ok(n <= 30, `${k}: ${n} ürün`);
});

test('kapaklar: her şubenin kapağı var, kütüphanede bulunur ve iki şube aynı kapağı paylaşmaz', () => {
  const venues = verified.venues as { id: string; cover?: { kind: string; key?: string } }[];
  assert.equal(venues.length, 22);
  const seen = new Map<string, string>();
  for (const v of venues) {
    assert.equal(v.cover?.kind, 'library', `${v.id}: kapak yok`);
    const k = v.cover!.key!;
    assert.ok(imageSrc(k), `${v.id}: ${k} kütüphanede yok`);
    assert.ok(!seen.has(k), `${v.id} ve ${seen.get(k)} aynı kapağı kullanıyor`);
    seen.set(k, v.id);
  }
  // Sunum kataloğu gerçek veriyle aynı kapakları taşır
  for (const v of venues) assert.deepEqual(katalog.venues[v.id].cover, v.cover);
});

test('öğün türü varsayılanları kütüphanede var', () => {
  for (const m of ['breakfast', 'lunch', 'dinner', 'snack', 'coffee'] as const) assert.ok(imageSrc(mealImageKey(m)), m);
});

// ── Aşama 7.0.1 · Yeni ürün türleri ve görsel çeşitliliği ─────────────────────────────────────────────
const ek = buildExtraMenus(read('fixtures/sunum/menuler-ek.json'));
const ekItems = Object.values(ek).flatMap((m) => m.items.map((it) => ({ name: it.name, key: resolveDishImage({ id: it.id, name: it.name, category: it.category ?? undefined }) })));

test('7.0.1: sunum menülerindeki yeni ürünler doğru türe eşleşir', () => {
  const cases: [string, string, string | null][] = [
    ['Whopper® Menü', 'Menüler', 'liman-burger__menu'],
    ['Cheeseburger Menü', 'Menüler', 'liman-burger__menu'],
    ['Whopper®', 'Burgerler', 'liman-burger__klasik'],
    ['Cheeseburger', 'Burgerler', 'temsili__cheeseburger'],
    ['Chicken Royale® Menü', 'Menüler', 'liman-burger__tavuk-burger'],
    ['Popchicken', 'Sandviçler', 'temsili__citir-tavuk'], // 7.2.5: lokmalık çıtır tavuk, burger değil
    ['Roast Chicken Deluxe', 'Sandviç ve Burgerler', 'liman-burger__tavuk-burger'],
    ['4 Parça Acılı Kanat Menü', 'Kemikli Tavuk', 'temsili__tavuk-kanat'],
    ['3 Parça Tavuk Menü', 'Kemikli Tavuk', 'temsili__kapak-citir-tavuk'],
    ['Soğan Halkası (12\'li)', 'Yan Ürünler', 'temsili__sogan-halkasi'],
    ['Cheese Sticks (4\'lü)', 'Yan Ürünler', 'temsili__peynir-cubuk'],
    ['Curly Fries (Orta)', 'Yan Ürünler', 'liman-burger__patates'],
    ["Beef'n Cheddar", 'Sandviç ve Burgerler', 'temsili__kapak-roast-beef'],
    ['Akdeniz Salata', 'Yan Ürünler', 'temsili__mevsim-salata'],
    ['Çoban Salata', 'Salatalar', 'temsili__coban-salata'],
    ['Sezar Salata', 'Salatalar', 'izgara-bowl__tavuk-salata'],
    ['Coca-Cola 1 L', 'İçecekler', 'temsili__kola'],
    ['Su 50 cl', 'İçecekler', 'temsili__su'],
    ['Kutu İçecek', 'İçecekler', 'temsili__kola'],
    ['Şalgam', 'İçecekler', 'temsili__salgam'],
    ['Sahlep', 'İçecekler', 'temsili__salep'],
    ['Tek İskender', 'İskenderler', 'temsili__kapak-iskender'],
    ['Et Döner Dürüm', 'İskender ve Döner', 'temsili__kapak-doner'],
    ['Tavuk Döner Dürüm', 'İskender ve Döner', 'temsili__tavuk-durum'],
    ['Çiğ Köfte Dürüm', 'Dürümler', 'temsili__cig-kofte-durum'], // M23: dürüm görseli (önce genel çiğ köfte fotoğrafı)
    ['Mega Dürüm Menü', 'Dürümler', 'temsili__cig-kofte-durum'], // M23: menünün ana ürünü dürüm
    ['Lahmacun', 'Pide ve Lahmacun', 'temsili__lahmacun'],
    ['Yumurtalı Kaşarlı Pide', 'Pide ve Lahmacun', 'temsili__kapak-pide'],
    ['Patatesli Gözleme', 'Börek ve Gözleme', 'temsili__gozleme'],
    ['Adana Kebap', 'Kebaplar', 'temsili__adana-kebap'],
    // M46: Tavada Tavuk zincirinin ürünü soslu tavuk + makarna + salata tabağıdır (sade tavuk sote değil)
    ['Tavada Tavuk (Porsiyon)', 'Tavuk Yemekleri', 'temsili__soslu-tavuk-makarna'],
    ['Tavuk Sote', 'Tavuk Yemekleri', 'temsili__kapak-tavuk-sote'],
    ['Köri Soslu Tavuk', 'Tavada Soslu Tavuklar', 'temsili__soslu-tavuk-makarna'],
    ['Çıtır Küp Tabağı', 'Çıtır Tavuk Lezzetleri', 'temsili__citir-kup'],
    ['Körili Tavuklu Penne', 'Makarnalar', 'temsili__tavuklu-penne'],
    ['Parça Pizza', 'Pizzalar', 'temsili__pizza-dilim'],
    ['Margarita (Büyük)', 'Pizzalar', 'temsili__pizza'],
    ['Künefe', 'Tatlılar', 'temsili__kunefe'],
    ['Fıstıklı Baklava (porsiyon)', 'Tatlılar', 'temsili__baklava'],
    ['Sütlaç', 'Tatlılar', 'temsili__sutlac'],
    ['Profiterol', 'Tatlılar', 'temsili__profiterol'],
    ['Meyveli Waffle', 'Waffle', 'temsili__waffle'],
    ['Mercimek Çorbası', 'Çorbalar', 'temsili__mercimek-corbasi'], // 7.2.5: gerçek mercimek çorbası fotoğrafı
    ['Köfte Porsiyon', 'Izgaralar', 'temsili__izgara-kofte'],
    ['Kaşarlı Tost', 'Tostlar', 'kose-kahve__sandvic'],
    ['Ton Balıklı Sandviç', 'Tost ve Sandviçler', 'temsili__sandvic'],
    // İçeriği belirsiz kampanya menüleri ve eşi olmayan ürünler: yanlış fotoğraf yerine ikon
    ['Combo Menü', 'Menüler', 'temsili__dilim-pizza-tabak'], // M16.1: parça pizza + patates + içecek
    ['Fırsat Menü', 'Menüler', null],
    ['Doritoslu Tako Menü (2\'li)', 'Çiğ Köfte Tako', 'temsili__doritoslu-tako'], // M23: tako görseli geldi (M16.1'de çiğ köfte fotoğrafındaydı)
    ['Kazandibi', 'Tatlılar', 'temsili__kazandibi'], // M16.1 (2. tur)
    ["Bi' Çift Tatlı Menü", 'Tatlılar', null],
  ];
  for (const [name, category, want] of cases) assert.equal(resolveDishImage({ name, category }) ?? null, want, name);
});

test('7.0.1: sunum menülerinde ikon kalan ürünler yalnız bilinçli seçilenler; yanlış aile yok', () => {
  const none = ekItems.filter((i) => !i.key).map((i) => i.name).sort();
  // Aşama 7.2.5: liste tam olarak bilinir. Maxi Ekonomix Menü (içeriği açıklamada yazıyor) artık görselli;
  // dürüst karşılığı olmayan 5 ürün (sade pilavlar, tırnak pide, yayla çorbası, pilav üstü döner) yanlış fotoğraf yerine yer tutucu aldı.
  // M16.1: tırnak pide, yoğurt, pirinç/bulgur pilavı, pizza menüleri ve tako menüsü görsel aldı; kalanlar bilerek ikon
  // M16.1 (2. tur): kazandibi, pilav üstü döner ve yayla çorbası da görsel aldı; içeriği doğrulanamayan iki menü bilerek ikon
  // M25: bu iki menü pasifleştirildi (buildExtraMenus süzer) → aktif sunum menülerinde görselsiz ürün yoktur
  assert.deepEqual(none, []);
  assert.deepEqual(Object.entries(SUNUM_ASSIGNED).filter(([, k]) => !k), []);
  for (const i of ekItems) {
    const b = base(i.key);
    if (b === 'liman-burger__tavuk-burger') assert.match(i.name, /chicken|tavuk|smoky|maxi ekonomix|kalp mini burger/i, i.name); // Maxi Ekonomix: açıklamasında tavukburger yazıyor; Kalp Mini Burger: Popeyes tavuk burgeri
    if (b === 'liman-burger__patates') assert.match(i.name, /patates|fries/i, i.name);
    if (b === 'temsili__kola') assert.match(i.name, /cola|kutu/i, i.name);
    if (b === 'temsili__tavuk-durum') assert.match(i.name, /tavuk/i, i.name);
    if (b === 'temsili__kapak-pide') assert.match(i.name, /pide/i, i.name);
  }
});

test('7.0.1: alternatif fotoğraflar aynı türü gösterir; ürün her ekranda aynı görseli alır', () => {
  for (const k of libraryIds()) {
    const pool = imagePool(k);
    assert.ok(pool.length >= 1 && pool.every((x) => libraryIds().includes(x)), k);
    assert.ok(pool.includes(k), `${k} kendi havuzunda olmalı`);
  }
  // Sabit seçim: aynı ürün kimliği hep aynı alternatifi alır
  const a = variantFor('temsili__turk-kahvesi', 'bnd-x__turk-kahvesi');
  assert.equal(variantFor('temsili__turk-kahvesi', 'bnd-x__turk-kahvesi'), a);
  assert.ok(imagePool('temsili__turk-kahvesi').includes(a!));
  // Havuzu tek görsel olanlar değişmez
  assert.equal(variantFor('temsili__kek', 'x'), 'temsili__kek');
});

test('7.0.1: diversify — art arda gelen kartlarda aynı fotoğraf yok (havuzu ≥2 olan türlerde), tür korunur', () => {
  const keys = ['kose-kahve__latte', 'kose-kahve__latte', 'kose-kahve__latte', 'temsili__kek', 'temsili__kek', undefined, 'temsili__pizza', 'temsili__pizza'];
  const out = diversify(keys);
  assert.equal(out.length, keys.length);
  for (let i = 0; i < out.length; i++) {
    assert.equal(base(out[i]), base(keys[i]), `tür değişmemeli (${i})`);
    if (i && out[i] && out[i] === out[i - 1]) assert.equal(imagePool(out[i]!).length, 1, `${out[i]} art arda`);
  }
  assert.deepEqual(diversify([]), []);
});

test('7.0.1: tekrar oranı — gerçek menülerde art arda aynı görsel 139 → ≤ 20; bir görsel en çok 15 üründe', () => {
  const real = Object.values<any>(katalog.menus).filter(Boolean);
  let adj = 0;
  const use = new Map<string, number>();
  for (const m of [...real, ...Object.values(ek)]) {
    const keys = diversify(m.items.map((it: any) => resolveDishImage({ id: it.id, name: it.name, category: it.category ?? undefined })));
    keys.forEach((k, i) => {
      if (!k) return;
      use.set(k, (use.get(k) ?? 0) + 1);
      if (m.venueId && real.includes(m) && k === keys[i - 1]) adj++;
    });
  }
  assert.ok(adj <= 20, `gerçek menülerde art arda tekrar: ${adj}`);
  for (const [k, n] of use) assert.ok(n <= 15, `${k}: ${n} ürün`);
});

// ── Aşama 7.2.5 · Sabit görsel atamaları, aroma uyumu, tutarlılık ──────────────────────────────────────
const activeVenues = (verified.venues as any[]).filter((v) => !isArchivedVenue(v.id));
const shownMenu = (v: any): { id: string; name: string; category?: string | null }[] => (v.menu?.items?.length ? v.menu.items : (ek[v.id]?.items ?? []));

test('7.2.5: atama dosyaları güncel ve aktif kataloğun 525 ürününü kapsar (M25: 4 pasif ürün çıkarıldı)', () => {
  const a = buildAssignments();
  assert.equal(fs.readFileSync(new URL('src/data/images/assignments.ts', ROOT), 'utf8').replace(/\r\n/g, '\n'), render(a.real));
  assert.equal(fs.readFileSync(new URL('src/presentation/gorselAtamalari.ts', ROOT), 'utf8').replace(/\r\n/g, '\n'), render(a.sunum, 'SUNUM_ASSIGNED'));
  assert.equal(Object.keys(ASSIGNED).length, 275); // 277 − Matea − Compana (M25)
  assert.equal(Object.keys(SUNUM_ASSIGNED).length, 255); // M26.2: sunum menüleri normal modun güncel katmanıyla eşitlendi (257 − Fırsat Menü − Bi' Çift Tatlı Menü)
  // Normal pakete örnek menü kimliği girmez; arşivli şube ataması yoktur
  assert.ok(Object.keys(ASSIGNED).every((id) => !id.includes('__ornek-') && !id.startsWith('bnd-kent')));
});

test('7.2.5: atanan her görsel ürünün türüne (ve aromasına) uygun havuzdan gelir; uydurma eşleşme yok', () => {
  for (const v of activeVenues)
    for (const d of shownMenu(v)) {
      const got = resolveDishImage({ id: d.id, name: d.name, category: d.category ?? undefined });
      const typed = typeImage(d.name, d.category ?? '');
      if (typed === null) assert.equal(got, undefined, `${d.name}: bilerek yer tutucu`);
      else if (typed) assert.ok(poolFor(typed, d.name).includes(got!), `${d.name} → ${got}`);
      // Aynı ürün kategori bilgisi olmadan da (Planım, asistan) aynı görseli alır
      assert.equal(resolveDishImage({ id: d.id, name: d.name }), got, d.name);
    }
});

test('7.2.5: listelerde sabit görsel değiştirilmez; art arda tekrar yalnız seçenek kalmadığında', () => {
  let adjacentAvoidable = 0;
  for (const v of activeVenues) {
    const items = shownMenu(v);
    const keys = items.map((d) => resolveDishImage({ id: d.id, name: d.name, category: d.category ?? undefined }));
    assert.deepEqual(diversify(keys, items.map((d) => d.id)), keys, v.id);
    keys.forEach((k, i) => {
      if (!k || k !== keys[i - 1]) return;
      const typed = typeImage(items[i].name, items[i].category ?? '');
      if (typed && poolFor(typed, items[i].name).length > 1) adjacentAvoidable++;
    });
  }
  assert.equal(adjacentAvoidable, 0);
});

test('7.2.5: aroma/renk ve tür düzeltmeleri', () => {
  const pick = (name: string, category = '') => { const t = typeImage(name, category); return t ? poolFor(t, name) : t; };
  assert.deepEqual(pick('Çikolata Milkshake'), ['temsili__milkshake', 'temsili__milkshake-2']);
  assert.deepEqual(pick('Muzlu Frappe - Milkshake'), ['temsili__milkshake', 'temsili__milkshake-3']);
  assert.deepEqual(pick('Mango Smoothie'), ['temsili__smoothie-3']);
  assert.deepEqual(pick('Naneli Limonata'), ['temsili__limonata-2']);
  assert.deepEqual(pick('Margarita (Büyük)'), ['temsili__kapak-pizza-1', 'temsili__kapak-pizza-2']);
  assert.deepEqual(pick('Sucuklu Pizza (Orta)'), ['temsili__pizza', 'temsili__pizza-dilim']);
  assert.deepEqual(pick('Parça Pizza'), ['temsili__pizza-dilim']);
  assert.deepEqual(pick('Papatya Çayı'), ['temsili__bitki-cayi']); // papatyalı fotoğraf yalnız papatya çayında
  assert.deepEqual(pick('Ada Çayı'), ['temsili__bitki-cayi-2', 'temsili__bitki-cayi-3']);
  assert.deepEqual(pick('Elma Çayı'), ['temsili__bitki-cayi-2', 'temsili__bitki-cayi-3']);
  assert.deepEqual(pick('Kıymalı Pide'), ['temsili__kapak-pide']);
  assert.deepEqual(pick('Kaşarlı Pide'), ['temsili__kapak-pide-2']);
  assert.deepEqual(pick('Blueberry Smoothie'), ['temsili__smoothie-3']);
  assert.deepEqual(pick('Çilekli Limonata'), ['temsili__limonata']);
  assert.deepEqual(pick('Lotus Cheesecake'), ['temsili__san-sebastian']);
  assert.equal(base(typeImage('3 Kalp Mini Burger Menü') ?? undefined), 'liman-burger__tavuk-burger');
  assert.deepEqual(pick('Limonlu Frozen'), ['temsili__mocktail-2']);
  assert.deepEqual(pick('Roast Beef Salata'), ['temsili__mevsim-salata-2']); // sandviç ya da tavuklu salata fotoğrafı değil
  assert.deepEqual(pick('Tavuklu Sandviç'), ['temsili__tavuk-sandvic']);
  assert.equal(base(typeImage('Oralet') ?? undefined), 'temsili__meyve-cayi');
  assert.equal(typeImage('Sıkma Havuç Suyu'), 'temsili__meyve-suyu');
  assert.equal(base(typeImage('Sprite') ?? undefined), 'temsili__soda');
  assert.equal(base(typeImage('Maxi Ekonomix Menü') ?? undefined), 'liman-burger__tavuk-burger');
  // M16.1: tırnak pide, pirinç ve bulgur pilavı kendi fotoğraflarını aldı; kalanlar hâlâ bilerek ikon
  // M16.1 (2. tur): bu dört ürün kendi görselini aldı (koyu sıcak çikolata, mercimek, dürüm fotoğrafı DEĞİL)
  assert.deepEqual(['Yayla Çorbası', 'Beyaz Sıcak Çikolata', 'Beyaz Çikolata', 'Pilav Üstü Döner'].map((n) => typeImage(n)), ['temsili__yayla-corbasi', 'temsili__beyaz-sicak-cikolata', 'temsili__beyaz-cikolata', 'temsili__pilav-ustu-doner']);
  assert.deepEqual(['Tırnak Pide', 'Pirinç Pilavı', 'Bulgur Pilavı'].map((n) => typeImage(n)), ['temsili__tirnak-pide', 'temsili__pirinc-pilavi', 'temsili__bulgur-pilavi']);
  // Çiğ et görünümlü kapak hâlâ hiçbir ürün kartında kullanılmaz
  for (const m of [ASSIGNED, SUNUM_ASSIGNED]) assert.ok(!Object.values(m).includes('temsili__kapak-cig-kofte-2'));
});

test('7.2.5: ana sayfa afişi ve Haftanın Öğrenci Dostu kartı giriş ekranı fotoğrafını kullanmaz; başlık gerçek metin', () => {
  const home = fs.readFileSync(new URL('src/screens/Home.tsx', ROOT), 'utf8');
  assert.ok(!/welcomeBurger|giris-burger/.test(home));
  // M50: kâse görseli plan afişinde (BannerArt); başlık merkezi veride gerçek metin
  const art = fs.readFileSync(new URL('src/screens/home/banners/BannerArt.tsx', ROOT), 'utf8');
  assert.ok(!/welcomeBurger|giris-burger/.test(art));
  assert.match(art, /heroBannerBowl/);
  assert.match(fs.readFileSync(new URL('src/screens/home/banners/banners.ts', ROOT), 'utf8'), /accent: 'ne yesek\?'/);
  // Kazanan yokken fotoğraf yok: yalnız çizim (hiçbir restoran kazanan gibi gösterilmez)
  assert.match(home, /img \? \(?\s*<img src=\{img\}/); // M37: kart tek satıra indi; kural aynı (kapak yoksa fotoğraf yok)
  assert.match(home, /hm-weekly__art/);
  // Giriş ekranı değişmedi
  assert.match(fs.readFileSync(new URL('src/screens/Welcome.tsx', ROOT), 'utf8'), /welcomeBurger800/);
  // Afiş görseli: saydam zeminli WebP, makul boyut
  const buf = fs.readFileSync(new URL('src/assets/banner/afis-kase.webp', ROOT));
  assert.ok(buf.length < 200 * 1024);
  assert.deepEqual(webpSize(buf), [752, 662]);
});

/* ───────── M16 (Aşama 7.3.1): tahmini menülerde eksik görseller ───────── */
test('M16: adı "pizza" içermeyen pizzalar kategoriden tanınır; vejetaryene etsiz, sucukluya etli fotoğraf', () => {
  const key = (name: string, id = name) => resolveDishImage({ id: 'x__' + id, name, category: 'Pizzalar' });
  const pool = imagePool('temsili__pizza');
  for (const n of ['Sucuklu (Orta)', "Efsane 5'li (Orta)", 'Partiterra (Orta)', 'Bol Bol (Orta)', 'Süper Sucuklu (Orta)', 'Çıtır Tavuklu (Orta)']) assert.ok(pool.includes(key(n)!), `${n} → ${key(n)}`);
  for (let i = 0; i < 12; i++) assert.match(key('Vejetaryen (Orta)', 'v' + i)!, /kapak-pizza-[12]$/, 'vejetaryen pizzaya etli fotoğraf düşmez');
  for (let i = 0; i < 12; i++) assert.match(key('Sucuklu (Orta)', 's' + i)!, /temsili__pizza(-dilim)?$/, 'sucukluya etsiz fotoğraf düşmez');
  // Kural yalnız "Pizzalar" kategorisinde ve yemek adlarında geçerli
  assert.equal(resolveDishImage({ id: 'x', name: 'Sarımsaklı Ekmek', category: 'Çıtır Lezzetler' }), 'temsili__sarimsakli-ekmek'); // M16.1
  assert.equal(resolveDishImage({ id: 'x', name: 'Şampiyon Menü', category: 'Menüler' }), 'temsili__dilim-pizza-tabak'); // M16.1: parça pizza menüsü
  assert.equal(typeImage('Parça Pizza', 'Pizzalar'), 'temsili__pizza-dilim', 'mevcut doğru eşleşme değişmedi');
  assert.equal(resolveDishImage({ id: 'x', name: 'Ballı Sabah', category: 'Kahvaltı' }), 'temsili__kahvalti-tabagi');
});

test('M16 / M16.1: içeriği doğrulanamayan ürünlere yanlış fotoğraf atanmaz (yer tutucu kalır)', () => {
  for (const [name, category] of [['Fırsat Menü', 'Menüler'], ["Bi' Çift Tatlı Menü", 'Tatlılar'], ['Matea', 'Matcha & Mate'], ['Compana', 'Espresso Bazlı Kahveler']])
    assert.equal(resolveDishImage({ id: 'x', name, category }), undefined, name);
});

test('M16.1 (2. tur): kullanıcının sağladığı görseller doğru ürünlere gider; tako menüsü çiğ köfte görselinde kalır', () => {
  const want: [string, string, string][] = [
    ['Pilav Üstü Döner', 'İskender ve Döner', 'pilav-ustu-doner'],
    ['Yayla Çorbası', 'Çorbalar', 'yayla-corbasi'],
    ['Beyaz Çikolata', 'Hot Drinks', 'beyaz-cikolata'],
    ['Beyaz Sıcak Çikolata', 'Sıcak & Soğuk İçecekler', 'beyaz-sicak-cikolata'],
    ['Kazandibi', 'Tatlılar', 'kazandibi'],
    // M16.1 paketindeki tako görseli (rulo dürüm) reddedilmişti; M23 paketindeki katlanmış tako görseli kullanılıyor
    ["Doritoslu Tako Menü (2'li)", 'Çiğ Köfte Tako', 'doritoslu-tako'],
  ];
  for (const [name, category, key] of want) assert.equal(resolveDishImage({ id: 'x', name, category }), 'temsili__' + key, name);
  // Benzer adlı başka ürünler bu görselleri almaz
  assert.notEqual(typeImage('Sıcak Çikolata'), 'temsili__beyaz-sicak-cikolata');
  assert.notEqual(typeImage('Et Döner Dürüm', 'İskender ve Döner'), 'temsili__pilav-ustu-doner');
  assert.notEqual(typeImage('Mercimek Çorbası', 'Çorbalar'), 'temsili__yayla-corbasi');
});

test('M16.1: yapay zekâ üretimi görseller Pexels olarak gösterilmez; kaynakları, özgün dosya özeti ve temsili işareti kayıtlı', () => {
  assert.deepEqual(yapayZeka.map((g) => g.file).sort(), ['beyaz-cikolata.webp', 'beyaz-sicak-cikolata.webp', 'cig-kofte-aile-tabagi.webp', 'cig-kofte-durum.webp', 'cig-kofte-sis.webp', 'doritoslu-tako.webp', 'kazandibi.webp', 'pilav-ustu-doner.webp', 'yayla-corbasi.webp']); // +4: M23
  // Pexels dışındaki her kayıt açıkça yapay zekâ kaydıdır: hiçbir kayıt iki denetimin de dışında kalmaz
  assert.equal(pexels.length + yapayZeka.length, kaynaklar.length);
  for (const g of yapayZeka) {
    assert.equal(g.aiGenerated, true, g.file);
    assert.equal(g.representative, true, g.file);
    assert.match(g.license, /[Yy]apay zekâ/, g.file);
    assert.match(g.license, /Pexels kaynağı DEĞİLDİR/, g.file);
    assert.ok(!g.pexelsId && !g.page && !g.download && !g.photographer, `${g.file}: Pexels alanı taşımamalı`);
    assert.ok(g.source && /ChatGPT/.test(g.source), g.file);
    assert.match(g.sha256Original ?? '', /^[0-9a-f]{64}$/, g.file);
    assert.ok(libraryIds().includes('temsili__' + g.file.replace(/\.webp$/, '')), `${g.file} kayıt defterinde yok`);
    assert.ok(isRepresentative('temsili__' + g.file.replace(/\.webp$/, '')), g.file);
    const st = { size: (stripC2pa(fs.readFileSync(new URL(`src/assets/food/library/temsili/${g.file}`, ROOT))) as Buffer).length }; // aktarım üstverisi hariç
    assert.ok(st.size > 5_000 && st.size <= 90 * 1024, `${g.file}: ${st.size} bayt`);
  }
});

test('M16.1: yeni fotoğraflar doğru ürünlere gider; her yeni görselin lisans kaydı ve WebP dosyası vardır', () => {
  const want: [string, string, string][] = [
    ['Affogato', 'Espresso Bar', 'affogato'],
    ['Tırnak Pide', 'Ekstra Lezzetler', 'tirnak-pide'],
    ['Yoğurt (150 g)', 'Ekstra Lezzetler', 'yogurt'],
    ['Pirinç Pilavı', 'Çorba ve Yanlar', 'pirinc-pilavi'],
    ['Bulgur Pilavı', 'Pilav ve Çorba', 'bulgur-pilavi'],
    ['Sarımsaklı Ekmek', 'Çıtır Lezzetler', 'sarimsakli-ekmek'],
    ['Combo Menü', 'Menüler', 'dilim-pizza-tabak'],
    ['Şampiyon Menü', 'Menüler', 'dilim-pizza-tabak'],
    ['Çocuk Menü', 'Menüler', 'dilim-pizza-tabak'],
    ['Fenomen Menü', 'Menüler', 'kapak-pizza-1'],
    ["Doritoslu Tako Menü (2'li)", 'Çiğ Köfte Tako', 'doritoslu-tako'], // M23
  ];
  for (const [name, category, key] of want) assert.equal(resolveDishImage({ id: 'x', name, category }), 'temsili__' + key, name);
  const src = JSON.parse(fs.readFileSync(new URL('../data-review/gorsel-kaynaklari.json', import.meta.url), 'utf8')) as { gorseller: { file: string; page: string; license: string; download: string }[] };
  for (const k of ['affogato', 'tirnak-pide', 'yogurt', 'pirinc-pilavi', 'bulgur-pilavi', 'sarimsakli-ekmek', 'dilim-pizza-tabak']) {
    const rec = src.gorseller.find((g) => g.file === k + '.webp');
    assert.ok(rec && /^https:\/\/www\.pexels\.com\/photo\/\d+\/$/.test(rec.page) && /Pexels Lisansı/.test(rec.license) && rec.download.startsWith('https://images.pexels.com/'), k + ': lisans kaydı');
    const st = fs.statSync(new URL(`../src/assets/food/library/temsili/${k}.webp`, import.meta.url));
    assert.ok(st.size > 5_000 && st.size <= 90 * 1024, `${k}: ${st.size} bayt`);
    assert.ok(isRepresentative('temsili__' + k), k + ': temsili işareti');
  }
});

test('M16.1: "Combo / Şampiyon / Çocuk / Fenomen Menü" kuralı yalnız pizza işletmelerinin menülerine denk gelir', () => {
  const est = JSON.parse(fs.readFileSync(new URL('../server/data/estimated-menus.json', import.meta.url), 'utf8')) as { menus: Record<string, { items: { name: string }[] }> };
  const hits = Object.entries(est.menus).flatMap(([id, m]) => m.items.filter((i) => /^(combo|şampiyon|çocuk|fenomen) menü$/i.test(i.name.toLocaleLowerCase('tr'))).map(() => id));
  assert.ok(hits.length >= 5);
  assert.ok(hits.every((id) => /pizza/.test(id)), 'pizza dışı bir işletmede bu adlar varsa kural gözden geçirilmeli: ' + [...new Set(hits)].join(', '));
});

/* ───────── M23 (7.3.3): çiğ köfte görselleri ───────── */
test('M23: çiğ et izlenimi veren eski kapak fotoğrafı hiçbir yerde gösterilmez; Tatlıses kapağı Komagene kapağından farklıdır', () => {
  // Katalogdaki (ve canlı veritabanındaki) kapak kaydı değişmedi: anahtar aynı, gösterilen görsel farklı
  const tatlises = (verified.venues as any[]).find((v) => v.id === 'bnd-liman-avm-tatlises-cigkofte');
  const komagene = (verified.venues as any[]).find((v) => v.id === 'bnd-komagene-haydar-cavus');
  assert.equal(tatlises.cover.key, 'temsili__kapak-cig-kofte-2');
  assert.equal(imageSrc('temsili__kapak-cig-kofte-2'), imageSrc('temsili__cig-kofte-aile-tabagi'));
  assert.notEqual(imageSrc(tatlises.cover.key), imageSrc(komagene.cover.key));
  assert.ok(isRepresentative('temsili__kapak-cig-kofte-2'));
  // Eski dosya artık kayıt defterinde içe aktarılmıyor (pakete girmez)
  const src = fs.readFileSync(new URL('src/data/images/registry.ts', ROOT), 'utf8');
  assert.doesNotMatch(src, /import \w+ from '[^']*kapak-cig-kofte-2\.webp'/);
});

test('M23: çiğ köfte ürünleri sunum biçimine göre ayrı görsel alır; tako ile dürüm karışmaz; gramaj seçenekleri aynı görseli kullanır', () => {
  const est = JSON.parse(fs.readFileSync(new URL('server/data/estimated-menus.json', ROOT), 'utf8')) as { menus: Record<string, { items: { name: string; category: string }[] }> };
  const key = (name: string, category: string) => (resolveDishImage({ id: 'x-' + name, name, category }) ?? '').replace('temsili__', '');
  const want: Record<string, Record<string, string>> = {
    'bnd-komagene-haydar-cavus': {
      'Çiğ Köfte Dürüm': 'cig-kofte-durum',
      'Mega Dürüm Menü': 'cig-kofte-durum', // tek (mega) dürüm + içecek: üç dürümlü görsel KULLANILMAZ
      'Yeşil Joker Porsiyon': 'kapak-cig-kofte',
      'Kırmızı Joker Porsiyon': 'kapak-cig-kofte',
      'Çiğ Köfte Şişi': 'cig-kofte-sis',
      'Parti Boy Çiğ Köfte (500 g)': 'cig-kofte-aile-tabagi',
      'Parti Boy Çiğ Köfte (1000 g)': 'cig-kofte-aile-tabagi',
      "Doritoslu Tako Menü (2'li)": 'doritoslu-tako',
    },
    'bnd-liman-avm-tatlises-cigkofte': {
      'Çiğ Köfte Dürüm': 'cig-kofte-durum',
      'Acılı Çiğ Köfte Dürüm': 'cig-kofte-durum',
      'Dürüm Menü': 'cig-kofte-durum', // 2 dürüm + ayran: üç dürümlü görsel adet uyuşmadığı için KULLANILMAZ
      'Çiğ Köfte Porsiyon (250 g)': 'kapak-cig-kofte',
      'Çiğ Köfte Porsiyon (500 g)': 'kapak-cig-kofte',
      'Çiğ Köfte Tabağı': 'cig-kofte-aile-tabagi',
    },
  };
  const all: string[] = [];
  for (const [venue, items] of Object.entries(want)) {
    const menu = est.menus[venue].items.filter((i) => /çiğ köfte|dürüm|joker|tako/i.test(i.name));
    // Listedeki her çiğ köfte ürünü denetlenir (pasif "Bi' Çift Tatlı Menü" bu süzgece girmez)
    assert.deepEqual(menu.map((i) => i.name).sort(), Object.keys(items).sort(), venue);
    for (const i of menu) {
      assert.equal(key(i.name, i.category), items[i.name], `${venue} › ${i.name}`);
      all.push(items[i.name]);
    }
  }
  // Tekrar: 14 ürün → 5 farklı görsel (önce 1); hiçbir görsel 5'ten fazla üründe yok
  assert.equal(all.length, 14);
  assert.equal(new Set(all).size, 5);
  const count = (k: string) => all.filter((x) => x === k).length;
  assert.deepEqual([count('cig-kofte-durum'), count('kapak-cig-kofte'), count('cig-kofte-aile-tabagi'), count('cig-kofte-sis'), count('doritoslu-tako')], [5, 4, 3, 1, 1]);
  // Tako görseli yalnız tako ürününde; dürüm ürünleri tako görseli almaz. Kullanılmayan iki paket görseli kayıt defterinde yok.
  assert.equal(typeImage('Doritoslu Çiğ Köfte Dürüm', 'Dürümler'), 'temsili__cig-kofte-durum');
  assert.ok(!libraryIds().includes('temsili__cig-kofte-coklu-durum') && !libraryIds().includes('temsili__doritoslu-cig-kofte-durum'));
  // Çiğ köfte dışındaki dürümler bu görselleri almaz
  for (const n of ['Tavuk Döner Dürüm', 'Et Döner Dürüm', 'Adana Dürüm']) assert.ok(!/cig-kofte|tako/.test(typeImage(n, 'Dürümler') ?? ''), n);
  // Paketten alınan WebP dosyaları: 720×540 standardı kaynak kaydındaki özetle aynı (yeniden sıkıştırılmadı), ≤ 90 000 bayt
  for (const g of yapayZeka.filter((x: any) => x.stage === 'M23') as any[]) {
    // Görüntünün kendi baytları (aktarım üstverisi hariç) paketteki dosyayla BİREBİR aynı olmalı
    const buf = stripC2pa(fs.readFileSync(new URL(`src/assets/food/library/temsili/${g.file}`, ROOT))) as Buffer;
    assert.ok(buf.length <= 90_000, `${g.file}: ${buf.length} bayt`);
    assert.equal(createHash('sha256').update(buf).digest('hex'), g.sha256Webp, g.file);
  }
});

test('M23: aktarım üstverisi (C2PA) kayıpsız ayıklanır — görüntü verisi ve dosya özeti özgün pakettekiyle aynı kalır', () => {
  const orig = fs.readFileSync(new URL('src/assets/food/library/temsili/cig-kofte-durum.webp', ROOT));
  const clean = stripC2pa(orig) as Buffer;
  // Sonuna sahte bir C2PA parçası eklenmiş kopya → ayıklayınca temiz dosyanın aynısı
  const extra = Buffer.concat([Buffer.from('C2PA'), Buffer.from([5, 0, 0, 0]), Buffer.from('abcde'), Buffer.from([0])]);
  const tagged = Buffer.concat([clean, extra]);
  tagged.writeUInt32LE(tagged.length - 8, 4);
  assert.ok(tagged.length > clean.length);
  assert.ok((stripC2pa(tagged) as Buffer).equals(clean));
  assert.equal(stripC2pa(clean), clean); // parça yoksa dokunulmaz
  assert.equal(stripC2pa(Buffer.from('WEBP değil')).toString(), 'WEBP değil');
});
