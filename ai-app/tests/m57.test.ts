// M57 + M57.1 · Doğrulanmamış ürünler ekrandan kaybolmaz (ayrı alan, ek işlem yok) · resmî Baydöner alerjen verisi · afişte günlük bütçe
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { OFFICIAL } from '../src/data/nutrition/official';
import { ALLERGENS } from '../src/lib/foodProfile';
import { dishContent, personalCheck, tasteHits } from '../src/lib/allergenCheck';
import { recommend } from '../src/lib/recommend';
import { BANNERS } from '../src/screens/home/banners/banners';
import { alerjenEnvanteri, M57_PROFILES } from '../scripts/alerjen-rapor';
import type { Dish, Preferences, Restaurant } from '../src/domain/types';

const src = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let rs: Restaurant[] = [];
let all: Dish[] = [];
before(async () => {
  rs = await alerjenEnvanteri().then((x) => x.rs);
  all = rs.flatMap((r) => r.dishes);
});
const prefs = (p: Partial<Preferences>): Preferences => ({ cuisines: [], avoid: [], ...p });
const mk = (name: string, price: number, category = 'Ana Yemekler'): Dish =>
  ({ id: 'x-' + name, restaurantId: 'r-test', name, category, price, desc: '', tags: [], contains: [], isMain: true, allergensKnown: false, possibleAllergens: [], vegetarian: 'unknown', estimated: false }) as unknown as Dish;

test('M57 · zorunlu senaryo: bütçeye uygun 24 yemek, 1 eşleşme, 23 doğrulanmamış → ekran boş kalmaz, 23 yemek ayrı alanda', () => {
  // Deniz ürünü alerjisi: 1 yemek adından eşleşir; kalan 23 yemeğin içeriği doğrulanmamış ve bilinen eşleşmesi yok
  const names = ['Izgara Köfte', 'Tavuk Şiş', 'Adana Kebap', 'Urfa Kebap', 'Kuru Fasulye', 'Nohut Yemeği', 'Pirinç Pilavı Üstü Tavuk', 'Etli Bulgur Pilavı', 'Tavuk Sote', 'Et Sote', 'Sebze Güveç', 'Türlü', 'Karnıyarık', 'İmam Bayıldı', 'Biber Dolma', 'Yaprak Sarma', 'Patates Oturtma', 'Tas Kebabı', 'Çoban Kavurma', 'Ciğer Şiş', 'Tavuk Kanat', 'Kuzu Tandır', 'Izgara Tavuk But'];
  const dishes = [mk('Karides Güveç', 30000), ...names.map((n, i) => mk(n, 12000 + i * 1000))];
  assert.equal(dishes.length, 24);
  const r = recommend([{ id: 'r-test', name: 'Test', dishes } as unknown as Restaurant], new Map(), prefs({ avoid: ['seafood'] }), 48000, { mealKind: 'dinner', max: 6 });
  assert.deepEqual([r.funnel.inBudget, r.funnel.allergenMatch, r.funnel.unverified, r.picks.length], [24, 1, 23, 0]);
  assert.equal(r.review.length, 23);
  assert.ok(r.review.every((d) => d.name !== 'Karides Güveç'), 'eşleşen ürün alternatif alanında da yok');
  for (const d of r.review) assert.equal(personalCheck(d, ['seafood']).label, 'İçeriği doğrula');
  // İçerik belirsizliği bütçe yetersizliği DEĞİLDİR
  assert.equal(r.blockedBy, 'allergen');
  assert.equal(recommend([{ id: 'r-test', name: 'Test', dishes } as unknown as Restaurant], new Map(), prefs({ avoid: ['seafood'] }), 5000, { mealKind: 'dinner' }).blockedBy, 'budget');
  // Ekran: büyük kutu, uzun sayım cümlesi ve ayrı düğme kaldırıldı; alan doğrudan görünür
  const home = src('src/screens/Home.tsx');
  assert.doesNotMatch(home, /İçeriği doğrulanmış uygun bir yemek bulamadık|Diğer yemekleri incele|setReviewOpen|tanesi belirttiğin içeriklerle/);
  assert.match(home, /title="Bütçene uygun diğer yemekler"/);
  assert.doesNotMatch(home, /Alerjen bilgileri eksik olabilir/, 'açıklama satırı da kaldırıldı (M57.2); uyarı kartın üzerinde');
  assert.match(home, /const onlyAlt = picks\.length === 0 && rec\.blockedBy === 'allergen' && reviewList\.length > 0;/);
});

