/**
 * Asistan servisi — POST /api/assistant/chat ve GET /api/assistant/status.
 *
 * Akış: girdi doğrulama → (aynı istek tekrarı / eşzamanlı istek koruması) → canlı katalog → aday havuzu
 *   → [uygun aday yoksa: deterministik yanıt, Gemini çağrılmaz]
 *   → [Gemini kapalı / kota / hata: KURAL TABANLI yanıt + açık bildirim]
 *   → Gemini (tek istek, yeniden deneme yok) → çıktı doğrulama → kartlar (fiyat ve hesaplar sunucudan).
 *
 * M24 (7.3.3): yerel model (Ollama) entegrasyonu tamamen kaldırıldı. Asistan bugün KURAL TABANLI çalışır; harici model yolu
 * (Gemini) yapılandırılmadığı için kapalıdır ve hiçbir dış servise istek gitmez.
 * Genişletme noktası: ileride bir harici model eklenecekse sağlayıcı `generateJson({ system, turns, schema })` sözleşmesini
 * uygular ve burada `gemini` ile aynı yere bağlanır; girdi doğrulama (engine.ts › parseInput), aday havuzu, çıktı doğrulama
 * (validateModel: ürün/fiyat katalogdan, bütçe ve alerjen koruması) ve kural tabanlı geri dönüş sağlayıcıdan bağımsızdır.
 */
import { createHash } from 'node:crypto';
import type { Config } from '../config.ts';
import { HttpError } from '../auth.ts';
import type { FetchLike } from '../supabase.ts';
import type { VerifiedCatalog } from '../providers/verified.ts';
import { createGemini, GeminiError, type GeminiErrorKind } from './gemini.ts';
import { ClaudeError, createClaude, type ClaudeErrorKind, type Usage } from './claude.ts';
import { costMicro, createSpend, estimateTokens, USD, type SpendBlock } from './spend.ts';
import { createQuota, type QuotaBlock } from './quota.ts';
import { buildTurns, RESPONSE_SCHEMA, SYSTEM, SYSTEM_CHAT } from './prompt.ts';
import { infoReply, INFO_FOLLOWUPS, recommendFollowups, recommendText, topicOf, venuesMentioned, withContext } from './dialog.ts';
import { buildPool, makeCard, notes, parseInput, readModelOut, rulePicks, ruleReason, validateModel, type Card, type Guard } from './engine.ts';

export type AssistantMode = 'ai' | 'rules';
export interface AssistantResponse {
  mode: AssistantMode;
  /** Yapay zekâ kullanılamadıysa kullanıcıya gösterilecek açıklama */
  notice: string | null;
  reply: string;
  cards: Card[];
  /** Bilgi amaçlı: bütçeyi aşan en yakın seçenekler (önerilmez) */
  over: Card[];
  notes: string[];
  followups: string[];
  meta: { limit: number; candidates: number; venuesWithPrices: number; guard: Guard; reason: string | null };
}

const NOTICE: Record<string, string> = {
  // Kapanış 1: ifade güncellendi — öneriler artık tahmini fiyatlı menüleri de içerebilir (kartta etiketlidir)
  off: 'Öneriler kural tabanlı hesaplanır: bütçen, planın ve menü fiyatlarıyla. Yapay zekâ kullanılmaz.',
  minute: 'Yapay zekâ kısa süreli istek sınırına ulaştı; şimdilik öneriler kural tabanlı. Biraz sonra yeniden denenecek.',
  day: 'Yapay zekânın bugünkü ücretsiz kullanım hakkı doldu; öneriler kural tabanlı. Hak her gün Türkiye saatiyle 10:00–11:00 civarında yenilenir.',
  key: 'Yapay zekâ anahtarı geçersiz ya da yetkisiz; öneriler kural tabanlı.',
  net: 'Yapay zekâ servisine şu an ulaşılamadı; öneriler kural tabanlı.',
  bad: 'Yapay zekâ bu mesaja geçerli bir yanıt üretemedi; öneriler kural tabanlı.',
};
const blockNotice = (w: QuotaBlock, perUser: number) =>
  w === 'user_day'
    ? `Bugünkü ${perUser} yapay zekâ mesajı hakkın doldu; Türkiye saatiyle gece yarısı yenilenir. Şimdilik öneriler kural tabanlı.`
    : w === 'local_day' || w === 'cooldown_day' ? NOTICE.day : w === 'cooldown_key' ? NOTICE.key : w === 'cooldown_error' ? NOTICE.net : NOTICE.minute;
