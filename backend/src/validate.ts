/**
 * Kullanıcı verisi doğrulaması (sunucu tarafı). Veritabanındaki CHECK kısıtları son savunma hattıdır;
 * burada aynı kurallar önceden uygulanır, böylece geçersiz veri Supabase'e hiç gitmez.
 * Hatalı alan → HttpError(400, 'invalid_input'). Hata mesajı girilen değeri içermez.
 */
import { HttpError } from './auth.ts';

const bad = (): never => {
  throw new HttpError(400, 'invalid_input');
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
// Kontrol karakterleri ve görünmez yön işaretleri (metin sahteciliği) kabul edilmez
const CTRL_RE = /[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/;

export const MEAL_KINDS = ['breakfast', 'lunch', 'dinner', 'coffee', 'snack', 'reserve', 'custom'] as const;
export const CUISINES = ['turkish', 'world', 'fastfood', 'vegetarian', 'chicken', 'meat', 'economic', 'homestyle', 'soup', 'cafe'] as const;
export const DOCUMENTS = ['aydinlatma', 'gizlilik', 'kullanim_kosullari', 'acik_riza_yapay_zeka'] as const;
export const ONBOARDING_STEPS = ['privacy', 'location', 'budget', 'prefs', 'done'] as const;
export const MAX_KURUS = 10_000_000; // 100.000 TL

export function uuid(v: unknown): string {
  return typeof v === 'string' && UUID_RE.test(v) ? v : bad();
}

export function day(v: unknown): string {
  const m = typeof v === 'string' ? DAY_RE.exec(v) : null;
  if (!m) return bad();
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return bad();
  const s = v as string;
  if (s < '2024-01-01') return bad();
  return s;
}

export function kurus(v: unknown, min = 1, max = MAX_KURUS): number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : bad();
}

export function text(v: unknown, min: number, max: number): string {
  if (typeof v !== 'string') return bad();
  const t = v.normalize('NFC').trim();
  if (t.length < min || t.length > max || CTRL_RE.test(t)) return bad();
  return t;
}

export function optText(v: unknown, max: number): string | null {
  if (v === undefined || v === null || v === '') return null;
  return text(v, 1, max);
}

export function oneOf<T extends string>(v: unknown, list: readonly T[]): T {
  return typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : bad();
}

/** Şube kimliği (ör. bnd-callia-…) */
export function venueRef(v: unknown): string | null {
  if (v === undefined || v === null || v === '') return null;
  return typeof v === 'string' && /^[a-z0-9:_-]{1,120}$/.test(v) ? v : bad();
}

/** Ürün kimliği (ör. sube-slug__urun-slug ya da sube-slug__<uuid>) */
export function dishRef(v: unknown): string | null {
  if (v === undefined || v === null || v === '') return null;
  return typeof v === 'string' && /^[A-Za-z0-9:_.-]{1,160}$/.test(v) ? v : bad();
}

export interface MealRow {
  id: string;
  name: string;
  kind: (typeof MEAL_KINDS)[number];
  planned: number;
}

export function meals(v: unknown): MealRow[] {
  if (!Array.isArray(v) || v.length > 12) return bad();
  return v.map((m) => {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return bad();
    const o = m as Record<string, unknown>;
    if (typeof o.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(o.id)) return bad();
    return { id: o.id, name: text(o.name, 1, 40), kind: oneOf(o.kind, MEAL_KINDS), planned: kurus(o.planned, 0) };
  });
}

export function mealKey(v: unknown): string {
  return typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : bad();
}

export function cuisines(v: unknown): string[] {
  if (!Array.isArray(v) || v.length > CUISINES.length) return bad();
  return [...new Set(v.map((c) => oneOf(c, CUISINES)))];
}

/** Uygulama ayarları: yalnız bilinen anahtarlar (beyaz liste) */
export function settings(v: unknown): Record<string, boolean> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return bad();
  const o = v as Record<string, unknown>;
  const out: Record<string, boolean> = {};
  for (const [k, val] of Object.entries(o)) {
    if (k !== 'locationOnDevice' || typeof val !== 'boolean') return bad();
    out[k] = val;
  }
  return out;
}

export function region(v: unknown): string | null {
  if (v === undefined || v === null || v === '') return null;
  return typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v) ? v : bad();
}

export function docVersion(v: unknown): string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(\.\d{1,3})?$/.test(v) ? v : bad();
}

/** Şifre: 8–72 karakter (bcrypt sınırı), yalnız boşluk olamaz; harf, rakam ve simgeden en az ikisi */
export function newPassword(v: unknown): string {
  if (typeof v !== 'string' || v.length < 8 || v.length > 72 || !v.trim()) throw new HttpError(400, 'weak_password');
  const classes = [/\p{L}/u, /\d/, /[^\p{L}\d\s]/u].filter((r) => r.test(v)).length;
  if (classes < 2) throw new HttpError(400, 'weak_password');
  return v;
}

export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
export function email(v: unknown): string {
  if (typeof v !== 'string') return bad();
  const e = v.trim().toLowerCase();
  return e.length <= 320 && EMAIL_RE.test(e) ? e : bad();
}
