/**
 * Ana sayfa (Aşama 7.2.2 · premium tasarım).
 * Sıra: logo + konum + profil → tarih ve karşılama → afişler (M36: "Bugün ne yesek?" + 3 afiş, yatay kaydırılır) → anlık arama → yemek türleri →
 * günlük bütçe → Haftanın Öğrenci Dostu → sıradaki öğün → bütçeye uygun öneriler → restoranlar → Yemek Asistanı.
 * Arama aynı ekranda çalışır (useSmartSearch, Aşama 7.1 motoru): yazınca/tür seçince sonuçlar burada görünür,
 * diğer bölümler geçici olarak gizlenir; temizleyince ana sayfa geri gelir. Bütçe hesapları değişmedi (store/budget).
 */
import { CartButton } from '../features/cart/CartButton';
import { GoogleRatingInline } from '../features/google/GoogleRating';
import { useFavoriteToggle } from '../features/favorites/useFavorites';
import { useEffect, useRef, useState } from 'react';
import { IS_DEMO, IS_PRESENTATION } from '../config/mode';
import { loadCatalog, useCatalogStatus } from '../features/catalog/loadCatalog';
import { DishCard, FavButton } from '../components/cards';
import { FoodImage, Logo, PriceMark, PriceNote } from '../components/common';
import { HScroll } from '../components/HScroll';
import { Icon } from '../components/Icon';
import { useUI } from '../components/ui';
import { RESTAURANTS } from '../data/restaurants';
import { imagePosition, imageSrc } from '../data/images/registry';
import { mealKindForHour, proposeReplan, type MealStatus } from '../lib/budget';
import type { MealKind } from '../domain/types';
import { formatLongDate } from '../lib/date';
import { formatTL, type Kurus } from '../lib/money';
import { clearDrafts } from '../lib/onboardingDraft';
import { mealPhotoKey } from '../lib/mealPhoto';
import { LocationLayer } from '../features/location/LocationLayer';
import { hadLegacyLocation, loadLocation, locationLabel } from '../features/location/locationStore';
import { IcDown, IcPin } from '../features/location/icons';
import { budgetContext, recommend } from '../lib/recommend';
import { EXAMPLE_PROMPTS } from '../lib/assistant';
import { navigate } from '../state/router';
import { useApp } from '../state/store';
import { ReviewBadge, SampleNote } from '../features/reviews/Reviews';
import { useReviewData, weeklyList } from '../features/reviews/data';
import { SearchBody, SearchBox, SearchFilterBar } from '../features/search/SearchScreen';
import { useSmartSearch, type SmartSearch } from '../features/search/useSmartSearch';
import { cachedIndex, loadSearchIndex, type LoadedIndex } from '../features/search/searchIndex';
import { availableKinds } from '../features/search/foodKinds';
import { representativeImage, venueSubtitle } from '../features/venues/format';
import { KindIcon } from './home/KindIcon';
import { HeroCarousel } from './home/HeroCarousel';
import { Mascot } from '../features/assistant/Mascot';

const DAY_ORDER: MealKind[] = ['breakfast', 'lunch', 'coffee', 'snack', 'custom', 'dinner'];
const isUpcoming = (k: MealKind) => k !== 'reserve' && DAY_ORDER.indexOf(k) >= DAY_ORDER.indexOf(mealKindForHour(new Date().getHours()));
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Rakam değişiminde kısa (220 ms) akıcı geçiş; hareket azaltmada anında */
function useTween(value: number, ms = 220): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reduced() || from.current === value) return void ((from.current = value), setShown(value));
    const a = from.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const v = Math.round(a + (value - a) * (1 - Math.pow(1 - k, 3)));
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value, ms]);
  return shown;
}

