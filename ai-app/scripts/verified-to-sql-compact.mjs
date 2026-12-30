#!/usr/bin/env node
/**
 * server/data/verified-bandirma.json → supabase/seed/verified-bandirma.compact.sql
 * verified-to-sql.mjs ile AYNI içerik; veri tek bir JSON değeri olarak taşınır ve küme tabanlı INSERT'lerle yazılır
 * (dosya ~10 kat küçük). Tek işlem (begin/commit): bir adım başarısız olursa hiçbir şey yazılmaz.
 * Hiçbir veri tabanına bağlanmaz. Canlıya uygulamak kullanıcı onayı gerektirir. Yalnız "verified" kayıtlar.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(ROOT, 'server/data/verified-bandirma.json'), 'utf8'));
const KIND = { official_site: 'restaurant', municipal: 'municipal', news: 'news', delivery_platform: 'team', osm: 'osm' };
const V = data.venues
  .filter((v) => v.verification.status === 'verified')
  .map((v) => {
    const addr = v.location ?? v.addressOnly ?? {};
    const m = v.menu;
    const s = m?.source;
    const pd = s ? s.priceDate ?? s.publishedAt ?? null : null;
    return {
      sl: v.id, bs: v.brand?.id ?? v.id, bn: v.brand?.name ?? v.name, br: v.brand?.name ?? null, n: v.name, c: v.category,
      ot: v.osm?.type ?? null, oi: v.osm?.id ?? null, la: v.location?.lat ?? null, lo: v.location?.lon ?? null,
      a: addr.address ?? null, nb: addr.neighbourhood ?? null, cu: v.cuisines, oh: v.openingHours, os: v.osm ? data.generatedAt : null,
      lb: v.brand?.branchLabel ?? null, p: v.studentPriority ?? 2,
      ck: v.cover?.kind === 'library' ? v.cover.key : null, cn: v.cover?.kind === 'none' ? v.cover.needed : null,
      vb: v.verification.basis, vc: v.verification.checkedAt,
      vs: v.verification.sources.map((x) => ({ k: x.kind, u: x.url, t: x.title, no: x.note ?? null, ac: x.accessedAt, pu: x.publishedAt ?? null })),
      m: m
        ? {
            k: KIND[s.kind] ?? 'team', u: s.url, no: m.note, ac: s.accessedAt, st: s.priceStatus ?? (s.kind === 'official_site' ? 'current' : 'unconfirmed'),
            t: s.title, pd, ob: pd ? (pd.length === 7 ? `${pd}-01` : pd) : s.accessedAt, pr: pd && pd.length === 7 ? 'month' : 'day',
            f: (m.fees ?? []).map((f) => ({ l: f.label, a: f.amount, pe: f.per, no: f.note ?? null })),
            i: m.items.map((it) => ({ s: it.id, c: it.category, n: it.name, d: it.description ?? null, p: it.price })),
          }
        : null,
    };
  });
// Okunabilirlik ve satır uzunluğu için her ürün/şube ayrı satırda (JSON için boşluk önemsizdir)
const json = JSON.stringify(V).replaceAll('},{"s":', '},\n{"s":').replaceAll('}},{"sl":', '}},\n{"sl":').replaceAll('},{"sl":', '},\n{"sl":');
if (json.includes('$NEYSEK$')) throw new Error('ayraç çakışması');
const sql = `-- OTOMATİK ÜRETİLDİ: scripts/verified-to-sql-compact.mjs — elle düzenlemeyin.
-- Kaynak: server/data/verified-bandirma.json (${data.generatedAt}). ${new Set(V.map((v) => v.bs)).size} marka, ${V.length} şube. CANLIYA ONAYSIZ UYGULANMAZ.
begin;
create temp table _neysek_seed on commit drop as select $NEYSEK$${json}$NEYSEK$::jsonb as d;
create temp view _v on commit drop as select v from _neysek_seed, jsonb_array_elements(d) v;
`.replace(/create temp view _v on commit drop as/, 'create temp view _v as') + `
insert into public.restaurants (name, slug, brand, status)
  select distinct on (v->>'bs') v->>'bn', v->>'bs', v->>'br', 'published' from _v order by v->>'bs';
insert into public.branches (restaurant_id, name, category, osm_type, osm_id, lat, lon, address, neighbourhood, district, city, cuisines,
                             opening_hours, osm_synced_at, status, slug, branch_label, student_priority, cover_key, cover_needed)
  select r.id, v->>'n', (v->>'c')::public.venue_category, (v->>'ot')::public.osm_element, (v->>'oi')::bigint, (v->>'la')::float8, (v->>'lo')::float8,
         v->>'a', v->>'nb', 'Bandırma', 'Balıkesir', array(select jsonb_array_elements_text(v->'cu')), v->>'oh', (v->>'os')::timestamptz,
         'published', v->>'sl', v->>'lb', (v->>'p')::smallint, v->>'ck', v->>'cn'
  from _v join public.restaurants r on r.slug = v->>'bs';
insert into public.branch_verifications (branch_id, status, basis, checked_at)
  select b.id, 'verified', (v->>'vb')::public.verification_basis, (v->>'vc')::date from _v join public.branches b on b.slug = v->>'sl';
insert into public.verification_sources (branch_id, kind, url, title, note, accessed_at, published_at, position)
  select b.id, s->>'k', s->>'u', s->>'t', s->>'no', (s->>'ac')::date, s->>'pu', (o - 1)::smallint
  from _v join public.branches b on b.slug = v->>'sl', jsonb_array_elements(v->'vs') with ordinality as x(s, o);
insert into public.menu_sources (branch_id, kind, url, description, captured_at, verified_at, price_status, title, price_date)
  select b.id, (v#>>'{m,k}')::public.source_kind, v#>>'{m,u}', v#>>'{m,no}', (v#>>'{m,ac}')::timestamptz, (v#>>'{m,ac}')::timestamptz,
         v#>>'{m,st}', v#>>'{m,t}', v#>>'{m,pd}'
  from _v join public.branches b on b.slug = v->>'sl' where jsonb_typeof(v->'m') = 'object';
insert into public.menu_fees (branch_id, source_id, label, amount_kurus, per, note)
  select b.id, ms.id, f->>'l', (f->>'a')::int, f->>'pe', f->>'no'
  from _v join public.branches b on b.slug = v->>'sl' join public.menu_sources ms on ms.branch_id = b.id, jsonb_array_elements(v#>'{m,f}') f
  where jsonb_typeof(v->'m') = 'object';
insert into public.menu_categories (branch_id, name, position)
  select branch_id, cat, (row_number() over (partition by branch_id order by first_ord) - 1)::smallint
  from (select b.id as branch_id, i->>'c' as cat, min(o) as first_ord
        from _v join public.branches b on b.slug = v->>'sl', jsonb_array_elements(v#>'{m,i}') with ordinality as x(i, o)
        where jsonb_typeof(v->'m') = 'object' group by 1, 2) q;
insert into public.dishes (branch_id, category_id, source_id, name, description, status, slug, position)
  select b.id, k.id, ms.id, i->>'n', i->>'d', 'published', i->>'s', (o - 1)::smallint
  from _v join public.branches b on b.slug = v->>'sl' join public.menu_sources ms on ms.branch_id = b.id
       cross join lateral jsonb_array_elements(v#>'{m,i}') with ordinality as x(i, o) join public.menu_categories k on k.branch_id = b.id and k.name = i->>'c'
  where jsonb_typeof(v->'m') = 'object';
insert into public.dish_prices (dish_id, source_id, price_kurus, observed_at, observed_precision, verified_at)
  select d.id, d.source_id, (i->>'p')::int, (v#>>'{m,ob}')::timestamptz, v#>>'{m,pr}',
         case when v#>>'{m,st}' = 'current' then (v#>>'{m,ac}')::timestamptz end
  from _v, jsonb_array_elements(v#>'{m,i}') i join public.dishes d on d.slug = i->>'s'
  where jsonb_typeof(v->'m') = 'object';
drop view _v;
commit;
`;
writeFileSync(join(ROOT, 'supabase/seed/verified-bandirma.compact.sql'), sql);
console.log(`✔ supabase/seed/verified-bandirma.compact.sql (${(Buffer.byteLength(sql) / 1024).toFixed(0)} KB)`);
