/**
 * Aşama 6.2 · Sunum modu: GERÇEK doğrulanmış katalog + SİMÜLASYON değerlendirmeleri (fixtures/sunum).
 * Gerçek Supabase'e bağlanılmaz; simülasyon verisi gerçek değerlendirmelerle birleştirilmez.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import katalogJson from '../fixtures/sunum/katalog.json';
import reviewsJson from '../fixtures/sunum/degerlendirmeler.json';
import { createPresentationApi, validReviews, weekShift, type SunumCatalog, type SunumReview, type SunumReviews } from '../src/presentation/localApi';
import { istanbulWeek, weeklyRankingWindow, WEEKLY_DEFAULTS, type WeeklyReview } from '../src/lib/weekly';
import { localApi } from '../src/config/localApi';

const cat = katalogJson as unknown as SunumCatalog;
const data = reviewsJson as unknown as SunumReviews;
const ANCHOR = data.meta.anchorWeekStart; // 2026-11-16 (pazartesi)
const NOW = Date.parse('2026-11-25T09:00:00Z'); // sunum haftasından sonraki çarşamba
// Motor senaryoları (haftalık seçim, özet, sayfalama, şube seçici) bilinen gerçek şubelerle kurulmuştur; arşivden bağımsız
// çalıştırılır. Uygulamanın gerçek davranışı (Kent Lokantası arşivde) aşağıdaki "Aşama 7.2.4.2" testinde ayrıca doğrulanır.
const mk = (now = NOW, d: SunumReviews = data) => createPresentationApi(cat, d, () => now, {}, { archived: () => false });
const mkApp = (now = NOW) => createPresentationApi(cat, data, () => now);
const get = <T>(api: ReturnType<typeof mk>, path: string) => {
  const r = api.handle('GET', path);
  assert.equal(r.status, 200, path);
  return r.body as T;
};
const ids = Object.keys(cat.venues);
// Senaryo rolleri (gerçek şubeler; yalnız simülasyon değerlendirmeleri)
const WIN = 'bnd-kent-lokantasi-kurtulus';
const SIB = 'bnd-kent-lokantasi-hal';
const CLOSE_A = 'bnd-komagene-haydar-cavus';
const CLOSE_B = 'bnd-kurtulus-pide';
const TIE_A = 'bnd-liman-avm-tavada-tavuk';
const TIE_B = 'bnd-snack-rice-foods';
const FEW = 'bnd-neya-street-food';
const PREV = 'bnd-liman-avm-tatlises-cigkofte';
const HID = 'bnd-liman-avm-pasaport-pizza';
// Aşama 7.0.1: önceden hiç değerlendirmesi olmayan MADO artık örnek değerlendirme alır (sunum haftaları dışında)
const MADO = 'bnd-liman-avm-mado';
const BASE = 500; // Aşama 6.2'deki ilk 500 kayıt değişmeden korunur
const TOTAL = 552; // + 52 ek kayıt (MADO ve az değerlendirmeli şubeler)
/** Belirli bir şubenin değerlendirmeleri çıkarılmış veri: "değerlendirmesiz şube" davranışını sınamak için */
const without = (id: string): SunumReviews => ({ ...data, reviews: data.reviews.filter((r) => r.branchId !== id) });
const avg = (xs: number[]) => Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100 + 1e-9) / 100;

