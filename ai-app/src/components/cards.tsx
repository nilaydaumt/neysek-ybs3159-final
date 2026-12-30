import { personalCheck, personalCheckFor } from '../lib/allergenCheck';
import type { Dish, Restaurant } from '../domain/types';
import { IS_DEMO } from '../config/mode';
import { ReviewBadge } from '../features/reviews/Reviews';
import { dishById, restaurantById } from '../data/restaurants';
import { isStudentFriendly } from '../lib/ranking';
import { formatTL, type Kurus } from '../lib/money';
import { navigate } from '../state/router';
import { useApp } from '../state/store';
import { FoodImage, Money, PriceMark, RatingPill } from './common';
import { GoogleRatingInline } from '../features/google/GoogleRating';
import { Icon } from './Icon';
import { dishCost, fitStatus, uncertainFee } from '../lib/cost';

export function priceRange(r: Restaurant): [Kurus, Kurus] {
  const mains = r.dishes.filter((d) => d.isMain).map((d) => d.price);
  const list = mains.length ? mains : r.dishes.map((d) => d.price);
  return [Math.min(...list), Math.max(...list)];
}

export function FavButton({ on, onToggle, label, floating }: { on: boolean; onToggle: () => void; label: string; floating?: boolean }) {
  return (
    <button
      className={'fav-btn' + (on ? ' is-on' : '') + (floating ? ' fav-btn--float' : '')}
      aria-pressed={on}
      aria-label={on ? `${label} favorilerden çıkar` : `${label} favorilere ekle`}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      <Icon name={on ? 'heart-fill' : 'heart'} size={20} />
    </button>
  );
}

export function StudentBadge({ small }: { small?: boolean }) {
  return (
    <span className={'badge badge--student' + (small ? ' badge--sm' : '')}>
      <Icon name="badge" size={small ? 14 : 16} />
      Öğrenci Dostu
    </span>
  );
}

export function RestaurantCard({ r, compact }: { r: Restaurant; compact?: boolean }) {
  const { stats, state, dispatch, weekly } = useApp();
  const s = stats.get(r.id);
  const fav = state.favorites.restaurants.includes(r.id);
  const [lo, hi] = priceRange(r);
  const student = isStudentFriendly(r, s);
  const open = () => navigate(`/restaurant/${r.id}`);

  if (compact) {
    return (
      <article className="rcard-compact" onClick={open} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && open()}>
        <FoodImage images={r.images} alt={r.name} className="rcard-compact__img" />
        <div className="rcard-compact__body">
          <div className="rcard-compact__top">
            <h3>{r.name}</h3>
            <FavButton on={fav} onToggle={() => dispatch({ type: 'TOGGLE_FAV_RESTAURANT', id: r.id })} label={r.name} />
          </div>
          <p className="muted small">{r.tagline}</p>
          <div className="meta-row">
            {IS_DEMO ? (s && s.count > 0 ? <RatingPill value={s.avg.overall} count={s.count} /> : null) : <ReviewBadge branchId={r.id} />}
            {/* M27: Google Maps puanı (varsayılan kapalı; kapalıyken hiçbir şey çizmez). NEYSEK puanından ayrı durur. */}
            <GoogleRatingInline venueId={r.id} />
            <span className="tnum">
              {formatTL(lo, { symbol: false })}–{formatTL(hi)}
            </span>
            {student ? <StudentBadge small /> : null}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="rcard" onClick={open} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && open()}>
      <div className="rcard__media">
        <FoodImage images={r.images} alt={r.name} className="rcard__img" />
        <div className="rcard__badges">
          {weekly.winner?.id === r.id ? (
            <span className="badge badge--weekly">
              <Icon name="trophy" size={14} /> Haftanın seçimi
            </span>
          ) : null}
          {student ? <StudentBadge small /> : null}
        </div>
        <FavButton floating on={fav} onToggle={() => dispatch({ type: 'TOGGLE_FAV_RESTAURANT', id: r.id })} label={r.name} />
      </div>
      <div className="rcard__body">
        <div className="rcard__title">
          <h3>{r.name}</h3>
          {IS_DEMO ? (s && s.count > 0 ? <RatingPill value={s.avg.overall} count={s.count} /> : null) : <ReviewBadge branchId={r.id} />}
            {/* M27: Google Maps puanı (varsayılan kapalı; kapalıyken hiçbir şey çizmez). NEYSEK puanından ayrı durur. */}
            <GoogleRatingInline venueId={r.id} />
        </div>
        <p className="muted small">{r.tagline}</p>
        <div className="meta-row">
          <span className="meta">
            <Icon name="wallet" size={16} />
            <span className="tnum">
              {formatTL(lo, { symbol: false })}–{formatTL(hi)}
            </span>
          </span>
          {IS_DEMO ? (
            <span className="meta">
              <Icon name="walk" size={16} />~{r.sampleWalkMin} dk <span className="muted">(örnek)</span>
            </span>
          ) : null}
        </div>
        <div className="dish-chips">
          {r.dishes
            .filter((d) => d.isMain)
            .slice(0, 2)
            .map((d) => (
              <span key={d.id} className="dish-chip">
                {d.name} · <b className="tnum">{formatTL(d.price)}</b>
              </span>
            ))}
        </div>
      </div>
    </article>
  );
}

