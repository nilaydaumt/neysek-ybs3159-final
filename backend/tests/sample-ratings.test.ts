// Aşama 7.2.7 · M07: örnek puanlar gerçek değerlendirmelerden kesin olarak ayrıdır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { loadSampleRatings, sampleRanking } from '../src/sampleRatings.ts';
import { isArchivedVenue } from '../src/catalogArchive.ts';
import { createVerifiedCatalog, loadVerified } from '../src/providers/verified.ts';
import { weeklyRankingWindow } from '../../ai-app/src/lib/weekly.ts';

const samples = loadSampleRatings();
const catalog = createVerifiedCatalog(loadVerified());

test('örnek puanlar: yalnız gerçek ve aktif şubeler; arşivlenen şube yok', () => {
  assert.equal(Object.keys(samples).length, 20);
  for (const id of Object.keys(samples)) {
    assert.ok(catalog.get(id), id);
    assert.equal(isArchivedVenue(id), false);
  }
});

test('örnek puanlar: dosyada yorum, kullanıcı adı ya da kimliği yok; yalnız toplu sayılar', () => {
  const raw = readFileSync(new URL('../data/sample-ratings.json', import.meta.url), 'utf8');
  assert.doesNotMatch(raw, /comment|userId|author|sunum-kullanici|@/i);
  for (const s of Object.values(samples)) assert.deepEqual(Object.keys(s).sort(), ['avg', 'count', 'dist', 'studentCount']);
});

test('örnek puanlar: üretim deterministiktir (dosya üretici betikle birebir aynı)', () => {
  execFileSync(process.execPath, ['scripts/ornek-puanlar.ts', '--check'], { cwd: new URL('../../ai-app', import.meta.url), stdio: 'pipe' });
});

test('örnek puanlar: gerçek haftalık sıralamaya hiçbir şekilde girmez', () => {
  // Gerçek değerlendirme yokken gerçek kazanan YOKTUR; örnek sıralama ayrı bir işlevdir
  assert.equal(weeklyRankingWindow([], 0, Date.now()).winner, null);
  const rows = sampleRanking(samples, (id) => !!catalog.get(id));
  assert.equal(rows.length, 20);
  assert.ok(rows.every((r, i) => i === 0 || rows[i - 1].score >= r.score));
  assert.deepEqual(sampleRanking(samples, (id) => !!catalog.get(id)), rows);
  assert.deepEqual(sampleRanking(samples, () => false), []);
});
