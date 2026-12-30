/**
 * M38 · Claude API istemcisi (SUNUCU TARAFI) — Messages API, yapılandırılmış (JSON) çıktı.
 *
 * - Anahtar YALNIZ `x-api-key` başlığında gider; URL'ye, günlüğe, yanıta ya da hata mesajına yazılmaz.
 * - Otomatik yeniden deneme YOKTUR: her kullanıcı mesajı en fazla BİR istek üretir (maliyet öngörülebilir kalır).
 * - Yapılandırılmış çıktı: tek bir "araç" tanımlanır ve model o aracı çağırmaya zorlanır (tool_choice); aracın girdisi
 *   şemaya uygun JSON'dur. Modelin gerçek bir araca, veritabanına ya da ağa erişimi yoktur.
 * - Her yanıtla birlikte GERÇEK belirteç (token) kullanımı döner; maliyet bununla hesaplanır (bkz. spend.ts).
 * - Ham yanıt gövdesi dışarı verilmez; yalnız sınıflandırılmış hata türü döner.
 */
import type { ClaudeConfig } from '../config.ts';
import type { FetchLike } from '../supabase.ts';
import type { ChatTurn, GenerateArgs } from './gemini.ts';

export type ClaudeErrorKind =
  | 'invalid_key' // 401 / 403
  | 'no_credit' // kredi bitti / faturalandırma (400 "credit balance is too low", 402)
  | 'rate_limit' // 429
  | 'overloaded' // 529
  | 'bad_request' // 400 (istek/şema)
  | 'blocked' // model yanıtı reddetti
  | 'bad_response' // beklenen araç çağrısı / JSON yok
  | 'timeout'
  | 'network'
  | 'upstream'; // 5xx

export class ClaudeError extends Error {
  readonly kind: ClaudeErrorKind;
  readonly retryAfterSec?: number;
  /** İstek sunucuya ulaşmış ve ücretlendirilmiş olabilir mi? (zaman aşımı: bilinmiyor → en kötü durum sayılır) */
  readonly maybeBilled: boolean;
  constructor(kind: ClaudeErrorKind, opts: { retryAfterSec?: number; maybeBilled?: boolean } = {}) {
    super(kind);
    this.name = 'ClaudeError';
    this.kind = kind;
    this.retryAfterSec = opts.retryAfterSec;
    this.maybeBilled = !!opts.maybeBilled;
  }
}

export interface Usage {
  /** Girdi belirteçleri (önbellek yazma/okuma dahil; hepsi tam girdi fiyatından sayılır → temkinli hesap) */
  input: number;
  output: number;
}

const ENDPOINT = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';
const TOOL = 'yanit_ver';

/** Gemini biçimli şema (OBJECT/STRING/ARRAY) → JSON Schema (object/string/array) */
export function toJsonSchema(s: unknown): unknown {
  if (Array.isArray(s)) return s.map(toJsonSchema);
  if (!s || typeof s !== 'object') return s;
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(s as Record<string, unknown>)) {
    if (k === 'type' && typeof v === 'string') o.type = v.toLowerCase();
    else if (k === 'properties' && v && typeof v === 'object') o.properties = Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([n, p]) => [n, toJsonSchema(p)]));
    else if (k === 'items') o.items = toJsonSchema(v);
    else o[k] = v;
  }
  if (o.type === 'object') o.additionalProperties = false;
  return o;
}

/** Sıra user ile başlar ve user/assistant dönüşümlüdür (buildTurns bunu zaten sağlar; burada yalnız rol adı çevrilir) */
const toMessages = (turns: ChatTurn[]) => turns.map((t) => ({ role: t.role === 'model' ? 'assistant' : 'user', content: t.text }));

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

export function createClaude(cfg: ClaudeConfig, fetchImpl: FetchLike = fetch) {
  return {
    model: cfg.model,
    async generateJson(args: GenerateArgs): Promise<{ data: unknown; usage: Usage }> {
      let res: Response;
      try {
        res = await fetchImpl(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': cfg.apiKey, 'anthropic-version': API_VERSION },
          body: JSON.stringify({
            model: cfg.model,
            max_tokens: args.maxOutputTokens,
            system: args.system,
            messages: toMessages(args.turns),
            tools: [{ name: TOOL, description: 'Kullanıcıya verilecek yanıtı ve seçilen önerileri yapılandırılmış olarak döndürür.', input_schema: toJsonSchema(args.schema) }],
            tool_choice: { type: 'tool', name: TOOL },
          }),
          signal: AbortSignal.timeout(cfg.timeoutMs),
        });
      } catch (e) {
        // Zaman aşımında isteğin işlenip işlenmediği bilinmez → ücretlendirilmiş sayılır (bütçe en kötü duruma göre düşülür)
        const timeout = (e as Error)?.name === 'TimeoutError';
        throw new ClaudeError(timeout ? 'timeout' : 'network', { maybeBilled: timeout });
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let body: any = null;
      try {
        body = await res.json();
      } catch {
        /* gövde JSON değil */
      }

      if (!res.ok) {
        const type = String(body?.error?.type ?? '');
        const msg = String(body?.error?.message ?? '');
        if (res.status === 402 || type === 'billing_error' || /credit balance|billing|insufficient/i.test(msg)) throw new ClaudeError('no_credit');
        if (res.status === 401 || res.status === 403) throw new ClaudeError('invalid_key');
        if (res.status === 429) {
          const ra = Number.parseInt(res.headers.get('retry-after') ?? '', 10);
          throw new ClaudeError('rate_limit', { retryAfterSec: Number.isFinite(ra) && ra > 0 ? ra : undefined });
        }
        if (res.status === 529 || type === 'overloaded_error') throw new ClaudeError('overloaded');
        if (res.status === 400 || res.status === 404 || res.status === 413) throw new ClaudeError('bad_request');
        throw new ClaudeError('upstream');
      }

      const usage: Usage = {
        input: num(body?.usage?.input_tokens) + num(body?.usage?.cache_creation_input_tokens) + num(body?.usage?.cache_read_input_tokens),
        output: num(body?.usage?.output_tokens),
      };
      // Yanıt geldiyse ücretlendirilmiştir: bundan sonraki hatalar kullanımı da taşır
      const fail = (kind: ClaudeErrorKind) => Object.assign(new ClaudeError(kind, { maybeBilled: true }), { usage });
      if (body?.stop_reason === 'refusal') throw fail('blocked');
      const block = (Array.isArray(body?.content) ? body.content : []).find((c: { type?: string; name?: string }) => c?.type === 'tool_use' && c?.name === TOOL);
      if (!block || !block.input || typeof block.input !== 'object') throw fail('bad_response');
      return { data: block.input, usage };
    },
  };
}
export type Claude = ReturnType<typeof createClaude>;
