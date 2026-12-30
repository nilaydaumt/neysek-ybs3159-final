// Aşama 7.3: kural tabanlı asistanın konuşma katmanı — uygulama verisini anlama, bağlam ve çeşitlilik. Yapay zekâ ve ağ YOK.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createVerifiedCatalog, loadVerified } from '../src/providers/verified.ts';
import { loadEstimatedMenus } from '../src/providers/estimated.ts';
import { topicOf, venuesMentioned, seedOf } from '../src/assistant/dialog.ts';
import { amountsIn } from '../src/assistant/engine.ts';

const catalog = createVerifiedCatalog(loadVerified(), { estimated: loadEstimatedMenus() });
const noFetch = (async () => {
  throw new Error('dış istek yapılmamalı');
}) as typeof fetch;

async function start() {
  const server = createServer(createApp(loadConfig({ ALLOWED_ORIGINS: 'http://localhost:5173', GEMINI_ENABLED: 'false' }), { verified: catalog, fetchImpl: noFetch, log: () => {} }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => new Promise<void>((r) => server.close(() => r())) };
}
const MEALS = [
  { id: 'm1', name: 'Kahvaltı', kind: 'breakfast', planned: 6_000, left: 1_000, closed: true },
  { id: 'm2', name: 'Öğle', kind: 'lunch', planned: 10_000, left: 10_000, closed: false },
  { id: 'm3', name: 'Akşam', kind: 'dinner', planned: 11_000, left: 11_000, closed: false },
];
function body(message: string, over: Record<string, unknown> = {}, budget: Record<string, unknown> = {}) {
  return {
    message,
    history: [],
    budget: { limit: 60_000, dayBudget: 80_000, dayRemaining: 75_000, daySpent: 5_000, weekBudget: 350_000, weekSpent: 90_000, meal: MEALS[1], meals: MEALS, calc: [], ...budget },
    spent: [{ label: 'Simit', amount: 5_000, meal: 'Kahvaltı' }],
    prefs: { cuisines: [], avoid: [] },
    request: { categories: [], hungry: false, light: false, economic: false, vegan: false },
    exclude: [],
    area: 'Kampüs çevresi',
    hour: 12,
    ...over,
  };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ask = async (base: string, b: unknown): Promise<any> => (await fetch(`${base}/api/assistant/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json();

test('konu: selam, yardım, teşekkür, bütçe, harcama, plan ve öneri ayrılır', () => {
  const t = (m: string) => topicOf({ message: m });
  assert.equal(t('Merhaba'), 'greeting');
  assert.equal(t('Neler yapabilirsin?'), 'help');
  assert.equal(t('Teşekkürler'), 'thanks');
  assert.equal(t('Bütçem ne durumda?'), 'budget');
  assert.equal(t('Ne kadar param kaldı'), 'budget');
  assert.equal(t('Bugün ne harcadım?'), 'spent');
  assert.equal(t('Planımda ne var?'), 'plan');
  assert.equal(t('Sıradaki öğün ne'), 'plan');
  for (const m of ['Bugün ne yesem?', '150 TL’ye ne yiyebilirim', 'Kalan bütçeme göre ne yesem?', 'Merhaba, pizza öner', 'Burger King’de ne var', 'Tatlı bir şey öner']) assert.equal(t(m), 'recommend', m);
});

test('bütçe sorusu: yanıt kullanıcının kendi rakamlarını kullanır, ürün kartı ve uydurma tutar yok', async () => {
  const s = await start();
  try {
    const j = await ask(s.base, body('Bütçem ne durumda?'));
    assert.equal(j.mode, 'rules');
    assert.equal(j.cards.length, 0);
    assert.match(j.reply, /750\s₺/);
    assert.match(j.reply, /öğle/);
    const allowed = new Set([80_000, 75_000, 5_000, 10_000, 350_000, 90_000]);
    for (const a of amountsIn(j.reply)) assert.ok(allowed.has(a), `yanıtta girdide olmayan tutar: ${a}`);
    assert.ok(j.followups.length >= 2);
    const over = await ask(s.base, body('bütçem ne kadar kaldı', {}, { dayRemaining: -2_000, daySpent: 82_000 }));
    assert.match(over.reply, /aştın/);
    assert.doesNotMatch(over.reply, /atla/);
  } finally {
    await s.close();
  }
});

test('harcama ve plan soruları: kayıtlar ve öğünler listelenir; sıradaki öğün belirtilir', async () => {
  const s = await start();
  try {
    const sp = await ask(s.base, body('Bugün ne harcadım?'));
    assert.match(sp.reply, /Simit 50\s₺/);
    assert.equal(sp.cards.length, 0);
    const none = await ask(s.base, body('bugün ne harcadım', { spent: [] }, { daySpent: 0, dayRemaining: 80_000 }));
    assert.match(none.reply, /henüz harcama/);
    const pl = await ask(s.base, body('Planımda ne var?'));
    assert.match(pl.reply, /Kahvaltı 60\s₺ \(tamamlandı\)/);
    assert.match(pl.reply, /Sıradaki öğün öğle/);
  } finally {
    await s.close();
  }
});

test('öneri: adı geçen işletmeyle sınırlanır; tahmini fiyatlar işaretlenir ve notta açıklanır', async () => {
  const s = await start();
  try {
    // M26.1: Burger King (Liman AVM) fiyatları artık şubenin paket servis fiyatı; tahmini işaretini Terra Pizza (marka geneli) taşır
    const j = await ask(s.base, body('Terra Pizza’da ne yiyebilirim?'));
    assert.ok(j.cards.length >= 1);
    assert.ok(j.cards.every((c: { venueId: string; estimated?: boolean; delivery?: boolean; reason: string }) => c.venueId === 'bnd-liman-avm-terra-pizza' && c.estimated === true && !c.delivery && /tahmini fiyat/.test(c.reason)));
    assert.match(j.reply, /Terra Pizza/);
    assert.match(j.reply, /tahmini/i);
    assert.ok(j.notes.some((n: string) => /Tahmini/.test(n)));
    // Paket servis fiyatı: tahmini DEĞİL, ama restoran içi fiyat gibi de sunulmaz (kartta, gerekçede, yanıtta ve notta yazar)
    const b = await ask(s.base, body('Burger King’de ne yiyebilirim?'));
    assert.ok(b.cards.length >= 1);
    assert.ok(b.cards.every((c: { venueId: string; estimated?: boolean; delivery?: boolean; reason: string }) => c.venueId === 'bnd-liman-avm-burger-king' && !c.estimated && c.delivery === true && /paket servis fiyatı/.test(c.reason)));
    assert.match(b.reply, /Paket servis fiyatı/);
    assert.doesNotMatch(b.reply, /tahmini/i);
    assert.ok(b.notes.some((n: string) => /Paket servis fiyatı/.test(n) && /restoran içi/.test(n)));
    // Doğrulanmış işletme: tahmini işareti yok
    const p = await ask(s.base, body('Palas Kahve’de kahve öner'));
    assert.ok(p.cards.length >= 1);
    assert.ok(p.cards.every((c: { venueId: string; estimated?: boolean }) => c.venueId === 'bnd-palas-kahve' && !c.estimated));
    assert.doesNotMatch(p.reply, /tahmini/i);
  } finally {
    await s.close();
  }
});

test('öneri: kart fiyatları katalogla aynı; bütçe üst sınırı aşılmaz; doğrulanmış fiyat eşit uygunlukta önce gelir', async () => {
  const s = await start();
  try {
    const prices = new Map(catalog.catalog({ includeEstimated: true }).flatMap((e) => e.menu.items.map((i) => [i.id, i.price] as const)));
    const j = await ask(s.base, body('Kahve içmek istiyorum', {}, { limit: 20_000 }));
    assert.ok(j.cards.length >= 1);
    for (const c of j.cards) {
      assert.equal(c.price, prices.get(c.dishId));
      assert.ok(c.total <= 20_000);
    }
    assert.equal(j.cards[0].estimated, undefined, 'eşit uygunlukta doğrulanmış fiyatlı ürün ilk sırada olmalı');
  } finally {
    await s.close();
  }
});

test('çeşitlilik: aynı soru konuşmanın farklı yerinde farklı ifadeyle ve farklı seçeneklerle yanıtlanır; aynı girdi aynı yanıtı verir', async () => {
  const s = await start();
  try {
    const q = 'Bugün ne yesem?';
    const h = (n: number) => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: `tur ${i}` }));
    const replies = new Set<string>();
    const sets = new Set<string>();
    for (const n of [0, 2, 4, 6]) {
      const j = await ask(s.base, body(q, { history: h(n) }));
      replies.add(j.reply.replace(/\d[\d.,]*\s₺/g, '#'));
      sets.add(j.cards.map((c: { dishId: string }) => c.dishId).join('|'));
      assert.ok(j.cards.length >= 1);
    }
    assert.ok(replies.size >= 2, 'ifade çeşitlenmeli');
    assert.ok(sets.size >= 2, 'seçenekler çeşitlenmeli');
    assert.equal(seedOf({ message: q, history: [] }), seedOf({ message: q, history: [] }));
    assert.notEqual(seedOf({ message: q, history: [] }), seedOf({ message: q, history: h(2) as never }));
  } finally {
    await s.close();
  }
});

test('işletme adı eşleşmesi: ayırt edici ad gerekir; genel kelimeler (pizza, kahve, burger) tek başına işletme seçmez', () => {
  const all = catalog.catalog({ includeEstimated: true });
  assert.deepEqual(venuesMentioned('mado da ne var', all), ['bnd-liman-avm-mado']);
  assert.deepEqual(venuesMentioned('Komagene dürüm', all), ['bnd-komagene-haydar-cavus']);
  assert.deepEqual(venuesMentioned('pizza yemek istiyorum', all), []);
  assert.deepEqual(venuesMentioned('kahve ve burger', all), []);
});

test('güvenlik kuralları korunur: bütçe bittiğinde öneri yok; alerjen belirtilince güvenli denmez', async () => {
  const s = await start();
  try {
    const done = await ask(s.base, body('Ne yesem?', {}, { dayRemaining: 0, daySpent: 80_000 }));
    assert.equal(done.cards.length, 0);
    assert.doesNotMatch(done.reply, /öğün(ü)? atla/);
    const al = await ask(s.base, body('Glutensiz bir şey öner'));
    assert.equal(al.cards.length, 0);
    assert.match(al.reply, /alerjen/);
  } finally {
    await s.close();
  }
});

/* ───────── Kapanış 1 · M08 ───────── */
import { withContext } from '../src/assistant/dialog.ts';

test('M08 · alerjen tercihi yokken alerjen uyarısı çıkmaz; tercih varken çıkar ve hiçbir ürüne "güvenli" denmez', async () => {
  const s = await start();
  try {
    const plain = await ask(s.base, body('Kahve öner'));
    assert.ok(plain.cards.length >= 1);
    assert.ok(!plain.notes.some((n: string) => /alerjen/i.test(n)), 'tercih yokken alerjen notu olmamalı');
    const pref = await ask(s.base, body('Kahve öner lütfen', { prefs: { cuisines: [], avoid: ['gluten'] } }));
    assert.match(JSON.stringify([pref.reply, pref.notes]), /alerjen/i);
    assert.doesNotMatch(JSON.stringify([pref.reply, pref.notes, pref.cards]), /güvenle|alerjen içermez|glutensizdir/i);
  } finally {
    await s.close();
  }
});

test('M08 · örnek menü ürünü gerçek menü gibi tanıtılmaz: kartta, gerekçede, yanıtta ve notta "örnek menü" yazar', async () => {
  const s = await start();
  try {
    // M26.1: Neya artık gerçek menüsüyle listeleniyor; örnek menü durumunu Kurtuluş Pide (kaynağı bulunamadı) taşır
    const j = await ask(s.base, body('Kurtuluş Pide’de ne var?'));
    assert.ok(j.cards.length >= 1);
    const ny = await ask(s.base, body('Neya Street Food’da ne var?', {}, { limit: 100_000, dayRemaining: 120_000, dayBudget: 150_000 }));
    assert.ok(ny.cards.length >= 1);
    assert.ok(ny.cards.every((c: { sample?: boolean; estimated?: boolean; delivery?: boolean }) => !c.sample && !c.estimated && c.delivery === true));
    assert.doesNotMatch(ny.reply, /Örnek menü/);
    assert.ok(j.cards.every((c: { sample?: boolean; estimated?: boolean; reason: string }) => c.sample === true && c.estimated === true && /örnek menü/.test(c.reason)));
    assert.match(j.reply, /Örnek menü/);
    assert.ok(j.notes.some((n: string) => /işletmenin kendi menüsünden değildir/.test(n)));
    // Genel soruda sıra: doğrulanmış → marka → örnek
    const g = await ask(s.base, body('Bugün ne yesem acaba?'));
    const tier = (c: { sample?: boolean; estimated?: boolean }) => (c.sample ? 2 : c.estimated ? 1 : 0);
    assert.equal(tier(g.cards[0]), 0);
  } finally {
    await s.close();
  }
});

test('M08 · önceki mesajlar: kısa devam isteği son isteğin konusunu korur; yeni konu yazılınca korumaz', async () => {
  const base = body('Daha ekonomik seçenek göster', { history: [{ role: 'user', text: 'Burger King’de ne yiyebilirim?' }, { role: 'assistant', text: 'İşte seçenekler' }] });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  assert.match(withContext(base as any).message, /Burger King/);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  assert.equal(withContext(body('Pizza öner', { history: base.history }) as any).message, 'Pizza öner');
  const s = await start();
  try {
    const j = await ask(s.base, base);
    assert.ok(j.cards.length >= 1);
    assert.ok(j.cards.every((c: { venueId: string }) => c.venueId === 'bnd-liman-avm-burger-king'), 'devam isteği aynı işletmede kalmalı');
    const first = await ask(s.base, body('Burger King’de ne yiyebilirim? ', {}));
    assert.ok(j.cards[0].total <= first.cards[0].total, '"daha ekonomik" daha pahalı bir ürün getirmemeli');
  } finally {
    await s.close();
  }
});

test('M08 · planlanan yemekler: plan sorusunda listelenir; alan gönderilmezse (eski istemci) istek yine geçerlidir', async () => {
  const s = await start();
  try {
    const j = await ask(s.base, body('Planımda ne var?', { planned: [{ name: 'Türk Kahvesi', venue: 'Palas Kahve', price: 14_000, meal: 'Öğle', estimated: false }] }));
    assert.match(j.reply, /Türk Kahvesi \(Palas Kahve, 140\s₺\)/);
    const old = await ask(s.base, body('Planımda neler var?'));
    assert.match(old.reply, /Henüz plana eklenmiş yemek yok/);
    const rec = await ask(s.base, body('Öğle için ne yesem?', { planned: [{ name: 'Türk Kahvesi', venue: 'Palas Kahve', price: 14_000, meal: 'Öğle', estimated: false }] }));
    assert.match(rec.reply, /planında zaten Türk Kahvesi var/);
  } finally {
    await s.close();
  }
});
