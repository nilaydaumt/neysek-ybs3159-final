/**
 * Yasal metinlerin GERÇEKTEN açılıp açılmadığının kaydı (Aşama 7.2.7 · M03).
 *
 * Kural: bir belge için hesaba "gösterildi" kaydı YALNIZ kullanıcı o belgenin tam metnini bu cihazda açtıysa yazılır.
 * Belge açılmadıysa kayıt oluşmaz ("Henüz açılmadı" görünür). Kullanım Koşulları kabulü ayrı bir işlemdir (onay kutusu).
 *  - Oturum yokken (kayıt formundaki bağlantılar) açılan belgeler burada, bu cihazda bekletilir; hesap açılınca
 *    yalnız bunlar hesaba işlenir ve bekleyen liste silinir.
 *  - Oturum açıkken açılan belge doğrudan hesaba işlenir (useDocShown).
 * Burada kişisel veri tutulmaz: yalnız belge kimliği, sürüm ve açılma zamanı.
 */
import { useEffect } from 'react';
import type { DocId } from '../../domain/types';
import { useApp } from '../../state/store';
import { accountApi } from '../account/api';
import { LEGAL_VERSION } from './texts';

const KEY = 'neysek.seenDocs.v1';
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // kayıt akışı dışında kalmış eski açılışlar hesaba işlenmez
type Seen = Partial<Record<DocId, { v: string; at: string }>>;

function read(): Seen {
  try {
    const j = JSON.parse(localStorage.getItem(KEY) || '{}') as Seen;
    return j && typeof j === 'object' ? j : {};
  } catch {
    return {};
  }
}

export function markDocSeen(id: DocId, now = new Date()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [id]: { v: LEGAL_VERSION, at: now.toISOString() } }));
  } catch {
    /* depolama yoksa kayıt oluşmaz: belge "açılmadı" sayılır */
  }
}

/** Bu cihazda, güncel sürümüyle ve son 24 saatte açılmış belgeler */
export function pendingSeenDocs(now = Date.now()): { doc: DocId; at: string }[] {
  return (Object.entries(read()) as [DocId, { v: string; at: string }][])
    .filter(([, r]) => r && r.v === LEGAL_VERSION && now - Date.parse(r.at) >= 0 && now - Date.parse(r.at) <= MAX_AGE_MS)
    .map(([doc, r]) => ({ doc, at: r.at }));
}

export function clearSeenDocs(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* yok say */
  }
}

/** Belgenin tam metni ekranda açıkken çağrılır: hesap varsa "gösterildi" kaydını yazar, yoksa cihazda bekletir. */
export function useDocShown(id: DocId | null): void {
  const { state, dispatch } = useApp();
  const account = state.session?.mode === 'account';
  const onRecord = id ? state.docs?.[id]?.version === LEGAL_VERSION : true;
  useEffect(() => {
    if (!id || id === 'acik_riza_yapay_zeka') return;
    if (!account) return markDocSeen(id);
    if (onRecord || id === 'kullanim_kosullari') return; // koşullar için kayıt "kabul"dür; gösterim ayrıca yazılmaz
    let live = true;
    const at = new Date().toISOString();
    accountApi
      .consent(id, LEGAL_VERSION, 'shown')
      .then(() => live && dispatch({ type: 'SET_DOC', doc: id, record: { version: LEGAL_VERSION, action: 'shown', at } }))
      .catch(() => {
        /* ağ hatası: kayıt oluşmaz, belge bir sonraki açılışta yeniden denenir */
      });
    return () => {
      live = false;
    };
  }, [id, account, onRecord, dispatch]);
}
