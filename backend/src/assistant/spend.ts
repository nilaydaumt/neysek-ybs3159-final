/**
 * M38 · Yapay zekâ harcama defteri (sunucu tarafı) — bütçe DOLAR cinsinden ve GERÇEK kullanımdan hesaplanır.
 *
 * Amaç: abonelikle gelen API kredisinin dışına çıkmamak. İki bağımsız emniyet vardır:
 *   1) Bu defter: toplam kullanım bütçesi (varsayılan 90 $) ve kullanıcı başına aylık bütçe (varsayılan 3 $). Sınır dolunca
 *      Claude'a HİÇ istek atılmaz; asistan kural tabanlı çalışır.
 *   2) Hesabın kendisi: kayıtlı ödeme yöntemi ve otomatik yükleme yoksa kredi bitince API istekleri reddedilir (para çekilmez).
 *      Bu durum 'no_credit' olarak algılanır ve uzun süre beklemeye alınır.
 *
 * Hesap:
 *   - İstekten ÖNCE en kötü durum maliyeti (tahmini girdi + izin verilen en çok çıktı) ayrılır; bütçe buna yetmiyorsa istek atılmaz.
 *     Böylece eşzamanlı istekler de sınırı aşamaz.
 *   - İstekten SONRA ayrılan tutar, API'nin bildirdiği gerçek belirteç sayısıyla düzeltilir (settle). Hata/iptalde ayrılan tutar
 *     geri bırakılır (release); zaman aşımında (ücretlenip ücretlenmediği bilinmiyor) en kötü durum sayılır.
 *   - Tutarlar mikro-dolar (1 $ = 1.000.000) tam sayılarla tutulur; yuvarlama hep YUKARI yapılır (temkinli).
 *
 * Dönemler:
 *   - Toplam bütçe "kredi dönemi"ne bağlıdır (dönem kimliği yapılandırmadan gelir; ör. kredinin bitiş tarihi). Dönem kimliği
 *     değişince toplam sayaç sıfırlanır. Kredinin bitiş tarihi geçtiyse yapay zekâ kapalıdır.
 *   - Kullanıcı bütçesi Türkiye saatiyle takvim ayına göredir (YYYY-MM); ay değişince kullanıcı sayaçları sıfırlanır.
 *
 * Kalıcılık: server/.cache/assistant-spend.json (git'e girmez). Sunucu yeniden başlatılınca SIFIRLANMAZ. Dosya bozuksa güvenli
 * tarafta kalınır: yapay zekâ KAPALI başlar (bilinmeyen harcama varken istek atılmaz) ve günlüğe yazılır.
 * Dosyada ham kullanıcı kimliği/IP yoktur; tuzlu SHA-256 özeti tutulur. Mesaj içeriği hiçbir yere yazılmaz.
 */
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { zonedDay } from './quota.ts';

export type SpendBlock = 'total_budget' | 'user_budget' | 'credit_expired' | 'minute' | 'cooldown_credit' | 'cooldown_key' | 'cooldown_rate' | 'cooldown_error' | 'ledger_unreadable';

/** Mikro-dolar: 1 $ = 1.000.000 */
export const USD = 1_000_000;
/** Fiyat: milyon belirteç başına dolar → belirteç başına mikro-dolar aynı sayıdır (x $/MTok = x µ$/belirteç) */
export interface Price {
  inputPerMTok: number;
  outputPerMTok: number;
}
export const costMicro = (p: Price, inputTokens: number, outputTokens: number) => Math.ceil(inputTokens * p.inputPerMTok + outputTokens * p.outputPerMTok);
/** Metinden temkinli belirteç tahmini: Türkçe metinde belirteç başına ~3 karakter; güvenli tarafta 2 karakter sayılır */
export const estimateTokens = (chars: number) => Math.ceil(chars / 2) + 400;

/** Tek bir isteğin tipik en kötü durum maliyetinin altı: bundan az kalan bütçeyle istek atılamaz */
const MIN_REQUEST_MICRO = 1000;

interface Persisted {
  v: 1;
  salt: string;
  /** Kredi dönemi (kimlik değişince toplam sıfırlanır) */
  period: { id: string; microUsd: number; requests: number };
  /** Kullanıcı ayı (Türkiye saati, YYYY-MM) */
  month: { key: string; users: Record<string, number> };
  cooldown: { until: number; why: SpendBlock } | null;
}

