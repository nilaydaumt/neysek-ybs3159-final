/* ───────── M50 · Ana sayfa afişleri (yatay kaydırılabilir, animasyonlu) ─────────
 * Afişler merkezi veriden gelir (banners/banners.ts); başlık, tutar ve düğme gerçek arayüz metnidir.
 * Görsel alanı bağımsız katmanlardan oluşur (banners/BannerArt.tsx); her nesne kendi hareketini yapar.
 *
 * Etkileşim:
 *  - Dokunmatik: tarayıcının doğal yatay kaydırması + yapışma (scroll-snap); dikey sayfa kaydırması engellenmez.
 *  - Fare: basılı tutup sürükleme. 6 px'ten fazla sürüklenirse ardından gelen tıklama yutulur (sürükleme ≠ tıklama).
 *  - Klavye: ← → önceki/sonraki, Home/End ilk/son; afişler bağlantıdır (Enter ile açılır).
 *  - Otomatik geçiş: 6 sn; son afişten ilkine döner. Kullanıcı kaydırınca/dokununca 12 sn bekler, sonra sürer.
 *    "Duraklat" düğmesiyle tamamen durdurulabilir. Sekme gizliyken ve afiş ekranda değilken bekler.
 *  - Animasyon: afiş ilk kez göründüğünde BİR KEZ oynar (~2,5 sn), sonra sabit kalır. Görünmeyen afişte hareket yoktur.
 *    "Hareketi azalt" tercihinde ve düşük donanımlı cihazda hareket ve otomatik geçiş kapalıdır (sabit kompozisyon).
 *
 * Performans (M33 ile uyumlu): yalnız ilk afişin görseli öncelikli yüklenir; diğerleri ekran açıldıktan sonra boşta
 * hazırlanır. Her afişin görsel alanı, içindeki görseller hazır olunca TEK PARÇA olarak görünür (parça parça belirmez). */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { M50_ART } from '../../data/images';
import { cartItems } from '../../features/cart/cart';
import { openCart } from '../../features/cart/cartUi';
import { preloadImage } from '../../lib/imagePreload';
import { navigate } from '../../state/router';
import { useApp } from '../../state/store';
import { ART_BY_BANNER, BannerArt } from './banners/BannerArt';
import { BANNERS, bannerAmount, type BannerAction, type BannerCopy, type BannerDef } from './banners/banners';

export const AUTO_MS = 6000;
export const HOLD_MS = 12000;
const PLAY_MS = 2600;
const SETTLE_MS = 240;
const DRAG_THRESHOLD = 6;
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Düşük donanım: az çekirdek ya da az bellek bildiren cihazda sabit kompozisyon */
const lowPower = () => {
  const n = navigator as Navigator & { deviceMemory?: number };
  return (typeof n.hardwareConcurrency === 'number' && n.hardwareConcurrency <= 2) || (typeof n.deviceMemory === 'number' && n.deviceMemory <= 2);
};

function run(action: BannerAction) {
  if (action.kind === 'cart') openCart();
  else navigate(action.to);
}

/** Tutarı ilk gösterimde kısa bir sayma hareketiyle gerçek değerine getirir (hareket kapalıysa doğrudan yazar).
 *  Yarıda kalırsa ya da çizim döngüsü çalışmazsa (arka plan) gerçek değer yazılır: ekranda eksik tutar kalmaz. */
function useCountUp(target: number, animate: boolean): number {
  const [n, setN] = useState(animate ? 0 : target);
  const done = useRef(!animate);
  useEffect(() => {
    if (done.current) {
      setN(target);
      return;
    }
    let raf = 0;
    const finish = () => {
      done.current = true;
      setN(target);
    };
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 900);
      if (k < 1) {
        setN(Math.round(target * (1 - Math.pow(1 - k, 3))));
        raf = requestAnimationFrame(step);
      } else finish();
    };
    raf = requestAnimationFrame(step);
    const safety = window.setTimeout(finish, 1400);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return n;
}

