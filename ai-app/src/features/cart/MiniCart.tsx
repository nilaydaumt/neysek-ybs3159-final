/**
 * M53 · Mini sepet · M56 ile DİNAMİK: sepette (bugün için planlanmış kalemler — M49 ile AYNI veri) ürün varken alt menünün
 * hemen üstünde durur ve M49 sepet penceresini açar. Kendi sepet verisi ya da kaydı yoktur.
 *
 * ÜÇ GÖRÜNÜM (M56)
 *  A) geniş   : turuncu çanta, adet, tutar, "Sepeti gör" ve köşede küçük kapatma düğmesi.
 *  B) küçük   : aşağı kaydırınca sağ altta yuvarlak çanta düğmesine dönüşür (turuncu adet göstergesiyle); yukarı kaydırınca genişler.
 *  C) gizli   : kapatma düğmesine basılınca tamamen gizlenir. Sepetteki ürünler ve plan SİLİNMEZ; üstteki sepet düğmesi çalışmaya
 *               devam eder. Yeni ürün eklenene kadar kendiliğinden geri gelmez (tercih oturum boyunca miniCartView içinde tutulur; sepet verisi değildir).
 *
 * GEÇİCİ GİZLENME: açık pencere (sheet), başarı bildirimi ya da odaklı yazı alanı (klavye) varken CSS ile gizlenir (m53.css);
 * bu sırada görünüm durumu ve kullanıcının kapatma tercihi DEĞİŞMEZ, engel kalkınca önceki hâliyle geri gelir.
 *
 * KAYDIRMA: yön değişimi en az 48 px sürerse görünüm değişir (küçük oynamalarda açılıp kapanmaz); durum yalnız değiştiğinde
 * güncellenir (kaydırma olayı başına yeniden çizim yok). Sayfanın alt boşluğu geniş ve küçük görünümde AYNIDIR: dönüşüm
 * kaydırma konumunu zıplatmaz.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from '../../components/Icon';
import { formatTL } from '../../lib/money';
import { useApp } from '../../state/store';
import { buildCart } from './cart';
import { openCart } from './cartUi';
import { getHiddenAt, setHiddenAt, subscribeHidden } from './miniCartView';

const EXIT_MS = 240;

/** Mini sepetin gösterileceği ekranlar: ana sayfa, keşfet, restoran/yemek detayı, favoriler, arama, yemek asistanı */
export function miniCartRoute(path: string): boolean {
  return path === '/home' || path === '/discover' || path === '/library' || path === '/search' || path === '/assistant' || /^\/(venue|restaurant|dish)\/[^/]+$/.test(path);
}

/** Kullanıcı mini sepeti kapattı mı (yeni ürün eklenince kendiliğinden kalkar) */
function useDismissed(count: number): boolean {
  const at = useSyncExternalStore(subscribeHidden, getHiddenAt, () => null);
  useEffect(() => {
    if (at == null) return;
    if (count > at) setHiddenAt(null); // yeni ürün eklendi → yeniden göster
    else if (count < at) setHiddenAt(count); // ürün çıkarıldı → eşik düşer (sonraki eklemede geri gelsin)
  }, [count, at]);
  return at != null && count <= at;
}

/** Sepetteki ürün sayısı (App, içerik alt boşluğunu buna göre ayarlar). Mini sepet kapatıldıysa 0 döner: boşluk da kalkar. */
export function useCartCount(): number {
  const { state, today } = useApp();
  const count = buildCart(state.mealItems, today).count;
  const dismissed = useDismissed(count);
  return dismissed ? 0 : count;
}

