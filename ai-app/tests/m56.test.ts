// M55.1 + M56 · Merkezi alerjen değerlendirmesi, damak zevki/alerji ayrımı, uyarılı inceleme alanı, plan–bütçe satırı, dinamik mini sepet
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { realRestaurants } from '../scripts/oneri-analiz';
import { PROFILES } from '../scripts/icerik-denetim';
import { auditContent, dishContent, matchOne, personalCheck, tasteHits } from '../src/lib/allergenCheck';
import { allergenExclusion, recommend } from '../src/lib/recommend';
import { dayOverview } from '../src/lib/budget';
import { nutritionFor } from '../src/lib/nutrition';
import { reducer } from '../src/state/store';
import type { AvoidId, Dish, Preferences, Restaurant } from '../src/domain/types';

const src = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let rs: Restaurant[] = [];
let all: Dish[] = [];
const byName = (n: string) => all.find((d) => d.name === n)!;
before(async () => {
  rs = await realRestaurants();
  all = rs.flatMap((r) => r.dishes);
});
const rec = (p: Partial<Preferences>, max = 6) => recommend(rs, new Map(), { cuisines: [], avoid: [], ...p }, 48000, { mealKind: 'dinner', max });

test('M56 · tutarsızlığın kök nedeni giderildi: kart ve detay AYNI kaynağı kullanır (tipik içerik + ad + resmî liste)', () => {
  // Eski kart yalnız ürün ADINDAKİ sözcüklere bakıyordu; detay ise tipik içerik kurallarını da kullanıyordu.
  // Adında "süt" geçmeyen ama tipik içeriğinde süt ürünü bulunan ürünler kartta "bilinmiyor", detayda "olası alerjen: süt" görünüyordu.
  let wasMismatch = 0;
  for (const d of all) {
    const nut = nutritionFor(d);
    const detail = nut?.allergens?.list ?? [];
    const oldCard = (d.possibleAllergens ?? []) as string[];
    if (detail.some((a) => !oldCard.includes(a))) wasMismatch += 1;
    // Yeni merkezi içerik: detayda görünen her alerjen merkezi kayıtta da var
    const c = dishContent(d);
    const known = new Set<string>([...(c.verified ?? []), ...c.possible]);
    for (const a of detail) assert.ok(known.has(a), `${d.name}: ${a}`);
  }
  assert.ok(wasMismatch > 100, `eski tutarsız ürün sayısı ${wasMismatch}`);
  // Kart ve detay aynı işlevi çağırır
  assert.match(src('src/components/cards.tsx'), /personalCheck\(d, state\.prefs\.avoid\)/);
  assert.match(src('src/features/dishes/DishDetail.tsx'), /personalCheck\(d, avoid\)/);
  assert.doesNotMatch(src('src/components/cards.tsx'), /Alerjen bilgisi bilinmiyor|possibleAllergens/);
  assert.match(src('src/lib/recommend.ts'), /personalCheck\(d, avoid\)/);
});

test('M56 · kişisel uyarı düzeyleri: alerji yoksa etiket yok · doğrulanmış → "içerir" · olası → "içerebilir" · bilgi yetersiz → "İçeriği doğrula"', () => {
  const tekIskender = byName('Acılı Atom Tek İskender'); // Baydöner'in resmî sayfasında ADIYLA geçmeyen ürün: tahmin olarak kalır
  assert.deepEqual(personalCheck(tekIskender, []), { level: 'none', hits: [], label: null });
  // Tahmini içerik: olası
  const p = personalCheck(tekIskender, ['dairy']);
  assert.equal(p.level, 'possible');
  assert.equal(p.label, 'Süt içerebilir');
  // Resmî liste (Terra Pizza): doğrulanmış eşleşme kırmızı; listede olmayan alerjen için etiket yok
  const marg = all.find((d) => d.name === 'Margarita (Orta)' && dishContent(d).source === 'official')!;
  assert.deepEqual([personalCheck(marg, ['dairy']).level, personalCheck(marg, ['dairy']).label], ['verified', 'Süt içerir']);
  assert.equal(personalCheck(marg, ['gluten', 'dairy']).label, 'Gluten ve süt içerir');
  // M57.2: resmî listede yazmaması çapraz temas olmadığı anlamına gelmez
  assert.equal(personalCheck(marg, ['seafood']).label, 'İçeriği doğrula');
  // Tahminde eşleşme yok → güvenli DENMEZ: "İçeriği doğrula"
  const noHit = all.find((d) => d.isMain && dishContent(d).source !== 'official' && matchOne(d, 'seafood') === 'check')!;
  assert.deepEqual([personalCheck(noHit, ['seafood']).level, personalCheck(noHit, ['seafood']).label], ['check', 'İçeriği doğrula']);
  // En güçlü düzey kazanır: olası gluten + bilinmeyen deniz ürünü → "Gluten içerebilir"
  const burger = byName('Whopper® Menü');
  assert.equal(personalCheck(burger, ['seafood', 'gluten']).label, 'Gluten içerebilir');
  // Hiçbir etiket "güvenli" / "uygun" demez
  for (const d of all.slice(0, 200)) for (const a of ['dairy', 'gluten', 'nuts'] as AvoidId[]) assert.doesNotMatch(personalCheck(d, [a]).label ?? '', /güvenli|uygun|içermez/i);
  // Örnek (içeriği beyan edilmiş) veri: işaretli içerik doğrulanmış sayılır, işaretli değilse etiket yok
  const demo = { ...burger, allergensKnown: true, contains: ['egg'] as AvoidId[] };
  assert.equal(personalCheck(demo, ['egg']).label, 'Yumurta içerir');
  assert.equal(personalCheck(demo, ['dairy']).label, null);
});

