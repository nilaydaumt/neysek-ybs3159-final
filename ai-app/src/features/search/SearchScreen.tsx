/**
 * Akıllı arama ekranı (Aşama 7.1) ve paylaşılan arama parçaları (Aşama 7.2.2).
 * Ana sayfa artık aramayı kendi içinde gösterir (SearchBox + SearchFilterBar + SearchBody, useSmartSearch kancası);
 * #/search ekranı eski bağlantılar ve Keşfet için aynı parçalarla çalışmaya devam eder.
 * - Yalnız gerçek katalog: sonuç uydurulmaz; fiyatı doğrulanmamış ürün fiyat/bütçe filtrelerine girmez.
 */
import { HScroll } from '../../components/HScroll';
import type { ReactNode } from 'react';
import { EmptyState, FoodImage, PriceMark, PriceNote as PriceKindNote, TopBar } from '../../components/common';
import { Icon } from '../../components/Icon';
import { diversify, resolveDishImage } from '../../data/images/registry';
import { formatTL } from '../../lib/money';
import { type ItemHit, type SearchResult } from '../../lib/search';
import { navigate } from '../../state/router';
import { VenueCard } from '../venues/RealVenues';
import { SampleNote } from '../reviews/Reviews';
import { SEARCH_CATS, SEARCH_PRICES, useSmartSearch, type SmartSearch } from './useSmartSearch';

const SUGGEST = ['Burger', 'Pizza', 'Tavuk', 'Döner', 'Kahvaltı', 'Palas Kahve', 'Türk kahvesi', '150 TL altı', 'Uygun fiyatlı yemekler'];

export function SearchScreen({ query }: { query: URLSearchParams }) {
  const s = useSmartSearch('/search', query);
  return (
    <div className="screen screen-in search-screen">
      <TopBar back backTo="/home" title="Ara" />
      <SearchBox s={s} sticky />
      <SearchFilterBar s={s} />
      <SearchBody s={s} />
    </div>
  );
}

/** Doğrudan yazılabilen arama kutusu (dokununca klavye açılır) */
export function SearchBox({ s, sticky, className, trailing, onFocus }: { s: SmartSearch; sticky?: boolean; className?: string; trailing?: ReactNode; onFocus?: () => void }) {
  return (
    <form
      className={'search' + (sticky ? ' search--sticky' : '') + (className ? ' ' + className : '')}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        s.submit();
        s.input.current?.blur(); // mobil klavyeyi kapat, sonuçlar görünsün
      }}
    >
      <Icon name="search" size={20} />
      <input
        ref={s.input}
        type="search"
        enterKeyHint="search"
        inputMode="search"
        value={s.text}
        onChange={(e) => s.setText(e.target.value)}
        onFocus={onFocus}
        placeholder="Restoran, yemek veya mutfak ara"
        aria-label="Restoran, yemek veya mutfak ara"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        maxLength={80}
      />
      {s.text ? (
        <button type="button" className="search__clear" onClick={() => s.clear()} aria-label="Aramayı temizle">
          <Icon name="close" size={16} strokeWidth={2.2} />
        </button>
      ) : null}
      {trailing}
    </form>
  );
}

