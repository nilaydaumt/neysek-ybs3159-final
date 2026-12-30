import { createContext, useContext, useEffect, useMemo, useReducer, useSyncExternalStore, type ReactNode } from 'react';
import { uniqueIds } from '../features/favorites/favorites';
import type {
  AppState,
  AvoidId,
  CuisineId,
  DayPlan,
  Expense,
  DocId,
  DocRecord,
  Meal,
  MealItem,
  MealKind,
  OnboardingStep,
  NotificationPrefs,
  Review,
  ReviewScores,
  Session,
} from '../domain/types';
import {
  addMeal,
  changeBudget,
  expensesFor,
  fitMealTo,
  itemTotal,
  removeMeal,
  rebalanceMeal,
  restorePlanned,
  suggestedMeals,
  renameMeal,
  summarize,
  type DaySummary,
  dayOverview,
  type DayOverview,
} from '../lib/budget';
import { dateKey } from '../lib/date';
import { TL, type Kurus } from '../lib/money';
import { computeStats, pickWeekly, type RestaurantStats, type WeeklyPick } from '../lib/ranking';
import * as storage from '../lib/storage';
import { newUuid } from '../lib/ids';
import { storedAccount } from '../features/account/session';
import { catalogVersion, RESTAURANTS, subscribeCatalog } from '../data/restaurants';
import { generateAllSeedReviews } from '../data/reviews';

export const ME = 'demo-user';

export function initialState(): AppState {
  const budget = TL(300);
  return {
    version: 1,
    onboarded: false,
    session: null,
    prefs: { cuisines: [], avoid: [] },
    defaultBudget: budget,
    template: suggestedMeals(budget),
    plans: {},
    expenses: [],
    favorites: { restaurants: [], dishes: [] },
    myReviews: [],
    notifications: { mealReminders: true, budgetAlerts: true, weeklyPick: true },
  };
}

export type Action =
  | { type: 'LOGIN'; session: Session }
  | { type: 'LOGOUT' }
  | { type: 'SET_NAME'; name: string }
  | { type: 'SET_ONBOARDING_BUDGET'; amount: Kurus }
  | { type: 'CHANGE_BUDGET'; amount: Kurus }
  | { type: 'SET_PREFS'; cuisines: CuisineId[]; avoid: AvoidId[]; dislike?: AvoidId[] }
  | { type: 'COMPLETE_ONBOARDING' }
  /** base: düzenleme dizisinin başındaki planlanan tutarlar — art arda dokunuşlar o plana göre dengelenir */
  | { type: 'SET_MEAL_PLANNED'; mealId: string; amount: Kurus; useReserve?: boolean; base?: Record<string, Kurus> }
  | { type: 'RESTORE_MEAL_PLANNED'; planned: Record<string, Kurus> }
  | { type: 'ADD_MEAL'; name: string; kind: MealKind; amount: Kurus }
  | { type: 'RENAME_MEAL'; mealId: string; name: string }
  | { type: 'REMOVE_MEAL'; mealId: string }
  | { type: 'APPLY_MEALS'; meals: Meal[] }
  | { type: 'ADD_EXPENSE'; expense: Omit<Expense, 'id' | 'createdAt' | 'date'> & { id?: string } }
  | { type: 'UPDATE_EXPENSE'; id: string; patch: Partial<Pick<Expense, 'amount' | 'mealId' | 'label'>> }
  | { type: 'DELETE_EXPENSE'; id: string }
  | { type: 'TOGGLE_FAV_RESTAURANT'; id: string }
  | { type: 'TOGGLE_FAV_DISH'; id: string }
  | { type: 'UPSERT_REVIEW'; restaurantId: string; scores: ReviewScores; text: string }
  | { type: 'DELETE_REVIEW'; restaurantId: string }
  | { type: 'SET_NOTIFICATIONS'; patch: Partial<NotificationPrefs> }
  | { type: 'RESET' }
  /* Aşama 6 */
  | { type: 'REPLACE'; state: AppState }
  | { type: 'SET_ONBOARDING_STEP'; step: OnboardingStep }
  | { type: 'SET_REGION'; region: string | null; locationOnDevice: boolean }
  | { type: 'SET_DOC'; doc: DocId; record: DocRecord }
  | { type: 'SET_BUDGET_PERIOD'; period: 'daily' | 'weekly'; weekly: Kurus | null }
  | { type: 'SET_LOCAL_IMPORT'; value: 'imported' | 'declined' }
  | { type: 'ADD_MEAL_ITEM'; item: Omit<MealItem, 'id' | 'createdAt' | 'status' | 'date' | 'expenseId'> & { id?: string }; setPlannedTo?: Kurus }
  | { type: 'REMOVE_MEAL_ITEM'; id: string }
  | { type: 'MOVE_MEAL_ITEM'; id: string; mealId: string }
  /** Planlanan (henüz yenmemiş) ürünün tutarını kullanıcı düzeltir: artık doğrulanmış fiyat değil, kullanıcının tahminidir */
  | { type: 'SET_MEAL_ITEM_PRICE'; id: string; price: Kurus }
  | { type: 'MEAL_ITEM_EATEN'; id: string; expense: { amount: Kurus; mealId: string; label?: string; id?: string } };

