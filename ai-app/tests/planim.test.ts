/**
 * Aşama 7.2.4.1 · Planım: tek doğruluk kaynağı (dayOverview), plan kalemi ↔ harcama senkronu, yeniden planlama.
 * Saf fonksiyonlar ve reducer; ağ ve canlı veritabanı yok.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canAddMealItem, hydrateFrom, initialState, reducer } from '../src/state/store';
import { dayOverview, itemTotal, proposeReplan, summarize } from '../src/lib/budget';
import { dateKey } from '../src/lib/date';
import { TL } from '../src/lib/money';
import { newUuid } from '../src/lib/ids';
import { mealDisplayNames } from '../src/features/mealplan/MealPlan';
import type { AppState, DayPlan } from '../src/domain/types';

const today = dateKey();

function ready(budget = TL(300)): AppState {
  let s = reducer(initialState(), { type: 'LOGIN', session: { mode: 'guest', name: 'Misafir' } });
  s = reducer(s, { type: 'SET_ONBOARDING_BUDGET', amount: budget });
  s = reducer(s, { type: 'COMPLETE_ONBOARDING' });
  return s;
}
const meal = (s: AppState, kind: string) => s.plans[today].meals.find((m) => m.kind === kind)!;
const ov = (s: AppState) => dayOverview(s.plans[today], s.expenses.filter((e) => e.date === today), s.mealItems ?? []);
const item = (mealId: string, price: number, extra: Partial<{ id: string; addOn: { dishId: null; name: string; price: number } }> = {}) => ({
  mealId, dishId: null, venueId: 'bnd-palas-kahve', dishName: 'Tavuk Menü', venueName: 'Palas Kahve', price, priceDate: '2026-11-26', addOn: null, fee: null, source: 'menu' as const, ...extra,
});

test('plana ekleme gerçek harcamayı ve kalan bütçeyi değiştirmez; yalnız planlananı artırır', () => {
  let s = ready();
  const before = ov(s);
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: item(meal(s, 'breakfast').id, TL(80)) });
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: item(meal(s, 'lunch').id, TL(120)) });
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: item(meal(s, 'lunch').id, TL(60), { addOn: { dishId: null, name: 'Ayran', price: TL(25) } }) });
  const o = ov(s);
  assert.equal(o.spent, before.spent);
  assert.equal(o.remaining, TL(300));
  assert.equal(o.plannedOpen, TL(80 + 120 + 60 + 25), 'ek ürün planlanan tutara dahil');
  assert.equal(o.afterPlan, TL(300 - 285));
  const lunch = o.meals.get(meal(s, 'lunch').id)!;
  assert.equal(lunch.plannedCount, 2);
  assert.equal(lunch.plannedSum, TL(205));
  assert.equal(lunch.state, 'planned');
  assert.equal(o.meals.get(meal(s, 'dinner').id)!.state, 'empty');
});

test('planlanan ürün harcamaya dönüşünce iki kez sayılmaz; gerçek fiyat farklı olabilir', () => {
  let s = ready();
  const id = newUuid();
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: item(meal(s, 'lunch').id, TL(120), { id }) });
  const eid = newUuid();
  s = reducer(s, { type: 'MEAL_ITEM_EATEN', id, expense: { id: eid, amount: TL(135), mealId: meal(s, 'lunch').id, label: 'Tavuk Menü · Palas Kahve' } });
  let o = ov(s);
  assert.equal(o.spent, TL(135), 'gerçek ödenen tutar');
  assert.equal(o.plannedOpen, 0, 'harcamaya dönen kalem planlanandan çıkar');
  assert.equal(o.remaining, TL(165));
  assert.equal(o.meals.get(meal(s, 'lunch').id)!.state, 'spent');
  // Aynı kalem ikinci kez harcamaya dönüştürülemez (çift dokunma / tekrar)
  const again = reducer(s, { type: 'MEAL_ITEM_EATEN', id, expense: { amount: TL(135), mealId: meal(s, 'lunch').id } });
  assert.equal(again.expenses.length, 1);
  const sameId = reducer(s, { type: 'ADD_EXPENSE', expense: { id: eid, amount: TL(135), mealId: meal(s, 'lunch').id } });
  assert.equal(sameId.expenses.length, 1);
  // Harcama silinince kalem tekrar "planlandı" olur; bütçe tutarlı
  s = reducer(s, { type: 'DELETE_EXPENSE', id: eid });
  o = ov(s);
  assert.equal(o.spent, 0);
  assert.equal(o.plannedOpen, TL(120));
  assert.equal((s.mealItems ?? [])[0].status, 'planned');
  assert.equal((s.mealItems ?? [])[0].expenseId, null);
});

test('harcama düzenlenince bağlı plan kalemi harcamayla aynı öğüne taşınır (bağlantısız kayıt yok)', () => {
  let s = ready();
  const id = newUuid();
  const eid = newUuid();
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: item(meal(s, 'lunch').id, TL(120), { id }) });
  s = reducer(s, { type: 'MEAL_ITEM_EATEN', id, expense: { id: eid, amount: TL(120), mealId: meal(s, 'lunch').id } });
  s = reducer(s, { type: 'UPDATE_EXPENSE', id: eid, patch: { amount: TL(140), mealId: meal(s, 'dinner').id } });
  const it = (s.mealItems ?? [])[0];
  assert.equal(it.mealId, meal(s, 'dinner').id);
  assert.equal(it.expenseId, eid);
  assert.equal(ov(s).spent, TL(140));
  assert.equal(ov(s).meals.get(meal(s, 'dinner').id)!.state, 'spent');
});

test('çift dokunma: aynı kimlikle ikinci plan kaydı oluşmaz; geçersiz kayıt reddedilir', () => {
  let s = ready();
  const id = newUuid();
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: item(meal(s, 'lunch').id, TL(120), { id }) });
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: item(meal(s, 'lunch').id, TL(120), { id }) });
  assert.equal((s.mealItems ?? []).length, 1);
  assert.equal(canAddMealItem(s, { mealId: 'yok', price: TL(10) }), false);
  assert.equal(canAddMealItem(s, { mealId: meal(s, 'lunch').id, price: 0 }), false);
  assert.equal(canAddMealItem(s, { mealId: meal(s, 'lunch').id, price: TL(10) }), true);
  const bad = reducer(s, { type: 'ADD_MEAL_ITEM', item: item('yok', TL(50)) });
  assert.equal(bad, s, 'başarısız kayıt durumu değiştirmez');
});

test('taşıma ve kaldırma: bütçe dağılımı ve harcama değişmez', () => {
  let s = ready();
  const id = newUuid();
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: item(meal(s, 'lunch').id, TL(120), { id }) });
  const plan = s.plans[today];
  s = reducer(s, { type: 'MOVE_MEAL_ITEM', id, mealId: meal(s, 'dinner').id });
  assert.equal(ov(s).meals.get(meal(s, 'dinner').id)!.plannedCount, 1);
  assert.equal(ov(s).meals.get(meal(s, 'lunch').id)!.plannedCount, 0);
  assert.deepEqual(s.plans[today], plan);
  s = reducer(s, { type: 'REMOVE_MEAL_ITEM', id });
  assert.equal(ov(s).plannedOpen, 0);
  assert.equal(ov(s).spent, 0);
});

test('730 ₺ bütçe, 580 ₺ harcama: kalan 150 ₺; açık öğünlere ayrılan fazlalık görünür ve öneri kalan bütçeye sığar', () => {
  let s = ready(TL(730));
  s = reducer(s, { type: 'ADD_EXPENSE', expense: { amount: TL(580), mealId: meal(s, 'breakfast').id } });
  const o = ov(s);
  assert.equal(o.remaining, TL(150));
  assert.ok(o.openAllocated > o.remaining, 'açık öğünlerin eski dağılımı kalanı aşıyor');
  assert.equal(o.allocationGap, o.openAllocated - TL(150));
  const p = proposeReplan(s.plans[today], s.expenses);
  assert.ok(p.needed);
  const openAfter = p.changes.filter((c) => !c.closed).reduce((a, c) => a + c.after, 0);
  assert.equal(openAfter, TL(150), 'önerilen açık öğün toplamı tam kalan bütçe');
  // Geçmiş harcama değişmez; öneri yalnız onaylanınca uygulanır
  assert.equal(s.expenses[0].amount, TL(580));
  const applied = reducer(s, { type: 'APPLY_MEALS', meals: p.meals });
  assert.equal(ov(applied).allocationGap, 0);
  assert.equal(ov(applied).remaining, TL(150));
  // Yeni öğün tutarları sıfıra düşürülmez (öğün atlamaya yönlendirmez): kahvaltı dışı yemek öğünleri > 0
  for (const m of applied.plans[today].meals.filter((x) => x.kind === 'lunch' || x.kind === 'dinner')) assert.ok(m.planned > 0);
});

test('bütçe tamamen kullanılırsa kalan 0, yüzde 0; aşımda kalan negatif ve aşım tutarı doğru', () => {
  let s = ready(TL(300));
  s = reducer(s, { type: 'ADD_EXPENSE', expense: { amount: TL(300), mealId: meal(s, 'lunch').id } });
  assert.equal(ov(s).remaining, 0);
  assert.equal(ov(s).pctLeft, 0);
  s = reducer(s, { type: 'ADD_EXPENSE', expense: { amount: TL(45.5), mealId: meal(s, 'dinner').id } });
  assert.equal(ov(s).remaining, -TL(45.5));
  assert.equal(ov(s).overBy, TL(45.5));
  assert.equal(ov(s).pctLeft, 0);
});

test('planlanan toplam kalan bütçeyi aşarsa plan sonrası bakiye negatif görünür; gerçek kalan değişmez', () => {
  let s = ready(TL(300));
  s = reducer(s, { type: 'ADD_EXPENSE', expense: { amount: TL(200), mealId: meal(s, 'breakfast').id } });
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: item(meal(s, 'lunch').id, TL(150)) });
  assert.equal(ov(s).remaining, TL(100));
  assert.equal(ov(s).afterPlan, -TL(50));
});

test('günlük ve haftalık bütçe: değişiklik kalanı yeni bütçeden hesaplar, kuruş kaybı yok', () => {
  let s = ready(TL(300));
  s = reducer(s, { type: 'ADD_EXPENSE', expense: { amount: TL(87.5), mealId: meal(s, 'lunch').id } });
  s = reducer(s, { type: 'CHANGE_BUDGET', amount: TL(400) });
  assert.equal(ov(s).remaining, TL(312.5));
  // Haftalık 1.000 ₺ → günlük 142,85 ₺ (kuruşa kadar, aşağı yuvarlanır; uydurma kuruş yok)
  const daily = Math.floor(TL(1000) / 7);
  s = reducer(s, { type: 'SET_BUDGET_PERIOD', period: 'weekly', weekly: TL(1000) });
  s = reducer(s, { type: 'CHANGE_BUDGET', amount: daily });
  assert.equal(ov(s).budget, daily);
  assert.equal(ov(s).remaining, daily - TL(87.5));
  assert.ok(Number.isInteger(ov(s).remaining));
});

test('kuruş hesabı: 0,1 + 0,2 gibi kayan nokta hatası yok', () => {
  let s = ready(TL(100));
  for (const a of [10, 20, 30]) s = reducer(s, { type: 'ADD_MEAL_ITEM', item: item(meal(s, 'lunch').id, a) });
  assert.equal(ov(s).plannedOpen, 60);
  assert.equal(itemTotal({ price: 10, addOn: { price: 20 } }), 30);
});

test('ana sayfa ve Planım aynı rakamı kullanır: dayOverview = summarize + plan kalemleri', () => {
  let s = ready(TL(500));
  s = reducer(s, { type: 'ADD_EXPENSE', expense: { amount: TL(123.45), mealId: meal(s, 'lunch').id } });
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: item(meal(s, 'dinner').id, TL(99.9)) });
  const sum = summarize(s.plans[today], s.expenses);
  const o = ov(s);
  assert.equal(o.remaining, sum.remaining);
  assert.equal(o.spent, sum.spent);
  assert.equal(o.budget, sum.budget);
  const homePct = Math.max(0, Math.min(100, Math.round((sum.remaining / sum.budget) * 100)));
  assert.equal(o.pctLeft, homePct);
});

test('başka güne ait plan kalemleri bugünün planlanan tutarına girmez', () => {
  const plan: DayPlan = { date: today, budget: TL(300), meals: [{ id: 'm_lunch', name: 'Öğle', kind: 'lunch', planned: TL(100) }] };
  const o = dayOverview(plan, [], [
    { mealId: 'm_lunch', date: today, price: TL(50), status: 'planned' },
    { mealId: 'm_lunch', date: '2000-01-01', price: TL(70), status: 'planned' },
  ]);
  assert.equal(o.plannedOpen, TL(50));
});

test('öğün adı düzenlenir; boş ad kabul edilmez; aynı adlı öğünler görünümde ayırt edilir', () => {
  let s = ready();
  s = reducer(s, { type: 'RENAME_MEAL', mealId: meal(s, 'dinner').id, name: '  Akşam yemeği  ' });
  assert.equal(meal(s, 'dinner').name, 'Akşam yemeği');
  const same = reducer(s, { type: 'RENAME_MEAL', mealId: meal(s, 'dinner').id, name: '   ' });
  assert.equal(meal(same, 'dinner').name, 'Akşam yemeği');
  const names = mealDisplayNames([{ id: 'a', name: 'Kahve / tatlı' }, { id: 'b', name: 'Kahve / tatlı' }]);
  assert.equal(names.get('b'), 'Kahve / tatlı 2');
});

test('kayıtlar kaydedilip yeniden yüklenince korunur (uygulama kapatılıp açılması)', () => {
  let s = ready();
  const id = newUuid();
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: item(meal(s, 'lunch').id, TL(120), { id }) });
  s = reducer(s, { type: 'MEAL_ITEM_EATEN', id, expense: { amount: TL(110), mealId: meal(s, 'lunch').id } });
  const back = hydrateFrom(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(ov(back).spent, ov(s).spent);
  assert.equal(back.mealItems?.[0].status, 'eaten');
  assert.equal(back.mealItems?.[0].expenseId, s.expenses[0].id);
});
