/* M33 · Görsel ön yükleme ve oturum içi önbellek kaydı.
 * Tarayıcının kendi HTTP önbelleği asıl depodur; bu modül yalnız "hangi adres bu oturumda görüntülenmeye hazır" bilgisini tutar,
 * aynı adres için ikinci bir indirme başlatmaz ve çağırana tek bir söz (promise) verir. Çözünürlüğe/kaliteye dokunmaz. */
const ready = new Set<string>();
const failed = new Set<string>();
const flying = new Map<string, Promise<boolean>>();

export const isImageReady = (url: string) => ready.has(url);
export const markImageReady = (url: string) => void ready.add(url);

function loadOnce(url: string, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    let done = false;
    const end = (ok: boolean) => {
      if (done) return;
      done = true;
      window.clearTimeout(t);
      img.onload = img.onerror = null;
      resolve(ok);
    };
    const t = window.setTimeout(() => end(false), timeoutMs);
    img.decoding = 'async';
    img.onload = () => (typeof img.decode === 'function' ? img.decode().then(() => end(true), () => end(true)) : end(true));
    img.onerror = () => end(false);
    img.src = url;
  });
}

/** Tek görseli hazırlar: önbellekteyse hemen; değilse indirir, başarısızsa BİR kez yeniden dener. Asla reddetmez. */
export function preloadImage(url: string, timeoutMs = 6000): Promise<boolean> {
  if (!url) return Promise.resolve(false);
  if (ready.has(url)) return Promise.resolve(true);
  const cur = flying.get(url);
  if (cur) return cur;
  const p = loadOnce(url, timeoutMs)
    .then((ok) => (ok || failed.has(url) ? ok : (failed.add(url), loadOnce(url, timeoutMs))))
    .then((ok) => {
      flying.delete(url);
      if (ok) ready.add(url);
      return ok;
    });
  flying.set(url, p);
  return p;
}

/** Bir grup görseli hazırlar; toplam süre sınırı dolunca ya da iptal edilince beklemeyi bırakır (indirme arka planda sürer). */
export function preloadImages(urls: (string | null | undefined)[], opts: { budgetMs?: number; signal?: AbortSignal } = {}): Promise<void> {
  const list = [...new Set(urls.filter((u): u is string => !!u && !ready.has(u)))];
  if (!list.length) return Promise.resolve();
  return new Promise((resolve) => {
    const t = window.setTimeout(resolve, opts.budgetMs ?? 2500);
    const stop = () => (window.clearTimeout(t), resolve());
    opts.signal?.addEventListener('abort', stop, { once: true });
    Promise.all(list.map((u) => preloadImage(u))).then(stop);
  });
}
