/**
 * M56 · Mini sepetin "kullanıcı kapattı" tercihi. SEPET VERİSİ DEĞİLDİR: yalnız kapatıldığı andaki ürün adedini (tek sayı) tutar;
 * ürünler, tutarlar ve plan her zaman M49 ile aynı kaynaktan okunur.
 * Oturum boyunca (sekme kapanana kadar) saklanır; kalıcı kayıt ya da sunucu aktarımı yoktur.
 */
const HIDE_KEY = 'neysek.ms.kapali';
let hiddenAt: number | null = (() => {
  try {
    const v = window.sessionStorage.getItem(HIDE_KEY);
    return v == null || !Number.isFinite(Number(v)) ? null : Number(v);
  } catch {
    return null;
  }
})();
const subs = new Set<() => void>();

export const getHiddenAt = () => hiddenAt;
export function setHiddenAt(v: number | null) {
  if (v === hiddenAt) return;
  hiddenAt = v;
  try {
    if (v == null) window.sessionStorage.removeItem(HIDE_KEY);
    else window.sessionStorage.setItem(HIDE_KEY, String(v));
  } catch {
    /* saklanamazsa tercih yalnız bu sayfa için geçerlidir */
  }
  subs.forEach((f) => f());
}
export const subscribeHidden = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
