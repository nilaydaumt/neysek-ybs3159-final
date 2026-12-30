import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ImageKey, MealKind } from '../domain/types';
import { logoFull, logoSymbol, logoWord } from '../data/images';
import { imagePosition, imageSrc, isRepresentative } from '../data/images/registry';
import { formatTL, type Kurus } from '../lib/money';
import { goBack } from '../state/router';
import { Icon, type IconName } from './Icon';

/* ───────── Logo (orijinal marka görseli; yeniden çizilmez) ───────── */

type LogoVariant = 'full' | 'symbol' | 'word';
const LOGOS: Record<LogoVariant, string> = { full: logoFull, symbol: logoSymbol, word: logoWord };

export function Logo({ variant, height, className }: { variant: LogoVariant; height: number; className?: string }) {
  const src = LOGOS[variant];
  return <img src={src} alt="NEYSEK?" className={'logo ' + (className ?? '')} style={{ height }} draggable={false} />;
}

/* ───────── Marka yükleme göstergesi (Aşama 7.2.7 · M12) ─────────
   Orijinal logo simgesi ortada, çevresinde marka renklerinde dönen halka. Yalnız GERÇEKTEN beklenen işlemlerde kullanılır;
   yapay bekleme eklemez. Hareket azaltma tercihinde halka dönmez (theme.css). Metin kısa bir süre sonra belirir, böylece
   hızlı biten yüklemelerde yazı yanıp sönmez. */
export function BrandLoader({ text = 'Lezzetler hazırlanıyor…', compact }: { text?: string | null; compact?: boolean }) {
  return (
    <div className={'bl' + (compact ? ' bl--compact' : '')} role="status" aria-live="polite">
      <span className="bl__ring" aria-hidden>
        <BrandRing />
        <img src={logoSymbol} alt="" draggable={false} />
      </span>
      {text ? <span className="bl__text">{text}</span> : <span className="sr-only">Yükleniyor</span>}
    </div>
  );
}

/** Halka çizimi: açılış ekranı ve BrandLoader ortak kullanır (logo değil; yalnız bekleme halkası) */
export function BrandRing() {
  return (
    <svg className="bl__svg" viewBox="0 0 100 100" focusable="false">
      <circle className="bl__track" cx="50" cy="50" r="46" />
      <circle className="bl__arc bl__arc--green" cx="50" cy="50" r="46" pathLength="100" />
      <circle className="bl__arc bl__arc--orange" cx="50" cy="50" r="46" pathLength="100" />
    </svg>
  );
}

/* ───────── Para ───────── */

export function Money({ value, className, sign }: { value: Kurus; className?: string; sign?: boolean }) {
  return <span className={'tnum ' + (className ?? '')}>{formatTL(value, { sign })}</span>;
}

/* ───────── Üst çubuk ───────── */

export function TopBar({
  title,
  subtitle,
  back,
  backTo,
  right,
  transparent,
}: {
  title?: string;
  subtitle?: string;
  back?: boolean;
  backTo?: string;
  right?: ReactNode;
  transparent?: boolean;
}) {
  return (
    <>
      {back ? <BackFloat onBack={() => goBack(backTo)} /> : null}
      <header className={'topbar' + (transparent ? ' topbar--clear' : '')}>
        {/* M17: Geri tuşu artık BackFloat içinde sabit durur; burada yalnız yeri (44 px) korunur */}
        {back ? <span className="topbar__back-slot" aria-hidden /> : <span className="topbar__spacer" />}
        <div className="topbar__title">
          {title ? <h1>{title}</h1> : null}
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        <div className="topbar__right">{right ?? <span className="topbar__spacer" />}</div>
    </header>
    </>
  );
}

/**
 * M17 · Sabit Geri tuşu. Sayfa kaydırılsa da ekranın sol üstünde kalır (position: sticky; yüksekliği 0 olduğu için yer kaplamaz,
 * büyük bir sabit başlık oluşturmaz). Tuşun boyutu/biçimi mevcut `.icon-btn` ile aynıdır; yalnız içerik altına girdiğinde
 * okunabilirlik için yarı saydam zemin ve hafif gölge alır (`is-stuck`). Kaydırmanın hangi kapta olduğundan bağımsız çalışsın
 * diye durum, akıştaki 1 px'lik bir işaretçinin görünürlüğünden okunur.
 */
