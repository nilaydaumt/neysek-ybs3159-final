/**
 * Yapay zekâ asistanı — istemci tarafı: sunucuya giden bağlam (kişisel veri yok, hesaplar deterministik),
 * hata/yedek davranışı ve kullanıcı onayı olmadan harcama/plan değişikliği yapılmaması.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RESTAURANTS } from '../src/data/restaurants';
import { ApiError } from '../src/data/providers/api';
import { ask, buildRequest, weekTotals, type AskContext, type RemoteReply } from '../src/features/assistant/remote';
import { suggestedMeals, summarize } from '../src/lib/budget';
import { TL } from '../src/lib/money';
import type { DayPlan, Expense } from '../src/domain/types';

const now = new Date('2026-11-26T12:30:00');
const plan: DayPlan = { date: '2026-11-26', budget: TL(500), meals: suggestedMeals(TL(500)) };
const lunch = plan.meals.find((m) => m.kind === 'lunch')!;
const breakfast = plan.meals.find((m) => m.kind === 'breakfast')!;
const dayExpenses: Expense[] = [{ id: 'e1', date: '2026-11-26', mealId: breakfast.id, amount: TL(60), label: 'Simit · Kantin', createdAt: 1 }];
const ctx = (over: Partial<AskContext> = {}): AskContext => ({
  restaurants: RESTAURANTS,
  stats: new Map(),
  prefs: { cuisines: [], avoid: [] },
  plan,
  dayExpenses,
  now,
  plans: { '2026-11-26': plan },
  expenses: dayExpenses,
  defaultBudget: TL(500),
  area: 'Kampüs çevresi',
  ...over,
});
const fakeReply: RemoteReply = { mode: 'ai', notice: null, reply: 'Tamam', cards: [], over: [], notes: [], followups: [], meta: { limit: 0, candidates: 0, venuesWithPrices: 2, guard: null, reason: null } };

test('sunucuya giden bağlam: yalnız gerekli alanlar; üst sınır cihazda deterministik; geçmiş sınırlı', () => {
  const r = buildRequest('250 TL bütçem var, ne yiyebilirim?', ctx(), Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: 'x'.repeat(900) })), ['a']);
  assert.equal(r.kind, 'body');
  if (r.kind !== 'body') return;
  const b = r.body;
  const s = summarize(plan, dayExpenses);
  assert.equal(b.budget.dayRemaining, s.remaining);
  assert.equal(b.budget.daySpent, TL(60));
  assert.ok(b.budget.limit <= TL(250) && b.budget.limit <= s.remaining, 'sınır: istenen tutar ve günün kalanı');
  assert.equal(b.budget.meal?.id, lunch.id, 'öğle saatinde hedef öğün öğle');
  assert.equal(b.history.length, 6);
  assert.ok(b.history.every((h) => h.text.length <= 500));
  const json = JSON.stringify(b);
  for (const k of ['email', 'password', 'lat', 'lon', 'session', 'token']) assert.ok(!json.includes(`"${k}"`), `gizli alan: ${k}`);
  assert.ok(!/\d{1,2}\.\d{4,}/.test(json), 'koordinat gönderilmemeli');
  assert.equal(b.area, 'Kampüs çevresi');
});

test('akşama para ayırma: üst sınır akşam payı düşülerek hesaplanır (yapay zekâya bırakılmaz)', () => {
  const r = buildRequest('Çok açım ama akşam için param kalsın', ctx(), [], []);
  assert.equal(r.kind, 'body');
  if (r.kind !== 'body') return;
  const s = summarize(plan, dayExpenses);
  const dinner = s.meals.find((m) => m.kind === 'dinner')!;
  assert.ok(r.body.budget.limit <= s.remaining - dinner.left, 'akşam payı korunmalı');
  assert.ok(r.body.budget.calc.some((c) => /akşam/i.test(c)));
});

test('haftalık toplam: 7 günlük bütçe (plan yoksa varsayılan) ve bu haftaki harcama', () => {
  const w = weekTotals({ '2026-11-26': { ...plan, budget: TL(400) } }, [...dayExpenses, { ...dayExpenses[0], id: 'old', date: '2026-11-10' }], TL(500), now);
  assert.equal(w.budget, TL(400) + 6 * TL(500));
  assert.equal(w.spent, TL(60));
});

test('selam ve bütçe bitti gibi kesin durumlar cihazda yanıtlanır (sunucu/kota kullanılmaz)', async () => {
  let called = 0;
  const call = async () => (called++, fakeReply);
  assert.equal((await ask('Merhaba', ctx(), [], [], undefined, call)).kind, 'local');
  const over: Expense[] = [{ ...dayExpenses[0], amount: TL(600) }];
  const r = await ask('Ne yesem?', ctx({ dayExpenses: over, expenses: over }), [], [], undefined, call);
  assert.equal(r.kind, 'local');
  assert.equal(called, 0);
});

test('hata davranışı: 429/409/503 açık mesaj (yeniden deneme yok); ağ hatasında cihazdaki kurallarla yedek', async () => {
  const fail = (e: unknown) => async () => {
    throw e;
  };
  const rate = await ask('Ne yesem?', ctx(), [], [], undefined, fail(Object.assign(new ApiError(429, 'rate_limited'), { retryAfter: 20 })));
  assert.equal(rate.kind, 'error');
  assert.match(rate.kind === 'error' ? rate.text : '', /20 sn sonra/);
  const busy = await ask('Ne yesem?', ctx(), [], [], undefined, fail(new ApiError(409, 'busy')));
  assert.match(busy.kind === 'error' ? busy.text : '', /hâlâ yanıtlanıyor/);
  const db = await ask('Ne yesem?', ctx(), [], [], undefined, fail(new ApiError(503, 'catalog_unavailable')));
  assert.match(db.kind === 'error' ? db.text : '', /veritabanına şu an ulaşılamıyor/);
  const net = await ask('Ne yesem?', ctx(), [], [], undefined, fail(new ApiError(0)));
  assert.equal(net.kind, 'fallback');
  assert.match(net.kind === 'fallback' ? net.notice : '', /sunucusuna ulaşılamadı/);
  const noCatalog = await ask('Ne yesem?', ctx({ restaurants: [] }), [], [], undefined, fail(new ApiError(0)));
  assert.equal(noCatalog.kind, 'error');
});

test('kullanıcı onayı olmadan harcama ya da plan değişikliği YOK: asistan kodu doğrudan kayıt eylemi göndermez', () => {
  const screen = readFileSync(new URL('../src/screens/Assistant.tsx', import.meta.url), 'utf8');
  const remote = readFileSync(new URL('../src/features/assistant/remote.ts', import.meta.url), 'utf8');
  assert.ok(!/ADD_EXPENSE|UPDATE_EXPENSE|DELETE_EXPENSE|CHANGE_BUDGET|APPLY_MEALS/.test(screen + remote), 'asistan harcama/bütçe eylemi göndermemeli');
  // Planıma ekle (Aşama 6): asistan ekranı plana DOĞRUDAN yazmaz; yalnız "Öğün planına ekle" penceresini açar.
  // Kayıt, o pencerede kullanıcının iki düğmeden birine basmasıyla (add(false) / add(true)) yapılır.
  assert.ok(!/SET_MEAL_PLANNED|ADD_MEAL_ITEM|MEAL_ITEM_EATEN/.test(screen + remote), 'asistan plan eylemi göndermemeli');
  assert.match(screen, /openAddToPlan\(\{/);
  const sheet = readFileSync(new URL('../src/features/mealplan/MealPlan.tsx', import.meta.url), 'utf8');
  const j = sheet.indexOf("type: 'ADD_MEAL_ITEM'");
  assert.ok(j > 0 && sheet.lastIndexOf('const add = (adjust: boolean) =>', j) > 0, 'plan kaydı yalnız add() içinde');
  assert.equal((sheet.match(/type: 'ADD_MEAL_ITEM'/g) ?? []).length, 1);
  // Aşama 7.2.4: tek birincil eylem "Planıma ekle"; bütçe dağılımı güncellemesi isteğe bağlı ve VARSAYILAN KAPALI
  assert.match(sheet, /const \[budgetOn, setBudgetOn\] = useState\(false\)/);
  assert.match(sheet, /onClick=\{\(\) => add\(budgetOn\)\}[\s\S]*Planıma ekle/);
  assert.match(sheet, /Bütçe dağılımımı da güncelle/);
  // Güncelleme yalnız açıkça seçilirse ve gerçekten bir değişiklik varsa uygulanır
  assert.match(sheet, /const doAdjust = adjust && canAdjust;[\s\S]*\.\.\.\(doAdjust \? \{ setPlannedTo: adjustTo \} : \{\}\)/);
  // Harcama olarak kaydet: yalnız harcama formunu açar
  assert.match(screen, /Harcama olarak kaydet/);
  assert.match(screen, /openExpense\(\{ mode: 'add', dishId: c\.dishId/);
});