test('veri seti: 552 simülasyon değerlendirmesi (ilk 500 aynı + 52 ek), geçerli puanlar, simülasyon kullanıcısı ↔ gerçek şube eşleşmesi', () => {
  const r = data.reviews;
  assert.equal(r.length, TOTAL);
  assert.equal(new Set(r.map((x) => x.id)).size, TOTAL);
  // İlk 500 kayıt 6.2'deki kimlikleriyle sırayla; ekler 501–552
  r.forEach((x, i) => assert.equal(x.id, `sunum-degerlendirme-${String(i + 1).padStart(3, '0')}`));
  assert.equal(r.slice(BASE).length, TOTAL - BASE);
  for (const x of r) {
    for (const k of ['overall', 'taste', 'priceValue', 'service', 'studentFriendly'] as const) assert.ok(Number.isInteger(x[k]) && x[k] >= 1 && x[k] <= 5, `${x.id}.${k}`);
    assert.ok(ids.includes(x.branchId), 'bilinmeyen şube ' + x.branchId);
    assert.ok(x.branchId.startsWith('bnd-') && x.userId.startsWith('sunum-kullanici-'));
    assert.ok(data.users.some((u) => u.id === x.userId));
    assert.ok(x.updatedAt >= x.createdAt);
  }
  // Kullanıcı başına şubede tek değerlendirme
  assert.equal(new Set(r.map((x) => x.branchId + '|' + x.userId)).size, TOTAL);
  // Doğrulayıcı hiçbir kaydı atmaz (veri seti temiz)
  assert.equal(validReviews(data, cat).length, TOTAL);
  // Aşama 7.0.1: MADO dahil her şubede en az 15 görünür örnek değerlendirme
  for (const id of ids) assert.ok(r.filter((x) => x.branchId === id && x.status === 'visible').length >= 15, id);
  // Ek kayıtlar sunum haftasına ve bir önceki haftaya düşmez → Haftanın Öğrenci Dostu sonucu değişmez
  for (const x of r.slice(BASE)) assert.ok(Date.parse(x.updatedAt) < istanbulWeek(Date.parse(ANCHOR + 'T12:00:00Z'), -1).from, x.id);
  // Farklı puanlar ve tarihler: olumlu, orta ve olumsuz örnekler; 12 hafta
  const dist = [1, 2, 3, 4, 5].map((n) => r.filter((x) => x.overall === n).length);
  assert.ok(dist.every((n) => n > 0), 'her yıldız düzeyinde örnek olmalı: ' + dist);
  assert.ok(dist[0] + dist[1] >= 40, 'olumsuz örnek yetersiz');
  assert.ok(new Set(r.map((x) => istanbulWeek(Date.parse(x.updatedAt)).startDay)).size >= 10);
});

test('gerçek katalog korunur: 22 şube, 21 marka kartı, adlar, menüler ve fiyatlar doğrulanmış veriyle birebir aynı', () => {
  type RV = { id: string; name: string; verification: { status: string }; menu: { items: { id: string; name: string; price: number }[] } | null };
  const real = (JSON.parse(readFileSync('server/data/verified-bandirma.json', 'utf8')) as { venues: RV[] }).venues.filter((v) => v.verification.status === 'verified');
  assert.equal(real.length, 22);
  assert.deepEqual(ids.sort(), real.map((v) => v.id).sort());
  for (const v of real) {
    assert.equal(cat.venues[v.id].name, v.name);
    const menu = cat.menus[v.id];
    assert.deepEqual(
      (menu?.items ?? []).map((i) => [i.id, i.name, i.price]),
      (v.menu?.items ?? []).map((i) => [i.id, i.name, i.price]),
      v.id + ' menüsü/fiyatları değişmemeli',
    );
  }
  assert.equal(Object.values(cat.menus).reduce((a, m) => a + (m?.items.length ?? 0), 0), 279);
  assert.equal(cat.list.length, 21);
  // Önceki hatalı denemedeki kurgusal işletmeler tamamen kaldırıldı
  const text = JSON.stringify(cat) + JSON.stringify(data);
  for (const n of ['Mavi Kepçe', 'Fıstıklı Fırın', 'Narçiçeği', 'Pembe Panjur', 'Turuncu Tabak', 'Yosun Vegan', 'Kırmızı Kazan', 'Sarı Fener', 'Lacivert Kahve', 'sunum-mavi'])
    assert.ok(!text.includes(n), 'kurgusal kayıt kaldı: ' + n);
  // Fixture üreticisi deterministik ve gerçek katalogla güncel
  const chk = spawnSync(process.execPath, ['scripts/sunum-fixture.ts', '--check'], { encoding: 'utf8' });
  assert.equal(chk.status, 0, chk.stderr);
});

