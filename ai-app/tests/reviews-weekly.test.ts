/**
 * Aşama 6.1 · Takvim haftası (Türkiye saati, pazartesi başlangıç), pencereli haftalık seçim ve sunucu adresi çözümü.
 * Tüm değerlendirmeler SENTETİK test verisidir.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { istanbulWeek, weeklyRankingWindow, type WeeklyReview } from '../src/lib/weekly';
import { DEV_API_DEFAULT, resolveApiBase } from '../src/config/api';

test('takvim haftası: pazartesi 00:00 – pazartesi 00:00, Türkiye saati (UTC+3)', () => {
  // Pazar 23:30 TR (= pazar 20:30 UTC) hâlâ aynı haftadır
  const sun = Date.parse('2026-11-29T20:30:00Z');
  assert.deepEqual([istanbulWeek(sun).startDay, istanbulWeek(sun).endDay], ['2026-11-23', '2026-11-29']);
  // Pazartesi 00:30 TR (= pazar 21:30 UTC) yeni haftadır — UTC'ye göre hesaplansa yanlış olurdu
  const mon = Date.parse('2026-11-29T21:30:00Z');
  assert.equal(istanbulWeek(mon).startDay, '2026-11-30');
  const w = istanbulWeek(mon, -1);
  assert.deepEqual([w.startDay, w.endDay], ['2026-11-23', '2026-11-29']);
  assert.equal(new Date(w.from).toISOString(), '2026-11-22T21:00:00.000Z');
  assert.equal(w.to - w.from, 7 * 86_400_000);
  // Yıl geçişi
  assert.deepEqual([istanbulWeek(Date.parse('2027-01-01T09:00:00Z')).startDay, istanbulWeek(Date.parse('2027-01-01T09:00:00Z')).endDay], ['2026-12-28', '2027-01-03']);
});

const rv = (branchId: string, at: string, v: number, over: Partial<WeeklyReview> = {}): WeeklyReview => ({
  branchId, at: Date.parse(at), isDemo: false, priceValue: v, studentFriendly: v, taste: v, service: v, ...over,
});

test('pencereli seçim: yalnız hafta içi kayıtlar; 5 farklı kullanıcı eşiği; ağırlıklar %40/%30/%20/%10; sentetik hariç', () => {
  const w = istanbulWeek(Date.parse('2026-11-26T09:00:00Z'), -1); // 16–22 Kasım
  const inW = '2026-11-18T10:00:00Z';
  const four = [1, 2, 3, 4].map(() => rv('a', inW, 5));
  assert.equal(weeklyRankingWindow(four, w.from, w.to).winner, null, '4 değerlendirme yetmez');
  const edge = [rv('a', '2026-11-15T20:59:59Z', 5), rv('a', '2026-11-22T21:00:00Z', 5)]; // pazartesi öncesi / sonraki pazartesi
  assert.equal(weeklyRankingWindow([...four, ...edge], w.from, w.to).winner, null, 'hafta sınırı dışındakiler sayılmaz');
  const five = [...four, rv('a', '2026-11-15T21:00:00Z', 5)]; // pazartesi 00:00 TR dahil
  assert.equal(weeklyRankingWindow(five, w.from, w.to).winner?.branchId, 'a');
  const demo = [...Array(30)].map(() => rv('b', inW, 5, { isDemo: true }));
  assert.equal(weeklyRankingWindow([...demo], w.from, w.to).winner, null, 'sentetik değerlendirmeler gerçek sonuca girmez');
  const one = weeklyRankingWindow([...Array(5)].map(() => rv('x', inW, 3, { priceValue: 5, studentFriendly: 4, taste: 2, service: 1 })), w.from, w.to).winner!;
  assert.ok(Math.abs(one.score - (0.4 * 5 + 0.3 * 4 + 0.2 * 2 + 0.1 * 1)) < 1e-9);
});

test('sunucu adresi: geliştirmede otomatik, paylaşım paketinde verilmezse misafir modu, geçersiz adres reddedilir', () => {
  assert.equal(resolveApiBase({ DEV: true }, undefined), DEV_API_DEFAULT);
  assert.equal(resolveApiBase({ DEV: true, VITE_NEYSEK_API_URL: 'http://127.0.0.1:9000/' }, undefined), 'http://127.0.0.1:9000');
  assert.equal(resolveApiBase({ VITE_NEYSEK_API_URL: '' }, undefined), '', 'paylaşım paketi: adres yoksa sunucusuz');
  assert.equal(resolveApiBase(undefined, undefined), '');
  assert.equal(resolveApiBase({ DEV: false }, undefined), '');
  assert.equal(resolveApiBase({}, { apiUrl: 'http://localhost:8787' }), 'http://localhost:8787', 'EXE/PWA çalışma anı ayarı');
  for (const bad of ['javascript:alert(1)', 'http://u:p@host', 'http://host/path?x=1', 'ftp://host']) {
    assert.equal(resolveApiBase({ VITE_NEYSEK_API_URL: bad }, undefined), '', bad);
  }
  assert.equal(resolveApiBase({ DEV: true }, { apiUrl: 'javascript:x' }), DEV_API_DEFAULT, 'geçersiz çalışma anı ayarı yok sayılır');
});