export function Home({ query = new URLSearchParams() }: { query?: URLSearchParams }) {
  const { state } = useApp();
  // Kayıtlı kullanıcıda görünen ad; ad yoksa (gerçek misafir) "Misafir"
  const name = state.session?.name?.trim() || 'Misafir';
  const greetName = name.toLocaleLowerCase('tr').replace(/(^|\s)(\S)/g, (_m, p: string, c: string) => p + c.toLocaleUpperCase('tr')) || 'Misafir';
  const [loc, setLoc] = useState(() => loadLocation());
  const [editLoc, setEditLoc] = useState(false);
  const locLabel = locationLabel(loc);
  useEffect(() => clearDrafts(), []); // başlangıç taslakları artık gerekmez
  const s = useSmartSearch('/home', query);
  const [filters, setFilters] = useState(s.filtersOn);
  const searching = !IS_DEMO && s.active;

  return (
    <div className={'hm screen-in' + (searching ? ' is-searching' : '')}>
      <svg className="hm__corner" viewBox="0 0 200 64" preserveAspectRatio="none" aria-hidden focusable="false">
        <path d="M0 0H200C168 8 128 14 90 26C56 37 26 52 0 64Z" />
      </svg>
      <header className="hm__top">
        <Logo variant="word" height={30} />
        <button type="button" className="hm-loc" aria-label={`Konum: ${locLabel}. Değiştir`} onClick={() => setEditLoc(true)}>
          <IcPin size={17} sw={2} />
          {/* M15: dar çipte ad kısaltılmasın diye "Mahallesi" eki gösterilmez (erişilebilir adda tam hâli okunur) */}
          <span>{locLabel.replace(/ Mahallesi$/, '')}</span>
          <IcDown />
        </button>
        <CartButton variant="home" />
        <button className="hm-avatar" onClick={() => navigate('/profile')} aria-label="Profil">
          {name.charAt(0).toLocaleUpperCase('tr')}
        </button>
      </header>

      {/* M15: eski sürümden kalan genel bölge/AVM seçimi artık geçerli değil → yeniden mahalle seçimi istenir */}
      {!loc && hadLegacyLocation() ? (
        <button type="button" className="hm-locnote" data-testid="mahalle-yeniden-sec" onClick={() => setEditLoc(true)}>
          Konum seçenekleri güncellendi · <b>mahalleni seç</b>
        </button>
      ) : null}
      {!searching ? (
        <section className="hm-greet">
          <p className="hm-greet__date">
            <Icon name="calendar" size={17} />
            {formatLongDate(new Date()).replace(/^(\d{1,2} [^\s,]+) ([^\s,]+)$/, '$1, $2')}
          </p>
          <p className="hm-greet__hello">
            Merhaba, {greetName} <span aria-hidden>👋</span>
          </p>
          {/* M36: onaylı afiş aynen korunur; yanına üç afiş daha eklendi (yatay kaydırılır) */}
          <HeroCarousel />
        </section>
      ) : null}

      {!IS_DEMO ? (
        <>
          <SearchBox
            s={s}
            className="hm-search"
            trailing={
              <button
                type="button"
                className={'hm-search__filter' + (filters || s.filtersOn ? ' is-on' : '')}
                aria-pressed={filters}
                aria-label="Filtreler"
                onClick={() => setFilters((f) => !f)}
              >
                <Icon name="sliders" size={20} />
              </button>
            }
          />
          {filters ? <SearchFilterBar s={s} tabs={searching} /> : null}
          <KindRail s={s} />
        </>
      ) : null}

      {searching ? (
        <div className="hm-results">
          <div className="hm-results__head">
            <p className="muted small">{s.q.trim() ? `“${s.q.trim()}” için sonuçlar` : 'Seçili kategoride sonuçlar'}</p>
            <button type="button" className="link-btn" onClick={s.resetAll}>
              Aramayı kapat
            </button>
          </div>
          <SearchBody s={s} />
        </div>
      ) : (
        <HomeSections />
      )}

      {editLoc ? (
        <LocationLayer
          mode="edit"
          onDone={(l) => {
            setLoc(l);
            setEditLoc(false);
          }}
          onBack={() => setEditLoc(false)}
        />
      ) : null}
    </div>
  );
}

/* ───────── Yemek türleri (yalnız katalogda bulunanlar) ───────── */
function KindRail({ s }: { s: SmartSearch }) {
  const kinds = s.data ? availableKinds(s.data.ix.items) : [];
  if (!s.data && s.loading)
    return (
      <div className="hm-kinds-wrap">
        <div className="hm-kinds" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="hm-kind hm-kind--skel" />
          ))}
        </div>
      </div>
    );
  if (!kinds.length) return null;
  // Ortak yatay kaydırma: parmak, fareyle sürükleme, klavye, oklar ve sürüklenebilir gösterge
  return (
    <HScroll wrapClassName="hm-kinds-wrap" className="hm-kinds" label="Yemek türleri" indicator>
      <button type="button" className={'hm-kind' + (!s.kind ? ' is-on' : '')} aria-pressed={!s.kind} onClick={() => s.setKind(null)}>
        <KindIcon id="all" />
        <span>Tümü</span>
      </button>
      {kinds.map((k) => (
        <button key={k.id} type="button" className={'hm-kind' + (s.kind === k.id ? ' is-on' : '')} aria-pressed={s.kind === k.id} onClick={() => s.setKind(s.kind === k.id ? null : k.id)}>
          <KindIcon id={k.id} />
          <span>{k.label}</span>
        </button>
      ))}
    </HScroll>
  );
}

