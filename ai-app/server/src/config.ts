/**
 * Sunucu yapılandırması — YALNIZ ortam değişkenlerinden okunur (server/.env veya barındırma panelindeki gizli değişkenler).
 *
 * Güvenlik kuralları (docs/GUVENLIK.md):
 *  - Supabase URL'si, proje kimliği ve anahtarları kaynak koda, derlenmiş HTML'e veya EXE'ye girmez.
 *  - Bu değerler hiçbir yanıtta, hata mesajında veya günlükte (log) gösterilmez.
 *  - Eksik yapılandırmada ilgili özellik kapalı kalır (503 "yapılandırılmadı"), sunucu çökmez.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface SupabaseConfig {
  url: string;
  /** sb_publishable_… (veya eski anon) — RLS altında herkese açık okuma ve Auth çağrıları için */
  publishableKey: string;
  /** sb_secret_… (veya eski service_role) — RLS'yi aşar; YALNIZ yönetim işlerinde, açık yetki kontrolünden sonra */
  secretKey: string | null;
}

export interface Config {
  port: number;
  host: string;
  /** İzin verilen tarayıcı kökenleri (CORS). Boşsa hiçbir köken izinli değildir. */
  allowedOrigins: string[];
  /** file:// ile açılan tek dosyalık HTML "null" köken gönderir. Varsayılan kapalı. */
  allowNullOrigin: boolean;
  /** Yalnız güvenilir bir ters vekil (reverse proxy) arkasında true: X-Forwarded-For okunur. */
  trustProxy: boolean;
  supabase: SupabaseConfig | null;
  osm: { userAgent: string; endpoint?: string; cacheFile?: string; city?: string } | null;
  gustuEnabled: boolean;
  /** M15: konumdan mahalle bulma (tersine coğrafi kodlama). null = kapalı (varsayılan). Bkz. geocode.ts */
  geocoder: { provider: 'nominatim'; endpoint: string; userAgent: string; timeoutMs: number } | null;
  /** M27: Google puanı vekili. YALNIZ GOOGLE_RATINGS=on ve GOOGLE_MAPS_API_KEY birlikte verilirse açılır; varsayılan null (kapalı). */
  googleRatings?: { apiKey: string; dailyLimit: number; timeoutMs: number } | null;
  /** M27: örnek puanlar (M07). SAMPLE_RATINGS=off ile kapatılır: örnek puan ve örnek kazanan hiç dönmez. Varsayılan açık. */
  sampleRatings?: boolean;
  /** Gemini (yapay zekâ asistanı). null = kapalı → asistan kural tabanlı çalışır. */
  gemini: GeminiConfig | null;
  /** Neden kapalı (anahtar/değer İÇERMEZ): arayüz ve /api/assistant/status için */
  geminiOff: GeminiOff | null;
  /** M38: Claude API (gerçek yapay zekâ asistanı). null = kapalı → asistan kural tabanlı çalışır. Gemini ile birlikte açıksa Claude kullanılır. */
  claude?: ClaudeConfig | null;
  /** M38: neden kapalı (anahtar/değer İÇERMEZ) */
  claudeOff?: ClaudeOff | null;
  /** Asistan kota sayaçlarının kalıcı dosyası (null = yalnız bellek; testler) */
  assistantStateFile: string | null;
  /** E-posta bağlantılarının (doğrulama, şifre sıfırlama) döneceği adres. Supabase panelinde "Redirect URLs" listesinde olmalı. */
  authRedirectUrl: string;
  rate: {
    windowMs: number;
    /** IP başına genel istek sınırı (pencere başına) */
    general: number;
    /** IP başına giriş/kayıt sınırı (pencere başına) */
    auth: number;
    /** E-posta başına giriş denemesi sınırı (15 dk) */
    authPerAccount: number;
    /** IP başına asistan mesajı sınırı (dakika) */
    assistant: number;
    /** Kullanıcı başına hesap verisi yazma sınırı (dakika) */
    accountWrites: number;
  };
}

/**
 * Yapay zekâ ÜÇ açık onay olmadan AÇILMAZ (varsayılan: kapalı):
 *  GEMINI_ENABLED=true           — bilinçli açma anahtarı
 *  GEMINI_PLAN=free              — projede faturalandırma YOK (ücretsiz katman) doğrulandı
 *  GEMINI_TERMS_CONFIRMED=true   — kullanım koşulları gözden geçirildi (18+, AEA/İsviçre/BK'ya yayın yok, kişisel veri gönderilmez)
 * Anahtar dolu olsa bile bunlardan biri eksikse Gemini'ye hiçbir istek atılmaz; asistan kural tabanlı çalışır.
 */
