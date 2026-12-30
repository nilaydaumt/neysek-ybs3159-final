/**
 * Aşama 6.3 · Toplu menü aktarımı: CSV/Excel okuma, doğrulama, tekrar kontrolü ve önizleme (tarayıcı ve sunucu ortak kuralı).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv, parseXlsx, readSheet, rowsFromTable, TEMPLATE_CSV } from '../src/lib/sheetImport';
import { parsePriceTL, previewRows, rowsDigest, validateRows } from '../src/lib/menuImport';

test('CSV: ; , ve sekme ayırıcı, tırnaklı alan, BOM ve Türkçe başlık', () => {
  assert.deepEqual(parseCsv('a;b\n"x;y";"say ""merhaba"""\n'), [['a', 'b'], ['x;y', 'say "merhaba"']]);
  assert.deepEqual(parseCsv('a,b\r\n1,2'), [['a', 'b'], ['1', '2']]);
  const rows = rowsFromTable(parseCsv('﻿Kategori;Ürün Adı;Fiyat;Aktif\nÇorbalar;Ezogelin;45;evet\n;;;\n'));
  assert.deepEqual(rows, [{ category: 'Çorbalar', name: 'Ezogelin', price: '45', active: 'evet' }]);
  assert.throws(() => rowsFromTable(parseCsv('ad;tutar\nx;1')), /kategori.*ürün.*fiyat/);
  // Şablon kendisi geçerli
  const t = validateRows(rowsFromTable(parseCsv(TEMPLATE_CSV)));
  assert.equal(t.issues.length, 0);
  assert.equal(t.rows[0].priceKurus, 4500);
});

test('Excel (.xlsx): paylaşılan metin, sayı, mantıksal değer; önbellek değeri olmayan formül hatalı satır olur', async () => {
  const rows = await readSheet('menu.xlsx', new Uint8Array(readFileSync('tests/fixtures/menu-ornek.xlsx')));
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], { category: 'Çorbalar', name: 'Mercimek Çorbası', description: 'Limon ve ekmekle', price: '45.5', active: 'evet' });
  assert.equal(rows[1].active, 'evet');
  const { rows: ok, issues } = validateRows(rows);
  assert.equal(ok.length, 2);
  assert.equal(ok[0].priceKurus, 4550);
  assert.equal(ok[1].priceKurus, 5000);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].line, 4);
  assert.match(issues[0].errors.join(' '), /Fiyat geçersiz/);
  await assert.rejects(readSheet('eski.xls', new Uint8Array(10)), /xlsx ya da CSV/);
  await assert.rejects(readSheet('resim.png', new Uint8Array(10)), /Yalnız \.csv ve \.xlsx/);
  await assert.rejects(parseXlsx(new Uint8Array(200)), /okunamadı/);
  await assert.rejects(readSheet('buyuk.csv', new Uint8Array(2_000_001)), /2 MB/);
});

test('doğrulama: fiyat biçimleri, HTML/kod, dosya içi tekrar; önizleme mevcut ürünü eşleştirir; özet değişince farklıdır', () => {
  for (const [v, k] of [['125', 12500], ['125,50', 12550], ['1.250,00 ₺', 125000], ['₺89', 8900], ['1,250.00', 125000], [12.5, 1250]] as const) assert.equal(parsePriceTL(v), k, String(v));
  for (const v of ['', 'abc', '-5', '0', '12,3456', '1.2.3']) assert.equal(parsePriceTL(v), null, v);
  const { rows, issues } = validateRows([
    { category: 'Çorbalar', name: 'Mercimek', price: '45' },
    { category: 'Çorbalar', name: '  MERCİMEK ', price: '46' },
    { category: 'Çorbalar', name: '<img src=x>', price: '10' },
    { category: 'Çorbalar', name: 'Ezogelin', price: '50', active: 'belki' },
  ]);
  assert.equal(rows.length, 1);
  assert.deepEqual(issues.map((i) => i.line), [3, 4, 5]);
  assert.match(issues[0].errors[0], /tekrar ediyor \(2\. satır\)/);
  const pv = previewRows(
    [...rows, { line: 9, category: 'Tatlı', name: 'Sütlaç', description: null, priceKurus: 5500, active: true }],
    [{ name: 'mercimek', category: 'Çorbalar', description: null, priceKurus: 4000, active: true }],
  );
  assert.deepEqual(pv.map((p) => [p.name, p.action, p.oldPriceKurus]), [['Mercimek', 'price', 4000], ['Sütlaç', 'new', null]]);
  assert.notEqual(rowsDigest(rows), rowsDigest([{ ...rows[0], priceKurus: 4600 }]));
  assert.equal(rowsDigest(rows), rowsDigest(validateRows([{ category: 'Çorbalar', name: 'Mercimek', price: '45,00' }]).rows));
});
