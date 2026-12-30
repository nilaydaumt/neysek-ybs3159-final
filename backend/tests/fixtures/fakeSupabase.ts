/**
 * Sahte Supabase (PostgREST) — testler ve yerel prova için. Gerçek Supabase'e BAĞLANMAZ.
 * Doğrulanmış JSON'dan, seed betikleriyle (scripts/verified-to-sql*.mjs) AYNI eşlemeyle tablo satırları üretir.
 */
import { createHash } from 'node:crypto';
import type { VerifiedVenue } from '../../src/providers/verified.ts';

const KIND: Record<string, string> = { official_site: 'restaurant', municipal: 'municipal', news: 'news', delivery_platform: 'team', osm: 'osm' };

/** JSON → tablo satırları (scripts/verified-to-sql*.mjs ile aynı kurallar) */
export function tables(venues: VerifiedVenue[]) {
  let n = 0;
  // Gerçek veritabanı gibi: kimlikler rastgele görünür (gen_random_uuid). Sıralı kimlik, "id'ye göre sırala" hatasını gizler.
  const id = () => {
    const h = createHash('sha256').update(`neysek-${++n}`).digest('hex');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
  };
  const t: Record<string, Record<string, unknown>[]> = {
    restaurants: [], branches: [], branch_verifications: [], verification_sources: [], menu_sources: [],
    menu_categories: [], dishes: [], current_dish_prices: [], menu_fees: [],
  };
  const rest = new Map<string, string>();
  for (const v of venues) {
    const slug = v.brand?.id ?? v.id;
    if (!rest.has(slug)) {
      rest.set(slug, id());
      t.restaurants.push({ id: rest.get(slug), slug, name: v.brand?.name ?? v.name, brand: v.brand?.name ?? null });
    }
    const bid = id();
    const addr = v.location ?? v.addressOnly;
    t.branches.push({
      id: bid, restaurant_id: rest.get(slug), name: v.name, category: v.category, osm_type: v.osm?.type ?? null, osm_id: v.osm?.id ?? null,
      lat: v.location?.lat ?? null, lon: v.location?.lon ?? null, address: addr?.address ?? null, neighbourhood: addr?.neighbourhood ?? null,
      cuisines: v.cuisines, opening_hours: v.openingHours, slug: v.id, branch_label: v.brand?.branchLabel ?? null,
      student_priority: v.studentPriority, cover_key: v.cover?.kind === 'library' ? v.cover.key : null,
      cover_needed: v.cover?.kind === 'none' ? v.cover.needed : null,
    });
    t.branch_verifications.push({ branch_id: bid, status: 'verified', basis: v.verification.basis, checked_at: v.verification.checkedAt });
    v.verification.sources.forEach((s, position) =>
      t.verification_sources.push({ id: id(), branch_id: bid, kind: s.kind, url: s.url, title: s.title, note: s.note ?? null, accessed_at: s.accessedAt, published_at: s.publishedAt ?? null, position }),
    );
    if (!v.menu) continue;
    const s = v.menu.source;
    const msid = id();
    t.menu_sources.push({
      id: msid, branch_id: bid, kind: KIND[s.kind], url: s.url, description: v.menu.note, captured_at: `${s.accessedAt}T00:00:00+00:00`,
      price_status: s.priceStatus ?? (s.kind === 'official_site' ? 'current' : 'unconfirmed'), title: s.title, price_date: s.priceDate ?? s.publishedAt ?? null,
    });
    for (const f of v.menu.fees ?? []) t.menu_fees.push({ branch_id: bid, source_id: msid, label: f.label, amount_kurus: f.amount, per: f.per, note: f.note ?? null });
    const cats = new Map<string, string>();
    for (const [position, it] of v.menu.items.entries()) {
      if (!cats.has(it.category)) {
        cats.set(it.category, id());
        t.menu_categories.push({ id: cats.get(it.category), branch_id: bid, name: it.category, position: cats.size - 1 });
      }
      const did = id();
      t.dishes.push({ id: did, branch_id: bid, category_id: cats.get(it.category), source_id: msid, name: it.name, description: it.description ?? null, slug: it.id, position });
      // Aktarım dosyasıyla aynı kural: teyitsiz kaynaklı fiyat "doğrulandı" sayılmaz (scripts/verified-to-sql.mjs)
      const status = s.priceStatus ?? (s.kind === 'official_site' ? 'current' : 'unconfirmed');
      t.current_dish_prices.push({ dish_id: did, price_kurus: it.price, source_id: msid, verified_at: status === 'current' ? s.accessedAt : null });
    }
  }
  return t;
}

export type Call = { url: string; method: string; headers: Record<string, string> };
/** Sahte PostgREST: yalnız GET; Range başlığına göre sayfalar. down=true → bağlantı hatası. */
export function fakeRest(data: ReturnType<typeof tables>, calls: Call[], state = { down: false }) {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({ url: url.pathname + url.search, method: init?.method ?? 'GET', headers });
    if (state.down) throw new TypeError('fetch failed');
    const table = url.pathname.replace('/rest/v1/', '');
    const rows = data[table];
    if (!rows || (init?.method ?? 'GET') !== 'GET') return new Response('{}', { status: 404 });
    const sorted = applyOrder(rows, url.searchParams.get('order'));
    const [from, to] = (headers.Range ?? '0-999').split('-').map(Number);
    return new Response(JSON.stringify(sorted.slice(from, to + 1)), { status: 200 });
  }) as typeof fetch;
}

/** PostgREST `order=a.desc,b` — gerçek sunucu gibi sıralar (yoksa ekleme sırası, ki gerçekte GARANTİ DEĞİLDİR) */
function applyOrder(rows: Record<string, unknown>[], order: string | null) {
  if (!order) return rows;
  const keys = order.split(',').map((k) => {
    const [col, dir] = k.split('.');
    return { col, desc: dir === 'desc' };
  });
  return [...rows].sort((a, b) => {
    for (const { col, desc } of keys) {
      const x = a[col] as string | number | null, y = b[col] as string | number | null;
      if (x === y) continue;
      const c = x === null ? 1 : y === null ? -1 : x < y ? -1 : 1;
      return desc ? -c : c;
    }
    return 0;
  });
}
