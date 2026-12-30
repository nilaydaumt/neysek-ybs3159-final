// Aşama 7.2.2 · Ana sayfa: yemek türü kategorileri, ana sayfa içi arama (aynı arama motoru), sade metinler, görsel eşleşmesi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { search, type SearchIndex } from '../src/lib/search';
import { menuItems, toSearchVenue } from '../src/features/search/searchIndex';
import { FOOD_KINDS, availableKinds } from '../src/features/search/foodKinds';
import { variantFor } from '../src/data/images/registry';

const k = JSON.parse(fs.readFileSync(new URL('../fixtures/sunum/katalog.json', import.meta.url), 'utf8'));
const ix: SearchIndex = {
  venues: Object.values<any>(k.venues).map(toSearchVenue),
  items: Object.values<any>(k.menus).filter(Boolean).flatMap((m) => menuItems(m)),
};
const kind = (id: string) => FOOD_KINDS.find((f) => f.id === id)!;
const src = (p: string) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('kategoriler gerçek katalogdan türetilir; boş kategori gösterilmez', () => {
  // Gerçek katalogda (279 ürün) burger/döner ürünü yok → o kategoriler normal sürümde gösterilmez
  const ids = availableKinds(ix.items).map((f) => f.id);
  for (const id of ['kahvalti', 'pizza', 'tatli', 'kahve']) assert.ok(ids.includes(id as any), id);
  assert.ok(!ids.includes('burger'));
  assert.deepEqual(availableKinds([{ name: 'Poğaça', category: 'Kahvaltı' }]).map((f) => f.id), ['kahvalti']);
  assert.deepEqual(availableKinds([]), []);
});

const mini: SearchIndex = {
  venues: [
    { id: 'v1', name: 'Örnek Burger', category: 'restaurant', cuisines: [], hasMenu: true },
    { id: 'v2', name: 'Örnek Çiğ Köfte', category: 'restaurant', cuisines: [], hasMenu: true },
    { id: 'v3', name: 'Örnek Döner', category: 'restaurant', cuisines: [], hasMenu: true },
  ],
  items: [
    { id: 'i1', venueId: 'v1', name: 'Klasik Burger', category: 'Burgerler', price: 20000, priceOk: true },
    { id: 'i2', venueId: 'v1', name: 'Tavuk Burger', category: 'Burgerler', price: 18000, priceOk: true },
    { id: 'i3', venueId: 'v1', name: 'Tavuk Kanat', category: 'Tavuk', price: 15000, priceOk: true },
    { id: 'i4', venueId: 'v2', name: 'Çiğ Köfte Dürüm', category: 'Dürümler', price: 9000, priceOk: true },
    { id: 'i5', venueId: 'v3', name: 'Tavuk Döner Dürüm', category: 'Dürümler', price: 12000, priceOk: true },
  ],
};

test('kategori filtresi aynı arama motorundan geçer: boş sorgu + tür yalnız o türdeki ürünleri döndürür', () => {
  const k1 = search(ix, '', { itemFilter: kind('kahvalti').test });
  assert.ok(k1.items.length > 0 && k1.items.every((h) => kind('kahvalti').test(h.item)));
  const r = search(mini, '', { itemFilter: kind('burger').test });
  assert.ok(r.items.length > 0);
  assert.ok(r.items.every((h) => kind('burger').test(h.item)));
  assert.ok(r.venues.every((v) => (v.matchingItems ?? 0) > 0), 'restoranlar yalnız eşleşen ürünü olanlar');
  // sorgu + tür birlikte: "tavuk" yazıp Burger seçilince yalnız tavuk burgerler
  const r2 = search(mini, 'tavuk', { itemFilter: kind('burger').test });
  assert.deepEqual(r2.items.map((h) => h.item.name), ['Tavuk Burger']);
});

test('döner kategorisi çiğ köfte dürümlerini kapsamaz', () => {
  const r = search(mini, '', { itemFilter: kind('doner').test });
  assert.deepEqual(r.items.map((h) => h.item.name), ['Tavuk Döner Dürüm']);
  assert.deepEqual(search(mini, '', { itemFilter: kind('cigkofte').test }).items.map((h) => h.item.name), ['Çiğ Köfte Dürüm']);
});