const Brush = () => (
  <svg className="pb__brush" viewBox="0 0 220 26" preserveAspectRatio="none" focusable="false" aria-hidden>
    <path d="M3 24C2 22 4 20 7 19C70 4 150 0 214 3C218 3 219 6 215 7C150 6 75 11 6 25C5 25 4 25 3 24Z" />
  </svg>
);

function Banner({ def, copy, active, play, pre, motion, cartCount, first }: { def: BannerDef; copy: BannerCopy; active: boolean; play: boolean; pre: boolean; motion: boolean; cartCount: number; first: boolean }) {
  const art = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const lira = copy.amount != null ? Math.max(0, Math.floor(copy.amount / 100)) : null;
  const shown = useCountUp(lira ?? 0, motion && lira != null);
  const amountText = lira != null ? shown.toLocaleString('tr-TR') : null;
  // Son değer: yazı boyutu ve ayrılan genişlik buna göre belirlenir → sayarken hiçbir metin sağa sola kaymaz
  const finalText = lira != null ? lira.toLocaleString('tr-TR') : null;

  // Görsel alanı, içindeki görseller hazır olduğunda tek seferde görünür
  useEffect(() => {
    const el = art.current;
    if (!el) return;
    const imgs = [...el.querySelectorAll('img')];
    const check = () => imgs.every((i) => i.complete) && setReady(true);
    check();
    imgs.forEach((i) => (i.addEventListener('load', check), i.addEventListener('error', check)));
    const t = window.setTimeout(() => setReady(true), 2500); // görsel hiç gelmezse metin ve düğme yine görünür kalır
    return () => {
      imgs.forEach((i) => (i.removeEventListener('load', check), i.removeEventListener('error', check)));
      window.clearTimeout(t);
    };
  }, []);

  const Title = first ? 'h1' : 'p';
  const full = `${lira != null ? `${bannerAmount(copy.amount!)} ₺ ` : ''}${copy.lead} ${copy.accent}`;
  return (
    <div className={`pb pb--${def.theme} pb--${def.id}` + (play ? ' is-play' : pre ? ' is-pre' : '') + (ready ? ' is-ready' : '')} data-banner={def.id} data-len={finalText ? finalText.length : undefined}>
      <span className="pb__bg" aria-hidden />
      <div className="pb__art" ref={art} aria-hidden>
        <BannerArt art={def.art} active={active && motion} amount={amountText} amountFinal={finalText} cartCount={cartCount} eager={first} />
      </div>
      <div className="pb__text">
        <Title className="pb__title" aria-label={full}>
          <span className="pb__lead" aria-hidden>
            {amountText ? (
              <>
                <span className="pb__amount tnum" data-testid="afis-tutar">
                  <span className="pb__num" data-final={finalText ?? undefined}>
                    {amountText}
                  </span>
                  <span className="pb__cur">₺</span>
                </span>{' '}
              </>
            ) : null}
            {copy.lead}
          </span>
          <span className={'pb__accent pb__accent--' + def.accent} aria-hidden>
            <span>{copy.accent}</span>
            {def.accent === 'ink' ? <Brush /> : null}
          </span>
        </Title>
        <span className="pb__cta" data-testid="afis-cta">
          {copy.cta} <span aria-hidden>→</span>
        </span>
      </div>
    </div>
  );
}

