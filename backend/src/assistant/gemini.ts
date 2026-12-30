/**
 * Gemini API istemcisi (SUNUCU TARAFI) — generateContent, yapılandırılmış (JSON) çıktı.
 *
 * - Anahtar YALNIZ `x-goog-api-key` başlığında gider (URL'de değil; adres günlüklerine düşmez).
 * - Otomatik yeniden deneme YOKTUR: her kullanıcı mesajı en fazla BİR istek üretir.
 * - Hata mesajları ve ham yanıt gövdesi dışarı verilmez; yalnız sınıflandırılmış hata türü döner.
 * - Model listesi config.ts içindeki ücretsiz modellerle sınırlıdır; başka modele kendiliğinden geçilmez.
 */
import type { GeminiConfig } from '../config.ts';
import type { FetchLike } from '../supabase.ts';

export type GeminiErrorKind =
  | 'invalid_key' // 400 API_KEY_INVALID / 401 / 403
  | 'quota_minute' // 429 (dakikalık)
  | 'quota_day' // 429 (günlük)
  | 'bad_request' // 400 (istek/şema)
  | 'blocked' // güvenlik filtresi
  | 'bad_response' // JSON değil / beklenen alan yok
  | 'timeout'
  | 'network'
  | 'upstream'; // 5xx

export class GeminiError extends Error {
  readonly kind: GeminiErrorKind;
  /** 429'da Google'ın önerdiği bekleme (sn), varsa */
  readonly retryAfterSec?: number;
  constructor(kind: GeminiErrorKind, retryAfterSec?: number) {
    super(kind);
    this.name = 'GeminiError';
    this.kind = kind;
    this.retryAfterSec = retryAfterSec;
  }
}

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

export interface GenerateArgs {
  system: string;
  turns: ChatTurn[];
  schema: Record<string, unknown>;
  maxOutputTokens: number;
}

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

/** "37s" / "1.5s" → saniye */
const parseDelay = (v: unknown) => {
  const m = typeof v === 'string' ? /^(\d+(?:\.\d+)?)s$/.exec(v) : null;
  return m ? Math.ceil(Number(m[1])) : undefined;
};

export function createGemini(cfg: GeminiConfig, fetchImpl: FetchLike = fetch) {
  return {
    model: cfg.model,
    async generateJson(args: GenerateArgs): Promise<unknown> {
      let res: Response;
      try {
        res = await fetchImpl(`${ENDPOINT}/${cfg.model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: args.system }] },
            contents: args.turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
            generationConfig: {
              responseMimeType: 'application/json',
              responseSchema: args.schema,
              maxOutputTokens: args.maxOutputTokens,
              candidateCount: 1,
            },
          }),
          signal: AbortSignal.timeout(cfg.timeoutMs),
        });
      } catch (e) {
        throw new GeminiError((e as Error)?.name === 'TimeoutError' ? 'timeout' : 'network');
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let body: any = null;
      try {
        body = await res.json();
      } catch {
        /* gövde JSON değil */
      }

      if (!res.ok) {
        const reason = JSON.stringify(body?.error?.details ?? []) + String(body?.error?.status ?? '');
        if (res.status === 429) {
          const retry = (body?.error?.details ?? []).map((d: { retryDelay?: unknown }) => parseDelay(d?.retryDelay)).find(Boolean);
          throw new GeminiError(/PerDay|per_day|RequestsPerDay/i.test(reason) ? 'quota_day' : 'quota_minute', retry);
        }
        if (res.status === 401 || res.status === 403 || /API_KEY_INVALID|API key not valid/i.test(reason + String(body?.error?.message ?? '')))
          throw new GeminiError('invalid_key');
        if (res.status === 400) throw new GeminiError('bad_request');
        throw new GeminiError('upstream');
      }

      if (body?.promptFeedback?.blockReason) throw new GeminiError('blocked');
      const cand = body?.candidates?.[0];
      if (!cand) throw new GeminiError('bad_response');
      if (cand.finishReason === 'SAFETY' || cand.finishReason === 'PROHIBITED_CONTENT') throw new GeminiError('blocked');
      const text = (cand.content?.parts ?? [])
        .filter((p: { thought?: boolean; text?: unknown }) => !p.thought && typeof p.text === 'string')
        .map((p: { text: string }) => p.text)
        .join('');
      // Model JSON'u bazen kod bloğu içinde döndürebilir
      const raw = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
      try {
        return JSON.parse(raw);
      } catch {
        throw new GeminiError('bad_response');
      }
    },
  };
}
export type Gemini = ReturnType<typeof createGemini>;
