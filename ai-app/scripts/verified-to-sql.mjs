#!/usr/bin/env node
/**
 * server/data/verified-bandirma.json → supabase/seed/verified-bandirma.sql
 * Toplu aktarım dosyası ÜRETİR; hiçbir veri tabanına bağlanmaz. Canlıya uygulamak kullanıcı onayı gerektirir.
 * Yalnız status = verified kayıtlar aktarılır; bekleyen/elenen kayıtlar aktarılmaz.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(ROOT, 'server/data/verified-bandirma.json'), 'utf8'));
const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const KIND = { official_site: 'restaurant', municipal: 'municipal', news: 'news', delivery_platform: 'team', osm: 'osm' };
const out = [
  '-- OTOMATİK ÜRETİLDİ: scripts/verified-to-sql.mjs — elle düzenlemeyin.',
  `-- Kaynak: server/data/verified-bandirma.json (${data.generatedAt}). CANLIYA ONAYSIZ UYGULANMAZ.`,
  'begin;',
];
const seenBrands = new Set();
for (const v of data.venues.filter((x) => x.verification.status === 'verified')) {
  // Marka = restaurants satırı, şube = branches satırı. Aynı markanın şubeleri tek restorana bağlanır.
  const slug = v.brand?.id ?? v.id;
  const rid = `(select id from public.restaurants where slug = ${q(slug)})`;
  const bid = `(select b.id from public.branches b join public.restaurants r on r.id = b.restaurant_id where r.slug = ${q(slug)} and b.name = ${q(v.name)})`;
  const loc = v.location;
  const addr = loc ?? v.addressOnly ?? {};
  out.push(`\n-- ${v.name}`);
  if (!seenBrands.has(slug)) {
    seenBrands.add(slug);
    out.push(`insert into public.restaurants (name, slug, brand, status) values (${q(v.brand?.name ?? v.name)}, ${q(slug)}, ${q(v.brand?.name ?? null)}, 'published');`);
  }
  out.push(
    `insert into public.branches (restaurant_id, name, category, osm_type, osm_id, lat, lon, address, neighbourhood, district, city, cuisines, opening_hours, osm_synced_at, status, slug, branch_label, student_priority, cover_key, cover_needed) values (` +
      [rid, q(v.name), q(v.category), q(v.osm?.type ?? null), v.osm?.id ?? 'null', loc?.lat ?? 'null', loc?.lon ?? 'null', q(addr.address ?? null), q(addr.neighbourhood ?? null), q('Bandırma'), q('Balıkesir'),
       `array[${v.cuisines.map(q).join(',')}]::text[]`, q(v.openingHours), v.osm ? q(data.generatedAt) : 'null', `'published'`,
       q(v.id), q(v.brand?.branchLabel ?? null), v.studentPriority ?? 2,
       q(v.cover?.kind === 'library' ? v.cover.key : null), q(v.cover?.kind === 'none' ? v.cover.needed : null)].join(', ') + ');',
  );
  out.push(`insert into public.branch_verifications (branch_id, status, basis, checked_at) values (${bid}, 'verified', ${q(v.verification.basis)}, ${q(v.verification.checkedAt)});`);
  v.verification.sources.forEach((s, pos) =>
    out.push(`insert into public.verification_sources (branch_id, kind, url, title, note, accessed_at, published_at, position) values (${bid}, ${q(s.kind)}, ${q(s.url)}, ${q(s.title)}, ${q(s.note ?? null)}, ${q(s.accessedAt)}, ${q(s.publishedAt ?? null)}, ${pos});`),
  );
  if (!v.menu) continue;
  const s = v.menu.source;
  const sid = `(select id from public.menu_sources where branch_id = ${bid} and url = ${q(s.url)} order by captured_at desc limit 1)`;
  const status = s.priceStatus ?? (s.kind === 'official_site' ? 'current' : 'unconfirmed');
  out.push(`insert into public.menu_sources (branch_id, kind, url, description, captured_at, verified_at, price_status, title, price_date) values (${bid}, ${q(KIND[s.kind] ?? 'team')}, ${q(s.url)}, ${q(v.menu.note)}, ${q(s.accessedAt)}, ${q(s.accessedAt)}, ${q(status)}, ${q(s.title)}, ${q(s.priceDate ?? s.publishedAt ?? null)});`);
  for (const f of v.menu.fees ?? [])
    out.push(`insert into public.menu_fees (branch_id, source_id, label, amount_kurus, per, note) values (${bid}, ${sid}, ${q(f.label)}, ${f.amount}, ${q(f.per)}, ${q(f.note ?? null)});`);
  const cats = [...new Set(v.menu.items.map((i) => i.category))];
  cats.forEach((c, i) => out.push(`insert into public.menu_categories (branch_id, name, position) values (${bid}, ${q(c)}, ${i});`));
  const pd = s.priceDate ?? s.publishedAt ?? null;
  const observed = pd ? (pd.length === 7 ? `${pd}-01` : pd) : s.accessedAt;
  const precision = pd && pd.length === 7 ? 'month' : 'day';
  for (const [pos, it] of v.menu.items.entries()) {
    const cid = `(select id from public.menu_categories where branch_id = ${bid} and name = ${q(it.category)})`;
    out.push(
      `with d as (insert into public.dishes (branch_id, category_id, source_id, name, description, status, slug, position) values (${bid}, ${cid}, ${sid}, ${q(it.name)}, ${q(it.description ?? null)}, 'published', ${q(it.id)}, ${pos}) returning id) ` +
        `insert into public.dish_prices (dish_id, source_id, price_kurus, observed_at, observed_precision, verified_at) select d.id, ${sid}, ${it.price}, ${q(observed)}, ${q(precision)}, ${status === 'current' ? q(s.accessedAt) : 'null'} from d;`, // teyitsiz fiyat "doğrulandı" sayılmaz
    );
  }
}
out.push('\ncommit;');
mkdirSync(join(ROOT, 'supabase/seed'), { recursive: true });
writeFileSync(join(ROOT, 'supabase/seed/verified-bandirma.sql'), out.join('\n') + '\n');
console.log(`✔ supabase/seed/verified-bandirma.sql (${seenBrands.size} marka, ${data.venues.length} şube)`);
