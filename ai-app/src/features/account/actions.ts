/**
 * Hesaba giriş/çıkış ve senkron motoru.
 * Giriş: oturum başlar → yerel önbellek bu HESABIN ad alanına geçer → sunucu verisi birleştirilir.
 * Çıkış: sunucu oturumu kapatılır → jetonlar ve bu hesabın cihazdaki önbelleği silinir → misafir ad alanına dönülür.
 */
import { useSyncExternalStore } from 'react';
import type { AppState } from '../../domain/types';
import * as storage from '../../lib/storage';
import { hydrateFrom, type Action } from '../../state/store';
import { accountApi, type ServerState } from './api';
import { accessToken, AccountError, endSession, startSession, storedAccount, type SessionPayload } from './session';
import { applyOp, diff, emptySnapshot, mergePull, type Op, type Snapshot } from './sync';

type Dispatch = (a: Action) => void;

/* ───────── Senkron durumu (arayüzdeki küçük bildirim için) ───────── */
export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error';
let status: SyncStatus = 'idle';
let pendingCount = 0;
const subs = new Set<() => void>();
const setStatus = (s: SyncStatus, pending = pendingCount) => {
  if (s === status && pending === pendingCount) return;
  status = s;
  pendingCount = pending;
  subs.forEach((f) => f());
};
let snapCache: { status: SyncStatus; pendingCount: number } = { status, pendingCount };
export function useSyncStatus() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => {
      if (snapCache.status !== status || snapCache.pendingCount !== pendingCount) snapCache = { status, pendingCount };
      return snapCache;
    },
  );
}

export const loadSnapshot = (): Snapshot => storage.loadExtra<Snapshot>('synced') ?? emptySnapshot();
const saveSnapshot = (s: Snapshot) => storage.saveExtra('synced', s);

/** Giriş başarılı → hesap verisini yükle ve uygulama durumunu değiştir */
export async function enterAccount(p: SessionPayload, dispatch: Dispatch): Promise<AppState> {
  startSession(p);
  const user = { id: p.user.id, email: p.user.email ?? '' };
  storage.setNamespace(user.id);
  const cachedRaw = storage.load<AppState>();
  const cached = cachedRaw ? hydrateFrom(cachedRaw) : null;
  let server: ServerState;
  try {
    server = await accountApi.state();
  } catch (e) {
    // Sunucu verisi alınamadıysa oturumu yarım bırakma: tamamen geri al
    endSession();
    storage.setNamespace(null);
    throw e;
  }
  const { state, snapshot } = mergePull(cached, cachedRaw ? storage.loadExtra<Snapshot>('synced') : null, server, user);
  saveSnapshot(snapshot);
  const next = hydrateFrom(state);
  dispatch({ type: 'REPLACE', state: next });
  return next;
}

/** Açılışta: kayıtlı oturum varsa sunucudan güncelle (çevrimdışıysa önbellekle devam) */
export async function refreshAccount(current: AppState, dispatch: Dispatch): Promise<'ok' | 'offline' | 'expired' | 'none'> {
  const acct = storedAccount();
  if (!acct || current.session?.userId !== acct.userId) return 'none';
  try {
    const server = await accountApi.state();
    const { state, snapshot } = mergePull(current, loadSnapshot(), server, { id: acct.userId, email: acct.email });
    saveSnapshot(snapshot);
    dispatch({ type: 'REPLACE', state: hydrateFrom(state) });
    return 'ok';
  } catch (e) {
    if (e instanceof AccountError && e.status === 401) return 'expired';
    setStatus('offline');
    return 'offline';
  }
}

/**
 * Çıkış: önce bekleyen değişiklikler göndermeyi dener; gönderilemeyen varsa çağıran kullanıcıyı uyarır
 * (force=true ile yine de çıkılır). Önbellek silinir ki bir sonraki kullanıcı bu veriyi göremesin.
 */
