/**
 * Örnek puan özeti üretimi (Aşama 7.2.7 · M07) → server/data/sample-ratings.json
 *
 *   node scripts/ornek-puanlar.ts          dosyayı yeniden üretir
 *   node scripts/ornek-puanlar.ts --check  dosya güncel değilse hata verir
 *
 * Kaynak: sunum modunun deterministik simülasyon değerlendirmeleri (fixtures/sunum/degerlendirmeler.json).
 * Normal moda YALNIZ şube başına toplu puanlar (ortalama, sayı, dağılım) taşınır; yorum metni, kullanıcı adı ya da
 * kullanıcı kimliği TAŞINMAZ — gerçek müşteriye aitmiş gibi görünebilecek hiçbir içerik üretilmez.
 * Rastgelelik yoktur: aynı girdi her zaman aynı dosyayı üretir. Arşivlenen şubeler dahil edilmez.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { isArchivedVenue } from '../server/src/catalogArchive.ts';
import { summarize, type StatInput } from '../src/lib/reviewStats.ts';

const src = JSON.parse(readFileSync(new URL('../fixtures/sunum/degerlendirmeler.json', import.meta.url), 'utf8')) as {
  reviews: (StatInput & { branchId: string; status: string })[];
};
const by = new Map<string, StatInput[]>();
for (const r of src.reviews) {
  if (r.status !== 'visible' || isArchivedVenue(r.branchId)) continue;
  by.set(r.branchId, [...(by.get(r.branchId) ?? []), { overall: r.overall, taste: r.taste, priceValue: r.priceValue, service: r.service, studentFriendly: r.studentFriendly }]);
}
const out = {
  meta: {
    kind: 'ornek-puanlar',
    stage: '7.2.7',
    note: 'ÖRNEK (sentetik) puan özetleri. Gerçek kullanıcı değerlendirmesi DEĞİLDİR; gerçek ortalamalara ve Haftanın Öğrenci Dostu hesabına katılmaz. Yorum ve kullanıcı kimliği içermez. scripts/ornek-puanlar.ts ile üretilir.',
  },
  branches: Object.fromEntries([...by.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([id, list]) => [id, summarize(list)])),
};
const text = JSON.stringify(out, null, 1) + '\n';
const path = new URL('../server/data/sample-ratings.json', import.meta.url);
if (process.argv.includes('--check')) {
  let cur = '';
  try {
    cur = readFileSync(path, 'utf8');
  } catch {
    /* yok */
  }
  if (cur !== text) {
    console.error('✖ server/data/sample-ratings.json güncel değil: "node scripts/ornek-puanlar.ts" çalıştır.');
    process.exit(1);
  }
  console.log(`✔ Örnek puanlar güncel (${Object.keys(out.branches).length} şube).`);
} else {
  writeFileSync(path, text);
  console.log(`✔ ${Object.keys(out.branches).length} şube için örnek puan özeti yazıldı.`);
}
