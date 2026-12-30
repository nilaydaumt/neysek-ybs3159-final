/**
 * NEYSEK? bütçe motoru — deterministik, saf fonksiyonlar.
 *
 * Temel kurallar
 * - Planlanan bütçe (Meal.planned) ile gerçekleşen harcama (Expense) ayrı tutulur.
 * - Bir öğünün "bağlanan" tutarı = max(planlanan, harcanan).
 * - Öğünlere dağıtılan toplam (bağlanan tutarların toplamı) günlük bütçeyi aşamaz;
 *   tek istisna, zaten yapılmış harcamaların bütçeyi aşmasıdır (gerçekleşmiş para geri alınamaz).
 * - Kalan bütçe = günlük bütçe − toplam harcama. Negatif olabilir; sıfıra yuvarlanmaz.
 */
import type { DayPlan, Expense, Meal, MealKind } from '../domain/types';
import { type Kurus, round5 } from './money';

export const MEAL_LABELS: Record<MealKind, string> = {
  breakfast: 'Kahvaltı',
  lunch: 'Öğle',
  dinner: 'Akşam',
  coffee: 'Kahve / tatlı',
  snack: 'Ara öğün',
  reserve: 'Rezerv',
  custom: 'Öğün',
};

let idCounter = 0;
export function uid(prefix = 'id'): string {
  idCounter = (idCounter + 1) % 1_000_000;
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}${idCounter}`;
}

/* ───────── Varsayılan dağılım ───────── */

/**
 * Önerilen dağılım: Kahvaltı %20, Öğle %33, Akşam %37, kalan Rezerv.
 * 5 ₺'ye yuvarlanır; toplam her zaman bütçeye eşittir. 300 ₺ → 60 / 100 / 110 / 30.
 */
export function suggestedMeals(budget: Kurus): Meal[] {
  const b = Math.max(0, budget);
  const breakfast = round5(b * 0.2);
  const lunch = round5(b * 0.33);
  const dinner = round5(b * 0.37);
  const parts = [breakfast, lunch, dinner];
  let reserve = b - (breakfast + lunch + dinner);
  // Yuvarlama bütçeyi aştıysa farkı en büyük öğünden düş
  while (reserve < 0) {
    const i = parts.indexOf(Math.max(...parts));
    const take = Math.min(parts[i], -reserve);
    parts[i] -= take;
    reserve += take;
  }
  return [
    { id: 'm_breakfast', name: 'Kahvaltı', kind: 'breakfast', planned: parts[0] },
    { id: 'm_lunch', name: 'Öğle', kind: 'lunch', planned: parts[1] },
    { id: 'm_dinner', name: 'Akşam', kind: 'dinner', planned: parts[2] },
    { id: 'm_reserve', name: 'Rezerv', kind: 'reserve', planned: reserve },
  ];
}

/** Mevcut öğün yapısını koruyarak tutarları eşit dağıtır (rezerv 0). */
export function equalMeals(meals: Meal[], budget: Kurus): Meal[] {
  const eaters = meals.filter((m) => m.kind !== 'reserve');
  if (eaters.length === 0) return meals.map((m) => ({ ...m, planned: m.kind === 'reserve' ? budget : 0 }));
  const each = Math.floor(budget / eaters.length / 100) * 100;
  let rest = budget - each * eaters.length;
  return meals.map((m) => {
    if (m.kind === 'reserve') return { ...m, planned: 0 };
    let v = each;
    if (rest > 0 && m === eaters[eaters.length - 1]) {
      v += rest;
      rest = 0;
    }
    return { ...m, planned: v };
  });
}

/* ───────── Özet hesaplar ───────── */

export function expensesFor(date: string, expenses: Expense[]): Expense[] {
  return expenses.filter((e) => e.date === date);
}

export function spentByMeal(expenses: Expense[]): Map<string, Kurus> {
  const map = new Map<string, Kurus>();
  for (const e of expenses) map.set(e.mealId, (map.get(e.mealId) ?? 0) + e.amount);
  return map;
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export interface MealStatus extends Meal {
  spent: Kurus;
  committed: Kurus;
  /** planlanan − harcanan; negatif olabilir */
  left: Kurus;
  closed: boolean;
}

export interface DaySummary {
  budget: Kurus;
  spent: Kurus;
  /** bütçe − harcama; negatif = bütçe aşımı */
  remaining: Kurus;
  planned: Kurus;
  committed: Kurus;
  /** bütçe − bağlanan; öğünlere dağıtılabilir serbest tutar (aşımda negatif) */
  unallocated: Kurus;
  overBy: Kurus;
  meals: MealStatus[];
}

export function summarize(plan: DayPlan, dayExpenses: Expense[]): DaySummary {
  const spentMap = spentByMeal(dayExpenses);
  const meals: MealStatus[] = plan.meals.map((m) => {
    const spent = spentMap.get(m.id) ?? 0;
    return { ...m, spent, committed: Math.max(m.planned, spent), left: m.planned - spent, closed: spent > 0 };
  });
  // Plan dışı kalan (silinmiş öğüne ait) harcamalar da toplam harcamaya dahildir
  const spent = sum(dayExpenses.map((e) => e.amount));
  const orphan = spent - sum(meals.map((m) => m.spent));
  const committed = sum(meals.map((m) => m.committed)) + orphan;
  const remaining = plan.budget - spent;
  return {
    budget: plan.budget,
    spent,
    remaining,
    planned: sum(meals.map((m) => m.planned)),
    committed,
    unallocated: plan.budget - committed,
    overBy: remaining < 0 ? -remaining : 0,
    meals,
  };
}

/* ───────── Aşama 7.2.4.1 · Günün tek doğruluk kaynağı ───────── */

/** Öğün planı kaleminin hesaba giren tutarı (ana ürün + ek ürün). Belirsiz ek ücret KESİN olarak eklenmez. */
export interface PlanItemLike {
  mealId: string;
  date: string;
  price: Kurus;
  addOn?: { price: Kurus } | null;
  status: 'planned' | 'eaten';
}
export const itemTotal = (i: { price: Kurus; addOn?: { price: Kurus } | null }): Kurus => i.price + (i.addOn?.price ?? 0);

export interface MealOverview {
  mealId: string;
  /** Öğüne ayrılan bütçe (plan) */
  allocated: Kurus;
  /** Bu öğüne kaydedilmiş gerçek harcama */
  spent: Kurus;
  /** Henüz harcamaya dönüşmemiş planlanan yemek sayısı ve toplamı */
  plannedCount: number;
  plannedSum: Kurus;
  /** Harcamaya dönüşmüş plan kalemi sayısı */
  eatenCount: number;
  state: 'empty' | 'planned' | 'spent';
}

export interface DayOverview {
  /** Toplam (günlük) bütçe */
  budget: Kurus;
  /** Gerçek harcama */
  spent: Kurus;
  /** Kalan bütçe = toplam bütçe − gerçek harcama (negatif = aşım) */
  remaining: Kurus;
  /** Planlanan tutar: henüz harcamaya dönüşmemiş plan kalemlerinin toplamı */
  plannedOpen: Kurus;
  /** Plan sonrası tahmini bakiye = kalan bütçe − planlanan tutar */
  afterPlan: Kurus;
  /** Kalan bütçe yüzdesi (0–100; aşımda 0) */
  pctLeft: number;
  overBy: Kurus;
  /** Açık (harcaması olmayan) yemek öğünlerine ve rezerve ayrılan toplam */
  openAllocated: Kurus;
  /** Açık öğünlere ayrılan tutar kalan bütçeyi bu kadar aşıyor (0 = uyumlu) */
  allocationGap: Kurus;
  meals: Map<string, MealOverview>;
}

/**
 * Günün bütçe görünümü — ana sayfa, Planım, öğün planına ekleme ve harcama ekranları bu tek fonksiyonu kullanır.
 * - Plana yemek eklemek gerçek harcamayı ve kalan bütçeyi DEĞİŞTİRMEZ; yalnız "planlanan" tutarı artırır.
 * - Plan kalemi harcamaya dönüşünce "planlanan"dan çıkar, "gerçek harcama"ya girer: aynı tutar iki kez sayılmaz.
 * - Tüm tutarlar kuruş (tam sayı); yuvarlama yok.
 */
export function dayOverview(plan: DayPlan, dayExpenses: Expense[], items: readonly PlanItemLike[]): DayOverview {
  const s = summarize(plan, dayExpenses);
  const dayItems = items.filter((i) => i.date === plan.date);
  const open = dayItems.filter((i) => i.status === 'planned');
  const plannedOpen = sum(open.map(itemTotal));
  const meals = new Map<string, MealOverview>();
  for (const m of s.meals) {
    const mine = dayItems.filter((i) => i.mealId === m.id);
    const planned = mine.filter((i) => i.status === 'planned');
    meals.set(m.id, {
      mealId: m.id,
      allocated: m.planned,
      spent: m.spent,
      plannedCount: planned.length,
      plannedSum: sum(planned.map(itemTotal)),
      eatenCount: mine.length - planned.length,
      state: m.spent > 0 ? 'spent' : planned.length ? 'planned' : 'empty',
    });
  }
  const openAllocated = sum(s.meals.filter((m) => !m.closed).map((m) => m.planned));
  return {
    budget: s.budget,
    spent: s.spent,
    remaining: s.remaining,
    plannedOpen,
    afterPlan: s.remaining - plannedOpen,
    pctLeft: s.budget > 0 ? Math.max(0, Math.min(100, Math.round((Math.max(0, s.remaining) / s.budget) * 100))) : 0,
    overBy: s.overBy,
    openAllocated,
    allocationGap: Math.max(0, openAllocated - Math.max(0, s.remaining)),
    meals,
  };
}

/** Öğün adını değiştirir (boş ad kabul edilmez; en fazla 24 karakter). Tutarlar değişmez. */
export function renameMeal(plan: DayPlan, mealId: string, name: string): DayPlan {
  const n = name.trim().slice(0, 24);
  if (!n) return plan;
  return { ...plan, meals: plan.meals.map((m) => (m.id === mealId ? { ...m, name: n } : m)) };
}

/* ───────── Plan düzenleme (üst sınır kontrollü) ───────── */

/** Bir öğüne en fazla ayrılabilecek tutar. */
export function maxPlannedFor(plan: DayPlan, dayExpenses: Expense[], mealId: string): Kurus {
  const s = summarize(plan, dayExpenses);
  const m = s.meals.find((x) => x.id === mealId);
  if (!m) return 0;
  // Bu öğünün mevcut bağlanan tutarı serbest bırakılırsa, kalan serbest tutar + öğünün harcaması kadar alan var
  const freeWithoutThis = s.unallocated + m.committed;
  return Math.max(0, freeWithoutThis);
}

/**
 * Öğünün planlanan tutarını değiştirir. Toplam dağıtım bütçeyi geçemez:
 * istenen değer üst sınıra kırpılır. Kırpma yapıldıysa `clamped` true döner.
 */
export function setPlanned(
  plan: DayPlan,
  dayExpenses: Expense[],
  mealId: string,
  requested: Kurus,
): { plan: DayPlan; clamped: boolean; max: Kurus } {
  const max = maxPlannedFor(plan, dayExpenses, mealId);
  const target = Math.max(0, Math.round(requested));
  const value = Math.min(target, max);
  return {
    plan: { ...plan, meals: plan.meals.map((m) => (m.id === mealId ? { ...m, planned: value } : m)) },
    clamped: value !== target,
    max,
  };
}

/* ───────── Öğün bütçesini elle değiştirme: otomatik dengeleme (mobil revizyon M04) ───────── */

export interface RebalanceCut {
  id: string;
  name: string;
  amount: Kurus;
}
export interface RebalanceResult {
  plan: DayPlan;
  /** Öğünün yeni planlanan tutarı */
  value: Kurus;
  /** Tam TL'ye yuvarlanmış istenen tutar */
  requested: Kurus;
  /** Dağıtılmamış tutardan karşılanan kısım */
  fromFree: Kurus;
  /** Diğer öğünlerden düşülenler (plan sırasıyla) */
  cuts: RebalanceCut[];
  /** Karşılanamayan kısım (düşülecek yer kalmadı) */
  shortBy: Kurus;
  /** Karşılanamayan kısım varken, korunduğu için kullanılmayan Rezerv tutarı */
  reserveHeld: Kurus;
}

const LIRA = 100;

export interface RebalanceOptions {
  /** Öğün başına inilemeyecek taban (ör. planlanan yemeklerin toplamı). Harcama tabanı ayrıca her zaman uygulanır. */
  floors?: Readonly<Record<string, Kurus>>;
  /** Kullanıcı açıkça istediyse Rezerv de kaynak olur (ve diğer öğünlerden ÖNCE kullanılır). Varsayılan: Rezerv korunur. */
  useReserve?: boolean;
}

/**
 * Kullanıcı bir öğünün bütçesini ELLE değiştirdiğinde uygulanır. Arayüz düzeyinde yalnız tam TL ile çalışır;
 * tutarlar kuruş olarak saklanmaya devam eder (finansal altyapı değişmez).
 * Artışta sıra: (1) dağıtılmamış tutar → (2) yalnız `useReserve` ise Rezerv → (3) diğer uygun öğünlerden EŞİT pay.
 * Eşit bölünemeyen liralar farklı öğünlere birer lira olarak dağıtılır (o an bütçesi yüksek olandan başlanır; eşitlikte plan sırası).
 * Hiçbir öğün yapılmış harcamasının ya da `floors` tabanının altına indirilmez: gerçekleşmiş harcamalar ve planlanan yemekler değişmez.
 * Rezerv varsayılan olarak KORUNUR. Azaltma ve dağıtılmamış tutarla karşılanan artış başka öğüne dokunmaz. Günlük bütçe aşılmaz.
 * (fitMealTo'dan farkı: orada kullanıcı yemek ekler ve sistem diğer yemek öğünlerini KENDİLİĞİNDEN kısmaz; burada talep açıktır.)
 */
export function rebalanceMeal(plan: DayPlan, dayExpenses: Expense[], mealId: string, requested: Kurus, opts: RebalanceOptions = {}): RebalanceResult {
  const floors = opts.floors ?? {};
  const s = summarize(plan, dayExpenses);
  const m = s.meals.find((x) => x.id === mealId);
  const target = Math.max(0, Math.round(requested / LIRA) * LIRA);
  const none = { fromFree: 0, cuts: [] as RebalanceCut[], shortBy: 0, reserveHeld: 0 };
  if (!m) return { plan, value: 0, requested: target, ...none };
  const apply = (value: Kurus, cut: Map<string, Kurus>): DayPlan => ({
    ...plan,
    meals: plan.meals.map((x) => (x.id === mealId ? { ...x, planned: value } : cut.has(x.id) ? { ...x, planned: x.planned - cut.get(x.id)! } : x)),
  });
  if (target <= m.planned) return { plan: apply(target, new Map()), value: target, requested: target, ...none };

  const need = target - m.planned;
  // Harcaması planını aşmış öğünde aradaki fark zaten bağlanmış sayılır; o kısım serbest tutar tüketmez
  const headroom = Math.max(0, s.unallocated + m.committed - m.planned);
  const fromFree = Math.min(need, headroom);
  let rest = need - fromFree;

  const byId = new Map(s.meals.map((x) => [x.id, x]));
  const spare = new Map<string, number>(); // tam TL
  for (const x of s.meals) {
    if (x.id === mealId) continue;
    const lira = Math.floor((x.planned - Math.max(x.spent, floors[x.id] ?? 0)) / LIRA);
    if (lira > 0) spare.set(x.id, lira);
  }
  const cut = new Map<string, Kurus>();
  const take = (id: string, lira: number) => {
    if (lira <= 0) return;
    cut.set(id, (cut.get(id) ?? 0) + lira * LIRA);
    spare.set(id, spare.get(id)! - lira);
    if (spare.get(id)! <= 0) spare.delete(id);
    rest -= lira * LIRA;
  };
  const restLira = () => Math.max(0, Math.ceil(rest / LIRA));
  const current = (id: string) => byId.get(id)!.planned - (cut.get(id) ?? 0);
  const order = s.meals.map((x) => x.id);
  const drain = (eligible: (id: string) => boolean) => {
    for (let guard = 0; rest > 0 && guard < 1000; guard++) {
      const donors = order.filter((id) => spare.has(id) && eligible(id));
      if (!donors.length) return;
      const share = Math.floor(restLira() / donors.length);
      if (share >= 1) {
        for (const id of donors) take(id, Math.min(share, spare.get(id)!, restLira()));
      } else {
        // Eşit bölünemeyen liralar: FARKLI öğünlerden birer lira (bütçesi yüksek olandan başlayarak; eşitlikte plan sırası)
        const ranked = [...donors].sort((a, b) => current(b) - current(a) || order.indexOf(a) - order.indexOf(b));
        for (const id of ranked.slice(0, restLira())) take(id, 1);
      }
    }
  };
  const isReserve = (id: string) => byId.get(id)!.kind === 'reserve';
  if (opts.useReserve) drain(isReserve);
  drain((id) => !isReserve(id));

  const shortBy = Math.max(0, rest);
  const value = target - shortBy;
  // Kuruşlu eski tutarlarda son lira tam kapanmayabilir: fazladan düşülen kuruşlar son kaynağa iade edilir
  const taken = [...cut.values()].reduce((a, b) => a + b, 0);
  const overshoot = Math.max(0, fromFree + taken - (value - m.planned));
  if (overshoot > 0 && cut.size) {
    const last = [...cut.keys()].pop()!;
    cut.set(last, cut.get(last)! - overshoot);
  }
  const cuts = s.meals.filter((x) => (cut.get(x.id) ?? 0) > 0).map((x) => ({ id: x.id, name: x.name, amount: cut.get(x.id)! }));
  // Karşılanamayan kısım için korunan Rezerv'de kullanılabilir tutar var mı? (arayüz "Rezervden aktar" önerir)
  const reserveHeld = shortBy > 0 && !opts.useReserve ? order.filter((id) => spare.has(id) && isReserve(id)).reduce((a, id) => a + spare.get(id)! * LIRA, 0) : 0;
  return { plan: apply(value, cut), value, requested: target, fromFree, cuts, shortBy, reserveHeld };
}

/**
 * Bir düzenleme dizisinin (ör. basılı tutarak artırma) kullanıcıya gösterilecek kısa özeti: başlangıç planı ile son plan
 * karşılaştırılır. Değişiklik yoksa null. `last` son işlemin sonucudur (yer kalmadı / rezerv korunuyor uyarıları için).
 */
export function rebalanceNote(mealId: string, before: DayPlan, after: DayPlan, last: RebalanceResult | null, fmt: (k: Kurus) => string): { text: string; warn: boolean } | null {
  const was = new Map(before.meals.map((x) => [x.id, x.planned]));
  const me = after.meals.find((x) => x.id === mealId);
  if (!me) return null;
  const up = me.planned - (was.get(mealId) ?? 0);
  const others = after.meals.filter((x) => x.id !== mealId && was.has(x.id) && x.planned !== was.get(x.id)).map((x) => `${x.name} −${fmt(was.get(x.id)! - x.planned)}`);
  const tail =
    last && last.shortBy > 0
      ? last.reserveHeld > 0
        ? ' Daha fazlası için diğer öğünlerde pay kalmadı; Rezerv korunuyor.'
        : ' Daha fazlası için düşülecek tutar kalmadı.'
      : '';
  if (up === 0 && !others.length) return tail ? { text: `${me.name} artırılamadı.${tail}`, warn: true } : null;
  const head =
    up > 0
      ? `${me.name} ${fmt(up)} artırıldı${others.length ? `; ${others.length > 3 ? 'diğer öğünlerden dengeli düşüldü' : others.join(', ')}` : ' (dağıtılmamış tutardan)'}.`
      : `${me.name} ${fmt(-up)} azaltıldı; bu tutar dağıtılabilir oldu.`;
  return { text: head + tail, warn: !!tail };
}

/** Geri alma: öğünlerin planlanan tutarlarını verilen anlık görüntüye döndürür. Öğün listesi değiştiyse dokunmaz. */
export function restorePlanned(plan: DayPlan, snapshot: Readonly<Record<string, Kurus>>): DayPlan {
  if (plan.meals.length !== Object.keys(snapshot).length || plan.meals.some((x) => !(x.id in snapshot))) return plan;
  return { ...plan, meals: plan.meals.map((x) => ({ ...x, planned: snapshot[x.id] })) };
}

/**
 * Öğün planına seçilen yemeğe göre öğünün tutarını ayarlar (Aşama 6, "bütçe dağılımımı ayarla").
 * Önce dağıtılmamış tutar, sonra "Rezerv" öğünlerinin harcanmamış kısmı kullanılır. Diğer YEMEK öğünleri
 * (kahvaltı, öğle, akşam…) asla azaltılmaz — öğün atlamaya yönlendirmemek için. Sığmazsa ulaşılabilen en yüksek tutar uygulanır.
 */
export function fitMealTo(plan: DayPlan, dayExpenses: Expense[], mealId: string, target: Kurus): { plan: DayPlan; value: Kurus; fromReserve: Kurus } {
  const s = summarize(plan, dayExpenses);
  const m = s.meals.find((x) => x.id === mealId);
  if (!m) return { plan, value: 0, fromReserve: 0 };
  const want = Math.max(0, Math.round(target));
  const free = Math.max(0, s.unallocated);
  if (want <= m.planned + free || m.kind === 'reserve') {
    const r = setPlanned(plan, dayExpenses, mealId, want);
    return { plan: r.plan, value: Math.min(want, r.max), fromReserve: 0 };
  }
  let need = want - m.planned - free;
  const cuts = new Map<string, Kurus>();
  for (const r of s.meals) {
    if (r.kind !== 'reserve' || r.id === mealId || need <= 0) continue;
    const spare = Math.max(0, r.planned - r.spent);
    const take = Math.min(spare, need);
    if (take > 0) cuts.set(r.id, take);
    need -= take;
  }
  const fromReserve = [...cuts.values()].reduce((a, b) => a + b, 0);
  const value = m.planned + free + fromReserve;
  return {
    plan: { ...plan, meals: plan.meals.map((x) => (x.id === mealId ? { ...x, planned: value } : cuts.has(x.id) ? { ...x, planned: x.planned - cuts.get(x.id)! } : x)) },
    value,
    fromReserve,
  };
}

export function addMeal(
  plan: DayPlan,
  dayExpenses: Expense[],
  name: string,
  kind: MealKind,
  amount: Kurus,
): { plan: DayPlan; meal: Meal; clamped: boolean } {
  const s = summarize(plan, dayExpenses);
  const free = Math.max(0, s.unallocated);
  const planned = Math.min(Math.max(0, amount), free);
  const meal: Meal = { id: uid('m'), name: name.trim() || MEAL_LABELS[kind], kind, planned };
  const reserveIdx = plan.meals.findIndex((m) => m.kind === 'reserve');
  const meals = [...plan.meals];
  if (reserveIdx >= 0) meals.splice(reserveIdx, 0, meal);
  else meals.push(meal);
  return { plan: { ...plan, meals }, meal, clamped: planned !== amount };
}

export function canRemoveMeal(mealId: string, dayExpenses: Expense[]): boolean {
  return !dayExpenses.some((e) => e.mealId === mealId);
}

export function removeMeal(plan: DayPlan, dayExpenses: Expense[], mealId: string): DayPlan {
  if (!canRemoveMeal(mealId, dayExpenses)) return plan;
  return { ...plan, meals: plan.meals.filter((m) => m.id !== mealId) };
}

/**
 * Günlük bütçe değişince plan bütçeye sığmıyorsa, açık öğünleri oransal küçültür.
 * Harcaması olan öğünlere dokunulmaz.
 */
export function changeBudget(plan: DayPlan, dayExpenses: Expense[], budget: Kurus): { plan: DayPlan; rescaled: boolean } {
  const next = { ...plan, budget };
  const s = summarize(next, dayExpenses);
  if (s.unallocated >= 0) return { plan: next, rescaled: false };
  const open = s.meals.filter((m) => !m.closed);
  const closedCommitted = s.committed - sum(open.map((m) => m.planned));
  const room = Math.max(0, budget - closedCommitted);
  const scaled = distributeProportionally(open.map((m) => m.planned), room);
  const byId = new Map(open.map((m, i) => [m.id, scaled[i]]));
  return {
    plan: { ...next, meals: next.meals.map((m) => (byId.has(m.id) ? { ...m, planned: byId.get(m.id)! } : m)) },
    rescaled: true,
  };
}

/**
 * `total` tutarını ağırlıklara göre tam liraya yuvarlayarak dağıtır.
 * Sonuçların toplamı her zaman `total`'a eşittir. Ağırlıklar 0 ise eşit dağıtılır.
 */
export function distributeProportionally(weights: Kurus[], total: Kurus): Kurus[] {
  if (weights.length === 0) return [];
  const t = Math.max(0, total);
  const wsum = sum(weights);
  const w = wsum > 0 ? weights : weights.map(() => 1);
  const ws = wsum > 0 ? wsum : weights.length;
  const raw = w.map((x) => (t * x) / ws);
  const out = raw.map((x) => Math.floor(x / 100) * 100);
  let residue = t - sum(out);
  // Kalan kuruşları en büyük kesirli paya sahip öğelere tam lira olarak ver
  const order = raw
    .map((x, i) => ({ i, frac: x - out[i] }))
    .sort((a, b) => b.frac - a.frac || b.i - a.i);
  let k = 0;
  while (residue >= 100 && k < order.length * 4) {
    out[order[k % order.length].i] += 100;
    residue -= 100;
    k++;
  }
  if (residue > 0) {
    const iMax = out.indexOf(Math.max(...out));
    out[iMax] += residue;
  }
  return out;
}

/* ───────── Yeniden planlama ───────── */

export interface PlanChange {
  mealId: string;
  name: string;
  kind: MealKind;
  before: Kurus;
  after: Kurus;
  closed: boolean;
  spent: Kurus;
}

export interface ReplanProposal {
  meals: Meal[];
  changes: PlanChange[];
  /** bütçe − toplam harcama */
  remaining: Kurus;
  overBy: Kurus;
  shortfall: Kurus;
  surplus: Kurus;
  /** Plan değişikliği önermeye değer mi? */
  needed: boolean;
  explanation: string[];
}

/**
 * Harcamalardan sonra planı yeniden dağıtır (kullanıcı onayıyla uygulanır).
 * - Harcaması olan öğünlerin planı gerçekleşen tutara eşitlenir.
 * - Açık öğünlere dağıtılacak toplam = bütçe − toplam harcama (negatifse 0).
 * - Açık: önce rezerv kullanılır, kalan açık oransal olarak diğer açık öğünlerden düşülür.
 * - Artan tutar rezerve (yoksa açık öğünlere oransal) eklenir.
 */
export function proposeReplan(plan: DayPlan, dayExpenses: Expense[]): ReplanProposal {
  const s = summarize(plan, dayExpenses);
  const open = s.meals.filter((m) => !m.closed);
  const target = Math.max(0, s.remaining);
  const openSum = sum(open.map((m) => m.planned));
  const newPlanned = new Map<string, Kurus>();
  const explanation: string[] = [];

  for (const m of s.meals) if (m.closed) newPlanned.set(m.id, m.spent);

  let shortfall = 0;
  let surplus = 0;
  if (openSum > target) {
    shortfall = openSum - target;
    let left = shortfall;
    const reserve = open.find((m) => m.kind === 'reserve');
    if (reserve) {
      const take = Math.min(reserve.planned, left);
      newPlanned.set(reserve.id, reserve.planned - take);
      left -= take;
    }
    const others = open.filter((m) => m !== reserve);
    const othersSum = sum(others.map((m) => m.planned));
    const scaled = distributeProportionally(others.map((m) => m.planned), Math.max(0, othersSum - left));
    others.forEach((m, i) => newPlanned.set(m.id, scaled[i]));
  } else if (openSum < target) {
    surplus = target - openSum;
    const reserve = open.find((m) => m.kind === 'reserve');
    for (const m of open) newPlanned.set(m.id, m.planned);
    if (reserve) newPlanned.set(reserve.id, reserve.planned + surplus);
    else if (open.length > 0) {
      const scaled = distributeProportionally(open.map((m) => m.planned), target);
      open.forEach((m, i) => newPlanned.set(m.id, scaled[i]));
    }
  } else {
    for (const m of open) newPlanned.set(m.id, m.planned);
  }

  const meals: Meal[] = plan.meals.map((m) => ({ ...m, planned: newPlanned.get(m.id) ?? m.planned }));
  const changes: PlanChange[] = s.meals.map((m) => ({
    mealId: m.id,
    name: m.name,
    kind: m.kind,
    before: m.planned,
    after: newPlanned.get(m.id) ?? m.planned,
    closed: m.closed,
    spent: m.spent,
  }));

  if (s.remaining < 0) {
    explanation.push('Bugünkü harcamalar günlük bütçeyi aştı; açık öğünlere ek tutar ayrılamıyor.');
  } else if (shortfall > 0) {
    explanation.push('Önerilen dağılım, kalan öğünleri kalan bütçeye sığdırır; fark önce rezervden karşılanır.');
  } else if (surplus > 0) {
    explanation.push(open.some((m) => m.kind === 'reserve') ? 'Öneri: harcanmayan tutar rezerve eklenir.' : 'Öneri: harcanmayan tutar açık öğünlere dağıtılır.');
  }

  const openChanged = changes.some((c) => !c.closed && Math.abs(c.after - c.before) >= 100);
  return {
    meals,
    changes,
    remaining: s.remaining,
    overBy: s.overBy,
    shortfall,
    surplus,
    needed: openChanged || s.remaining < 0,
    explanation,
  };
}

/* ───────── Seçimin etkisi (yargılamayan mesaj) ───────── */

/** "Akşam" → "akşam yemeği", "Kahvaltı" → "kahvaltı" */
export function mealPhrase(m: Pick<Meal, 'name' | 'kind'>): string {
  const n = m.name.toLocaleLowerCase('tr');
  if ((m.kind === 'dinner' && n === 'akşam') || (m.kind === 'lunch' && n === 'öğle')) return `${n} yemeği`;
  return n;
}

export interface ImpactPreview {
  remainingAfter: Kurus;
  mealPlanned: Kurus;
  mealLeftAfter: Kurus;
  nextMeal?: { name: string; before: Kurus; after: Kurus };
  message: string;
  tone: 'ok' | 'heads-up' | 'over';
}

/** Kullanıcı `amount` tutarını `mealId` öğününe harcarsa günün nasıl değişeceğini açıklar. */
export function previewImpact(
  plan: DayPlan,
  dayExpenses: Expense[],
  mealId: string,
  amount: Kurus,
  fmt: (k: Kurus) => string,
): ImpactPreview {
  const before = summarize(plan, dayExpenses);
  const sim: Expense = { id: '__sim', date: plan.date, mealId, amount, createdAt: 0 };
  const after = summarize(plan, [...dayExpenses, sim]);
  const proposal = proposeReplan(plan, [...dayExpenses, sim]);
  const meal = before.meals.find((m) => m.id === mealId);
  const mealIdx = plan.meals.findIndex((m) => m.id === mealId);
  const next = before.meals.slice(mealIdx + 1).find((m) => !m.closed && m.kind !== 'reserve' && m.id !== mealId);
  const nextAfter = next ? proposal.meals.find((m) => m.id === next.id)!.planned : undefined;
  const mealLeftAfter = (meal?.left ?? 0) - amount;

  let message: string;
  let tone: ImpactPreview['tone'] = 'ok';
  if (after.remaining < 0) {
    tone = 'over';
    message = `Bu seçim günlük bütçeni ${fmt(-after.remaining)} aşar. Yine de kaydedebilirsin; sonra planını birlikte yeniden düzenleriz.`;
  } else if (next && nextAfter !== undefined && nextAfter < next.planned) {
    tone = 'heads-up';
    message = `Bu seçimi yaparsan ${mealPhrase(next)} için ${fmt(nextAfter)} kalacak. İstersen planını yeniden düzenleyebiliriz.`;
  } else if (next) {
    message = `Bu seçimden sonra günün kalan bütçesi ${fmt(after.remaining)} olur; ${mealPhrase(next)} için ayırdığın ${fmt(next.planned)} korunur.`;
  } else {
    message = `Bu seçimden sonra günün kalan bütçesi ${fmt(after.remaining)} olur.`;
  }
  if (tone === 'ok' && mealLeftAfter < 0) {
    tone = 'heads-up';
    message = `${meal?.name ?? 'Bu öğün'} için ayırdığın tutarı ${fmt(-mealLeftAfter)} aşıyor; fark rezervden karşılanabilir. ${message}`;
  }
  return {
    remainingAfter: after.remaining,
    mealPlanned: meal?.planned ?? 0,
    mealLeftAfter,
    nextMeal: next && nextAfter !== undefined ? { name: next.name, before: next.planned, after: nextAfter } : undefined,
    message,
    tone,
  };
}

/* ───────── Saat bazlı öğün tahmini ───────── */

export function mealKindForHour(hour: number): MealKind {
  if (hour < 11) return 'breakfast';
  if (hour < 16) return 'lunch';
  return 'dinner';
}

/** Şu anki saate göre en uygun açık öğün (yoksa ilk açık öğün, o da yoksa rezerv). */
export function currentMeal(plan: DayPlan, dayExpenses: Expense[], now: Date = new Date()): Meal | undefined {
  const s = summarize(plan, dayExpenses);
  const order: MealKind[] = ['breakfast', 'lunch', 'coffee', 'snack', 'custom', 'dinner'];
  const want = mealKindForHour(now.getHours());
  const startIdx = order.indexOf(want);
  const eaters = s.meals.filter((m) => m.kind !== 'reserve');
  const byKind = (k: MealKind) => eaters.find((m) => m.kind === k && !m.closed);
  const exact = byKind(want);
  if (exact) return exact;
  for (const k of order.slice(startIdx)) {
    const m = byKind(k);
    if (m) return m;
  }
  return eaters.find((m) => !m.closed) ?? s.meals.find((m) => m.kind === 'reserve') ?? s.meals[0];
}
