/**
 * Hukuki metin taslaklarını uygulamadaki tek kaynaktan (src/features/legal/texts.ts) docs/ altına yazar.
 *   node scripts/legal-docs.ts
 */
import { writeFileSync } from 'node:fs';
import { LEGAL, LEGAL_ORDER } from '../src/features/legal/texts.ts';

const FILE: Record<string, string> = {
  aydinlatma: 'KVKK_AYDINLATMA_METNI.md',
  gizlilik: 'GIZLILIK_POLITIKASI.md',
  kullanim_kosullari: 'KULLANIM_KOSULLARI.md',
  acik_riza_yapay_zeka: 'ACIK_RIZA_METNI_YAPAY_ZEKA.md',
};
for (const id of LEGAL_ORDER) {
  const d = LEGAL[id];
  const md = [
    `# ${d.title}`,
    '',
    `> **TASLAK · sürüm ${d.version}** — Üniversite projesi için hazırlanmıştır; hukuki inceleme gerektirir. Bu dosya \`src/features/legal/texts.ts\` kaynağından üretilir (\`node scripts/legal-docs.ts\`); uygulamada gösterilen metinle aynıdır.`,
    '',
    `**Özet:** ${d.summary}`,
    '',
    ...d.sections.flatMap((s) => [`## ${s.h}`, '', ...s.p.flatMap((p) => [p, '']), '']),
  ].join('\n');
  writeFileSync(new URL(`../docs/${FILE[id]}`, import.meta.url), md.replace(/\n{3,}/g, '\n\n'));
  console.log('✔ docs/' + FILE[id]);
}
