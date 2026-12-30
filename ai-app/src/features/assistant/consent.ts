/* M38 · Yapay zekâ açık rızası (istemci).
 * - Varsayılan: izin YOK. İzin verilmeden asistan isteğinde `aiConsent` gönderilmez; sunucu mesajı dış servise iletmez.
 * - Kayıt mevcut belge kaydı düzenini kullanır (state.docs → 'acik_riza_yapay_zeka': granted | revoked). Hesaplı kullanıcıda
 *   aynı kayıt sunucudaki rıza günlüğüne de yazılır; misafirde yalnız bu cihazda durur.
 * - Metnin sürümü değişirse eski izin geçerli sayılmaz (yeniden sorulur). */
import type { AppState, DocId } from '../../domain/types';
import { LEGAL_VERSION } from '../legal/texts';
import { useApp } from '../../state/store';
import { accountApi } from '../account/api';

export const AI_DOC: DocId = 'acik_riza_yapay_zeka';
export type AiConsent = 'granted' | 'declined' | 'none';

export function aiConsentOf(state: Pick<AppState, 'docs'>): AiConsent {
  const r = state.docs?.[AI_DOC];
  if (!r) return 'none';
  if (r.action === 'revoked') return 'declined';
  return r.action === 'granted' && r.version === LEGAL_VERSION ? 'granted' : 'none';
}

export function useAiConsent(): { consent: AiConsent; at: string | null; grant: () => void; revoke: () => void } {
  const { state, dispatch } = useApp();
  const set = (action: 'granted' | 'revoked') => {
    const at = new Date().toISOString();
    dispatch({ type: 'SET_DOC', doc: AI_DOC, record: { version: LEGAL_VERSION, action, at } });
    // Hesaplı kullanıcı: rıza günlüğüne de yazılır (başarısız olursa cihazdaki kayıt geçerlidir; izin vermeme yönünde hata olmaz)
    if (state.session?.mode === 'account') accountApi.consent(AI_DOC, LEGAL_VERSION, action).catch(() => undefined);
  };
  return { consent: aiConsentOf(state), at: state.docs?.[AI_DOC]?.at ?? null, grant: () => set('granted'), revoke: () => set('revoked') };
}
