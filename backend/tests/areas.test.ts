// M15: konum seçenekleri YALNIZ Bandırma'nın resmî 55 mahallesidir (genel bölge ve AVM yok). İşletme sayısı/merkez yalnız
// doğrulanmış işletmelerden gelir. Konumdan mahalle bulma (tersine coğrafi kodlama) varsayılan kapalıdır ve tahmin yapmaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { areaKey, distanceM, findMahalle, mahalleId, mahalleLabel, nearestArea, normalizeAreaName, BANDIRMA_CENTER } from '../../ai-app/src/lib/geo.ts';
import { createVerifiedCatalog, loadVerified, officialMahalleler } from '../src/providers/verified.ts';
import { isArchivedVenue } from '../src/catalogArchive.ts';
import { createLocator, mahalleFromAddress, type GeocoderConfig } from '../src/geocode.ts';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';

const catalog = createVerifiedCatalog(loadVerified());
const areas = catalog.areas();
const official = officialMahalleler();

test('mahalleler: resmî 55 mahallenin tamamı ve YALNIZ onlar seçilebilir; işletme sayısı ve merkez doğrulanmış işletmelerden gelir', () => {
  assert.equal(official.length, 55);
  assert.equal(new Set(official.map((m) => areaKey(m.name))).size, 55);
  assert.equal(areas.length, 55);
  assert.ok(areas.every((a) => a.kind === 'mahalle'));
  assert.equal(new Set(areas.map((a) => a.id)).size, 55);
  const venues = loadVerified().venues.filter((v) => !isArchivedVenue(v.id));
  for (const a of areas) {
    const inArea = venues.filter((v) => {
      const d = findMahalle(normalizeAreaName(v.location?.neighbourhood ?? v.addressOnly?.neighbourhood), official);
      return !!d && mahalleId(d.name) === a.id;
    });
    assert.equal(a.count, inArea.length, a.label);
    const pts = inArea.filter((v) => v.location);
    if (!pts.length) assert.equal(a.center, null, `${a.label}: koordinatlı işletme yokken merkez uydurulmamalı`);
    else assert.ok(pts.every((v) => distanceM(a.center!, v.location!) < 3000), `${a.label}: merkez işletmelerinden uzak`);
  }
  assert.ok(areas.filter((a) => a.count === 0).length >= 40, 'işletmesi olmayan mahalleler de listede');
});

test('mahalleler: genel bölge, AVM ve kampüs seçenek DEĞİLDİR; liste alfabetiktir', () => {
  for (const bad of ['Liman AVM', 'Kampüs çevresi', 'Sahil yolu', 'Merkez', 'Çarşı yolu']) {
    assert.equal(areas.some((a) => areaKey(a.label) === areaKey(bad)), false, bad);
    assert.equal(findMahalle(bad, official), null, bad);
  }
  const labels = areas.map((a) => a.label);
  assert.deepEqual(labels, [...labels].sort((x, y) => x.localeCompare(y, 'tr', { numeric: true })));
  assert.deepEqual(labels.slice(0, 4), ['17 Eylül Mahallesi', '100. Yıl Mahallesi', '600 Evler Mahallesi', 'Akçapınar Mahallesi']);
  assert.ok(labels.includes('Yeni Mahalle') && !labels.includes('Yeni Mahalle Mahallesi'));
});

test('mahalleler: belediye yazımı ile İçişleri envanteri/adres yazımı aynı mahalleye eşlenir', () => {
  const same = (a: string, b: string) => assert.equal(findMahalle(a, official)?.name, findMahalle(b, official)?.name ?? '-', `${a} = ${b}`);
  same('Haydar Çavuş Mahallesi', 'Haydarçavuş');
  same('Hacı Yusuf Mah.', 'Hacıyusuf Mahallesi');
  same('17 Eylül Mahallesi', 'Onyedieylül');
  same('600 Evler', 'Altıyüzevler Mahallesi');
  same('Sahil Yenice Mahallesi', 'Yenice');
  same('Yeni Mahalle', 'Yeni');
  same('Yeşilçomlu', 'Yeşilçonlu Mahallesi');
  same('Çakıl Mahallesi', 'Çakılköy');
  assert.notEqual(findMahalle('Yeni Yenice', official)?.name, findMahalle('Yenice', official)?.name);
  assert.equal(mahalleLabel('Yeni'), 'Yeni Mahalle');
  const hc = areas.find((a) => a.label === 'Haydar Çavuş Mahallesi')!;
  assert.equal(hc.count, 3);
  assert.ok(areas.some((a) => a.label === '17 Eylül Mahallesi' && a.count === 0), 'arşivlenen şubenin mahallesi listede kalır ama işletme sayısı 0');
  assert.equal(areas.filter((a) => /Haydar/.test(a.label)).length, 1, 'aynı mahalle iki kez listelenmez');
});