test('M55.1 · alerji sıkı, damak zevki yumuşak: sevilmeyen içerik havuzu BOŞALTMAZ, yalnız sıralamayı değiştirir', () => {
  const none = rec({}, 999);
  for (const dislike of [['spicy'], ['onion'], ['spicy', 'onion']] as AvoidId[][]) {
    const r = rec({ dislike }, 999);
    assert.equal(r.funnel.eligible, none.funnel.eligible, dislike.join());
    assert.equal(r.blockedBy, null);
    const hit = r.pool.filter((d) => tasteHits(d, dislike).length > 0);
    assert.ok(hit.length > 0, `${dislike.join()}: eşleşen yemek var`);
    // Eşleşenlerin hepsi listenin sonunda
    const firstHit = r.pool.findIndex((d) => tasteHits(d, dislike).length > 0);
    assert.equal(firstHit, r.pool.length - hit.length, dislike.join());
    assert.ok(rec({ dislike }).picks.every((d) => tasteHits(d, dislike).length === 0));
  }
  // Aynı içerik ALERJİ olarak seçilirse sıkı kural: eşleşen elenir, içeriği doğrulanmamış olan normal öneriye girmez
  const strict = rec({ avoid: ['spicy'] }, 999);
  assert.equal(strict.funnel.eligible, 0);
  assert.ok(strict.review.length > 0);
  // Mevcut (sınıflandırılmamış) tercihler kendiliğinden damak zevkine taşınmaz
  const st = reducer({ prefs: { cuisines: [], avoid: ['spicy'] } } as never, { type: 'SET_PREFS', cuisines: [], avoid: ['spicy'] });
  assert.deepEqual(st.prefs.avoid, ['spicy']);
  assert.equal(st.prefs.dislike, undefined);
  // Bir içerik hem alerji hem damak zevki olamaz: alerji önceliklidir
  const both = reducer({ prefs: { cuisines: [], avoid: [] } } as never, { type: 'SET_PREFS', cuisines: [], avoid: ['dairy'], dislike: ['dairy', 'onion'] });
  assert.deepEqual(both.prefs.dislike, ['onion']);
  // Damak zevki sunucuya gönderilmez (yeni aktarım yok)
  assert.doesNotMatch(src('src/features/assistant/remote.ts'), /dislike/);
  assert.doesNotMatch(src('src/features/account/sync.ts').split('export function')[1] ?? '', /dislike/);
});

test('M55.1 · altı profil (480 ₺ akşam): normal öneri / elenen / uyarılı inceleme sayıları; inceleme alanı normal önerilerle karışmaz', () => {
  const rows = PROFILES.map((p) => {
    const r = rec({ avoid: p.avoid, dislike: p.dislike }, 999);
    // Bütçeye sığan her ana yemek tam olarak bir yerdedir
    assert.equal(r.funnel.eligible + r.funnel.allergenMatch + r.review.length, r.funnel.inBudget, p.name);
    assert.equal(r.funnel.unverified, r.review.length, p.name);
    const ids = new Set(r.pool.map((d) => d.id));
    for (const d of r.review) {
      assert.ok(!ids.has(d.id), 'inceleme alanındaki ürün normal havuzda yok');
      assert.equal(allergenExclusion(d, p.avoid), 'allergen_unknown', `${p.name}: ${d.name}`);
      assert.equal(personalCheck(d, p.avoid).label, 'İçeriği doğrula');
    }
    // Normal önerilerde alerji eşleşmesi ya da doğrulanmamış içerik yok
    for (const d of r.pool) assert.equal(personalCheck(d, p.avoid).level, 'none', `${p.name}: ${d.name}`);
    return [p.name, r.funnel.eligible, r.funnel.allergenMatch, r.review.length] as const;
  });
  assert.deepEqual(rows.slice(0, 3).map((r) => [r[1], r[2], r[3]]), [[129, 0, 0], [129, 0, 0], [129, 0, 0]]);
  for (const r of rows.slice(3)) {
    assert.ok(r[2] > 20, `${r[0]}: elenen ${r[2]}`);
    assert.ok(r[3] > 0, `${r[0]}: inceleme ${r[3]}`);
    assert.equal(r[1] + r[2] + r[3], 129);
  }
});

