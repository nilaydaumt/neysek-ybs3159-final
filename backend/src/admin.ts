/**
 * Yönetim API'si (Aşama 6.3) — /api/admin/*
 *
 * Güvenlik:
 *  - Her istek oturum ister; rol YALNIZ Supabase app_metadata.roles'tan okunur (editor | admin). Arayüz kontrolüne güvenilmez.
 *  - Tüm okuma/yazma yöneticinin KENDİ jetonuyla yapılır: veritabanı RLS ve tetikleyicileri işlemi ikinci kez denetler,
 *    her değişikliği işlem geçmişine yazar (014). Sunucu ayrıcalıklı (secret) anahtar KULLANMAZ.
 *  - Yanıtlarda kullanıcı kimliği, e-posta (admin özetinde maskeli), şifre, harcama ya da plan bilgisi yoktur.
 *  - Sentetik (sunum) değerlendirmeler moderasyon listelerine alınmaz.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { bearerToken, HttpError, type AuthUser, type createAuth } from './auth.ts';
import type { Supabase } from './supabase.ts';
import type { createRateLimiter } from './rateLimit.ts';
import { webpInfo } from './webp.ts';
import { MAX_IMPORT_ROWS, previewRows, rowsDigest, validateRows, type ExistingDish, type RawRow } from '../../ai-app/src/lib/menuImport.ts';

type Limiter = ReturnType<typeof createRateLimiter>;
export interface AdminDeps {
  sb: Supabase | null;
  auth: ReturnType<typeof createAuth>;
  now: () => number;
  log: (l: string) => void;
  send: (res: ServerResponse, status: number, body: unknown, extra?: Record<string, string>) => void;
  readJson: (req: IncomingMessage, max?: number) => Promise<Record<string, unknown>>;
  limit: (lim: Limiter, key: string) => void;
  writes: Limiter;
  /** Katalog önbelleğini temizle (yönetim değişikliği uygulamaya hemen yansısın) */
  onCatalogChange: () => void;
}