/* ───────── Arama dışındaki bölümler ───────── */
function HomeSections() {
  const { state, plan, dayExpenses, summary: s, stats, overview } = useApp();
  const { openExpense, openReplan } = useUI();
  const catalog = useCatalogStatus();
  const ctx = budgetContext(plan, dayExpenses);
  // M55: tek merkezi kural (lib/recommend.ts). Öğle ve akşam aynı havuz; yalnız kahvaltı ayrı ele alınır.
  const mealKind = ctx.meal?.kind ?? null;
  const rec = recommend(RESTAURANTS, stats, state.prefs, ctx.limit, { max: 6, mealKind, favorites: state.favorites });
  const picks = rec.picks;
  // M55.1 · Uyarılı inceleme alanı yalnız kullanıcı kendi isteğiyle açarsa görünür; normal önerilerle karışmaz
  const hasAllergy = state.prefs.avoid.length > 0;
  const reviewList = hasAllergy ? rec.review.slice(0, 12) : [];
  // Kişisel öneri yok ama incelenebilecek yemek var: boş kutu göstermek yerine doğrudan o yemekler gösterilir
  const onlyAlt = picks.length === 0 && rec.blockedBy === 'allergen' && reviewList.length > 0;
  const tasteLike = state.prefs.avoid.filter((a) => a === 'spicy' || a === 'onion' || a === 'garlic');
  const proposal = proposeReplan(plan, dayExpenses);
  const showReplan = dayExpenses.length > 0 && proposal.needed;
  const next = s.meals.find((m) => ctx.meal?.id === m.id && isUpcoming(m.kind) && !m.closed);
  // Plana eklenmiş ama henüz yenmemiş yemekler: harcama sayılmaz, ayrı gösterilir
  // Tek doğruluk kaynağı (dayOverview): ek ürün dahil, harcamaya dönüşenler hariç — Planım ile birebir aynı
  const plannedItems = overview.plannedOpen;

  return (
    <>
      <BudgetCard budget={s.budget} spent={s.spent} remaining={s.remaining} planned={plannedItems} afterPlan={overview.afterPlan} plannedEst={(state.mealItems ?? []).some((i) => i.date === plan.date && i.status === 'planned' && i.estimated)} unallocated={s.unallocated} onAdd={() => openExpense({ mode: 'add' })} />
      {showReplan ? (
        <div className={'hm-alert' + (s.remaining < 0 ? ' is-over' : '')} role="status">
          <Icon name="refresh" size={18} />
          <p>{s.remaining < 0 ? `Bugünkü bütçeni ${formatTL(-s.remaining)} aştın. Kalan öğünlerini yeniden düzenleyelim.` : 'Harcamalarına göre kalan öğünlerin planı güncellenebilir.'}</p>
          <button className="link-btn" onClick={() => openReplan()}>
            İncele
          </button>
        </div>
      ) : null}

      {!IS_DEMO ? <WeeklyRail /> : null}

      {next ? <NextMealCard meal={next} /> : null}

      {onlyAlt ? null : (
        <>
      <SectionTitle
        icon="wallet"
        title="Bütçene uygun öneriler"
        sub={ctx.limit > 0 ? `${ctx.meal && ctx.meal.kind !== 'reserve' && ctx.meal.left > 0 ? `${ctx.meal.name} için ${formatTL(ctx.limit)}` : `${formatTL(ctx.limit)} ve altı`}` : 'Bu öğün için ayrılan tutar kalmadı'}
        action="Tümü"
        onAction={() => navigate('/discover?tab=dishes&f=budget')}
      />
      {catalog === 'loading' && picks.length === 0 ? (
        <div className="hm-rail" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="hm-skel-card" />
          ))}
        </div>
      ) : picks.length > 0 ? (
        <>
          <HScroll className="hm-rail hm-rail--dishes" role="list" label="Bütçene uygun öneriler">
            {picks.map((d) => (
              <div role="listitem" key={d.id}>
                <DishCard d={d} limit={ctx.limit} />
              </div>
            ))}
          </HScroll>
          {/* M21: önerilerde tahmini fiyat varsa tek kısa açıklama (kartlardaki ≈ işaretinin anlamı) */}
          <PriceNote est={picks.some((d) => d.estimated)} del={picks.some((d) => d.priceKind === 'delivery')} />
        </>
      ) : (
        /* M55: boş durumun GERÇEK nedeni yazılır; veri ya da süzgeç sorunu "bütçe yetmedi" gibi gösterilmez */
        ctx.limit <= 0 ? (
          <RecEmpty neden="tutar" icon="wallet" title="Bu öğünün payı doldu" text="Bu öğün için ayırdığın tutar kalmadı." primary={{ label: 'Planımı aç', icon: 'arrow-right', go: () => navigate('/plan') }} />
        ) : rec.funnel.mains === 0 ? (
          <RecEmpty
            neden="veri"
            icon="refresh"
            title={catalog === 'ready' ? 'Menüler boş görünüyor' : 'Menüler yüklenemedi'}
            text={catalog === 'ready' ? 'Menüler şu an boş görünüyor.' : 'Menülere şu an ulaşılamıyor. Bağlantını kontrol edip yeniden deneyebilirsin.'}
            primary={{ label: 'Yeniden dene', icon: 'refresh', go: () => void loadCatalog(), testid: 'oneri-yeniden' }}
          />
        ) : rec.blockedBy === 'allergen' ? (
          /* M57: buraya yalnız bütçeye uyan HER yemek belirtilen içerikle eşleşiyorsa gelinir (inceleme alanı da boş) */
          <RecEmpty
            neden="allergen"
            icon="shield"
            title="Bütçene uyan yemekler belirttiğin içeriklerle eşleşiyor"
            text={tasteLike.length ? `${tasteLike.map((a) => (a === 'spicy' ? 'Acıyı' : a === 'onion' ? 'Soğanı' : 'Sarımsağı')).join(', ')} yalnızca sevmiyorsan tercihlerinde “Sevmediklerim”e alabilirsin.` : 'Tercihlerini gözden geçirebilir ya da tüm yemeklere uyarılarıyla bakabilirsin.'}
            primary={{ label: 'Tercihlerimi düzenle', icon: 'sliders', go: () => navigate('/settings/prefs') }}
            secondary={{ label: 'Tüm yemekleri gör', go: () => navigate('/discover?tab=dishes&f=budget') }}
          />
        ) : rec.blockedBy === 'meal' ? (
          <RecEmpty
            neden="meal"
            icon="sunrise"
            title="Kahvaltılık seçenek bulunamadı"
            text={`${formatTL(ctx.limit)} ile kahvaltıya uygun bir seçenek bulamadık. Bütçene uyan ${rec.funnel.afterAllergen} yemek daha var.`}
            primary={{ label: 'Tüm yemekleri gör', icon: 'arrow-right', go: () => navigate('/discover?tab=dishes&f=budget') }}
          />
        ) : (
          <RecEmpty
            neden={rec.blockedBy ?? 'veri'}
            icon="wallet"
            title="Bu tutara uygun yemek yok"
            text={`Menülerde ${formatTL(ctx.limit)} ve altında yemek yok.`}
            primary={{ label: 'Planımı aç', icon: 'arrow-right', go: () => navigate('/plan') }}
          />
        )
      )}
        </>
      )}

      {/* M57 · İçeriği doğrulanmamış ama bilinen/olası eşleşmesi OLMAYAN yemekler: ek işlem gerekmeden, kişisel önerilerden AYRI bir başlık altında.
          Bilinen ya da olası eşleşmesi olan yemekler burada da yer almaz. Hiçbir kart "güvenli" diye sunulmaz; uyarı her kartın üzerindedir ("İçeriği doğrula"); ayrıca açıklama satırı yoktur (kullanıcı isteği). */}
      {reviewList.length && catalog !== 'loading' ? (
        <section className="hm-alt" data-testid="inceleme-alani" aria-label="Bütçene uygun diğer yemekler">
          <SectionTitle
            icon="wallet"
            title="Bütçene uygun diğer yemekler"
            sub={`${ctx.meal && ctx.meal.kind !== 'reserve' && ctx.meal.left > 0 ? `${ctx.meal.name} için ${formatTL(ctx.limit)}` : `${formatTL(ctx.limit)} ve altı`}`}
            action={onlyAlt ? 'Tümü' : undefined}
            onAction={onlyAlt ? () => navigate('/discover?tab=dishes&f=budget') : undefined}
          />
          <HScroll className="hm-rail hm-rail--dishes" role="list" label="Bütçene uygun diğer yemekler">
            {reviewList.map((d) => (
              <div role="listitem" key={d.id}>
                <DishCard d={d} limit={ctx.limit} />
              </div>
            ))}
          </HScroll>
        </section>
      ) : null}

      {!IS_DEMO ? <VenueRail /> : null}

      <section className="hm-assist" aria-label="Yemek Asistanı">
        <div className="hm-assist__head">
          {/* M34: hazır "parıltı" ikonu yerine NEYSEK maskotu (süsleme; durağan bekleme hâli) */}
          <span className="hm-assist__mascot" aria-hidden>
            <Mascot state="idle" className="hm-assist__mc" decorative />
          </span>
          <div>
            <h2>Kararsız mı kaldın?</h2>
            <p>Yemek Asistanı bütçene ve tercihlerine göre seçenek önerir.</p>
          </div>
        </div>
        <button className="hm-assist__prompt" onClick={() => navigate(`/assistant?q=${encodeURIComponent(EXAMPLE_PROMPTS[1])}`)}>
          <span>“{EXAMPLE_PROMPTS[1]}”</span>
          <Icon name="send" size={16} />
        </button>
        <button className="hm-btn hm-btn--orange hm-btn--block" onClick={() => navigate('/assistant')}>
          Yemek Asistanı’na sor
          <Icon name="chevron-right" size={18} />
        </button>
      </section>

      {/* M35: "Veriler hakkında" kutusu kaldırıldı. Açıklamanın tamamı Profil → Gizlilik ve güvenlik → "Veriler hakkında" bölümündedir;
          burada yalnız oraya götüren küçük bir bağlantı kalır (sunum sürümünde örnek veri kullanıldığı kısa bir ibareyle belirtilir). */}
      <button type="button" className="hm-datanote" data-testid="veri-notu" onClick={() => navigate('/settings/privacy?b=veriler')}>
        <Icon name="info" size={14} />
        <span>{IS_DEMO ? 'Örnek verilerle çalışır' : IS_PRESENTATION ? 'Sunum sürümü · puan ve yorumlar örnektir' : 'Fiyatlar ve puanlar hakkında'}</span>
      </button>
    </>
  );
}