export function BackFloat({ onBack, glass, inset, attrs }: { onBack: () => void; glass?: boolean; inset?: boolean; attrs?: Record<string, string> }) {
  const mark = useRef<HTMLSpanElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = mark.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <>
      <span className="backfloat__mark" ref={mark} aria-hidden />
      <div className={'backfloat' + (inset ? ' backfloat--inset' : '') + (stuck ? ' is-stuck' : '')}>
        <button type="button" className={'icon-btn' + (glass ? ' icon-btn--glass' : '')} onClick={onBack} aria-label="Geri" {...attrs}>
          <Icon name="back" />
        </button>
      </div>
    </>
  );
}

/* ───────── Yıldızlar ───────── */

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="stars" aria-label={`5 üzerinden ${value.toFixed(1)}`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className="stars__item" style={{ width: size, height: size }}>
            <Icon name="star" size={size} strokeWidth={1.6} />
            <span className="stars__fill" style={{ width: `${fill * 100}%` }}>
              <Icon name="star-fill" size={size} strokeWidth={1.6} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function StarInput({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="star-input" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} yıldız`}
          className={'star-input__btn' + (i <= value ? ' is-on' : '')}
          onClick={() => onChange(i)}
        >
          <Icon name={i <= value ? 'star-fill' : 'star'} size={30} strokeWidth={1.5} />
        </button>
      ))}
    </div>
  );
}

export const fmtScore = (n: number) => n.toFixed(1).replace('.', ',');

export function RatingPill({ value, count }: { value: number; count?: number }) {
  return (
    <span className="rating-pill">
      <Icon name="star-fill" size={14} />
      <b>{fmtScore(value)}</b>
      {count !== undefined ? <span className="muted">({count})</span> : null}
    </span>
  );
}

/* ───────── Görsel ───────── */

/** Yer tutucu ikonu: yalnız ürün adından (menü → servis kubbesi, çorba → tencere, kahve/çay → fincan, diğer → kâse) */
function placeholderIcon(name: string): 'cloche' | 'pot' | 'coffee' | 'bowl' {
  const n = name.toLocaleLowerCase('tr');
  if (/menü/.test(n)) return 'cloche';
  if (/çorba/.test(n)) return 'pot';
  if (/kahve|affogato|espresso|latte|çay|matea/.test(n)) return 'coffee';
  return 'bowl';
}

export function FoodImage({
  images,
  alt,
  className,
  label,
}: {
  images: (ImageKey | undefined)[];
  alt: string;
  className?: string;
  label?: boolean;
}) {
  const [broken, setBroken] = useState<string[]>([]);
  // Bozuk bağlantı (ör. izinli dış fotoğraf yüklenemedi) → sıradaki görsele, o da yoksa marka ikonuna düşer
  const list = images.filter((k): k is ImageKey => !!k && !!imageSrc(k) && !broken.includes(k));
  if (list.length === 0)
    return (
      <div className={'food-img food-img--empty ' + (className ?? '')} role="img" aria-label={alt + ' (görsel yok)'}>
        {/* Aşama 7.2.5: uygun fotoğraf yoksa yanlış fotoğraf yerine ürün türüne göre ikonlu yer tutucu */}
        <span className="food-img__ph" aria-hidden>
          <Icon name={placeholderIcon(alt)} size={26} />
        </span>
      </div>
    );
  return (
    <div className={'food-img ' + (list.length > 1 ? 'food-img--duo ' : '') + (className ?? '')}>
      {list.slice(0, 2).map((k, i) => (
        <img
          key={k + i}
          src={imageSrc(k)}
          alt={i === 0 ? alt : ''}
          style={{ objectPosition: imagePosition(k) }}
          loading="lazy"
          decoding="async"
          draggable={false}
          // M33: geçici ağ hatasında görsel BİR kez yeniden denenir; yine yüklenmezse sıradaki görsele / yer tutucuya düşülür
          onError={(e) => {
            const el = e.currentTarget;
            if (!el.dataset.retried) {
              el.dataset.retried = '1';
              const u = imageSrc(k);
              window.setTimeout(() => el.isConnected && (el.src = u), 900);
              return;
            }
            setBroken((b) => (b.includes(k) ? b : [...b, k]));
          }}
        />
      ))}
      {/* M19: görselin üstünde görünür "Temsili görsel" etiketi yok. Bilgi silinmedi: ekran okuyucuya ve veri özniteliğine yazılır;
          görünür açıklama restoran detayındaki bilgi bölümünde ve liste altındaki ortak notta verilir. */}
      {label || isRepresentative(list[0]) ? <span className="sr-only" data-representative="1">Temsili görsel</span> : null}
    </div>
  );
}

/* ───────── Küçük yapı taşları ───────── */

export function SectionHeader({ title, action, onAction, sub }: { title: string; action?: string; onAction?: () => void; sub?: string }) {
  return (
    <div className="section-head">
      <div>
        <h2>{title}</h2>
        {sub ? <p className="muted small">{sub}</p> : null}
      </div>
      {action && onAction ? (
        <button className="link-btn" onClick={onAction}>
          {action}
          <Icon name="chevron-right" size={16} />
        </button>
      ) : null}
    </div>
  );
}

export function DemoNote({ children, icon = 'info' }: { children?: ReactNode; icon?: IconName }) {
  return (
    <p className="demo-note">
      <Icon name={icon} size={16} />
      <span>{children ?? 'Örnek verilerle hazırlanmış prototiptir.'}</span>
    </p>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: IconName; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty__icon">
        <Icon name={icon} size={26} />
      </span>
      <h3>{title}</h3>
      <p className="muted">{text}</p>
      {action}
    </div>
  );
}

export const MEAL_ICON: Record<MealKind, IconName> = {
  breakfast: 'sunrise',
  lunch: 'meal',
  dinner: 'moon',
  coffee: 'coffee',
  snack: 'sprout',
  reserve: 'shield',
  custom: 'bowl',
};

export function MealIcon({ kind, size = 20 }: { kind: MealKind; size?: number }) {
  return (
    <span className={'meal-icon meal-icon--' + kind}>
      <Icon name={MEAL_ICON[kind]} size={size} />
    </span>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={'toggle' + (checked ? ' is-on' : '')} onClick={() => onChange(!checked)}>
      <span className="toggle__knob" />
    </button>
  );
}

/**
 * M21 (7.3.3): tahmini fiyat işareti. Fiyatın yanındaki turuncu "Tahmini" kutucuğunun yerini alır: yer kaplamaz,
 * karışık listelerde hangi fiyatın tahmini olduğu yine anlaşılır. Ekran okuyucu "tahmini" der. Veri katmanı değişmez.
 */
export function EstMark() {
  return (
    <span className="est-mark" title="Tahmini fiyat" data-est="1">
      <span aria-hidden="true">≈</span>
      <span className="sr-only">tahmini </span>
    </span>
  );
}
/**
 * Fiyat türü işareti (MERKEZİ): tahmini fiyatta ≈ · doğrulanmış fiyatta (restoran içi ya da paket servis) işaret YOK.
 * M53: paket servis fiyatının önündeki "P" harfi uygulamanın tamamından kaldırıldı. Fiyat türü veri katmanında durur
 * (`priceKind`) ve yemek detayındaki bilgi düğmesinden okunur; kartlarda ve listelerde gösterilmez.
 * `kind` parametresi çağıranlar değişmesin diye korunur.
 */
export function PriceMark({ est }: { est?: boolean; kind?: 'dine_in' | 'delivery' | null }) {
  return est ? <EstMark /> : null;
}
/** Karışık listelerde ≈ işaretinin anlamı bir kez yazılır. M53: paket servis açıklaması kaldırıldı (`del` yok sayılır). */
export function PriceNote({ est }: { est?: boolean; del?: boolean }) {
  return est ? <EstNote /> : null;
}
/** M21: tahmini fiyat içeren bölümlerde bir kez gösterilen kısa ortak açıklama */
export function EstNote({ text = 'işaretli fiyatlar tahminidir.' }: { text?: string }) {
  return (
    <p className="est-note" data-testid="tahmini-not">
      <span className="est-mark" aria-hidden="true">
        ≈
      </span>
      <span>{text}</span>
    </p>
  );
}
