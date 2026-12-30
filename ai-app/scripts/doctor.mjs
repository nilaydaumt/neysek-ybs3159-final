#!/usr/bin/env node
/**
 * Ortam denetimi: derleme için gereken paketler kurulu mu, Node sürümü uygun mu, kilit dosyası var mı?
 * Hiçbir şey kurmaz/değiştirmez; yalnız ne yapılacağını söyler.  Kullanım:  npm run doctor
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const req = createRequire(join(ROOT, 'package.json'));
const problems = [];
const [maj, min] = process.versions.node.split('.').map(Number);
if (maj < 22 || (maj === 22 && min < 18)) problems.push(`Node ${process.versions.node} eski: 22.18 veya üstü gerekli (https://nodejs.org adresinden LTS sürümünü kurun).`);
if (!existsSync(join(ROOT, 'package-lock.json'))) problems.push('package-lock.json yok: proje klasöründe bir kez "npm install" çalıştırın; oluşan package-lock.json dosyasını saklayın.');
/**
 * Paket kurulu mu? `require.resolve("<paket>/package.json")` KULLANILMAZ: package.json'ı "exports" alanında
 * dışa açmayan paketlerde (ör. @vitejs/plugin-react 5.x, yalnız ESM) kurulu olsa bile ERR_PACKAGE_PATH_NOT_EXPORTED
 * hatası verir. Bunun yerine Node'un modül arama klasörleri (proje → üst klasörler → node_modules) tek tek
 * gezilir ve "<klasör>/<paket>/package.json" dosyasının varlığına bakılır. Kapsamlı (@scope/ad) adlar ve Windows
 * yolları path.join ile doğru birleştirilir; paket kodu çalıştırılmaz.
 */
function isInstalled(name) {
  const dirs = req.resolve.paths(name) ?? [];
  return dirs.some((dir) => existsSync(join(dir, ...name.split('/'), 'package.json')));
}
for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
  if (!isInstalled(name)) problems.push(`Eksik paket: ${name} → "npm install" (kilit dosyası varsa "npm ci") çalıştırın.`);
}
if (problems.length) {
  console.error('✖ Ortam hazır değil:\n  - ' + problems.join('\n  - '));
  process.exit(1);
}
console.log(`✔ Ortam hazır (Node ${process.versions.node}, ${Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).length} paket kurulu, kilit dosyası var).`);