test('ana sayfa ve Keşfet/arama ekranı tek arama altyapısını kullanır', () => {
  const home = src('src/screens/Home.tsx');
  const scr = src('src/features/search/SearchScreen.tsx');
  assert.match(home, /useSmartSearch\('\/home'/);
  assert.match(scr, /useSmartSearch\('\/search'/);
  assert.doesNotMatch(home, /from '\.\.\/lib\/search'/, 'ana sayfa ikinci bir arama motoru çağırmaz');
});

test('arayüzde teknik terim ve "AI Asistan" etiketi yok; alt menüde kısa sekme adı "Yemek AI"', () => {
  const home = src('src/screens/Home.tsx');
  const nav = src('src/components/BottomNav.tsx');
  assert.doesNotMatch(nav, /AI Asistan/);
  assert.match(nav, /label: 'Yemek AI'/); // 25.12.2026: kullanıcı kararıyla "Yemek Asistanı" → "Yemek AI" (yalnız sekme adı)
  const visible = home.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const w of ['Supabase', 'API', 'kural tabanlı', 'rule-based', 'AI Asistan']) assert.ok(!visible.includes(w), w);
});

test('çiğ et görünümlü çiğ köfte kapağı ürün kartlarında alternatif olarak kullanılmaz', () => {
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) assert.notEqual(variantFor('temsili__kapak-cig-kofte', seed), 'temsili__kapak-cig-kofte-2');
});

test('üst beyaz şerit: masaüstü çerçevesinin sahte durum çubuğu/çentik katmanları kaldırıldı', () => {
  const base = src('src/styles/base.css');
  assert.doesNotMatch(base, /\.app:before\s*\{/);
  assert.doesNotMatch(base, /\.app:after\s*\{/);
  assert.match(base, /\(min-width: 720px\) and \(min-height: 560px\) and \(hover: hover\) and \(pointer: fine\)/);
});

// ── Aşama 7.2.2.1 ──
test('afiş başlığı "Bugün ne yesek?"; orijinal logo dosyaları dokunulmadan kalır (giris.test.ts hash kontrolü)', () => {
  const home = src('src/screens/Home.tsx');
  // M50: afişler merkezi veriden gelir; başlık yine gerçek metindir (bütçe yokken "Bugün ne yesek?")
  const banners = src('src/screens/home/banners/banners.ts');
  assert.match(banners, /lead: 'Bugün', accent: 'ne yesek\?'/);
  assert.match(banners, /label: 'Bugün ne yesek\? Yemekleri gör'/);
  assert.match(src('src/screens/home/HeroCarousel.tsx'), /<Title className="pb__title" aria-label=\{full\}>/);
  assert.match(home, /<HeroCarousel \/>/);
  assert.doesNotMatch(home, /ny-ysek/);
});

test('ana sayfa yatay listeleri ortak HScroll bileşenini kullanır (kategoriler göstergeli)', () => {
  const home = src('src/screens/Home.tsx');
  assert.match(home, /<HScroll wrapClassName="hm-kinds-wrap" className="hm-kinds" label="Yemek türleri" indicator>/);
  assert.match(home, /<HScroll className="hm-rail hm-rail--dishes"/);
  assert.match(home, /<HScroll className="hm-rail hm-rail--venues"/);
  const hs = src('src/components/HScroll.tsx');
  assert.match(hs, /pointerType !== 'mouse'/, 'dokunmatikte tarayıcının doğal kaydırması');
  assert.match(hs, /onClickCapture/, 'sürüklemeden sonra tıklama yutulur');
  assert.match(hs, /ArrowRight/, 'klavye');
});

test('asistan: yazma alanı akış içinde (fixed değil), sohbet kendi içinde kayar; sayfa geçişi transform bırakmaz', () => {
  const base = src('src/styles/base.css');
  const composer = base.slice(base.indexOf('.composer {'), base.indexOf('}', base.indexOf('.composer {')));
  assert.doesNotMatch(composer, /position:\s*fixed/);
  assert.match(base, /\.assistant__scroll \{[^}]*overflow-y: auto/);
  assert.match(base, /\.app-main\.app-main--fill\.has-nav/);
  const theme = src('src/styles/theme.css');
  assert.match(theme, /pageInFwd \.22s cubic-bezier\(\.2, \.8, \.2, 1\) backwards/);
  assert.doesNotMatch(theme, /pageIn(Fwd|Back) [^;]* both;/);
  assert.match(src('src/screens/Assistant.tsx'), /className="assistant__scroll"/);
});
