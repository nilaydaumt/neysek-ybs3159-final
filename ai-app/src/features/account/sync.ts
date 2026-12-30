/**
 * Hesap verisi senkronu — SAF işlevler (ağ yok; birim testli: tests/account-sync.test.ts).
 *
 * İlke: Uygulama durumu (AppState) ekranın tek kaynağıdır. Sunucuya en son başarıyla yazılan kayıtların
 * "anlık görüntüsü" (Snapshot) tutulur. Durum değişince yalnız FARKLAR gönderilir; gönderim başarısız olursa
 * kayıt cihazda kalır ve sonra yeniden denenir (yerel veri ASLA sessizce silinmez).
 * Başka cihazdan gelen değişiklikler açılışta birleştirilir: bu cihazda bekleyen (gönderilmemiş) değişiklik
 * varsa o korunur, yoksa sunucudaki hâli alınır.
 */
import type { AppState, DayPlan, DocId, DocRecord, Expense, MealItem } from '../../domain/types';
import { suggestedMeals } from '../../lib/budget';
import { initialState } from '../../state/store';
import { UUID_RE, toUuid } from '../../lib/ids';
import type { ProfilePatch, ServerDay, ServerExpense, ServerMealItem, ServerState } from './api';

export interface Snapshot {
  profile: string | null;
  days: Record<string, string>;
  expenses: Record<string, string>;
  items: Record<string, string>;
  favV: string[];
  favD: string[];
}
export const emptySnapshot = (): Snapshot => ({ profile: null, days: {}, expenses: {}, items: {}, favV: [], favD: [] });

const VENUE_RE = /^[a-z0-9:_-]{1,120}$/;
const DISH_RE = /^[A-Za-z0-9:_.-]{1,160}$/;
const MEAL_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const ref = (v: string | null | undefined, re: RegExp) => (v && re.test(v) ? v : null);
const clip = (s: string | null | undefined, n: number) => {
  const t = (s ?? '').replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '').trim();
  return t ? t.slice(0, n) : null;
};
const J = (x: unknown) => JSON.stringify(x);

/* ───────── Yerel → sunucu kayıtları ───────── */
export function profileOf(s: AppState): ProfilePatch {
  const name = clip(s.session?.name, 30);
  return {
    displayName: name && name.length >= 2 ? name : null,
    region: s.region && /^[a-z0-9-]{1,40}$/.test(s.region) ? s.region : null,
    budgetPeriod: s.budgetPeriod ?? 'daily',
    dailyBudget: s.defaultBudget >= 100 ? s.defaultBudget : null,
    weeklyBudget: s.budgetPeriod === 'weekly' && s.weeklyBudget && s.weeklyBudget >= 700 ? s.weeklyBudget : null,
    cuisines: [...s.prefs.cuisines],
    mealTemplate: s.template.filter((m) => MEAL_ID_RE.test(m.id)).slice(0, 12).map((m) => ({ id: m.id, name: clip(m.name, 40) ?? 'Öğün', kind: m.kind, planned: Math.max(0, Math.round(m.planned)) })),
    onboardingStep: s.onboardingStep ?? (s.onboarded ? 'done' : 'privacy'),
    settings: { locationOnDevice: !!s.locationOnDevice },
  };
}
export const dayOf = (p: DayPlan): ServerDay => ({
  day: p.date,
  budget: Math.max(0, Math.round(p.budget)),
  meals: p.meals.filter((m) => MEAL_ID_RE.test(m.id)).slice(0, 12).map((m) => ({ id: m.id, name: clip(m.name, 40) ?? 'Öğün', kind: m.kind, planned: Math.max(0, Math.round(m.planned)) })),
});
export const expenseOf = (e: Expense): ServerExpense => ({
  id: e.id,
  day: e.date,
  mealKey: MEAL_ID_RE.test(e.mealId) ? e.mealId : 'custom',
  amount: e.amount,
  label: clip(e.label, 120),
  venueRef: ref(e.restaurantId, VENUE_RE),
  dishRef: ref(e.dishId, DISH_RE),
});
export const itemOf = (i: MealItem): ServerMealItem => ({
  id: i.id,
  day: i.date,
  mealKey: MEAL_ID_RE.test(i.mealId) ? i.mealId : 'custom',
  dishName: clip(i.dishName, 120) ?? 'Yemek',
  venueName: clip(i.venueName, 120) ?? 'İşletme',
  venueRef: ref(i.venueId, VENUE_RE),
  dishRef: ref(i.dishId, DISH_RE),
  addOn: i.addOn ? { name: clip(i.addOn.name, 120) ?? 'Ek ürün', ref: ref(i.addOn.dishId, DISH_RE), price: i.addOn.price } : null,
  price: i.price,
  priceCheckedAt: i.priceDate && /^\d{4}-\d{2}-\d{2}$/.test(i.priceDate) ? i.priceDate : null,
  fee: i.fee ? { label: clip(i.fee.label, 60) ?? 'Ek ücret', amount: i.fee.amount } : null,
  source: i.source,
});
/** Anlık görüntüde öğün kalemi: kalem verisi + durum (durum ayrı işlemle değişir) */
const itemKey = (i: MealItem) => J({ ...itemOf(i), status: i.status, expenseId: i.expenseId ?? null });

