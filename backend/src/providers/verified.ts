/**
 * Doğrulanmış işletme kataloğu (SUNUCU TARAFI) — server/data/verified-bandirma.json.
 *
 * Arayüze YALNIZ "verified" durumundaki işletmeler gider. OSM'den gelen ama bağımsız bir kaynakla doğrulanmamış
 * işletmeler (pending) ve elenenler (filtered) dosyada inceleme için tutulur, API'den dönmez.
 * Supabase onaylanıp aktarım yapılana kadar bu dosya tek kaynaktır; aktarım sonrası aynı arayüz Supabase'den beslenir.
 */
import { confirmedPlaceId } from '../googlePlaces.ts';
import { isArchivedVenue, withoutArchivedItems } from '../catalogArchive.ts';
import { readFileSync } from 'node:fs';
import type { BranchRef, CoverRef, Menu, MenuFee, MenuItem, Venue, VenueCategory, VenuePage } from '../../../ai-app/src/data/providers/types.ts';
import { allergensFromList } from '../../../ai-app/src/lib/allergens.ts';
import { findMahalle, mahalleAreas, normalizeAreaName, roundCoords, type AreaInfo, type MahalleDef } from '../../../ai-app/src/lib/geo.ts';
import { distanceM, foldTr, OSM_ATTRIBUTION, OSM_LICENSE } from './osm.ts';

export interface SourceDoc {
  kind: 'official_site' | 'delivery_platform' | 'municipal' | 'news' | 'osm';
  url: string;
  title: string;
  accessedAt: string;
  note?: string;
  publishedAt?: string;
  priceDate?: string | null;
  priceStatus?: 'current' | 'unconfirmed';
}
export interface VerifiedItem {
  id: string;
  category: string;
  name: string;
  price: number; // kuruş
  description?: string;
  /** Fiyat doğrulanmadı ya da kaynağı teyitsiz: bütçe önerilerine girmez */
  unverified?: boolean;
  /** Yönetim panelinden yüklenen ürün görseli (/api/media/<id>) */
  photo?: { mediaId: string; representative: boolean };
}
export interface VerifiedVenue {
  id: string;
  name: string;
  category: VenueCategory;
  cuisines: string[];
  osm: { type: string; id: number; name: string } | null;
  location: { lat: number; lon: number; address: string; neighbourhood: string } | null;
  addressOnly?: { address: string | null; neighbourhood: string | null };
  openingHours: string | null;
  verification: { status: 'verified'; basis: string; checkedAt: string; sources: SourceDoc[] };
  studentPriority: 1 | 2 | 3;
  brand?: { id: string; name: string; branchLabel: string } | null;
  cover?: CoverRef;
  menu: { source: SourceDoc; note: string; items: VerifiedItem[]; fees?: (MenuFee & { source?: unknown })[] } | null;
}
export interface VerifiedFile {
  generatedAt: string;
  policy: string;
  venues: VerifiedVenue[];
}

let mahCache: MahalleDef[] | null = null;
/** Bandırma'nın resmî mahalle adları (dosya yoksa boş liste: yalnız işletme adreslerinden türetilen alanlar kalır) */
export function officialMahalleler(path = new URL('../../data/bandirma-mahalleler.json', import.meta.url)): MahalleDef[] {
  if (mahCache) return mahCache;
  try {
    mahCache = (JSON.parse(readFileSync(path, 'utf8')) as { mahalleler: MahalleDef[] }).mahalleler;
  } catch {
    mahCache = [];
  }
  return mahCache;
}

export function loadVerified(path = new URL('../../data/verified-bandirma.json', import.meta.url)): VerifiedFile {
  const f = JSON.parse(readFileSync(path, 'utf8')) as VerifiedFile;
  f.venues = f.venues.filter((v) => v.verification?.status === 'verified');
  return f;
}

