// M55 · Bütçe ve öğün öneri algoritması: merkezi uygunluk, ürün türü, kahvaltı kuralı, gerçek boş-sonuç nedeni
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUDGETS_TL, realRestaurants } from '../scripts/oneri-analiz';
import { breakfastFit, dishKind, foodGroup } from '../src/lib/dishKind';
import { allergenExclusion, dishExclusion, recommend } from '../src/lib/recommend';
import type { AvoidId, CuisineId, Dish, Preferences, Restaurant } from '../src/domain/types';

const src = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let rs: Restaurant[] = [];
let whopper: Dish;
before(async () => {
  rs = await realRestaurants();
  whopper = rs.flatMap((r) => r.dishes).find((d) => d.name === 'Whopper® Menü')!;
});
const P = (cuisines: CuisineId[] = [], avoid: AvoidId[] = []) => ({ cuisines, avoid }) as Preferences;
const rec = (tl: number, mealKind: 'breakfast' | 'lunch' | 'dinner', p = P(), max = 6) => recommend(rs, new Map(), p, tl * 100, { mealKind, max });
const nameOf = (r: Restaurant[], id: string) => r.find((x) => x.id === id)!.name;

test('M55 · hatanın yeniden üretimi: 480 ₺ akşam bütçesinde Whopper® Menü (465 ₺) uygun havuzdadır', () => {
  assert.equal(whopper.price, 46500);
  assert.equal(whopper.isMain, true);
  assert.equal(dishExclusion(whopper, { limit: 48000, avoid: [], mealKind: 'dinner' }), null);
  const r = rec(480, 'dinner');
  assert.ok(r.pool.includes(whopper));
  assert.equal(r.blockedBy, null);
  assert.ok(r.funnel.eligible > 100, `uygun ${r.funnel.eligible}`);
  // Sınır dahil: fiyatı bütçeye EŞİT olan uygundur; 1 kuruş fazlası değildir
  assert.equal(dishExclusion(whopper, { limit: 46500, avoid: [], mealKind: 'dinner' }), null);
  assert.equal(dishExclusion(whopper, { limit: 46499, avoid: [], mealKind: 'dinner' }), 'over_budget');
});

test('M55 · kök neden: kaçınılan içerik seçiliyken öneri çıkmaması BÜTÇE sorunu olarak raporlanmaz', () => {
  for (const avoid of [['gluten'], ['spicy'], ['dairy', 'nuts']] as AvoidId[][]) {
    const r = rec(480, 'dinner', P([], avoid));
    assert.equal(r.picks.length, 0, avoid.join());
    assert.ok(r.funnel.inBudget > 100, 'bütçeye sığan yemek VAR');
    assert.equal(r.blockedBy, 'allergen', avoid.join());
  }
  // Gerçekten bütçe yetmiyorsa neden "budget"tır
  assert.equal(rec(10, 'dinner').blockedBy, 'budget');
  // Veri yoksa "no_data" (bütçe mesajı gösterilmez)
  assert.equal(recommend([], new Map(), P(), 48000).blockedBy, 'no_data');
});

test('M55 · alerjen denetimi zayıflamadı: içeriği doğrulanmamış ürün güvenli sayılmaz; resmî listesi olan ürün listesine göre değerlendirilir', () => {
  // Bilinmeyen içerik + herhangi bir kaçınma → önerilmez
  assert.equal(allergenExclusion(whopper, ['nuts']), 'allergen_unknown');
  assert.equal(allergenExclusion(whopper, ['gluten']), 'allergen'); // adından olası çakışma
  assert.equal(allergenExclusion(whopper, ['spicy']), 'allergen_unknown'); // "acı" da açıkça kaçınılan içeriktir
  assert.equal(allergenExclusion(whopper, []), null);
  // Resmî alerjen listesi yayımlanmış ürün (Terra Pizza): listede OLAN alerjenden kaçınana önerilmez.
  // M57.2: listede olmayan alerjen "yok" sayılmaz (çapraz temas beyanı yok) → doğrulanmamış kalır
  const terra = rs.flatMap((r) => r.dishes).filter((d) => /terra/i.test(d.restaurantId));
  const official = terra.filter((d) => allergenExclusion(d, ['gluten']) === 'allergen' && allergenExclusion(d, ['seafood']) === 'allergen_unknown');
  assert.ok(official.length >= 1, 'resmî listesi olan en az bir ürün');
  // Bilinen içerikte çakışma
  const known = { ...whopper, allergensKnown: true, contains: ['egg'] } as Dish;
  assert.equal(allergenExclusion(known, ['egg']), 'allergen');
  assert.equal(allergenExclusion(known, ['nuts']), null);
});

