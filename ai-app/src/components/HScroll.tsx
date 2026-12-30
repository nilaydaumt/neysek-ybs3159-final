/**
 * Aşama 7.2.2.1 · Ortak yatay kaydırma bileşeni.
 *
 * - Dokunmatik: tarayıcının doğal yatay kaydırması (dikey sayfa kaydırması engellenmez).
 * - Fare: basılı tutup sürükleme (grab / grabbing imleci). 6 px'ten fazla sürüklenirse ardından gelen tıklama
 *   yutulur → kaydırırken yanlışlıkla kart/kategori seçilmez.
 * - Dokunmatik yüzey / Shift+tekerlek: doğal yatay kaydırma.
 * - Klavye: alan odaklanabilir; ← → bir sayfa kaydırır, Home / End başa / sona gider.
 * - Fare kullanılan ekranlarda kenarlarda küçük ok düğmeleri (yalnız o yöne kaydırılabiliyorsa).
 * - İsteğe bağlı gösterge: gerçek kaydırma konumuyla eşzamanlı; tutamak fareyle/parmakla sürüklenebilir,
 *   çubuğa tıklamak o konuma götürür.
 * Yeni bağımlılık yok. Sonraki aşamalarda restoran kartları ve diğer yatay listeler de bunu kullanacak.
 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { Icon } from './Icon';

const DRAG_THRESHOLD = 6;

interface Props {
  children: ReactNode;
  /** Kaydırılan alanın sınıfı (mevcut liste stilleri: ör. "hm-kinds", "hm-rail") */
  className?: string;
  /** Dış sarmalayıcının ek sınıfı */
  wrapClassName?: string;
  label: string;
  /** Altta kaydırma göstergesi */
  indicator?: boolean;
  /** Fare kullanılan ekranlarda kenar okları */
  arrows?: boolean;
  role?: string;
  busy?: boolean;
}