function ensureToday(state: AppState): AppState {
  const today = dateKey();
  if (state.plans[today]) return state;
  const plan: DayPlan = {
    date: today,
    budget: state.defaultBudget,
    meals: state.template.map((m) => ({ ...m })),
  };
  return { ...state, plans: { ...state.plans, [today]: plan } };
}

function withTodayPlan(state: AppState, fn: (plan: DayPlan, dayExpenses: Expense[]) => DayPlan): AppState {
  const s = ensureToday(state);
  const today = dateKey();
  const plan = fn(s.plans[today], expensesFor(today, s.expenses));
  // Yarın için şablonu güncel öğün yapısıyla tut
  return { ...s, plans: { ...s.plans, [today]: plan }, template: plan.meals.map((m) => ({ ...m })) };
}

/** Öğün başına, bugün planlanmış (henüz yenmemiş) yemeklerin toplamı: dengeleme bu tutarın altına inmez */
export function plannedFloors(items: readonly MealItem[], date: string): Record<string, Kurus> {
  const out: Record<string, Kurus> = {};
  for (const i of items) if (i.date === date && i.status === 'planned') out[i.mealId] = (out[i.mealId] ?? 0) + itemTotal(i);
  return out;
}

/** Plana ekleme kuralı (reducer ve pencere aynı kuralı kullanır: başarısız kayıtta başarı bildirimi gösterilmez) */
export function canAddMealItem(state: AppState, item: { mealId: string; price: Kurus }): boolean {
  if (!(item.price > 0)) return false;
  const today = dateKey();
  const meals = state.plans[today]?.meals ?? state.template;
  return meals.some((m) => m.id === item.mealId);
}

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

