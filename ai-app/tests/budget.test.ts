import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  suggestedMeals,
  summarize,
  setPlanned,
  addMeal,
  removeMeal,
  canRemoveMeal,
  proposeReplan,
  previewImpact,
  changeBudget,
  distributeProportionally,
} from '../src/lib/budget';
import { formatTL, parseTL, TL } from '../src/lib/money';
import type { DayPlan, Expense } from '../src/domain/types';

const D = '2026-11-22';
const plan300 = (): DayPlan => ({ date: D, budget: TL(300), meals: suggestedMeals(TL(300)) });
const exp = (mealId: string, lira: number, id = Math.random().toString(36)): Expense => ({ id, date: D, mealId, amount: TL(lira), createdAt: Date.now() });

test('para biçimlendirme ve ayrıştırma', () => {
  assert.equal(formatTL(TL(300)), '300 ₺');
  assert.equal(formatTL(TL(1234.5)), '1.234,50 ₺');
  assert.equal(formatTL(TL(-20)), '−20 ₺');
  assert.equal(parseTL('87,50'), 8750);
  assert.equal(parseTL('87.50'), 8750);
  assert.equal(parseTL('1.250'), 125000);
  assert.equal(parseTL('1.250,75'), 125075);
  assert.equal(parseTL('150 TL'), 15000);
  assert.equal(parseTL('-5'), null);
  assert.equal(parseTL('abc'), null);
  assert.equal(parseTL(''), null);
  assert.equal(parseTL('0'), 0);
});

test('önerilen dağılım 300 ₺ → 60/100/110/30 ve toplam bütçeye eşit', () => {
  const m = suggestedMeals(TL(300));
  assert.deepEqual(m.map((x) => x.planned / 100), [60, 100, 110, 30]);
  for (const b of [1, 7, 99, 150, 275, 333, 1000, 12345]) {
    const ms = suggestedMeals(TL(b));
    assert.equal(ms.reduce((a, x) => a + x.planned, 0), TL(b), `bütçe ${b}`);
    assert.ok(ms.every((x) => x.planned >= 0));
  }
});

test('öğün dağılımı bütçeyi aşamaz', () => {
  const p = plan300();
  const r = setPlanned(p, [], 'm_lunch', TL(200));
  // serbest tutar 0 → öğle en fazla mevcut 100 olabilir
  assert.equal(r.clamped, true);
  assert.equal(r.max, TL(100));
  assert.equal(summarize(r.plan, []).committed, TL(300));
  // rezervi azaltınca öğle artırılabilir
  const r2 = setPlanned(p, [], 'm_reserve', 0);
  const r3 = setPlanned(r2.plan, [], 'm_lunch', TL(200));
  assert.equal(r3.max, TL(130));
  assert.equal(r3.plan.meals.find((m) => m.id === 'm_lunch')!.planned, TL(130));
  assert.ok(summarize(r3.plan, []).committed <= TL(300));
});

test('öğün ekleme serbest tutarla sınırlı; harcamalı öğün silinemez', () => {
  let p = setPlanned(plan300(), [], 'm_reserve', TL(10)).plan; // 20 ₺ serbest
  const a = addMeal(p, [], 'Kahve', 'coffee', TL(50));
  assert.equal(a.meal.planned, TL(20));
  assert.equal(a.clamped, true);
  assert.equal(summarize(a.plan, []).committed, TL(300));
  // rezervden önce eklenir
  assert.equal(a.plan.meals[a.plan.meals.length - 1].kind, 'reserve');
  const ex = [exp('m_lunch', 80)];
  assert.equal(canRemoveMeal('m_lunch', ex), false);
  assert.equal(removeMeal(a.plan, ex, 'm_lunch').meals.length, a.plan.meals.length);
  assert.equal(removeMeal(a.plan, ex, 'm_breakfast').meals.length, a.plan.meals.length - 1);
  p = a.plan;
});

