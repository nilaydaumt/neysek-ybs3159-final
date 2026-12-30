import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RESTAURANTS } from '../src/data/restaurants';
import { generateAllSeedReviews } from '../src/data/reviews';
import { computeStats, pickWeekly, isStudentFriendly, RANKING } from '../src/lib/ranking';
import { respond, parseRequest, parseAmount, normalize } from '../src/lib/assistant';
import { suggestedMeals } from '../src/lib/budget';
import { TL } from '../src/lib/money';
import type { Review, Expense } from '../src/domain/types';

const NOW = new Date('2026-11-22T13:00:00').getTime();
const seeds = generateAllSeedReviews(RESTAURANTS, NOW);

test('örnek değerlendirmeler deterministik', () => {
  const again = generateAllSeedReviews(RESTAURANTS, NOW);
  assert.deepEqual(again.map((r) => [r.overall, r.value]), seeds.map((r) => [r.overall, r.value]));
});

test('haftanın öğrenci dostu: eşik altı restoran seçilemez, kazanan en yüksek skor', () => {
  const stats = computeStats(RESTAURANTS, seeds, NOW);
  const pick = pickWeekly(stats);
  assert.ok(pick.winner, 'kazanan olmalı');
  const kose = stats.get('kose-kahve')!;
  assert.equal(kose.eligible, false); // 4 değerlendirme, yüksek puan → yine de dahil değil
  assert.ok(kose.avg.overall > pick.winner!.avg.overall - 1);
  for (const s of pick.ranking) assert.ok(pick.winner!.score >= s.score);
  const w = RANKING.WEIGHTS;
  const ws = pick.winner!;
  const expected = w.value * ws.bayes.value + w.overall * ws.bayes.overall + w.taste * ws.bayes.taste + w.recent * ws.recentScore;
  assert.ok(Math.abs(expected - ws.score) < 1e-9);
  console.log('Kazanan:', ws.id, ws.score.toFixed(3), pick.ranking.map((s) => `${s.id}:${s.score.toFixed(3)}`).join(' '));
});

test('yeterli veri yoksa kazanan yok', () => {
  const few: Review[] = seeds.slice(0, 5);
  const pick = pickWeekly(computeStats(RESTAURANTS, few, NOW));
  assert.equal(pick.winner, undefined);
});

test('eski değerlendirmeler pencere dışında kalır', () => {
  const old = seeds.map((r) => ({ ...r, createdAt: NOW - 200 * 86_400_000 }));
  const pick = pickWeekly(computeStats(RESTAURANTS, old, NOW));
  assert.equal(pick.winner, undefined);
});

test('öğrenci dostu rozeti hesaplanır', () => {
  const stats = computeStats(RESTAURANTS, seeds, NOW);
  const badges = RESTAURANTS.filter((r) => isStudentFriendly(r, stats.get(r.id))).map((r) => r.id);
  console.log('Rozetli:', badges.join(', '));
  assert.ok(badges.includes('pilavci-usta'));
  assert.ok(!badges.includes('liman-burger'));
  assert.ok(!badges.includes('kose-kahve'));
});

/* ── Asistan ── */
const plan = { date: '2026-11-22', budget: TL(300), meals: suggestedMeals(TL(300)) };
const ctx = (expenses: Expense[] = [], hour = 13) => ({
  restaurants: RESTAURANTS,
  stats: computeStats(RESTAURANTS, seeds, NOW),
  prefs: { cuisines: [], avoid: [] },
  plan,
  dayExpenses: expenses,
  now: new Date(`2026-11-22T${String(hour).padStart(2, '0')}:00:00`),
});

test('tutar ayrıştırma', () => {
  assert.equal(parseAmount(normalize('150 TL bütçem var')), TL(150));
  assert.equal(parseAmount(normalize('150₺ var')), TL(150));
  assert.equal(parseAmount(normalize('en fazla 10 dakika yürürüm')), undefined);
  assert.equal(parseAmount(normalize('iki yüz elli lira bütçem var')), TL(250));
  assert.equal(parseAmount(normalize('120 liralık bir şey')), TL(120));
});

test('"150 TL bütçem var, tavuklu bir şey" → yalnızca ≤150 tavuklu', () => {
  const r = respond('150 TL bütçem var, tavuklu bir şey yemek istiyorum.', ctx());
  assert.ok(r.suggestions && r.suggestions.length > 0);
  for (const s of r.suggestions!) {
    assert.ok(s.price <= TL(150), `${s.dishName} ${s.price}`);
    assert.ok(s.fits);
    const d = RESTAURANTS.flatMap((x) => x.dishes).find((d) => d.id === s.dishId)!;
    assert.ok(d.tags.includes('chicken'), s.dishName);
  }
});

test('"Çok açım ama akşam için param kalsın" → akşam payı korunur', () => {
  const p = parseRequest('Çok açım ama akşam için param kalsın.', new Date('2026-11-22T13:00:00'));
  assert.equal(p.protectMeal, 'dinner');
  assert.equal(p.hungry, true);
  const r = respond('Çok açım ama akşam için param kalsın.', ctx());
  // 300 kalan − akşam 110 = 190 (kahvaltı açık ama korunan öğünden önce) → limit 190
  assert.ok(r.suggestions && r.suggestions.length > 0);
  for (const s of r.suggestions!) assert.ok(s.price <= TL(190));
  assert.match(r.detail ?? '', /akşam yemeği için ayırdığın 110/);
});

test('"Bugün ekonomik bir yemek öner" → en ucuzlar önce, öğle payı içinde', () => {
  const r = respond('Bugün ekonomik bir yemek öner.', ctx());
  const prices = r.suggestions!.map((s) => s.price);
  assert.ok(prices.every((p) => p <= TL(100)));
  assert.ok(prices[0] <= prices[prices.length - 1]);
});

test('"Vejetaryen ve uygun fiyatlı" → yalnız vejetaryen', () => {
  const r = respond('Vejetaryen ve uygun fiyatlı bir şey istiyorum.', ctx());
  for (const s of r.suggestions!) {
    const d = RESTAURANTS.flatMap((x) => x.dishes).find((d) => d.id === s.dishId)!;
    assert.ok(d.tags.includes('vegetarian'), s.dishName);
  }
});

test('bütçeyi aşan seçenek uygun gibi gösterilmez', () => {
  const r = respond('30 TL bütçem var, burger istiyorum', ctx());
  assert.equal(r.suggestions, undefined);
  if (r.alternatives) for (const a of r.alternatives) if (a.price > TL(30)) assert.equal(a.fits, false);
});

test('bütçe bitmişse öneri yok', () => {
  const r = respond('tavuklu bir şey', ctx([{ id: 'x', date: '2026-11-22', mealId: 'm_lunch', amount: TL(320), createdAt: 0 }]));
  assert.equal(r.suggestions, undefined);
  assert.match(r.text, /aştın/);
});

test('desteklenmeyen talepte sınırlama söylenir', () => {
  const r = respond('bu yemek kaç kalori?', ctx());
  assert.equal(r.limited, true);
  assert.equal(r.suggestions, undefined);
  const r2 = respond('asdf qwer', ctx());
  assert.equal(r2.limited, true);
});