const errNotice = (k: GeminiErrorKind) =>
  k === 'quota_day' ? NOTICE.day : k === 'quota_minute' ? NOTICE.minute : k === 'invalid_key' ? NOTICE.key : k === 'timeout' || k === 'network' || k === 'upstream' ? NOTICE.net : NOTICE.bad;

/* M38 · Claude: bütçe/kredi/erişim nedeniyle yapay zekâ kullanılamadığında gösterilen açıklamalar (her durumda kural tabanlı yanıt verilir) */
const AI_NOTICE = {
  total: 'Yapay zekâ kullanım bütçesi doldu; öneriler kural tabanlı hazırlanıyor.',
  user: 'Bu ayki yapay zekâ kullanım hakkın doldu; ay başında yenilenir. Şimdilik öneriler kural tabanlı.',
  credit: 'Yapay zekâ kredisi sona erdi; öneriler kural tabanlı hazırlanıyor.',
  busy: 'Yapay zekâ şu an yoğun; bu yanıt kural tabanlı hazırlandı. Biraz sonra yeniden denenecek.',
  off: 'Yapay zekâ şu an kullanılamıyor; öneriler kural tabanlı.',
};
const spendNotice = (w: SpendBlock) =>
  w === 'total_budget' ? AI_NOTICE.total : w === 'user_budget' ? AI_NOTICE.user : w === 'credit_expired' || w === 'cooldown_credit' ? AI_NOTICE.credit : w === 'minute' || w === 'cooldown_rate' ? AI_NOTICE.busy : w === 'cooldown_key' ? NOTICE.key : w === 'cooldown_error' ? NOTICE.net : AI_NOTICE.off;
const claudeNotice = (k: ClaudeErrorKind) =>
  k === 'no_credit' ? AI_NOTICE.credit : k === 'rate_limit' || k === 'overloaded' ? AI_NOTICE.busy : k === 'invalid_key' ? NOTICE.key : k === 'timeout' || k === 'network' || k === 'upstream' ? NOTICE.net : NOTICE.bad;

const RULE_FOLLOWUPS = ['Daha ekonomik seçenek göster', 'İçecek dahil toplamı göster', 'Akşama da bütçe ayırarak öner'];

export interface AssistantDeps {
  fetchImpl?: FetchLike;
  now?: () => number;
  log?: (l: string) => void;
  /** Canlı (ya da yapılandırma yoksa yerel) doğrulanmış katalog */
  catalog: () => Promise<{ catalog: VerifiedCatalog; stale: boolean }>;
}

