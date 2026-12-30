#!/usr/bin/env node
/**
 * NEYSEK · Uçtan uca API denetimi (SALT OKUNUR).  Kullanım:  npm run api:check
 *
 * Sunucuyu BU İŞLEMİN İÇİNDE, yalnız 127.0.0.1'de geçici bir portta başlatır (server/.env ile, `npm run server` ile aynı
 * yapılandırma) ve arayüzün kullandığı uç noktaları canlı Supabase verisiyle sınar:
 *   veri kaynağı · liste · şube seçimi · menü · bütçe kataloğu · bütçe filtresi · teyitsiz fiyat dışlama · ek ücret
 * Ayrıca canlı veritabanından gelen her menünün, doğrulanmış veri setiyle (server/data/verified-bandirma.json)
 * birebir aynı olduğunu karşılaştırır.
 *
 * - Adres, proje kimliği ve anahtarlar YAZILMAZ. Veri değiştirilmez (yalnız GET). Ücretsiz plan kotasına etkisi ihmal edilebilir.
 */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { loadConfig } from '../server/src/config.ts';
import { createApp } from '../server/src/app.ts';
import { createVerifiedCatalog } from '../server/src/providers/verified.ts';
import { fitStatus, worstCaseCost } from '../src/lib/cost.ts';

try {
  process.loadEnvFile(new URL('../server/.env', import.meta.url));
} catch {
  /* yoksa ortam değişkenleri */
}

const results: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: boolean, detail = '') => results.push({ name, ok, detail });
const notes: string[] = [];
const finish = (code?: number) => {
  const w = Math.max(...results.map((r) => r.name.length));
  for (const r of results) console.log(`${r.ok ? '✔' : '✖'} ${r.name.padEnd(w)}  ${r.detail}`);
  for (const n of notes) console.log(`   fark: ${n}`);
  const bad = results.filter((r) => !r.ok).length;
  console.log(bad ? `\n✖ ${bad} denetim başarısız.` : `\n✔ Tüm denetimler geçti (${results.length}).`);
  process.exit(code ?? (bad ? 1 : 0));
};