test('örnek: 300 ₺ bütçe, öğle 120 ₺ → kalan 180 ₺; planlanan ve gerçekleşen ayrı', () => {
  const p = plan300();
  const ex = [exp('m_lunch', 120)];
  const s = summarize(p, ex);
  assert.equal(s.spent, TL(120));
  assert.equal(s.remaining, TL(180));
  const lunch = s.meals.find((m) => m.id === 'm_lunch')!;
  assert.equal(lunch.planned, TL(100)); // plan değişmedi
  assert.equal(lunch.spent, TL(120));
  assert.equal(lunch.left, TL(-20));
});

test('yeniden planlama: aşım önce rezervden karşılanır, toplam bütçeye eşit', () => {
  const p = plan300();
  const ex = [exp('m_lunch', 120)];
  const r = proposeReplan(p, ex);
  const get = (id: string) => r.meals.find((m) => m.id === id)!.planned / 100;
  assert.equal(get('m_lunch'), 120); // gerçekleşene eşitlendi
  assert.equal(get('m_reserve'), 10); // 30 − 20
  assert.equal(get('m_dinner'), 110);
  assert.equal(get('m_breakfast'), 60);
  assert.equal(r.needed, true);
  const after = summarize({ ...p, meals: r.meals }, ex);
  assert.equal(after.committed, TL(300));
  assert.equal(after.unallocated, 0);
});

test('yeniden planlama: rezerv yetmezse açık öğünlerden oransal düşülür', () => {
  const p = plan300();
  const ex = [exp('m_breakfast', 60), exp('m_lunch', 190)]; // 250 harcandı, 50 kaldı
  const r = proposeReplan(p, ex);
  const get = (id: string) => r.meals.find((m) => m.id === id)!.planned;
  assert.equal(get('m_reserve'), 0);
  assert.equal(get('m_dinner'), TL(50));
  assert.equal(summarize({ ...p, meals: r.meals }, ex).committed, TL(300));
});

test('yeniden planlama: bütçe aşımında negatif bakiye korunur, açık öğünler 0', () => {
  const p = plan300();
  const ex = [exp('m_lunch', 250), exp('m_breakfast', 90)]; // 340
  const s = summarize(p, ex);
  assert.equal(s.remaining, TL(-40)); // sıfıra yuvarlanmadı
  assert.equal(s.overBy, TL(40));
  const r = proposeReplan(p, ex);
  assert.equal(r.remaining, TL(-40));
  assert.equal(r.meals.find((m) => m.id === 'm_dinner')!.planned, 0);
  assert.equal(r.meals.find((m) => m.id === 'm_reserve')!.planned, 0);
  assert.equal(r.needed, true);
});

test('yeniden planlama: tasarruf rezerve eklenir', () => {
  const p = plan300();
  const ex = [exp('m_lunch', 70)];
  const r = proposeReplan(p, ex);
  assert.equal(r.meals.find((m) => m.id === 'm_reserve')!.planned, TL(60));
  assert.equal(r.surplus, TL(30));
  assert.equal(summarize({ ...p, meals: r.meals }, ex).committed, TL(300));
});

test('etki önizlemesi yargılamayan mesaj üretir', () => {
  const p = plan300();
  // Rezerv 0 iken öğle 140 → akşam 70'e düşer
  const p2 = setPlanned(p, [], 'm_reserve', 0).plan;
  const i = previewImpact(p2, [], 'm_lunch', TL(140), (k) => formatTL(k));
  assert.equal(i.tone, 'heads-up');
  assert.match(i.message, /akşam yemeği için/);
  assert.match(i.message, /İstersen planını yeniden düzenleyebiliriz/);
  assert.doesNotMatch(i.message, /seçemezsin|pahalı/i);
  const ok = previewImpact(p, [], 'm_lunch', TL(80), (k) => formatTL(k));
  assert.equal(ok.tone, 'ok');
  assert.equal(ok.remainingAfter, TL(220));
  const over = previewImpact(p, [exp('m_breakfast', 250)], 'm_lunch', TL(80), (k) => formatTL(k));
  assert.equal(over.tone, 'over');
});

test('bütçe düşürülünce plan bütçeye sığdırılır', () => {
  const p = plan300();
  const r = changeBudget(p, [], TL(200));
  assert.equal(r.rescaled, true);
  assert.ok(summarize(r.plan, []).committed <= TL(200));
  assert.equal(summarize(r.plan, []).committed, TL(200));
});

