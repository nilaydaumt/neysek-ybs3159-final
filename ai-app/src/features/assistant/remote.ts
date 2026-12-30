/**
 * Yapay zekâ asistanı — istemci tarafı.
 *
 * - Bütçe üst sınırı ve hesap açıklaması CİHAZDA, deterministik bütçe motoruyla (planBudget) hesaplanır.
 * - Sunucuya yalnız gereken özet gider: tutarlar, öğün adları, tercih/kaçınma kimlikleri, bölge ADI (koordinat değil),
 *   son birkaç mesaj. Ad, e-posta, şifre, konum koordinatı GÖNDERİLMEZ.
 * - Yanıt kartlarındaki fiyat ve hesaplar sunucunun doğruladığı katalogdan gelir; istemci yalnız gösterir.
 * - Sunucuya ulaşılamazsa (ağ hatası) cihazdaki kural motoru, son yüklenen doğrulanmış menülerle yedek yanıt verir.
 */
import type { DayPlan, Expense, MealKind, Preferences, Restaurant } from '../../domain/types';
import { IS_PRESENTATION } from '../../config/mode';
import { api, ApiError, apiErrorText } from '../../data/providers/api';
import { planBudget, respond, type AssistantContext, type AssistantReply } from '../../lib/assistant';
import { summarize, type DaySummary } from '../../lib/budget';
import { dateKey, weekRange } from '../../lib/date';
import type { Kurus } from '../../lib/money';

export interface RemoteCard {
  dishId: string;
  venueId: string;
  dishName: string;
  venueName: string;
  area: string | null;
  category: string;
  price: Kurus;
  addOn: { dishId: string; name: string; price: Kurus } | null;
  total: Kurus;
  worst: Kurus;
  fee: { amount: Kurus; label: string; note?: string } | null;
  fit: 'fits' | 'maybe' | 'over';
  dayRemainingAfter: Kurus;
  dayRemainingAfterWorst: Kurus;
  mealLeftAfter: Kurus | null;
  reason: string;
  openingHours: string | null;
  mealId: string | null;
}

export interface RemoteReply {
  mode: 'ai' | 'rules';
  notice: string | null;
  reply: string;
  cards: RemoteCard[];
  over: RemoteCard[];
  notes: string[];
  followups: string[];
  meta: { limit: Kurus; candidates: number; venuesWithPrices: number; guard: string | null; reason: string | null };
}

export interface AssistantStatus {
  ai: boolean;
  configured: boolean;
  model: string | null;
  reason: string | null;
  /** M38: 'claude' = gerçek yapay zekâ (Claude API). Eski sunucuda alan yoktur. */
  provider?: 'claude';
  /** M38: yapay zekâ yalnız kullanıcının açık rızasıyla kullanılır */
  consentRequired?: boolean;
  /** M38: kullanıcının bu ayki yapay zekâ payından kalan (yüzde) */
  budget?: { userLeftPct: number | null; expiresAt: number | null };
}

export type Turn = { role: 'user' | 'assistant'; text: string };

export interface AskContext extends AssistantContext {
  plans: Record<string, DayPlan>;
  expenses: Expense[];
  defaultBudget: Kurus;
  area: string | null;
  restaurants: Restaurant[];
  prefs: Preferences;
  /** M38: kullanıcı yapay zekâ açık rızasını verdiyse true; aksi hâlde alan hiç gönderilmez */
  aiConsent?: boolean;
  /** Kapanış 1 (M08): bugün için planlanan, henüz yenmemiş yemekler */
  planned?: { name: string; venue: string; price: Kurus; meal: string; estimated: boolean }[];
}

export type AskResult =
  | { kind: 'local'; reply: AssistantReply } // cihazda yanıtlandı (selam, kapsam dışı, bütçe bitti…) — sunucuya gidilmedi
  | { kind: 'remote'; reply: RemoteReply }
  | { kind: 'fallback'; reply: AssistantReply; notice: string } // sunucuya ulaşılamadı → cihazdaki kurallar
  | { kind: 'error'; text: string };

/** Haftanın (Pzt–Paz) bütçesi ve harcaması — kayıtlı günlük planlardan; plan yoksa varsayılan günlük bütçe */
export function weekTotals(plans: Record<string, DayPlan>, expenses: Expense[], defaultBudget: Kurus, now: Date): { budget: Kurus; spent: Kurus } {
  const { start } = weekRange(now);
  let budget = 0;
  const keys = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const k = dateKey(d);
    keys.add(k);
    budget += plans[k]?.budget ?? defaultBudget;
  }
  const spent = expenses.filter((e) => keys.has(e.date)).reduce((a, e) => a + e.amount, 0);
  return { budget, spent };
}