export type GeminiOff = 'disabled' | 'no_key' | 'plan_not_free' | 'terms_not_confirmed' | 'model_not_allowed';

export interface GeminiConfig {
  apiKey: string;
  model: GeminiModel;
  /** Sunucunun kendi koyduğu üst sınırlar (Google'ın ücretsiz kotasının ALTINDA kalmak için) */
  maxPerMinute: number;
  maxPerDay: number;
  /** Kullanıcı (şimdilik istemci/IP) başına günlük yapay zekâ mesajı */
  perUserPerDay: number;
  timeoutMs: number;
}

/**
 * YALNIZ ücretsiz katmanda (Free Tier) girdi/çıktısı "Free of charge" olduğu resmî fiyat sayfasında doğrulanan,
 * hızlı ve düşük maliyetli modeller. Liste dışı model adı yazılırsa asistan yapay zekâyı KULLANMAZ
 * (ücretli bir modele kendiliğinden geçiş yoktur). Kaynak: ai.google.dev/gemini-api/docs/pricing (26.11.2026).
 */
export const FREE_GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] as const;
export type GeminiModel = (typeof FREE_GEMINI_MODELS)[number];

/* ───────── M38 · Claude API ─────────
 * Açılma koşulu: server/.env içinde ANTHROPIC_API_KEY dolu VE CLAUDE_ENABLED "false" değil. Anahtar başka hiçbir yerde durmaz.
 * Bütçe ayarları GİZLİ DEĞİLDİR ve server/data/ai-butce.json dosyasından okunur (ortam değişkenleri önceliklidir):
 *   creditUsd (abonelikle gelen kredi), reserveUsd (dokunulmayan güvenlik payı), totalBudgetUsd (kullanılabilecek toplam),
 *   perUserMonthlyUsd (kullanıcı başına aylık), creditExpiresAt (kredinin son kullanma anı), model.
 * Kurallar: toplam bütçe hiçbir zaman (kredi − rezerv) tutarını aşamaz; fiyatı bu dosyada kayıtlı olmayan model KULLANILMAZ
 * (pahalı bir modele kendiliğinden geçiş yoktur); otomatik ödeme/kredi satın alma diye bir işlev kodda YOKTUR.
 * Fiyat kaynağı: platform.claude.com/docs/en/about-claude/pricing (25.12.2026) — Claude Haiku 5.5, 100.000 belirtece kadar
 * istemler: girdi 0,10 $ / çıktı 0,50 $ (milyon belirteç başına). İstemlerimiz birkaç bin belirteçtir. */
export const CLAUDE_PRICES = { 'claude-haiku-5-5': { inputPerMTok: 0.1, outputPerMTok: 0.5 } } as const;
export type ClaudeModel = keyof typeof CLAUDE_PRICES;
export type ClaudeOff = 'disabled' | 'no_key' | 'model_not_allowed' | 'bad_budget';
export interface ClaudeConfig {
  apiKey: string;
  model: ClaudeModel;
  price: { inputPerMTok: number; outputPerMTok: number };
  /** Kullanılabilecek toplam (dolar) — kredi dönemi başına; (kredi − rezerv) ile sınırlı */
  totalBudgetUsd: number;
  reserveUsd: number;
  creditUsd: number;
  perUserMonthlyUsd: number;
  /** Kredinin son kullanma anı (ms) ya da null */
  creditExpiresAt: number | null;
  /** Kredi dönemi kimliği: bitiş tarihi değişince (yeni kredi) toplam sayaç sıfırlanır */
  periodId: string;
  maxPerMinute: number;
  maxOutputTokens: number;
  timeoutMs: number;
  /** Harcama defteri dosyası (null = yalnız bellek; testler) */
  spendFile: string | null;
}
const usd = (v: unknown, d: number, max: number) => {
  const n = typeof v === 'number' ? v : Number.parseFloat(String(v ?? ''));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : d;
};
function readBudgetFile(path: string | null): Record<string, unknown> {
  if (!path) return {};
  try {
    const j = JSON.parse(readFileSync(path, 'utf8')) as unknown;
    return j && typeof j === 'object' ? (j as Record<string, unknown>) : {};
  } catch {
    return {}; // dosya yoksa/bozuksa varsayılanlar (aşağıda) geçerlidir
  }
}