const clampScore = (n: number) => Math.min(5, Math.max(1, Math.round(n)));

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'LOGIN':
      return ensureToday({ ...state, session: action.session });
    case 'LOGOUT':
      return { ...state, session: null };
    case 'SET_NAME':
      return state.session ? { ...state, session: { ...state.session, name: action.name.trim() || state.session.name } } : state;
    case 'SET_ONBOARDING_BUDGET': {
      if (!(action.amount > 0)) return state;
      const meals = suggestedMeals(action.amount);
      const today = dateKey();
      const dayExpenses = expensesFor(today, state.expenses);
      const existing = state.plans[today];
      // Harcama girilmiş bir gün varsa planı sıfırdan kurmak yerine bütçeyi güvenle değiştir
      const plan: DayPlan =
        existing && dayExpenses.length > 0
          ? changeBudget(existing, dayExpenses, action.amount).plan
          : { date: today, budget: action.amount, meals };
      return { ...state, defaultBudget: action.amount, template: plan.meals.map((m) => ({ ...m })), plans: { ...state.plans, [today]: plan } };
    }
    case 'CHANGE_BUDGET': {
      if (!(action.amount > 0)) return state;
      const next = withTodayPlan(state, (plan, ex) => changeBudget(plan, ex, action.amount).plan);
      return { ...next, defaultBudget: action.amount };
    }
    case 'SET_PREFS':
      {
      // Aynı içerik hem alerji hem damak zevki olamaz: alerji önceliklidir
      const dislike = (action.dislike ?? state.prefs.dislike ?? []).filter((x) => !action.avoid.includes(x));
      return { ...state, prefs: { cuisines: action.cuisines, avoid: action.avoid, ...(dislike.length ? { dislike } : {}) } };
    }
    case 'COMPLETE_ONBOARDING':
      return ensureToday({ ...state, onboarded: true, onboardingStep: 'done' });
    case 'SET_ONBOARDING_STEP':
      return { ...state, onboardingStep: action.step };
    case 'SET_REGION':
      return { ...state, region: action.region, locationOnDevice: action.locationOnDevice };
    case 'SET_DOC':
      return { ...state, docs: { ...(state.docs ?? {}), [action.doc]: action.record } };
    case 'SET_BUDGET_PERIOD':
      return { ...state, budgetPeriod: action.period, weeklyBudget: action.weekly };
    case 'SET_LOCAL_IMPORT':
      return { ...state, localImport: action.value };
    case 'REPLACE':
      return action.state;
    case 'ADD_MEAL_ITEM': {
      if (!canAddMealItem(state, action.item)) return state;
      // Aynı kimlikle ikinci kez gelirse (çift dokunma) yok sayılır: kayıt bir kez oluşur
      if (action.item.id && (state.mealItems ?? []).some((i) => i.id === action.item.id)) return state;
      let s = ensureToday(state);
      const today = dateKey();
      const item: MealItem = { ...action.item, id: action.item.id ?? newUuid(), date: today, status: 'planned', expenseId: null, createdAt: Date.now() };
      // İsteğe bağlı: öğüne ayrılan tutarı ayarla (yalnız kullanıcı bunu seçtiyse; harcama OLUŞMAZ)
      if (action.setPlannedTo !== undefined) s = withTodayPlan(s, (plan, ex) => fitMealTo(plan, ex, action.item.mealId, action.setPlannedTo!).plan);
      return { ...s, mealItems: [...(s.mealItems ?? []), item] };
    }
    case 'REMOVE_MEAL_ITEM':
      // Harcamaya dönüşmüş kalem silinmez (harcama ile bağı kopmasın); önce harcama silinir, kalem "planlandı"ya döner
      return { ...state, mealItems: (state.mealItems ?? []).filter((i) => i.id !== action.id || i.status === 'eaten') };
    case 'SET_MEAL_ITEM_PRICE': {
      const price = Math.round(action.price);
      if (!(price > 0) || price > 10_000_000) return state;
      return {
        ...state,
        mealItems: (state.mealItems ?? []).map((i) => (i.id === action.id && i.status === 'planned' ? { ...i, price, priceDate: null, estimated: true } : i)),
      };
    }
    case 'MOVE_MEAL_ITEM': {
      const plan = state.plans[dateKey()];
      if (!plan?.meals.some((m) => m.id === action.mealId)) return state;
      return { ...state, mealItems: (state.mealItems ?? []).map((i) => (i.id === action.id && i.status === 'planned' ? { ...i, mealId: action.mealId } : i)) };
    }
    case 'MEAL_ITEM_EATEN': {
      const item = (state.mealItems ?? []).find((i) => i.id === action.id);
      if (!item || item.status === 'eaten' || !(action.expense.amount > 0)) return state;
      if (action.expense.id && state.expenses.some((e) => e.id === action.expense.id)) return state;
      const s = ensureToday(state);
      const e: Expense = {
        id: action.expense.id ?? newUuid(),
        date: dateKey(),
        mealId: action.expense.mealId,
        amount: action.expense.amount,
        label: action.expense.label,
        restaurantId: item.venueId ?? undefined,
        dishId: item.dishId ?? undefined,
        createdAt: Date.now(),
      };
      return {
        ...s,
        expenses: [...s.expenses, e],
        mealItems: (s.mealItems ?? []).map((i) => (i.id === item.id ? { ...i, status: 'eaten', expenseId: e.id, mealId: e.mealId } : i)),
      };
    }
    case 'SET_MEAL_PLANNED':
      // Elle değişiklik: tam TL; gerekirse diğer öğünlerden dengeli düşer (planlanan yemeklerin altına inmez)
      return withTodayPlan(state, (plan, ex) => rebalanceMeal(action.base ? restorePlanned(plan, action.base) : plan, ex, action.mealId, action.amount, { floors: plannedFloors(state.mealItems ?? [], dateKey()), useReserve: action.useReserve }).plan);
    case 'RESTORE_MEAL_PLANNED':
      // Geri al: yalnız planlanan tutarlar döner; harcamalar ve planlanan yemekler etkilenmez
      return withTodayPlan(state, (plan) => restorePlanned(plan, action.planned));
    case 'ADD_MEAL':
      return withTodayPlan(state, (plan, ex) => addMeal(plan, ex, action.name, action.kind, action.amount).plan);
    case 'RENAME_MEAL':
      return withTodayPlan(state, (plan) => renameMeal(plan, action.mealId, action.name));
    case 'REMOVE_MEAL':
      return withTodayPlan(state, (plan, ex) => removeMeal(plan, ex, action.mealId));
    case 'APPLY_MEALS':
      return withTodayPlan(state, (plan) => ({ ...plan, meals: action.meals.map((m) => ({ ...m })) }));
    case 'ADD_EXPENSE': {
      if (!(action.expense.amount > 0)) return state;
      if (action.expense.id && state.expenses.some((e) => e.id === action.expense.id)) return state;
      const s = ensureToday(state);
      const e: Expense = {
        ...action.expense,
        id: action.expense.id ?? newUuid(),
        date: dateKey(),
        createdAt: Date.now(),
      };
      return { ...s, expenses: [...s.expenses, e] };
    }
    case 'UPDATE_EXPENSE': {
      if (action.patch.amount !== undefined && !(action.patch.amount > 0)) return state;
      const mealId = action.patch.mealId;
      return {
        ...state,
        expenses: state.expenses.map((e) => (e.id === action.id ? { ...e, ...action.patch } : e)),
        // Harcamaya bağlı plan kalemi harcamayla aynı öğünde kalır (bağlantısız kayıt oluşmaz)
        mealItems: mealId ? (state.mealItems ?? []).map((i) => (i.expenseId === action.id ? { ...i, mealId } : i)) : state.mealItems,
      };
    }
    case 'DELETE_EXPENSE':
      // Bağlı öğün planı kalemi tekrar "planlandı" olur (veritabanındaki kuralla aynı)
      return {
        ...state,
        expenses: state.expenses.filter((e) => e.id !== action.id),
        mealItems: (state.mealItems ?? []).map((i) => (i.expenseId === action.id ? { ...i, status: 'planned', expenseId: null } : i)),
      };
    case 'TOGGLE_FAV_RESTAURANT':
      return { ...state, favorites: { ...state.favorites, restaurants: toggle(state.favorites.restaurants, action.id) } };
    case 'TOGGLE_FAV_DISH':
      return { ...state, favorites: { ...state.favorites, dishes: toggle(state.favorites.dishes, action.id) } };
    case 'UPSERT_REVIEW': {
      // Aynı demo kullanıcısı bir restoran için yalnızca TEK değerlendirme tutabilir: yeni gönderim eskisinin yerine geçer.
      const sc = action.scores;
      const review: Review = {
        id: `mine_${action.restaurantId}`,
        restaurantId: action.restaurantId,
        authorId: ME,
        authorName: state.session?.name || 'Sen',
        overall: clampScore(sc.overall),
        taste: clampScore(sc.taste),
        value: clampScore(sc.value),
        service: clampScore(sc.service),
        text: action.text.trim().slice(0, 280) || undefined,
        createdAt: Date.now(),
        mine: true,
      };
      return { ...state, myReviews: [...state.myReviews.filter((r) => r.restaurantId !== action.restaurantId), review] };
    }
    case 'DELETE_REVIEW':
      return { ...state, myReviews: state.myReviews.filter((r) => r.restaurantId !== action.restaurantId) };
    case 'SET_NOTIFICATIONS':
      return { ...state, notifications: { ...state.notifications, ...action.patch } };
    case 'RESET':
      return initialState();
    default:
      return state;
  }
}