test('simülasyon yorumları: kişisel veri yok, tekrarsız, düz metin ve gerçek işletmeler hakkında olgusal suçlama içermez', () => {
  const text = JSON.stringify(data);
  assert.doesNotMatch(text, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/, 'e-posta adresi olmamalı');
  assert.match(String(data.meta.counts && (data as unknown as { meta: { note: string } }).meta.note), /SİMÜLASYON/);
  const comments = data.reviews.map((x) => x.comment).filter((c): c is string => !!c);
  assert.ok(comments.length >= 250);
  assert.equal(new Set(comments).size, comments.length, 'yorumlar birbirinin tekrarı olmamalı');
  for (const c of comments) {
    assert.ok(c.length >= 3 && c.length <= 500);
    assert.doesNotMatch(c, /<\s*[A-Za-z/!?]/);
    assert.doesNotMatch(c, /kirli|bayat|hijyen|bozuk|zehir|yanmış|yanlış geldi|sulandır|çiğ kalmış|kıl /i, 'olgusal suçlama: ' + c);
  }
});

test('özet: ortalamalar, kriter ortalamaları ve yıldız dağılımı bağımsız hesapla aynı; gizlenenler hariç', () => {
  const api = mk();
  const { branches, brands } = get<{ branches: Record<string, { count: number; avg: Record<string, number>; dist: number[]; studentCount: number }>; brands: Record<string, { count: number; avg: Record<string, number>; branches: number }> }>(api, '/api/reviews/summary');
  for (const id of ids) {
    const vis = data.reviews.filter((r) => r.branchId === id && r.status === 'visible');
    if (!vis.length) {
      assert.equal(branches[id], undefined, 'değerlendirmesiz şubenin özeti olmamalı');
      continue;
    }
    const s = branches[id];
    assert.equal(s.count, vis.length);
    assert.equal(s.avg.overall, avg(vis.map((r) => r.overall)));
    assert.equal(s.avg.taste, avg(vis.map((r) => r.taste)));
    assert.equal(s.avg.priceValue, avg(vis.map((r) => r.priceValue)));
    assert.equal(s.avg.service, avg(vis.map((r) => r.service)));
    assert.equal(s.avg.studentFriendly, avg(vis.map((r) => r.studentFriendly)));
    assert.deepEqual(s.dist, [1, 2, 3, 4, 5].map((n) => vis.filter((r) => r.overall === n).length));
    assert.equal(s.dist.reduce((a, b) => a + b, 0), s.count);
  }
  // Gizlenen 14 spam değerlendirmesi özete girmez
  assert.equal(data.reviews.filter((r) => r.status === 'hidden').length, 14);
  assert.ok(data.reviews.filter((r) => r.status === 'hidden').every((r) => r.branchId === HID));
  assert.equal(branches[HID].count, 34 - 14);
  // Aşama 7.0.1: MADO artık örnek değerlendirmeye sahip; her şubenin özeti var
  assert.ok(branches[MADO].count >= 15);
  for (const id of ids) assert.ok(branches[id], id);
  // Az değerlendirmeli şube: sunum haftasında 4 kayıt (aşağıdaki haftalık testte), tüm zamanlarda 15
  assert.equal(branches[FEW].count, 15);
  // Değerlendirmesi olmayan şubenin özeti olmaz
  assert.equal(get<{ branches: Record<string, unknown> }>(mk(NOW, without(MADO)), '/api/reviews/summary').branches[MADO], undefined);
  // Marka geneli (Kent Lokantası): iki şubenin değerlendirme sayısına göre ağırlıklı ortalaması
  const a = branches[WIN];
  const b = branches[SIB];
  const m = brands['kent-lokantasi'];
  assert.equal(m.branches, 2);
  assert.equal(m.count, a.count + b.count);
  assert.equal(m.avg.overall, Math.round(((a.avg.overall * a.count + b.avg.overall * b.count) / (a.count + b.count)) * 100) / 100);
  // Şubeler ayrı: aynı markanın iki şubesinin ortalaması birbirine karışmaz
  assert.notEqual(a.avg.overall, b.avg.overall);
});