type RecEmptyAction = { label: string; go: () => void; icon?: 'arrow-right' | 'refresh' | 'sliders'; testid?: string };

/** "Bütçene uygun öneriler" boş durumu: simge + başlık + açıklama + tek ana eylem (isteğe bağlı ikincil bağlantı) */
function RecEmpty({ neden, icon, title, text, primary, secondary }: { neden: string; icon: 'wallet' | 'refresh' | 'shield' | 'sunrise'; title: string; text: string; primary: RecEmptyAction; secondary?: RecEmptyAction }) {
  return (
    <div className="hm-empty hm-empty--rec" data-testid="oneri-bos" data-neden={neden}>
      <span className="hm-empty__ico" aria-hidden="true">
        <Icon name={icon} size={20} />
      </span>
      <div className="hm-empty__txt">
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
      <div className="hm-empty__row">
        <button type="button" className="hm-empty__cta" onClick={primary.go} data-testid={primary.testid}>
          {primary.icon && primary.icon !== 'arrow-right' ? <Icon name={primary.icon} size={17} /> : null}
          {primary.label}
          {primary.icon === 'arrow-right' ? <Icon name="arrow-right" size={17} /> : null}
        </button>
        {secondary ? (
          <button type="button" className="hm-empty__link" onClick={secondary.go}>
            {secondary.label}
            <Icon name="chevron-right" size={16} />
          </button>
        ) : null}
      </div>
    </div>
  );
}