/** Kaydedilmiş durumu doğrular; bozuk veya eski sürüm ise başlangıç durumuna döner. */
function hydrate(): AppState {
  // Kayıtlı hesap oturumu varsa o hesabın önbelleği; yoksa misafir verisi. Başka hesabın verisi yüklenmez.
  const acct = storedAccount();
  storage.setNamespace(acct?.userId ?? null);
  const s = hydrateFrom(storage.load<AppState>());
  if (acct && s.session?.userId !== acct.userId) {
    storage.setNamespace(null);
    return hydrateFrom(storage.load<AppState>());
  }
  return s;
}

export function hydrateFrom(raw: AppState | null): AppState {
  const base = initialState();
  if (!raw || raw.version !== 1 || typeof raw !== 'object') return base;
  const merged: AppState = {
    ...base,
    ...raw,
    prefs: { ...base.prefs, ...(raw.prefs ?? {}) },
    // Aşama 7.2.6: bozuk/çift favori kaydı temizlenir (aynı kimlik bir kez tutulur)
    favorites: { restaurants: uniqueIds(raw.favorites?.restaurants), dishes: uniqueIds(raw.favorites?.dishes) },
    notifications: { ...base.notifications, ...(raw.notifications ?? {}) },
    plans: raw.plans ?? {},
    expenses: Array.isArray(raw.expenses) ? raw.expenses.filter((e) => e && e.amount > 0) : [],
    myReviews: Array.isArray(raw.myReviews) ? raw.myReviews : [],
    template: Array.isArray(raw.template) && raw.template.length ? raw.template : base.template,
    mealItems: Array.isArray(raw.mealItems) ? raw.mealItems.filter((i) => i && i.price > 0) : [],
    onboardingStep: raw.onboardingStep ?? (raw.onboarded ? 'done' : undefined),
  };
  return merged.onboarded ? ensureToday(merged) : merged;
}

