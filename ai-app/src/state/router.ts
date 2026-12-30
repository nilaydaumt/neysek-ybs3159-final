/**
 * Küçük hash tabanlı yönlendirici. file:// üzerinden açılan tek HTML dosyasında da çalışır
 * ve telefonun geri tuşuyla uyumludur.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export interface Route {
  path: string;
  query: URLSearchParams;
}

function readRoute(): Route {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?');
  return { path: path || '/', query: new URLSearchParams(qs) };
}

const ROUTE_EVENT = 'neysek:route';
let depth = 0;

/* ───────── M14 · Pencere (modal) ↔ geri navigasyonu ─────────
   Açık her pencere (Sheet, konum katmanı, onay kutusu) geçmişe AYNI adresle bir kayıt ekler. Böylece sistem geri hareketi
   (Android geri tuşu, iOS kenardan kaydırma, tarayıcı geri düğmesi) önce pencereyi kapatır; alttaki ekran ve formdaki bilgiler
   yerinde kalır. Pencere arayüzden kapatılırsa (Kapat/Geri/dışarı dokunma) eklenen kayıt geri alınır. Pencere açıkken ya da
   bu geri alma sürerken yapılan navigate() çağrıları, geçmiş düzelene kadar BEKLETİLİR — modal ile sayfa geçişi birbirini kilitlemez. */
interface Overlay {
  id: number;
  close: () => void;
  /** Geçmiş kaydı gerçekten eklendi mi (ekleme, süren bir geri adımı varsa sıraya girer) */
  pushed: boolean;
  /** Kapandı / iptal edildi: sıradaki ekleme yapılmaz */
  dead: boolean;
}
const overlays: Overlay[] = [];
let overlaySeq = 0;

/* Geçmiş işlemleri TEK SIRADA yürür. history.go() eşzamansızdır; tarayıcı hedef kaydı çağrı anındaki konuma göre hesaplar.
   Geri adımı sürerken pushState yapılırsa (ör. bir pencere kapanırken diğeri açılır) geçmiş bir kayıt kayar ve kullanıcı
   beklenmedik biçimde önceki ekrana düşer. Bu yüzden her geri adımının popstate'i beklenir, sonraki işlem ondan sonra çalışır. */
type Op = () => boolean; // true → geri adımı başlatıldı, popstate beklenecek
const ops: Op[] = [];
let waiting = 0; // beklenen geri adımının kayıt sayısı (0 = bekleme yok)
let backTimer: number | undefined;

function runOps(): void {
  while (!waiting && ops.length) ops.shift()!();
}
function enqueue(op: Op): void {
  ops.push(op);
  runOps();
}
function settleBack(): void {
  window.clearTimeout(backTimer);
  depth = Math.max(0, depth - waiting);
  waiting = 0;
  reportDepth();
  runOps();
}
function startBack(n: number): boolean {
  if (n <= 0) return false;
  waiting = n;
  window.history.go(-n);
  // Geçmiş olayı hiç gelmezse (kısıtlı yerel görüntüleyici) sıradaki işlemler kaybolmasın
  window.clearTimeout(backTimer);
  backTimer = window.setTimeout(() => waiting && settleBack(), 700);
  return true;
}

/** Pencere açıldı: geçmişe kayıt ekler. Dönen kimlik releaseOverlay'e verilir. */
export function pushOverlay(close: () => void): number {
  const o: Overlay = { id: ++overlaySeq, close, pushed: false, dead: false };
  overlays.push(o);
  enqueue(() => {
    if (o.dead) return false;
    try {
      window.history.pushState({ neysekOverlay: o.id }, '', window.location.href);
      o.pushed = true;
      depth++;
      reportDepth();
    } catch {
      // Geçmiş kullanılamıyor: pencere yine çalışır, yalnız sistem geri hareketine bağlanmaz
      o.dead = true;
      const i = overlays.indexOf(o);
      if (i >= 0) overlays.splice(i, 1);
    }
    return false;
  });
  return o.id;
}
/** Pencere arayüzden kapandı: kendi kaydını (ve üstünde kalanları) geçmişten geri alır. Sistem geri ile kapandıysa işlem yapmaz. */
export function releaseOverlay(id: number): void {
  const i = overlays.findIndex((o) => o.id === id);
  if (i < 0) return;
  const gone = overlays.splice(i);
  for (const o of gone) o.dead = true;
  enqueue(() => startBack(gone.filter((o) => o.pushed).length));
}
/** Açık pencere sayısı (test ve tanılama) */
export const openOverlayCount = (): number => overlays.length;