test('M55.1 · katalog denetimi: doğrulanmış / tipik içerik / olası alerjen / tamamen belirsiz sayıları; tahmin doğrulanmış sayılmaz', () => {
  const a = auditContent(all);
  assert.equal(a.total, all.length);
  assert.ok(a.verified >= 1 && a.verified < 20, `doğrulanmış ${a.verified}`);
  assert.ok(a.typical > a.total * 0.9);
  assert.ok(a.possible > 200);
  assert.ok(a.unknown < 30);
  for (const d of all) {
    const c = dishContent(d);
    if (c.source !== 'official') assert.equal(c.verified, null, d.name);
  }
});

test('M56 · bütçe: plan gerçek harcama değildir; aşım ve plan sonrası kalan ayrı hesaplanır; mükerrer sayım yok', () => {
  const plan = { date: '2026-12-26', budget: 30000, meals: [{ id: 'm1', kind: 'lunch', name: 'Öğle', planned: 15000 }, { id: 'm2', kind: 'dinner', name: 'Akşam', planned: 15000 }] } as never;
  const it = (id: string, price: number, extra: object = {}) => ({ id, date: '2026-12-26', mealId: 'm2', status: 'planned', price, qty: 1, ...extra }) as never;
  // Bütçenin üzerinde: 300 ₺ bütçe, 1.300 ₺ plan → kalan 300, aşım 1.000
  let o = dayOverview(plan, [], [it('a', 65000), it('b', 65000)]);
  assert.deepEqual([o.remaining, o.spent, o.plannedOpen, o.afterPlan, o.pctLeft], [30000, 0, 130000, -100000, 100]);
  // Altında: 230 ₺ plan → plan sonrası 70 ₺
  o = dayOverview(plan, [], [it('a', 23000)]);
  assert.deepEqual([o.remaining, o.afterPlan], [30000, 7000]);
  // Tam eşit
  assert.equal(dayOverview(plan, [], [it('a', 30000)]).afterPlan, 0);
  // Harcamaya dönüşen ürün planlanandan çıkar, gerçek harcamaya girer: iki kez sayılmaz
  o = dayOverview(plan, [{ id: 'e1', date: '2026-12-26', amount: 23000, mealId: 'm2', createdAt: 1 }] as never, [it('a', 23000, { status: 'eaten' })]);
  assert.deepEqual([o.spent, o.plannedOpen, o.remaining, o.afterPlan], [23000, 0, 7000, 7000]);
  // Gelecek günün planı bugüne karışmaz
  o = dayOverview(plan, [], [it('a', 10000), { ...(it('z', 99000) as object), date: '2026-12-27' } as never]);
  assert.equal(o.plannedOpen, 10000);
  // Kaldırılan ürün hesaptan çıkar
  assert.equal(dayOverview(plan, [], []).afterPlan, 30000);
  const home = src('src/screens/Home.tsx');
  assert.match(home, /afterPlan=\{overview\.afterPlan\}/);
  assert.match(home, /Planın bütçeni /);
  assert.match(home, /Plan sonrası kalan /);
});

test('M56 · mini sepet: üç görünüm, 48 px kaydırma eşiği, kapatma sepeti silmez; kart etiketlerinde "(tahmini)" ve P yok', () => {
  const m = src('src/features/cart/MiniCart.tsx');
  assert.match(m, /SCROLL_THRESHOLD = 48/);
  assert.match(m, /data-view=\{compact \? 'compact' : 'wide'\}/);
  assert.match(m, /onClick=\{\(\) => setHiddenAt\(cart\.count\)\}/);
  assert.doesNotMatch(m, /REMOVE_MEAL_ITEM|CLEAR_/);
  assert.match(m, /if \(count > at\) setHiddenAt\(null\)/, 'yeni ürün eklenince geri gelir');
  assert.match(m, /passive: true/);
  const css = src('src/styles/m56.css');
  assert.match(css, /\.mini-cart\.is-compact \.mini-cart__btn \{\s*width: 52px;\s*height: 52px;/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  const cards = src('src/components/cards.tsx');
  assert.doesNotMatch(cards, /\(tahmini\)/);
  assert.match(cards, /overWord = 'Planını'/);
  assert.match(cards, /\{overWord\} \{formatTL\(cost - limit\)\} aşar/);
});
