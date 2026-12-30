/**
 * Gemini kota koruması (sunucu tarafı).
 *
 * - Google'ın ücretsiz kotası PROJE başınadır; günlük sayaç Pasifik saatiyle gece yarısı sıfırlanır. Biz kendi genel
 *   sınırımızı (GEMINI_MAX_PER_DAY) daha aşağıda tutarız.
 * - Kullanıcı başına günlük sınır (AI_USER_DAILY_LIMIT, varsayılan 10) Türkiye saatiyle gece yarısı yenilenir.
 *   Kullanıcı hesapları gelene kadar "kullanıcı" = istemci anahtarı (IP); dosyaya ham IP değil, tuzlu özet yazılır.
 * - Sayaçlar ve 429 sonrası bekleme süresi DOSYADA kalıcıdır (server/.cache/assistant-quota.json): sunucu yeniden
 *   başlatılınca SIFIRLANMAZ. Dosya bozuksa/okunamazsa sıfırdan başlanır ve günlüğe yazılır.
 * - 429 geldiğinde bekleme süresi boyunca Gemini'ye HİÇ istek atılmaz (otomatik yeniden deneme yok; ücretli modele geçiş yok).
 */
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export type QuotaBlock = 'local_minute' | 'local_day' | 'user_day' | 'cooldown_minute' | 'cooldown_day' | 'cooldown_key' | 'cooldown_error';

/** Verilen saat diliminde gün anahtarı (YYYY-MM-DD) ve o dilimde bir sonraki gece yarısına kalan ms */
export function zonedDay(t: number, timeZone: string): { key: string; msToMidnight: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(t));
  const g = (k: string) => Number(parts.find((p) => p.type === k)?.value ?? 0);
  const key = `${g('year')}-${String(g('month')).padStart(2, '0')}-${String(g('day')).padStart(2, '0')}`;
  const elapsed = ((g('hour') * 60 + g('minute')) * 60 + g('second')) * 1000;
  return { key, msToMidnight: 86_400_000 - elapsed };
}
export const pacificDay = (t: number) => zonedDay(t, 'America/Los_Angeles');
export const istanbulDay = (t: number) => zonedDay(t, 'Europe/Istanbul');

interface Persisted {
  v: 1;
  salt: string;
  day: { key: string; count: number };
  user: { key: string; counts: Record<string, number> };
  cooldown: { until: number; why: QuotaBlock } | null;
}

export interface QuotaOptions {
  perMinute: number;
  perDay: number;
  perUserPerDay: number;
  /** Kalıcı durum dosyası; null = yalnız bellek */
  file?: string | null;
  now?: () => number;
  log?: (l: string) => void;
}

export function createQuota(opts: QuotaOptions) {
  const now = opts.now ?? Date.now;
  const log = opts.log ?? (() => {});
  const file = opts.file ?? null;
  let minute: number[] = [];
  let st: Persisted = { v: 1, salt: randomBytes(16).toString('hex'), day: { key: '', count: 0 }, user: { key: '', counts: {} }, cooldown: null };

  if (file) {
    try {
      const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<Persisted>;
      const okNum = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
      if (
        raw?.v === 1 &&
        typeof raw.salt === 'string' &&
        raw.day && typeof raw.day.key === 'string' && okNum(raw.day.count) &&
        raw.user && typeof raw.user.key === 'string' && raw.user.counts && typeof raw.user.counts === 'object' &&
        Object.values(raw.user.counts).every(okNum)
      ) {
        st = {
          v: 1,
          salt: raw.salt,
          day: raw.day,
          user: raw.user as Persisted['user'],
          cooldown: raw.cooldown && okNum(raw.cooldown.until) && typeof raw.cooldown.why === 'string' ? raw.cooldown : null,
        };
      } else log('[assistant] kota dosyası geçersiz; sayaçlar sıfırdan başlıyor');
    } catch (e) {
      if ((e as NodeJS.ErrnoException)?.code !== 'ENOENT') log('[assistant] kota dosyası okunamadı; sayaçlar sıfırdan başlıyor');
    }
  }

  let warned = false;
  const save = () => {
    if (!file) return;
    try {
      mkdirSync(dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify(st));
      renameSync(tmp, file); // yarım yazılmış dosya kalmaz
    } catch {
      if (!warned) log('[assistant] kota dosyasına yazılamadı; sayaçlar yalnız bellekte');
      warned = true;
    }
  };
  const userId = (clientKey: string) => createHash('sha256').update(st.salt + '\n' + clientKey).digest('hex').slice(0, 24);
  const roll = (t: number) => {
    const pd = pacificDay(t);
    if (st.day.key !== pd.key) st.day = { key: pd.key, count: 0 };
    const ud = istanbulDay(t);
    if (st.user.key !== ud.key) st.user = { key: ud.key, counts: {} }; // eski günün kayıtları atılır
    return { pd, ud };
  };

  return {
    /** İstek atılabilir mi? Atılabiliyorsa genel ve kullanıcı sayaçlarını artırır ve dosyaya yazar. */
    take(clientKey: string): { ok: true } | { ok: false; why: QuotaBlock; retryAfterSec: number } {
      const t = now();
      if (st.cooldown && t < st.cooldown.until) return { ok: false, why: st.cooldown.why, retryAfterSec: Math.ceil((st.cooldown.until - t) / 1000) };
      if (st.cooldown) {
        st.cooldown = null;
        save();
      }
      const { pd, ud } = roll(t);
      const uid = userId(clientKey);
      if ((st.user.counts[uid] ?? 0) >= opts.perUserPerDay) return { ok: false, why: 'user_day', retryAfterSec: Math.ceil(ud.msToMidnight / 1000) };
      if (st.day.count >= opts.perDay) return { ok: false, why: 'local_day', retryAfterSec: Math.ceil(pd.msToMidnight / 1000) };
      minute = minute.filter((x) => t - x < 60_000);
      if (minute.length >= opts.perMinute) return { ok: false, why: 'local_minute', retryAfterSec: Math.max(1, Math.ceil((minute[0] + 60_000 - t) / 1000)) };
      minute.push(t);
      st.day.count++;
      st.user.counts[uid] = (st.user.counts[uid] ?? 0) + 1;
      save();
      return { ok: true };
    },
    /** Google 429 / geçersiz anahtar / tekrarlayan hata sonrası bekleme (kalıcı) */
    pause(why: 'cooldown_minute' | 'cooldown_day' | 'cooldown_key' | 'cooldown_error', retryAfterSec?: number) {
      const t = now();
      const ms =
        why === 'cooldown_day'
          ? pacificDay(t).msToMidnight
          : why === 'cooldown_key'
            ? 10 * 60_000
            : why === 'cooldown_error'
              ? 30_000
              : Math.min(Math.max((retryAfterSec ?? 60) * 1000, 10_000), 10 * 60_000);
      st.cooldown = { until: t + ms, why };
      save();
    },
    status(clientKey?: string) {
      const t = now();
      roll(t);
      const paused = st.cooldown && t < st.cooldown.until;
      const used = clientKey ? (st.user.counts[userId(clientKey)] ?? 0) : null;
      return {
        usedToday: st.day.count,
        perDay: opts.perDay,
        perMinute: opts.perMinute,
        perUserPerDay: opts.perUserPerDay,
        userRemaining: used == null ? null : Math.max(0, opts.perUserPerDay - used),
        pausedFor: paused ? Math.ceil((st.cooldown!.until - t) / 1000) : 0,
        pauseReason: paused ? st.cooldown!.why : null,
      };
    },
  };
}
export type Quota = ReturnType<typeof createQuota>;