test('Haftanın Öğrenci Dostu: açık kazanan, yakın ve eşit puan, yetersiz değerlendirme, önceki hafta, gizlenenler, değerlendirmesiz şube', () => {
  const api = mk();
  const w = api.weekly(-1);
  assert.deepEqual(w.week, { start: ANCHOR, end: '2026-11-22' });
  assert.deepEqual(w.rule.weights, { priceValue: 0.4, studentFriendly: 0.3, taste: 0.2, service: 0.1 });
  assert.equal(w.rule.minReviews, 5);
  const row = (id: string) => w.rows.find((r) => r.branchId === id)!;
  // Açık kazanan
  assert.equal(w.winner?.branchId, WIN);
  assert.equal(w.winner?.count, 10);
  const eligible = w.rows.filter((r) => r.eligible);
  assert.ok(eligible[0].score - eligible[1].score >= 0.15);
  // Birbirine yakın puanlı iki şube
  const f = row(CLOSE_A).score;
  const n = row(CLOSE_B).score;
  assert.ok(f !== n && Math.abs(f - n) < 0.05);
  // Eşit puan: aynı skor, kararlı sıralama (değerlendirme sayısı, sonra kimlik)
  const p = row(TIE_A);
  const t = row(TIE_B);
  assert.equal(p.score, t.score);
  assert.ok(w.rows.indexOf(p) < w.rows.indexOf(t));
  // Yetersiz değerlendirme: puanı en yüksek olsa da seçilmez
  const y = row(FEW);
  assert.equal(y.count, 4);
  assert.equal(y.eligible, false);
  assert.ok(y.avg.priceValue > w.winner!.avg.priceValue);
  // Önceki hafta yüksek puan alan: bu hafta 2 değerlendirme → seçilemez; önceki haftanın kazananı
  assert.equal(row(PREV).eligible, false);
  assert.equal(api.weekly(-2).winner?.branchId, PREV);
  // Sunum haftasında değerlendirmesi olmayan şube (MADO'nun örnekleri daha eski haftalarda) adaylarda yok
  assert.equal(w.rows.some((r) => r.branchId === MADO), false);
  // Gizlenen değerlendirmeler sayılsaydı HID kazanırdı → gizlenenler gerçekten hariç
  const wk = istanbulWeek(NOW, -1);
  const all: WeeklyReview[] = data.reviews.map((r) => ({ branchId: r.branchId, at: Date.parse(r.updatedAt), isDemo: true, priceValue: r.priceValue, studentFriendly: r.studentFriendly, taste: r.taste, service: r.service }));
  assert.equal(weeklyRankingWindow(all, wk.from, wk.to, { ...WEEKLY_DEFAULTS, mode: 'demo' }).winner?.branchId, HID);
  assert.equal(row(HID).count, 5);
  // Gerçek modda sentetik değerlendirmeler HİÇ sayılmaz → kazanan yok
  assert.equal(weeklyRankingWindow(all, wk.from, wk.to).winner, null);
  // API yanıtı: ad, skor, sayı ve hafta (aday listesi dışarı verilmez)
  const body = get<{ winner: { name: string; score: number; count: number; cover: { kind: string } | null }; candidates: number; eligible: number; rows?: unknown }>(api, '/api/reviews/weekly');
  assert.equal(body.winner.name, 'Kent Lokantası (Kurtuluş Caddesi)');
  assert.equal(body.winner.cover?.kind, 'library', 'menüsü bütçe kataloğunda olmayan kazanan için kapak görseli');
  assert.equal(body.winner.score, Math.round(w.winner!.score * 100) / 100);
  assert.equal(body.rows, undefined);
  assert.equal(body.eligible, eligible.length);
});