const bool = (v: string | undefined) => v === 'true' || v === '1';
const int = (v: string | undefined, d: number) => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : d;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const sbUrl = (env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const sbPub = (env.SUPABASE_PUBLISHABLE_KEY ?? '').trim();
  const sbSecret = (env.SUPABASE_SECRET_KEY ?? '').trim();
  if (sbUrl && !/^https:\/\//.test(sbUrl)) throw new Error('SUPABASE_URL https:// ile başlamalı');

  const ua = (env.OSM_USER_AGENT ?? '').trim();

  // Gemini: anahtar + açık "ücretsiz plan" beyanı + izinli model olmadan ETKİNLEŞMEZ
  const gKey = (env.GEMINI_API_KEY ?? '').trim();
  const gModel = (env.GEMINI_MODEL ?? '').trim() || FREE_GEMINI_MODELS[0];
  const gPlanFree = (env.GEMINI_PLAN ?? '').trim().toLowerCase() === 'free';
  const geminiOff: GeminiOff | null = !bool(env.GEMINI_ENABLED?.trim())
    ? 'disabled'
    : !gKey
      ? 'no_key'
      : !gPlanFree
        ? 'plan_not_free'
        : !bool(env.GEMINI_TERMS_CONFIRMED?.trim())
          ? 'terms_not_confirmed'
          : !(FREE_GEMINI_MODELS as readonly string[]).includes(gModel)
            ? 'model_not_allowed'
            : null;
  const gemini: GeminiConfig | null = geminiOff
    ? null
    : {
        apiKey: gKey,
        model: gModel as GeminiModel,
        maxPerMinute: Math.min(int(env.GEMINI_MAX_PER_MIN, 8), 30),
        maxPerDay: Math.min(int(env.GEMINI_MAX_PER_DAY, 200), 1000),
        perUserPerDay: Math.min(int(env.AI_USER_DAILY_LIMIT, 10), 100),
        timeoutMs: Math.min(int(env.GEMINI_TIMEOUT_MS, 15_000), 30_000),
      };
  // M38 · Claude: anahtar + (kapatılmamış olması) + fiyatı kayıtlı model + tutarlı bütçe
  const cKey = (env.ANTHROPIC_API_KEY ?? '').trim();
  const budgetFile = env.AI_BUDGET_FILE?.trim() === 'none' ? null : env.AI_BUDGET_FILE?.trim() || fileURLToPath(new URL('../data/ai-butce.json', import.meta.url));
  const bf = cKey ? readBudgetFile(budgetFile) : {};
  const cModel = (env.CLAUDE_MODEL ?? '').trim() || (typeof bf.model === 'string' ? bf.model : '') || 'claude-haiku-5-5';
  const creditUsd = usd(env.CLAUDE_CREDIT_USD ?? bf.creditUsd, 100, 10_000);
  const reserveUsd = usd(env.CLAUDE_RESERVE_USD ?? bf.reserveUsd, 10, 10_000);
  const wantTotal = usd(env.CLAUDE_TOTAL_BUDGET_USD ?? bf.totalBudgetUsd, 90, 10_000);
  const totalBudgetUsd = Math.min(wantTotal, Math.max(0, creditUsd - reserveUsd)); // rezerve asla dokunulmaz
  const perUserMonthlyUsd = usd(env.CLAUDE_USER_MONTHLY_USD ?? bf.perUserMonthlyUsd, 3, 1_000);
  const expRaw = String(env.CLAUDE_CREDIT_EXPIRES ?? bf.creditExpiresAt ?? '').trim();
  const expMs = expRaw ? Date.parse(expRaw) : Number.NaN;
  const claudeOff: ClaudeOff | null = !cKey
    ? 'no_key'
    : (env.CLAUDE_ENABLED ?? '').trim().toLowerCase() === 'false'
      ? 'disabled'
      : !(cModel in CLAUDE_PRICES)
        ? 'model_not_allowed'
        : totalBudgetUsd <= 0 || perUserMonthlyUsd <= 0 || (expRaw !== '' && !Number.isFinite(expMs))
          ? 'bad_budget'
          : null;
  const claude: ClaudeConfig | null = claudeOff
    ? null
    : {
        apiKey: cKey,
        model: cModel as ClaudeModel,
        price: CLAUDE_PRICES[cModel as ClaudeModel],
        totalBudgetUsd,
        reserveUsd,
        creditUsd,
        perUserMonthlyUsd,
        creditExpiresAt: Number.isFinite(expMs) ? expMs : null,
        periodId: expRaw || 'suresiz',
        maxPerMinute: Math.min(int(env.CLAUDE_MAX_PER_MIN, 20), 60),
        maxOutputTokens: Math.min(int(env.CLAUDE_MAX_OUTPUT_TOKENS, 700), 1500),
        timeoutMs: Math.min(int(env.CLAUDE_TIMEOUT_MS, 20_000), 30_000),
        spendFile: env.ASSISTANT_STATE_FILE?.trim() === 'memory' ? null : env.AI_SPEND_FILE?.trim() || fileURLToPath(new URL('../.cache/assistant-spend.json', import.meta.url)),
      };
  const port = int(env.PORT, 8787);
  const redirect = env.AUTH_REDIRECT_URL?.trim();
  const authRedirectUrl = redirect && /^https?:\/\/[^\s?#]+$/.test(redirect) ? redirect : `http://localhost:${port}/auth/callback`;
  return {
    port,
    host: env.HOST?.trim() || '127.0.0.1',
    allowedOrigins: (env.ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    allowNullOrigin: bool(env.ALLOW_NULL_ORIGIN),
    trustProxy: bool(env.TRUST_PROXY),
    supabase: sbUrl && sbPub ? { url: sbUrl, publishableKey: sbPub, secretKey: sbSecret || null } : null,
    osm: ua
      ? {
          userAgent: ua,
          endpoint: env.OVERPASS_ENDPOINT?.trim() || undefined,
          cacheFile: env.OSM_CACHE_FILE?.trim() || fileURLToPath(new URL('../.cache/osm-city.json', import.meta.url)),
          city: env.OSM_CITY?.trim() || undefined,
        }
      : null,
    gustuEnabled: bool(env.GUSTU_ENABLED),
    // M27: varsayılan KAPALI. Anahtar yalnız sunucu ortam değişkeninden okunur; günlük tavan Demo Key sınırının (100) altında tutulur.
    googleRatings:
      (env.GOOGLE_RATINGS ?? '').trim().toLowerCase() === 'on' && (env.GOOGLE_MAPS_API_KEY ?? '').trim().length >= 20
        ? { apiKey: (env.GOOGLE_MAPS_API_KEY as string).trim(), dailyLimit: Math.min(Math.max(int(env.GOOGLE_RATINGS_DAILY_LIMIT, 90), 1), 100), timeoutMs: 5_000 }
        : null,
    sampleRatings: (env.SAMPLE_RATINGS ?? '').trim().toLowerCase() !== 'off',
    // M15: YALNIZ açıkça istenirse (GEOCODER=nominatim) ve uygulamayı tanıtan OSM_USER_AGENT varsa açılır. Varsayılan kapalı.
    geocoder:
      (env.GEOCODER ?? '').trim().toLowerCase() === 'nominatim' && ua.length >= 8
        ? {
            provider: 'nominatim',
            endpoint: /^https:\/\/[^\s?#]+$/.test((env.GEOCODER_ENDPOINT ?? '').trim()) ? (env.GEOCODER_ENDPOINT as string).trim().replace(/\/+$/, '') : 'https://nominatim.openstreetmap.org',
            userAgent: ua,
            timeoutMs: Math.min(int(env.GEOCODER_TIMEOUT_MS, 5_000), 10_000),
          }
        : null,
    gemini,
    geminiOff,
    claude,
    claudeOff,
    assistantStateFile:
      env.ASSISTANT_STATE_FILE?.trim() === 'memory'
        ? null
        : env.ASSISTANT_STATE_FILE?.trim() || fileURLToPath(new URL('../.cache/assistant-quota.json', import.meta.url)),
    authRedirectUrl,
    rate: {
      windowMs: 60_000,
      general: int(env.RATE_LIMIT_PER_MIN, 60),
      auth: int(env.AUTH_RATE_LIMIT_PER_MIN, 5),
      authPerAccount: int(env.AUTH_RATE_LIMIT_PER_ACCOUNT_15MIN, 10),
      assistant: int(env.ASSISTANT_RATE_LIMIT_PER_MIN, 6),
      accountWrites: int(env.ACCOUNT_RATE_LIMIT_PER_MIN, 120),
    },
  };
}
