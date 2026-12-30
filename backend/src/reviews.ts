/**
 * Değerlendirmeler (Aşama 6.1).
 *
 *   GET  /api/reviews/summary                 herkese açık: şube ve marka (ağırlıklı) özetleri
 *   GET  /api/reviews/weekly                  herkese açık: tamamlanan son takvim haftasının öğrenci dostu seçimi
 *   GET  /api/venues/:slug/reviews?sort&page  herkese açık liste (oturum varsa kendi kaydı "mine" ile işaretlenir)
 *   GET  /api/reviews/mine                    oturum gerekli: kendi değerlendirmelerim (gizlenenler dahil)
 *   POST /api/reviews                         oturum gerekli: oluştur/güncelle (şube başına tek kayıt)
 *   POST /api/reviews/delete                  oturum gerekli: kendi değerlendirmemi sil
 *   POST /api/reviews/report                  oturum gerekli: uygunsuz değerlendirmeyi bildir (otomatik gizleme YOK)
 *
 * Okuma, kimlik içermeyen public_reviews ve branch_rating_stats tablolarından yapılır; yanıtta kullanıcı kimliği
 * ya da e-posta yoktur. Yazma, kullanıcının KENDİ jetonuyla yapılır (RLS + tetikleyiciler sahipliği zorlar).
 * Gizlenen ve sentetik değerlendirmeler veritabanında listeden ve özetten zaten çıkarılmıştır.
 */
import { loadSampleRatings, sampleRanking } from './sampleRatings.ts';
import { isArchivedVenue } from './catalogArchive.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { bearerToken, HttpError, type createAuth } from './auth.ts';
import type { Supabase } from './supabase.ts';
import type { createRateLimiter } from './rateLimit.ts';
import type { VerifiedCatalog } from './providers/verified.ts';
import { istanbulWeek, weeklyRankingWindow, weeklyTop, WEEKLY_DEFAULTS, WEEKLY_TOP_N, type WeeklyReview } from '../../ai-app/src/lib/weekly.ts';
import { brandSummary, type Summary } from '../../ai-app/src/lib/reviewStats.ts';

export { brandSummary, type Summary };

type Limiter = ReturnType<typeof createRateLimiter>;
export interface ReviewDeps {
  sb: Supabase | null;
  auth: ReturnType<typeof createAuth>;
  now: () => number;
  log: (l: string) => void;
  send: (res: ServerResponse, status: number, body: unknown, extra?: Record<string, string>) => void;
  readJson: (req: IncomingMessage, max?: number) => Promise<Record<string, unknown>>;
  limit: (lim: Limiter, key: string) => void;
  writes: Limiter;
  /** M27: false ise örnek puanlar ve örnek kazanan hiç dönmez (SAMPLE_RATINGS=off). Varsayılan açık. */
  sampleRatings?: boolean;
  catalog: () => Promise<{ catalog: VerifiedCatalog; stale: boolean }>;
}

const SLUG_RE = /^bnd-[a-z0-9-]{1,80}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PAGE = 10;
const REASONS = ['spam', 'hakaret', 'alakasiz', 'kisisel_bilgi', 'diger'] as const;
const bad = (): never => {
  throw new HttpError(400, 'invalid_input');
};
const star = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5 ? v : bad());

/** Yorum: düz metin. HTML etiketi benzeri içerik, kontrol/yön karakterleri reddedilir; boşluklar sadeleştirilir. */
export function cleanComment(v: unknown, max = 500): string | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string') return bad();
  const t = v
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!t) return null;
  if (t.length < 3 || t.length > max) throw new HttpError(400, 'comment_length');
  if (/<\s*[A-Za-z/!?]/.test(t)) throw new HttpError(400, 'comment_markup');
  if (/[\u0000-\u0009\u000b-\u001f\u007f​-‏‪-‮⁦-⁩]/.test(t)) throw new HttpError(400, 'invalid_input');
  return t;
}

interface StatRow {
  rating_count: number; avg_overall: number | null; avg_taste: number | null; avg_price_value: number | null; avg_service: number | null;
  avg_student: number | null; student_count: number; c1: number; c2: number; c3: number; c4: number; c5: number;
  branch: { slug: string | null; restaurant: { slug: string } | null } | null;
}
const num = (v: number | string | null) => (v === null || v === undefined ? null : Number(v));
const summaryOf = (r: StatRow): Summary => ({
  count: r.rating_count,
  avg: { overall: num(r.avg_overall), taste: num(r.avg_taste), priceValue: num(r.avg_price_value), service: num(r.avg_service), studentFriendly: num(r.avg_student) },
  studentCount: r.student_count,
  dist: [r.c1, r.c2, r.c3, r.c4, r.c5],
});

