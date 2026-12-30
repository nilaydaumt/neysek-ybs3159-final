/**
 * Doğrulanmış katalog — CANLI SUPABASE kaynağı (SUNUCU TARAFI).
 *
 * - Okuma yalnız publishable (ziyaretçi) anahtarıyla, RLS altında yapılır: yalnız "published" ve doğrulanmış kayıtlar gelir.
 * - Satırlar, JSON kataloğuyla AYNI biçime (VerifiedFile) çevrilir ve aynı mantıkla (createVerifiedCatalog) sunulur;
 *   böylece arayüz, sıralama, marka/şube gruplama, fiyat durumu ve ek ücret kuralları kaynaktan bağımsız aynı kalır.
 * - KARIŞIM YOK: Supabase yapılandırıldıysa yerel JSON ya da demo verisi ASLA yedek olarak kullanılmaz.
 *   Supabase'e ulaşılamazsa: daha önce başarıyla okunmuş canlı veri varsa o (stale=true) döner; hiç yoksa 503.
 * - Önbellek: varsayılan 5 dakika (ücretsiz plan kotasını korur). Eşzamanlı istekler tek sorguda birleşir.
 */
import type { Supabase } from '../supabase.ts';
import { UpstreamError } from '../supabase.ts';
import type { VenueCategory } from '../../../ai-app/src/data/providers/types.ts';
import type { Menu } from '../../../ai-app/src/data/providers/types.ts';
import { createVerifiedCatalog, type SourceDoc, type VerifiedCatalog, type VerifiedFile, type VerifiedVenue } from './verified.ts';

interface RestaurantRow { id: string; slug: string; name: string; brand: string | null }
interface BranchRow {
  id: string; restaurant_id: string; name: string; category: VenueCategory; osm_type: string | null; osm_id: number | null;
  lat: number | null; lon: number | null; address: string | null; neighbourhood: string | null; cuisines: string[] | null;
  opening_hours: string | null; slug: string | null; branch_label: string | null; student_priority: number | null;
  cover_key: string | null; cover_needed: string | null;
}
interface VerificationRow { branch_id: string; status: string; basis: string; checked_at: string }
interface VSourceRow { branch_id: string; kind: SourceDoc['kind']; url: string; title: string; note: string | null; accessed_at: string; published_at: string | null; position: number }
interface MenuSourceRow {
  id: string; branch_id: string; kind: string; url: string | null; description: string | null; captured_at: string;
  price_status: 'current' | 'unconfirmed'; title: string | null; price_date: string | null;
}
interface CategoryRow { id: string; branch_id: string; name: string; position: number }
interface DishRow { id: string; branch_id: string; category_id: string | null; source_id: string; name: string; description: string | null; slug: string | null; position: number }
interface PriceRow { dish_id: string; price_kurus: number; source_id: string; verified_at: string | null }
interface MediaRow { id: string; kind: 'cover' | 'dish'; is_representative: boolean; license: string }
interface FeeRow { branch_id: string; source_id: string; label: string; amount_kurus: number; per: 'item' | 'person' | 'order' | 'unspecified'; note: string | null }

/** Veritabanındaki source_kind → arayüzdeki kaynak türü (seed'deki eşlemenin tersi) */
const MENU_KIND: Record<string, SourceDoc['kind']> = { restaurant: 'official_site', municipal: 'municipal', news: 'news', team: 'delivery_platform', osm: 'osm' };
const day = (iso: string) => iso.slice(0, 10);

export interface SupabaseCatalogOptions {
  ttlMs?: number;
  /** PostgREST sayfa boyutu (Supabase varsayılan üst sınırı 1000) */
  pageSize?: number;
  now?: () => number;
  /** Yalnız testler: arşiv listesini değiştirir (varsayılan server/src/catalogArchive.ts) */
  archived?: (id: string) => boolean;
  /** Tahmini fiyat katmanı (7.2.7): doğrulanmış menüsü olmayan şubeler için; veritabanına yazılmaz */
  estimated?: Record<string, Menu>;
}

