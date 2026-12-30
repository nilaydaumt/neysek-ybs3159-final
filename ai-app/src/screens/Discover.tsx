import { CartButton } from '../features/cart/CartButton';
import { useMemo, useState } from 'react';
import { useRouteState } from '../state/router';
import { DishCard, RestaurantCard } from '../components/cards';
import { diversify } from '../data/images/registry';
import { DemoNote, EmptyState, TopBar } from '../components/common';
import { Icon } from '../components/Icon';
import { HScroll } from '../components/HScroll';
import { Sheet } from '../components/Sheet';
import { CUISINES, RESTAURANTS, cuisineLabel } from '../data/restaurants';
import type { CuisineId } from '../domain/types';
import { formatTL, TL } from '../lib/money';
import { isStudentFriendly } from '../lib/ranking';
import { budgetContext } from '../lib/recommend';
import { navigate } from '../state/router';
import { useApp } from '../state/store';
import { IS_DEMO } from '../config/mode';
import { RealVenues } from '../features/venues/RealVenues';
import { dishCost, worstCaseCost } from '../lib/cost';

/** 'daily' (M57.1): ana sayfadaki bütçe afişinden gelinir — GÜNLÜK bütçeye sığan yemekler. Diğer ekranlardaki öğün bütçesi hesabı değişmez. */
type FilterId = 'budget' | 'daily' | 'top' | 'student' | 'near' | 'economic';
const FILTERS: { id: FilterId; label: string }[] = [
  { id: 'budget', label: 'Bütçeme uygun' },
  { id: 'top', label: 'En yüksek puanlı' },
  { id: 'student', label: 'Öğrenci dostu' },
  { id: 'near', label: 'Yakınımdaki' },
  { id: 'economic', label: 'Ekonomik' },
];
const ECONOMIC_MAX = TL(90);
/** Gerçek modda puan/öğrenci dostu/yürüme süresi verisi olmadığından yalnız fiyat filtreleri */
const REAL_FILTERS: FilterId[] = ['budget', 'economic'];

const fold = (s: string) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');