const mealOut = (m: DaySummary['meals'][number]) => ({ id: m.id, name: m.name, kind: m.kind as MealKind, planned: m.planned, left: m.left, closed: m.closed });

/** Sunucuya giden istek gövdesi (yalnız gerekli alanlar) */
export function buildRequest(text: string, ctx: AskContext, history: Turn[], exclude: string[]) {
  // M38: izin varsa sohbet kipinde (selam, günlük sohbet, kapsam dışı sorular da yapay zekâya gider)
  const p = planBudget(text, { ...ctx, allowOpenQuestions: true, chat: ctx.aiConsent === true });
  if (p.kind === 'reply') return { kind: 'local' as const, reply: p.reply };
  const s = summarize(ctx.plan, ctx.dayExpenses);
  const week = weekTotals(ctx.plans, ctx.expenses, ctx.defaultBudget, ctx.now);
  const mealName = new Map(s.meals.map((m) => [m.id, m.name]));
  return {
    kind: 'body' as const,
    body: {
      message: text.slice(0, 500),
      history: history.slice(-6).map((h) => ({ role: h.role, text: h.text.slice(0, 500) })),
      budget: {
        limit: p.limit,
        dayBudget: s.budget,
        dayRemaining: s.remaining,
        daySpent: s.spent,
        weekBudget: week.budget,
        weekSpent: week.spent,
        meal: p.target ? mealOut(p.target) : null,
        meals: s.meals.slice(0, 8).map(mealOut),
        calc: p.calc.slice(0, 4),
      },
      spent: ctx.dayExpenses.slice(-10).map((e) => ({ label: (e.label ?? '').slice(0, 60), amount: e.amount, meal: mealName.get(e.mealId) ?? '' })),
      prefs: { cuisines: ctx.prefs.cuisines, avoid: ctx.prefs.avoid },
      request: { categories: p.req.categories, hungry: p.req.hungry, light: p.req.light, economic: p.req.economic, vegan: p.req.vegan },
      planned: (ctx.planned ?? []).slice(0, 10),
      exclude: exclude.slice(-30),
      area: ctx.area,
      hour: ctx.now.getHours(),
      // M38: yalnız açık rıza varsa gönderilir; sunucu bu alan `true` değilse mesajı yapay zekâya iletmez
      ...(ctx.aiConsent === true ? { aiConsent: true } : {}),
    },
  };
}

type Call = (body: unknown, signal?: AbortSignal) => Promise<RemoteReply>;
const defaultCall: Call = (body, signal) => api.assistantChat<RemoteReply>(body, signal);

export async function ask(text: string, ctx: AskContext, history: Turn[], exclude: string[], signal?: AbortSignal, call: Call = defaultCall): Promise<AskResult> {
  const r = buildRequest(text, ctx, history, exclude);
  if (r.kind === 'local') return { kind: 'local', reply: r.reply };
  try {
    return { kind: 'remote', reply: await call(r.body, signal) };
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
    // Sınır/meşgul/geçersiz girdi/veritabanı kapalı: kullanıcıya açık mesaj (kota korunur; tekrar denenmez)
    if (e instanceof ApiError && e.status !== 0 && !(e.status >= 500 && e.code !== 'catalog_unavailable')) return { kind: 'error', text: apiErrorText(e) };
    // Sunucuya hiç ulaşılamadı → son yüklenen doğrulanmış menülerle cihazdaki kural motoru
    if (ctx.restaurants.length) {
      return {
        kind: 'fallback',
        reply: respond(text, ctx),
        // Sunum modunda bu normal çalışma biçimidir: her yanıtta ek uyarı gösterilmez
        notice: IS_PRESENTATION ? '' : 'NEYSEK sunucusuna ulaşılamadı; öneriler son yüklenen doğrulanmış menülerden hazırlandı.',
      };
    }
    return { kind: 'error', text: apiErrorText(e) };
  }
}

export async function fetchStatus(signal?: AbortSignal): Promise<AssistantStatus | null> {
  try {
    return await api.assistantStatus<AssistantStatus>(signal);
  } catch {
    return null;
  }
}