export function createSupabaseCatalog(sb: Supabase, opts: SupabaseCatalogOptions = {}) {
  const ttl = opts.ttlMs ?? 5 * 60_000;
  const pageSize = opts.pageSize ?? 1000;
  const now = opts.now ?? Date.now;
  let cache: { at: number; catalog: VerifiedCatalog } | null = null;
  let inflight: Promise<VerifiedCatalog> | null = null;
  let lastError: string | null = null;

  /** Tüm satırları Range başlığıyla sayfa sayfa okur (sessizce kesilmez). */
  async function all<T>(path: string): Promise<T[]> {
    const out: T[] = [];
    for (let from = 0; ; from += pageSize) {
      const page = await sb.rest<T[]>(path, { headers: { 'Range-Unit': 'items', Range: `${from}-${from + pageSize - 1}` } });
      out.push(...page);
      if (page.length < pageSize) return out;
    }
  }

  async function load(): Promise<VerifiedCatalog> {
    const [restaurants, branches, verifications, vsources, msources, categories, dishes, prices, fees] = await Promise.all([
      all<RestaurantRow>('restaurants?select=id,slug,name,brand&order=slug'),
      all<BranchRow>('branches?select=id,restaurant_id,name,category,osm_type,osm_id,lat,lon,address,neighbourhood,cuisines,opening_hours,slug,branch_label,student_priority,cover_key,cover_needed&order=slug'),
      all<VerificationRow>('branch_verifications?select=branch_id,status,basis,checked_at&status=eq.verified'),
      // Sıra `position` ile (kimlikler rastgeledir; kimliğe göre sıralamak kaynak sırasını bozar). id yalnız eşitlikte belirleyicidir.
      all<VSourceRow>('verification_sources?select=branch_id,kind,url,title,note,accessed_at,published_at,position&order=position,id'),
      all<MenuSourceRow>('menu_sources?select=id,branch_id,kind,url,description,captured_at,price_status,title,price_date&order=captured_at.desc'),
      all<CategoryRow>('menu_categories?select=id,branch_id,name,position&order=position'),
      // Pasif (is_available = false) ürünler arayüze gitmez
      all<DishRow>('dishes?select=id,branch_id,category_id,source_id,name,description,slug,position&status=eq.published&is_available=is.true&order=position,id'),
      all<PriceRow>('current_dish_prices?select=dish_id,price_kurus,source_id,verified_at'),
      all<FeeRow>('menu_fees?select=branch_id,source_id,label,amount_kurus,per,note&order=id'),
    ]);

    // Yönetim panelinden yüklenen görseller (014). Migration uygulanmadıysa ya da okunamazsa görselsiz devam edilir.
    const optional = async <T>(path: string): Promise<T[]> => all<T>(path).catch(() => []);
    const [media, coverRows, dishMedia] = await Promise.all([
      optional<MediaRow>('media_assets?select=id,kind,is_representative,license&status=eq.active'),
      optional<{ id: string; cover_media_id: string }>('branches?select=id,cover_media_id&cover_media_id=not.is.null'),
      optional<{ dish_id: string; media_id: string }>('image_mappings?select=dish_id,media_id&kind=eq.media'),
    ]);
    const mediaById = new Map(media.map((m) => [m.id, m]));
    const coverByBranch = new Map(coverRows.map((c) => [c.id, mediaById.get(c.cover_media_id)]));
    const photoByDish = new Map(dishMedia.map((x) => [x.dish_id, mediaById.get(x.media_id)]));
    const msById = new Map(msources.map((m) => [m.id, m]));
    const restById = new Map(restaurants.map((r) => [r.id, r]));
    const verByBranch = new Map(verifications.map((v) => [v.branch_id, v]));
    const catById = new Map(categories.map((c) => [c.id, c]));
    const priceByDish = new Map(prices.map((p) => [p.dish_id, p]));
    const group = <T extends { branch_id: string }>(rows: T[]) => {
      const m = new Map<string, T[]>();
      for (const r of rows) m.set(r.branch_id, [...(m.get(r.branch_id) ?? []), r]);
      return m;
    };
    const vsByBranch = group(vsources);
    const msByBranch = group(msources);
    const dishByBranch = group(dishes);
    const feesByBranch = group(fees);

    const venues: VerifiedVenue[] = [];
    for (const b of branches) {
      const r = restById.get(b.restaurant_id);
      const ver = verByBranch.get(b.id);
      // Kimliği (slug) olmayan, doğrulaması olmayan ya da markası görünmeyen şube arayüze GİTMEZ
      if (!r || !ver || !b.slug || !/^bnd-[a-z0-9-]{1,80}$/.test(b.slug)) continue;
      const located = b.lat != null && b.lon != null;
      const ms = msByBranch.get(b.id)?.[0] ?? null; // en yeni menü kaynağı
      const items = ms
        ? (dishByBranch.get(b.id) ?? [])
            // Fiyatı olan tüm yayındaki ürünler (her fiyat kendi kaynağıyla); kaynağı teyitsiz ya da doğrulanmamış fiyat işaretlenir
            .filter((d) => priceByDish.has(d.id))
            .map((d) => ({ d, c: d.category_id ? catById.get(d.category_id) : undefined }))
            // İşletme menüsündeki sıra; eşitlikte (ör. sonradan elle eklenen ürün) kategori sırası, sonra kimlik
            .sort((x, y) => x.d.position - y.d.position || (x.c?.position ?? 999) - (y.c?.position ?? 999) || (x.d.slug ?? '').localeCompare(y.d.slug ?? ''))
            .map(({ d, c }) => ({
              id: d.slug ?? `${b.slug}__${d.id}`,
              category: c?.name ?? 'Diğer',
              name: d.name,
              price: priceByDish.get(d.id)!.price_kurus,
              ...(d.description ? { description: d.description } : {}),
              ...(() => {
                const pr = priceByDish.get(d.id)!;
                // Menü kaynağı güncel olduğu hâlde fiyatı doğrulanmamış ürün (ör. panelden doğrulamasız eklenen) bütçeye girmez.
                // Teyitsiz kaynaklı menünün tamamı zaten menü düzeyinde (priceStatus) işaretlidir.
                return !pr.verified_at && msById.get(pr.source_id)?.price_status === 'current' ? { unverified: true } : {};
              })(),
              ...(photoByDish.get(d.id) ? { photo: { mediaId: photoByDish.get(d.id)!.id, representative: photoByDish.get(d.id)!.is_representative } } : {}),
            }))
        : [];
      venues.push({
        id: b.slug,
        name: b.name,
        category: b.category,
        cuisines: b.cuisines ?? [],
        osm: b.osm_type && b.osm_id ? { type: b.osm_type, id: b.osm_id, name: b.name } : null,
        location: located ? { lat: b.lat!, lon: b.lon!, address: b.address ?? '', neighbourhood: b.neighbourhood ?? '' } : null,
        ...(located ? {} : { addressOnly: { address: b.address, neighbourhood: b.neighbourhood } }),
        openingHours: b.opening_hours,
        verification: {
          status: 'verified',
          basis: ver.basis,
          checkedAt: ver.checked_at,
          sources: (vsByBranch.get(b.id) ?? []).map((s) => ({
            kind: s.kind, url: s.url, title: s.title, accessedAt: s.accessed_at,
            ...(s.note ? { note: s.note } : {}), ...(s.published_at ? { publishedAt: s.published_at } : {}),
          })),
        },
        studentPriority: (b.student_priority ?? 2) as 1 | 2 | 3,
        brand: b.branch_label ? { id: r.slug, name: r.name, branchLabel: b.branch_label } : null,
        cover: coverByBranch.get(b.id)
          ? { kind: 'licensed_photo', url: `/api/media/${coverByBranch.get(b.id)!.id}`, license: coverByBranch.get(b.id)!.license, representative: coverByBranch.get(b.id)!.is_representative }
          : b.cover_key ? { kind: 'library', key: b.cover_key, representative: true } : { kind: 'none', needed: b.cover_needed ?? b.cuisines?.[0] ?? b.category },
        menu:
          ms && items.length
            ? {
                source: {
                  kind: MENU_KIND[ms.kind] ?? 'official_site',
                  url: ms.url ?? '',
                  title: ms.title ?? '',
                  accessedAt: day(ms.captured_at),
                  priceDate: ms.price_date,
                  priceStatus: ms.price_status,
                },
                note: ms.description ?? '',
                items,
                fees: (feesByBranch.get(b.id) ?? [])
                  .filter((f) => f.source_id === ms.id)
                  .map((f) => ({ label: f.label, amount: f.amount_kurus, per: f.per, ...(f.note ? { note: f.note } : {}) })),
              }
            : null,
      });
    }
    const file: VerifiedFile = {
      generatedAt: new Date(now()).toISOString(),
      policy: 'Canlı Supabase (NEYSEK) — yalnız yayındaki ve doğrulanmış kayıtlar, RLS altında okunur.',
      venues,
    };
    return createVerifiedCatalog(file, { archived: opts.archived, estimated: opts.estimated });
  }

  return {
    source: 'supabase' as const,
    lastError: () => lastError,
    /** Yönetim panelinde değişiklik olunca bir sonraki istek veriyi yeniden yükler */
    invalidate() {
      cache = null;
    },
    /** Önbellekli katalog. Hata: önceki canlı veri varsa onu (stale) döner, yoksa 503 fırlatır. */
    async get(): Promise<{ catalog: VerifiedCatalog; stale: boolean }> {
      if (cache && now() - cache.at < ttl) return { catalog: cache.catalog, stale: false };
      inflight ??= load().finally(() => (inflight = null));
      try {
        const catalog = await inflight;
        cache = { at: now(), catalog };
        lastError = null;
        return { catalog, stale: false };
      } catch (e) {
        lastError = e instanceof UpstreamError ? e.message : 'load_failed';
        if (cache) return { catalog: cache.catalog, stale: true };
        throw new UpstreamError(503, 'catalog_unavailable');
      }
    },
  };
}
export type SupabaseCatalog = ReturnType<typeof createSupabaseCatalog>;