/* ───────── Context ───────── */

interface Derived {
  today: string;
  plan: DayPlan;
  dayExpenses: Expense[];
  summary: DaySummary;
  /** Günün tek doğruluk kaynağı: kalan, gerçek harcama, planlanan, plan sonrası bakiye (Aşama 7.2.4.1) */
  overview: DayOverview;
  reviews: Review[];
  stats: Map<string, RestaurantStats>;
  weekly: WeeklyPick;
  now: number;
  /** Katalog sürümü (gerçek menüler yüklendikçe artar) */
  catVer: number;
}

interface Ctx extends Derived {
  state: AppState;
  dispatch: (a: Action) => void;
  persistent: boolean;
}

const AppCtx = createContext<Ctx | null>(null);

const SESSION_NOW = Date.now();
/** Örnek (sahte) değerlendirmeler YALNIZ geliştirici test modunda üretilir. */
const SEED_REVIEWS = globalThis.__NEYSEK_DEMO__ === true ? generateAllSeedReviews(RESTAURANTS, SESSION_NOW) : [];

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, hydrate);
  const catVer = useSyncExternalStore(subscribeCatalog, catalogVersion, catalogVersion);

  useEffect(() => {
    storage.save(state);
  }, [state]);

  const derived = useMemo<Derived>(() => {
    const today = dateKey();
    const plan = state.plans[today] ?? { date: today, budget: state.defaultBudget, meals: state.template };
    const dayExpenses = expensesFor(today, state.expenses).sort((a, b) => a.createdAt - b.createdAt);
    const reviews = [...state.myReviews, ...SEED_REVIEWS];
    const now = Date.now();
    const stats = computeStats(RESTAURANTS, reviews, now);
    return {
      today,
      plan,
      dayExpenses,
      summary: summarize(plan, dayExpenses),
      overview: dayOverview(plan, dayExpenses, state.mealItems ?? []),
      reviews,
      stats,
      weekly: pickWeekly(stats),
      now,
      catVer,
    };
  }, [state, catVer]);

  const value: Ctx = { state, dispatch, persistent: storage.isPersistent(), ...derived };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp, AppProvider içinde kullanılmalı');
  return c;
}

export function resetStorage() {
  storage.clear();
}