test('oransal dağıtım toplamı korur', () => {
  for (const total of [0, 1, 99, 10050, 33333]) {
    const out = distributeProportionally([6000, 10000, 11000], total);
    assert.equal(out.reduce((a, b) => a + b, 0), total);
  }
  assert.deepEqual(distributeProportionally([0, 0], 1000), [500, 500]);
});

/* ───────── M04 (7.2.6.1-R1 → 7.2.7): öğün bütçesini artırırken otomatik dengeleme ───────── */
import { rebalanceMeal, rebalanceNote, restorePlanned } from '../src/lib/budget';

const rbPlan = (meals: Array<[string, number, string?]>, budget: number) =>
  ({
    date: '2026-12-08',
    budget: budget * 100,
    meals: meals.map(([id, tl, kind]) => ({ id, name: id, kind: (kind ?? 'custom') as never, planned: tl * 100 })),
  }) as never as Parameters<typeof rebalanceMeal>[0];
const tl = (p: { meals: Array<{ id: string; planned: number }> }) => Object.fromEntries(p.meals.map((m) => [m.id, m.planned / 100]));
const fmt = (k: number) => `${k / 100} ₺`;

test('dengeleme: önce dağıtılmamış tutar kullanılır, başka öğüne dokunulmaz', () => {
  const r = rebalanceMeal(rbPlan([['K', 40], ['O', 60], ['A', 80]], 200), [], 'K', 5000);
  assert.deepEqual(tl(r.plan), { K: 50, O: 60, A: 80 });
  assert.equal(r.fromFree, 1000);
  assert.equal(r.cuts.length, 0);
});

test('dengeleme: +2 ₺ diğer iki öğünden 1 + 1 düşer', () => {
  const r = rebalanceMeal(rbPlan([['K', 40], ['O', 60], ['A', 80]], 180), [], 'K', 4200);
  assert.deepEqual(tl(r.plan), { K: 42, O: 59, A: 79 });
  assert.equal(r.shortBy, 0);
});

test('dengeleme: tek kalan liralar FARKLI öğünlere birer lira dağıtılır (bütçesi yüksek olandan başlanır)', () => {
  const p = rbPlan([['K', 40], ['O', 60], ['A', 80], ['X', 20]], 200);
  assert.deepEqual(tl(rebalanceMeal(p, [], 'K', 4100).plan), { K: 41, O: 60, A: 79, X: 20 });
  assert.deepEqual(tl(rebalanceMeal(p, [], 'K', 4200).plan), { K: 42, O: 59, A: 79, X: 20 });
  // 5 ₺ / 3 öğün → 1'er + kalan 2 lira en yüksek iki öğüne
  assert.deepEqual(tl(rebalanceMeal(p, [], 'K', 4500).plan), { K: 45, O: 58, A: 78, X: 19 });
});

test('dengeleme: Rezerv varsayılan olarak korunur; kullanıcı isterse önce Rezerv kullanılır', () => {
  const p = rbPlan([['K', 40], ['O', 60], ['A', 70], ['R', 10, 'reserve']], 180);
  assert.deepEqual(tl(rebalanceMeal(p, [], 'K', 5400).plan), { K: 54, O: 53, A: 63, R: 10 });
  assert.deepEqual(tl(rebalanceMeal(p, [], 'K', 5400, { useReserve: true }).plan), { K: 54, O: 58, A: 68, R: 0 });
});

test('dengeleme: diğer öğünlerde pay kalmayınca Rezerv yine korunur ve bu bildirilir', () => {
  const p = rbPlan([['K', 40], ['O', 5], ['R', 30, 'reserve']], 75);
  const r = rebalanceMeal(p, [], 'K', 6000);
  assert.deepEqual(tl(r.plan), { K: 45, O: 0, R: 30 });
  assert.equal(r.shortBy, 1500);
  assert.equal(r.reserveHeld, 3000);
  assert.match(rebalanceNote('K', p, r.plan, r, fmt)!.text, /Rezerv korunuyor/);
});

