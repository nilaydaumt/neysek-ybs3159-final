/**
 * Aşama 6 · İstemci: öğün planı kalemleri, hesap senkronu (fark/birleştirme), cihaz verisi aktarımı,
 * hesap ad alanı ayrımı ve kimlik üretimi. Ağ yok.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, reducer, hydrateFrom } from '../src/state/store';
import { summarize } from '../src/lib/budget';
import { dateKey } from '../src/lib/date';
import { TL } from '../src/lib/money';
import { newUuid, toUuid, UUID_RE } from '../src/lib/ids';
import * as storage from '../src/lib/storage';
import { diff, applyOp, mergePull, recordsOf, snapshotOf, fromServer, importPayload, hasGuestData, profileOf, emptySnapshot } from '../src/features/account/sync';
import type { ServerState } from '../src/features/account/api';
import type { AppState } from '../src/domain/types';
import { feeNote } from '../src/features/mealplan/MealPlan';

const today = dateKey();
const USER = { id: '0000000a-0000-4000-8000-00000000000a', email: 'ayse@ornek.test' };

function ready(): AppState {
  let s = reducer(initialState(), { type: 'LOGIN', session: { mode: 'account', name: 'Ayşe', userId: USER.id, email: USER.email } });
  s = reducer(s, { type: 'SET_ONBOARDING_BUDGET', amount: TL(300) });
  s = reducer(s, { type: 'COMPLETE_ONBOARDING' });
  return s;
}
const lunchOf = (s: AppState) => s.plans[today].meals.find((m) => m.kind === 'lunch')!;
const pick = (mealId: string) => ({
  mealId, dishId: 'bnd-callia__tavuk-durum', venueId: 'bnd-callia', dishName: 'Tavuk dürüm', venueName: 'Callia', price: TL(250), priceDate: '2026-11-20',
  addOn: null, fee: { label: 'Servis ücreti', amount: TL(60) }, source: 'assistant' as const,
});

test('kimlik: yeni kimlikler geçerli UUID; eski yerel kimlik kararlı biçimde UUID\'ye çevrilir', () => {
  for (let i = 0; i < 50; i++) assert.match(newUuid(), UUID_RE);
  assert.equal(toUuid('e_lx3abc1'), toUuid('e_lx3abc1'));
  assert.notEqual(toUuid('e_lx3abc1'), toUuid('e_lx3abc2'));
  assert.match(toUuid('e_lx3abc1'), UUID_RE);
  const u = newUuid();
  assert.equal(toUuid(u), u);
});

test('öğün planı: plana eklenen yemek HARCAMA SAYILMAZ; isteğe bağlı olarak yalnız öğün tutarı ayarlanır', () => {
  const s0 = ready();
  const lunch = lunchOf(s0);
  const before = summarize(s0.plans[today], []);
  const s1 = reducer(s0, { type: 'ADD_MEAL_ITEM', item: pick(lunch.id) });
  assert.equal(s1.expenses.length, 0);
  assert.equal(s1.mealItems!.length, 1);
  const it = s1.mealItems![0];
  assert.deepEqual([it.status, it.price, it.priceDate, it.venueName, it.mealId], ['planned', TL(250), '2026-11-20', 'Callia', lunch.id]);
  assert.match(it.id, UUID_RE);
  assert.equal(summarize(s1.plans[today], []).spent, before.spent, 'harcanan değişmez');
  assert.equal(lunchOf(s1).planned, lunch.planned, '"yalnız ekle" öğün tutarını değiştirmez');
  // "Bütçe dağılımımı ayarla": dağıtılmamış tutar ve rezerv kullanılır; diğer YEMEK öğünleri azaltılmaz
  const reserve = s0.plans[today].meals.find((m) => m.kind === 'reserve')!;
  const others = (st: AppState) => st.plans[today].meals.filter((m) => m.kind !== 'reserve' && m.id !== lunch.id).map((m) => m.planned);
  const s2 = reducer(s0, { type: 'ADD_MEAL_ITEM', item: pick(lunch.id), setPlannedTo: TL(250) });
  assert.equal(lunchOf(s2).planned, lunch.planned + reserve.planned, 'sığmayan kısım için diğer öğünlerden kesilmez');
  assert.deepEqual(others(s2), others(s0));
  assert.equal(summarize(s2.plans[today], []).committed, summarize(s0.plans[today], []).committed, 'toplam dağıtım bütçeyi aşmaz');
  assert.equal(s2.expenses.length, 0);
  const small = reducer(s0, { type: 'ADD_MEAL_ITEM', item: { ...pick(lunch.id), price: lunch.planned + TL(10) }, setPlannedTo: lunch.planned + TL(10) });
  assert.equal(lunchOf(small).planned, lunch.planned + TL(10));
  assert.equal(small.plans[today].meals.find((m) => m.kind === 'reserve')!.planned, reserve.planned - TL(10));
  // Olmayan öğüne ve sıfır fiyatla kayıt yok
  assert.equal(reducer(s0, { type: 'ADD_MEAL_ITEM', item: pick('olmayan') }).mealItems?.length ?? 0, 0);
  assert.equal(reducer(s0, { type: 'ADD_MEAL_ITEM', item: { ...pick(lunch.id), price: 0 } }).mealItems?.length ?? 0, 0);
});

test('öğün planı: taşı, harcamaya dönüştür (bir kez), harcama silinince yeniden planlandı, kaldır', () => {
  let s = ready();
  const lunch = lunchOf(s);
  const dinner = s.plans[today].meals.find((m) => m.kind === 'dinner')!;
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: pick(lunch.id) });
  const id = s.mealItems![0].id;
  s = reducer(s, { type: 'MOVE_MEAL_ITEM', id, mealId: dinner.id });
  assert.equal(s.mealItems![0].mealId, dinner.id);
  s = reducer(s, { type: 'MEAL_ITEM_EATEN', id, expense: { amount: TL(250), mealId: dinner.id, label: 'Tavuk dürüm · Callia' } });
  assert.equal(s.expenses.length, 1);
  assert.deepEqual([s.mealItems![0].status, s.mealItems![0].expenseId], ['eaten', s.expenses[0].id]);
  assert.equal(s.expenses[0].restaurantId, 'bnd-callia');
  assert.equal(s.mealItems![0].price, TL(250), 'kayıt anındaki fiyat değişmez');
  const again = reducer(s, { type: 'MEAL_ITEM_EATEN', id, expense: { amount: TL(250), mealId: dinner.id } });
  assert.equal(again.expenses.length, 1, 'ikinci kez harcama oluşmaz');
  assert.equal(reducer(s, { type: 'MOVE_MEAL_ITEM', id, mealId: lunch.id }).mealItems![0].mealId, dinner.id, 'yenmiş kalem taşınmaz');
  s = reducer(s, { type: 'DELETE_EXPENSE', id: s.expenses[0].id });
  assert.deepEqual([s.mealItems![0].status, s.mealItems![0].expenseId], ['planned', null]);
  s = reducer(s, { type: 'REMOVE_MEAL_ITEM', id });
  assert.equal(s.mealItems!.length, 0);
});

test('belirsiz servis ücreti kesin toplam ya da kesin en kötü durum olarak yazılmaz', () => {
  const t = feeNote({ label: 'Servis ücreti', amount: TL(60) }, TL(250))!;
  assert.match(t, /belirsiz/);
  assert.match(t, /yaklaşık/);
  assert.ok(!/kesin|en kötü/i.test(t));
});

test('senkron: değişiklik yoksa işlem yok; ekleme/silme/dönüştürme doğru sırayla tek tek gönderilir', () => {
  let s = ready();
  let snap = snapshotOf(recordsOf(s));
  assert.deepEqual(diff(s, snap), []);
  s = reducer(s, { type: 'ADD_EXPENSE', expense: { amount: TL(40), mealId: lunchOf(s).id, label: 'Ayran' } });
  let ops = diff(s, snap);
  assert.deepEqual(ops.map((o) => o.kind), ['expense']);
  for (const o of ops) snap = applyOp(snap, o);
  assert.deepEqual(diff(s, snap), []);
  s = reducer(s, { type: 'ADD_MEAL_ITEM', item: pick(lunchOf(s).id) });
  const itemId = s.mealItems![0].id;
  s = reducer(s, { type: 'MEAL_ITEM_EATEN', id: itemId, expense: { amount: TL(250), mealId: lunchOf(s).id } });
  s = reducer(s, { type: 'DELETE_EXPENSE', id: s.expenses[0].id });
  ops = diff(s, snap);
  // Kalem önce kaydedilir, sonra tek işlemle harcamaya dönüşür; bağlı harcama AYRICA gönderilmez (çoğalma yok)
  assert.deepEqual(ops.map((o) => o.kind), ['item', 'item-eaten', 'expense-del']);
  for (const o of ops) snap = applyOp(snap, o);
  assert.deepEqual(diff(s, snap), []);
  s = reducer(s, { type: 'TOGGLE_FAV_RESTAURANT', id: 'bnd-callia' });
  assert.deepEqual(diff(s, snap).map((o) => [o.kind, o.key]), [['fav', 'venue:bnd-callia']]);
});

test('senkron: profil yükü kaçınılan içerik/alerji bilgisi İÇERMEZ', () => {
  let s = ready();
  s = reducer(s, { type: 'SET_PREFS', cuisines: ['soup'], avoid: ['nuts', 'gluten'] });
  const p = JSON.stringify(profileOf(s));
  assert.ok(!/nuts|gluten|avoid/.test(p));
  assert.match(p, /soup/);
});

const server = (over: Partial<ServerState> = {}): ServerState => ({
  profile: { displayName: 'Ayşe', region: 'merkez', budgetPeriod: 'daily', dailyBudget: TL(300), weeklyBudget: null, cuisines: ['soup'], mealTemplate: [], onboardingStep: 'done', onboardedAt: null, settings: {}, localImport: null, localImportAt: null, createdAt: '', updatedAt: '' },
  consents: [{ document: 'aydinlatma', version: '2026-11-27', action: 'shown', at: '2026-11-27T10:00:00Z' }],
  days: [],
  expenses: [],
  mealItems: [],
  favorites: { venues: [], dishes: [] },
  ...over,
});

test('sunucudan yükleme: hesap oturumu kurulur; alerji tercihi yalnız yereldeki kopyadan gelir', () => {
  const cached = reducer(ready(), { type: 'SET_PREFS', cuisines: [], avoid: ['nuts'] });
  const s = fromServer(server(), USER, cached);
  assert.deepEqual(s.session, { mode: 'account', name: 'Ayşe', userId: USER.id, email: USER.email });
  assert.deepEqual(s.prefs, { cuisines: ['soup'], avoid: ['nuts'] });
  assert.equal(s.onboarded, true);
  assert.equal(s.docs?.aydinlatma?.action, 'shown');
  const fresh = fromServer(server({ profile: null }), USER, null);
  assert.equal(fresh.onboardingStep, 'privacy', 'yeni hesap başlangıç akışına girer');
  assert.deepEqual(fresh.prefs.avoid, []);
});

test('birleştirme: bu cihazda bekleyen değişiklik korunur, başka cihazdaki yeni kayıt eklenir, yerelde silinen geri gelmez', () => {
  const e = (id: string, amount: number) => ({ id, day: today, mealKey: 'm1', amount, label: null, venueRef: null, dishRef: null, createdAt: '2026-11-27T10:00:00Z' });
  const A = '51000000-0000-4000-8000-000000000001';
  const B = '51000000-0000-4000-8000-000000000002';
  const C = '51000000-0000-4000-8000-000000000003';
  // Cihazın bildiği sunucu hâli: A ve B
  const base = fromServer(server({ expenses: [e(A, 100), e(B, 200)] }), USER, null);
  const snap = snapshotOf(recordsOf(base));
  // Çevrimdışıyken: A düzenlendi, B silindi, yeni D eklendi
  let local: AppState = { ...base, expenses: base.expenses.filter((x) => x.id !== B).map((x) => (x.id === A ? { ...x, amount: 150 } : x)) };
  local = reducer(local, { type: 'ADD_EXPENSE', expense: { amount: 300, mealId: 'm1' } });
  const D = local.expenses.find((x) => x.amount === 300)!.id;
  // Sunucuda bu arada başka cihazdan C eklendi
  const { state, snapshot } = mergePull(local, snap, server({ expenses: [e(A, 100), e(B, 200), e(C, 400)] }), USER);
  const amounts = Object.fromEntries(state.expenses.map((x) => [x.id, x.amount]));
  assert.deepEqual(amounts, { [A]: 150, [C]: 400, [D]: 300 });
  // Sonraki gönderim: bugünün planı (yeni oluştu), A güncelle, D ekle, B sil
  assert.deepEqual(diff(state, snapshot).map((o) => [o.kind, o.key]).sort(), [['day', today], ['expense', A], ['expense', D], ['expense-del', B]].sort());
});

test('başka hesabın önbelleği birleştirmeye karışmaz', () => {
  const other = reducer(initialState(), { type: 'LOGIN', session: { mode: 'account', name: 'Bora', userId: 'b', email: 'b@x.test' } });
  const withData = reducer(other, { type: 'ADD_EXPENSE', expense: { amount: 999, mealId: 'm1' } });
  const { state } = mergePull(withData, emptySnapshot(), server(), USER);
  assert.equal(state.expenses.length, 0);
  assert.equal(state.session?.userId, USER.id);
});

test('cihaz verisi aktarımı: yalnız misafir verisi varsa sorulur; kimlikler kararlı UUID; alerji gönderilmez', () => {
  assert.equal(hasGuestData(initialState()), false);
  let g = reducer(initialState(), { type: 'LOGIN', session: { mode: 'guest', name: 'Misafir' } });
  g = reducer(g, { type: 'SET_ONBOARDING_BUDGET', amount: TL(200) });
  g = reducer(g, { type: 'COMPLETE_ONBOARDING' });
  g = reducer(g, { type: 'SET_PREFS', cuisines: ['soup'], avoid: ['nuts'] });
  g = { ...g, expenses: [{ id: 'e_eski1', date: today, mealId: lunchOf(g).id, amount: TL(50), createdAt: 1 }] };
  assert.equal(hasGuestData(g), true);
  const p1 = importPayload(g, USER.id);
  const p2 = importPayload(g, USER.id);
  assert.equal(p1.consent, true);
  assert.equal(p1.expenses[0].id, p2.expenses[0].id, 'tekrar aktarımda aynı kimlik → çoğalma yok');
  assert.notEqual(importPayload(g, 'baska-hesap').expenses[0].id, p1.expenses[0].id, 'başka hesabın aktarımıyla kimlik çakışmaz');
  assert.match(p1.expenses[0].id, UUID_RE);
  assert.ok(!/nuts|avoid/.test(JSON.stringify(p1)));
});

test('hesap ad alanı: bir hesabın önbelleği diğer hesaba ve misafire görünmez; çıkışta silinir', () => {
  storage.setNamespace('hesap-a');
  storage.save({ version: 1, gizli: 'A verisi' });
  storage.setNamespace('hesap-b');
  assert.equal(storage.load(), null);
  storage.setNamespace(null);
  assert.equal(storage.load(), null);
  storage.setNamespace('hesap-a');
  assert.deepEqual(storage.load(), { version: 1, gizli: 'A verisi' });
  storage.saveExtra('synced', { x: 1 });
  storage.clearAccount('hesap-a');
  assert.equal(storage.load(), null);
  assert.equal(storage.loadExtra('synced'), null);
  storage.setNamespace(null);
});

test('eski (Aşama 6 öncesi) yerel kayıt sorunsuz yüklenir', () => {
  const old = { ...initialState(), onboarded: true, session: { mode: 'guest' as const, name: 'Misafir' } } as AppState;
  delete (old as Partial<AppState>).mealItems;
  const s = hydrateFrom(old);
  assert.equal(s.onboardingStep, 'done');
  assert.deepEqual(s.mealItems, []);
});
