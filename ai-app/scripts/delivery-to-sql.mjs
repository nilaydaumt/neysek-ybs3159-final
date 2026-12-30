// M49.1 · src/data/delivery/*.json → supabase/seed/delivery-links.sql
// - Yalnız ASCII üretir (Türkçe harfler U&'…' kaçışıyla) → SQL düzenleyicisine güvenle yapıştırılır.
// - "on conflict do nothing": ikinci kez çalıştırılırsa var olan satırları DEĞİŞTİRMEZ; panelden pasifleştirilen
//   bir kayıt bu dosyayla yeniden etkinleşmez.
// - Restoran kimliği şube slug'ı üzerinden bulunur; katalogda olmayan kimlik satır üretmez.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(resolve(ROOT, p), 'utf8'));
const { platforms } = read('src/data/delivery/platforms.json');
const { links } = read('src/data/delivery/links.json');

/** SQL metin sabiti; ASCII dışı karakter varsa U&'\XXXX' biçimi */
const q = (v) => {
  if (v === null || v === undefined) return 'null';
  const s = String(v).replace(/'/g, "''");
  if (/^[\x20-\x7e]*$/.test(s)) return `'${s}'`;
  return `U&'${[...s].map((c) => (c === '\\' ? '\\\\' : c.charCodeAt(0) < 0x20 || c.charCodeAt(0) > 0x7e ? '\\' + c.charCodeAt(0).toString(16).padStart(4, '0') : c)).join('')}'`;
};
const arr = (a) => `array[${a.map(q).join(', ')}]::text[]`;

const out = ['-- M49.1 - Siparis platformlari ve restoran baglantilari aktarimi (scripts/delivery-to-sql.mjs ile uretildi; elle duzenlemeyin)', 'begin;'];
for (const p of platforms)
  out.push(
    `insert into public.delivery_platforms (id, name, kind, logo_key, brand_color, web_url, app_links, allowed_domains, is_active, sort_order) values (${q(p.id)}, ${q(p.name)}, ${q(p.kind)}, ${q(p.logo)}, ${q(p.brandColor)}, ${q(p.webUrl)}, ${q(JSON.stringify(p.appLinks ?? {}))}::jsonb, ${arr(p.allowedDomains)}, ${p.isActive}, ${p.sortOrder}) on conflict (id) do nothing;`,
  );
for (const l of links)
  out.push(
    `insert into public.restaurant_delivery_links (restaurant_id, platform_id, restaurant_url, deep_link, branch_verified, is_active, last_verified_at, verification_status, note) select b.id, ${q(l.platformId)}, ${q(l.restaurantUrl)}, ${q(l.deepLink)}, ${l.branchVerified}, ${l.isActive}, ${q(l.lastVerifiedAt)}::date, ${q(l.verificationStatus)}, ${q(l.note ? l.note.slice(0, 500) : null)} from public.branches b where b.slug = ${q(l.restaurantId)} on conflict (restaurant_id, platform_id) do nothing;`,
  );
out.push('commit;');
const sql = out.join('\n') + '\n';
if (!/^[\x0a\x20-\x7e]*$/.test(sql)) throw new Error('ASCII disi karakter kaldi');
writeFileSync(resolve(ROOT, 'supabase/seed/delivery-links.sql'), sql);
console.log(`platform ${platforms.length} · baglanti ${links.length} · ${sql.length} bayt`);