export interface Records {
  profile: string;
  days: Record<string, string>;
  expenses: Record<string, string>;
  items: Record<string, string>;
  favV: string[];
  favD: string[];
}
export function recordsOf(s: AppState): Records {
  const days: Record<string, string> = {};
  for (const p of Object.values(s.plans)) days[p.date] = J(dayOf(p));
  const expenses: Record<string, string> = {};
  for (const e of s.expenses) if (UUID_RE.test(e.id)) expenses[e.id] = J(expenseOf(e));
  const items: Record<string, string> = {};
  for (const i of s.mealItems ?? []) if (UUID_RE.test(i.id)) items[i.id] = itemKey(i);
  return {
    profile: J(profileOf(s)),
    days,
    expenses,
    items,
    favV: s.favorites.restaurants.filter((x) => VENUE_RE.test(x)).sort(),
    favD: s.favorites.dishes.filter((x) => DISH_RE.test(x)).sort(),
  };
}
export const snapshotOf = (r: Records): Snapshot => ({ ...r, days: { ...r.days }, expenses: { ...r.expenses }, items: { ...r.items } });

/* ───────── Gönderilecek farklar ───────── */
export type Op =
  | { kind: 'profile'; key: 'profile'; payload: ProfilePatch; snap: string }
  | { kind: 'day'; key: string; payload: ServerDay; snap: string }
  | { kind: 'item'; key: string; payload: ServerMealItem; snap: string }
  | { kind: 'item-eaten'; key: string; payload: { id: string; expenseId: string; amount: number; day: string; mealKey: string; label: string | null }; snap: string; expenseSnap: string }
  | { kind: 'expense'; key: string; payload: ServerExpense; snap: string }
  | { kind: 'expense-del'; key: string }
  | { kind: 'item-del'; key: string }
  | { kind: 'fav'; key: string; payload: { kind: 'venue' | 'dish'; ref: string; on: boolean } };

