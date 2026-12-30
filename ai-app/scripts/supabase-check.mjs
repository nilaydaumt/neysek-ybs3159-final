#!/usr/bin/env node
/**
 * NEYSEK · Supabase bağlantı ve güvenlik denetimi (SALT OKUNUR).  Kullanım:  npm run db:check
 *
 * - server/.env dosyasını sunucuyla AYNI yöntemle okur (process.loadEnvFile). Adres, proje kimliği ve anahtarlar
 *   ekrana YAZILMAZ; yalnız "tanımlı/doğru/yanlış" sonuçları gösterilir.
 * - Doğru projeye bağlanıldığı, adres içindeki proje kimliğinin SHA-256 parmak izi ile doğrulanır (kimliğin kendisi
 *   kodda yoktur).
 * - Veri DEĞİŞTİREMEZ: okumalar GET; yazma denemeleri boş gövdeyle ([]) ya da hiçbir satırla eşleşmeyen sıfır UUID
 *   filtresiyle yapılır. İzin verilse bile tek satır değişmez; beklenen sonuç zaten "yetki yok" hatasıdır.
 * - Yalnız ziyaretçi (publishable/anon) anahtarı kullanılır; gizli anahtar (secret/service_role) KULLANILMAZ.
 * - Ücretsiz planda birkaç küçük istek: kota etkisi ihmal edilebilir.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** NEYSEK projesinin kimlik parmak izi (sha256). Kimliğin kendisi bilerek burada değil. */
const NEYSEK_REF_SHA256 = '5ffb13b78280701ea7a93f3afe6ee485a6e5c7e172dd29741a0b22b25495df3f';
const ZERO = '00000000-0000-0000-0000-000000000000';

try {
  process.loadEnvFile(join(ROOT, 'server', '.env'));
} catch {
  /* yoksa ortam değişkenleri */
}
const url = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const pub = (process.env.SUPABASE_PUBLISHABLE_KEY ?? '').trim();
const secretSet = !!(process.env.SUPABASE_SECRET_KEY ?? '').trim();

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const finish = () => {
  const w = Math.max(...results.map((r) => r.name.length));
  for (const r of results) console.log(`${r.ok ? '✔' : '✖'} ${r.name.padEnd(w)}  ${r.detail}`);
  const bad = results.filter((r) => !r.ok).length;
  console.log(bad ? `\n✖ ${bad} denetim başarısız.` : `\n✔ Tüm denetimler geçti (${results.length}).`);
  process.exit(bad ? 1 : 0);
};

// 1) Yapılandırma
check('SUPABASE_URL tanımlı', !!url, url ? '(değer gizli)' : 'server/.env içinde boş');
check('SUPABASE_PUBLISHABLE_KEY tanımlı', !!pub, pub ? '(değer gizli)' : 'server/.env içinde boş');
check('Anahtar türü ziyaretçi anahtarı', !pub || pub.startsWith('sb_publishable_') || /^eyJ/.test(pub), pub.startsWith('sb_secret_') ? 'GİZLİ anahtar girilmiş! Publishable anahtarı kullanın' : '');
check('Gizli anahtar (secret) gerekmiyor', true, secretSet ? 'tanımlı — bu aşamada kullanılmıyor; gerekmedikçe boş bırakın' : 'tanımsız (önerilen)');
if (!url || !pub) finish();

// 2) Doğru proje mi?
let ref = '';
try {
  const h = new URL(url);
  const m = /^([a-z0-9]{20})\.supabase\.co$/.exec(h.hostname);
  ref = m?.[1] ?? '';
  check('Adres biçimi (https://<kimlik>.supabase.co)', h.protocol === 'https:' && !!ref, ref ? '' : 'beklenmeyen biçim');
} catch {
  check('Adres biçimi', false, 'geçersiz URL');
}
const fp = createHash('sha256').update(ref).digest('hex');
check('Bağlanılan proje NEYSEK', fp === NEYSEK_REF_SHA256, fp === NEYSEK_REF_SHA256 ? 'parmak izi eşleşti' : 'FARKLI PROJE — server/.env değerlerini NEYSEK projesinden alın');
if (fp !== NEYSEK_REF_SHA256) finish();

