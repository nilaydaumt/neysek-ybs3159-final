// Yalnızca bellekte çalışan teslim doğrulaması. Sunucuya bağlanmaz.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { generateSyntheticData } from './src/data/generateSyntheticData.js';
import { validateCrmData } from './src/data/validateCrmData.js';
import { crmSchema } from './src/data/schema.js';

const source = generateSyntheticData();
assert.deepEqual(source, generateSyntheticData(), 'Üretim tutarsız');
const validation = validateCrmData(source, { initialSnapshot: true });
assert.ok(validation.ok);
assert.equal(validation.warnings.length, 0);
const db = new DatabaseSync(':memory:');
const result = {};
try {
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys, 1);
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY rowid").all();
  assert.deepEqual(tables.map(t => t.name).sort(), Object.keys(crmSchema).sort());
  db.exec('BEGIN');
  for (const {name} of tables) {
    const cols = Object.keys(crmSchema[name].fields);
    const query = db.prepare(`INSERT INTO "${name}" (${cols.map(x => '"'+x+'"').join(',')}) VALUES (${cols.map(() => '?').join(',')})`);
    for (const row of source[name]) {
      query.run(...cols.map(key => typeof row[key] === 'boolean' ? Number(row[key]) : row[key]));
    }
    result[name] = db.prepare(`SELECT COUNT(*) AS n FROM "${name}"`).get().n;
    assert.equal(result[name], source[name].length);
  }
  db.exec('COMMIT');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.throws(() => db.exec('INSERT INTO Customers SELECT * FROM Customers LIMIT 1'), /UNIQUE/);
  assert.throws(() => db.exec("UPDATE MealPlans SET CustomerID='__missing__' WHERE rowid=1"), /FOREIGN KEY/);
  db.exec('BEGIN');
  db.exec("INSERT INTO Customers SELECT 'DEMO-801','Sentetik test',CustomerType,City,CreatedAt,AcquisitionChannel,Status FROM Customers LIMIT 1");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM Customers WHERE CustomerID='DEMO-801'").get().n, 1);
  db.exec('ROLLBACK');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM Customers').get().n, result.Customers);
} finally {
  db.close();
}
if (process.argv.includes('--json')) console.log(JSON.stringify(source));
else {
  console.table(result);
  console.log('Sentetik üretim, SQL bütünlüğü, anahtar ve geri alma kontrolleri başarılı.');
}
