// GPS düzeltmesi (27 Ara): konumdan mahalle CİHAZDA, uygulamayla gelen mahalle sınırlarından bulunur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mahalleId } from '../src/lib/geo';
import { locateMahalle, mahalleShapeStats, MAHALLE_SINIR_KAYNAK, NEAR_M } from '../src/lib/mahalleLocate';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const official = (JSON.parse(src('server/data/bandirma-mahalleler.json')) as { mahalleler: { name: string }[] }).mahalleler;

test('GPS · sınır verisi: resmî listedeki 55 mahallenin 55\'i için sınır var; kaynak ve lisans kayıtlı', () => {
  const stats = mahalleShapeStats();
  assert.equal(stats.length, 55);
  assert.deepEqual(new Set(stats.map((s) => s.id)), new Set(official.map((m) => mahalleId(m.name))));
  assert.ok(stats.every((s) => s.points >= 4), 'her sınır en az 4 köşe');
  const meta = (JSON.parse(src('src/data/mahalle-sinirlari.json')) as { meta: Record<string, string> }).meta;
  assert.match(meta.attribution, /OpenStreetMap/);
  assert.match(meta.license, /ODbL/);
  assert.match(meta.fetchedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(MAHALLE_SINIR_KAYNAK, /OpenStreetMap/);
});

test('GPS · doğrulama: adresi bilinen gerçek işletmelerin koordinatı, adresindeki mahallenin sınırına düşer', () => {
  const venues = (JSON.parse(src('server/data/verified-bandirma.json')) as { venues: { id: string; location?: { lat?: number; lon?: number; neighbourhood?: string } }[] }).venues;
  const known = venues.filter((v) => v.location?.lat != null && /Mahalle/.test(v.location?.neighbourhood ?? ''));
  assert.ok(known.length >= 6);
  for (const v of known) {
    const hit = locateMahalle({ lat: v.location!.lat!, lon: v.location!.lon! });
    assert.ok(hit, v.id);
    assert.equal(`${hit!.name} Mahallesi`, v.location!.neighbourhood, v.id);
    assert.equal(hit!.how, 'inside', v.id);
  }
});

test('GPS · merkez, kırsal mahalle, deniz ve ilçe dışı: tahmin yok — sınırların dışında null', () => {
  assert.equal(locateMahalle({ lat: 40.35212345, lon: 27.97054321 })?.id, 'mah:haydar-cavus-mahallesi');
  assert.equal(locateMahalle({ lat: 40.345, lon: 27.86 })?.id, 'mah:edincik-mahallesi');
  // İlçe merkezine 15 km'den uzak kırsal mahalle de bulunur
  assert.equal(locateMahalle({ lat: 40.12, lon: 28.12 })?.id, 'mah:aksakal-mahallesi');
  assert.equal(locateMahalle({ lat: 40.375, lon: 27.955 }), null, 'körfezin ortası');
  assert.equal(locateMahalle({ lat: 41.0082, lon: 28.9784 }), null, 'İstanbul');
  assert.equal(locateMahalle(null), null);
  assert.equal(locateMahalle({ lat: NaN, lon: 27.9 }), null);
  assert.ok(NEAR_M <= 200);
});

test('GPS · her mahallenin kendi iç noktası kendisine düşer (55/55)', () => {
  const items = (JSON.parse(src('src/data/mahalle-sinirlari.json')) as { items: { name: string; d: string }[] }).items;
  let ok = 0;
  for (const it of items) {
    let la = 0;
    let lo = 0;
    const ring = it.d.split(' ').map((s) => {
      const [a, b] = s.split(',').map(Number);
      la += a;
      lo += b;
      return { lat: la / 1e5, lon: lo / 1e5 };
    });
    // Sınırın içindeki bir nokta: köşe üçlülerinin ağırlık merkezlerinden, bu mahalleye "inside" düşen ilki
    let found = false;
    for (let i = 0; i < ring.length && !found; i++) {
      for (let k = 2; k < ring.length && !found; k += 3) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        const c = ring[(i + k) % ring.length];
        const p = { lat: (a.lat + b.lat + c.lat) / 3, lon: (a.lon + b.lon + c.lon) / 3 };
        const h = locateMahalle(p);
        if (h?.how === 'inside' && h.id === mahalleId(it.name) && h.edgeM > 5) found = true;
      }
    }
    if (found) ok++;
    else assert.fail(`${it.name}: kendi sınırında iç nokta bulunamadı`);
  }
  assert.equal(ok, 55);
});

test('GPS · gizlilik ve akış: mahalle bulma ağ/depolama kullanmaz; konum yüksek doğrulukla bir kez sorulur; öneri onaysız seçilmez', () => {
  const lib = src('src/lib/mahalleLocate.ts').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.doesNotMatch(lib, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|navigator\./);
  const pos = src('src/features/location/position.ts');
  assert.match(pos, /enableHighAccuracy: true/);
  assert.doesNotMatch(pos, /watchPosition/);
  const store = src('src/features/location/locationStore.ts');
  assert.match(store, /locateMahalle\(fix\)/);
  assert.match(store, /\.\.\.roundCoords\(fix\)/, 'geriye yalnız yuvarlanmış konum döner');
  const layer = src('src/features/location/LocationLayer.tsx');
  // Öneri kutusu: seçim yalnız "Evet, bu mahalle" ile yapılır
  assert.match(layer, /data-nl="suggest-yes"/);
  assert.match(layer, /setSuggest\(\{ area, attribution/);
  assert.match(layer, /Mahallen bu cihazda bulunur/);
});
