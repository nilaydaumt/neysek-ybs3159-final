// NEYSEK uçtan uca testleri için yerel API: GERÇEK NEYSEK sunucu kodu + bellek içi sahte Supabase.
// - Katalog depodaki doğrulanmış kopyadan gelir (server/data/verified-bandirma.json).
// - Supabase'e giden her istek bu dosyadaki sahte fetch'e düşer; ağa çıkmaz, canlı veritabanına yazmaz.
// - .env okunmaz; anahtar alanlarına zararsız yer tutucular verilir.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../../server/src/app.ts';
import { loadConfig } from '../../server/src/config.ts';
import { loadEstimatedMenus } from '../../server/src/providers/estimated.ts';
import { createVerifiedCatalog } from '../../server/src/providers/verified.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const raw = JSON.parse(readFileSync(join(root, 'server', 'data', 'verified-bandirma.json'), 'utf8'));
const port = Number(process.env.E2E_API_PORT ?? 8799);
const webOrigin = `http://127.0.0.1:${process.env.E2E_WEB_PORT ?? 5199}`;

const dj = (name: string) => JSON.parse(readFileSync(join(root, 'src', 'data', 'delivery', name), 'utf8'));
const deliveryRows = (() => {
  const platforms = (dj('platforms.json').platforms as { id: string; name: string; kind: string; brandColor: string | null; webUrl: string | null; allowedDomains: string[]; isActive: boolean; sortOrder: number }[])
    .filter((p) => p.isActive)
    .map((p) => ({ id: p.id, name: p.name, kind: p.kind, logo_key: null, brand_color: p.brandColor, web_url: p.webUrl, allowed_domains: p.allowedDomains, is_active: true, sort_order: p.sortOrder }));
  const active = new Set(platforms.map((p) => p.id));
  const links = (dj('links.json').links as { restaurantId: string; platformId: string; restaurantUrl: string | null; branchVerified: boolean; isActive: boolean; lastVerifiedAt: string | null; verificationStatus: string }[])
    .filter((l) => l.isActive && active.has(l.platformId) && !['broken', 'unverified'].includes(l.verificationStatus))
    .map((l) => ({ platform_id: l.platformId, restaurant_url: l.restaurantUrl, branch_verified: l.branchVerified, is_active: true, last_verified_at: l.lastVerifiedAt, verification_status: l.verificationStatus, branches: { slug: l.restaurantId } }));
  return { platforms, links };
})();

const fakeSupabase = (async (input: string | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  if (url.hostname !== 'fake-supabase.invalid') throw new TypeError(`e2e: dış ağ isteği engellendi (${url.hostname})`);
  const method = init?.method ?? 'GET';
  // M49.1: sipariş platformları ve bağlantıları — yerel dosyalardan, RLS'nin ziyaretçiye gösterdiği kadarıyla (yalnız aktifler)
  if (method === 'GET' && url.pathname === '/rest/v1/delivery_platforms') return new Response(JSON.stringify(deliveryRows.platforms), { status: 200, headers: { 'Content-Type': 'application/json' } });
  if (method === 'GET' && url.pathname === '/rest/v1/restaurant_delivery_links') return new Response(JSON.stringify(deliveryRows.links), { status: 200, headers: { 'Content-Type': 'application/json' } });
  // Misafir akışı: okumalar boş liste, yazmalar bellekte kabul edilmiş gibi döner (hiçbir yere kaydedilmez)
  if (method === 'GET') return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
  return new Response(null, { status: 201 });
}) as typeof fetch;

const cfg = loadConfig({
  SUPABASE_URL: 'https://fake-supabase.invalid',
  SUPABASE_PUBLISHABLE_KEY: 'e2e-placeholder',
  ALLOWED_ORIGINS: webOrigin,
  ALLOW_NULL_ORIGIN: 'false',
  ASSISTANT_STATE_FILE: 'memory',
  PORT: String(port),
  AUTH_RATE_LIMIT_PER_MIN: '100',
  RATE_LIMIT_PER_MIN: '5000',
  GEOCODER: 'nominatim',
  GEOCODER_ENDPOINT: 'https://fake-nominatim.invalid',
  OSM_USER_AGENT: 'neysek-e2e-test/1.0',
});
// M15: konumdan mahalle bulma testleri için SAHTE Nominatim (ağa çıkılmaz). Yanıt, gerçek servisin "address" biçimindedir.
//  40.352, 27.970 (ilçe merkezi) → Hacı Yusuf Mahallesi · 40.335, 27.938 ve 40.37'nin kuzeyi (körfez) → listede olmayan bir ad (mahalle belirlenemez)
//  Not (GPS düzeltmesi): uygulama önce CİHAZDAKİ mahalle sınırlarına bakar; bu sahte servise yalnız sınırların dışındaki noktalar gelir.
const fakeNominatim = (async (input: string | URL) => {
  const url = new URL(String(input));
  if (url.hostname !== 'fake-nominatim.invalid') throw new TypeError(`e2e: dış ağ isteği engellendi (${url.hostname})`);
  const lat = Number(url.searchParams.get('lat'));
  const address = Math.abs(lat - 40.335) < 0.002 || lat > 40.37 ? { suburb: 'Bilinmeyen Semt', town: 'Bandırma', province: 'Balıkesir' } : { road: 'Paşakent Caddesi', suburb: 'Hacıyusuf Mahallesi', town: 'Bandırma', province: 'Balıkesir', country: 'Türkiye' };
  return new Response(JSON.stringify({ address }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}) as typeof fetch;

createServer(createApp(cfg, { fetchImpl: fakeSupabase, geocodeFetch: fakeNominatim, verified: createVerifiedCatalog(raw, { estimated: loadEstimatedMenus() }), log: () => {} })).listen(port, '127.0.0.1', () =>
  console.log(`e2e api :${port}`),
);