/** Sonuç türü sekmeleri ve filtre çipleri */
export function SearchFilterBar({ s, tabs = true }: { s: SmartSearch; tabs?: boolean }) {
  return (
    <>
      {tabs ? (
        <div className="segmented" role="tablist" aria-label="Sonuç türü">
          {(
            [
              ['all', 'Tümü'],
              ['venues', 'Restoranlar'],
              ['items', 'Ürünler'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={s.tab === id} className={s.tab === id ? 'is-on' : ''} onClick={() => s.setTab(id)}>
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {/* Aşama 7.2.6: Keşfet ile aynı çip tasarımı ve ortak yatay kaydırma (fareyle sürükleme, klavye, yanlış tıklama koruması) */}
      <HScroll wrapClassName="sx-chips-wrap" className="dx-chips" label="Filtreler">
        {SEARCH_CATS.map((c) => (
          <button key={c.id} type="button" className={'dx-chip' + (s.cat === c.id ? ' is-on' : '')} aria-pressed={s.cat === c.id} onClick={() => s.setCat(s.cat === c.id ? null : c.id)}>
            {s.cat === c.id ? <Icon name="check" size={16} /> : null}
            {c.label}
          </button>
        ))}
        {SEARCH_PRICES.map((x) => (
          <button key={x.id} type="button" className={'dx-chip' + (s.price === x.id ? ' is-on' : '')} aria-pressed={s.price === x.id} onClick={() => s.setPrice(s.price === x.id ? null : x.id)}>
            {s.price === x.id ? <Icon name="check" size={16} /> : null}
            {x.label}
          </button>
        ))}
        <button type="button" className={'dx-chip' + (s.price === 'budget' ? ' is-on' : '')} aria-pressed={s.price === 'budget'} onClick={() => s.setPrice(s.price === 'budget' ? null : 'budget')}>
          {s.price === 'budget' ? <Icon name="check" size={16} /> : <Icon name="wallet" size={16} />}
          Bütçeme uygun
        </button>
        <button type="button" className={'dx-chip' + (s.cheap ? ' is-on' : '')} aria-pressed={s.cheap} onClick={() => s.setCheap(!s.cheap)}>
          {s.cheap ? <Icon name="check" size={16} /> : null}
          En ucuz önce
        </button>
      </HScroll>
    </>
  );
}

/** Yükleniyor / hata / öneriler / sonuçlar */
export function SearchBody({ s, start }: { s: SmartSearch; start?: ReactNode }) {
  const { result, data, tab } = s;
  const venues = result?.venues ?? [];
  const items = result?.items ?? [];
  const showVenues = tab !== 'items';
  const showItems = tab !== 'venues';
  const none = result && !venues.length && !items.length;
  if (s.loading && !data)
    return (
      <div className="stack" aria-busy="true" aria-live="polite">
        <p className="result-count muted small">Menüler yükleniyor…</p>
        {[0, 1, 2].map((i) => (
          <div key={i} className="search-skel" />
        ))}
      </div>
    );
  if (s.err && !data)
    return (
      <EmptyState
        icon="refresh"
        title={s.err === 'offline' ? 'İnternet bağlantısı yok' : 'Arama şu an yapılamıyor'}
        text={s.err === 'offline' ? 'Bağlantın geri gelince arama kendiliğinden yenilenir.' : 'Sunucuya ulaşılamadı. Biraz sonra yeniden dene.'}
        action={
          <button className="btn btn-secondary btn-sm" onClick={() => s.load(true)}>
            Tekrar dene
          </button>
        }
      />
    );
  if (!result)
    return start !== undefined ? (
      <>{start}</>
    ) : (
      <section className="search-start" aria-label="Arama önerileri">
        <p className="muted small">Örneğin:</p>
        <div className="search-start__chips">
          {SUGGEST.map((x) => (
            <button key={x} type="button" className="dx-chip" onClick={() => s.pick(x)}>
              {x}
            </button>
          ))}
        </div>
        <p className="muted small">Bandırma'daki işletmelerde ve menülerinde arar.</p>
      </section>
    );
  return (
    <div className="search-results" aria-live="polite">
      <PriceNote r={result} ctxSentence={s.ctx.sentence} />
      {data?.partial ? <p className="filter-note">Bazı menüler yüklenemedi; sonuçlar eksik olabilir.</p> : null}
      {none ? (
        <EmptyState
          icon="search"
          title="Sonuç bulunamadı"
          text={s.cat || s.price || s.kind ? 'Filtreleri kaldırmayı ya da başka bir kelime denemeyi düşünebilirsin.' : 'Farklı bir yazım ya da daha genel bir kelime dene (ör. “tavuk”, “kahve”).'}
          action={
            s.filtersOn ? (
              <button className="btn btn-secondary btn-sm" onClick={s.resetFilters}>
                Filtreleri temizle
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          {showVenues && venues.length ? (
            <section aria-label="Restoranlar">
              <h2 className="search-h">
                Restoranlar <span className="muted">{venues.length}</span>
              </h2>
              <SampleNote items={venues.map((h) => ({ id: h.venue.id }))} />
              <div className="stack">
                {(tab === 'all' ? venues.slice(0, 4) : venues).map((h) => {
                  const v = data?.venues.get(h.venue.id);
                  return v ? (
                    <div key={v.id}>
                      <VenueCard v={v} showDistance={false} />
                      {h.matchingItems ? <p className="muted small search-sub">{h.matchingItems} ürün bu koşula uyuyor</p> : null}
                    </div>
                  ) : null;
                })}
              </div>
              {tab === 'all' && venues.length > 4 ? (
                <button className="link-btn link-btn--center" onClick={() => s.setTab('venues')}>
                  Tüm restoranları gör ({venues.length})
                </button>
              ) : null}
            </section>
          ) : null}
          {showItems && items.length ? (
            <section aria-label="Ürünler">
              <h2 className="search-h">
                Ürünler <span className="muted">{items.length}</span>
              </h2>
              {/* M21: karışık listede tahmini fiyatlar ≈ ile ayrılır; açıklama bir kez */}
              <PriceKindNote est={items.slice(0, s.limit).some((h) => h.item.priceEstimated)} del={items.slice(0, s.limit).some((h) => h.item.priceKind === 'delivery')} />
              <div className="stack">
                {(() => {
                  const shown = items.slice(0, s.limit);
                  const imgs = diversify(shown.map((h) => resolveDishImage({ id: h.item.id, name: h.item.name, category: h.item.category ?? undefined })), shown.map((h) => h.item.id));
                  return shown.map((h, i) => <ItemRow key={h.item.id} h={h} image={imgs[i]} />);
                })()}
              </div>
              {items.length > s.limit ? (
                <button className="btn btn-secondary btn-sm search-more" onClick={s.more}>
                  Daha fazla göster ({items.length - s.limit})
                </button>
              ) : null}
            </section>
          ) : null}
          {(showVenues && !venues.length && tab === 'venues') || (showItems && !items.length && tab === 'items') ? (
            <EmptyState icon="search" title="Bu sekmede sonuç yok" text="Diğer sekmede eşleşen sonuçlar var." />
          ) : null}
        </>
      )}
    </div>
  );
}

function PriceNote({ r, ctxSentence }: { r: SearchResult; ctxSentence: string }) {
  const c = r.priceCap;
  if (!c) return null;
  const range =
    c.reason === 'budget'
      ? `${ctxSentence}: ${formatTL(c.max!)} ve altı`
      : c.reason === 'economic'
        ? `Uygun fiyatlı: ${formatTL(c.max!)} ve altı`
        : c.min != null && c.max != null
          ? `${formatTL(c.min)} – ${formatTL(c.max)} arası`
          : c.max != null
            ? `${formatTL(c.max)} ve altı`
            : `${formatTL(c.min!)} ve üstü`;
  return (
    <p className="filter-note">
      <Icon name="wallet" size={16} />
      <span>
        {range}. Belirsiz ek ücret varsa bir kez eklendi; gerçek tutar daha yüksek olabilir.
        {r.unverifiedSkipped ? ` Fiyatı güncel olmayan ${r.unverifiedSkipped} ürün bu filtreye dahil edilmedi.` : ''}
      </span>
    </p>
  );
}

function ItemRow({ h, image }: { h: ItemHit; image: string | undefined }) {
  const { item, venue } = h;
  const open = () => navigate(`/venue/${encodeURIComponent(venue.id)}?item=${encodeURIComponent(item.id)}`);
  return (
    <article className="menu-item search-item" role="link" tabIndex={0} onClick={open} onKeyDown={(e) => e.key === 'Enter' && open()}>
      <FoodImage images={[image]} alt={item.name} className="menu-item__img" />
      <div className="menu-item__body">
        <div className="menu-item__top">
          <h3>{item.name}</h3>
          {item.price == null ? (
            <span className="muted small">Fiyat yok</span>
          ) : (
            <b className="tnum">
              <PriceMark est={item.priceEstimated} kind={item.priceKind} />
              {formatTL(item.price)}
            </b>
          )}
        </div>
        <p className="muted small">
          {venue.name}
          {item.category ? ` · ${item.category}` : ''}
          {item.menuStatus === 'sample' ? ' · Temsili menü' : item.menuStatus === 'brand' ? ' · Marka menüsü' : ''}
        </p>
        {!item.priceOk && item.price != null ? <p className="muted small">Bütçe önerilerine girmez</p> : null}
        {item.priceOk && item.fee ? (
          <p className="muted small">
            + {item.fee.label} {formatTL(item.fee.amount)}
            {item.fee.per === 'unspecified' ? ' (uygulanışı belirsiz)' : ''}
          </p>
        ) : null}
      </div>
    </article>
  );
}