export interface SpendOptions {
  price: Price;
  /** Toplam kullanım bütçesi (mikro-dolar) — kredi dönemi başına */
  totalMicro: number;
  /** Kullanıcı başına aylık bütçe (mikro-dolar) */
  perUserMonthMicro: number;
  /** Kredi dönemi kimliği (ör. kredinin bitiş tarihi); değişince toplam sayaç sıfırlanır */
  periodId: string;
  /** Kredinin son kullanma anı (ms) ya da null (süre sınırı yok) */
  expiresAt: number | null;
  /** Dakikada en çok yapay zekâ isteği (ani yığılmaya karşı) */
  perMinute: number;
  file?: string | null;
  now?: () => number;
  log?: (l: string) => void;
}

export function createSpend(opts: SpendOptions) {
  const now = opts.now ?? Date.now;
  const log = opts.log ?? (() => {});
  const file = opts.file ?? null;
  let broken = false;
  let minute: number[] = [];
  /** Henüz sonuçlanmamış istekler için ayrılan tutarlar (bellekte; sunucu kapanırsa en kötü ihtimalle birkaç istek sayılmamış olur → rezerv bunu karşılar) */
  let held = 0;
  const heldBy = new Map<string, number>();
  let st: Persisted = { v: 1, salt: randomBytes(16).toString('hex'), period: { id: opts.periodId, microUsd: 0, requests: 0 }, month: { key: '', users: {} }, cooldown: null };

  if (file) {
    try {
      const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<Persisted>;
      const okNum = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
      if (
        raw?.v === 1 &&
        typeof raw.salt === 'string' &&
        raw.period && typeof raw.period.id === 'string' && okNum(raw.period.microUsd) && okNum(raw.period.requests) &&
        raw.month && typeof raw.month.key === 'string' && raw.month.users && typeof raw.month.users === 'object' && Object.values(raw.month.users).every(okNum)
      ) {
        st = {
          v: 1,
          salt: raw.salt,
          period: raw.period,
          month: raw.month as Persisted['month'],
          cooldown: raw.cooldown && okNum(raw.cooldown.until) && typeof raw.cooldown.why === 'string' ? raw.cooldown : null,
        };
      } else {
        broken = true;
        log('[assistant] harcama defteri geçersiz; yapay zekâ güvenlik için KAPALI (dosyayı düzeltin ya da silip kullanımı Console’dan doğrulayın)');
      }
    } catch (e) {
      if ((e as NodeJS.ErrnoException)?.code !== 'ENOENT') {
        broken = true;
        log('[assistant] harcama defteri okunamadı; yapay zekâ güvenlik için KAPALI');
      }
    }
  }

  let warned = false;
  const save = () => {
    if (!file) return;
    try {
      mkdirSync(dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify(st));
      renameSync(tmp, file);
    } catch {
      if (!warned) log('[assistant] harcama defterine yazılamadı; sayaçlar yalnız bellekte');
      warned = true;
    }
  };
  const uid = (clientKey: string) => createHash('sha256').update(st.salt + '\n' + clientKey).digest('hex').slice(0, 24);
  const monthKey = (t: number) => zonedDay(t, 'Europe/Istanbul').key.slice(0, 7);
  const roll = (t: number) => {
    if (st.period.id !== opts.periodId) st.period = { id: opts.periodId, microUsd: 0, requests: 0 }; // yeni kredi dönemi
    const mk = monthKey(t);
    if (st.month.key !== mk) st.month = { key: mk, users: {} };
  };
  const blockedNow = (t: number): SpendBlock | null => {
    if (broken) return 'ledger_unreadable';
    if (opts.expiresAt != null && t >= opts.expiresAt) return 'credit_expired';
    if (st.cooldown && t < st.cooldown.until) return st.cooldown.why;
    return null;
  };

  return {
    /**
     * İstek atılabilir mi? Atılabiliyorsa en kötü durum maliyetini ayırır ve bir makbuz döner.
     * Makbuz mutlaka settle (gerçek kullanım) ya da release (ücretlenmedi) ile kapatılmalıdır.
     */
    reserve(clientKey: string, worstMicro: number): { ok: true; id: string } | { ok: false; why: SpendBlock } {
      const t = now();
      const b = blockedNow(t);
      if (b) return { ok: false, why: b };
      if (st.cooldown) {
        st.cooldown = null;
        save();
      }
      roll(t);
      const u = uid(clientKey);
      const worst = Math.max(1, Math.ceil(worstMicro));
      if (st.period.microUsd + held + worst > opts.totalMicro) return { ok: false, why: 'total_budget' };
      const userHeld = [...heldBy].filter(([k]) => k.startsWith(u + ':')).reduce((a, [, v]) => a + v, 0);
      if ((st.month.users[u] ?? 0) + userHeld + worst > opts.perUserMonthMicro) return { ok: false, why: 'user_budget' };
      minute = minute.filter((x) => t - x < 60_000);
      if (minute.length >= opts.perMinute) return { ok: false, why: 'minute' };
      minute.push(t);
      const id = `${u}:${t}:${randomBytes(4).toString('hex')}`;
      heldBy.set(id, worst);
      held += worst;
      return { ok: true, id };
    },
    /** Gerçek maliyeti deftere yazar (ayrılan tutarın yerine geçer) */
    settle(id: string, actualMicro: number) {
      const h = heldBy.get(id);
      if (h == null) return;
      heldBy.delete(id);
      held -= h;
      roll(now());
      const u = id.slice(0, id.indexOf(':'));
      const c = Math.max(0, Math.ceil(actualMicro));
      st.period.microUsd += c;
      st.period.requests += 1;
      st.month.users[u] = (st.month.users[u] ?? 0) + c;
      save();
    },
    /** İstek ücretlendirilmedi (ağ hatası, 4xx/5xx): ayrılan tutar geri bırakılır */
    release(id: string) {
      const h = heldBy.get(id);
      if (h == null) return;
      heldBy.delete(id);
      held -= h;
    },
    /** Ücretlenip ücretlenmediği bilinmiyor (zaman aşımı): ayrılan en kötü durum tutarı harcanmış sayılır */
    settleWorst(id: string) {
      const h = heldBy.get(id);
      if (h != null) this.settle(id, h);
    },
    pause(why: 'cooldown_credit' | 'cooldown_key' | 'cooldown_rate' | 'cooldown_error', retryAfterSec?: number) {
      const t = now();
      const ms =
        why === 'cooldown_credit'
          ? 6 * 60 * 60_000 // kredi bitti: saatlerce yeniden denenmez (her deneme boşa istek olur)
          : why === 'cooldown_key'
            ? 30 * 60_000
            : why === 'cooldown_error'
              ? 30_000
              : Math.min(Math.max((retryAfterSec ?? 30) * 1000, 5_000), 10 * 60_000);
      st.cooldown = { until: t + ms, why };
      save();
    },
    status(clientKey?: string) {
      const t = now();
      if (!broken) roll(t);
      const b = blockedNow(t);
      const userSpent = clientKey ? (st.month.users[uid(clientKey)] ?? 0) : null;
      const totalLeft = Math.max(0, opts.totalMicro - st.period.microUsd - held);
      return {
        // Bir isteğe yetmeyecek kadar az kalan bütçe (< 0,001 $) "doldu" sayılır: arayüz boşuna yapay zekâ vaat etmesin
        blocked: b ?? (totalLeft < MIN_REQUEST_MICRO ? ('total_budget' as SpendBlock) : null),
        periodId: st.period.id,
        spentMicro: st.period.microUsd,
        totalMicro: opts.totalMicro,
        requests: st.period.requests,
        userSpentMicro: userSpent,
        userLeftMicro: userSpent == null ? null : opts.perUserMonthMicro - userSpent < MIN_REQUEST_MICRO ? 0 : opts.perUserMonthMicro - userSpent,
        perUserMonthMicro: opts.perUserMonthMicro,
        expiresAt: opts.expiresAt,
        pausedFor: st.cooldown && t < st.cooldown.until ? Math.ceil((st.cooldown.until - t) / 1000) : 0,
      };
    },
  };
}
export type Spend = ReturnType<typeof createSpend>;