test('M57 · yedi profil (480 ₺ akşam, gerçek katalog): gösterilen + elenen + doğrulanmamış = bütçeye uyan; damak zevki hiçbir şeyi elemez', () => {
  const rows = M57_PROFILES.map((p) => {
    const r = recommend(rs, new Map(), prefs({ avoid: p.avoid, dislike: p.dislike }), 48000, { mealKind: 'dinner', max: 999 });
    assert.equal(r.funnel.eligible + r.funnel.allergenMatch + r.review.length, r.funnel.inBudget, p.name);
    if (p.avoid.length) {
      assert.ok(r.review.length > 0, `${p.name}: ekran boş kalmaz`);
      for (const d of r.review) assert.equal(personalCheck(d, p.avoid).level, 'check', `${p.name}: ${d.name}`);
      for (const d of r.pool) assert.equal(personalCheck(d, p.avoid).level, 'none', `${p.name}: ${d.name}`);
    } else {
      assert.equal(r.funnel.eligible, r.funnel.inBudget, p.name);
      assert.equal(r.review.length, 0);
      const hit = r.pool.filter((d) => tasteHits(d, p.dislike).length);
      if (p.dislike.length) assert.equal(r.pool.findIndex((d) => tasteHits(d, p.dislike).length), r.pool.length - hit.length, `${p.name}: sevilmeyenler sonda`);
    }
    return [p.name, r.funnel.eligible, r.funnel.allergenMatch, r.review.length];
  });
  assert.equal(rows.length, 7);
  // M57.2: resmî listede yumurta YAZMAYAN ürün de kişisel öneriye girmez (çapraz temas beyanı yok) → ayrı alanda "İçeriği doğrula"
  const egg = recommend(rs, new Map(), prefs({ avoid: ['egg'] }), 48000, { mealKind: 'dinner', max: 999 });
  assert.equal(egg.pool.length, 0);
  assert.ok(egg.review.some((d) => dishContent(d).source === 'official'), 'resmî listeli ürün inceleme alanında');
});

test('M57 · resmî kaynak: Baydöner alerjen sayfası — yalnız sayfada adıyla geçen ürünler doğrulanmış; menü ve benzer ürün kopyalanmadı', () => {
  const b = OFFICIAL['bnd-liman-avm-baydoner'];
  assert.equal(b.url, 'https://www.baydoner.com/alerjen-bilgileri');
  assert.equal(b.sourceDate, '2026-11-20');
  assert.equal(b.readAt, '2026-12-27');
  assert.deepEqual(Object.keys(b.items).sort(), ['1,5 İskender', "2'li Sufle", 'Sufle', 'Tek İskender', 'Yoğurt (150 g)'].sort());
  const of = (n: string) => all.find((d) => d.restaurantId === 'bnd-liman-avm-baydoner' && d.name === n)!;
  assert.equal(personalCheck(of('Tek İskender'), ['dairy']).label, 'Süt içerir');
  assert.equal(personalCheck(of('Tek İskender'), ['gluten', 'dairy']).label, 'Gluten ve süt içerir');
  assert.equal(personalCheck(of('Sufle'), ['egg', 'nuts']).label, 'Yumurta ve kuruyemiş içerir');
  assert.equal(personalCheck(of('Tek İskender'), ['egg']).label, 'İçeriği doğrula', 'resmî listede yok ≠ çapraz temas yok (M57.2)');
  // Sayfada adıyla geçmeyenler tahmin olarak kalır
  for (const n of ['Acılı Atom Tek İskender', 'Tek İskender & Turşu Menü', "2'li Dolu Dolu Menü", 'Tırnak Pide']) {
    assert.notEqual(dishContent(of(n)).source, 'official', n);
    assert.equal(dishContent(of(n)).verified, null, n);
    assert.notEqual(personalCheck(of(n), ['egg']).level, 'none', `${n}: bilinmeyen bilinmeyen kalır`);
  }
  // Başka ülkenin tablosu ya da platform metni yeni kaynak olarak eklenmedi
  const text = src('src/data/nutrition/official.ts');
  assert.doesNotMatch(text, /burgerking\.com\.cy|tavukdunyasi|openfoodfacts/);
});