export function toVenue(v: VerifiedVenue, here?: { lat: number; lon: number } | null): Venue {
  const addr = v.location ?? v.addressOnly ?? null;
  const parts = [addr?.address, addr?.neighbourhood, 'Bandırma'].filter(Boolean);
  return {
    id: v.id,
    name: v.name,
    location: v.location
      ? { lat: v.location.lat, lon: v.location.lon, address: parts.join(', '), area: v.location.neighbourhood }
      : null,
    address: parts.length > 1 ? parts.join(', ') : null,
    cuisines: v.cuisines,
    openingHours: v.openingHours,
    category: v.category,
    brand: v.brand?.name ?? null,
    brandId: v.brand?.id ?? v.id,
    brandName: v.brand?.name ?? v.name,
    branchLabel: v.brand?.branchLabel ?? null,
    branchCount: 1,
    cover: v.cover ?? { kind: 'none', needed: v.cuisines[0] ?? v.category },
    mapsUrl: mapsUrl(v),
    distanceM: here && v.location ? Math.round(distanceM(here, v.location)) : null,
    hasMenu: !!v.menu?.items.length,
    verification: { basis: v.verification.basis, checkedAt: v.verification.checkedAt, sources: v.verification.sources },
    source: {
      provider: 'verified',
      sourceId: v.id,
      url: v.verification.sources[0]?.url,
      license: v.osm ? OSM_LICENSE : undefined,
      attribution: v.osm ? OSM_ATTRIBUTION : undefined,
      retrievedAt: v.verification.checkedAt,
      verifiedAt: v.verification.checkedAt,
      verifiedBy: 'team',
      isDemo: false,
    },
  };
}

/**
 * Google Haritalar'da arama bağlantısı (Maps URLs; ücretsiz, anahtar gerektirmez, Places API DEĞİL).
 * İşletme adı + açık adres + ilçe ile aranır ki doğru şube açılsın. Yorum/puan ÇEKİLMEZ.
 */