/** Sıra önemlidir: profil → günler → kalemler → kalem→harcama dönüşümü → harcamalar → silmeler → favoriler */
export function diff(s: AppState, snap: Snapshot): Op[] {
  const r = recordsOf(s);
  const ops: Op[] = [];
  if (r.profile !== snap.profile) ops.push({ kind: 'profile', key: 'profile', payload: profileOf(s), snap: r.profile });
  for (const p of Object.values(s.plans)) {
    const k = r.days[p.date];
    if (k && k !== snap.days[p.date]) ops.push({ kind: 'day', key: p.date, payload: dayOf(p), snap: k });
  }
  const viaRpc = new Set<string>();
  const items = (s.mealItems ?? []).filter((i) => r.items[i.id]);
  for (const i of items) {
    const prev = snap.items[i.id] ? (JSON.parse(snap.items[i.id]) as { status: string } & ServerMealItem) : null;
    const plannedKey = J({ ...itemOf(i), status: 'planned', expenseId: null });
    const dataChanged = !prev || J({ ...prev, status: 'planned', expenseId: null }) !== plannedKey;
    if (dataChanged) ops.push({ kind: 'item', key: i.id, payload: itemOf(i), snap: plannedKey });
    if (i.status === 'eaten' && i.expenseId && (!prev || prev.status !== 'eaten')) {
      const e = s.expenses.find((x) => x.id === i.expenseId);
      if (e && r.expenses[e.id] && !snap.expenses[e.id]) {
        viaRpc.add(e.id);
        ops.push({ kind: 'item-eaten', key: i.id, payload: { id: i.id, expenseId: e.id, amount: e.amount, day: e.date, mealKey: expenseOf(e).mealKey, label: expenseOf(e).label }, snap: r.items[i.id], expenseSnap: r.expenses[e.id] });
      }
    }
  }
  for (const e of s.expenses) {
    const k = r.expenses[e.id];
    if (k && !viaRpc.has(e.id) && k !== snap.expenses[e.id]) ops.push({ kind: 'expense', key: e.id, payload: expenseOf(e), snap: k });
  }
  for (const id of Object.keys(snap.expenses)) if (!r.expenses[id]) ops.push({ kind: 'expense-del', key: id });
  for (const id of Object.keys(snap.items)) if (!r.items[id]) ops.push({ kind: 'item-del', key: id });
  const fav = (list: string[], prev: string[], kind: 'venue' | 'dish') => {
    for (const x of list) if (!prev.includes(x)) ops.push({ kind: 'fav', key: kind + ':' + x, payload: { kind, ref: x, on: true } });
    for (const x of prev) if (!list.includes(x)) ops.push({ kind: 'fav', key: kind + ':' + x, payload: { kind, ref: x, on: false } });
  };
  fav(r.favV, snap.favV, 'venue');
  fav(r.favD, snap.favD, 'dish');
  return ops;
}

/** Başarılı işlemi anlık görüntüye işler (değiştirilmiş kopya döner) */
export function applyOp(snap: Snapshot, op: Op): Snapshot {
  const n: Snapshot = { ...snap, days: { ...snap.days }, expenses: { ...snap.expenses }, items: { ...snap.items }, favV: [...snap.favV], favD: [...snap.favD] };
  switch (op.kind) {
    case 'profile':
      n.profile = op.snap;
      break;
    case 'day':
      n.days[op.key] = op.snap;
      break;
    case 'item':
      n.items[op.key] = op.snap;
      break;
    case 'item-eaten':
      n.items[op.key] = op.snap;
      n.expenses[op.payload.expenseId] = op.expenseSnap;
      break;
    case 'expense':
      n.expenses[op.key] = op.snap;
      break;
    case 'expense-del':
      delete n.expenses[op.key];
      // bağlı kalem veritabanında yeniden "planlandı" olur
      for (const [id, v] of Object.entries(n.items)) {
        const o = JSON.parse(v) as { expenseId: string | null };
        if (o.expenseId === op.key) n.items[id] = J({ ...o, status: 'planned', expenseId: null });
      }
      break;
    case 'item-del':
      delete n.items[op.key];
      break;
    case 'fav': {
      const list = op.payload.kind === 'venue' ? n.favV : n.favD;
      const i = list.indexOf(op.payload.ref);
      if (op.payload.on && i < 0) list.push(op.payload.ref);
      if (!op.payload.on && i >= 0) list.splice(i, 1);
      list.sort();
      break;
    }
  }
  return n;
}

/* ───────── Sunucu → yerel ───────── */
const ms = (iso: string | undefined, fallback: number) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? t : fallback;
};

