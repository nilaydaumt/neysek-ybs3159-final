import { useEffect, useMemo, useState } from 'react';
import { FavButton, StudentBadge, priceRange } from '../components/cards';
import { BackFloat, DemoNote, EmptyState, FoodImage, fmtScore, StarInput, Stars, TopBar } from '../components/common';
import { Icon } from '../components/Icon';
import { useUI } from '../components/ui';
import { restaurantById } from '../data/restaurants';
import type { ReviewScores } from '../domain/types';
import { relativeDays } from '../lib/date';
import { formatTL } from '../lib/money';
import { isStudentFriendly } from '../lib/ranking';
import { budgetContext } from '../lib/recommend';
import { goBack, navigate } from '../state/router';
import { useApp } from '../state/store';

/* ───────── Ekran 9 — Restoran detayı ───────── */

export function RestaurantDetail({ id, highlight }: { id: string; highlight?: string | null }) {
  const r = restaurantById(id);
  const { stats, state, dispatch, reviews, plan, dayExpenses, weekly } = useApp();
  const { openExpense } = useUI();
  const [showAll, setShowAll] = useState(false);
  const ctx = budgetContext(plan, dayExpenses);

  useEffect(() => {
    if (!highlight) return;
    const t = window.setTimeout(() => document.getElementById('dish-' + highlight)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350);
    return () => window.clearTimeout(t);
  }, [highlight]);

  const list = useMemo(() => reviews.filter((x) => x.restaurantId === id).sort((a, b) => b.createdAt - a.createdAt), [reviews, id]);

  if (!r)
    return (
      <div className="screen">
        <TopBar back title="Restoran" />
        <EmptyState icon="search" title="Restoran bulunamadı" text="Bu bağlantı artık geçerli değil." />
      </div>
    );

  const s = stats.get(r.id);
  const fav = state.favorites.restaurants.includes(r.id);
  const mine = state.myReviews.find((x) => x.restaurantId === r.id);
  const [lo, hi] = priceRange(r);
  const withText = list.filter((x) => x.text || x.mine);
  const shown = showAll ? withText.slice(0, 20) : withText.slice(0, 4);

  return (
    <div className="screen detail screen-in">
      <BackFloat glass inset onBack={() => goBack('/discover')} />
      <div className="detail__hero">
        <FoodImage images={r.images} alt={r.name} className="detail__img" label />
        <div className="detail__hero-bar">
          <span className="topbar__back-slot" aria-hidden />
          <FavButton floating on={fav} onToggle={() => dispatch({ type: 'TOGGLE_FAV_RESTAURANT', id: r.id })} label={r.name} />
        </div>
      </div>

      <div className="detail__sheet">
        <div className="badge-row">
          {weekly.winner?.id === r.id ? (
            <span className="badge badge--weekly">
              <Icon name="trophy" size={14} /> Haftanın Öğrenci Dostu
            </span>
          ) : null}
          {isStudentFriendly(r, s) ? <StudentBadge small /> : null}
          <span className="badge badge--muted">Örnek işletme</span>
        </div>
        <h1 className="h1">{r.name}</h1>
        <p className="muted">{r.tagline}</p>
        <div className="meta-row meta-row--wrap">
          <span className="meta">
            <Icon name="wallet" size={16} />
            <span className="tnum">
              {formatTL(lo, { symbol: false })}–{formatTL(hi)}
            </span>
          </span>
          <span className="meta">
            <Icon name="walk" size={16} />~{r.sampleWalkMin} dk (örnek)
          </span>
          <span className="meta">
            <Icon name="clock" size={16} />
            {r.hours}
          </span>
        </div>

        <section className="card rating-card" aria-label="Puanlar">
          <div className="rating-card__big">
            <strong className="tnum">{s && s.count ? fmtScore(s.avg.overall) : '–'}</strong>
            <Stars value={s?.avg.overall ?? 0} size={16} />
            <small className="muted">{s?.count ?? 0} değerlendirme</small>
          </div>
          <div className="rating-card__bars">
            {(
              [
                ['Lezzet', s?.avg.taste ?? 0],
                ['Fiyat / performans', s?.avg.value ?? 0],
                ['Hizmet', s?.avg.service ?? 0],
              ] as [string, number][]
            ).map(([label, v]) => (
              <div className="score-bar" key={label}>
                <span>{label}</span>
                <span className="score-bar__track">
                  <span style={{ width: `${(v / 5) * 100}%` }} />
                </span>
                <b className="tnum">{fmtScore(v)}</b>
              </div>
            ))}
          </div>
        </section>

        <p className="detail__desc">{r.description}</p>

        <div className="section-head">
          <div>
            <h2>Örnek menü</h2>
            <p className="muted small">{ctx.limit > 0 ? `${ctx.label.replace(' uygun', '')}: ${formatTL(ctx.limit)}` : 'Bu öğün için bütçe kalmadı'}</p>
          </div>
        </div>
        <div className="menu">
          {r.dishes.map((d) => {
            const fits = d.price <= ctx.limit;
            const dfav = state.favorites.dishes.includes(d.id);
            return (
              <div key={d.id} id={'dish-' + d.id} className={'menu-item' + (highlight === d.id ? ' is-highlight' : '')}>
                <FoodImage images={[d.image]} alt={d.name} className="menu-item__img" />
                <div className="menu-item__body">
                  <div className="menu-item__top">
                    <b>{d.name}</b>
                    <b className="tnum">{formatTL(d.price)}</b>
                  </div>
                  <p className="muted small">{d.desc}</p>
                  <div className="menu-item__foot">
                    {fits ? (
                      <span className="fit fit--ok">
                        <Icon name="check" size={14} />
                        Bütçene uygun
                      </span>
                    ) : ctx.limit > 0 ? (
                      <span className="fit fit--over">Planı {formatTL(d.price - ctx.limit)} aşar</span>
                    ) : (
                      <span className="fit fit--over">Plan dışı</span>
                    )}
                    <span className="menu-item__actions">
                      <FavButton on={dfav} onToggle={() => dispatch({ type: 'TOGGLE_FAV_DISH', id: d.id })} label={d.name} />
                      <button className="btn btn-primary btn-xs" onClick={() => openExpense({ mode: 'add', dishId: d.id, restaurantId: r.id, mealId: ctx.meal?.id })}>
                        Seç
                      </button>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <p className="help">
          <Icon name="info" size={14} /> Fiyat ve işletme bilgileri temsilidir ve değişebilir. Bilgiyi kontrol et.
        </p>

        <div className="section-head">
          <div>
            <h2>Yorumlar</h2>
            <p className="muted small">Örnek değerlendirmeler{mine ? ' + seninki' : ''}</p>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/restaurant/${r.id}/review`)}>
            <Icon name={mine ? 'edit' : 'star'} size={16} />
            {mine ? 'Düzenle' : 'Değerlendir'}
          </button>
        </div>
        {shown.length === 0 ? (
          <EmptyState icon="message" title="Henüz yorum yok" text="İlk değerlendirmeyi sen yap." />
        ) : (
          <div className="stack">
            {shown.map((rv) => (
              <article key={rv.id} className={'review' + (rv.mine ? ' review--mine' : '')}>
                <header>
                  <span className="avatar avatar--sm">{rv.authorName.charAt(0)}</span>
                  <div>
                    <b>{rv.mine ? `${rv.authorName} (sen)` : rv.authorName}</b>
                    <small className="muted">{relativeDays(rv.createdAt)}</small>
                  </div>
                  <Stars value={rv.overall} size={14} />
                </header>
                {rv.text ? <p>{rv.text}</p> : null}
                <footer className="muted small tnum">
                  Lezzet {rv.taste} · F/P {rv.value} · Hizmet {rv.service}
                </footer>
              </article>
            ))}
          </div>
        )}
        {withText.length > 4 ? (
          <button className="link-btn link-btn--center" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Daha az göster' : `Daha fazla yorum (${Math.min(withText.length, 20) - 4})`}
          </button>
        ) : null}

        <DemoNote>Örnek verilerle hazırlanmış prototiptir. Bu işletme ve yorumlar gerçek değildir; ortak çevrimiçi yorum sistemi yoktur.</DemoNote>
      </div>
    </div>
  );
}

/* ───────── Ekran 10 — Restoran değerlendirmesi ───────── */

const CATS: { key: keyof ReviewScores; label: string; hint: string }[] = [
  { key: 'overall', label: 'Genel memnuniyet', hint: 'Bütün deneyim' },
  { key: 'taste', label: 'Lezzet', hint: 'Yemeğin tadı ve tazeliği' },
  { key: 'value', label: 'Fiyat / performans', hint: 'Ödediğine değdi mi?' },
  { key: 'service', label: 'Hizmet', hint: 'Hız ve ilgi' },
];

export function ReviewForm({ id }: { id: string }) {
  const r = restaurantById(id);
  const { state, dispatch } = useApp();
  const { toast, confirm } = useUI();
  const existing = state.myReviews.find((x) => x.restaurantId === id);
  const [scores, setScores] = useState<ReviewScores>({
    overall: existing?.overall ?? 0,
    taste: existing?.taste ?? 0,
    value: existing?.value ?? 0,
    service: existing?.service ?? 0,
  });
  const [text, setText] = useState(existing?.text ?? '');
  const complete = CATS.every((c) => scores[c.key] > 0);

  if (!r) return <EmptyState icon="search" title="Restoran bulunamadı" text="" />;

  return (
    <div className="screen screen-in">
      <TopBar back backTo={`/restaurant/${id}`} title={existing ? 'Değerlendirmeni düzenle' : 'Değerlendir'} subtitle={r.name} />

      <div className="review-head">
        <FoodImage images={r.images} alt={r.name} className="review-head__img" />
        <div>
          <b>{r.name}</b>
          <small className="muted">{r.tagline}</small>
        </div>
      </div>

      <div className="card review-form">
        {CATS.map((c) => (
          <div className="review-form__row" key={c.key}>
            <div>
              <b>{c.label}</b>
              <small className="muted">{c.hint}</small>
            </div>
            <StarInput value={scores[c.key]} onChange={(v) => setScores((s) => ({ ...s, [c.key]: v }))} label={c.label} />
          </div>
        ))}
        <label className="field-label" htmlFor="review-text">
          Yorumun <span className="muted">(isteğe bağlı)</span>
        </label>
        <textarea id="review-text" className="input textarea" maxLength={280} rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Porsiyon, fiyat, servis… neler dikkatini çekti?" />
        <small className="muted counter tnum">{text.length}/280</small>
      </div>

      <div className="notice notice--soft">
        <Icon name="shield" size={18} />
        <p>
          Her kullanıcı bir restoran için <b>tek değerlendirme</b> tutar; yeniden gönderirsen eskisinin yerine geçer, ortalamaya iki kez eklenmez. Bu prototipte
          değerlendirmeler yalnızca bu cihazda saklanır; gerçek kullanıcı doğrulaması ve ortak çevrimiçi yorum sistemi yoktur.
        </p>
      </div>

      <div className="btn-col">
        <button
          className="btn btn-primary btn-lg"
          disabled={!complete}
          onClick={() => {
            dispatch({ type: 'UPSERT_REVIEW', restaurantId: id, scores, text });
            toast(existing ? 'Değerlendirmen güncellendi' : 'Değerlendirmen kaydedildi');
            goBack(`/restaurant/${id}`);
          }}
        >
          {existing ? 'Değerlendirmeyi güncelle' : 'Değerlendirmeyi kaydet'}
        </button>
        {!complete ? <p className="help center">Kaydetmek için dört kategorinin hepsini puanla.</p> : null}
        {existing ? (
          <button
            className="btn btn-ghost btn-danger-text"
            onClick={async () => {
              if (await confirm({ title: 'Değerlendirmen silinsin mi?', text: 'Puanların ortalamadan çıkarılır.', confirmLabel: 'Sil', danger: true })) {
                dispatch({ type: 'DELETE_REVIEW', restaurantId: id });
                toast('Değerlendirmen silindi');
                goBack(`/restaurant/${id}`);
              }
            }}
          >
            <Icon name="trash" size={18} />
            Değerlendirmemi sil
          </button>
        ) : null}
      </div>
    </div>
  );
}