test('M57 · 14 alerjen grubu desteklenir; tipik içerik çıkarımları her zaman "olası"dır ve "yok" sonucu üretmez', () => {
  const ids = ALLERGENS.map((a) => a.id as string);
  for (const id of ['gluten', 'milk', 'egg', 'soy', 'peanut', 'treenuts', 'sesame', 'mustard', 'fish', 'crustaceans', 'celery', 'sulphites', 'lupin', 'molluscs']) assert.ok(ids.includes(id), id);
  assert.equal(ids.length, 14);
  const est = (name: string, category: string) => dishContent({ name, category, restaurantId: 'yok', contains: [], tags: [], allergensKnown: false, possibleAllergens: [] });
  const cases: [string, string, string[]][] = [
    ['Kaşarlı Tost', 'Tostlar', ['milk', 'gluten']],
    ['Yumurtalı Kaşarlı Pide', 'Pideler', ['egg', 'milk', 'gluten']],
    ['Ayran', 'İçecekler', ['milk']],
    ['Tahinli Pide', 'Pideler', ['sesame']],
    ['Fıstıklı Baklava', 'Tatlılar', ['treenuts', 'gluten', 'milk']],
  ];
  for (const [n, c, want] of cases) {
    const x = est(n, c);
    assert.equal(x.source, 'estimate', n);
    assert.equal(x.verified, null, `${n}: tahmin doğrulanmış sayılmaz`);
    for (const w of want) assert.ok(x.possible.includes(w as never), `${n}: ${w}`);
    // Tahminde bulunmayan alerjen için sonuç "yok" değil "içeriği doğrula"
    assert.equal(personalCheck({ name: n, category: c, restaurantId: 'yok', contains: [], tags: [], allergensKnown: false, possibleAllergens: [] }, ['seafood']).level, 'check', n);
  }
});