/** Kaydırma yönüne göre görünüm. Eşik: yön değişiminden sonra en az 48 px. */
const SCROLL_THRESHOLD = 48;
function useScrollView(routeKey: string, resetSignal: number): 'wide' | 'compact' {
  const [view, setView] = useState<'wide' | 'compact'>('wide');
  const viewRef = useRef(view);
  viewRef.current = view;
  useEffect(() => {
    setView('wide');
    const el = document.getElementById('app-scroll');
    const pos = () => Math.max(0, el?.scrollTop ?? 0, window.scrollY);
    const room = () => Math.max((el?.scrollHeight ?? 0) - (el?.clientHeight ?? 0), document.documentElement.scrollHeight - window.innerHeight);
    let anchor = pos();
    let last = anchor;
    let quietUntil = performance.now() + 350; // ekran açılışındaki konum geri yüklemesi görünümü değiştirmesin
    const onScroll = () => {
      const y = pos();
      if (performance.now() < quietUntil) {
        anchor = last = y;
        return;
      }
      // Yön değişince ölçüm o noktadan yeniden başlar
      if ((y > last && anchor > last) || (y < last && anchor < last)) anchor = last;
      last = y;
      let next = viewRef.current;
      if (y <= 24 || room() < 160) next = 'wide';
      else if (y - anchor >= SCROLL_THRESHOLD) next = 'compact';
      else if (anchor - y >= SCROLL_THRESHOLD) next = 'wide';
      if (next !== viewRef.current) {
        viewRef.current = next;
        anchor = y;
        setView(next);
      }
    };
    // Pencere boyutu / yön değişimi ya da klavye içeriği kaydırır: bu, kullanıcının kaydırması değildir
    const onResize = () => {
      quietUntil = performance.now() + 350;
    };
    el?.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      el?.removeEventListener('scroll', onScroll);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [routeKey, resetSignal]);
  return view;
}

export function MiniCart({ withNav, routeKey = '' }: { withNav: boolean; routeKey?: string }) {
  const { state, today } = useApp();
  const cart = buildCart(state.mealItems, today);
  const dismissed = useDismissed(cart.count);
  const has = cart.count > 0 && !dismissed;
  // Çıkış hareketi boyunca son içerik ekranda kalır
  const last = useRef({ count: cart.count, total: cart.total, estimated: cart.estimated });
  if (has) last.current = { count: cart.count, total: cart.total, estimated: cart.estimated };
  const [mounted, setMounted] = useState(has);
  const [leaving, setLeaving] = useState(false);
  const prev = useRef(cart.count);
  const [bump, setBump] = useState(0);
  // Yeni ürün eklenince geniş görünüme döner (kaydırma ölçümü o noktadan yeniden başlar)
  const [added, setAdded] = useState(0);
  const view = useScrollView(routeKey, added);

  useEffect(() => {
    if (has) {
      setMounted(true);
      setLeaving(false);
      return;
    }
    if (!mounted) return;
    setLeaving(true);
    const t = window.setTimeout(() => {
      setMounted(false);
      setLeaving(false);
    }, EXIT_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [has]);
  useEffect(() => {
    // Yalnız ürün EKLENDİĞİNDE ikon kısa bir hareket yapar
    if (cart.count > prev.current && prev.current > 0) setBump((n) => n + 1);
    if (cart.count > prev.current) setAdded((n) => n + 1);
    prev.current = cart.count;
  }, [cart.count]);

  if (!mounted) return null;
  const v = last.current;
  const compact = view === 'compact' && !leaving;
  return (
    <div className={'mini-cart' + (withNav ? '' : ' mini-cart--nonav') + (leaving ? ' is-leaving' : '') + (compact ? ' is-compact' : '')} data-testid="mini-sepet" data-count={v.count} data-view={compact ? 'compact' : 'wide'}>
      <button type="button" className="mini-cart__btn" onClick={openCart} aria-label={`Sepeti gör: ${v.count} ürün, ${v.estimated ? 'yaklaşık ' : ''}${formatTL(v.total)}`} tabIndex={leaving ? -1 : 0}>
        <span className={'mini-cart__icon' + (bump ? ' is-bump' : '')} key={bump} aria-hidden>
          <Icon name="bag" size={22} />
        </span>
        <span className="mini-cart__info" aria-hidden>
          <small className="tnum" data-testid="mini-sepet-adet">
            {v.count} ürün
          </small>
          <b className="tnum" data-testid="mini-sepet-tutar">
            {v.estimated ? '≈ ' : ''}
            {formatTL(v.total)}
          </b>
        </span>
        <span className="mini-cart__go" aria-hidden>
          Sepeti gör
          <Icon name="arrow-right" size={18} strokeWidth={2.4} />
        </span>
      </button>
      <span className="mini-cart__badge tnum" data-testid="mini-sepet-rozet" aria-hidden>
        {v.count > 99 ? '99+' : v.count}
      </span>
      <button type="button" className="mini-cart__close" data-testid="mini-sepet-kapat" aria-label="Mini sepeti gizle (ürünler sepette kalır)" tabIndex={compact || leaving ? -1 : 0} onClick={() => setHiddenAt(cart.count)}>
        <Icon name="close" size={14} strokeWidth={2.6} />
      </button>
    </div>
  );
}