export async function leaveAccount(
  current: AppState,
  dispatch: Dispatch,
  opts: { force?: boolean; skipServer?: boolean; keepIfPending?: boolean } = {},
): Promise<{ ok: boolean; pending: number; kept?: number }> {
  const userId = current.session?.userId;
  if (!opts.force && !opts.skipServer) {
    const left = await flush(current);
    if (left > 0) return { ok: false, pending: left };
  }
  if (!opts.skipServer) {
    const token = await accessToken().catch(() => null);
    if (token) await accountApi.logout(token).catch(() => undefined);
  }
  // Oturum süresi dolduysa ve gönderilmemiş değişiklik varsa önbellek SİLİNMEZ: aynı hesapla yeniden girişte gönderilir.
  const kept = opts.keepIfPending && current.session?.mode === 'account' ? diff(current, loadSnapshot()).length : 0;
  endSession();
  if (userId && kept === 0) storage.clearAccount(userId);
  storage.setNamespace(null);
  const guest = hydrateFrom(storage.load<AppState>());
  dispatch({ type: 'REPLACE', state: { ...guest, session: null } });
  setStatus('idle', 0);
  return { ok: true, pending: 0, kept };
}

/* ───────── Senkron motoru ───────── */
let running: Promise<number> | null = null;
let again = false;
let latest: AppState | null = null;

async function runOp(op: Op): Promise<void> {
  switch (op.kind) {
    case 'profile':
      return accountApi.profile(op.payload);
    case 'day':
      return accountApi.day(op.payload);
    case 'item':
      return accountApi.mealItem(op.payload);
    case 'item-eaten':
      await accountApi.mealItemToExpense(op.payload);
      return;
    case 'expense':
      return accountApi.expense(op.payload);
    case 'expense-del':
      return accountApi.deleteExpense(op.key);
    case 'item-del':
      return accountApi.deleteMealItem(op.key);
    case 'fav':
      try {
        await accountApi.favorite(op.payload.kind, op.payload.ref, op.payload.on);
      } catch (e) {
        // Listeden kalkmış işletme/ürün: favori sunucuya yazılamaz; yerel kayıt korunur, tekrar denenmez
        if (!(e instanceof AccountError && e.status === 404)) throw e;
      }
      return;
  }
}

/** Bekleyen farkları sırayla gönderir. Dönen değer: gönderilemeyen işlem sayısı. */
export function flush(state: AppState): Promise<number> {
  latest = state;
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let left = 0;
    do {
      again = false;
      const s = latest!;
      if (s.session?.mode !== 'account' || !storedAccount()) return 0;
      let snap = loadSnapshot();
      const ops = diff(s, snap);
      left = ops.length;
      if (!ops.length) {
        setStatus('idle', 0);
        continue;
      }
      setStatus('syncing', ops.length);
      for (const op of ops) {
        try {
          await runOp(op);
          snap = applyOp(snap, op);
          saveSnapshot(snap);
          left--;
        } catch (e) {
          const err = e instanceof AccountError ? e : new AccountError(500, null);
          if (err.status === 401) {
            setStatus('error', left);
            return left;
          }
          if (err.status === 0 || err.status >= 500 || err.status === 429) {
            setStatus('offline', left); // kayıt cihazda bekler; sonra yeniden denenir
            return left;
          }
          // Sunucu kaydı reddetti (geçersiz veri): diğer kayıtlar engellenmesin; bu kayıt yerelde kalır
          setStatus('error', left);
        }
      }
      if (left === 0) setStatus('idle', 0);
    } while (again);
    return left;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Kayıtlı oturum var ama bu cihazda önbellek yoksa (ör. önbellek silinmiş) sunucudan yükle */
export async function resumeFromStored(dispatch: Dispatch): Promise<'ok' | 'offline' | 'expired' | 'none'> {
  const acct = storedAccount();
  if (!acct) return 'none';
  storage.setNamespace(acct.userId);
  try {
    const server = await accountApi.state();
    const { state, snapshot } = mergePull(null, null, server, { id: acct.userId, email: acct.email });
    saveSnapshot(snapshot);
    dispatch({ type: 'REPLACE', state: hydrateFrom(state) });
    return 'ok';
  } catch (e) {
    if (e instanceof AccountError && e.status === 401) return 'expired';
    storage.setNamespace(null);
    return 'offline';
  }
}