test('M57 · araştırma çıktıları: CSV ve Markdown; işletme tablosu toplamları katalogla tutar (20 işletme, 530 ürün)', async () => {
  const { rs: list, rows } = await alerjenEnvanteri();
  assert.equal(list.length, 20);
  assert.equal(rows.length, 530);
  const v = rows.filter((x) => x.durum === 'dogrulanmis');
  assert.equal(v.length, 8, 'önce 3, sonra 8');
  for (const x of v) {
    assert.match(x.kaynak, /^https:\/\//, x.d.name);
    assert.match(x.kontrol, /^\d{4}-\d{2}-\d{2}$/);
  }
  assert.ok(existsSync(new URL('../docs/alerjen-arastirma/M57_urun_alerjenleri.csv', import.meta.url)));
  const csv = src('docs/alerjen-arastirma/M57_urun_alerjenleri.csv').trim().split('\n');
  assert.equal(csv.length, 531);
  assert.match(csv[0], /isletme,kategori,urun,durum,dogrulanmis_alerjenler,olasi_alerjenler,capraz_temas/);
  assert.ok(existsSync(new URL('../docs/alerjen-arastirma/M57_ALERJEN_ARASTIRMASI.md', import.meta.url)));
});

test('M57.1 · hamburgerli afiş: iki tutar da günlük bütçe; öğün bütçesi afişte yok; "Yemekleri gör" günlük sınırla listeler', () => {
  const b = BANNERS.find((x) => x.id === 'butce')!;
  // Günlük 400 ₺, öğün payı 150 ₺, gün içinde kalan 150 ₺ olsa bile afiş 400 gösterir
  const c = b.copy({ budget: 40000, remaining: 15000, cartCount: 0 });
  assert.equal(c.amount, 40000);
  assert.deepEqual(c.action, { kind: 'route', to: '/discover?tab=dishes&f=daily' });
  const hero = src('src/screens/home/HeroCarousel.tsx');
  assert.doesNotMatch(hero, /budgetContext|\.limit\b|meal\.left/);
  assert.match(hero, /amount=\{amountText\} amountFinal=\{finalText\}/, 'rozet de aynı sayan değeri kullanır');
  assert.match(hero, /data-len=\{finalText \? finalText\.length : undefined\}/, 'yazı boyutu sayarken değişmez');
  const art = src('src/screens/home/banners/BannerArt.tsx');
  assert.match(art, /<small>Günlük bütçen<\/small>/);
  assert.doesNotMatch(art + src('src/screens/home/banners/banners.ts'), /Kahvaltı|Öğle|Akşam/);
  const css = src('src/styles/m56.css');
  assert.match(css, /\.pb__num::before \{\s*content: attr\(data-final\);/);
  assert.match(css, /\.pb__cur \{\s*margin-left: \.07em;/);
  const disc = src('src/screens/Discover.tsx');
  assert.match(disc, /if \(has\('daily'\) && worstCaseCost\(d\) > daily\) return false;/);
  assert.match(disc, /Kullanılabilir bakiyen/);
  // Diğer ekranlardaki öğün bütçesi hesabı değişmedi
  assert.match(disc, /if \(has\('budget'\) && worstCaseCost\(d\) > ctx\.limit\) return false;/);
  assert.match(src('src/screens/Home.tsx'), /recommend\(RESTAURANTS, stats, state\.prefs, ctx\.limit,/);
});

test('M57.2 · resmî listede bulunmayan alerjen "yok" sayılmaz; yalnız kaynak çapraz teması da kapsadığını beyan ederse etiket kalkar; eser miktar "içerebilir"', () => {
  const base = { name: 'Deneme Ürünü', category: 'Ana Yemekler', restaurantId: 'r-m572', contains: [], tags: [], allergensKnown: false as const, possibleAllergens: [] };
  OFFICIAL['r-m572'] = { title: 't', url: 'https://ornek.invalid', readAt: '2026-12-27', items: { 'Deneme Ürünü': { allergens: ['milk'], traces: ['egg'] } } };
  OFFICIAL['r-m572b'] = { title: 't', url: 'https://ornek.invalid', readAt: '2026-12-27', crossContactCovered: true, items: { 'Deneme Ürünü': { allergens: ['milk'] } } };
  try {
    assert.equal(personalCheck(base, ['dairy']).label, 'Süt içerir');
    assert.equal(personalCheck(base, ['egg']).label, 'Yumurta içerebilir', 'kaynağın "eser miktar" dediği alerjen');
    assert.equal(personalCheck(base, ['gluten']).label, 'İçeriği doğrula', 'listede yok + çapraz temas beyanı yok');
    assert.equal(personalCheck({ ...base, restaurantId: 'r-m572b' }, ['gluten']).label, null, 'kaynak çapraz teması açıkça kapsıyorsa');
  } finally {
    delete OFFICIAL['r-m572'];
    delete OFFICIAL['r-m572b'];
  }
  // Gerçek katalogda hiçbir kaynak böyle bir beyan içermiyor → alerji belirten kullanıcıda kişisel öneri havuzu boş, hepsi ayrı alanda
  for (const src of Object.values(OFFICIAL)) assert.notEqual(src.crossContactCovered, true);
  for (const avoid of [['gluten'], ['dairy'], ['egg'], ['seafood']] as const) {
    const r = recommend(rs, new Map(), prefs({ avoid: [...avoid] }), 48000, { mealKind: 'dinner', max: 999 });
    assert.equal(r.pool.length, 0, avoid.join());
    assert.ok(r.review.length > 0);
  }
});

test('M57.2 · Favoriler, Planım ve Akıllı Sepet aynı merkezi işlevi kullanır; tercih değişince yeniden değerlendirilir, hiçbir şey silinmez', () => {
  const cards = src('src/components/cards.tsx');
  assert.match(cards, /export function PersonalFlag\(/);
  assert.match(cards, /personalCheckFor\(\{ name, restaurantId, category \}, dishId \? dishById\(dishId\) : undefined, state\.prefs\.avoid\)/);
  assert.match(cards, /if \(!state\.prefs\.avoid\.length\) return null;/, 'alerji yoksa uyarı yok');
  for (const f of ['src/screens/Profile.tsx', 'src/features/cart/CartHost.tsx', 'src/features/mealplan/MealPlan.tsx', 'src/screens/Planner.tsx']) assert.match(src(f), /<PersonalFlag /, f);
  // Uyarı üreten tek yer: lib/allergenCheck. Ekranlar kendi kuralını yazmaz.
  for (const f of ['src/screens/Profile.tsx', 'src/features/cart/CartHost.tsx', 'src/features/mealplan/MealPlan.tsx', 'src/screens/Home.tsx', 'src/screens/Discover.tsx']) assert.doesNotMatch(src(f), /possibleAllergens|avoidConflicts|içerebilir|içerir'/, f);
  // Tercih değişikliği plan/sepet kalemlerine dokunmaz
  const store = src('src/state/store.tsx');
  const setPrefs = store.slice(store.indexOf("case 'SET_PREFS'"), store.indexOf("case '", store.indexOf("case 'SET_PREFS'") + 10));
  assert.doesNotMatch(setPrefs, /mealItems|favorites|REMOVE/);
});

test('M57.3 · kartlarda ve satırlarda "İçeriği doğrula" yazmaz (kullanıcı isteği); bilinen eşleşmeler yazmaya devam eder; yemek detayı değişmedi', () => {
  const cards = src('src/components/cards.tsx');
  assert.equal((cards.match(/if \(!c\.label \|\| c\.level === 'check'\) return null;/g) ?? []).length, 2, 'yemek kartı + satır bileşeni');
  assert.match(src('src/features/venues/VenueDetail.tsx'), /personal\(d\)\.level !== 'check'/);
  // Merkezi değerlendirme aynı: düzey üretilir, yalnız kartta gösterilmez; öneri algoritması bu ürünleri kişisel öneriye ALMAZ
  assert.match(src('src/features/dishes/DishDetail.tsx'), /personal\.label \?/);
  const r = recommend(rs, new Map(), prefs({ avoid: ['dairy'] }), 48000, { mealKind: 'dinner', max: 999 });
  assert.equal(r.pool.length, 0);
  assert.ok(r.review.every((d) => personalCheck(d, ['dairy']).level === 'check'));
});

test('M57.3 · sipariş platformları: Uber Eats Trendyol Go pasif, Getir Yemek etkin (genel sayfa); canlı veritabanı değişikliği onay bekleyen dosyada', () => {
  const p = JSON.parse(src('src/data/delivery/platforms.json')).platforms as { id: string; name: string; isActive: boolean }[];
  assert.equal(p.find((x) => x.id === 'trendyol-yemek')!.isActive, false);
  assert.deepEqual([p.find((x) => x.id === 'getir-yemek')!.isActive, p.find((x) => x.id === 'getir-yemek')!.name], [true, 'Getir Yemek']);
  assert.deepEqual(p.filter((x) => x.isActive).map((x) => x.id), ['yemeksepeti', 'getir-yemek', 'migros-yemek', 'tikla-gelsin']);
  const sql = src('supabase/onay-bekleyen/20261227_getir_yemek_etkin_trendyol_pasif.sql');
  assert.match(sql, /ONAY BEKLİYOR/);
  assert.doesNotMatch(sql, /delete\s+from|drop\s/i);
});
