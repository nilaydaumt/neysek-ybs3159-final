// Aşama 7.2.8: GPS ve mahalle seçimi altyapısı — yalnız izole test verisiyle (tests/fixtures/konum-test.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { areaId, classifyFix, distanceM, formatDistance, inServiceArea, nearestArea, normalizeAreaName, roundCoords, BANDIRMA_CENTER, type AreaInfo } from '../src/lib/geo';

const fx = JSON.parse(readFileSync(new URL('./fixtures/konum-test.json', import.meta.url), 'utf8')) as { noktalar: { ad: string; lat: number; lon: number; accuracyM: number; beklenen: string }[] };
// Test alanları (uygulama verisi değil): merkezli iki alan, merkezsiz bir alan
const areas: AreaInfo[] = [
  { id: 'mah:a', label: 'A Mahallesi', kind: 'mahalle', count: 3, center: { lat: 40.354, lon: 27.97 } },
  { id: 'mah:b', label: 'B Yeri', kind: 'yer', count: 12, center: { lat: 40.344, lon: 27.981 } },
  { id: 'mah:c', label: 'C Mahallesi', kind: 'mahalle', count: 1, center: null },
];

test('konum: test noktaları beklenen sınıfa düşer (Bandırma içi / dışı / düşük doğruluk / geçersiz)', () => {
  for (const n of fx.noktalar) assert.equal(classifyFix(n), n.beklenen, n.ad);
});

test('konum: mesafe hesabı ve hizmet alanı', () => {
  const [merkez, kampus, , istanbul] = fx.noktalar;
  const d = distanceM(merkez, kampus);
  assert.ok(d > 3000 && d < 4500, `ilçe merkezi–yerleşke ≈ 3,5 km olmalı (${Math.round(d)} m)`);
  assert.equal(Math.round(distanceM(merkez, merkez)), 0);
  assert.equal(inServiceArea(kampus), true);
  assert.equal(inServiceArea(istanbul), false);
  assert.equal(formatDistance(340), '350 m');
  assert.equal(formatDistance(1240), '1,2 km');
});

test('konum: saklanan koordinat 3 ondalığa yuvarlanır (≈ 100 m; kesin konum tutulmaz)', () => {
  assert.deepEqual(roundCoords({ lat: 40.3554705, lon: 27.9697603 }), { lat: 40.355, lon: 27.97 });
});

test('mahalleler: kaynak yazımı sadeleşir; boş/null adlar atlanır', () => {
  assert.equal(normalizeAreaName('Paşakonak Mah. (platformda yazdığı gibi)'), 'Paşakonak Mahallesi');
  assert.equal(normalizeAreaName('null'), null);
  assert.equal(normalizeAreaName(null), null);
  assert.equal(areaId('Haydar Çavuş Mahallesi'), 'mah:haydar-cavus-mahallesi');
});

test('en yakın alan: merkezi bilinenler arasından seçilir; merkezsiz alan hiçbir zaman seçilmez', () => {
  assert.equal(nearestArea(fx.noktalar[0], areas)!.area.id, 'mah:a');
  assert.equal(nearestArea({ lat: 40.3441, lon: 27.9812 }, areas)!.area.id, 'mah:b');
  assert.equal(nearestArea(BANDIRMA_CENTER, areas.filter((a) => !a.center)), null);
  assert.equal(nearestArea(BANDIRMA_CENTER, []), null);
});

/* ───────── 7.3.1: telefonun kendi konum servisinden gelen adres → resmî mahalle (cihazda eşleştirme) ───────── */
import { mahalleFromPlace, type MahalleDef } from '../src/lib/geo';
const MAH = (JSON.parse(readFileSync(new URL('../server/data/bandirma-mahalleler.json', import.meta.url), 'utf8')) as { mahalleler: MahalleDef[] }).mahalleler;

test('işletim sistemi adresi: yalnız Bandırma içinde ve listedeki adla birebir eşleşirse mahalle döner (tahmin yok)', () => {
  assert.equal(mahalleFromPlace({ district: 'Paşakent', subregion: 'Bandırma', city: 'Balıkesir', region: 'Balıkesir' }, MAH)?.name, 'Paşakent');
  assert.equal(mahalleFromPlace({ district: 'Hacı Yusuf Mh.', subregion: 'Bandırma', city: 'Bandırma' }, MAH)?.name, 'Hacı Yusuf');
  assert.equal(mahalleFromPlace({ district: '600 Evler Mahallesi', city: 'Bandırma', region: 'Balıkesir' }, MAH)?.name, '600 Evler');
  assert.equal(mahalleFromPlace({ district: null, subregion: 'Bandırma', city: 'Edincik' }, MAH)?.name, 'Edincik', 'kırsal mahalle yerleşim adıyla gelebilir');
  assert.equal(mahalleFromPlace({ district: 'Paşakent', subregion: 'Erdek', city: 'Balıkesir' }, MAH), null, 'başka ilçe');
  assert.equal(mahalleFromPlace({ district: 'Liman AVM', subregion: 'Bandırma' }, MAH), null, 'listede olmayan ad');
  assert.equal(mahalleFromPlace({ district: 'Merkez', subregion: 'Bandırma', city: 'Bandırma' }, MAH), null);
  assert.equal(mahalleFromPlace({ subregion: 'Bandırma', city: 'Bandırma' }, MAH), null, 'mahalle bilgisi yoksa ilçe adı mahalle sayılmaz');
  assert.equal(mahalleFromPlace(null, MAH), null);
});

test('kabuk (App.js): adres servisi yalnız açık onay işaretiyle, yuvarlanmış konumla ve ön planda çalışır; Nominatim açılmadı', () => {
  const app = readFileSync(new URL('../mobil-onizleme/App.js', import.meta.url), 'utf8');
  assert.match(app, /const OS_GEOCODER = true;/);
  assert.match(app, /if \(OS_GEOCODER && geo === true\)/, 'onay işareti olmadan adres servisi çağrılmaz');
  assert.match(app, /sendGps\(m\.id, m\.geo === true\)/);
  assert.match(app, /reverseGeocodeAsync\(\{ latitude: r3\(p\.coords\.latitude\), longitude: r3\(p\.coords\.longitude\) \}\)/, 'kesin koordinat sorulmaz');
  assert.equal(/requestBackgroundPermissionsAsync|watchPositionAsync|startLocationUpdatesAsync|AsyncStorage|SecureStore/.test(app), false, 'arka plan takibi ve kalıcı saklama yok');
  assert.equal((app.match(/reverseGeocodeAsync/g) ?? []).length >= 1 && !/nominatim/i.test(app.replace(/Nominatim ayrı bir özelliktir ve kapalıdır\./, '')), true);
});