export function createAssistant(cfg: Config, deps: AssistantDeps) {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? (() => {});
  const gemini = cfg.gemini ? createGemini(cfg.gemini, deps.fetchImpl ?? fetch) : null;
  // Gemini kapalıysa kota dosyasına hiç dokunulmaz
  const quota = createQuota({
    perMinute: cfg.gemini?.maxPerMinute ?? 1,
    perDay: cfg.gemini?.maxPerDay ?? 1,
    perUserPerDay: cfg.gemini?.perUserPerDay ?? 1,
    file: cfg.gemini ? cfg.assistantStateFile : null,
    now,
    log,
  });
  // M38 · Claude (gerçek yapay zekâ): yalnız yapılandırıldıysa. Harcama defteri dolar bütçesini ve kredi süresini korur.
  const claude = cfg.claude ? createClaude(cfg.claude, deps.fetchImpl ?? fetch) : null;
  const spend = cfg.claude
    ? createSpend({
        price: cfg.claude.price,
        totalMicro: Math.round(cfg.claude.totalBudgetUsd * USD),
        perUserMonthMicro: Math.round(cfg.claude.perUserMonthlyUsd * USD),
        periodId: cfg.claude.periodId,
        expiresAt: cfg.claude.creditExpiresAt,
        perMinute: cfg.claude.maxPerMinute,
        file: cfg.claude.spendFile,
        now,
        log,
      })
    : null;
  const recent = new Map<string, { at: number; body: AssistantResponse }>();
  const inflight = new Set<string>();

  function rulesResponse(inp: ReturnType<typeof parseInput>, pool: ReturnType<typeof buildPool>, notice: string | null, reason: string | null, ctx: { venueName: string | null; venueEmpty: boolean } = { venueName: null, venueEmpty: false }): AssistantResponse {
    // Bütçe bittiyse (ya da aşıldıysa) hiçbir ürün önerilmez
    const cards = inp.budget.dayRemaining <= 0 ? [] : rulePicks(inp, pool).map(({ c, add }) => makeCard(inp, c, add, ruleReason(inp, c, add)));
    return {
      mode: 'rules',
      notice,
      // Aşama 7.3: bağlama göre ve çeşitli ifadelerle (dialog.ts); tutarlar yine yalnız girdiden ve katalogdan gelir
      reply: recommendText(inp, pool, cards, ctx),
      cards,
      over: cards.length ? [] : pool.over.map((o) => makeCard(inp, o, null, 'Bütçeni aşıyor — uygun seçenek olarak önerilmiyor')),
      notes: notes(inp, pool, cards),
      followups: recommendFollowups(inp, pool, cards, ctx),
      meta: { limit: inp.budget.limit, candidates: pool.main.length, venuesWithPrices: pool.venuesWithPrices, guard: null, reason },
    };
  }

  async function answer(body: unknown, clientKey: string): Promise<AssistantResponse> {
    const inp = parseInput(body);
    const { catalog } = await deps.catalog(); // Supabase kapalı ve önbellek yoksa 503 catalog_unavailable
    // Aşama 7.3: asistan tahmini fiyat katmanını da tanır (ürünler `estimated` ile işaretlenir, doğrulanmışlar önce gelir)
    const all = catalog.catalog({ includeEstimated: true });

    // Bilgi soruları (bütçe, harcama, plan, selam, yardım): kullanıcının kendi rakamlarıyla yanıt; ürün kartı ve kota yok
    const topic = topicOf(inp);
    const infoResponse = (notice: string | null = null, reason: string | null = null): AssistantResponse => ({
      mode: 'rules',
      notice,
      reply: infoReply(inp, topic as Exclude<typeof topic, 'recommend'>),
      cards: [],
      over: [],
      notes: [],
      followups: INFO_FOLLOWUPS[topic as Exclude<typeof topic, 'recommend'>],
      meta: { limit: inp.budget.limit, candidates: 0, venuesWithPrices: all.length, guard: null, reason: reason ?? 'info:' + topic },
    });
    // M38: gerçek yapay zekâ sohbeti (Claude yapılandırılmış + kullanıcı açık rıza verdi). Bu kipte selam, sohbet ve bilgi soruları da
    // yapay zekâya gider; yapay zekâ kullanılamazsa aşağıdaki kural tabanlı yanıtların AYNISI verilir.
    const aiChat = !!(claude && spend && cfg.claude && inp.aiConsent);
    if (topic !== 'recommend' && !aiChat) return infoResponse();

    // Mesajda bir işletme adı geçiyorsa öneriler o işletmeyle sınırlanır
    // Kısa devam isteklerinde ("daha ekonomik", "başka seçenek") önceki kullanıcı isteğinin konusu korunur
    const full = withContext(inp);
    const named = venuesMentioned(full.message, all);
    const scoped = named.length ? all.filter((e) => named.includes(e.venue.id)) : all;
    const ctx = { venueName: named.length === 1 ? (scoped[0]?.venue.name ?? null) : null, venueEmpty: false };
    const pool = buildPool(full, scoped, { unconfirmed: catalog.unconfirmedMenus() });

    // Uygun aday yok / bütçe bitti / alerjen engeli: cevap kesin, yapay zekâya gerek yok (kota harcanmaz)
    // (Sohbet kipinde yapay zekâ yine yanıt verir: adayın olmadığını bağlamdan bilir; ürün kartı zaten çıkamaz.)
    if ((inp.budget.dayRemaining <= 0 || pool.main.length === 0) && !aiChat) return rulesResponse(inp, pool, null, 'deterministic', ctx);
    /** Yapay zekâ kullanılamadığında verilecek kural tabanlı yanıt (konuya göre): bilgi/sohbet → hazır yanıt, öneri → kural tabanlı öneriler */
    const fallback = (notice: string | null, reason: string | null): AssistantResponse =>
      topic !== 'recommend' ? infoResponse(notice, reason) : rulesResponse(inp, pool, inp.budget.dayRemaining <= 0 || pool.main.length === 0 ? null : notice, reason, ctx);

    // ── M38 · Claude: açık rıza + bütçe + tek istek; her sorunda kural tabanlı yanıta dönülür ──
    if (claude && spend && cfg.claude) {
      // Açık rıza yoksa mesaj dış servise GÖNDERİLMEZ (arayüz izni ayrıca sorar; burada uyarı gösterilmez)
      if (!inp.aiConsent) return rulesResponse(inp, pool, null, 'no_consent', ctx);
      const turns = buildTurns(inp, pool, { minimal: true, topic });
      const chars = SYSTEM_CHAT.length + JSON.stringify(RESPONSE_SCHEMA).length + turns.reduce((a, t) => a + t.text.length, 0);
      const hold = spend.reserve(clientKey, costMicro(cfg.claude.price, estimateTokens(chars), cfg.claude.maxOutputTokens));
      if (!hold.ok) return fallback(spendNotice(hold.why), hold.why);
      try {
        const { data, usage } = await claude.generateJson({ system: SYSTEM_CHAT, turns, schema: RESPONSE_SCHEMA, maxOutputTokens: cfg.claude.maxOutputTokens });
        spend.settle(hold.id, costMicro(cfg.claude.price, usage.input, usage.output));
        const out = readModelOut(data);
        if (!out) return fallback(NOTICE.bad, 'bad_response');
        // Sohbet/bilgi mesajında ürün seçilmediyse: yanıt serbest metindir; yalnız yasak iddia ve uydurma tutar denetlenir (kart yok)
        const chatOnly = out.picks.length === 0 || topic === 'greeting' || topic === 'thanks';
        const v = validateModel(inp, pool, chatOnly ? { ...out, picks: [] } : out);
        if (v.guard) log(`[assistant] koruma: ${v.guard} (reddedilen seçim: ${v.rejected})`);
        // Sohbette koruma devreye girdiyse (ör. uydurma tutar) kural tabanlı ÖNERİ metni yerine konuya uygun hazır yanıt verilir
        if (chatOnly && v.guard) return fallback(null, 'guard:' + v.guard);
        return {
          mode: 'ai',
          notice: null,
          reply: v.reply,
          cards: chatOnly ? [] : v.cards,
          over: [],
          notes: chatOnly ? [] : notes(inp, pool, v.cards),
          followups: out.followups.length ? out.followups : topic !== 'recommend' ? INFO_FOLLOWUPS[topic] : RULE_FOLLOWUPS,
          meta: { limit: inp.budget.limit, candidates: pool.main.length, venuesWithPrices: pool.venuesWithPrices, guard: v.guard, reason: null },
        };
      } catch (e) {
        const err = e instanceof ClaudeError ? e : null;
        const kind: ClaudeErrorKind = err?.kind ?? 'bad_response';
        const used = (err as (ClaudeError & { usage?: Usage }) | null)?.usage;
        // Ücretlendirildiyse gerçek kullanım, belirsizse en kötü durum deftere yazılır; ücretlenmediyse ayrılan tutar geri bırakılır
        if (used) spend.settle(hold.id, costMicro(cfg.claude.price, used.input, used.output));
        else if (!err || err.maybeBilled) spend.settleWorst(hold.id);
        else spend.release(hold.id);
        log(`[assistant] claude hata: ${kind}`); // anahtar, istem, yanıt gövdesi YAZILMAZ
        if (kind === 'no_credit') spend.pause('cooldown_credit');
        else if (kind === 'invalid_key') spend.pause('cooldown_key');
        else if (kind === 'rate_limit') spend.pause('cooldown_rate', err?.retryAfterSec);
        else if (kind === 'overloaded' || kind === 'network' || kind === 'timeout' || kind === 'upstream') spend.pause('cooldown_error');
        return fallback(claudeNotice(kind), kind);
      }
    }

    if (!gemini) return rulesResponse(inp, pool, NOTICE.off, cfg.geminiOff, ctx);

    const q = quota.take(clientKey);
    if (!q.ok) return rulesResponse(inp, pool, blockNotice(q.why, cfg.gemini!.perUserPerDay), q.why);

    try {
      const raw = await gemini.generateJson({ system: SYSTEM, turns: buildTurns(inp, pool), schema: RESPONSE_SCHEMA, maxOutputTokens: 600 });
      const out = readModelOut(raw);
      if (!out) throw new GeminiError('bad_response');
      const v = validateModel(inp, pool, out);
      if (v.guard) log(`[assistant] koruma: ${v.guard} (reddedilen seçim: ${v.rejected})`);
      return {
        mode: 'ai',
        notice: null,
        reply: v.reply,
        cards: v.cards,
        over: [],
        notes: notes(inp, pool, v.cards),
        followups: out.followups.length ? out.followups : RULE_FOLLOWUPS,
        meta: { limit: inp.budget.limit, candidates: pool.main.length, venuesWithPrices: pool.venuesWithPrices, guard: v.guard, reason: null },
      };
    } catch (e) {
      const kind: GeminiErrorKind = e instanceof GeminiError ? e.kind : 'bad_response';
      log(`[assistant] gemini hata: ${kind}`); // anahtar, istem, yanıt gövdesi YAZILMAZ
      if (kind === 'quota_day') quota.pause('cooldown_day');
      else if (kind === 'quota_minute') quota.pause('cooldown_minute', e instanceof GeminiError ? e.retryAfterSec : undefined);
      else if (kind === 'invalid_key') quota.pause('cooldown_key');
      else if (kind === 'network' || kind === 'timeout' || kind === 'upstream') quota.pause('cooldown_error');
      return rulesResponse(inp, pool, errNotice(kind), kind);
    }
  }

  return {
    status(clientKey?: string) {
      if (claude && spend && cfg.claude) {
        // M38: tutarlar dışarı verilmez; yalnız "kullanılabilir mi", neden ve kullanıcının kalan payı (yüzde)
        const b = spend.status(clientKey);
        const userOut = b.userLeftMicro != null && b.userLeftMicro <= 0;
        return {
          ai: !b.blocked && !userOut,
          configured: true,
          provider: 'claude' as const,
          model: claude.model,
          reason: b.blocked ?? (userOut ? 'user_budget' : null),
          /** Yapay zekâ yalnız kullanıcının açık rızasıyla kullanılır (istek gövdesinde aiConsent: true) */
          consentRequired: true,
          quota: null,
          budget: { userLeftPct: b.userLeftMicro == null ? null : Math.round((b.userLeftMicro / b.perUserMonthMicro) * 100), expiresAt: b.expiresAt },
        };
      }
      const s = quota.status(clientKey);
      const userOut = gemini && s.userRemaining === 0;
      return {
        ai: !!gemini && !s.pausedFor && !userOut,
        configured: !!gemini,
        model: gemini?.model ?? null,
        reason: !gemini ? cfg.geminiOff : s.pauseReason ?? (userOut ? 'user_day' : null),
        quota: gemini ? { usedToday: s.usedToday, perDay: s.perDay, perMinute: s.perMinute, perUserPerDay: s.perUserPerDay, userRemaining: s.userRemaining, pausedFor: s.pausedFor } : null,
      };
    },
    async chat(body: unknown, clientKey: string): Promise<AssistantResponse> {
      // Aynı istek 15 sn içinde tekrar gelirse (çift tıklama, yeniden gönderim) aynı yanıt döner; yeni istek atılmaz
      const key = createHash('sha256').update(clientKey + '\n' + JSON.stringify(body ?? null)).digest('hex');
      const t = now();
      for (const [k, v] of recent) if (t - v.at > 15_000) recent.delete(k);
      const hit = recent.get(key);
      if (hit) return hit.body;
      if (inflight.has(clientKey)) throw new HttpError(409, 'busy');
      inflight.add(clientKey);
      try {
        const res = await answer(body, clientKey);
        if (recent.size > 500) recent.clear();
        recent.set(key, { at: now(), body: res });
        return res;
      } finally {
        inflight.delete(clientKey);
      }
    },
  };
}
export type Assistant = ReturnType<typeof createAssistant>;
