/**
 * SUNUM MODU yerel veri katmanı (Aşama 6.2).
 *
 * Yalnız sunum derlemesine (npm run build:sunum → dist-sunum/) girer; normal uygulamanın giriş dosyası bu
 * klasörü hiç içe aktarmaz. NEYSEK sunucusunun yanıt biçimlerini taklit eder:
 *   - İşletmeler, şubeler, menüler ve fiyatlar GERÇEKTİR (doğrulanmış katalogun aynısı, fixtures/sunum/katalog.json).
 *   - Değerlendirmeler SİMÜLASYONDUR (fixtures/sunum/degerlendirmeler.json): gerçek müşteri deneyimi değildir ve arayüzde
 *     öyle etiketlenir; gerçek kullanıcı değerlendirmeleriyle hiçbir zaman birleştirilmez.
 * İnternete, Supabase'e ya da Gemini'ye bağlanmaz. Yazma işlemleri (hesap, değerlendirme, bildirim) kapalıdır.
 *
 * Tarihler: örnek veri sabit bir "sunum haftası"na göre üretildi. Açılışta tüm tarihler TAM HAFTA kaydırılır;
 * böylece sunum haftası her zaman "tamamlanan son hafta" olur ve Haftanın Öğrenci Dostu kartı örnek verilerle uyumlu kalır.
 */
import { LOCAL_DELIVERY } from '../lib/delivery';
import { ARCHIVED_ITEMS, isArchivedVenue, withoutArchivedItems } from '../../server/src/catalogArchive';
import type { Menu, Venue, VenuePage } from '../data/providers/types';
import { brandSummary, summarize, type Summary } from '../lib/reviewStats';
import { istanbulWeek, weeklyRankingWindow, weeklyTop, WEEKLY_DEFAULTS, type WeeklyReview } from '../lib/weekly';

export interface SunumReview {
  id: string;
  branchId: string;
  userId: string;
  overall: number;
  taste: number;
  priceValue: number;
  service: number;
  studentFriendly: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
  status: 'visible' | 'hidden';
  hiddenReason: string | null;
  scenario: string | null;
}
export interface SunumReviews {
  meta: { anchorWeekStart: string; counts: Record<string, number> };
  users: { id: string; name: string }[];
  reviews: SunumReview[];
}
export interface SunumCatalog {
  meta: { generatedAt: string };
  list: Venue[];
  attribution: VenuePage['attribution'];
  venues: Record<string, Venue>;
  menus: Record<string, Menu | null>;
  catalog: { venue: Venue; menu: Menu }[];
  search: Record<string, string>;
}
export interface LocalResult {
  status: number;
  body: unknown;
}

const PAGE = 10;
const TR = 3 * 3_600_000;
const ALLERGEN = 'Alerjen bilgisi işletmece yayımlanmadıysa “bilinmiyor”dur; alerjin varsa işletmeye mutlaka sor.';
const isStar = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5;
const foldTr = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i');

