/**
 * Tarayıcı içi saklama. localStorage kullanılamıyorsa (bazı cihazlarda yerel HTML açılırken)
 * bellek içi yedeğe düşer ve uygulama bunu kullanıcıya bildirir.
 *
 * Ad alanı: misafir verisi "neysek.prototype.v1"; her hesap kendi anahtarında ("neysek.acct.<kimlik>.v1").
 * Böylece bir hesaptan çıkıp başka hesaba girildiğinde önceki kullanıcının verisi YENİ kullanıcıya görünmez.
 */
import { IS_PRESENTATION } from '../config/mode';

// Sunum derlemesi ayrı ad alanı kullanır: aynı tarayıcıdaki gerçek misafir verisiyle karışmaz
const GUEST_KEY = IS_PRESENTATION ? 'neysek.sunum.v1' : 'neysek.prototype.v1';
const acctKey = (userId: string) => `neysek.acct.${userId}.v1`;

let key = GUEST_KEY;
const memory = new Map<string, string>();
let persistent = true;

function probe(): boolean {
  try {
    const k = '__neysek_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

if (typeof window !== 'undefined') persistent = probe();

export const isPersistent = () => persistent;

/** Etkin ad alanı: null = misafir */
export function setNamespace(userId: string | null): void {
  key = userId ? acctKey(userId) : GUEST_KEY;
}
export const currentNamespace = () => key;

function read(k: string): string | null {
  try {
    return persistent ? window.localStorage.getItem(k) : (memory.get(k) ?? null);
  } catch {
    return memory.get(k) ?? null;
  }
}
function write(k: string, raw: string): void {
  if (persistent) {
    try {
      window.localStorage.setItem(k, raw);
      return;
    } catch {
      persistent = false;
    }
  }
  memory.set(k, raw);
}
function remove(k: string): void {
  memory.delete(k);
  try {
    window.localStorage.removeItem(k);
  } catch {
    /* yok say */
  }
}

export function load<T>(): T | null {
  try {
    const raw = read(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Misafir (cihaz) verisi — hesaba aktarım seçeneği için salt okunur */
export function loadGuest<T>(): T | null {
  try {
    const raw = read(GUEST_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function save<T>(value: T): void {
  write(key, JSON.stringify(value));
}

export function clear(): void {
  remove(key);
}

/** Hesaba özel ek kayıtlar (senkron anlık görüntüsü vb.) — aynı ad alanı önekiyle */
export function loadExtra<T>(suffix: string): T | null {
  try {
    const raw = read(key + '.' + suffix);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
export function saveExtra(suffix: string, value: unknown): void {
  write(key + '.' + suffix, JSON.stringify(value));
}

/** Hesabın bu cihazdaki tüm önbelleğini siler (çıkışta ve hesap silmede) */
export function clearAccount(userId: string): void {
  const base = acctKey(userId);
  remove(base);
  for (const s of ['synced']) remove(base + '.' + s);
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(base)) window.localStorage.removeItem(k);
    }
  } catch {
    /* yok say */
  }
  for (const k of [...memory.keys()]) if (k.startsWith(base)) memory.delete(k);
}
