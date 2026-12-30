/* M33 · Akıllı ekran kapısı.
 * Bir ekran açılırken verisi ya da görünür alandaki görselleri hazır değilse, içerik kısa süre gizli tutulur ve
 * MEVCUT marka yükleme göstergesi (BrandLoader) gösterilir; hazır olunca ekran tek parça açılır.
 *  - Süre sabit değildir: gerçek duruma bakılır (yükleniyor işaretleri + görünür alandaki <img>'lerin tamamlanması).
 *  - Hızlı bağlantıda gösterge hiç görünmez (180 ms eşiği); daha önce açılmış ekran yeniden kapılanmaz.
 *  - Sonsuz bekleme yoktur: en geç 1,5 sn'de ekran açılır (yüklenemeyen görsel kendi yer tutucusuna düşer).
 *  - Gezinme kilitlenmez: alt menü ve geri tuşu çalışır; ekran değişince bekleyen denetimler iptal edilir.
 *  - Açıldıktan sonra, ekranın aşağısındaki sıradaki görseller boşta kademeli hazırlanır (tüm katalog değil). */
import { useLayoutEffect, useState, type RefObject } from 'react';
import { markImageReady, preloadImage } from '../lib/imagePreload';
import { BrandLoader } from './common';

const BUSY = '[aria-busy="true"], [data-loading], .hm-skel-card, .hm-kind--skel, .bl';
const SHOW_AFTER_MS = 180;
const MAX_WAIT_MS = 1500; // 15.12.2026: 6 sn → 1,5 sn (kullanıcı kararı: yavaş ağda ekran uzun bekletmesin; kalan görseller sonradan gelir)
const SETTLE_MS = 70;
const seen = new Set<string>();

const inView = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.top < window.innerHeight && r.bottom > 0 && r.left < window.innerWidth && r.right > 0;
};

/** Açılıştan sonra: görünür alanın altındaki sıradaki görselleri küçük gruplar hâlinde hazırlar */
function warmBelow(root: HTMLElement, signal: AbortSignal) {
  const limit = window.innerHeight * 3;
  const next = [...root.querySelectorAll<HTMLImageElement>('img')]
    .filter((i) => !i.complete && i.currentSrc !== '' ? false : !i.complete)
    .filter((i) => {
      const r = i.getBoundingClientRect();
      return r.top >= window.innerHeight && r.top < limit;
    })
    .slice(0, 18);
  let k = 0;
  const step = () => {
    if (signal.aborted || k >= next.length) return;
    const batch = next.slice(k, (k += 3));
    Promise.all(batch.map((i) => preloadImage(i.getAttribute('src') ?? '', 8000))).then(() => window.setTimeout(step, 60));
  };
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  idle ? idle(step, { timeout: 1200 }) : window.setTimeout(step, 400);
}

export function useScreenGate(id: string, ref: RefObject<HTMLElement | null>): { waiting: boolean; slow: boolean } {
  const [state, setState] = useState<{ id: string; waiting: boolean; slow: boolean }>({ id, waiting: true, slow: false });
  // Ekran değiştiyse (render sırasında) durumu yeni ekrana göre sıfırla: eski ekranın "hazır" bilgisi yeniye taşmaz
  const cur = state.id === id ? state : { id, waiting: true, slow: false };
  if (cur !== state) setState(cur);

  // useLayoutEffect: ilk denetim çizimden ÖNCE yapılır. Daha önce açılmış ve görselleri hazır bir ekran (geri dönüş)
  // hiç gizlenmeden, gösterge çıkmadan doğrudan açılır; hazır değilse (ör. yeni içerik) kapı normal çalışır.
  useLayoutEffect(() => {
    const el = ref.current;
    const ctl = new AbortController();
    if (!el) return;
    let done = false;
    let settle = 0;
    const tracked = new WeakSet<HTMLImageElement>();
    const finish = () => {
      if (done) return;
      done = true;
      seen.add(id);
      mo.disconnect();
      window.clearTimeout(slowT);
      window.clearTimeout(maxT);
      window.clearTimeout(settle);
      setState({ id, waiting: false, slow: false });
      warmBelow(el, ctl.signal);
    };
    const check = () => {
      if (done) return;
      window.clearTimeout(settle);
      if (el.querySelector(BUSY)) return;
      const pending = [...el.querySelectorAll<HTMLImageElement>('img')].filter((i) => inView(i) && !i.complete);
      for (const i of el.querySelectorAll<HTMLImageElement>('img')) if (i.complete && i.naturalWidth > 0 && i.currentSrc) markImageReady(i.getAttribute('src') ?? '');
      for (const i of pending) {
        if (tracked.has(i)) continue;
        tracked.add(i);
        i.addEventListener('load', check, { once: true, signal: ctl.signal });
        i.addEventListener('error', check, { once: true, signal: ctl.signal });
      }
      // Kısa bir durulma payı: veri geldikten hemen sonra eklenen görseller de sayılsın
      if (!pending.length) settle = window.setTimeout(() => (el.querySelector(BUSY) || [...el.querySelectorAll<HTMLImageElement>('img')].some((i) => inView(i) && !i.complete) ? check() : finish()), SETTLE_MS);
    };
    const mo = new MutationObserver(check);
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'aria-busy', 'data-loading'] });
    const slowT = window.setTimeout(() => !done && setState((s) => (s.id === id && s.waiting ? { ...s, slow: true } : s)), SHOW_AFTER_MS);
    const maxT = window.setTimeout(finish, MAX_WAIT_MS);
    if (seen.has(id) && !el.querySelector(BUSY) && ![...el.querySelectorAll<HTMLImageElement>('img')].some((i) => inView(i) && !i.complete)) finish();
    else check();
    return () => {
      done = true;
      ctl.abort();
      mo.disconnect();
      window.clearTimeout(slowT);
      window.clearTimeout(maxT);
      window.clearTimeout(settle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return { waiting: cur.waiting, slow: cur.slow };
}

/** Kapı açılana kadar gösterilen örtü: mevcut marka yükleme göstergesi (tasarımı değişmedi) */
export function GateVeil({ show }: { show: boolean }) {
  return show ? (
    <div className="gate-veil" data-testid="ekran-yukleniyor">
      <BrandLoader />
    </div>
  ) : null;
}