export function Discover({ query }: { query: URLSearchParams }) {
  const { plan, dayExpenses, stats, state, summary } = useApp();
  // Aşama 7.2.6: sekme, filtre ve arama metni ekran belleğinde → detaydan geri dönünce korunur
  const [tab, setTab] = useRouteState<'restaurants' | 'dishes'>('tab', query.get('tab') === 'dishes' ? 'dishes' : 'restaurants');
  const initialF = (query.get('f') ?? '').split(',').filter(Boolean) as FilterId[];
  const [filters, setFilters] = useRouteState<FilterId[]>('filters', initialF);
  const [cuisines, setCuisines] = useRouteState<CuisineId[]>('cuisines', []);
  const [q, setQ] = useRouteState('q', '');
  const [sheet, setSheet] = useState(false);
  const [draft, setDraft] = useState<CuisineId[]>([]);
  const ctx = budgetContext(plan, dayExpenses);
  const has = (f: FilterId) => filters.includes(f);
  // M57.1 · Günlük bütçe sınırı ve o anki kullanılabilir bakiye (gün içinde kalan)
  const daily = plan.budget;
  const balance = Math.max(0, summary.remaining);
  const toggle = (f: FilterId) => setFilters((l) => (l.includes(f) ? l.filter((x) => x !== f) : [...l, f]));

  const restaurants = useMemo(() => {
    const term = fold(q.trim());
    let list = RESTAURANTS.filter((r) => {
      const s = stats.get(r.id);
      const mains = r.dishes.filter((d) => d.isMain);
      if (term && !fold(r.name + ' ' + r.tagline + ' ' + r.dishes.map((d) => d.name).join(' ')).includes(term)) return false;
      if (has('budget') && !mains.some((d) => worstCaseCost(d) <= ctx.limit)) return false;
      if (has('student') && !isStudentFriendly(r, s)) return false;
      if (has('economic') && !mains.some((d) => worstCaseCost(d) <= ECONOMIC_MAX)) return false;
      if (cuisines.length && !cuisines.some((c) => r.cuisines.includes(c) || r.dishes.some((d) => d.tags.includes(c)))) return false;
      return true;
    });
    list = [...list].sort((a, b) => {
      if (has('near')) return a.sampleWalkMin - b.sampleWalkMin;
      if (has('top')) return (stats.get(b.id)?.avg.overall ?? 0) - (stats.get(a.id)?.avg.overall ?? 0);
      return (stats.get(b.id)?.score ?? 0) - (stats.get(a.id)?.score ?? 0);
    });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, filters, cuisines, stats, ctx.limit]);

  const dishes = useMemo(() => {
    const term = fold(q.trim());
    const list = RESTAURANTS.flatMap((r) =>
      r.dishes
        .filter((d) => d.isMain || (d.tags.includes('cafe') && (cuisines.includes('cafe') || term !== '')))
        .filter((d) => {
          if (term && !fold(d.name + ' ' + r.name + ' ' + d.desc).includes(term)) return false;
          if (has('budget') && worstCaseCost(d) > ctx.limit) return false;
          if (has('daily') && worstCaseCost(d) > daily) return false;
          if (has('student') && !isStudentFriendly(r, stats.get(r.id))) return false;
          if (has('economic') && worstCaseCost(d) > ECONOMIC_MAX) return false;
          if (cuisines.length && !cuisines.some((c) => d.tags.includes(c))) return false;
          if (d.contains.some((a) => state.prefs.avoid.includes(a))) return false;
          return true;
        })
        .map((d) => ({ d, r })),
    );
    return list.sort((a, b) => {
      if (has('near')) return a.r.sampleWalkMin - b.r.sampleWalkMin || dishCost(a.d) - dishCost(b.d);
      if (has('top')) return (stats.get(b.r.id)?.avg.overall ?? 0) - (stats.get(a.r.id)?.avg.overall ?? 0);
      if (has('economic') || has('budget') || has('daily')) return dishCost(a.d) - dishCost(b.d);
      return (stats.get(b.r.id)?.score ?? 0) - (stats.get(a.r.id)?.score ?? 0);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, filters, cuisines, stats, ctx.limit, daily, state.prefs.avoid]);

  const count = tab === 'restaurants' ? restaurants.length : dishes.length;
  // M40.1: ≈ / P işaretlerinin anlamı listede satır olarak değil, filtrelerin sonundaki küçük bilgi düğmesinin altında durur
  const marks = { est: tab === 'dishes' && dishes.some(({ d }) => d.estimated), del: tab === 'dishes' && dishes.some(({ d }) => d.priceKind === 'delivery') };
  const [legend, setLegend] = useState(false);
  // Gerçek veri modu: Restoranlar sekmesi YALNIZ gerçek (OSM) işletmeleri gösterir; demo restoranlarla karışmaz.
  const real = !IS_DEMO && tab === 'restaurants';

  return (
    <div className="screen screen-in">
      <TopBar title="Keşfet" subtitle="Bütçene uygun yemek ve restoranlar" right={<CartButton />} />

      <label className="search">
        <Icon name="search" size={20} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Restoran ya da yemek ara" aria-label="Ara" />
        {q ? (
          <button className="icon-btn icon-btn--soft" onClick={() => setQ('')} aria-label="Aramayı temizle">
            <Icon name="close" size={18} />
          </button>
        ) : null}
      </label>

      <div className="segmented dx-tabs" role="tablist" data-tab={tab}>
        <span className="dx-tabs__thumb" aria-hidden />
        <button role="tab" aria-selected={tab === 'restaurants'} className={tab === 'restaurants' ? 'is-on' : ''} onClick={() => setTab('restaurants')}>
          Restoranlar
        </button>
        <button role="tab" aria-selected={tab === 'dishes'} className={tab === 'dishes' ? 'is-on' : ''} onClick={() => setTab('dishes')}>
          Yemekler
        </button>
      </div>

      {real ? (
        <div className="stack">
          <RealVenues q={q} />
        </div>
      ) : null}

      {real ? null : (
      <>
      <HScroll wrapClassName="dx-chips-wrap" className="dx-chips" label="Filtreler">
        {FILTERS.filter((f) => IS_DEMO || REAL_FILTERS.includes(f.id)).map((f) => (
          <button key={f.id} type="button" className={'dx-chip' + (has(f.id) ? ' is-on' : '')} aria-pressed={has(f.id)} onClick={() => toggle(f.id)}>
            {f.label}
          </button>
        ))}
        <button
          type="button"
          className={'dx-chip' + (cuisines.length ? ' is-on' : '')}
          onClick={() => {
            setDraft(cuisines);
            setSheet(true);
          }}
        >
          <Icon name="sliders" size={16} />
          {cuisines.length ? `Yemek türü · ${cuisines.length}` : 'Yemek türü'}
          <Icon name="chevron-down" size={16} />
        </button>
        {marks.est ? (
          <button
            type="button"
            className={'dx-chip dx-chip--info' + (legend ? ' is-on' : '')}
            aria-expanded={legend}
            aria-controls="dx-legend"
            aria-label="Fiyat işaretleri ne anlama geliyor?"
            data-testid="fiyat-isaret-dugme"
            onClick={() => setLegend((v) => !v)}
          >
            <Icon name="info" size={17} />
            <span className="est-mark" aria-hidden="true">≈</span>
          </button>
        ) : null}
      </HScroll>

      {has('budget') ? (
        <p className="filter-note">
          <Icon name="wallet" size={16} />
          {ctx.limit > 0 ? `${ctx.sentence}: ${formatTL(ctx.limit)}` : 'Şu an için ayrılmış bütçe kalmadı.'}
        </p>
      ) : null}
      {has('daily') ? (
        <p className="filter-note" data-testid="gunluk-not">
          <Icon name="wallet" size={16} />
          <span>
            Günlük bütçene uygun yemekler: {formatTL(daily)}
            {balance < daily ? ` · Kullanılabilir bakiyen ${formatTL(balance)}; bunu aşan yemekler kartında belirtilir.` : ''}
          </span>
          <button className="link-btn" onClick={() => setFilters((l) => l.filter((x) => x !== 'daily'))}>
            Temizle
          </button>
        </p>
      ) : null}
      {has('near') ? (
        <p className="filter-note">
          <Icon name="pin" size={16} />
          Konumun kullanılmıyor. Yürüme süreleri doğrulanmamış örnek veridir.
        </p>
      ) : null}
      {cuisines.length ? (
        <p className="filter-note">
          <Icon name="sliders" size={16} />
          {cuisines.map(cuisineLabel).join(', ')}
          <button className="link-btn" onClick={() => setCuisines([])}>
            Temizle
          </button>
        </p>
      ) : null}

      {/* M40.1: "148 sonuç · doğrulanmış ve tahmini fiyatlı menülerden" satırı kaldırıldı; kartlar filtrelerin hemen altında başlar.
          Sonuç sayısı yalnız ekran okuyucuya duyurulur. */}
      <p className="sr-only" role="status" data-testid="kesfet-sonuc-sayisi">
        {count} sonuç
      </p>
      {marks.est ? (
        <div className={'dx-legend' + (legend ? ' is-open' : '')} id="dx-legend" data-testid="fiyat-isaret-bilgi" hidden={!legend}>
          <p>
            <span className="est-mark" aria-hidden="true">≈</span> tahmini fiyat.
          </p>
        </div>
      ) : null}

      {count === 0 ? (
        <EmptyState
          icon="search"
          title="Sonuç bulunamadı"
          text="Filtreleri gevşetmeyi ya da planındaki öğün tutarlarını düzenlemeyi deneyebilirsin."
          action={
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setFilters([]);
                setCuisines([]);
                setQ('');
              }}
            >
              Filtreleri temizle
            </button>
          }
        />
      ) : tab === 'restaurants' ? (
        <div className="stack">
          {restaurants.map((r) => (
            <RestaurantCard key={r.id} r={r} />
          ))}
        </div>
      ) : (
        <>
        <div className="dish-grid">
          {(() => {
            // Aşama 7.0.1: art arda gelen kartlarda aynı temsili fotoğraf görünmesin
            const imgs = diversify(dishes.map(({ d }) => d.image));
            return dishes.map(({ d }, i) => (
              <DishCard key={d.id} d={imgs[i] === d.image ? d : { ...d, image: imgs[i] }} limit={has('daily') ? balance : ctx.limit > 0 ? ctx.limit : undefined} limitLabel={has('daily') ? 'Günlük bütçene uygun' : 'Bütçene uygun'} overWord={has('daily') ? 'Kalan bakiyeni' : undefined} wide />
            ));
          })()}
        </div>
        </>
      )}

      {/* M35: tekrarlanan bilgi kutusu kaldırıldı (tahmini fiyat listede ≈ işaretiyle ve tek satırlık notla belirtilir;
          ayrıntı Profil → Gizlilik ve güvenlik → "Veriler hakkında"). Yalnız geliştirici test modunda kısa bir not kalır. */}
      {IS_DEMO ? <DemoNote>Geliştirici test modu · restoran, fiyat ve puanlar temsilidir</DemoNote> : null}
      </>
      )}
      <button className="link-btn link-btn--center" onClick={() => navigate('/weekly')}>
        <Icon name="trophy" size={16} /> Haftanın Öğrenci Dostu nasıl seçiliyor?
      </button>

      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="Yemek türü"
        footer={
          <div className="btn-row">
            <button className="btn btn-secondary" onClick={() => setDraft([])}>
              Temizle
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                setCuisines(draft);
                setSheet(false);
              }}
            >
              Uygula
            </button>
          </div>
        }
      >
        <div className="chip-wrap">
          {CUISINES.map((c) => {
            const on = draft.includes(c.id);
            return (
              <button key={c.id} className={'chip' + (on ? ' is-on' : '')} aria-pressed={on} onClick={() => setDraft((l) => (on ? l.filter((x) => x !== c.id) : [...l, c.id]))}>
                {on ? <Icon name="check" size={16} /> : null}
                {c.label}
              </button>
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}