function SectionTitle({ icon, title, sub, action, onAction }: { icon: 'wallet' | 'compass' | 'meal'; title: string; sub?: string; action?: string; onAction?: () => void }) {
  return (
    <div className="hm-sec">
      <div className="hm-sec__txt">
        <h2>
          <Icon name={icon} size={20} />
          {title}
        </h2>
        {sub ? <p>{sub}</p> : null}
      </div>
      {action && onAction ? (
        <button type="button" className="hm-sec__link" onClick={onAction}>
          {action}
          <Icon name="chevron-right" size={16} />
        </button>
      ) : null}
    </div>
  );
}

/* ───────── Günlük bütçe (kompakt) ───────── */
function BudgetCard({ budget, spent, remaining, planned, afterPlan, plannedEst, unallocated, onAdd }: { budget: Kurus; spent: Kurus; remaining: Kurus; planned: Kurus; afterPlan: Kurus; plannedEst: boolean; unallocated: Kurus; onAdd: () => void }) {
  const over = remaining < 0;
  const shownRemain = useTween(remaining);
  const shownSpent = useTween(spent);
  // Halka: günlük bütçenin kalan yüzdesi (aşımda dolu, uyarı renginde)
  const pct = budget > 0 ? Math.max(0, Math.min(100, Math.round((remaining / budget) * 100))) : 0;
  const R = 29;
  const C = 2 * Math.PI * R;
  return (
    <section className={'hm-budget' + (over ? ' is-over' : '')} aria-label="Günlük bütçe">
      <div className="hm-budget__top">
        <div className="hm-budget__main">
          <span className="hm-budget__label">{over ? 'Bütçe aşıldı' : 'Kalan bütçen'}</span>
          <b className="hm-budget__value tnum" aria-live="polite">
            {over ? '−' : ''}
            {formatTL(Math.abs(shownRemain))}
          </b>
          <span className="hm-budget__of tnum">Günlük bütçe {formatTL(budget)}</span>
        </div>
        <div className="hm-ring" role="img" aria-label={over ? `Bütçe ${formatTL(-remaining)} aşıldı` : `Günlük bütçenin yüzde ${pct}'i kaldı`}>
          <svg viewBox="0 0 70 70" width="70" height="70" aria-hidden>
            <circle cx="35" cy="35" r={R} className="hm-ring__track" />
            <circle
              cx="35"
              cy="35"
              r={R}
              className="hm-ring__val"
              strokeDasharray={`${over ? C : (C * pct) / 100} ${C}`}
              transform="rotate(-90 35 35)"
            />
          </svg>
          <span className="hm-ring__txt">
            <b className="tnum">{over ? '!' : `%${pct}`}</b>
            <small>{over ? 'aşım' : 'kalan'}</small>
          </span>
        </div>
      </div>
      <dl className="hm-budget__stats">
        <div>
          <dt>Harcanan</dt>
          <dd className="tnum">{formatTL(shownSpent)}</dd>
        </div>
        <div>
          <dt>Plandaki yemekler</dt>
          <dd className="tnum">
            {planned > 0 && plannedEst ? '≈ ' : ''}
            {formatTL(planned)}
          </dd>
        </div>
        {unallocated > 0 ? (
          <div>
            <dt>Dağıtılmamış</dt>
            <dd className="tnum">{formatTL(unallocated)}</dd>
          </div>
        ) : null}
      </dl>
      {/* M56: plan gerçek harcama DEĞİLDİR (kalan bütçe değişmez); ama planın bütçeyi aşacağı ya da ne bırakacağı burada görünür */}
      {planned > 0 ? (
        afterPlan < 0 ? (
          <p className="hm-budget__plan hm-budget__plan--asim" data-testid="butce-plan" data-durum="asim" role="status">
            <Icon name="info" size={15} />
            <span className="tnum">
              {remaining < 0 ? 'Plandaki yemeklerle aşım ' : 'Planın bütçeni '}
              {plannedEst ? '≈ ' : ''}
              {formatTL(-afterPlan)}
              {remaining < 0 ? ' olur.' : ' aşıyor.'}
            </span>
          </p>
        ) : (
          <p className="hm-budget__plan" data-testid="butce-plan" data-durum="uygun">
            <Icon name="check" size={15} strokeWidth={2.4} />
            <span className="tnum">
              Plan sonrası kalan {plannedEst ? '≈ ' : ''}
              {formatTL(afterPlan)}
            </span>
          </p>
        )
      ) : null}
      <div className="hm-budget__actions">
        <button className="hm-btn hm-btn--orange" onClick={onAdd}>
          <Icon name="plus" size={20} />
          Harcama ekle
        </button>
        <button className="hm-btn hm-btn--ghost" onClick={() => navigate('/plan')}>
          <Icon name="calendar" size={19} />
          Planım
        </button>
      </div>
    </section>
  );
}