test('M55 · öğle ve akşam AYNI havuzu kullanır; kahvaltı ayrı — hamburger ve pizza kahvaltıda önerilmez', () => {
  for (const tl of BUDGETS_TL) {
    const l = rec(tl, 'lunch', P(), 999);
    const d = rec(tl, 'dinner', P(), 999);
    assert.deepEqual(l.pool.map((x) => x.id), d.pool.map((x) => x.id), `${tl} ₺`);
    assert.deepEqual(l.picks.map((x) => x.id), d.picks.map((x) => x.id), `${tl} ₺`);
    const b = rec(tl, 'breakfast', P(), 999);
    assert.ok(b.funnel.eligible <= l.funnel.eligible);
    for (const x of b.pool) assert.doesNotMatch(x.name, /burger|whopper|pizza|döner|kebap|lahmacun|menü$/i, `${tl} ₺ kahvaltı: ${x.name}`);
  }
  const b = rec(480, 'breakfast');
  assert.ok(b.picks.length === 6);
  // İlk öneriler kahvaltılıktır (menemen, yumurta, tost, börek, kahvaltı tabağı…)
  for (const x of b.picks.slice(0, 4)) assert.equal(breakfastFit(x.name, x.category ?? ''), 'yes', x.name);
  // Öğün etiketi diye bir alan yok: süzgeç ürün adına/kategorisine bakar, eksik etiket ürünü elemez
  assert.doesNotMatch(src('src/lib/recommend.ts'), /mealTags|ogunEtiket|d\.meals\b/);
});

test('M55 · zorunlu bütçe senaryoları: her bütçe ve öğünde uygun ürün sayısı; gizli alt fiyat sınırı yok', () => {
  const table: Record<number, [number, number, number]> = {};
  let prev = [0, 0, 0];
  for (const tl of BUDGETS_TL) {
    const row = (['breakfast', 'lunch', 'dinner'] as const).map((m) => rec(tl, m).funnel.eligible) as [number, number, number];
    table[tl] = row;
    // Bütçe arttıkça havuz küçülmez (alt sınır olsaydı ucuz ürünler düşerdi)
    row.forEach((n, i) => assert.ok(n >= prev[i], `${tl} ₺ sütun ${i}: ${n} < ${prev[i]}`));
    prev = row;
    assert.ok(row[1] > 0 && row[2] > 0, `${tl} ₺ öğle/akşam boş`);
    assert.ok(row[0] > 0, `${tl} ₺ kahvaltı boş`);
  }
  assert.equal(table[480][1], table[480][2]);
  // 480 ₺ bütçede 100 ₺ ve altı yemekler de havuzdadır
  const cheap = rec(480, 'dinner', P(), 999).pool.filter((d) => d.price <= 10000);
  assert.ok(cheap.length >= 5, `100 ₺ altı ${cheap.length}`);
  // 100 ₺ bütçedeki her ürün 480 ₺ bütçede de uygundur
  const at480 = new Set(rec(480, 'dinner', P(), 999).pool.map((d) => d.id));
  for (const d of rec(100, 'dinner', P(), 999).pool) assert.ok(at480.has(d.id), d.name);
});