export function mapsUrl(v: Pick<VerifiedVenue, 'name' | 'location' | 'addressOnly'> & { id?: string }): string {
  const addr = v.location?.address ?? v.addressOnly?.address ?? v.location?.neighbourhood ?? v.addressOnly?.neighbourhood ?? '';
  const q = [v.name, addr, 'Bandırma', 'Balıkesir'].filter(Boolean).join(', ');
  // M27: şubesi teyit edilmiş işletmede bağlantı Google'ın kendi kaydına (Place ID) sabitlenir → yanlış şube açılmaz.
  // Yine yalnız bir Maps URL'sidir (ücretsiz, anahtarsız); teyitsiz işletmede eskisi gibi ad + adres araması yapılır.
  const pid = v.id ? confirmedPlaceId(v.id) : null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}${pid ? `&query_place_id=${encodeURIComponent(pid)}` : ''}`;
}

export function toMenu(v: VerifiedVenue): Menu | null {
  if (!v.menu?.items.length) return null;
  const s = v.menu.source;
  const items: MenuItem[] = v.menu.items.map((it) => ({
    id: it.id,
    venueId: v.id,
    name: it.name,
    description: it.description ?? null,
    price: it.price,
    currency: 'TRY',
    category: it.category,
    dietTags: [],
    allergens: allergensFromList([]), // yayımlanmadı → "Bilinmiyor"
    photo: it.photo ? { url: `/api/media/${it.photo.mediaId}`, licensed: !it.photo.representative } : null,
    ...(it.unverified ? { priceUnverified: true } : {}),
    source: { provider: 'verified', sourceId: it.id, url: s.url, retrievedAt: s.accessedAt, verifiedAt: s.accessedAt, verifiedBy: 'team', isDemo: false },
  }));
  return {
    venueId: v.id,
    items,
    source: { provider: 'verified', sourceId: v.id, url: s.url, retrievedAt: s.accessedAt, verifiedAt: s.accessedAt, verifiedBy: 'team', isDemo: false },
    disclaimer: v.menu.note,
    priceDate: s.priceDate ?? s.publishedAt ?? null,
    sourceTitle: s.title,
    // Haber kaynaklı fiyat işletmeden teyit edilmemiştir; açıkça "current" denmedikçe güncel sayılmaz
    priceStatus: s.priceStatus ?? (s.kind === 'official_site' ? 'current' : 'unconfirmed'),
    fees: (v.menu.fees ?? []).map(({ label, amount, per, note }) => ({ label, amount, per, note })),
  };
}

/**
 * Sıralama kuralı (kaynaktan BAĞIMSIZ): konum verildiyse mesafe → öğrenci önceliği → menüsü olan → ad.
 * Veritabanı satırları belirli bir sırayla gelmek zorunda değildir; liste, şube seçici ve bütçe kataloğu bu kuralla
 * sıralanır ki JSON ve Supabase kaynakları aynı sonucu versin.
 */
function venueOrder(byId: Map<string, VerifiedVenue>, here: { lat: number; lon: number } | null) {
  return (a: Venue, b: Venue) =>
    (here ? (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity) : 0) ||
    byId.get(a.id)!.studentPriority - byId.get(b.id)!.studentPriority ||
    Number(b.hasMenu) - Number(a.hasMenu) ||
    a.name.localeCompare(b.name, 'tr');
}

export function createVerifiedCatalog(
  input: VerifiedFile = loadVerified(),
  opts: { archived?: (id: string) => boolean; estimated?: Record<string, Menu>; /** Yalnız sunum fikstürü üretimi: pasif ürünleri de dosyaya yazar (geri alınabilirlik) */ keepArchivedItems?: boolean } = {},
) {
  // Aşama 7.2.4.2: arşivlenen şubeler (ör. Kent Lokantası) aktif katalogdan çıkarılır; veri dosyada kalır (geri alınabilir).
  // opts.archived yalnız sunum fikstürü üretimi ve motor testleri içindir; uygulama varsayılan arşiv listesini kullanır.
  const archived = opts.archived ?? isArchivedVenue;
  // M25: pasif ürünler (catalogArchive.ts › ARCHIVED_ITEMS) her kaynakta (JSON ve canlı Supabase) burada süzülür; veri silinmez.
  const file: VerifiedFile = {
    ...input,
    venues: input.venues
      .filter((v) => !archived(v.id))
      .map((v) => {
        if (!v.menu || opts.keepArchivedItems) return v;
        const items = withoutArchivedItems(v.id, v.menu.items);
        return items === v.menu.items ? v : { ...v, menu: { ...v.menu, items } };
      }),
  };
  const byId = new Map(file.venues.map((v) => [v.id, v]));
  // Aşama 7.2.7 · M06: tahmini fiyat katmanı (providers/estimated.ts). YALNIZ doğrulanmış menüsü olmayan şubeye uygulanır;
  // doğrulanmış menünün üzerine yazmaz. Verilmezse (sunum fikstürü, testler) katalog eskisi gibi yalnız doğrulanmış veridir.
  const est = (id: string): Menu | null => (!byId.get(id)?.menu?.items.length && opts.estimated?.[id]) || null;
  const tv = (v: VerifiedVenue, here?: { lat: number; lon: number } | null): Venue => {
    const out = toVenue(v, here);
    return est(v.id) ? { ...out, hasMenu: true } : out;
  };
  const menuOf = (v: VerifiedVenue): Menu | null => toMenu(v) ?? est(v.id);
  return {
    generatedAt: file.generatedAt,
    list(q: { lat?: number; lon?: number; category?: VenueCategory; q?: string; page?: number; pageSize?: number; groupBrands?: boolean }): VenuePage {
      const here = q.lat != null && q.lon != null ? { lat: q.lat, lon: q.lon } : null;
      const term = q.q ? foldTr(q.q) : '';
      let list = file.venues
        .filter((v) => (!q.category || v.category === q.category) && (!term || foldTr(`${v.name} ${v.cuisines.join(' ')} ${menuOf(v)?.items.map((i) => i.name).join(' ') ?? ''}`).includes(term)))
        .map((v) => tv(v, here));
      // Öğrenci önceliği (uygun fiyat / hızlı servis) → menüsü olan → mesafe → ad
      list.sort(venueOrder(byId, here));
      // Marka gruplama: aynı markanın şubeleri tek kartta (sıralamada en öndeki şube temsil eder)
      if (q.groupBrands !== false) {
        const seen = new Map<string, Venue>();
        for (const v of list) {
          const g = seen.get(v.brandId!);
          if (g) g.branchCount = (g.branchCount ?? 1) + 1;
          else seen.set(v.brandId!, { ...v, branchCount: 1 });
        }
        list = [...seen.values()];
      }
      const pageSize = Math.min(Math.max(q.pageSize ?? 20, 1), 30);
      const page = Math.max(q.page ?? 1, 1);
      return {
        venues: list.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        total: list.length,
        hasMore: page * pageSize < list.length,
        attribution: { text: OSM_ATTRIBUTION, url: 'https://www.openstreetmap.org/copyright', license: OSM_LICENSE },
        retrievedAt: file.generatedAt,
        stale: false,
      };
    },
    get(id: string, here?: { lat: number; lon: number } | null) {
      const v = byId.get(id);
      if (!v) return null;
      const out = tv(v, here);
      const siblings = file.venues.filter((x) => (x.brand?.id ?? x.id) === out.brandId);
      out.branchCount = siblings.length;
      out.branches = siblings
        .map((x) => tv(x, here))
        .sort(venueOrder(byId, here ?? null))
        .map((t): BranchRef => ({ id: t.id, name: t.name, branchLabel: t.branchLabel ?? null, address: t.address ?? null, distanceM: t.distanceM ?? null, hasMenu: !!t.hasMenu }));
      return out;
    },
    menu(id: string) {
      const v = byId.get(id);
      return v ? menuOf(v) : null;
    },
    /** Aşama 7.2.8: konum seçimi için alanlar — YALNIZ aktif doğrulanmış işletmelerin adres verisinden türetilir (uydurma yok).
     *  Merkez, o alandaki koordinatlı işletmelerin ortalamasıdır; idari mahalle merkezi değildir. */
    areas(): AreaInfo[] {
      // M15: konum seçenekleri YALNIZ Bandırma'nın resmî mahalleleridir (server/data/bandirma-mahalleler.json; yalnız adlar).
      // AVM gibi mahalle olmayan adres alanları ve genel bölgeler seçenek değildir. İşletmesi olmayan mahalle de seçilebilir:
      // katalogun tamamı her mahallede görünür; merkez yoksa mesafe/yakınlık iddia edilmez. Sıra alfabetiktir.
      const defs = officialMahalleler();
      const groups = new Map<string, { n: number; pts: { lat: number; lon: number }[] }>();
      for (const v of file.venues) {
        const d = findMahalle(normalizeAreaName(v.location?.neighbourhood ?? v.addressOnly?.neighbourhood), defs);
        if (!d) continue;
        const g = groups.get(d.name) ?? { n: 0, pts: [] };
        g.n += 1;
        if (v.location) g.pts.push({ lat: v.location.lat, lon: v.location.lon });
        groups.set(d.name, g);
      }
      return mahalleAreas(defs, (d) => {
        const g = groups.get(d.name);
        if (!g) return undefined;
        return { count: g.n, center: g.pts.length ? roundCoords({ lat: g.pts.reduce((a, p) => a + p.lat, 0) / g.pts.length, lon: g.pts.reduce((a, p) => a + p.lon, 0) / g.pts.length }) : null };
      });
    },
    /** Teyit edilmemiş fiyatlı menü sayısı (asistan bunların önerilere alınmadığını söyler) */
    unconfirmedMenus() {
      return file.venues.filter((v) => toMenu(v)?.priceStatus === 'unconfirmed').length;
    },
    /** Arayüzün bütçe planı için: YALNIZ fiyatı güncel (işletmenin kendi menüsü) olan doğrulanmış menüler.
     *  Teyit edilmemiş fiyatlı menüler (ör. haberden) bütçe önerilerine girmez; mekân detayında uyarıyla görünür. */
    catalog(o: { includeEstimated?: boolean } = {}) {
      // includeEstimated: arayüzün bütçe kataloğu tahmini menüleri de alır (ürünler `priceEstimated` ile işaretlidir ve
      // öneriler "tahmini" olarak gösterilir). Sunucudaki asistan ve diğer çağrılar varsayılan olarak yalnız doğrulanmış veriyi kullanır.
      return file.venues
        .map((v) => ({ v, menu: toMenu(v) ?? (o.includeEstimated ? est(v.id) : null) }))
        .filter((x): x is { v: VerifiedVenue; menu: Menu } => !!x.menu && x.menu.priceStatus === 'current')
        .map(({ v, menu }) => ({ venue: tv(v), menu }))
        .sort((a, b) => venueOrder(byId, null)(a.venue, b.venue));
    },
  };
}
export type VerifiedCatalog = ReturnType<typeof createVerifiedCatalog>;
