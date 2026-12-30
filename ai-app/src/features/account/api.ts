/** Hesap uç noktaları (bkz. server/src/account.ts). Tüm çağrılar kendi NEYSEK sunucumuza gider. */
import { call, type SessionPayload } from './session';
import type { Kurus } from '../../lib/money';
import type { DocId, Meal } from '../../domain/types';

export interface ServerProfile {
  displayName: string | null;
  region: string | null;
  budgetPeriod: 'daily' | 'weekly';
  dailyBudget: Kurus | null;
  weeklyBudget: Kurus | null;
  cuisines: string[];
  mealTemplate: Meal[];
  onboardingStep: 'privacy' | 'location' | 'budget' | 'prefs' | 'done';
  onboardedAt: string | null;
  settings: { locationOnDevice?: boolean };
  localImport: 'imported' | 'declined' | null;
  localImportAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface ServerExpense {
  id: string;
  day: string;
  mealKey: string;
  amount: Kurus;
  label: string | null;
  venueRef: string | null;
  dishRef: string | null;
  planItemId?: string | null;
  createdAt?: string;
}
export interface ServerMealItem {
  id: string;
  day: string;
  mealKey: string;
  dishName: string;
  venueName: string;
  venueRef: string | null;
  dishRef: string | null;
  addOn: { name: string; ref: string | null; price: Kurus } | null;
  price: Kurus;
  priceCheckedAt: string | null;
  fee: { label: string; amount: Kurus } | null;
  source: 'assistant' | 'menu' | 'import';
  status?: 'planned' | 'eaten';
  expenseId?: string | null;
  createdAt?: string;
}
export interface ServerDay {
  day: string;
  budget: Kurus;
  meals: Meal[];
}
export interface ServerState {
  profile: ServerProfile | null;
  consents: { document: DocId; version: string; action: 'shown' | 'accepted' | 'granted' | 'revoked'; at: string }[];
  days: ServerDay[];
  expenses: ServerExpense[];
  mealItems: ServerMealItem[];
  favorites: { venues: string[]; dishes: string[] };
  /** Profil yoksa kayıtta yazılan ad (öneri) */
  hint?: { displayName: string | null };
}
export type ProfilePatch = Partial<Pick<ServerProfile, 'displayName' | 'region' | 'budgetPeriod' | 'dailyBudget' | 'weeklyBudget' | 'cuisines' | 'mealTemplate' | 'onboardingStep' | 'settings'>> & { localImport?: 'declined' };

const pub = { auth: false } as const;
export const accountApi = {
  signup: (email: string, password: string, name?: string) =>
    call<SessionPayload | { ok: true; confirmEmail: true }>('/api/auth/signup', { ...pub, body: { email, password, ...(name ? { name } : {}) } }),
  login: (email: string, password: string) => call<SessionPayload>('/api/auth/login', { ...pub, body: { email, password } }),
  verify: (email: string, code: string) => call<SessionPayload>('/api/auth/verify', { ...pub, body: { email, code } }),
  resend: (email: string) => call('/api/auth/resend', { ...pub, body: { email } }),
  forgot: (email: string) => call('/api/auth/forgot', { ...pub, body: { email } }),
  reset: (email: string, code: string, password: string) => call('/api/auth/reset', { ...pub, body: { email, code, password } }),
  logout: (token: string) => call('/api/auth/logout', { body: {}, token }),
  changePassword: (currentPassword: string, newPassword: string) => call('/api/auth/password', { body: { currentPassword, newPassword } }),

  state: () => call<ServerState>('/api/account/state'),
  exportData: () => call<unknown>('/api/account/export'),
  profile: (p: ProfilePatch) => call('/api/account/profile', { body: p }),
  day: (d: ServerDay) => call('/api/account/day', { body: d }),
  expense: (e: ServerExpense) => call('/api/account/expense', { body: e }),
  deleteExpense: (id: string) => call('/api/account/expense/delete', { body: { id } }),
  mealItem: (i: ServerMealItem) => call('/api/account/meal-item', { body: i }),
  deleteMealItem: (id: string) => call('/api/account/meal-item/delete', { body: { id } }),
  mealItemToExpense: (b: { id: string; expenseId: string; amount: Kurus; day: string; mealKey: string; label?: string | null }) =>
    call<{ ok: true; expenseId: string }>('/api/account/meal-item/to-expense', { body: b }),
  favorite: (kind: 'venue' | 'dish', ref: string, on: boolean) => call('/api/account/favorite', { body: { kind, ref, on } }),
  consent: (document: DocId, version: string, action: 'shown' | 'accepted' | 'granted' | 'revoked') =>
    call('/api/account/consent', { body: { document, version, action } }),
  importLocal: (data: unknown) => call<{ ok: true; imported: Record<string, number>; skippedFavorites: number }>('/api/account/import', { body: data }),
  deleteAccount: (password: string) => call('/api/account/delete', { body: { password, confirm: 'HESABIMI SİL' } }),
};