export const MEDIA_BUCKET = 'neysek-media';
const MAX_MEDIA_BYTES = 600_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const HTTPS = /^https:\/\/[^\s<>"]{3,490}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_OR_DAY = /^\d{4}-\d{2}(-\d{2})?$/;
const BAD_TEXT = /<\s*[A-Za-z/!?]|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/;
const CATEGORIES = ['restaurant', 'cafe', 'fast_food', 'food_court'];
const SOURCE_KINDS = ['restaurant', 'team', 'community', 'municipal', 'news', 'osm', 'gustu'];
const VER_BASES = ['official_site', 'municipal', 'delivery_platform', 'directory', 'osm_only', 'field_visit'];
const VSOURCE_KINDS = ['official_site', 'municipal', 'news', 'delivery_platform', 'directory', 'osm'];
const FEE_PER = ['item', 'person', 'order', 'unspecified'];
const PAGE = 20;

/** Veritabanı kuralına takılan işlem: Türkçe ve teknik ayrıntısız açıklama döner */
export class AdminError extends HttpError {
  detail: string;
  constructor(status: number, code: string, detail: string) {
    super(status, code);
    this.detail = detail;
  }
}
const bad = (detail = 'Girilen bilgiler geçersiz.'): never => {
  throw new AdminError(400, 'invalid_input', detail);
};

/* ───────── Girdi doğrulama ───────── */
function str(v: unknown, label: string, min: number, max: number, opt = false): string | null {
  if (v === undefined || v === null || v === '') return opt ? null : bad(`${label} zorunlu.`);
  if (typeof v !== 'string') return bad(`${label} metin olmalı.`);
  const t = v.replace(/\s+/g, ' ').trim();
  if (!t && opt) return null;
  if (t.length < min || t.length > max) return bad(`${label} ${min}–${max} karakter olmalı.`);
  if (BAD_TEXT.test(t)) return bad(`${label} HTML, kod ya da görünmez karakter içeremez.`);
  return t;
}
const oneOf = <T extends string>(v: unknown, list: readonly string[], label: string): T => (typeof v === 'string' && list.includes(v) ? (v as T) : bad(`${label} geçersiz.`));
const uuid = (v: unknown, label = 'Kimlik'): string => (typeof v === 'string' && UUID.test(v) ? v : bad(`${label} geçersiz.`));
const url = (v: unknown, label: string, opt = false): string | null => {
  if ((v === undefined || v === null || v === '') && opt) return null;
  return typeof v === 'string' && HTTPS.test(v.trim()) ? v.trim() : bad(`${label} https:// ile başlayan geçerli bir adres olmalı.`);
};
const day = (v: unknown, label: string): string => {
  if (typeof v !== 'string' || !DAY.test(v) || Number.isNaN(Date.parse(v))) return bad(`${label} YYYY-AA-GG biçiminde olmalı.`);
  if (Date.parse(v) > Date.now() + 86_400_000) return bad(`${label} gelecekte olamaz.`);
  return v;
};
const kurus = (v: unknown, label: string): number => (typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= 10_000_000 ? v : bad(`${label} 0,01–100.000 ₺ arasında olmalı.`));
const num = (v: unknown, lo: number, hi: number, label: string, opt = false): number | null => {
  if ((v === undefined || v === null || v === '') && opt) return null;
  return typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : bad(`${label} geçersiz.`);
};
const reasonOf = (v: unknown) => str(v, 'Gerekçe', 3, 300)!;
const page = (u: URL) => {
  const p = Number(u.searchParams.get('page') ?? '1');
  return Number.isInteger(p) && p >= 1 && p <= 1000 ? p : 1;
};
const like = (q: string) => `*${q.replace(/[*,()"\\]/g, ' ').trim()}*`;

/** Veritabanının Türkçe kural iletileri (raise exception) olduğu gibi; kısıt ihlalleri anlaşılır metne çevrilir */
const CONSTRAINT_TEXT: Record<string, string> = {
  media_real_source: 'İşletmenin gerçek fotoğrafı için kaynak bağlantısı zorunlu.',
  ratings_hidden_reason: 'Gizleme için en az 3 karakterlik gerekçe gerekli.',
  branch_verifications_basis: 'Yalnız OSM ya da rehber kaydı "doğrulandı" sayılmaz.',
  branch_verifications_reason: 'Doğrulanmamış kayıt için gerekçe gerekli.',
  restaurants_slug_key: 'Bu kısa ad (slug) zaten kullanılıyor.',
  branches_slug_key: 'Bu kısa ad (slug) zaten kullanılıyor.',
  menu_categories_unique: 'Bu kategori zaten var.',
};
async function dbError(r: Response): Promise<never> {
  const j = (await r.json().catch(() => ({}))) as { code?: string; message?: string };
  const msg = j.message ?? '';
  const constraint = /constraint "([a-z_]+)"/.exec(msg)?.[1];
  if (r.status === 401) throw new AdminError(401, 'unauthorized', 'Oturumun sona erdi. Yeniden giriş yap.');
  if (j.code === '42501' || r.status === 403) throw new AdminError(403, 'forbidden', /[ğüşıöçİ]/i.test(msg) ? msg : 'Bu işlem için yetkin yok.');
  if (constraint && CONSTRAINT_TEXT[constraint]) throw new AdminError(409, 'rule_violation', CONSTRAINT_TEXT[constraint]);
  if (j.code === '23505') throw new AdminError(409, 'duplicate', 'Aynı kayıt zaten var.');
  if (j.code === '23503') throw new AdminError(409, 'reference', 'Bağlı kayıt bulunamadı ya da silinemez.');
  // Kendi kural iletilerimiz (014 vb.) Türkçedir ve teknik ayrıntı içermez
  if (['23514', '22023', '22007', '54000', 'P0001'].includes(j.code ?? '') && /[ğüşıöçİ]/i.test(msg) && msg.length <= 200) throw new AdminError(409, 'rule_violation', msg);
  if (r.status >= 400 && r.status < 500) throw new AdminError(400, 'invalid_input', 'Kayıt veritabanı kurallarına uymuyor.');
  throw new AdminError(502, 'upstream_error', 'Veritabanına şu an ulaşılamıyor.');
}

export function createAdmin(d: AdminDeps) {
  const need = () => {
    if (!d.sb) throw new HttpError(503, 'not_configured');
    return d.sb;
  };

  async function who(req: IncomingMessage): Promise<{ user: AuthUser; token: string; admin: boolean }> {
    const user = await d.auth.requireUser(req.headers.authorization);
    const admin = user.roles.includes('admin');
    if (!admin && !user.roles.includes('editor')) throw new AdminError(403, 'forbidden', 'Bu hesabın yönetim yetkisi yok.');
    return { user, token: bearerToken(req.headers.authorization)!, admin };
  }

  /** Kullanıcı jetonuyla PostgREST */
  async function q<T>(token: string, path: string, opts: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; prefer?: string; count?: boolean } = {}): Promise<{ data: T; total: number | null }> {
    const headers: Record<string, string> = {};
    if (opts.prefer || opts.count) headers.Prefer = [opts.prefer, opts.count ? 'count=exact' : null].filter(Boolean).join(',');
    const r = await need().restRaw(path, { method: opts.method ?? 'GET', userToken: token, body: opts.body, headers });
    if (!r.ok) await dbError(r);
    const total = opts.count ? Number(/\/(\d+)$/.exec(r.headers.get('Content-Range') ?? '')?.[1] ?? NaN) : null;
    const text = await r.text();
    return { data: (text ? JSON.parse(text) : null) as T, total: Number.isFinite(total) ? total : null };
  }
  const rpc = <T>(token: string, fn: string, args: Record<string, unknown> = {}) => q<T>(token, `rpc/${fn}`, { method: 'POST', body: args }).then((r) => r.data);
  const note = (token: string, table: string, row: string, reason: string) => rpc(token, 'admin_log_note', { p_table: table, p_row: row, p_reason: reason });
  const one = async <T>(token: string, path: string): Promise<T> => {
    const r = await q<T[]>(token, path);
    if (!r.data?.[0]) throw new AdminError(404, 'not_found', 'Kayıt bulunamadı.');
    return r.data[0];
  };

  /* ───────── İşletme ve şube ───────── */
  async function listRestaurants(token: string, u: URL) {
    const p = page(u);
    const status = u.searchParams.get('status');
    const term = (u.searchParams.get('q') ?? '').slice(0, 60);
    const filters = [
      status && ['draft', 'published', 'archived'].includes(status) ? `status=eq.${status}` : '',
      term.trim() ? `name=ilike.${encodeURIComponent(like(term))}` : '',
    ].filter(Boolean);
    const sel =
      'id,name,slug,brand,website,status,updated_at,branches(id,name,slug,branch_label,category,status,address,neighbourhood,district,opening_hours,lat,lon,cuisines,student_priority,cover_key,cover_media_id,updated_at,branch_verifications(status,basis,checked_at,reason),verification_sources(id,kind,url,title,accessed_at,position))';
    const r = await q<unknown[]>(token, `restaurants?select=${sel}&${filters.join('&')}${filters.length ? '&' : ''}order=name&limit=${PAGE}&offset=${(p - 1) * PAGE}`, { count: true });
    return { page: p, pageSize: PAGE, total: r.total, items: r.data };
  }

  async function saveRestaurant(token: string, b: Record<string, unknown>) {
    const row = {
      name: str(b.name, 'Marka adı', 1, 120),
      brand: str(b.brand, 'Marka', 1, 120, true),
      website: url(b.website, 'Web sitesi', true),
    };
    if (b.id) {
      const id = uuid(b.id);
      await q(token, `restaurants?id=eq.${id}`, { method: 'PATCH', body: row, prefer: 'return=minimal' });
      return { id };
    }
    const slug = typeof b.slug === 'string' && SLUG.test(b.slug) && b.slug.length <= 80 ? b.slug : bad('Kısa ad yalnız küçük harf, rakam ve tire içerebilir.');
    // Yeni işletme her zaman TASLAK başlar; yayın ayrı ve doğrulamalı adımdır
    const r = await q<{ id: string }[]>(token, 'restaurants?select=id', { method: 'POST', body: { ...row, slug, status: 'draft' }, prefer: 'return=representation' });
    return { id: r.data[0].id };
  }

  async function saveBranch(token: string, b: Record<string, unknown>) {
    const lat = num(b.lat, -90, 90, 'Enlem', true);
    const lon = num(b.lon, -180, 180, 'Boylam', true);
    if ((lat === null) !== (lon === null)) bad('Enlem ve boylam birlikte girilmeli.');
    const cuisines = Array.isArray(b.cuisines) ? b.cuisines.map((c) => (typeof c === 'string' && /^[a-z_]{2,30}$/.test(c) ? c : bad('Mutfak türü geçersiz.'))).slice(0, 12) : [];
    const row = {
      name: str(b.name, 'Şube adı', 1, 120),
      branch_label: str(b.branchLabel, 'Şube etiketi', 1, 80, true),
      category: oneOf(b.category, CATEGORIES, 'Kategori'),
      address: str(b.address, 'Adres', 3, 300, true),
      neighbourhood: str(b.neighbourhood, 'Mahalle', 2, 120, true),
      opening_hours: str(b.openingHours, 'Çalışma saatleri', 2, 255, true),
      lat,
      lon,
      cuisines,
      student_priority: num(b.studentPriority ?? 2, 1, 3, 'Öğrenci önceliği'),
      cover_key: b.coverKey ? (typeof b.coverKey === 'string' && /^[a-z0-9-]+__[a-z0-9-]+$/.test(b.coverKey) ? b.coverKey : bad('Kapak anahtarı geçersiz.')) : null,
    };
    if (b.id) {
      const id = uuid(b.id);
      await q(token, `branches?id=eq.${id}`, { method: 'PATCH', body: row, prefer: 'return=minimal' });
      return { id };
    }
    const restaurant_id = uuid(b.restaurantId, 'İşletme');
    const slug = typeof b.slug === 'string' && /^bnd-[a-z0-9-]{1,76}$/.test(b.slug) ? b.slug : bad('Şube kısa adı "bnd-" ile başlamalı (küçük harf, rakam, tire).');
    const r = await q<{ id: string }[]>(token, 'branches?select=id', { method: 'POST', body: { ...row, restaurant_id, slug, status: 'draft' }, prefer: 'return=representation' });
    return { id: r.data[0].id };
  }

  async function setStatus(token: string, b: Record<string, unknown>) {
    const table = oneOf<'restaurants' | 'branches' | 'dishes'>(b.table, ['restaurants', 'branches', 'dishes'], 'Kayıt türü');
    const id = uuid(b.id);
    const status = oneOf(b.status, ['draft', 'published', 'archived'], 'Durum');
    const reason = reasonOf(b.reason);
    const r = await q<unknown[]>(token, `${table}?id=eq.${id}&select=id`, { method: 'PATCH', body: { status }, prefer: 'return=representation' });
    if (!r.data?.length) throw new AdminError(404, 'not_found', 'Kayıt bulunamadı.');
    await note(token, table, id, `${status}: ${reason}`);
    return { id, status };
  }

  async function saveVerification(token: string, b: Record<string, unknown>) {
    const branch_id = uuid(b.branchId, 'Şube');
    const status = oneOf(b.status, ['verified', 'pending', 'rejected'], 'Doğrulama durumu');
    const basis = oneOf(b.basis, VER_BASES, 'Doğrulama dayanağı');
    if (status === 'verified' && (basis === 'osm_only' || basis === 'directory')) bad('Yalnız OSM ya da rehber kaydıyla "doğrulandı" denemez.');
    const row = { branch_id, status, basis, checked_at: day(b.checkedAt, 'Kontrol tarihi'), reason: status === 'verified' ? str(b.reason, 'Not', 3, 500, true) : str(b.reason, 'Gerekçe', 3, 500) };
    await q(token, 'branch_verifications?on_conflict=branch_id', { method: 'POST', body: row, prefer: 'resolution=merge-duplicates,return=minimal' });
    if (b.source && typeof b.source === 'object') {
      const s = b.source as Record<string, unknown>;
      await q(token, 'verification_sources', {
        method: 'POST',
        body: { branch_id, kind: oneOf(s.kind, VSOURCE_KINDS, 'Kaynak türü'), url: url(s.url, 'Kaynak bağlantısı'), title: str(s.title, 'Kaynak başlığı', 1, 200), accessed_at: day(s.accessedAt, 'Erişim tarihi') },
        prefer: 'return=minimal',
      });
    }
    return { branchId: branch_id };
  }

  /* ───────── Menü, fiyat, ek ücret ───────── */
  async function menuOf(token: string, branchId: string) {
    const id = uuid(branchId, 'Şube');
    const [categories, dishes, sources, fees, media] = await Promise.all([
      q<unknown[]>(token, `menu_categories?branch_id=eq.${id}&select=id,name,position&order=position,name`),
      q<unknown[]>(token, `dishes?branch_id=eq.${id}&select=id,name,description,category_id,source_id,status,is_available,position,allergen_status,allergens,dish_prices(id,price_kurus,observed_at,observed_precision,verified_at,source_id,created_at),image_mappings(kind,library_key,media_id)&order=position,name&dish_prices.order=observed_at.desc`),
      q<unknown[]>(token, `menu_sources?branch_id=eq.${id}&select=id,kind,url,title,price_status,price_date,captured_at,verified_at&order=captured_at.desc`),
      q<unknown[]>(token, `menu_fees?branch_id=eq.${id}&select=id,label,amount_kurus,per,note,source_id&order=created_at`),
      q<unknown[]>(token, `media_assets?branch_id=eq.${id}&select=id,kind,is_representative,license,source_url,attribution,status,width,height,bytes,created_at&order=created_at.desc`),
    ]);
    return { categories: categories.data, dishes: dishes.data, sources: sources.data, fees: fees.data, media: media.data };
  }

  async function saveSource(token: string, b: Record<string, unknown>) {
    const priceStatus = oneOf(b.priceStatus, ['current', 'unconfirmed'], 'Fiyat durumu');
    const verified = b.verified === true;
    if (priceStatus === 'current' && !verified) bad('"Güncel" fiyat kaynağı doğrulanmış olmalı; doğrulanmadıysa "teyitsiz" seç.');
    const row = {
      branch_id: uuid(b.branchId, 'Şube'),
      kind: oneOf(b.kind, SOURCE_KINDS, 'Kaynak türü'),
      url: url(b.url, 'Kaynak bağlantısı', b.kind === 'team'),
      title: str(b.title, 'Kaynak başlığı', 2, 200),
      price_status: priceStatus,
      price_date: b.priceDate ? (typeof b.priceDate === 'string' && MONTH_OR_DAY.test(b.priceDate) ? b.priceDate : bad('Fiyat tarihi YYYY-AA ya da YYYY-AA-GG olmalı.')) : null,
      captured_at: new Date(d.now()).toISOString(),
      verified_at: verified ? new Date(d.now()).toISOString() : null,
    };
    const r = await q<{ id: string }[]>(token, 'menu_sources?select=id', { method: 'POST', body: row, prefer: 'return=representation' });
    return { id: r.data[0].id };
  }

  async function saveCategory(token: string, b: Record<string, unknown>) {
    const row = { name: str(b.name, 'Kategori', 1, 80), position: num(b.position ?? 0, 0, 999, 'Sıra') };
    if (b.id) {
      await q(token, `menu_categories?id=eq.${uuid(b.id)}`, { method: 'PATCH', body: row, prefer: 'return=minimal' });
      return { id: b.id };
    }
    const r = await q<{ id: string }[]>(token, 'menu_categories?select=id', { method: 'POST', body: { ...row, branch_id: uuid(b.branchId, 'Şube') }, prefer: 'return=representation' });
    return { id: r.data[0].id };
  }

  async function saveDish(token: string, b: Record<string, unknown>) {
    const row: Record<string, unknown> = {
      name: str(b.name, 'Ürün adı', 1, 120),
      description: str(b.description, 'Açıklama', 2, 500, true),
      category_id: b.categoryId ? uuid(b.categoryId, 'Kategori') : null,
      is_available: b.active !== false,
    };
    // Alerjen: yayımlanmadıysa "bilinmiyor" (boş liste). Uydurma alerjen bilgisi girilmez.
    if (b.allergens !== undefined) {
      const list = Array.isArray(b.allergens) ? b.allergens.filter((x): x is string => typeof x === 'string' && /^[a-z_]{2,20}$/.test(x)).slice(0, 14) : [];
      row.allergens = list;
      row.allergen_status = list.length ? 'listed' : 'unknown';
    }
    if (b.id) {
      const id = uuid(b.id);
      await q(token, `dishes?id=eq.${id}`, { method: 'PATCH', body: row, prefer: 'return=minimal' });
      return { id };
    }
    const branch_id = uuid(b.branchId, 'Şube');
    const source_id = uuid(b.sourceId, 'Kaynak');
    const pos = await q<{ position: number }[]>(token, `dishes?branch_id=eq.${branch_id}&select=position&order=position.desc&limit=1`);
    const r = await q<{ id: string }[]>(token, 'dishes?select=id', {
      method: 'POST',
      body: { ...row, branch_id, source_id, status: 'published', position: (pos.data[0]?.position ?? -1) + 1 },
      prefer: 'return=representation',
    });
    const id = r.data[0].id;
    if (b.priceKurus !== undefined) await addPrice(token, { dishId: id, sourceId: source_id, priceKurus: b.priceKurus, observedAt: b.observedAt });
    return { id };
  }

  /** Yeni fiyat = yeni satır (geçmiş korunur). Doğrulanmış sayılması için kaynağın "güncel" ve doğrulanmış olması gerekir. */
  async function addPrice(token: string, b: Record<string, unknown>) {
    const dish_id = uuid(b.dishId, 'Ürün');
    const source_id = uuid(b.sourceId, 'Kaynak');
    const src = await one<{ price_status: string; verified_at: string | null }>(token, `menu_sources?id=eq.${source_id}&select=price_status,verified_at`);
    const verified = src.price_status === 'current' && !!src.verified_at;
    await q(token, 'dish_prices', {
      method: 'POST',
      body: {
        dish_id,
        source_id,
        price_kurus: kurus(b.priceKurus, 'Fiyat'),
        observed_at: b.observedAt ? day(b.observedAt, 'Fiyat gözlem tarihi') : new Date(d.now()).toISOString(),
        observed_precision: 'day',
        verified_at: verified ? new Date(d.now()).toISOString() : null,
      },
      prefer: 'return=minimal',
    });
    return { dishId: dish_id, verified };
  }

  async function saveFee(token: string, b: Record<string, unknown>) {
    const per = oneOf(b.per, FEE_PER, 'Uygulama birimi');
    const row = {
      label: str(b.label, 'Ücret adı', 1, 80),
      amount_kurus: kurus(b.amountKurus, 'Tutar'),
      per,
      // Uygulama birimi belirsizse açıklama zorunlu: kesin toplam ya da garantili en kötü durum gibi gösterilmez
      note: per === 'unspecified' ? str(b.note, 'Not (birim belirsiz)', 10, 500) : str(b.note, 'Not', 3, 500, true),
    };
    if (b.id) {
      await q(token, `menu_fees?id=eq.${uuid(b.id)}`, { method: 'PATCH', body: row, prefer: 'return=minimal' });
      return { id: b.id };
    }
    const r = await q<{ id: string }[]>(token, 'menu_fees?select=id', { method: 'POST', body: { ...row, branch_id: uuid(b.branchId, 'Şube'), source_id: uuid(b.sourceId, 'Kaynak') }, prefer: 'return=representation' });
    return { id: r.data[0].id };
  }

  /* ───────── Toplu aktarım: önizleme → onay → tek işlemde uygulama ───────── */
  async function importPreview(token: string, b: Record<string, unknown>) {
    const branchId = uuid(b.branchId, 'Şube');
    if (!Array.isArray(b.rows) || !b.rows.length) bad('Aktarılacak satır yok.');
    if ((b.rows as unknown[]).length > MAX_IMPORT_ROWS) bad(`En fazla ${MAX_IMPORT_ROWS} satır aktarılabilir.`);
    const { rows, issues } = validateRows(b.rows as RawRow[]);
    const cur = await q<{ name: string; description: string | null; is_available: boolean; category: { name: string } | null; dish_prices: { price_kurus: number }[] }[]>(
      token,
      `dishes?branch_id=eq.${branchId}&select=name,description,is_available,category:menu_categories(name),dish_prices(price_kurus,observed_at)&dish_prices.order=observed_at.desc&dish_prices.limit=1`,
    );
    const existing: ExistingDish[] = cur.data.map((x) => ({ name: x.name, category: x.category?.name ?? null, description: x.description, priceKurus: x.dish_prices[0]?.price_kurus ?? null, active: x.is_available }));
    const preview = previewRows(rows, existing);
    const count = (a: string) => preview.filter((p) => p.action === a).length;
    return {
      rows: preview,
      issues,
      summary: { total: (b.rows as unknown[]).length, valid: rows.length, errors: issues.length, new: count('new'), price: count('price'), update: count('update'), same: count('same') },
      digest: rowsDigest(rows),
    };
  }

  async function importApply(token: string, b: Record<string, unknown>) {
    if (b.confirm !== true) bad('Aktarım için onay gerekli.');
    const branchId = uuid(b.branchId, 'Şube');
    const { rows, issues } = validateRows((Array.isArray(b.rows) ? b.rows : []) as RawRow[]);
    if (issues.length || !rows.length) bad('Hatalı satırlar düzeltilmeden aktarım yapılamaz.');
    if (b.digest !== rowsDigest(rows)) throw new AdminError(409, 'stale_preview', 'Dosya önizlemeden sonra değişti; yeniden önizle.');
    const s = (b.source ?? {}) as Record<string, unknown>;
    const priceStatus = oneOf(s.priceStatus, ['current', 'unconfirmed'], 'Fiyat durumu');
    const source = {
      kind: oneOf(s.kind, SOURCE_KINDS, 'Kaynak türü'),
      url: url(s.url, 'Kaynak bağlantısı', s.kind === 'team'),
      title: str(s.title, 'Kaynak başlığı', 2, 200),
      price_status: priceStatus,
      price_date: s.priceDate ? (typeof s.priceDate === 'string' && MONTH_OR_DAY.test(s.priceDate) ? s.priceDate : bad('Fiyat tarihi YYYY-AA ya da YYYY-AA-GG olmalı.')) : null,
      observed_at: s.observedAt ? day(s.observedAt, 'Gözlem tarihi') : null,
    };
    // Veritabanı fonksiyonu tek işlemdir: herhangi bir satır hata verirse HİÇBİR değişiklik kalmaz
    const result = await rpc<Record<string, number>>(token, 'admin_import_menu', {
      p_branch: branchId,
      p_source: source,
      p_rows: rows.map((r) => ({ category: r.category, name: r.name, description: r.description, price_kurus: r.priceKurus, active: r.active })),
    });
    return result;
  }

  /* ───────── Görseller ───────── */
  async function uploadMedia(token: string, b: Record<string, unknown>) {
    const kind = oneOf<'cover' | 'dish'>(b.kind, ['cover', 'dish'], 'Görsel türü');
    const branchId = uuid(b.branchId, 'Şube');
    const dishId = kind === 'dish' ? uuid(b.dishId, 'Ürün') : null;
    const isRepresentative = b.isRepresentative === true;
    const license = str(b.license, 'Lisans / izin bilgisi', 3, 200)!;
    const sourceUrl = url(b.sourceUrl, 'Kaynak bağlantısı', isRepresentative);
    if (!isRepresentative && !sourceUrl) bad('İşletmenin gerçek fotoğrafı için kaynak bağlantısı zorunlu.');
    const attribution = str(b.attribution, 'Atıf', 2, 200, true);
    if (typeof b.dataBase64 !== 'string' || b.dataBase64.length > Math.ceil((MAX_MEDIA_BYTES * 4) / 3) + 8) bad('Görsel en fazla 600 KB olabilir.');
    const bytes = new Uint8Array(Buffer.from(b.dataBase64 as string, 'base64'));
    const info = webpInfo(bytes);
    if (!info) bad('Yalnız WebP biçimi kabul edilir (panel görseli yüklemeden önce WebP\'ye çevirir).');
    if (info!.bytes > MAX_MEDIA_BYTES) bad('Görsel en fazla 600 KB olabilir.');
    if (info!.width < 64 || info!.height < 64 || info!.width > 4096 || info!.height > 4096) bad('Görsel 64–4096 piksel aralığında olmalı.');
    const id = randomUUID();
    const path = `${kind === 'cover' ? 'covers' : 'dishes'}/${dishId ?? branchId}/${id}.webp`;
    const up = await need().storageUpload(MEDIA_BUCKET, path, bytes, 'image/webp', token);
    if (!up.ok) {
      if (up.status === 401 || up.status === 403) throw new AdminError(403, 'forbidden', 'Görsel yükleme yetkin yok.');
      throw new AdminError(502, 'upload_failed', 'Görsel depolamaya yüklenemedi.');
    }
    await q(token, 'media_assets', {
      method: 'POST',
      body: {
        id, kind, branch_id: kind === 'cover' ? branchId : null, dish_id: dishId, storage_path: path,
        public_url: need().storagePublicUrl(MEDIA_BUCKET, path), mime: 'image/webp', bytes: info!.bytes, width: info!.width, height: info!.height,
        is_representative: isRepresentative, license, source_url: sourceUrl, attribution,
      },
      prefer: 'return=minimal',
    });
    if (kind === 'cover') await q(token, `branches?id=eq.${branchId}`, { method: 'PATCH', body: { cover_media_id: id }, prefer: 'return=minimal' });
    else await q(token, 'image_mappings?on_conflict=dish_id', { method: 'POST', body: { dish_id: dishId, kind: 'media', media_id: id }, prefer: 'resolution=merge-duplicates,return=minimal' });
    return { id, width: info!.width, height: info!.height, bytes: info!.bytes, url: `/api/media/${id}` };
  }

  /* ───────── Değerlendirmeler ve bildirimler (yalnız GERÇEK; sentetik hariç) ───────── */
  async function listReviews(token: string, u: URL) {
    const p = page(u);
    const status = u.searchParams.get('status');
    const f = ['is_synthetic=eq.false', status === 'hidden' || status === 'visible' ? `status=eq.${status}` : ''].filter(Boolean).join('&');
    const r = await q<unknown[]>(
      token,
      `ratings?select=id,overall,taste,price_value,service,student_friendly,comment,author_name,status,hidden_reason,created_at,updated_at,branch:branches(name),reports:rating_reports(count)&${f}&order=updated_at.desc&limit=${PAGE}&offset=${(p - 1) * PAGE}`,
      { count: true },
    );
    return { page: p, pageSize: PAGE, total: r.total, items: r.data };
  }
  async function listReports(token: string, u: URL) {
    const p = page(u);
    const status = u.searchParams.get('status') === 'reviewed' ? 'reviewed' : 'open';
    const r = await q<unknown[]>(
      token,
      `rating_reports?select=id,reason,note,status,resolution,created_at,resolved_at,rating:ratings!inner(id,overall,comment,author_name,status,hidden_reason,is_synthetic,branch:branches(name))&status=eq.${status}&rating.is_synthetic=eq.false&order=created_at.desc&limit=${PAGE}&offset=${(p - 1) * PAGE}`,
      { count: true },
    );
    return { page: p, pageSize: PAGE, total: r.total, items: r.data };
  }
  async function moderate(token: string, b: Record<string, unknown>) {
    const id = uuid(b.id);
    const action = oneOf(b.action, ['hide', 'show'], 'İşlem');
    const reason = reasonOf(b.reason);
    const body = action === 'hide' ? { status: 'hidden', hidden_reason: reason } : { status: 'visible', hidden_reason: null };
    const r = await q<unknown[]>(token, `ratings?id=eq.${id}&is_synthetic=eq.false&select=id`, { method: 'PATCH', body, prefer: 'return=representation' });
    if (!r.data?.length) throw new AdminError(404, 'not_found', 'Değerlendirme bulunamadı.');
    await note(token, 'ratings', id, `${action === 'hide' ? 'gizlendi' : 'yeniden görünür'}: ${reason}`);
    return { id, status: body.status };
  }
  async function resolveReport(token: string, b: Record<string, unknown>) {
    const id = uuid(b.id);
    const resolution = oneOf(b.resolution, ['hidden', 'kept'], 'Sonuç');
    const r = await q<unknown[]>(token, `rating_reports?id=eq.${id}&select=id`, { method: 'PATCH', body: { status: 'reviewed', resolution }, prefer: 'return=representation' });
    if (!r.data?.length) throw new AdminError(404, 'not_found', 'Bildirim bulunamadı.');
    return { id, resolution };
  }

  return {
    async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
      const p = url.pathname;
      const m = req.method;
      const send = d.send;

      // Görsel vekili: herkese açık; yalnız yayındaki işletmenin etkin görseli (RLS). Supabase adresi istemciye verilmez.
      const media = /^\/api\/media\/([0-9a-f-]{36})$/.exec(p);
      if (m === 'GET' && media) {
        const rows = await need().rest<{ storage_path: string }[]>(`media_assets?id=eq.${media[1]}&status=eq.active&select=storage_path`);
        if (!rows[0]) throw new HttpError(404, 'not_found');
        const r = await need().storagePublic(MEDIA_BUCKET, rows[0].storage_path);
        if (!r.ok) throw new HttpError(404, 'not_found');
        const buf = Buffer.from(await r.arrayBuffer());
        if (!webpInfo(new Uint8Array(buf))) throw new HttpError(404, 'not_found');
        res.writeHead(200, { 'Content-Type': 'image/webp', 'Content-Length': String(buf.length), 'Cache-Control': 'public, max-age=86400', 'Cross-Origin-Resource-Policy': 'cross-origin' });
        res.end(buf);
        return true;
      }
      if (!p.startsWith('/api/admin/')) return false;

      try {
        const { user, token, admin } = await who(req);
        const adminOnly = () => {
          if (!admin) throw new AdminError(403, 'forbidden', 'Bu bölüm yalnız yöneticilere (admin) açık.');
        };
        if (m === 'GET') {
          if (p === '/api/admin/session') return send(res, 200, { user: { id: user.id, email: user.email, roles: user.roles } }), true;
          if (p === '/api/admin/overview') return send(res, 200, await rpc(token, 'admin_overview')), true;
          if (p === '/api/admin/restaurants') return send(res, 200, await listRestaurants(token, url)), true;
          const menu = /^\/api\/admin\/branches\/([0-9a-f-]{36})\/menu$/.exec(p);
          if (menu) return send(res, 200, await menuOf(token, menu[1])), true;
          if (p === '/api/admin/reviews') return send(res, 200, await listReviews(token, url)), true;
          if (p === '/api/admin/reports') return send(res, 200, await listReports(token, url)), true;
          if (p === '/api/admin/users') {
            adminOnly();
            const pg = page(url);
            return send(res, 200, { page: pg, pageSize: 50, items: await rpc(token, 'admin_users', { p_limit: 50, p_offset: (pg - 1) * 50 }) }), true;
          }
          if (p === '/api/admin/audit') {
            adminOnly();
            const pg = page(url);
            const table = url.searchParams.get('table');
            const f = table && /^[a-z_]{1,64}$/.test(table) ? `&table_name=eq.${table}` : '';
            const r = await q<unknown[]>(token, `admin_audit_log?select=id,at,actor,actor_roles,action,table_name,row_id,changes,reason${f}&order=at.desc&limit=50&offset=${(pg - 1) * 50}`, { count: true });
            return send(res, 200, { page: pg, pageSize: 50, total: r.total, items: r.data }), true;
          }
          throw new HttpError(404, 'not_found');
        }
        if (m !== 'POST') throw new HttpError(405, 'method_not_allowed');
        d.limit(d.writes, 'adm:' + user.id);
        const body = await d.readJson(req, p === '/api/admin/media' ? 900_000 : p.startsWith('/api/admin/import/') ? 600_000 : undefined);
        let out: unknown;
        let catalogChange = true;
        switch (p) {
          case '/api/admin/restaurants': out = await saveRestaurant(token, body); break;
          case '/api/admin/branches': out = await saveBranch(token, body); break;
          case '/api/admin/status': out = await setStatus(token, body); break;
          case '/api/admin/verification': out = await saveVerification(token, body); break;
          case '/api/admin/sources': out = await saveSource(token, body); break;
          case '/api/admin/categories': out = await saveCategory(token, body); break;
          case '/api/admin/dishes': out = await saveDish(token, body); break;
          case '/api/admin/prices': out = await addPrice(token, body); break;
          case '/api/admin/fees': out = await saveFee(token, body); break;
          case '/api/admin/fees/delete':
            await q(token, `menu_fees?id=eq.${uuid(body.id)}`, { method: 'DELETE', prefer: 'return=minimal' });
            out = { ok: true };
            break;
          case '/api/admin/import/preview': out = await importPreview(token, body); catalogChange = false; break;
          case '/api/admin/import/apply': out = await importApply(token, body); break;
          case '/api/admin/media': out = await uploadMedia(token, body); break;
          case '/api/admin/reviews/moderate': out = await moderate(token, body); catalogChange = false; break;
          case '/api/admin/reports/resolve': out = await resolveReport(token, body); catalogChange = false; break;
          default: throw new HttpError(404, 'not_found');
        }
        if (catalogChange) d.onCatalogChange();
        d.log(`[yönetim] ${p} (${user.roles.join(',')})`);
        send(res, 200, out ?? { ok: true });
        return true;
      } catch (e) {
        if (e instanceof AdminError) {
          send(res, e.status, { error: e.code, message: e.detail });
          return true;
        }
        throw e;
      }
    },
  };
}