export function latestDocs(consents: ServerState['consents']): Partial<Record<DocId, DocRecord>> {
  const out: Partial<Record<DocId, DocRecord>> = {};
  for (const c of [...consents].sort((a, b) => b.at.localeCompare(a.at))) if (!out[c.document]) out[c.document] = { version: c.version, action: c.action, at: c.at };
  return out;
}

export function fromServer(server: ServerState, user: { id: string; email: string }, cached: AppState | null): AppState {
  const base = cached ?? initialState();
  const p = server.profile;
  const fallbackName = (() => {
    const w = user.email.split('@')[0].replace(/[._\-\d]+/g, ' ').trim().split(' ')[0] ?? '';
    return w ? w.charAt(0).toLocaleUpperCase('tr') + w.slice(1, 30) : 'Kullanıcı';
  })();
  const defaultBudget = p?.dailyBudget ?? base.defaultBudget;
  const step = p?.onboardingStep ?? 'privacy';
  const plans: Record<string, DayPlan> = {};
  for (const d of server.days) plans[d.day] = { date: d.day, budget: d.budget, meals: d.meals.map((m) => ({ ...m })) };
  const now = Date.now();
  return {
    ...base,
    version: 1,
    session: { mode: 'account', name: p?.displayName ?? server.hint?.displayName ?? (base.session?.mode === 'account' ? base.session.name : fallbackName), userId: user.id, email: user.email },
    prefs: { cuisines: (p?.cuisines ?? []) as AppState['prefs']['cuisines'], avoid: base.prefs.avoid, ...(base.prefs.dislike?.length ? { dislike: base.prefs.dislike } : {}) },
    defaultBudget,
    template: p?.mealTemplate?.length ? p.mealTemplate.map((m) => ({ ...m })) : suggestedMeals(defaultBudget),
    plans,
    expenses: server.expenses.map((e) => ({
      id: e.id, date: e.day, mealId: e.mealKey, amount: e.amount, label: e.label ?? undefined, restaurantId: e.venueRef ?? undefined, dishId: e.dishRef ?? undefined, createdAt: ms(e.createdAt, now),
    })),
    mealItems: server.mealItems.map((i) => ({
      id: i.id, date: i.day, mealId: i.mealKey, dishId: i.dishRef, venueId: i.venueRef, dishName: i.dishName, venueName: i.venueName, price: i.price, priceDate: i.priceCheckedAt,
      addOn: i.addOn ? { dishId: i.addOn.ref, name: i.addOn.name, price: i.addOn.price } : null, fee: i.fee, source: i.source, status: i.status ?? 'planned', expenseId: i.expenseId ?? null, createdAt: ms(i.createdAt, now),
    })),
    favorites: { restaurants: [...server.favorites.venues], dishes: [...server.favorites.dishes] },
    myReviews: [],
    onboardingStep: step,
    onboarded: step === 'done',
    budgetPeriod: p?.budgetPeriod ?? 'daily',
    weeklyBudget: p?.weeklyBudget ?? null,
    region: p?.region ?? null,
    locationOnDevice: !!p?.settings?.locationOnDevice,
    docs: latestDocs(server.consents),
    localImport: p?.localImport ?? null,
  };
}

/**
 * Açılışta birleştirme. snap = bu cihazın en son bildiği sunucu hâli (yoksa ilk giriş).
 * Dönen snapshot SUNUCUNUN gerçek hâlidir; bekleyen yerel değişiklikler ardından diff() ile gönderilir.
 */