export function HeroCarousel() {
  const { summary, state, today } = useApp();
  const cartCount = cartItems(state.mealItems, today).length;
  // M55: afişteki tutar, ana sayfa önerileri ve Keşfet "Bütçeme uygun" ile AYNI sınırdır (şu anki öğün için kullanılabilir tutar)
  const ctx = { budget: summary.budget, remaining: summary.remaining, cartCount };
  const slides = BANNERS.map((def) => ({ def, copy: def.copy(ctx) }));
  const count = slides.length;

  const track = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const idx = useRef(0);
  const [motion] = useState(() => !reducedMotion() && !lowPower());
  const [paused, setPaused] = useState(false); // kullanıcının "Duraklat" seçimi
  const [holding, setHolding] = useState(false); // elle kaydırmadan sonraki 12 sn
  const holdUntil = useRef(0);
  const [onScreen, setOnScreen] = useState(true);
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  const [played, setPlayed] = useState<ReadonlySet<string>>(() => new Set());
  const [playing, setPlaying] = useState<string | null>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean; id: number } | null>(null);
  const suppressClick = useRef(false);

  const offsetOf = (i: number) => {
    const el = track.current;
    const s = el?.children[i] as HTMLElement | undefined;
    const f = el?.children[0] as HTMLElement | undefined;
    return s && f ? s.offsetLeft - f.offsetLeft : 0;
  };
  const go = useCallback(
    (i: number, smooth = true) => {
      const el = track.current;
      if (!el) return;
      const n = ((i % count) + count) % count;
      el.scrollTo({ left: offsetOf(n), behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count],
  );
  /** Kullanıcı etkileşimi: otomatik geçiş 12 sn bekler */
  const hold = useCallback(() => {
    holdUntil.current = Date.now() + HOLD_MS;
    setHolding(true);
  }, []);

  // Etkin afiş: gerçek kaydırma konumundan
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        let best = 0;
        let bestD = Infinity;
        for (let i = 0; i < count; i++) {
          const d = Math.abs(offsetOf(i) - el.scrollLeft);
          if (d < bestD) (bestD = d), (best = i);
        }
        if (best !== idx.current) (idx.current = best), setIndex(best);
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => (el.removeEventListener('scroll', onScroll), cancelAnimationFrame(raf));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  // Görünürlük: afiş alanı ekranda mı, uygulama arka planda mı
  useEffect(() => {
    const el = root.current;
    const io = el && typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => setOnScreen(es.some((e) => e.isIntersecting)), { threshold: 0.5 }) : null;
    if (el) io?.observe(el);
    const vis = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', vis);
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  const live = onScreen && !hidden;
  const auto: 'on' | 'hold' | 'off' = !motion || paused ? 'off' : holding ? 'hold' : 'on';

  // Otomatik geçiş: 6 sn; elle kaydırmadan sonra 12 sn bekler; arka planda ve ekran dışında sayaç çalışmaz
  useEffect(() => {
    if (auto === 'off' || !live) return;
    const wait = Math.max(auto === 'hold' ? holdUntil.current - Date.now() : 0, 0);
    const t = window.setTimeout(
      () => {
        if (auto === 'hold') setHolding(false);
        else go(idx.current + 1);
      },
      auto === 'hold' ? wait : AUTO_MS,
    );
    return () => window.clearTimeout(t);
  }, [auto, live, index, go]);

  // Nesne animasyonu: etkin afiş ilk kez göründüğünde bir kez oynar, sonra sabitlenir
  const activeId = slides[index]?.def.id;
  useEffect(() => {
    if (!motion || !live || !activeId || played.has(activeId)) return;
    // Kaydırma sırasında yalnızca üzerinden geçilen afiş oynamaz: afiş kısa süre etkin kalınca başlar
    let end = 0;
    const start = window.setTimeout(() => {
      setPlaying(activeId);
      end = window.setTimeout(() => {
        setPlayed((s) => new Set(s).add(activeId));
        setPlaying((p) => (p === activeId ? null : p));
      }, PLAY_MS);
    }, SETTLE_MS);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
      setPlaying((p) => (p === activeId ? null : p));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, live, motion]);

  // Diğer afişlerin görselleri: ekran açıldıktan sonra, boşta ve sırayla (ilk afiş beklemez)
  useEffect(() => {
    let cancelled = false;
    // İlk afişin görselleri zaten sayfayla birlikte istenir; kalanlar afiş sırasıyla hazırlanır
    const urls = [...new Set(BANNERS.slice(1).flatMap((b) => ART_BY_BANNER[b.art].map((k) => M50_ART[k])))];
    const load = async () => {
      for (const u of urls) {
        if (cancelled) return;
        await preloadImage(u, 8000);
      }
    };
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const t = idle ? idle(() => void load(), { timeout: 1500 }) : window.setTimeout(() => void load(), 600);
    return () => {
      cancelled = true;
      if (idle) (window as unknown as { cancelIdleCallback?: (n: number) => void }).cancelIdleCallback?.(t);
      else window.clearTimeout(t);
    };
  }, []);

  /* Fare ile sürükleme (dokunmatikte tarayıcının doğal kaydırması) */
  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    hold();
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = track.current;
    if (!el) return;
    drag.current = { x: e.clientX, left: el.scrollLeft, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = track.current;
    if (!d || !el || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > DRAG_THRESHOLD) {
      d.moved = true;
      el.classList.add('is-dragging');
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* yakalama desteklenmiyorsa sürükleme yine çalışır */
      }
    }
    if (d.moved) el.scrollLeft = d.left - dx;
  };
  const endDrag = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = track.current;
    if (!d || !el || e.pointerId !== d.id) return;
    drag.current = null;
    if (!d.moved) return;
    suppressClick.current = true;
    window.setTimeout(() => (suppressClick.current = false), 0);
    const dx = e.clientX - d.x;
    const from = idx.current;
    let target = from;
    let bestD = Infinity;
    for (let i = 0; i < count; i++) {
      const dd = Math.abs(offsetOf(i) - el.scrollLeft);
      if (dd < bestD) (bestD = dd), (target = i);
    }
    if (target === from && Math.abs(dx) > 40) target = Math.min(count - 1, Math.max(0, from + (dx < 0 ? 1 : -1)));
    el.classList.remove('is-dragging');
    el.scrollTo({ left: offsetOf(target), behavior: reducedMotion() ? 'auto' : 'smooth' });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const map: Record<string, number> = { ArrowRight: idx.current + 1, ArrowLeft: idx.current - 1, Home: 0, End: count - 1 };
    if (!(e.key in map)) return;
    const n = map[e.key];
    if (n < 0 || n > count - 1) return;
    e.preventDefault();
    hold();
    go(n);
    (track.current?.children[n] as HTMLElement | undefined)?.focus({ preventScroll: true });
  };

  return (
    <div ref={root} className={'hm-car hm-car--m50' + (hidden ? ' is-bg' : '')} role="region" aria-roledescription="afiş alanı" aria-label="Öne çıkanlar" data-testid="afisler" data-auto={auto} data-motion={motion ? 'on' : 'off'}>
      <div
        ref={track}
        className="hm-car__track"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onWheel={hold}
        onTouchStart={hold}
        onKeyDown={onKeyDown}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        {slides.map(({ def, copy }, i) => (
          <div
            key={def.id}
            className="hm-car__slide"
            role="link"
            tabIndex={0}
            aria-label={`${copy.label} (${i + 1} / ${count})`}
            data-slide={def.id}
            aria-current={i === index ? 'true' : undefined}
            onClick={() => run(copy.action)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                run(copy.action);
              }
            }}
          >
            <Banner def={def} copy={copy} active={i === index && live} play={playing === def.id} pre={motion && playing !== def.id && !played.has(def.id)} motion={motion} cartCount={cartCount} first={i === 0} />
          </div>
        ))}
      </div>
      <div className="hm-car__bar">
        <div className="hm-car__dots" role="group" aria-label="Afiş seç">
          {slides.map(({ def }, i) => (
            <button
              key={def.id}
              type="button"
              className={'hm-car__dot' + (i === index ? ' is-on' : '')}
              aria-label={`${i + 1}. afiş`}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => {
                hold();
                go(i);
              }}
            />
          ))}
        </div>
        {motion ? (
          <button type="button" className="hm-car__pause" aria-pressed={paused} aria-label={paused ? 'Afişlerin otomatik geçişini sürdür' : 'Afişlerin otomatik geçişini duraklat'} onClick={() => setPaused((p) => !p)} data-testid="afis-duraklat">
            <svg viewBox="0 0 16 16" aria-hidden focusable="false">
              {paused ? <path d="M5 3.2v9.6L12.5 8 5 3.2Z" /> : <path d="M4.2 3h2.6v10H4.2zM9.2 3h2.6v10H9.2z" />}
            </svg>
          </button>
        ) : null}
      </div>
    </div>
  );
}