test('sunum tarihleri: her açılışta sunum haftası "tamamlanan son hafta" olur; gelecek tarihli kayıt olmaz', () => {
  for (const now of [Date.parse('2027-03-10T12:00:00Z'), Date.parse('2026-12-07T06:00:00Z'), Date.parse('2027-01-03T20:59:00Z')]) {
    const api = mk(now);
    const w = get<{ week: { start: string; end: string }; winner: { branchId: string } }>(api, '/api/reviews/weekly');
    assert.equal(w.week.start, istanbulWeek(now, -1).startDay);
    assert.equal(w.winner.branchId, WIN);
    assert.equal(weekShift(ANCHOR, now) % (7 * 86_400_000), 0);
    const page = get<{ items: { updatedAt: string }[] }>(api, `/api/venues/${WIN}/reviews?sort=new&page=1`);
    assert.ok(Date.parse(page.items[0].updatedAt) < istanbulWeek(now, 0).from);
  }
});

test('yorum sıralama ve sayfalama: yeni/yüksek/düşük, 10\'ar kayıt, tekrar yok, son sayfada hasMore yok', () => {
  const api = mk();
  const id = WIN;
  for (const sort of ['new', 'high', 'low'] as const) {
    const seen: { id: string; overall: number; updatedAt: string }[] = [];
    for (let page = 1; page < 20; page++) {
      const p = get<{ items: typeof seen; hasMore: boolean; summary: { count: number } }>(api, `/api/venues/${id}/reviews?sort=${sort}&page=${page}`);
      assert.ok(p.items.length <= 10);
      seen.push(...p.items);
      if (!p.hasMore) break;
      assert.equal(p.items.length, 10);
    }
    assert.equal(seen.length, 50);
    assert.equal(new Set(seen.map((x) => x.id)).size, 50);
    for (let i = 1; i < seen.length; i++) {
      if (sort === 'new') assert.ok(seen[i - 1].updatedAt >= seen[i].updatedAt);
      if (sort === 'high') assert.ok(seen[i - 1].overall >= seen[i].overall);
      if (sort === 'low') assert.ok(seen[i - 1].overall <= seen[i].overall);
    }
  }
  // Gizlenen yorumlar listede yok; boş şube boş liste döner
  const sf = get<{ items: { comment: string | null }[] }>(api, `/api/venues/${HID}/reviews?sort=high&page=1`);
  assert.ok(sf.items.every((x) => !/beş yıldız|kampanya kodu/i.test(x.comment ?? '')));
  const empty = get<{ items: unknown[]; summary: unknown; hasMore: boolean }>(mk(NOW, without(MADO)), `/api/venues/${MADO}/reviews?sort=new&page=1`);
  assert.deepEqual([empty.items.length, empty.summary, empty.hasMore], [0, null, false]);
  // Yanıtta kullanıcı kimliği/e-posta yok; yalnız kısaltılmış ad
  const one = get<{ items: Record<string, unknown>[] }>(api, `/api/venues/${id}/reviews?sort=new&page=1`).items[0];
  assert.equal('userId' in one, false);
  assert.match(String(one.author), /^\S+ \S\.$/);
  // Geçersiz istek
  assert.equal(api.handle('GET', `/api/venues/${id}/reviews?sort=x&page=1`).status, 400);
  assert.equal(api.handle('GET', '/api/venues/bnd-olmayan-isletme/reviews?sort=new&page=1').status, 404);
});

