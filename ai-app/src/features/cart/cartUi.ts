/** M49 · Sepet penceresinin açık/kapalı durumu ve cihazda saklanan küçük tercihler (son platform, bekleyen yönlendirme). */
import { useSyncExternalStore } from 'react';
import { IS_PRESENTATION } from '../../config/mode';
import type { PendingOrder } from './cart';

type View = { cart: boolean; platformFor: string | null };
let view: View = { cart: false, platformFor: null };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const set = (v: Partial<View>) => {
  view = { ...view, ...v };
  emit();
};

export const openCart = () => set({ cart: true, platformFor: null });
export const closeCart = () => set({ cart: false, platformFor: null });
export const openPlatforms = (groupKey: string) => set({ platformFor: groupKey });
export const closePlatforms = () => set({ platformFor: null });
export const useCartView = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => view,
    () => view,
  );

/* Cihazda saklama: hesap verisi değildir (yalnız bu cihazdaki tercih); sunum derlemesi ayrı anahtar kullanır */
const KEY = IS_PRESENTATION ? 'neysek.sunum.sepet.v1' : 'neysek.sepet.v1';
interface Stored {
  lastPlatform?: string | null;
  pending?: PendingOrder | null;
}
let memory: Stored = {};
function read(): Stored {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...(JSON.parse(raw) as Stored) } : memory;
  } catch {
    return memory;
  }
}
function write(patch: Stored) {
  memory = { ...read(), ...patch };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    /* saklama kapalıysa yalnız bellekte kalır */
  }
  emit();
}
export const lastPlatform = () => read().lastPlatform ?? null;
export const rememberPlatform = (id: string) => write({ lastPlatform: id });
export const pendingOrder = () => read().pending ?? null;
export const setPending = (p: PendingOrder | null) => write({ pending: p });
export const markPendingAsked = () => {
  const p = pendingOrder();
  if (p && !p.asked) write({ pending: { ...p, asked: true } });
};