test('seçilen mahalle ne olursa olsun katalog aynıdır (mahalle katalogu süzmez)', () => {
  const all = catalog.list({ pageSize: 30 }).total;
  assert.ok(all > 0);
  const empty = areas.find((a) => a.count === 0 && !a.center)!;
  assert.ok(empty);
  // Merkezi olmayan mahallede koordinat gönderilmez → aynı liste; merkezi olan mahallede yalnız SIRA değişebilir, toplam değişmez
  const withCenter = areas.find((a) => a.center)!;
  assert.equal(catalog.list({ lat: withCenter.center!.lat, lon: withCenter.center!.lon, pageSize: 30 }).total, all);
  assert.equal(catalog.catalog({ includeEstimated: true }).length, catalog.catalog({ includeEstimated: true }).length);
});

test('en yakın mahalle yardımcı işlevi yalnız merkezi bilinen mahalleleri kullanır (konum akışında mahalle ATAMAZ)', () => {
  const ilce = nearestArea(BANDIRMA_CENTER, areas)!;
  assert.ok(ilce.area.center);
  assert.ok(ilce.distanceM < 1000);
});

/* ───────── Konumdan mahalle (tersine coğrafi kodlama) ───────── */
const GEO: GeocoderConfig = { provider: 'nominatim', endpoint: 'https://nominatim.example.invalid', userAgent: 'neysek-test/1.0 (test)', timeoutMs: 500 };
const reply = (address: unknown, status = 200) => new Response(JSON.stringify({ address }), { status, headers: { 'Content-Type': 'application/json' } });

test('adres → mahalle: yalnız Bandırma ilçesi ve resmî listedeki ad kabul edilir; sokak adı mahalle sayılmaz', () => {
  assert.equal(mahalleFromAddress({ suburb: 'Hacıyusuf Mahallesi', town: 'Bandırma' }, official)?.name, 'Hacı Yusuf');
  assert.equal(mahalleFromAddress({ quarter: 'Paşakent', county: 'Bandırma' }, official)?.name, 'Paşakent');
  assert.equal(mahalleFromAddress({ village: 'Çakılköy', county: 'Bandırma' }, official)?.name, 'Çakıl');
  assert.equal(mahalleFromAddress({ suburb: 'Paşakent', town: 'Erdek' }, official), null, 'başka ilçe');
  assert.equal(mahalleFromAddress({ road: 'Edincik Caddesi', suburb: 'Bilinmeyen', town: 'Bandırma' }, official), null, 'sokak adı / listede olmayan ad');
  assert.equal(mahalleFromAddress({ town: 'Bandırma' }, official), null);
  assert.equal(mahalleFromAddress(null, official), null);
});

test('konum → mahalle: kapalıyken ve Bandırma dışında sağlayıcıya HİÇ istek gitmez', async () => {
  let calls = 0;
  const f = (async () => (calls++, reply({ suburb: 'Paşakent', town: 'Bandırma' }))) as unknown as typeof fetch;
  const off = createLocator(null, { fetchImpl: f, mahalleler: () => official });
  assert.deepEqual(await off.locate(40.352, 27.97), { status: 'disabled' });
  const on = createLocator(GEO, { fetchImpl: f, mahalleler: () => official, sleep: async () => {} });
  assert.deepEqual(await on.locate(41.0082, 28.9784), { status: 'outside' }, 'İstanbul');
  assert.equal(await on.locate('x', 27.97), null, 'geçersiz koordinat');
  assert.equal(calls, 0);
});