/** M56 · Kişiselleştirilmiş alerjen uyarısı: yalnız kullanıcı alerji belirttiyse ve gerekiyorsa görünür (merkezi kural: lib/allergenCheck) */
export function AllergenFlag({ d }: { d: Dish }) {
  const { state } = useApp();
  const c = personalCheck(d, state.prefs.avoid);
  // M57.3 (kullanıcı isteği): kartlarda ve satırlarda yalnız BİLİNEN eşleşme yazar ("içerir" / "içerebilir").
  // "İçeriği doğrula" düzeyi kart üzerinde gösterilmez; yemek detayında gösterilmeye devam eder.
  if (!c.label || c.level === 'check') return null;
  return (
    <span className={`dalg dalg--${c.level}`} data-testid="alerjen-durum" data-level={c.level}>
      <Icon name="info" size={13} />
      {c.label}
    </span>
  );
}

/**
 * M57.2 · Favoriler, Planım ve Akıllı Sepet satırları için aynı uyarı (yalnız ad + işletme bilinir).
 * Tercihler değişince kendiliğinden yeniden değerlendirilir; hiçbir kayıt silinmez ya da değiştirilmez.
 */
export function PersonalFlag({ name, restaurantId, category, dishId }: { name: string; restaurantId?: string | null; category?: string | null; dishId?: string | null }) {
  const { state } = useApp();
  if (!state.prefs.avoid.length) return null;
  const c = personalCheckFor({ name, restaurantId, category }, dishId ? dishById(dishId) : undefined, state.prefs.avoid);
  if (!c.label || c.level === 'check') return null;
  return (
    <span className={`dalg dalg--${c.level} dalg--row`} data-testid="alerjen-durum" data-level={c.level}>
      <Icon name="info" size={13} />
      {c.label}
    </span>
  );
}

/** M56 · Bütçeye uygunluk satırı: küçük onay simgesi + metin (kutucuk yok). Tahmini fiyat ≈ ile zaten belli olduğundan ayrıca "tahmini" yazılmaz. */
export function FitLine({ d, limit, label, overWord = 'Planını' }: { d: Dish; limit: Kurus; label?: string; overWord?: string }) {
  const fit = fitStatus(d, limit);
  const cost = dishCost(d);
  const fee = uncertainFee(d);
  if (fit === 'fits')
    return (
      <span className="dfit dfit--ok" data-fit="ok">
        <Icon name="check" size={13} strokeWidth={2.6} />
        {label ?? 'Bütçene uygun'}
      </span>
    );
  if (fit === 'maybe')
    return (
      <span className="dfit dfit--over" data-fit="maybe">
        Ek ücretle {overWord.toLocaleLowerCase('tr')} {formatTL(cost + fee - limit)} aşabilir
      </span>
    );
  return (
    <span className="dfit dfit--over" data-fit="over">
      {overWord} {formatTL(cost - limit)} aşar
    </span>
  );
}

export function DishCard({ d, limit, limitLabel, overWord, wide }: { d: Dish; limit?: Kurus; limitLabel?: string; overWord?: string; wide?: boolean }) {
  const { stats, state, dispatch } = useApp();
  const r = restaurantById(d.restaurantId);
  const s = stats.get(d.restaurantId);
  const fav = state.favorites.dishes.includes(d.id);
  const fee = uncertainFee(d);
  return (
    <article
      className={'dcard dcard--m56' + (wide ? ' dcard--wide' : '')}
      onClick={() => navigate(`/dish/${encodeURIComponent(d.id)}`)}
      data-dish={d.id}
      role="link"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && navigate(`/dish/${encodeURIComponent(d.id)}`)}
    >
      <div className="dcard__media">
        <FoodImage images={[d.image]} alt={d.name} className="dcard__img" />
        <span className="price-tag tnum">
          <PriceMark est={d.estimated} kind={d.priceKind} />
          <Money value={d.price} />
        </span>
        <FavButton floating on={fav} onToggle={() => dispatch({ type: 'TOGGLE_FAV_DISH', id: d.id })} label={d.name} />
      </div>
      <div className="dcard__body">
        <h3>{d.name}</h3>
        <p className="dcard__venue">
          <span>{r?.name}</span>
          {s && s.count > 0 ? <span className="dcard__rate tnum"> · ★ {s.avg.overall.toFixed(1).replace('.', ',')}</span> : null}
        </p>
        {fee ? (
          <p className="dcard__fee">
            + olası {(d.possibleFee?.label ?? 'ek ücret').toLocaleLowerCase('tr')} {formatTL(fee)}
          </p>
        ) : null}
        {limit !== undefined ? <FitLine d={d} limit={limit} label={limitLabel} overWord={overWord} /> : null}
        <AllergenFlag d={d} />
      </div>
    </article>
  );
}
