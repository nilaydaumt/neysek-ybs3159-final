#!/usr/bin/env node
/**
 * Üretim derlemesinde demo (hayalî) restoran/menü verisi ve sunum modu simülasyon değerlendirmeleri kalmadığını doğrular.
 * İmza listesi src/data/restaurants.ts içindeki demo restoran adlarından OTOMATİK çıkarılır.
 * Kullanım: node scripts/check-demo-free.mjs [klasör ...]   (varsayılan: dist-share/web dist)
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(ROOT, 'src/data/restaurants.ts'), 'utf8');
const demoPart = src.slice(src.indexOf('function demoRestaurants'), src.indexOf('export let RESTAURANTS'));
const names = [...demoPart.matchAll(/\bname:\s*'([^']{4,})'/g)].map((m) => m[1]);
if (names.length < 3) {
  console.error('✖ Demo restoran adları çıkarılamadı; denetim yapılamadı.');
  process.exit(2);
}
// Sunum modu simülasyon değerlendirmeleri (Aşama 6.2). İşletme adları GERÇEK olduğu için imza olarak kullanılmaz;
// simülasyon yorumları ve sentetik kimlikler aranır. Bunlar YALNIZ dist-sunum/ içinde bulunabilir.
const sunumRev = JSON.parse(readFileSync(join(ROOT, 'fixtures/sunum/degerlendirmeler.json'), 'utf8'));
const sunumComments = sunumRev.reviews.map((r) => r.comment).filter(Boolean).slice(0, 40);
if (sunumComments.length < 20) {
  console.error('✖ Sunum veri imzaları çıkarılamadı; denetim yapılamadı.');
  process.exit(2);
}
names.push(...sunumComments, 'sunum-degerlendirme-', 'sunum-kullanici-', 'neysek.sunum.v1', 'presentation_readonly');
// Sunum menü zenginleştirmesi (Aşama 7.0.1): tahmini fiyatlı marka/örnek menüler YALNIZ dist-sunum/ içinde bulunabilir
const ek = JSON.parse(readFileSync(join(ROOT, 'fixtures/sunum/menuler-ek.json'), 'utf8'));
const ekDesc = Object.values(ek.menus).flatMap((m) => m.items.map((i) => i.description)).filter((d) => d && d.length >= 15);
if (ekDesc.length < 5) {
  console.error('✖ Sunum menü imzaları çıkarılamadı; denetim yapılamadı.');
  process.exit(2);
}
names.push(...ekDesc, 'sunum-menu-zenginlestirme', '__ornek-', 'Ürünler mutfak türüne göre seçilmiş örneklerdir', 'Ürünler markanın genel menüsünden alındı');
// Yönetim paneli (Aşama 6.3) ayrı derlemedir: normal paketlerde yönetim uçları ve panel kodu bulunmamalı
names.push('/api/admin/', 'neysek.admin.v1');
const dirs = process.argv.slice(2).length ? process.argv.slice(2) : ['dist-share', 'dist'];
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
let checked = 0;
const hits = [];
for (const d of dirs.map((x) => resolve(ROOT, x)).filter(existsSync)) {
  for (const f of walk(d).filter((x) => /\.(html|js|css|json)$/.test(x))) {
    const t = readFileSync(f, 'utf8');
    checked++;
    for (const n of names) if (t.includes(n)) hits.push(`${relative(ROOT, f)}: "${n}"`);
  }
}
if (hits.length) {
  console.error('✖ Üretim çıktısında demo verisi bulundu:\n  ' + hits.join('\n  '));
  process.exit(1);
}
console.log(`✔ Demo ve sunum verisi yok (${names.length} imza, ${checked} dosya).`);