test('sunum katalogu: gerçek marka gruplu liste, şube seçici, menüler, arama ve kategori; yazma işlemleri kapalı', () => {
  const api = mk();
  const page = get<{ venues: { id: string; branchCount: number; brandId: string }[]; total: number; attribution: { license: string } | null }>(api, '/api/venues?pageSize=30');
  assert.equal(page.total, 21); // 22 şube, Kent Lokantası'nın iki şubesi tek kartta
  assert.equal(page.attribution?.license, 'ODbL-1.0');
  assert.equal(page.venues.find((v) => v.brandId === 'kent-lokantasi')?.branchCount, 2);
  const detail = get<{ venue: { branches: { id: string }[]; verification: unknown } }>(api, `/api/venues/${SIB}`);
  assert.deepEqual(detail.venue.branches.map((b) => b.id).sort(), [SIB, WIN].sort());
  assert.ok(detail.venue.verification, 'gerçek doğrulama bilgisi korunur');
  assert.equal(get<{ menu: { items: unknown[] } }>(api, '/api/venues/bnd-palas-kahve/menu').menu.items.length, 124); // M25: Palas Kahve 125 − Compana (pasif); fikstür dosyasında 125 durur
  assert.equal(get<{ entries: unknown[] }>(api, '/api/catalog').entries.length, 2); // yalnız fiyatı güncel menüler (gerçek moddaki gibi)
  // Arama ad, mutfak ve menü ürünlerinde yapılır (gerçek sunucudaki gibi; Palas Kahve menüsünde de pizza var)
  const pizza = get<{ venues: { id: string }[] }>(api, '/api/venues?q=PIZZA&pageSize=30').venues.map((v) => v.id);
  for (const id of ['bnd-liman-avm-pasaport-pizza', 'bnd-liman-avm-terra-pizza']) assert.ok(pizza.includes(id));
  assert.ok(!pizza.includes(WIN));
  assert.ok(get<{ venues: { category: string }[] }>(api, '/api/venues?category=cafe&pageSize=30').venues.every((v) => v.category === 'cafe'));
  // Salt okunur: değerlendirme, bildirim, hesap ve yapay zekâ kapalı
  for (const p of ['/api/reviews', '/api/reviews/delete', '/api/reviews/report', '/api/auth/login', '/api/account/state']) assert.equal(api.handle('POST', p).status, 403, p);
  assert.equal(api.handle('GET', '/api/reviews/mine').status, 403);
  assert.equal(api.handle('POST', '/api/assistant/chat').status, 503);
  assert.equal(get<{ ai: boolean }>(api, '/api/assistant/status').ai, false);
});

test('geçersiz kayıtlar ayıklanır: aralık dışı puan, bilinmeyen şube, aynı kullanıcının ikinci kaydı, kod içeren yorum', () => {
  const base = data.reviews[0];
  const bad = (o: Partial<SunumReview>): SunumReview => ({ ...base, id: 'x-' + Math.random(), ...o });
  const extra = [
    bad({ overall: 6 }),
    bad({ taste: 0 }),
    bad({ branchId: 'sunum-mavi-kepce-kampus' }), // katalogda olmayan şube → kabul edilmez
    bad({}), // aynı kullanıcı + aynı şube
    bad({ userId: data.users.find((u) => !data.reviews.some((r) => r.userId === u.id && r.branchId === MADO))!.id, branchId: MADO, comment: '<script>alert(1)</script>' }),
    bad({ userId: 'yabanci' }),
  ];
  const d: SunumReviews = { ...data, reviews: [...data.reviews, ...extra] };
  assert.equal(validReviews(d, cat).length, TOTAL);
  const s = get<{ branches: Record<string, { count: number }> }>(mk(NOW, d), '/api/reviews/summary');
  assert.equal(s.branches[MADO].count, data.reviews.filter((r) => r.branchId === MADO && r.status === 'visible').length);
});