/** Anahtar sırasından bağımsız, değer ve DİZİ SIRASI duyarlı karşılaştırma için kanonik metin */
const canon = (x: unknown): string =>
  Array.isArray(x) ? `[${x.map(canon).join(',')}]`
  : x && typeof x === 'object' ? `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${canon((x as Record<string, unknown>)[k])}`).join(',')}}`
  : JSON.stringify(x ?? null);
/** Beklenen değer de JSON'dan geçmiş gibi (undefined alanlar düşer) — sunucu yanıtı JSON olarak geldiği için */
const asJson = (x: unknown) => (x === undefined ? null : JSON.parse(JSON.stringify(x)));
/** İlk farkın yeri (ör. "items[3].name"); sıra farkı ise bunu ayrıca söyler */
function firstDiff(a: unknown, b: unknown, path = ''): string | null {
  if (canon(a) === canon(b)) return null;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return `${path}: ${a.length} öğe / beklenen ${b.length}`;
    const sa = a.map(canon).sort().join('|'), sb = b.map(canon).sort().join('|');
    if (sa === sb) return `${path}: aynı öğeler, FARKLI SIRA`;
    for (let i = 0; i < a.length; i++) { const d = firstDiff(a[i], b[i], `${path}[${i}]`); if (d) return d; }
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b as object)])) {
      const d = firstDiff((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], path ? `${path}.${k}` : k);
      if (d) return d;
    }
  }
  return `${path || 'değer'}: ${typeof a} ${JSON.stringify(a)?.slice(0, 60)} / beklenen ${typeof b} ${JSON.stringify(b)?.slice(0, 60)}`;
}

const cfg = loadConfig();
check('Supabase yapılandırılmış', !!cfg.supabase, cfg.supabase ? '(değerler gizli)' : 'server/.env içinde SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY boş');
if (!cfg.supabase) finish();

// Yalnız bu denetim için, yalnız 127.0.0.1'de: genel istek sınırı denetimin kendi istek sayısına göre yükseltilir
// (üretim sunucusunun sınırı değişmez).
const server = createServer(createApp({ ...cfg, host: '127.0.0.1', rate: { ...cfg.rate, general: 1000 } }, { log: () => {} }));
await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const get = async (path: string): Promise<{ status: number; body: any; headers: Headers }> => {
  const r = await fetch(base + path, { signal: AbortSignal.timeout(30_000) });
  return { status: r.status, body: await r.json().catch(() => null), headers: r.headers };
};

try {
  const json = createVerifiedCatalog(); // karşılaştırma için doğrulanmış veri seti (sunucuya VERİLMEZ)
  const expectBrands = json.list({ pageSize: 30 }).total;
  const expectBranches = json.list({ pageSize: 30, groupBrands: false }).total;

  const h = await get('/api/health');
  check('Veri kaynağı Supabase', h.body?.dataSource === 'supabase', `kaynak: ${h.body?.dataSource ?? '?'}`);

  const list = await get('/api/venues?pageSize=30');
  check('Liste canlı veritabanından okunuyor', list.status === 200 && list.headers.get('x-neysek-data-source') === 'supabase', `HTTP ${list.status}${list.body?.error ? ' ' + list.body.error : ''}`);
  if (list.status !== 200) finish();
  check('Liste güncel (önbellekten eski veri değil)', list.body.stale === false);
  check('Marka kartı sayısı', list.body.total === expectBrands, `${list.body.total} / beklenen ${expectBrands}`);
  check('Demo/örnek kayıt yok', list.body.venues.every((v: { source: { isDemo: boolean } }) => v.source?.isDemo === false));

  // Tüm şubeler: her kart ve şubesi ayrı ayrı açılır
  const ids: string[] = [];
  for (const v of list.body.venues) {
    const one = await get(`/api/venues/${v.id}`);
    for (const b of one.body?.venue?.branches ?? []) ids.push(b.id);
  }
  check('Şube sayısı', new Set(ids).size === expectBranches, `${new Set(ids).size} / beklenen ${expectBranches}`);

  // Şube seçimi (Kent Lokantası: tek marka, iki şube)
  const kentCard = list.body.venues.find((v: { brandId: string }) => v.brandId === 'kent-lokantasi');
  check('Kent Lokantası tek kartta, 2 şube', kentCard?.branchCount === 2, `şube: ${kentCard?.branchCount ?? 'yok'}`);
  const k1 = await get('/api/venues/bnd-kent-lokantasi-kurtulus');
  const k2 = await get('/api/venues/bnd-kent-lokantasi-hal');
  const sameSet = JSON.stringify(k1.body?.venue?.branches?.map((b: { id: string }) => b.id).sort()) === JSON.stringify(k2.body?.venue?.branches?.map((b: { id: string }) => b.id).sort());
  check(
    'Şube seçimi: her şube kendi adres ve menüsüyle açılır',
    k1.body?.venue?.id === 'bnd-kent-lokantasi-kurtulus' && k2.body?.venue?.id === 'bnd-kent-lokantasi-hal' && sameSet && k1.body.venue.address !== k2.body.venue.address,
  );

  // Menüler ve şube bilgileri: canlı veri = doğrulanmış veri seti (ürün SIRASI, fiyat, kategori, tür, kaynak, ek ücret)
  let menus = 0, items = 0;
  const diff: string[] = [], vdiff: string[] = [];
  for (const id of new Set(ids)) {
    const m = await get(`/api/venues/${id}/menu`);
    const d = firstDiff(m.body?.menu ?? null, asJson(json.menu(id)));
    if (d) diff.push(`${id} → ${d}`);
    if (m.body?.menu) (menus++, (items += m.body.menu.items.length));
    const v = await get(`/api/venues/${id}`);
    const dv = firstDiff(v.body?.venue ?? null, asJson(json.get(id)));
    if (dv) vdiff.push(`${id} → ${dv}`);
  }
  check('Menüler doğrulanmış veri setiyle birebir aynı', diff.length === 0, diff.length ? `farklı: ${diff.length} şube` : `${menus} menü, ${items} ürün`);
  check('Şube bilgileri doğrulanmış veri setiyle birebir aynı', vdiff.length === 0, vdiff.length ? `farklı: ${vdiff.length} şube` : `${new Set(ids).size} şube`);
  notes.push(...[...diff, ...vdiff].slice(0, 12));
  const kentMenu = (await get('/api/venues/bnd-kent-lokantasi-hal/menu')).body?.menu;
  check('Kent fiyatı "teyit edilmedi" olarak işaretli', kentMenu?.priceStatus === 'unconfirmed');

  // Bütçe kataloğu ve filtresi
  const cat = await get('/api/catalog');
  check('Bütçe kataloğu canlı veritabanından', cat.status === 200 && cat.body?.dataSource === 'supabase', `HTTP ${cat.status}`);
  const entries: { venue: { id: string }; menu: { priceStatus: string; items: { price: number; name: string }[]; fees?: { amount: number; label: string; per: 'item' | 'person' | 'order' | 'unspecified' }[] } }[] = cat.body?.entries ?? [];
  check('Teyitsiz fiyatlar bütçe önerisine girmiyor', entries.length > 0 && entries.every((e) => e.menu.priceStatus === 'current' && !e.venue.id.startsWith('bnd-kent')), entries.map((e) => e.venue.id).join(', '));
  const budgetItems = entries.reduce((n, e) => n + e.menu.items.length, 0);
  const expectBudget = json.catalog().reduce((n, e) => n + e.menu.items.length, 0);
  check('Bütçede kullanılabilir ürün sayısı', budgetItems === expectBudget, `${budgetItems} / beklenen ${expectBudget}`);
  const callia = entries.find((e) => e.venue.id === 'bnd-callia-coffee');
  const fee = callia?.menu.fees?.[0];
  check('Callia servis ücreti belirsiz olarak korunuyor', fee?.amount === 6000 && fee?.per === 'unspecified');

  // Bütçe filtresi: uygulamanın kullandığı fitStatus ile (belirsiz ücret en kötü durumda bir kez)
  const LIMIT = 25_000; // 250 TL
  const dishes = entries.flatMap((e) =>
    e.menu.items.map((i) => ({ venue: e.venue.id, name: i.name, price: i.price, ...(e.menu.fees?.[0] ? { possibleFee: { amount: e.menu.fees[0].amount, label: e.menu.fees[0].label, per: e.menu.fees[0].per } } : {}) })),
  );
  const fits = dishes.filter((d) => fitStatus(d, LIMIT) === 'fits');
  const maybe = dishes.filter((d) => fitStatus(d, LIMIT) === 'maybe');
  check(
    'Bütçe filtresi (250 TL)',
    fits.length > 0 && fits.every((d) => worstCaseCost(d) <= LIMIT) && maybe.every((d) => d.venue === 'bnd-callia-coffee' && d.price <= LIMIT),
    `${fits.length} ürün kesin sığar, ${maybe.length} ürün yalnız servis ücreti alınmazsa`,
  );

  // Var olmayan / onay bekleyen kayıt
  check('Doğrulanmamış işletme açılmıyor', (await get('/api/venues/bnd-oncu-doner')).status === 404);
} catch (e) {
  check('Beklenmeyen hata', false, (e as Error)?.name ?? 'Error');
} finally {
  server.close();
}
finish();