/* ───────── M37 · Haftanın Öğrenci Dostu Lezzetleri (ilk 5; sıralama algoritması aynen) ─────────
 * Tek kazanan kartı, en yüksek öğrenci dostu puanına sahip EN FAZLA BEŞ restoranın yatay kaydırılan hızlı erişim alanına dönüştü.
 *  - Sıra sunucudan/sunum katmanından gelir (lib/weekly.ts › weeklyRanking + weeklyTop): yalnız eşiği geçen şubeler,
 *    skor ↓ · değerlendirme sayısı ↓ · kimlik ↑. Arşivli/pasif şube listeye girmez.
 *  - Gerçek değerlendirmeyle oluşan liste varsa YALNIZ o gösterilir. Yoksa örnek puanlı liste ayrı olarak gösterilir ve bölüm
 *    başlığında küçük bir ibareyle belirtilir (kartlarda "örnek kazanan" kutucuğu yok). İkisi tek listede birleşmez.
 *  - Hiç sonuç yoksa hiçbir restoran öne çıkarılmaz: boş durum kartı.
 *  - Yalnız elle kaydırılır (otomatik geçiş yok). */
function WeeklyRail() {
  const { weekly, weeklyStatus } = useReviewData();
  const { rows, sample } = weeklyList(weekly);
  const demo = IS_PRESENTATION || sample;
  return (
    <section className="hm-wk" aria-label="Haftanın Öğrenci Dostu Lezzetleri" data-testid="haftalik">
      <div className="hm-wk__head">
        <h2>
          <Icon name="trophy" size={18} />
          <span>Haftanın Öğrenci Dostu Lezzetleri</span>
        </h2>
        {rows.length && demo ? (
          <span className="hm-wk__demo" data-testid="haftalik-demo" title={IS_PRESENTATION ? 'Sunum sürümü: puanlar örnek değerlendirmelerle hesaplanır' : 'Bu hafta yeterli gerçek değerlendirme yok; sıralama örnek puanlarla hesaplandı'}>
            {IS_PRESENTATION ? 'Örnek veriler' : 'Örnek puanlar'}
          </span>
        ) : null}
      </div>
      {rows.length ? (
        <HScroll className={'hm-wk__rail' + (rows.length === 1 ? ' is-single' : '')} role="list" label="Haftanın öğrenci dostu restoranları" arrows>
          {rows.map((w, i) => {
            const cover = w.cover?.kind === 'library' ? w.cover.key : undefined;
            const img = cover ? imageSrc(cover) : undefined;
            const score = w.score.toFixed(1).replace('.', ',');
            return (
              <div role="listitem" key={w.branchId} className="hm-wk__item">
                <button
                  type="button"
                  className="hm-weekly"
                  data-rank={i + 1}
                  onClick={() => navigate('/venue/' + encodeURIComponent(w.branchId))}
                  aria-label={`${i + 1}. sıra: ${w.name}. Öğrenci dostu puanı ${score}${demo ? ' (örnek puan)' : `, ${w.count} değerlendirme`}. Restoranı aç`}
                >
                  <span className="hm-weekly__txt">
                    <span className="hm-weekly__eyebrow">
                      <span className="hm-weekly__rank tnum">{i + 1}</span>
                      {i + 1}. sıra
                    </span>
                    <b className="hm-weekly__title">{w.name}</b>
                    <span className="hm-weekly__meta">
                      <span className="hm-weekly__score tnum">★ {score}</span>
                      <span className="hm-weekly__count">{demo ? 'öğrenci dostu puanı' : `${w.count} değerlendirme`}</span>
                    </span>
                  </span>
                  <span className={'hm-weekly__media' + (img ? '' : ' is-empty')} aria-hidden>
                    <span className="hm-weekly__panel">
                      {img ? <img src={img} alt="" width={160} height={120} decoding="async" draggable={false} style={{ objectPosition: imagePosition(cover) }} /> : <WeeklyArt />}
                    </span>
                  </span>
                  <span className="hm-weekly__go" aria-hidden>
                    <Icon name="chevron-right" size={20} />
                  </span>
                </button>
              </div>
            );
          })}
        </HScroll>
      ) : (
        /* Boş durum: hiçbir restoran kazanan gibi gösterilmez (fotoğraf yok, yalnız çizim) */
        <button type="button" className="hm-weekly hm-weekly--empty" data-testid="haftalik-bos" onClick={() => navigate('/weekly')} aria-label="Haftanın Öğrenci Dostu nasıl seçilir">
          <span className="hm-weekly__txt">
            <b className="hm-weekly__title">{weeklyStatus === 'error' ? 'Şu an yüklenemedi' : weeklyStatus === 'ready' ? 'Bu hafta henüz sıralama yok' : 'Yükleniyor…'}</b>
            <span className="hm-weekly__meta">{weeklyStatus === 'ready' ? 'Yeterli değerlendirme toplandığında burada görünür. Nasıl seçildiğini gör' : weeklyStatus === 'error' ? 'Biraz sonra yeniden dene' : ''}</span>
          </span>
          <span className="hm-weekly__media is-empty" aria-hidden>
            <span className="hm-weekly__panel">
              <WeeklyArt />
            </span>
          </span>
          <span className="hm-weekly__go" aria-hidden>
            <Icon name="chevron-right" size={20} />
          </span>
        </button>
      )}
    </section>
  );
}