test('konum → mahalle: yuvarlanmış koordinat, tanıtıcı User-Agent, önbellek; eşleşme yoksa "unknown" (tahmin yok)', async () => {
  const seen: { url: URL; ua: string | null }[] = [];
  const f = (async (u: URL, init?: RequestInit) => {
    seen.push({ url: new URL(String(u)), ua: new Headers(init?.headers).get('user-agent') });
    return reply(Number(new URL(String(u)).searchParams.get('lat')) > 40.36 ? { suburb: 'Yeni Semt', town: 'Bandırma' } : { suburb: 'Hacı Yusuf Mahallesi', town: 'Bandırma' });
  }) as unknown as typeof fetch;
  const loc = createLocator(GEO, { fetchImpl: f, mahalleler: () => official, sleep: async () => {} });
  const r = await loc.locate(40.35212345, 27.97054321);
  assert.equal(r?.status, 'found');
  assert.deepEqual(r && 'mahalle' in r ? r.mahalle : null, { id: mahalleId('Hacı Yusuf'), label: 'Hacı Yusuf Mahallesi' });
  assert.equal(seen[0].url.searchParams.get('lat'), '40.352', 'kesin koordinat gönderilmez');
  assert.equal(seen[0].url.searchParams.get('lon'), '27.971');
  assert.equal(seen[0].ua, GEO.userAgent);
  assert.equal(seen[0].url.search.includes('email'), false);
  await loc.locate(40.3521, 27.9705);
  assert.equal(seen.length, 1, 'aynı (yuvarlanmış) konum yeniden sorulmaz');
  assert.deepEqual(await loc.locate(40.365, 27.97), { status: 'unknown' });
});

test('konum → mahalle: sağlayıcı hatasında "unavailable" döner ve önbelleğe alınmaz', async () => {
  let n = 0;
  const f = (async () => (++n === 1 ? reply({}, 503) : reply({ suburb: 'Levent', town: 'Bandırma' }))) as unknown as typeof fetch;
  const loc = createLocator(GEO, { fetchImpl: f, mahalleler: () => official, sleep: async () => {} });
  assert.deepEqual(await loc.locate(40.35, 27.97), { status: 'unavailable' });
  assert.equal((await loc.locate(40.35, 27.97))?.status, 'found');
});

test('yapılandırma: GEOCODER açıkça verilmedikçe ya da tanıtıcı User-Agent yokken kapalıdır', () => {
  assert.equal(loadConfig({}).geocoder, null);
  assert.equal(loadConfig({ GEOCODER: 'nominatim' }).geocoder, null, 'OSM_USER_AGENT yok');
  assert.equal(loadConfig({ GEOCODER: 'google', OSM_USER_AGENT: 'neysek/0.7 (iletisim)' }).geocoder, null, 'bilinmeyen sağlayıcı');
  const on = loadConfig({ GEOCODER: 'nominatim', OSM_USER_AGENT: 'neysek/0.7 (iletisim)' }).geocoder!;
  assert.equal(on.endpoint, 'https://nominatim.openstreetmap.org');
  assert.equal(loadConfig({ GEOCODER: 'nominatim', OSM_USER_AGENT: 'neysek/0.7 (iletisim)', GEOCODER_ENDPOINT: 'http://acik.example' }).geocoder!.endpoint, 'https://nominatim.openstreetmap.org', 'https olmayan uç reddedilir');
});

test('API: /api/areas 55 mahalle + locate durumu; POST /api/areas/locate kapalıyken "disabled", geçersiz gövdede 400, GET ile çalışmaz', async () => {
  const srv = createServer(createApp(loadConfig({ ALLOWED_ORIGINS: 'http://localhost:5173' }), { verified: catalog, log: () => {} }));
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const { port } = srv.address() as { port: number };
    const base = `http://127.0.0.1:${port}`;
    const a = (await (await fetch(`${base}/api/areas`)).json()) as { areas: unknown[]; locate: string; basis: string };
    assert.equal(a.areas.length, 55);
    assert.equal(a.locate, 'off');
    assert.equal(a.basis, 'official_mahalle_list');
    const post = (body: unknown) => fetch(`${base}/api/areas/locate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const ok = await post({ lat: 40.352, lon: 27.97 });
    assert.equal(ok.status, 200);
    assert.deepEqual(await ok.json(), { status: 'disabled' });
    assert.match(ok.headers.get('cache-control') ?? '', /no-store/);
    assert.equal((await post({ lat: 'a' })).status, 400);
    assert.notEqual((await fetch(`${base}/api/areas/locate?lat=40.352&lon=27.97`)).status, 200, 'koordinat sorgu dizgisiyle kabul edilmez');
  } finally {
    srv.close();
  }
});
