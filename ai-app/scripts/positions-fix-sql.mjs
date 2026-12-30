#!/usr/bin/env node
/**
 * Aşama 4.9 düzeltmesi: canlıya ÖNCEDEN aktarılmış kayıtlara kaynak sırasını (position) yazan SQL'i üretir.
 * Yalnız `position` sütunu güncellenir; başka hiçbir alan değişmez, satır eklenmez/silinmez.
 * Eşleşme beklenenden farklıysa (eksik/fazla satır) işlem hata verip TAMAMEN geri alınır.
 *   node scripts/positions-fix-sql.mjs > supabase/fixes/20261126_4_9_sira_duzeltme.sql
 */
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../server/data/verified-bandirma.json', import.meta.url), 'utf8'));
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const dishes = [], sources = [];
for (const v of data.venues.filter((x) => x.verification?.status === 'verified')) {
  v.verification.sources.forEach((s, i) => sources.push(`(${q(v.id)}, ${q(s.kind)}, ${q(s.url)}, ${i})`));
  (v.menu?.items ?? []).forEach((it, i) => dishes.push(`(${q(it.id)}, ${i})`));
}
const keys = new Set(sources);
if (keys.size !== sources.length) throw new Error('doğrulama kaynağı anahtarı tekil değil');
console.log(`-- NEYSEK · Aşama 4.9 sıra düzeltmesi (scripts/positions-fix-sql.mjs ile üretildi; elle düzenlemeyin)
-- Önkoşul: migration 20261126001000_item_positions.sql uygulanmış olmalı.
-- Yalnız dishes.position (${dishes.length} ürün) ve verification_sources.position (${sources.length} kaynak) güncellenir.
begin;
create temp table _d (slug text primary key, pos smallint) on commit drop;
insert into _d values
${dishes.join(',\n')};
create temp table _s (branch_slug text, kind text, url text, pos smallint, primary key (branch_slug, kind, url)) on commit drop;
insert into _s values
${sources.join(',\n')};
do $$
declare n_d int; n_s int;
begin
  update public.dishes d set position = _d.pos from _d where d.slug = _d.slug;
  get diagnostics n_d = row_count;
  update public.verification_sources s set position = _s.pos
    from _s join public.branches b on b.slug = _s.branch_slug
   where s.branch_id = b.id and s.kind = _s.kind and s.url = _s.url;
  get diagnostics n_s = row_count;
  if n_d <> ${dishes.length} or n_s <> ${sources.length}
     or (select count(*) from public.dishes) <> ${dishes.length}
     or (select count(*) from public.verification_sources) <> ${sources.length} then
    raise exception 'beklenmeyen eşleşme: ürün %/${dishes.length}, kaynak %/${sources.length} — hiçbir değişiklik yapılmadı', n_d, n_s;
  end if;
end $$;
commit;`);