/** Kupa çizimi: kapak görseli olmayan kartta ve boş durumda (işlevsel simge; M34 kapsamı dışında, değişmedi) */
function WeeklyArt() {
  return (
    <svg className="hm-weekly__art" viewBox="10 8 120 112" preserveAspectRatio="xMidYMid meet" focusable="false">
      <circle cx="66" cy="56" r="42" fill="none" stroke="#F7F4EC" strokeOpacity=".16" strokeWidth="1.5" />
      <circle cx="66" cy="56" r="30" fill="#F7F4EC" fillOpacity=".07" />
      <g fill="#E99A45" stroke="#E99A45" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M54 38h24v13a12 12 0 0 1-24 0V38Z" />
        <path d="M54 43h-7v2a8 8 0 0 0 7 8M78 43h7v2a8 8 0 0 1-7 8M66 63v7" fill="none" />
        <path d="M57 76c0-3.5 4-6 9-6s9 2.5 9 6Z" />
      </g>
      <path d="m66 42 1.7 3.4 3.7.5-2.7 2.6.6 3.7-3.3-1.7-3.3 1.7.6-3.7-2.7-2.6 3.7-.5L66 42Z" fill="#F7F4EC" />
    </svg>
  );
}

/* ───────── Sıradaki öğün ───────── */
function NextMealCard({ meal }: { meal: MealStatus }) {
  const { state, dayExpenses } = useApp();
  const item = (state.mealItems ?? []).find((i) => i.mealId === meal.id && i.status === 'planned');
  const photo = item?.dishId ?? mealPhotoKey(meal, dayExpenses);
  const amount = formatTL(item ? item.price : meal.planned);
  return (
    <section className="hm-next">
      <SectionTitle icon="meal" title="Sıradaki öğünün" action="Planı gör" onAction={() => navigate('/plan')} />
      <button type="button" className="hm-next__card" onClick={() => navigate('/plan')} aria-label={`Sıradaki öğün: ${meal.name}, ${item ? item.dishName : 'planlanan bütçe'} ${amount}`}>
        <span className="hm-next__media">
          {photo && imageSrc(photo) ? <img src={imageSrc(photo)} alt="" style={{ objectPosition: imagePosition(photo) }} /> : <Icon name="meal" size={28} />}
        </span>
        <span className="hm-next__txt">
          <span className="hm-chip">{meal.name}</span>
          <b>{item ? item.dishName : meal.kind === 'reserve' ? 'Yedek bütçe' : 'Planlanan bütçe'}</b>
          <span className="tnum hm-next__price">
            <PriceMark est={item?.estimated} kind={item?.priceKind} />
            {amount}
          </span>
        </span>
        <span className="hm-next__go" aria-hidden>
          <Icon name="chevron-right" size={20} />
        </span>
      </button>
    </section>
  );
}