export function HScroll({ children, className = '', wrapClassName = '', label, indicator = false, arrows = true, role = 'group', busy }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean; id: number } | null>(null);
  const suppressClick = useRef(false);
  const [m, setM] = useState({ ratio: 1, pos: 0, canL: false, canR: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const ratio = el.scrollWidth > 0 ? Math.min(1, el.clientWidth / el.scrollWidth) : 1;
    const pos = max > 0 ? Math.min(1, Math.max(0, el.scrollLeft / max)) : 0;
    setM((o) => {
      const n = { ratio, pos, canL: el.scrollLeft > 2, canR: el.scrollLeft < max - 2 };
      return o.ratio === n.ratio && o.pos === n.pos && o.canL === n.canL && o.canR === n.canR ? o : n;
    });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    for (const c of Array.from(el.children)) ro?.observe(c);
    return () => ro?.disconnect();
  }, [measure, children]);

  const reduce = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scrollByPage = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * Math.max(120, el.clientWidth * 0.7), behavior: reduce() ? 'auto' : 'smooth' });
  };

  // Sürükleme bitince sürükleme yönündeki en yakın kart başına yumuşakça yerleş (mıknatıslı kaydırma geri çekmesin)
  const settle = (el: HTMLDivElement, dir: 1 | -1) => {
    const pad = parseFloat(getComputedStyle(el).scrollPaddingLeft) || parseFloat(getComputedStyle(el).paddingLeft) || 0;
    const base = el.getBoundingClientRect().left + pad;
    const deltas = Array.from(el.children).map((c) => c.getBoundingClientRect().left - base);
    const max = el.scrollWidth - el.clientWidth;
    const pick = dir > 0 ? Math.min(...deltas.filter((x) => x > 1), Infinity) : Math.max(...deltas.filter((x) => x < -1), -Infinity);
    const target = Number.isFinite(pick) ? Math.min(max, Math.max(0, el.scrollLeft + pick)) : el.scrollLeft;
    el.scrollTo({ left: target, behavior: reduce() ? 'auto' : 'smooth' });
  };

  // ── Fareyle sürükleme (dokunmatikte tarayıcının kendi kaydırması kullanılır) ──
  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !ref.current) return;
    suppressClick.current = false;
    drag.current = { x: e.clientX, left: ref.current.scrollLeft, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = ref.current;
    if (!d || !el || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      d.moved = true;
      el.classList.add('is-dragging');
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* yakalama desteklenmiyorsa sürükleme yine çalışır */
      }
    }
    el.scrollLeft = d.left - dx;
  };
  const endDrag = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = ref.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (d.moved) {
      suppressClick.current = true;
      if (el) settle(el, e.clientX < d.x ? 1 : -1);
      el?.classList.remove('is-dragging');
      try {
        el?.releasePointerCapture(e.pointerId);
      } catch {
        /* yok say */
      }
      // Tıklama olayı gelmezse bayrak bir sonraki gerçek tıklamayı engellemesin
      window.setTimeout(() => (suppressClick.current = false), 0);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      scrollByPage(e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key === 'Home' && e.target === el) {
      e.preventDefault();
      el.scrollTo({ left: 0, behavior: reduce() ? 'auto' : 'smooth' });
    } else if (e.key === 'End' && e.target === el) {
      e.preventDefault();
      el.scrollTo({ left: el.scrollWidth, behavior: reduce() ? 'auto' : 'smooth' });
    }
  };

  // ── Gösterge: tutamak sürüklenir, çubuğa tıklamak o konuma götürür ──
  const bar = useRef<{ x: number; left: number; id: number } | null>(null);
  const onBarDown = (e: RPointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    const b = barRef.current;
    if (!el || !b) return;
    e.preventDefault();
    const r = b.getBoundingClientRect();
    const thumbW = r.width * m.ratio;
    const thumbX = r.left + (r.width - thumbW) * m.pos;
    const max = el.scrollWidth - el.clientWidth;
    if (e.clientX < thumbX || e.clientX > thumbX + thumbW) {
      // Tutamak dışına tıklandı → tutamağın ortası oraya gelsin
      const p = Math.min(1, Math.max(0, (e.clientX - r.left - thumbW / 2) / Math.max(1, r.width - thumbW)));
      el.scrollLeft = p * max;
    }
    bar.current = { x: e.clientX, left: el.scrollLeft, id: e.pointerId };
    try {
      b.setPointerCapture(e.pointerId);
    } catch {
      /* yok say */
    }
  };
  const onBarMove = (e: RPointerEvent<HTMLDivElement>) => {
    const s = bar.current;
    const el = ref.current;
    const b = barRef.current;
    if (!s || !el || !b || e.pointerId !== s.id) return;
    const r = b.getBoundingClientRect();
    const free = Math.max(1, r.width - r.width * m.ratio);
    el.scrollLeft = s.left + ((e.clientX - s.x) / free) * (el.scrollWidth - el.clientWidth);
  };
  const onBarUp = (e: RPointerEvent<HTMLDivElement>) => {
    if (bar.current?.id === e.pointerId) bar.current = null;
  };

  const scrollable = m.ratio < 0.999;
  return (
    <div className={'hs ' + wrapClassName + (scrollable ? ' is-scrollable' : '')}>
      <div
        ref={ref}
        className={'hs__scroller ' + className}
        role={role}
        aria-label={label}
        aria-busy={busy || undefined}
        tabIndex={scrollable ? 0 : -1}
        onScroll={measure}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            e.preventDefault();
            e.stopPropagation();
            suppressClick.current = false;
          }
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        {children}
      </div>
      {arrows && scrollable ? (
        <>
          <button type="button" className={'hs__arrow hs__arrow--l' + (m.canL ? ' is-on' : '')} tabIndex={-1} aria-label="Sola kaydır" onClick={() => scrollByPage(-1)}>
            <Icon name="chevron-right" size={18} />
          </button>
          <button type="button" className={'hs__arrow hs__arrow--r' + (m.canR ? ' is-on' : '')} tabIndex={-1} aria-label="Sağa kaydır" onClick={() => scrollByPage(1)}>
            <Icon name="chevron-right" size={18} />
          </button>
        </>
      ) : null}
      {indicator && scrollable ? (
        <div
          ref={barRef}
          className="hs__bar"
          role="scrollbar"
          aria-orientation="horizontal"
          aria-label={label + ' kaydırma çubuğu'}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(m.pos * 100)}
          aria-controls={undefined}
          onPointerDown={onBarDown}
          onPointerMove={onBarMove}
          onPointerUp={onBarUp}
          onPointerCancel={onBarUp}
        >
          <span className="hs__rail">
            <span className="hs__thumb" style={{ width: `${m.ratio * 100}%`, left: `${(1 - m.ratio) * m.pos * 100}%` }} />
          </span>
        </div>
      ) : null}
    </div>
  );
}