export function mergePull(local: AppState | null, snap: Snapshot | null, server: ServerState, user: { id: string; email: string }): { state: AppState; snapshot: Snapshot } {
  const remote = fromServer(server, user, local);
  const snapshot = snapshotOf(recordsOf(remote));
  if (!local || !snap || local.session?.userId !== user.id) return { state: remote, snapshot };
  const lr = recordsOf(local);
  const out: AppState = { ...remote };

  if (lr.profile !== snap.profile) {
    // Bu cihazda gönderilmemiş profil değişikliği var → yerel değerler korunur
    Object.assign(out, {
      session: { ...remote.session!, name: local.session?.name ?? remote.session!.name },
      prefs: { cuisines: local.prefs.cuisines, avoid: local.prefs.avoid, ...(local.prefs.dislike?.length ? { dislike: local.prefs.dislike } : {}) },
      defaultBudget: local.defaultBudget, template: local.template, onboardingStep: local.onboardingStep, onboarded: local.onboarded,
      budgetPeriod: local.budgetPeriod, weeklyBudget: local.weeklyBudget, region: local.region, locationOnDevice: local.locationOnDevice,
    });
  }
  const pick = <T extends { id: string }>(remoteList: T[], localList: T[], lrec: Record<string, string>, srec: Record<string, string>) => {
    const map = new Map(remoteList.map((x) => [x.id, x]));
    for (const x of localList) if (lrec[x.id] && lrec[x.id] !== srec[x.id]) map.set(x.id, x); // yerelde yeni ya da değişmiş
    for (const id of Object.keys(srec)) if (!lrec[id]) map.delete(id); // yerelde silinmiş (gönderilecek)
    return [...map.values()];
  };
  out.expenses = pick(remote.expenses, local.expenses, lr.expenses, snap.expenses);
  out.mealItems = pick(remote.mealItems ?? [], local.mealItems ?? [], lr.items, snap.items);
  const plans = { ...remote.plans };
  for (const p of Object.values(local.plans)) if (lr.days[p.date] !== snap.days[p.date]) plans[p.date] = p;
  out.plans = plans;
  const favs = (remoteList: string[], loc: string[], prev: string[]) => {
    const set = new Set(remoteList);
    for (const x of loc) if (!prev.includes(x)) set.add(x);
    for (const x of prev) if (!loc.includes(x)) set.delete(x);
    return [...set];
  };
  out.favorites = { restaurants: favs(remote.favorites.restaurants, lr.favV, snap.favV), dishes: favs(remote.favorites.dishes, lr.favD, snap.favD) };
  return { state: out, snapshot };
}

/* ───────── Misafir (cihaz) verisinin hesaba aktarımı ───────── */
export function hasGuestData(g: AppState | null): boolean {
  if (!g) return false;
  return g.expenses.length > 0 || (g.mealItems?.length ?? 0) > 0 || g.favorites.restaurants.length + g.favorites.dishes.length > 0 || (g.onboarded && Object.keys(g.plans).length > 0);
}

/**
 * Aktarım gövdesi: yerel kimlikler HESABA ÖZGÜ kararlı UUID'ye çevrilir. Aynı hesap tekrar aktarırsa çoğalma olmaz;
 * aynı cihazdan başka bir hesap aktarırsa kimlikler çakışmaz (bir hesabın kaydı diğerininkini engellemez).
 */
export function importPayload(g: AppState, userId: string) {
  const id = (local: string) => toUuid(`${userId}:${local}`);
  const ex = g.expenses.filter((e) => e.amount > 0).slice(-2000).map((e) => expenseOf({ ...e, id: id(e.id) }));
  const items = (g.mealItems ?? []).slice(-500).map((i) => ({ ...itemOf({ ...i, id: id(i.id) }), source: 'import' as const, expenseId: i.expenseId ? id(i.expenseId) : null }));
  const days = Object.values(g.plans).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 120).map(dayOf);
  const prof = profileOf(g);
  return {
    consent: true as const,
    profile: { cuisines: prof.cuisines, dailyBudget: prof.dailyBudget, mealTemplate: prof.mealTemplate, budgetPeriod: prof.budgetPeriod, ...(prof.weeklyBudget ? { weeklyBudget: prof.weeklyBudget } : {}) },
    expenses: ex,
    days,
    mealItems: items,
    favorites: [
      ...g.favorites.restaurants.filter((x) => VENUE_RE.test(x)).map((x) => ({ kind: 'venue' as const, ref: x })),
      ...g.favorites.dishes.filter((x) => DISH_RE.test(x)).map((x) => ({ kind: 'dish' as const, ref: x })),
    ].slice(0, 200),
  };
}
