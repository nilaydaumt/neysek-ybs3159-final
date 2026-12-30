/**
 * İstek sınırlandırma — anahtar (IP, IP+rota, e-posta) başına kayan pencere.
 * Bellek içidir: tek sunucu örneği için yeterli. Birden çok örnekte (yatay ölçek) ortak depo
 * (ör. Redis) kullanılmalı; arayüz aynı kalır.
 */
export interface RateResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

export interface RateLimiter {
  hit(key: string): RateResult;
  reset(key?: string): void;
}

export function createRateLimiter(limit: number, windowMs: number, now: () => number = Date.now): RateLimiter {
  const hits = new Map<string, number[]>();
  let lastSweep = now();

  const sweep = (t: number) => {
    if (t - lastSweep < windowMs) return;
    lastSweep = t;
    for (const [k, arr] of hits) {
      const kept = arr.filter((x) => t - x < windowMs);
      if (kept.length) hits.set(k, kept);
      else hits.delete(k);
    }
  };

  return {
    hit(key) {
      const t = now();
      sweep(t);
      const arr = (hits.get(key) ?? []).filter((x) => t - x < windowMs);
      if (arr.length >= limit) {
        hits.set(key, arr);
        return { ok: false, remaining: 0, retryAfterSec: Math.max(1, Math.ceil((arr[0] + windowMs - t) / 1000)) };
      }
      arr.push(t);
      hits.set(key, arr);
      return { ok: true, remaining: limit - arr.length, retryAfterSec: 0 };
    },
    reset(key) {
      if (key) hits.delete(key);
      else hits.clear();
    },
  };
}