/** Expo kabuğuna geçmiş derinliğini bildirir (Android geri tuşu: derinlik 0 ise kabuk Expo Go'ya döner) */
function reportDepth(): void {
  try {
    const w = window as Window & { ReactNativeWebView?: { postMessage: (s: string) => void } };
    w.ReactNativeWebView?.postMessage(JSON.stringify({ t: 'nav', d: depth }));
  } catch {
    /* yok say */
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (waiting) {
      // Kendi başlattığımız geri adım (pencere arayüzden kapatıldı): ekran geçişi değildir
      settleBack();
      return;
    }
    if (depth > 0) depth--;
    reportDepth();
    const top = overlays.pop();
    if (top) {
      // Sistem geri hareketi: yalnız en üstteki pencere kapanır, ekran değişmez
      top.dead = true;
      top.close();
      return;
    }
    // Aşama 7.2.2: geri harekette sayfa geçişi ters yönden gelir
    document.documentElement.dataset.nav = 'back';
  });
}

/** Adres çubuğundaki GÜNCEL yol (render edilen yol bir kare geride kalmış olabilir) */
export const livePath = (): string => readRoute().path;

function doNavigate(to: string, opts: { replace?: boolean }): void {
  const target = '#' + to;
  if (window.location.hash === target) return;
  const url = window.location.href.replace(/#.*$/, '') + target;
  // pushState popstate tetiklemez; derinlik sayacı yalnızca gerçek geri hareketlerinde azalır
  try {
    if (opts.replace) window.history.replaceState(null, '', url);
    else {
      window.history.pushState(null, '', url);
      depth++;
      document.documentElement.dataset.nav = 'fwd';
    }
  } catch {
    // Bazı yerel dosya görüntüleyicilerinde History API kısıtlı olabilir
    if (opts.replace) window.location.replace(target);
    else window.location.hash = to;
  }
  reportDepth();
  window.dispatchEvent(new Event(ROUTE_EVENT));
}

export function navigate(to: string, opts: { replace?: boolean } = {}): void {
  // M14: açık pencerelerin geçmiş kayıtları önce geri alınır; yönlendirme geçmiş düzelince yapılır.
  // Açık pencere ve süren geri adımı yoksa (olağan durum) yönlendirme önceki gibi ANINDA yapılır.
  enqueue(() => {
    if (!overlays.length) {
      doNavigate(to, opts);
      return false;
    }
    const n = overlays.filter((o) => o.pushed).length;
    for (const o of overlays) o.dead = true;
    overlays.length = 0;
    ops.unshift(() => (doNavigate(to, opts), false));
    return startBack(n);
  });
}

/** Uygulama içinde geri; uygulamaya doğrudan bir derin bağlantıyla gelindiyse yedek sayfaya gider. */
export function goBack(fallback = '/home'): void {
  if (depth > 0) window.history.back();
  else navigate(fallback, { replace: true });
}

/** Pencere açıkken geçmiş kaydı tutar; sistem geri hareketi `onClose`u çağırır (bkz. yukarıdaki açıklama). */
export function useBackClose(open: boolean, onClose: () => void): void {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!open) return;
    const id = pushOverlay(() => ref.current());
    return () => releaseOverlay(id);
  }, [open]);
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => readRoute());
  useEffect(() => {
    const on = () => setRoute(readRoute());
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    window.addEventListener(ROUTE_EVENT, on);
    return () => {
      window.removeEventListener('hashchange', on);
      window.removeEventListener('popstate', on);
      window.removeEventListener(ROUTE_EVENT, on);
    };
  }, []);
  return route;
}

/** "/restaurant/:id" kalıbını eşleştirir. */
export function match(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/').filter(Boolean);
  const a = path.split('/').filter(Boolean);
  if (p.length !== a.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i]);
    else if (p[i] !== a[i]) return null;
  }
  return params;
}

/**
 * Aşama 7.2.6 · Ekran belleği. Bir ekranın sekme / filtre / arama metni gibi geçici durumu, o ekranın ADRESİNE bağlı olarak
 * oturum boyunca saklanır: detaya gidip geri dönünce (bileşen yeniden kurulsa da) aynı durum geri gelir. Kalıcı değildir
 * (sayfa yenilenince sıfırlanır) ve kullanıcı verisi içermez.
 */
const routeMemory = new Map<string, unknown>();
const currentKey = () => (typeof window === 'undefined' ? '' : window.location.hash.replace(/^#/, '') || '/');
export function useRouteState<T>(name: string, initial: T | (() => T)): [T, (v: T | ((prev: T) => T)) => void] {
  const [key] = useState(() => currentKey() + '|' + name);
  const [value, setValue] = useState<T>(() => (routeMemory.has(key) ? (routeMemory.get(key) as T) : typeof initial === 'function' ? (initial as () => T)() : initial));
  const set = useCallback(
    (v: T | ((prev: T) => T)) =>
      setValue((prev) => {
        const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v;
        routeMemory.set(key, next);
        return next;
      }),
    [key],
  );
  return [value, set];
}

/** Kaydırma konumu belleği (adres → piksel). Geri dönüşte App.tsx geri yükler. */
export const scrollMemory = new Map<string, number>();
export const isBackNavigation = () => typeof document !== 'undefined' && document.documentElement.dataset.nav === 'back';