test('dengeleme: gerçekleşmiş harcamanın ve planlanan yemeklerin altına inilmez; yer kalmayınca uyarı', () => {
  const p = rbPlan([['K', 40], ['O', 60], ['A', 80]], 180);
  const ex = [{ id: 'e1', date: '2026-12-08', mealId: 'O', amount: 5800, note: '', at: 0 }] as never;
  const r = rebalanceMeal(p, ex, 'K', 30000, { floors: { A: 7500 } });
  assert.deepEqual(tl(r.plan), { K: 47, O: 58, A: 75 });
  assert.ok(r.shortBy > 0);
  assert.equal(rebalanceNote('K', p, r.plan, r, fmt)?.warn, true);
  const none = rebalanceMeal(r.plan, ex, 'K', 4800, { floors: { A: 7500 } });
  assert.equal(none.value, 4700);
  assert.match(rebalanceNote('K', r.plan, none.plan, none, fmt)!.text, /artırılamadı/);
});

test('dengeleme: toplam günlük bütçeyi aşmaz, tutarlar tam TL kalır, azaltma başka öğünü değiştirmez', () => {
  let p = rbPlan([['K', 37], ['O', 61], ['A', 82]], 180);
  for (let i = 0; i < 60; i++) {
    const id = ['K', 'O', 'A'][i % 3];
    const cur = p.meals.find((m) => m.id === id)!.planned;
    p = rebalanceMeal(p, [], id, cur + ((i * 7) % 11) * 100).plan;
    assert.ok(p.meals.reduce((a, m) => a + m.planned, 0) <= p.budget);
    assert.ok(p.meals.every((m) => m.planned >= 0 && m.planned % 100 === 0));
  }
  const d = rebalanceMeal(p, [], 'K', 0);
  assert.equal(d.cuts.length, 0);
  assert.equal(d.plan.meals.find((m) => m.id === 'O')!.planned, p.meals.find((m) => m.id === 'O')!.planned);
});

test('dengeleme: kuruşlu eski tutarlar korunur; yalnız düzenlenen öğün tam TL olur (kuruş altyapısı bozulmaz)', () => {
  const p = { date: '2026-12-08', budget: 14285, meals: [{ id: 'K', name: 'K', kind: 'custom', planned: 2857 }, { id: 'O', name: 'O', kind: 'custom', planned: 5714 }, { id: 'A', name: 'A', kind: 'custom', planned: 5714 }] } as never as Parameters<typeof rebalanceMeal>[0];
  const r = rebalanceMeal(p, [], 'K', 3200);
  assert.equal(r.value, 3200);
  assert.equal(r.plan.meals.reduce((a, m) => a + m.planned, 0), 14285);
});

test('dengeleme: açıklama dizinin başına göre özetler; geri al planlanan tutarları eski hâline döndürür', () => {
  const p = rbPlan([['Kahvaltı', 40], ['Öğle', 60], ['Akşam', 80]], 180);
  // Arayüz art arda dokunuşları dizinin BAŞINDAKİ plana göre hesaplar: 1 + 1 ₺ iki ayrı öğünden düşer, hep aynı öğünden değil
  const r1 = rebalanceMeal(p, [], 'Kahvaltı', 4100);
  const start = Object.fromEntries(p.meals.map((m) => [m.id, m.planned]));
  const r2 = rebalanceMeal(restorePlanned(r1.plan, start), [], 'Kahvaltı', 4200);
  assert.equal(rebalanceNote('Kahvaltı', p, r2.plan, r2, fmt)!.text, 'Kahvaltı 2 ₺ artırıldı; Öğle −1 ₺, Akşam −1 ₺.');
  const back = restorePlanned(r2.plan, Object.fromEntries(p.meals.map((m) => [m.id, m.planned])));
  assert.deepEqual(tl(back), { Kahvaltı: 40, Öğle: 60, Akşam: 80 });
  // Öğün listesi değiştiyse geri alma hiçbir şeye dokunmaz
  assert.equal(restorePlanned(r2.plan, { Kahvaltı: 4000 }), r2.plan);
});