// 3) İstek yardımcıları (zaman aşımlı)
const rest = async (path, { method = 'GET', body, key = pub, headers = {} } = {}) => {
  const ctl = AbortSignal.timeout(15_000);
  const h = { ...headers };
  // Sunucuyla aynı: ziyaretçi isteklerinde yalnız apikey başlığı (publishable anahtar JWT değildir)
  if (key) h.apikey = key;
  if (body !== undefined) h['Content-Type'] = 'application/json';
  try {
    const r = await fetch(`${url}${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl });
    let json = null;
    try {
      json = await r.json();
    } catch {
      /* gövde yok */
    }
    return { status: r.status, json, range: r.headers.get('content-range') };
  } catch (e) {
    return { status: 0, json: null, error: e?.name === 'TimeoutError' ? 'zaman aşımı' : 'ağ hatası' };
  }
};
const denied = (r) => r.status === 401 || r.status === 403 || (r.status >= 400 && r.json?.code === '42501');

// 4) Salt okunur bağlantı testleri
const health = await rest('/auth/v1/health');
check('Bağlantı (kimlik doğrulama servisi)', health.status === 200, health.status ? `HTTP ${health.status}` : health.error);
for (const t of ['restaurants', 'branches', 'dishes', 'dish_prices', 'budget_dish_prices', 'branch_rating_stats', 'reviews']) {
  const r = await rest(`/rest/v1/${t}?select=*&limit=1`, { headers: { Prefer: 'count=exact' } });
  const n = r.range?.split('/')[1] ?? '?';
  check(`Okuma: ${t}`, r.status === 200 || r.status === 206, r.status === 200 || r.status === 206 ? `${n} satır görünür` : `HTTP ${r.status}`);
}

// 5) Yetkisiz erişim denemeleri (veri değiştiremez)
check('Anahtarsız istek reddedilir', [401, 403].includes((await rest('/rest/v1/restaurants?select=id&limit=1', { key: '' })).status));
check('Geçersiz anahtar reddedilir', [401, 403].includes((await rest('/rest/v1/restaurants?select=id&limit=1', { key: 'gecersiz-deneme-anahtari' })).status));
check('Ziyaretçi restoran EKLEYEMEZ', denied(await rest('/rest/v1/restaurants', { method: 'POST', body: [] })), '(boş gövde: satır eklenemez)');
check('Ziyaretçi fiyat DEĞİŞTİREMEZ', denied(await rest(`/rest/v1/dish_prices?id=eq.${ZERO}`, { method: 'PATCH', body: { price_kurus: 1 } })), '(hiçbir satırla eşleşmeyen filtre)');
check('Ziyaretçi yorum SİLEMEZ', denied(await rest(`/rest/v1/reviews?id=eq.${ZERO}`, { method: 'DELETE' })), '(hiçbir satırla eşleşmeyen filtre)');
check('Ziyaretçi ek ücret EKLEYEMEZ', denied(await rest('/rest/v1/menu_fees', { method: 'POST', body: [] })));
check('Ziyaretçi puan özeti YAZAMAZ', denied(await rest('/rest/v1/branch_rating_stats', { method: 'POST', body: [] })));
const fav = await rest('/rest/v1/favorites?select=id&limit=1');
check('Ziyaretçi başkalarının favorilerini göremez', denied(fav) || (fav.status === 200 && Array.isArray(fav.json) && fav.json.length === 0));
const rpc = await rest('/rest/v1/rpc/branch_is_public', { method: 'POST', body: { b: ZERO } });
check('Yardımcı güvenlik fonksiyonu API\'ye kapalı', rpc.status === 404 || denied(rpc), `HTTP ${rpc.status}`);

// 6) Aktarılan veri — beklenen değerler doğrulanmış veri setinden (server/data/verified-bandirma.json) hesaplanır
const data = JSON.parse(readFileSync(join(ROOT, 'server', 'data', 'verified-bandirma.json'), 'utf8'));
const venues = data.venues.filter((v) => v.verification?.status === 'verified');
const isCurrent = (v) => (v.menu?.source.priceStatus ?? (v.menu?.source.kind === 'official_site' ? 'current' : 'unconfirmed')) === 'current';
const want = {
  restaurants: new Set(venues.map((v) => v.brand?.id ?? v.id)).size,
  branches: venues.length,
  dishes: venues.reduce((n, v) => n + (v.menu?.items.length ?? 0), 0),
  dish_prices: venues.reduce((n, v) => n + (v.menu?.items.length ?? 0), 0),
  budget_dish_prices: venues.filter(isCurrent).reduce((n, v) => n + (v.menu?.items.length ?? 0), 0),
  menu_fees: venues.reduce((n, v) => n + (v.menu?.fees?.length ?? 0), 0),
};
const count = async (path) => {
  const r = await rest(`/rest/v1/${path}${path.includes('?') ? '&' : '?'}limit=1`, { headers: { Prefer: 'count=exact' } });
  return r.status === 200 || r.status === 206 ? Number(r.range?.split('/')[1]) : NaN;
};
const labels = { restaurants: 'marka', branches: 'şube', dishes: 'ürün', dish_prices: 'fiyat', budget_dish_prices: 'bütçede kullanılabilir fiyat', menu_fees: 'ek ücret' };
for (const [t, n] of Object.entries(want)) {
  const got = await count(`${t}?select=*`);
  check(`Veri: ${labels[t]} sayısı`, got === n, `${Number.isNaN(got) ? 'okunamadı' : got} / beklenen ${n}`);
}
const unconfirmed = venues.filter((v) => v.menu && !isCurrent(v)).length;
const gotUnc = await count('menu_sources?select=id&price_status=eq.unconfirmed');
check('Veri: teyitsiz fiyat kaynağı', gotUnc === unconfirmed, `${gotUnc} / beklenen ${unconfirmed} (bütçeye girmez)`);
// Teyitsiz fiyatlı şubelerin ürünleri bütçe görünümünde OLMAMALI
const uncSlugs = venues.filter((v) => v.menu && !isCurrent(v)).map((v) => v.id);
const ub = await rest(`/rest/v1/branches?select=id&slug=in.(${uncSlugs.join(',')})`);
const ubIds = Array.isArray(ub.json) ? ub.json.map((x) => x.id) : [];
const ud = ubIds.length ? await rest(`/rest/v1/dishes?select=id&branch_id=in.(${ubIds.join(',')})`) : { json: [] };
const udIds = Array.isArray(ud.json) ? ud.json.map((x) => x.id) : [];
const inBudget = udIds.length ? await count(`budget_dish_prices?select=dish_id&dish_id=in.(${udIds.join(',')})`) : 0;
check('Veri: teyitsiz fiyatlar bütçe önerisine girmiyor', ubIds.length === uncSlugs.length && inBudget === 0, `${uncSlugs.length} şube, bütçede ${inBudget} ürün`);
const fees = await rest('/rest/v1/menu_fees?select=per');
check('Veri: belirsiz ek ücret "kesin" sayılmıyor', Array.isArray(fees.json) && fees.json.every((f) => f.per === 'unspecified'));
// Onay bekleyen / doğrulanmamış işletmeler yayında OLMAMALI
const held = [...(data.pending ?? []), ...(data.proposed ?? [])].map((p) => p.name).filter(Boolean);
const names = await rest('/rest/v1/branches?select=name');
const live = new Set(Array.isArray(names.json) ? names.json.map((x) => x.name) : []);
const leaked = held.filter((n) => live.has(n));
check('Veri: onay bekleyen işletmeler yayında değil', Array.isArray(names.json) && leaked.length === 0, `${held.length} kayıt denetlendi${leaked.length ? ' — yayında: ' + leaked.length : ''}`);
finish();
