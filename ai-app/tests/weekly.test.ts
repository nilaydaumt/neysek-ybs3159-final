import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weeklyRanking, WEEKLY_DEFAULTS, type WeeklyReview } from '../src/lib/weekly';

const NOW = Date.parse('2026-11-26T12:00:00Z');
const day = 86_400_000;
const r = (branchId: string, v: number, opts: Partial<WeeklyReview> = {}): WeeklyReview => ({
  branchId, at: NOW - day, isDemo: false, priceValue: v, studentFriendly: v, taste: v, service: v, ...opts,
});

test('yeterli gerçek değerlendirme yoksa kazanan ilan edilmez', () => {
  const { winner, rows } = weeklyRanking([r('a', 5), r('a', 5), r('b', 4)], NOW);
  assert.equal(winner, null);
  assert.ok(rows.every((x) => !x.eligible));
});

test('ağırlıklar %40/%30/%20/%10; az değerlendirmeli uç puan öne geçemez', () => {
  const list = [...Array(6)].map(() => r('a', 4)).concat([...Array(5)].map(() => r('b', 5)), [r('c', 5)]);
  const { winner, rows } = weeklyRanking(list, NOW);
  assert.equal(winner?.branchId, 'b');
  assert.equal(rows.find((x) => x.branchId === 'c')?.eligible, false);
  const only = weeklyRanking([...Array(5)].map(() => r('x', 3, { priceValue: 5, studentFriendly: 1, taste: 1, service: 1 })), NOW).rows[0];
  assert.ok(Math.abs(only.score - (0.4 * 5 + 0.3 * 1 + 0.2 * 1 + 0.1 * 1)) < 1e-9); // tek şube: Bayes = kendi ortalaması
});

test('dönem dışı ve sentetik değerlendirmeler gerçek sonucu ETKİLEMEZ', () => {
  const real = [...Array(5)].map(() => r('a', 3));
  const fake = [...Array(50)].map(() => r('b', 5, { isDemo: true }));
  const old = [...Array(20)].map(() => r('c', 5, { at: NOW - 10 * day }));
  assert.equal(weeklyRanking([...real, ...fake, ...old], NOW).winner?.branchId, 'a');
  // Sunum modu yalnız sentetik veriyle çalışır
  assert.equal(weeklyRanking([...real, ...fake], NOW, { ...WEEKLY_DEFAULTS, mode: 'demo' }).winner?.branchId, 'b');
});

test('minimum sayı ve dönem yapılandırılabilir', () => {
  const list = [r('a', 4), r('a', 4)];
  assert.equal(weeklyRanking(list, NOW, { ...WEEKLY_DEFAULTS, minReviews: 2 }).winner?.branchId, 'a');
  assert.equal(weeklyRanking([r('a', 4, { at: NOW - 20 * day })], NOW, { ...WEEKLY_DEFAULTS, minReviews: 1, periodDays: 30 }).winner?.branchId, 'a');
});