/** Geçersiz kayıtları ayıklar: aralık dışı puan, bilinmeyen şube, aynı kullanıcının aynı şubeye ikinci kaydı, kurallara uymayan yorum */
export function validReviews(data: SunumReviews, cat: SunumCatalog): SunumReview[] {
  const seen = new Set<string>();
  const users = new Set(data.users.map((u) => u.id));
  return data.reviews.filter((r) => {
    if (!cat.venues[r.branchId] || !users.has(r.userId)) return false;
    if (![r.overall, r.taste, r.priceValue, r.service, r.studentFriendly].every(isStar)) return false;
    if (r.status !== 'visible' && r.status !== 'hidden') return false;
    if (r.comment !== null && (typeof r.comment !== 'string' || r.comment.length < 3 || r.comment.length > 500 || /<\s*[A-Za-z/!?]/.test(r.comment))) return false;
    if (Number.isNaN(Date.parse(r.createdAt)) || Number.isNaN(Date.parse(r.updatedAt))) return false;
    const k = r.branchId + '|' + r.userId;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Sunum haftasını "tamamlanan son hafta"ya getiren kaydırma (ms, tam hafta katı) */
export function weekShift(anchorWeekStart: string, now: number): number {
  const anchorFrom = Date.parse(anchorWeekStart + 'T00:00:00Z') - TR;
  return istanbulWeek(now, -1).from - anchorFrom;
}

/**
 * @param extraMenus Aşama 7.0.1: menüsü olmayan şubeler için marka/örnek menüler (tahmini fiyatlı, etiketli).
 *   Doğrulanmış menüsü olan şubeye ASLA uygulanmaz (gerçek menü her zaman önceliklidir).
 */
export function createPresentationApi(
  rawCat: SunumCatalog,
  data: SunumReviews,
  now: () => number = Date.now,
  extraMenus: Record<string, Menu> = {},
  opts: { archived?: (id: string) => boolean } = {},
) {
  // Aşama 7.2.4.2: normal modla aynı arşiv listesi (ör. Kent Lokantası) sunumda da gösterilmez; fikstür verisi silinmez.
  // opts.archived yalnız motor testleri içindir (arşivden bağımsız algoritma senaryoları); uygulama varsayılanı kullanır.
  const cat = withoutArchived(rawCat, opts.archived ?? isArchivedVenue);
  const extra: Record<string, Menu> = {};
  for (const [id, m] of Object.entries(extraMenus)) if (cat.venues[id] && !cat.menus[id]) extra[id] = m;
  const withMenu = (v: Venue): Venue => (extra[v.id] ? { ...v, hasMenu: true } : v);
  const menuOf = (id: string): Menu | null => cat.menus[id] ?? extra[id] ?? null;
  // Bütçe/plan/asistan kataloğu: doğrulanmış menüler + (sunumda) tahmini fiyatlı ek menüler
  const catalogEntries = [...cat.catalog, ...Object.values(extra).map((m) => ({ venue: withMenu(cat.venues[m.venueId]), menu: m }))];
  const all = validReviews(data, cat);
  const visible = all.filter((r) => r.status === 'visible');
  const names = new Map(data.users.map((u) => [u.id, u.name]));
  const shiftIso = (iso: string) => new Date(Date.parse(iso) + weekShift(data.meta.anchorWeekStart, now())).toISOString();

  // Özet: yalnız görünür değerlendirmeler (gizlenenler ortalamaya, dağılıma ve listeye girmez)
  const branches: Record<string, Summary> = {};
  for (const id of Object.keys(cat.venues)) {
    const list = visible.filter((r) => r.branchId === id);
    if (list.length) branches[id] = summarize(list);
  }
  const byBrand = new Map<string, Summary[]>();
  for (const [id, s] of Object.entries(branches)) {
    const b = cat.venues[id].brandId ?? id;
    byBrand.set(b, [...(byBrand.get(b) ?? []), s]);
  }
  const brands: Record<string, Summary & { branches: number }> = {};
  for (const [b, list] of byBrand) brands[b] = { ...brandSummary(list), branches: list.length };

  function weekly(offset = -1) {
    const shift = weekShift(data.meta.anchorWeekStart, now());
    const week = istanbulWeek(now(), offset);
    const reviews: WeeklyReview[] = visible.map((r) => ({
      branchId: r.branchId,
      at: Date.parse(r.updatedAt) + shift,
      isDemo: true, // sunum verisi sentetiktir; gerçek modda (mode: 'real') HİÇ sayılmaz
      priceValue: r.priceValue,
      studentFriendly: r.studentFriendly,
      taste: r.taste,
      service: r.service,
    }));
    const { winner, rows } = weeklyRankingWindow(reviews, week.from, week.to, { ...WEEKLY_DEFAULTS, mode: 'demo' });
    const v = winner ? cat.venues[winner.branchId] : null;
    return {
      week: { start: week.startDay, end: week.endDay },
      rule: { weights: WEEKLY_DEFAULTS.weights, minReviews: WEEKLY_DEFAULTS.minReviews, priorWeight: WEEKLY_DEFAULTS.priorWeight },
      winner:
        winner && v
          ? { branchId: winner.branchId, name: v.name, brandName: v.brandName ?? null, branchLabel: v.branchLabel ?? null, score: Math.round(winner.score * 100) / 100, count: winner.count, avg: winner.avg, cover: v.cover ?? null }
          : null,
      // M37: ilk 5 (yalnız eşiği geçenler). Sunum verisi sentetiktir; arayüz bölüm düzeyinde "Örnek veriler" ibaresi gösterir.
      top: weeklyTop(rows)
        .filter((r) => !!cat.venues[r.branchId])
        .map((r) => {
          const cv = cat.venues[r.branchId];
          return { branchId: r.branchId, name: cv.name, brandName: cv.brandName ?? null, branchLabel: cv.branchLabel ?? null, score: Math.round(r.score * 100) / 100, count: r.count, avg: r.avg, cover: cv.cover ?? null };
        }),
      sampleTop: [],
      candidates: rows.length,
      eligible: rows.filter((r) => r.eligible).length,
      rows,
    };
  }

  function reviewPage(branchId: string, sort: string, page: number) {
    const list = visible.filter((r) => r.branchId === branchId);
    const t = (r: SunumReview) => Date.parse(r.updatedAt);
    list.sort((a, b) =>
      sort === 'high' ? b.overall - a.overall || t(b) - t(a) || a.id.localeCompare(b.id)
        : sort === 'low' ? a.overall - b.overall || t(b) - t(a) || a.id.localeCompare(b.id)
          : t(b) - t(a) || a.id.localeCompare(b.id),
    );
    const slice = list.slice((page - 1) * PAGE, page * PAGE);
    return {
      summary: branches[branchId] ?? null,
      sort,
      page,
      hasMore: list.length > page * PAGE,
      items: slice.map((r) => ({
        id: r.id,
        overall: r.overall,
        taste: r.taste,
        priceValue: r.priceValue,
        service: r.service,
        studentFriendly: r.studentFriendly,
        comment: r.comment,
        author: names.get(r.userId) ?? 'NEYSEK kullanıcısı',
        createdAt: shiftIso(r.createdAt),
        updatedAt: shiftIso(r.updatedAt),
        edited: t(r) - Date.parse(r.createdAt) > 60_000,
        mine: false,
      })),
      mine: null,
    };
  }

  function venues(u: URL): VenuePage {
    const category = u.searchParams.get('category');
    const term = foldTr(u.searchParams.get('q') ?? '');
    const pageSize = Math.min(Math.max(Number(u.searchParams.get('pageSize')) || 20, 1), 30);
    const page = Math.max(Number(u.searchParams.get('page')) || 1, 1);
    // group=0 → şubeler tek tek (arama dizini); varsayılan: marka başına tek kart (cat.list)
    const base = (u.searchParams.get('group') === '0' ? Object.values(cat.venues).map((v) => ({ ...v, branchCount: 1 })) : cat.list).map(withMenu);
    const list = base.filter((v) => (!category || v.category === category) && (!term || foldTr(`${cat.search[v.id] ?? v.name} ${extra[v.id]?.items.map((i) => i.name).join(' ') ?? ''}`).includes(term)));
    return {
      venues: list.slice((page - 1) * pageSize, page * pageSize),
      page,
      pageSize,
      total: list.length,
      hasMore: page * pageSize < list.length,
      attribution: cat.attribution ?? null,
      retrievedAt: cat.meta.generatedAt,
      stale: false,
    };
  }

  return {
    /** Yol ve yönteme göre sunucu yanıtının aynısı (gövde JSON nesnesi) */
    handle(method: string, path: string): LocalResult {
      const u = new URL(path, 'http://sunum.local');
      const p = u.pathname;
      if (method === 'GET') {
        if (p === '/api/venues') return { status: 200, body: venues(u) };
        if (p === '/api/catalog') return { status: 200, body: { generatedAt: cat.meta.generatedAt, entries: catalogEntries, allergenNotice: ALLERGEN, stale: false } };
        // M49.1: sunum derlemesi sunucusuzdur; sipariş bağlantıları uygulamayla gelen yerel dosyalardan gelir
        if (p === '/api/delivery') return { status: 200, body: { ...LOCAL_DELIVERY, source: 'local', stale: false, fetchedAt: null } };
        if (p === '/api/reviews/summary') return { status: 200, body: { branches, brands } };
        if (p === '/api/reviews/weekly') {
          const { rows: _rows, ...w } = weekly();
          void _rows;
          return { status: 200, body: w };
        }
        if (p === '/api/assistant/status') return { status: 200, body: { ai: false, configured: false, model: null, reason: 'presentation', quota: null } };
        const m = /^\/api\/venues\/([^/]{1,120})(\/menu|\/reviews)?$/.exec(p);
        if (m) {
          const id = decodeURIComponent(m[1]);
          if (!cat.venues[id]) return { status: 404, body: { error: 'not_found' } };
          if (m[2] === '/menu') return { status: 200, body: { menu: menuOf(id), allergenNotice: ALLERGEN } };
          if (m[2] === '/reviews') {
            const sort = u.searchParams.get('sort') ?? 'new';
            const page = Number(u.searchParams.get('page') ?? '1');
            if (!['new', 'high', 'low'].includes(sort) || !Number.isInteger(page) || page < 1 || page > 500) return { status: 400, body: { error: 'invalid_input' } };
            return { status: 200, body: reviewPage(id, sort, page) };
          }
          const v = withMenu(cat.venues[id]);
          return { status: 200, body: { venue: { ...v, branches: v.branches?.map((b) => (extra[b.id] ? { ...b, hasMenu: true } : b)) }, stale: false } };
        }
      }
      // Sunum modu salt okunurdur: hesap, değerlendirme yazma, bildirim ve yapay zekâ kapalı
      if (p.startsWith('/api/')) return { status: p.startsWith('/api/assistant/') ? 503 : 403, body: { error: 'presentation_readonly' } };
      return { status: 404, body: { error: 'not_found' } };
    },
    weekly,
    stats: { all: all.length, visible: visible.length, hidden: all.length - visible.length },
  };
}

/** Arşivlenen şubeleri sunum kataloğunun bütün bölümlerinden çıkarır (fikstür dosyası değişmez) */
export function withoutArchived(cat: SunumCatalog, archived: (id: string) => boolean = isArchivedVenue): SunumCatalog {
  const keep = (id: string) => !archived(id);
  const trim = <V extends { branches?: { id: string }[]; branchCount?: number }>(v: V): V => {
    if (!v.branches) return v;
    const branches = v.branches.filter((b) => keep(b.id));
    return { ...v, branches, branchCount: branches.length };
  };
  const pick = <T,>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([id]) => keep(id)));
  return {
    ...cat,
    list: cat.list.filter((v) => keep(v.id)).map(trim),
    venues: Object.fromEntries(Object.entries(cat.venues).filter(([id]) => keep(id)).map(([id, v]) => [id, trim(v)])),
    // M25: pasif ürünler menülerden, bütçe kataloğundan ve arama metninden çıkarılır
    menus: Object.fromEntries(Object.entries(pick(cat.menus)).map(([id, m]) => [id, trimMenu(m)])),
    catalog: cat.catalog.filter((e) => keep(e.venue.id)).map((e) => ({ ...e, menu: trimMenu(e.menu)! })),
    search: Object.fromEntries(Object.entries(pick(cat.search)).map(([id, text]) => [id, trimSearch(id, text)])),
  };
}

function trimMenu<M extends Menu | null>(m: M): M {
  if (!m) return m;
  const items = withoutArchivedItems(m.venueId, m.items);
  return items === m.items ? m : { ...m, items };
}
/** Arama metni "ad tür ürün adları…" biçiminde tek satırdır; pasif ürünün adı tam sözcük olarak çıkarılır */
function trimSearch(venueId: string, text: string): string {
  let out = text;
  for (const it of ARCHIVED_ITEMS) {
    if (it.venueId !== venueId) continue;
    const i = ` ${out} `.indexOf(` ${it.name} `);
    if (i >= 0) out = (out.slice(0, Math.max(i - 1, 0)) + ' ' + out.slice(i + it.name.length)).replace(/\s+/g, ' ').trim();
  }
  return out;
}