interface PubRow {
  rating_id: string; overall: number; taste: number | null; price_value: number | null; service: number | null; student_friendly: number | null;
  comment: string | null; author_name: string; created_at: string; updated_at: string;
}
const reviewOut = (r: PubRow, mine: boolean) => ({
  id: r.rating_id,
  overall: r.overall,
  taste: r.taste,
  priceValue: r.price_value,
  service: r.service,
  studentFriendly: r.student_friendly,
  comment: r.comment,
  author: r.author_name,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  edited: Date.parse(r.updated_at) - Date.parse(r.created_at) > 60_000,
  mine,
});

export function createReviews(d: ReviewDeps) {
  const samplesOn = d.sampleRatings !== false;
  const need = () => {
    if (!d.sb) throw new HttpError(503, 'not_configured');
    return d.sb;
  };
  const cache = new Map<string, { at: number; v: unknown }>();
  let gen = 0; // yazma sırasında başlamış eski okuma, temizlenen önbelleği yeniden eski veriyle doldurmasın
  const cached = async <T>(key: string, ms: number, fn: () => Promise<T>): Promise<T> => {
    const hit = cache.get(key);
    if (hit && d.now() - hit.at < ms) return hit.v as T;
    const g = gen;
    const v = await fn();
    if (g === gen) cache.set(key, { at: d.now(), v });
    return v;
  };
  const invalidate = () => {
    gen++;
    cache.clear();
  };

  async function branchId(slug: string): Promise<string> {
    // Arşivlenen şube (Aşama 7.2.4.2) aktif katalogda yok: değerlendirme okunmaz/yazılmaz (kayıtlar silinmez)
    if (!SLUG_RE.test(slug) || isArchivedVenue(slug)) throw new HttpError(404, 'not_found');
    const m = await cached(`bid:${slug}`, 10 * 60_000, () => need().rest<{ id: string }[]>(`branches?select=id&slug=eq.${encodeURIComponent(slug)}&limit=1`));
    if (!m[0]) throw new HttpError(404, 'not_found');
    return m[0].id;
  }

  async function summaries() {
    return cached('summary', 30_000, async () => {
      const rows = await need().rest<StatRow[]>(
        'branch_rating_stats?select=rating_count,avg_overall,avg_taste,avg_price_value,avg_service,avg_student,student_count,c1,c2,c3,c4,c5,branch:branches(slug,restaurant:restaurants(slug))&rating_count=gt.0&limit=5000',
      );
      const branches: Record<string, Summary> = {};
      const byBrand = new Map<string, Summary[]>();
      for (const r of rows) {
        const slug = r.branch?.slug;
        if (!slug) continue;
        const s = summaryOf(r);
        branches[slug] = s;
        const brand = r.branch?.restaurant?.slug;
        if (brand) byBrand.set(brand, [...(byBrand.get(brand) ?? []), s]);
      }
      const brands: Record<string, Summary & { branches: number }> = {};
      for (const [b, list] of byBrand) brands[b] = { ...brandSummary(list), branches: list.length };
      // M07: örnek puanlar AYRI alanda döner; gerçek özetlere (branches/brands) hiçbir zaman karışmaz
      return { branches, brands, samples: samplesOn ? loadSampleRatings() : {} };
    });
  }

  async function weekly() {
    const week = istanbulWeek(d.now(), -1);
    return cached(`weekly:${week.startDay}`, 5 * 60_000, async () => {
      const from = new Date(week.from).toISOString();
      const to = new Date(week.to).toISOString();
      const rows = await need().rest<(PubRow & { branch: { slug: string | null } | null })[]>(
        `public_reviews?select=overall,taste,price_value,service,student_friendly,updated_at,branch:branches(slug)&updated_at=gte.${encodeURIComponent(from)}&updated_at=lt.${encodeURIComponent(to)}&taste=not.is.null&price_value=not.is.null&service=not.is.null&student_friendly=not.is.null&limit=20000`,
      );
      const reviews: WeeklyReview[] = rows
        .filter((r) => r.branch?.slug && !isArchivedVenue(r.branch.slug))
        .map((r) => ({ branchId: r.branch!.slug!, at: Date.parse(r.updated_at), isDemo: false, priceValue: r.price_value!, studentFriendly: r.student_friendly!, taste: r.taste!, service: r.service! }));
      const { winner, rows: ranked } = weeklyRankingWindow(reviews, week.from, week.to);
      const { catalog } = await d.catalog();
      const v = winner ? catalog.get(winner.branchId, null) : null;
      // M07: gerçek kazanan yoksa, örnek puanlarla hesaplanan ayrı ve etiketli bir "örnek kazanan" döner.
      // Örnek puanlar yukarıdaki gerçek sıralamaya (weeklyRankingWindow) GİRMEZ; gerçek kazanan varsa bu alan hiç dolmaz.
      const sampleRows = winner && v ? [] : samplesOn ? sampleRanking(loadSampleRatings(), (id) => !!catalog.get(id, null)) : [];
      const top = sampleRows[0] ?? null;
      const sv = top ? catalog.get(top.branchId, null) : null;
      // M37: ana sayfadaki "ilk 5" alanı. GERÇEK liste yalnız eşiği geçen şubelerden oluşur (katalogda olmayan / arşivli şube girmez).
      // ÖRNEK liste ayrı alandadır ve yalnız gerçek liste boşken dolar; ikisi hiçbir zaman tek listede birleşmez.
      const realTop = weeklyTop(ranked)
        .map((r) => ({ r, cv: catalog.get(r.branchId, null) }))
        .filter((x) => !!x.cv)
        .map(({ r, cv }) => ({ branchId: r.branchId, name: cv!.name, brandName: cv!.brandName ?? null, branchLabel: cv!.branchLabel ?? null, score: Math.round(r.score * 100) / 100, count: r.count, avg: r.avg, cover: cv!.cover ?? null }));
      const sampleTop = realTop.length
        ? []
        : sampleRows.slice(0, WEEKLY_TOP_N).map((r) => {
            const cv = catalog.get(r.branchId, null)!;
            return { branchId: r.branchId, name: cv.name, brandName: cv.brandName ?? null, branchLabel: cv.branchLabel ?? null, score: r.score, count: r.count, avg: r.avg, cover: cv.cover ?? null, sample: true as const };
          });
      return {
        week: { start: week.startDay, end: week.endDay },
        rule: { weights: WEEKLY_DEFAULTS.weights, minReviews: WEEKLY_DEFAULTS.minReviews, priorWeight: WEEKLY_DEFAULTS.priorWeight },
        winner:
          winner && v
            ? { branchId: winner.branchId, name: v.name, brandName: v.brandName ?? null, branchLabel: v.branchLabel ?? null, score: Math.round(winner.score * 100) / 100, count: winner.count, avg: winner.avg, cover: v.cover ?? null }
            : null,
        sampleWinner: top && sv ? { branchId: top.branchId, name: sv.name, brandName: sv.brandName ?? null, branchLabel: sv.branchLabel ?? null, score: top.score, count: top.count, avg: top.avg, cover: sv.cover ?? null, sample: true as const } : null,
        top: realTop,
        sampleTop,
        candidates: ranked.length,
        eligible: ranked.filter((r) => r.eligible).length,
      };
    });
  }

  return {
    async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
      const p = url.pathname;
      const m = req.method;
      const send = d.send;
      if (m === 'GET' && p === '/api/reviews/summary') {
        send(res, 200, await summaries(), { 'Cache-Control': 'no-cache' }); // tarayıcı önbelleği yazma sonrası eski puanı göstermesin
        return true;
      }
      if (m === 'GET' && p === '/api/reviews/weekly') {
        send(res, 200, await weekly(), { 'Cache-Control': 'no-cache' });
        return true;
      }
      const list = /^\/api\/venues\/(bnd-[a-z0-9-]{1,80})\/reviews$/.exec(p);
      if (m === 'GET' && list) {
        const slug = list[1];
        const sort = url.searchParams.get('sort') ?? 'new';
        if (!['new', 'high', 'low'].includes(sort)) bad();
        const page = Number(url.searchParams.get('page') ?? '1');
        if (!Number.isInteger(page) || page < 1 || page > 500) bad();
        const id = await branchId(slug);
        const order = sort === 'high' ? 'overall.desc,updated_at.desc' : sort === 'low' ? 'overall.asc,updated_at.desc' : 'updated_at.desc';
        const rows = await need().rest<PubRow[]>(
          `public_reviews?select=rating_id,overall,taste,price_value,service,student_friendly,comment,author_name,created_at,updated_at&branch_id=eq.${id}&order=${order},rating_id.asc&limit=${PAGE + 1}&offset=${(page - 1) * PAGE}`,
        );
        // Oturum varsa: kullanıcının kendi kaydı (gizlenmiş olsa bile) ayrıca döner; kimlik yanıtta YOK
        let mine: Record<string, unknown> | null = null;
        const token = req.headers.authorization ? bearerToken(req.headers.authorization) : null;
        if (req.headers.authorization) {
          await d.auth.requireUser(req.headers.authorization);
          const own = await need().rest<(PubRow & { id: string; status: string })[]>(
            `ratings?select=id,overall,taste,price_value,service,student_friendly,comment,author_name,created_at,updated_at,status&branch_id=eq.${id}&limit=1`,
            { userToken: token! },
          );
          if (own[0]) mine = { ...reviewOut({ ...own[0], rating_id: own[0].id }, true), hidden: own[0].status === 'hidden' };
        }
        const mineId = mine?.id;
        const all = await summaries();
        const summary = all.branches[slug] ?? null;
        send(res, 200, {
          summary,
          // Gerçek değerlendirme yokken gösterilebilecek ÖRNEK puan özeti (etiketli; yorum içermez)
          sampleSummary: summary && summary.count > 0 ? null : (all.samples[slug] ?? null),
          sort,
          page,
          hasMore: rows.length > PAGE,
          items: rows.slice(0, PAGE).map((r) => reviewOut(r, r.rating_id === mineId)),
          mine,
        }, { 'Cache-Control': 'no-store' });
        return true;
      }
      if (!p.startsWith('/api/reviews')) return false;

      const user = await d.auth.requireUser(req.headers.authorization);
      const token = bearerToken(req.headers.authorization)!;
      if (m === 'GET' && p === '/api/reviews/mine') {
        const rows = await need().rest<(PubRow & { id: string; status: string; branch: { slug: string | null; name: string } | null })[]>(
          'ratings?select=id,overall,taste,price_value,service,student_friendly,comment,author_name,created_at,updated_at,status,branch:branches(slug,name)&order=updated_at.desc&limit=200',
          { userToken: token },
        );
        send(res, 200, {
          items: rows
            .filter((r) => r.branch?.slug)
            .map((r) => ({ ...reviewOut({ ...r, rating_id: r.id }, true), branchId: r.branch!.slug, branchName: r.branch!.name, hidden: r.status === 'hidden' })),
        }, { 'Cache-Control': 'no-store' });
        return true;
      }
      if (m !== 'POST') return false;
      d.limit(d.writes, 'rv:' + user.id);
      const body = await d.readJson(req);
      const write = async (path: string, method: 'POST' | 'DELETE', b?: unknown, prefer = 'return=minimal') => {
        const r = await need().restRaw(path, { method, userToken: token, body: b, headers: { Prefer: prefer } });
        if (r.ok) return;
        const j = (await r.json().catch(() => ({}))) as { code?: string };
        if (r.status === 401) throw new HttpError(401, 'unauthorized');
        if (j.code === '54000') throw new HttpError(429, 'review_limit');
        if (j.code === '23505') throw new HttpError(409, 'conflict');
        if (r.status === 403 || j.code === '42501') throw new HttpError(403, 'forbidden');
        if (r.status >= 400 && r.status < 500) throw new HttpError(400, 'invalid_input');
        throw new HttpError(502, 'upstream_error');
      };

      if (p === '/api/reviews') {
        const slug = typeof body.branchId === 'string' ? body.branchId : bad();
        const row = {
          branch_id: await branchId(slug),
          overall: star(body.overall),
          taste: star(body.taste),
          price_value: star(body.priceValue),
          service: star(body.service),
          student_friendly: star(body.studentFriendly),
          comment: cleanComment(body.comment),
        };
        await write('ratings?on_conflict=branch_id,user_id', 'POST', row, 'resolution=merge-duplicates,return=minimal');
        invalidate();
        d.log('[değerlendirme] kaydedildi');
        send(res, 204, undefined);
        return true;
      }
      if (p === '/api/reviews/delete') {
        const slug = typeof body.branchId === 'string' ? body.branchId : bad();
        await write(`ratings?branch_id=eq.${await branchId(slug)}`, 'DELETE');
        invalidate();
        send(res, 204, undefined);
        return true;
      }
      if (p === '/api/reviews/report') {
        const id = typeof body.reviewId === 'string' && UUID_RE.test(body.reviewId) ? body.reviewId : bad();
        const reason = REASONS.includes(body.reason as (typeof REASONS)[number]) ? (body.reason as string) : bad();
        const note = cleanComment(body.note, 300);
        try {
          await write('rating_reports', 'POST', { rating_id: id, reason, note });
        } catch (e) {
          if (e instanceof HttpError && e.status === 409) throw new HttpError(409, 'already_reported');
          throw e;
        }
        d.log('[değerlendirme] bildirim alındı');
        send(res, 204, undefined);
        return true;
      }
      return false;
    },
  };
}