/* ───────── Restoranları keşfet (doğrulanmış şubeler; arama diziniyle aynı veri) ───────── */
function VenueRail() {
  const s = useSmartSearchData();
  const favs = useFavoriteToggle();
  const venues = s ? [...s.venues.values()].sort((a, b) => Number(!!b.hasMenu) - Number(!!a.hasMenu) || a.name.localeCompare(b.name, 'tr')).slice(0, 10) : [];
  return (
    <>
      <SectionTitle icon="compass" title="Restoranları keşfet" action="Tümünü gör" onAction={() => navigate('/discover')} />
      {/* M44: kartlardaki tekrarlanan "Örnek" kutucukları yerine bölüm düzeyinde tek not */}
      <SampleNote items={venues.map((v) => ({ id: v.id }))} />
      {!s ? (
        <div className="hm-rail" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="hm-skel-card hm-skel-card--wide" />
          ))}
        </div>
      ) : (
        <HScroll className="hm-rail hm-rail--venues" role="list" label="Restoranlar">
          {venues.map((v) => {
            const fav = favs.isVenueFav(v.id);
            const open = () => navigate(`/venue/${encodeURIComponent(v.id)}`);
            return (
              <article key={v.id} role="listitem" className="hm-venue" tabIndex={0} onClick={open} onKeyDown={(e) => e.key === 'Enter' && open()}>
                <div className="hm-venue__media">
                  <FoodImage images={[representativeImage(v)]} alt={v.name} className="hm-venue__img" />
                  <FavButton floating on={fav} onToggle={() => favs.toggleVenue(v.id, v.name)} label={v.name} />
                </div>
                <div className="hm-venue__body">
                  <h3>{v.name}</h3>
                  <ReviewBadge quiet branchId={v.id} />
                  <GoogleRatingInline venueId={v.id} />
                  <p className="muted small">{venueSubtitle(v)}</p>
                </div>
              </article>
            );
          })}
        </HScroll>
      )}
    </>
  );
}

function useSmartSearchData(): LoadedIndex | null {
  const [d, setD] = useState<LoadedIndex | null>(() => cachedIndex());
  useEffect(() => {
    if (!d) loadSearchIndex().then(setD).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return d;
}
