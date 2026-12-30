/**
 * Supabase sağlayıcısı — DOĞRULANMIŞ gerçek menü ve fiyatlar. SUNUCU TARAFI.
 * Şema: supabase/migrations (canlıya UYGULANMADI — onay bekliyor).
 * Okuma publishable anahtar + RLS ile yapılır (yalnız "published" kayıtlar); URL ve anahtar yalnız sunucu ortamındadır.
 * Menü yoksa null döner → arayüz "Menü bilgisi henüz mevcut değil" gösterir. Fiyat/menü UYDURULMAZ.
 */
import type { Menu, MenuItem, SourceRef } from '../../../ai-app/src/data/providers/types.ts';
import { allergensFromList } from '../../../ai-app/src/lib/allergens.ts';
import { nowIso, ProviderNotConfiguredError } from '../../../ai-app/src/data/providers/types.ts';
import type { Supabase } from '../supabase.ts';

type Kind = 'restaurant' | 'team' | 'community' | 'osm' | 'gustu';
export interface DishRow {
  id: string;
  branch_id: string;
  name: string;
  description: string | null;
  diet_tags: string[] | null;
  allergens: string[] | null;
  allergen_status: 'listed' | 'unknown';
  is_available: boolean;
  menu_categories: { name: string; position: number } | null;
  menu_sources: { kind: Kind; url: string | null; verified_at: string | null } | null;
  dish_prices: { price_kurus: number; observed_at: string; verified_at: string | null }[] | null;
  image_mappings: { kind: 'library' | 'licensed_photo'; library_key: string | null; photo_url: string | null; licensed: boolean } | null;
}

const VERIFIED_BY: Partial<Record<Kind, SourceRef['verifiedBy']>> = { restaurant: 'restaurant', team: 'team', community: 'community' };
const latest = <T extends { observed_at: string }>(l: T[] | null | undefined) =>
  (l ?? []).reduce<T | null>((a, b) => (!a || b.observed_at > a.observed_at ? b : a), null);

export function dishRowToMenuItem(r: DishRow, venueId: string): MenuItem {
  const p = latest(r.dish_prices);
  const src = r.menu_sources;
  const img = r.image_mappings;
  return {
    id: 'sb:' + r.id,
    venueId,
    name: r.name,
    description: r.description,
    price: p ? p.price_kurus : null, // kaynaklı fiyat yoksa null — tahmin edilmez
    currency: 'TRY',
    category: r.menu_categories?.name ?? null,
    dietTags: r.diet_tags ?? [],
    allergens: r.allergen_status === 'listed' ? allergensFromList(r.allergens) : allergensFromList([]),
    photo: img?.kind === 'licensed_photo' && img.licensed && img.photo_url ? { url: img.photo_url, licensed: true } : null,
    imageKey: img?.kind === 'library' ? img.library_key : null,
    source: {
      provider: 'supabase',
      sourceId: r.id,
      url: src?.url ?? undefined,
      retrievedAt: nowIso(),
      verifiedAt: p?.verified_at ?? src?.verified_at ?? null,
      verifiedBy: src ? VERIFIED_BY[src.kind] : undefined,
      isDemo: false,
    },
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OSM_REF = /^(node|way|relation)\/(\d{1,15})$/;
const DISH_SELECT =
  'id,branch_id,name,description,diet_tags,allergens,allergen_status,is_available,' +
  'menu_categories(name,position),menu_sources(kind,url,verified_at),dish_prices(price_kurus,observed_at,verified_at),' +
  'image_mappings(kind,library_key,photo_url,licensed)';

export function createSupabaseMenus(sb: Supabase | null) {
  const need = () => {
    if (!sb) throw new ProviderNotConfiguredError('supabase');
    return sb;
  };
  async function menuForBranch(branchId: string, venueId: string): Promise<Menu | null> {
    const rows = await need().rest<DishRow[]>(`dishes?select=${DISH_SELECT}&branch_id=eq.${branchId}&status=eq.published&is_available=is.true`);
    if (!rows.length) return null;
    const items = rows
      .map((r) => dishRowToMenuItem(r, venueId))
      .sort((a, b) => (a.category ?? '').localeCompare(b.category ?? '', 'tr') || a.name.localeCompare(b.name, 'tr'));
    const verified = items.map((i) => i.source.verifiedAt).filter((x): x is string => !!x).sort().pop() ?? null;
    return {
      venueId,
      items,
      source: { provider: 'supabase', sourceId: branchId, retrievedAt: nowIso(), verifiedAt: verified, isDemo: false },
      disclaimer: null,
    };
  }
  let refs: { at: number; set: Set<string> } | null = null;
  return {
    isConfigured: () => !!sb,
    /** Yayında en az bir yemeği olan şubelerin OSM referansları (10 dk önbellek). Bağlı değilse boş küme. */
    async menuRefs(): Promise<Set<string>> {
      if (!sb) return new Set();
      if (refs && Date.now() - refs.at < 10 * 60_000) return refs.set;
      const rows = await sb.rest<{ osm_ref: string | null }[]>('branches?select=osm_ref,dishes!inner(id)&osm_ref=not.is.null&dishes.status=eq.published&limit=5000');
      refs = { at: Date.now(), set: new Set(rows.map((r) => r.osm_ref).filter((x): x is string => !!x)) };
      return refs.set;
    },
    /** venueId: "osm:node/123" (OSM eşleşmesi) ya da "sb:<uuid>" */
    async getMenu(venueId: string): Promise<Menu | null> {
      if (!sb) return null; // veri tabanı bağlı değil → menü yok (uydurulmaz)
      if (venueId.startsWith('sb:')) {
        const id = venueId.slice(3);
        return UUID.test(id) ? menuForBranch(id, venueId) : null;
      }
      const m = OSM_REF.exec(venueId.replace(/^osm:/, ''));
      if (!m) return null;
      const b = await need().rest<{ id: string }[]>(`branches?select=id&osm_ref=eq.${m[1]}/${m[2]}&limit=1`);
      return b[0] ? menuForBranch(b[0].id, venueId) : null;
    },
  };
}
