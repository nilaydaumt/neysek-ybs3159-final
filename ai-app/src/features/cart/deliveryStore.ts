/**
 * M49.1 · Sipariş platformları ve restoran bağlantılarının istemci tarafı deposu.
 *
 * Kaynak sırası:
 *  1) NEYSEK sunucusu (/api/delivery) → Supabase'teki güncel kayıtlar. İstemcide Supabase adresi/anahtarı YOKTUR.
 *  2) Sunucuya ulaşılamazsa ya da sunucu canlı veriye ulaşamadıysa: bu cihazda saklanan SON BAŞARILI canlı yanıt.
 *     (Panelden pasifleştirilen bir bağlantı, kesinti sırasında yerel dosyadan geri gelmez.)
 *  3) Bu cihazda hiç başarılı canlı yanıt yoksa: uygulamayla gelen yerel dosyalar (src/data/delivery/*.json).
 */
import { useSyncExternalStore } from 'react';
import { IS_DEMO, IS_PRESENTATION } from '../../config/mode';
import { api } from '../../data/providers/api';
import { LOCAL_DELIVERY, sanitizeDelivery, type DeliveryData } from '../../lib/delivery';

export type DeliveryOrigin = 'live' | 'device' | 'local';
interface State {
  data: DeliveryData;
  origin: DeliveryOrigin;
}

const KEY = 'neysek.teslimat.v1';
const REFRESH_MS = 2 * 60_000;

function readDevice(): DeliveryData | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? sanitizeDelivery((JSON.parse(raw) as { data?: unknown }).data) : null;
  } catch {
    return null;
  }
}
function writeDevice(data: DeliveryData) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* saklama kapalıysa yalnız bellekte kalır */
  }
}

const device = typeof window !== 'undefined' && !IS_PRESENTATION && !IS_DEMO ? readDevice() : null;
let state: State = device ? { data: device, origin: 'device' } : { data: LOCAL_DELIVERY, origin: 'local' };
const subs = new Set<() => void>();
const set = (s: State) => {
  state = s;
  subs.forEach((f) => f());
};
let lastTry = 0;
let inflight: Promise<void> | null = null;

/** Güncel veriyi yükler. `force` değilse 2 dakikada birden sık istek atmaz. Hata fırlatmaz. */
export function loadDelivery(force = false): Promise<void> {
  // Sunum ve demo derlemeleri sunucusuz çalışır: yerel dosyalar kullanılır
  if (IS_PRESENTATION || IS_DEMO) return Promise.resolve();
  if (inflight) return inflight;
  if (!force && Date.now() - lastTry < REFRESH_MS) return Promise.resolve();
  lastTry = Date.now();
  inflight = api
    .delivery()
    .then((res) => {
      const data = sanitizeDelivery(res);
      if (!data) return;
      if (res.source === 'supabase' || res.source === 'cache') {
        // Canlı (ya da sunucunun son başarılı) veri: cihazda saklanır
        writeDevice(data);
        set({ data, origin: 'live' });
      } else if (state.origin === 'local') {
        // Sunucu da yerel dosyadan yanıt verdi ve cihazda canlı kopya yok → sunucunun yerel verisi
        set({ data, origin: 'local' });
      }
      // Sunucu yerel dosyaya düştüyse ama cihazda canlı kopya varsa: cihazdaki kopya korunur (pasifler geri gelmez)
    })
    .catch(() => {
      /* çevrimdışı: eldeki veriyle devam */
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export const useDelivery = (): State =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => state,
    () => state,
  );