test('izolasyon: normal giriş noktası sunum koduna ve örnek veriye ulaşmaz; sunum dışı derlemede yerel API devre dışı', () => {
  // Normal derlemede IS_PRESENTATION = false: globalde işleyici olsa bile kullanılmaz
  globalThis.__NEYSEK_LOCAL_API__ = async () => new Response('{}');
  try {
    assert.equal(localApi(), null);
  } finally {
    delete globalThis.__NEYSEK_LOCAL_API__;
  }
  // src/presentation ve fixtures/sunum yalnız sunum giriş noktasından içe aktarılır
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  for (const f of walk('src').filter((x) => /\.(ts|tsx)$/.test(x) && !x.startsWith(join('src', 'presentation')))) {
    const s = readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /from ['"][./]*(presentation|fixtures)\//, `${f} sunum koduna bağlanmamalı`);
  }
  for (const f of walk('server/src')) assert.doesNotMatch(readFileSync(f, 'utf8'), /fixtures\/sunum|presentation\//, f);
});

test('Aşama 7.2.4.2: Kent Lokantası arşivde — liste, arama, detay, menü, değerlendirme ve haftalık seçimde yok; fikstür verisi duruyor', () => {
  const api = mkApp();
  const flat = get<{ venues: { id: string }[]; total: number }>(api, '/api/venues?group=0&pageSize=30');
  const grouped = get<{ venues: { brandId: string }[]; total: number }>(api, '/api/venues?pageSize=30');
  assert.equal(flat.total, 20);
  assert.equal(grouped.total, 20);
  for (const id of [WIN, SIB]) {
    assert.ok(!flat.venues.some((v) => v.id === id), id);
    assert.equal(api.handle('GET', `/api/venues/${id}`).status, 404);
    assert.equal(api.handle('GET', `/api/venues/${id}/menu`).status, 404);
    assert.equal(api.handle('GET', `/api/venues/${id}/reviews?sort=new&page=1`).status, 404);
  }
  assert.ok(!grouped.venues.some((v) => v.brandId === 'kent-lokantasi'));
  assert.deepEqual(get<{ venues: unknown[] }>(api, '/api/venues?q=kent&pageSize=30').venues, []);
  // Haftanın Öğrenci Dostu da arşivlenen şubeyi seçmez (aynı sunum haftası, aynı simülasyon değerlendirmeleri)
  const w = api.weekly(-1);
  assert.ok(w.winner, 'arşiv sonrası da haftalık seçim yapılır');
  assert.ok(![WIN, SIB].includes(w.winner!.branchId), w.winner!.branchId);
  // Geri alınabilirlik: veri fikstürde ve doğrulanmış dosyada silinmedi
  assert.ok(cat.venues[WIN] && cat.venues[SIB]);
  assert.equal(Object.keys(cat.venues).length, 22);
});
test('M37 · sunum: ana sayfa için ilk 5 — yalnız eşiği geçen, katalogda olan şubeler; sıra sıralamayla aynı; aday listesi dışarı verilmez', () => {
  const api = mk();
  const w = api.weekly(-1);
  const body = get<{ top: { branchId: string; name: string; score: number; count: number }[]; sampleTop: unknown[]; winner: { branchId: string }; rows?: unknown }>(api, '/api/reviews/weekly');
  assert.ok(body.top.length >= 1 && body.top.length <= 5);
  assert.equal(body.top[0].branchId, body.winner.branchId, 'ilk sıra kazananla aynı');
  assert.deepEqual(body.top.map((t) => t.branchId), w.rows.filter((r) => r.eligible).slice(0, 5).map((r) => r.branchId));
  assert.ok(body.top.every((t) => t.count >= 5 && t.name.length > 0));
  assert.equal(body.top.some((t) => t.branchId === FEW), false, 'yetersiz değerlendirmeli şube listede yok');
  assert.ok(body.top.every((t, i) => i === 0 || body.top[i - 1].score >= t.score));
  assert.deepEqual(body.sampleTop, []);
  assert.equal(body.rows, undefined);
});