test('M55 · ürün türü: içecek, tatlı, sos ve yan ürün ana yemek gibi önerilmez; yemekler izin listesine bağlı değildir', () => {
  const kinds: [string, string, string][] = [
    ['Whopper® Menü', 'Menüler', 'main'], ['Kayseri Mantısı (porsiyon)', 'Mantılar', 'main'], ['Klasik Kumpir', 'Kumpirler', 'main'], ['Adana Kebap', 'Izgaralar', 'main'],
    ['Çiğ Köfte Porsiyon (250 g)', 'Porsiyonlar', 'main'], ['Mercimek Çorbası', 'Çorba ve Yanlar', 'main'], ['Çoban Salata', 'Çorba ve Salata', 'main'], ['Tavuklu Sandviç', 'Tost ve Sandviçler', 'main'],
    ['Lahmacun', 'Pide ve Lahmacun', 'main'], ['Pilav Üstü Döner', 'İskender ve Döner', 'main'], ['Çıtır Tavuklu (Orta)', 'Pizzalar', 'main'], ['Su Böreği', 'Börek ve Gözleme', 'main'], ['Menemen', 'Kahvaltı', 'main'],
    ['Ayran', 'İçecekler', 'drink'], ['Su 50 cl', 'İçecekler', 'drink'], ['Türk Kahvesi', 'Hot Drinks', 'drink'], ['Coca-Cola (33 cl)', 'İçecekler', 'drink'], ['Latte', 'Espresso Bar', 'drink'],
    ['Künefe', 'Tatlılar', 'dessert'], ['Çikolatalı Waffle', 'Waffle', 'dessert'], ['Cheesecake', 'Pastalar', 'dessert'],
    ['Patates Kızartması (Orta)', 'Yan Ürünler', 'side'], ['Soğan Halkası 6\'lı', 'Atıştırmalıklar', 'side'], ['Pirinç Pilavı', 'Çorba ve Yanlar', 'side'], ['Yoğurt (150 g)', 'Ekstra Lezzetler', 'side'], ['Ketçap', 'Soslar', 'side'], ['BK King Nuggets® 6\'lı', 'Yan Ürünler', 'side'],
  ];
  for (const [n, c, k] of kinds) assert.equal(dishKind(n, c), k, `${n} [${c}]`);
  // Gerçek katalogda önerilen hiçbir ürün içecek/tatlı/yan ürün değildir
  for (const tl of [100, 250, 480, 1000]) for (const d of rec(tl, 'dinner', P(), 999).pool) assert.equal(dishKind(d.name, d.category ?? ''), 'main', d.name);
  // Eski izin listesi kaldırıldı
  assert.doesNotMatch(src('src/features/catalog/loadCatalog.ts'), /const MAIN = \//);
});

test('M55 · sıra: önce bütün uygun ürünler, sonra puan ve çeşitlendirme, EN SON kart sınırı; öneriler tek restoran/tek türden oluşmaz', () => {
  const r6 = rec(480, 'dinner', P(), 6);
  const r999 = rec(480, 'dinner', P(), 999);
  assert.equal(r6.funnel.eligible, r999.funnel.eligible, 'kart sınırı havuzu etkilemez');
  assert.equal(r6.pool.length, r999.pool.length);
  assert.equal(r6.picks.length, 6);
  assert.equal(new Set(r6.picks.map((d) => d.restaurantId)).size, 6, 'altı farklı restoran');
  const groups = r6.picks.map((d) => foodGroup(d.name, d.category ?? ''));
  for (const g of new Set(groups)) assert.ok(groups.filter((x) => x === g).length <= 2, `grup ${g}`);
  assert.ok(new Set(groups).size >= 3, groups.join());
  // Fiyat çeşitliliği: hepsi bütçe sınırına yapışık değildir
  assert.ok(r6.picks.some((d) => d.price <= 48000 * 0.5), r6.picks.map((d) => d.price / 100).join());
});

test('M55 · kişiselleştirme sıralamayı etkiler ama kimseyi elemez: iki farklı profil, aynı havuz, farklı öneriler', () => {
  const a = rec(480, 'dinner', P(['fastfood', 'chicken']));
  const b = rec(480, 'dinner', P(['homestyle', 'soup', 'vegetarian']));
  assert.equal(a.funnel.eligible, b.funnel.eligible, 'tercih havuzu daraltmaz');
  assert.notDeepEqual(a.picks.map((d) => d.id), b.picks.map((d) => d.id));
  assert.ok(a.picks.filter((d) => /tavuk|chicken|burger|king/i.test(d.name)).length >= 4, a.picks.map((d) => d.name).join(' | '));
  assert.ok(b.picks.filter((d) => /çorba|margarita|çiğ köfte|salata|vejetaryen/i.test(d.name)).length >= 4, b.picks.map((d) => d.name).join(' | '));
  assert.ok(b.picks.every((d) => !/tavuk|chicken|whopper|kebap|döner/i.test(d.name)), 'etsiz tercihte et/tavuk öne çıkmaz');
  // Favoriler öne alınır
  const fav = recommend(rs, new Map(), P(), 48000, { mealKind: 'dinner', max: 6, favorites: { restaurants: [], dishes: [whopper.id] } });
  assert.equal(fav.picks[0].id, whopper.id);
  assert.ok(nameOf(rs, fav.picks[0].restaurantId).includes('Burger King'));
});

test('M55 · tutarlılık: ana sayfa, afiş ve asistan aynı merkezi kuralı kullanır; boş durum gerçek nedeni yazar', () => {
  const home = src('src/screens/Home.tsx');
  assert.match(home, /recommend\(RESTAURANTS, stats, state\.prefs, ctx\.limit, \{ max: 6, mealKind, favorites: state\.favorites \}\)/);
  assert.doesNotMatch(home, /altında ürün bulamadık/);
  for (const t of ["rec.blockedBy === 'allergen'", "rec.blockedBy === 'meal'", 'Yeniden dene', 'Tercihlerimi düzenle', 'Bütçene uygun diğer yemekler']) assert.ok(home.includes(t), t);
  // Afişteki tutar = önerilerin ve Keşfet süzgecinin kullandığı sınır
  // M57.1 (kullanıcı isteği): afiş artık öğün payını değil GÜNLÜK bütçeyi gösterir; öneriler ve Keşfet süzgeci öğün sınırını kullanmaya devam eder
  assert.match(src('src/screens/home/HeroCarousel.tsx'), /budget: summary\.budget, remaining: summary\.remaining/);
  assert.match(src('src/screens/Discover.tsx'), /worstCaseCost\(d\) > ctx\.limit/);
  assert.match(src('src/lib/assistant.ts'), /allergenExclusion\(dish, avoidList\)/);
});
