/**
 * Gerçek işletme detayı — mevcut restoran detay ekranının sınıflarıyla (detail__hero / detail__sheet / menu).
 * Menü yoksa "Menü bilgisi henüz mevcut değil". Fiyat, puan ve yorum UYDURULMAZ.
 */
import { CartButton } from '../cart/CartButton';
import { GoogleRatingBlock } from '../google/GoogleRating';
import { useEffect, useRef, useState } from 'react';
import { BackFloat, BrandLoader, EmptyState, FoodImage, EstMark } from '../../components/common';
import { Icon } from '../../components/Icon';
import { api, ApiError, apiBase, apiErrorText } from '../../data/providers/api';
import type { Menu, MenuItem, Venue } from '../../data/providers/types';
import { personalCheck } from '../../lib/allergenCheck';
import { allergenText } from '../../lib/allergens';
import { allergenLine, kcalText, nutritionFor } from '../../lib/nutrition';
import { diversify, registerLicensedPhoto, resolveDishImage } from '../../data/images/registry';
import { formatTL } from '../../lib/money';
import { goBack, navigate } from '../../state/router';
import { useUI } from '../../components/ui';
import { FavButton } from '../../components/cards';
import { useFavoriteToggle } from '../favorites/useFavorites';
import { ReviewBadge, ReviewsSection } from '../reviews/Reviews';
import { HScroll } from '../../components/HScroll';
import { Sheet } from '../../components/Sheet';
import { dishById } from '../../data/restaurants';
import { worstCaseCost } from '../../lib/cost';
import { budgetContext } from '../../lib/recommend';
import { useApp } from '../../state/store';
import { REVIEWS_ENABLED } from '../reviews/data';
import { loadLocation, locationCoords, locationPrecision } from '../location/locationStore';
import { formatDistance, openingHoursText, representativeImage, venueSubtitle } from './format';

/** M41: sabit geri tuşunun altında kalmasın diye bölüme kaydırırken üstte pay bırakılır (CSS: scroll-margin-top) */
const scrollTo = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
import { OsmAttribution, trDate } from './RealVenues';

type Load<T> = { s: 'loading' } | { s: 'ok'; v: T } | { s: 'error'; code: number; text: string };

/** Panelden yüklenen ürün görseli (NEYSEK sunucusu üzerinden; temsili ise etiketli) */
function uploadedPhoto(id: string, p: { url: string; licensed: boolean }): string {
  const k = `photo:${id}`;
  registerLicensedPhoto(k, p.url.startsWith('/api/') ? apiBase() + p.url : p.url, !p.licensed);
  return k;
}

export function VenueDetail({ id, highlight }: { id: string; highlight?: string | null }) {
  const [venue, setVenue] = useState<Load<{ venue: Venue; retrievedAt: string | null }>>({ s: 'loading' });
  const [menu, setMenu] = useState<Load<Menu | null>>({ s: 'loading' });
  const [retry, setRetry] = useState(0);
  const { openAddToPlan } = useUI();
  const favs = useFavoriteToggle();
  // M41: hızlı eylemler — menü filtresi (kategori + bütçe), ürün seçip plana ekleme, değerlendirme alanını açma
  const { plan, dayExpenses, state } = useApp();
  const personal = (d: { name: string; category?: string | null }) =>
    personalCheck({ name: d.name, category: d.category ?? undefined, restaurantId: id, contains: [], tags: [], allergensKnown: false, possibleAllergens: [] }, state.prefs.avoid);
  const [cat, setCat] = useState<string | null>(null);
  const [budgetOnly, setBudgetOnly] = useState(false);
  const [picker, setPicker] = useState(false);
  const [reviewAsk, setReviewAsk] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const reviewsRef = useRef<HTMLDivElement>(null);
  // Aramadan gelinen ürün (?item=…): menü yüklenince ona kaydır ve kısa süre vurgula
  const [hl, setHl] = useState<string | null>(highlight ?? null);
  const menuReady = menu.s === 'ok' && venue.s === 'ok';
  useEffect(() => {
    if (!hl || !menuReady) return;
    const t = window.setTimeout(() => document.querySelector(`[data-item="${CSS.escape(hl)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
    const off = window.setTimeout(() => setHl(null), 3500);
    return () => (window.clearTimeout(t), window.clearTimeout(off));
  }, [hl, menuReady]);

  useEffect(() => {
    const c = new AbortController();
    const here = locationCoords(loadLocation());
    setVenue({ s: 'loading' });
    setMenu({ s: 'loading' });
    api
      .venue(id, here, c.signal)
      .then((r) => setVenue({ s: 'ok', v: { venue: r.venue, retrievedAt: r.venue.source.retrievedAt } }))
      .catch((e) => (e as Error)?.name !== 'AbortError' && setVenue({ s: 'error', code: e instanceof ApiError ? e.status : 0, text: apiErrorText(e) }));
    api
      .menu(id, c.signal)
      .then((r) => setMenu({ s: 'ok', v: r.menu }))
      .catch((e) => (e as Error)?.name !== 'AbortError' && setMenu({ s: 'error', code: e instanceof ApiError ? e.status : 0, text: apiErrorText(e) }));
    return () => c.abort();
  }, [id, retry]);

  if (venue.s !== 'ok') {
    return (
      <div className="screen screen-in">
        <BackFloat onBack={() => goBack('/discover')} />
        <span className="topbar__back-slot" aria-hidden />
        {venue.s === 'loading' ? (
          <BrandLoader text="Restoran hazırlanıyor…" />
        ) : (
          <EmptyState
            icon={venue.code === 404 ? 'search' : 'refresh'}
            title={venue.code === 404 ? 'İşletme bulunamadı' : 'Bağlantı kurulamadı'}
            text={venue.code === 404 ? 'Bu işletme bulunamadı.' : venue.text}
            action={
              venue.code === 404 ? undefined : (
                <button className="btn btn-secondary btn-sm" onClick={() => setRetry((n) => n + 1)}>
                  Yeniden dene
                </button>
              )
            }
          />
        )}
      </div>
    );
  }

  const v = venue.v.venue;
  const dist = locationPrecision(loadLocation()) === 'gps' ? formatDistance(v.distanceM) : null;
  const ver = v.verification;
  // M47: saat satırında kaynak notu ("(platform)", "(işletme sitesinde yazdığı gibi)") gösterilmez; kaynaklar katlanır bölümdedir
  const hours = openingHoursText(v.openingHours)?.replace(/\s*\([^)]*\)\s*$/, '') || null;
  // Aşama 7.0.1: art arda gelen kartlarda aynı temsili fotoğraf tekrar etmesin (aynı türün alternatifleri)
  const menuImages = diversify(
    menu.s === 'ok' && menu.v ? menu.v.items.map((d) => (d.photo ? undefined : d.imageKey ?? resolveDishImage({ id: d.id, name: d.name, category: d.category ?? undefined }))) : [],
    menu.s === 'ok' && menu.v ? menu.v.items.map((d) => d.id) : [],
  );
  const m = menu.s === 'ok' ? menu.v : null;
  const items = m?.items ?? [];
  const isPlannable = (d: MenuItem) => d.price != null && m?.priceStatus !== 'unconfirmed' && !d.priceUnverified;
  const pickOf = (d: MenuItem) => {
    const fee = m?.fees?.[0];
    return {
      dishId: d.id,
      venueId: id,
      dishName: d.name,
      venueName: v.name,
      price: d.price!,
      priceDate: d.source.verifiedAt?.slice(0, 10) ?? (m?.priceDate && /^\d{4}-\d{2}-\d{2}$/.test(m.priceDate) ? m.priceDate : null),
      fee: fee ? { label: fee.label, amount: fee.amount } : null,
      source: 'menu' as const,
      ...(d.priceEstimated ? { estimated: true, priceDate: null } : {}),
      ...(d.priceKind ? { priceKind: d.priceKind } : {}),
    };
  };
  const plannable = items.filter(isPlannable);
  // Kategoriler yalnız katalogdaki mevcut ürün kategorileridir (yeni kategori üretilmez)
  const cats = [...new Set(items.map((d) => d.category).filter((c): c is string => !!c))];
  const ctx = budgetContext(plan, dayExpenses);
  // "Bütçeme uygun": Keşfet'teki filtreyle aynı ölçüt (belirsiz ek ücret dahil en kötü durum ≤ şu anki bütçe); fiyatı teyitsiz ürün uygun sayılmaz
  const fitsBudget = (d: MenuItem) => {
    if (!isPlannable(d) || ctx.limit <= 0) return false;
    const c = dishById(d.id);
    return (c ? worstCaseCost(c) : d.price!) <= ctx.limit;
  };
  const rows = items.map((d, i) => ({ d, i })).filter(({ d }) => (!cat || d.category === cat) && (!budgetOnly || fitsBudget(d)));
  const title = (v.branchCount ?? 1) > 1 ? v.brandName ?? v.name : v.name;
  return (
    <div className="screen detail vd screen-in">
      {/* M17: Geri tuşu kapak görseline bağlı değil; menünün sonunda da sol üstte durur */}
      <BackFloat glass inset onBack={() => goBack('/discover')} />
      <div className="detail__hero">
        <FoodImage images={[representativeImage(v)]} alt={v.name} className="detail__img" label />
        <div className="detail__hero-bar">
          <span className="topbar__back-slot" aria-hidden />
          <FavButton floating on={favs.isVenueFav(v.id)} onToggle={() => favs.toggleVenue(v.id, v.name)} label={v.name} />
          <CartButton variant="float" />
        </div>
      </div>

      <div className="detail__sheet">
        {/* M41: ad → puan → kategori sırası. Uzun doğrulama tarihi satırı kaldırıldı (aşağıdaki katlanır bölümde). */}
        <h1 className="h1 vd__name">{title}</h1>
        <div className="vd__meta">
          <ReviewBadge branchId={v.id} />
          <span className="vd__cat">{venueSubtitle(v)}</span>
        </div>
        {v.branches && v.branches.length > 1 ? (
          <div className="chip-wrap" role="radiogroup" aria-label="Şube seç">
            {v.branches.map((b) => (
              <button
                key={b.id}
                className={'chip' + (b.id === v.id ? ' is-on' : '')}
                role="radio"
                aria-checked={b.id === v.id}
                onClick={() => b.id !== v.id && navigate(`/venue/${encodeURIComponent(b.id)}`, { replace: true })}
              >
                {b.branchLabel ?? b.name}
              </button>
            ))}
          </div>
        ) : null}
        <ul className="vinfo">
          <li>
            <span className="vinfo__ic">
              <Icon name="pin" size={17} />
            </span>
            <span>
              {v.location?.address ?? v.address ?? <span className="muted">Adres bilinmiyor</span>}
              {dist ? <small className="muted">{dist} kuş uçuşu</small> : null}
            </span>
          </li>
          <li>
            <span className="vinfo__ic">
              <Icon name="clock" size={17} />
            </span>
            <span>
              {hours ? hours : 'Çalışma saatleri bilinmiyor'}
              {/* Saatler kaynakta yazdığı gibidir; kesin bilgi olarak sunulmaz */}
              {/* M47: "doğrulanmadı" notu satırda yok; saatlerin kaynakta yazdığı gibi olduğu "Bilgi ve kaynaklar" bölümünde */}
            </span>
          </li>
        </ul>

        {/* M41: eylemler — tek birincil düğme (menü), diğerleri ikincil. Her biri gerçekten bir iş yapar. */}
        <div className="vd-cta" data-testid="restoran-eylemler">
          <button type="button" className="btn btn-primary vd-cta__main" data-testid="cta-menu" onClick={() => scrollTo(menuRef.current)}>
            <Icon name="list" size={18} />
            Menüyü keşfet
          </button>
          <div className="vd-cta__row">
            {plannable.length ? (
              <button
                type="button"
                className={'vd-act' + (budgetOnly ? ' is-on' : '')}
                aria-pressed={budgetOnly}
                data-testid="cta-butce"
                onClick={() => {
                  setBudgetOnly((x) => !x);
                  scrollTo(menuRef.current);
                }}
              >
                <Icon name="wallet" size={19} />
                <span>Bütçeme uygun</span>
              </button>
            ) : null}
            {plannable.length ? (
              <button type="button" className="vd-act" data-testid="cta-plan" onClick={() => setPicker(true)}>
                <Icon name="calendar" size={19} />
                <span>Planıma ekle</span>
              </button>
            ) : null}
            <button
              type="button"
              className="vd-act"
              aria-label="Bu restoranı değerlendir"
              data-testid="cta-degerlendir"
              onClick={() => {
                scrollTo(reviewsRef.current);
                setReviewAsk((n) => n + 1);
              }}
            >
              <Icon name="star" size={19} />
              <span>Değerlendir</span>
            </button>
            {/* Yol tarifi yalnız mevcut, doğrulanmış harita bağlantısı varsa görünür (bağlantı uydurulmaz) */}
            {v.mapsUrl ? (
              <a className="vd-act" href={v.mapsUrl} target="_blank" rel="noopener noreferrer" data-testid="cta-yol">
                <Icon name="pin" size={19} />
                <span>Yol tarifi</span>
              </a>
            ) : null}
          </div>
        </div>

        <div className="vd-anchor" ref={menuRef} data-testid="menu-bolumu" />
        <div className="section-head">
          <div>
            <h2>Menü</h2>
            {/* M21/M22: başlık yanındaki kutucuk ve uzun açıklama yerine tek kısa satır. İki durum ayrıdır:
                'brand' = markanın genel menüsü (yalnız fiyat tahmini) · 'sample' = temsili menü (ürünler de işletmeye ait değil) */}
            <p className="muted small menu-durum" data-testid="menu-durum" data-menu-status={menu.s === 'ok' ? (menu.v?.dataStatus ?? 'verified') : undefined}>
              {menu.s === 'ok' && menu.v?.priceMix
                ? /* M26.1: gerçek fiyat içeren menü — fiyat TÜRÜ başlıkta kısa ve görünür yazılır; tahmini ürünler ≈ ile ayrılır */
                  /* M47: tarih ve "kontrol" ifadesi başlıkta yok; yalnız fiyat türü (paket servis ≠ restoran içi) ve ≈ anlamı kalır */
                  /* M53: paket servis ifadesi başlıkta yok; yalnız ≈ anlamı */
                  menu.v.priceMix.estimated ? '≈ tahmini fiyat' : ''
                : menu.s === 'ok' && menu.v?.dataStatus === 'sample'
                ? 'Temsili menü · ≈ tahmini fiyat'
                : menu.s === 'ok' && menu.v?.dataStatus === 'brand'
                  ? 'Marka menüsü · ≈ tahmini fiyat'
                  : menu.s === 'ok' && menu.v
                    ? /* M41: kaynağın adı katlanır "Kaynak ve doğrulama bilgileri" bölümündedir */
                      ''
                    : ''}
            </p>
            {/* M19/M41: temsili görsel bilgisi tek ve kısa bildirim */}
            <p className="rep-note" data-testid="temsili-not">
              <Icon name="info" size={14} />
              <span>Fotoğraflar temsilidir.</span>
            </p>
          </div>
        </div>
        {cats.length > 1 ? (
          <HScroll wrapClassName="dx-chips-wrap vd-cats-wrap" className="dx-chips vd-cats" label="Menü kategorileri">
            <button type="button" className={'dx-chip' + (cat === null ? ' is-on' : '')} aria-pressed={cat === null} onClick={() => setCat(null)}>
              Tümü
            </button>
            {cats.map((c) => (
              <button key={c} type="button" className={'dx-chip' + (cat === c ? ' is-on' : '')} aria-pressed={cat === c} onClick={() => setCat(cat === c ? null : c)}>
                {c}
              </button>
            ))}
          </HScroll>
        ) : null}
        {budgetOnly ? (
          <p className="filter-note vd-budget-note" data-testid="butce-filtre-notu">
            <Icon name="wallet" size={16} />
            {ctx.limit > 0 ? `${ctx.sentence}: ${formatTL(ctx.limit)}` : 'Şu an için ayrılmış bütçe kalmadı.'}
            <button type="button" className="link-btn" onClick={() => setBudgetOnly(false)}>
              Kaldır
            </button>
          </p>
        ) : null}
        {menu.s === 'ok' && menu.v?.priceStatus === 'unconfirmed' && menu.v.items.length ? (
          <p className="fit fit--over" role="note">
            Bu fiyatlar güncel olmayabilir; bütçe önerilerinde kullanılmaz.
          </p>
        ) : null}
        {menu.s === 'ok' && menu.v?.fees?.length ? (
          <p className="help" role="note">
            Ek ücret:{' '}
            {menu.v.fees.map((f) => `${f.label} ${formatTL(f.amount)}`).join(' · ')} — işletmenin menüsünde yazan tutar.
            {menu.v.fees.some((f) => f.per === 'unspecified') ? ' Nasıl alındığı belirtilmemiş; fiyatlara eklenmedi, gerçek tutar daha yüksek olabilir.' : ''}
          </p>
        ) : null}
        {menu.s === 'loading' ? (
          <div role="status" aria-label="Menü yükleniyor">
            {[0, 1, 2].map((i) => (
              <div className="mi2-skel" key={i} aria-hidden>
                <i />
                <span>
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            ))}
          </div>
        ) : menu.s === 'error' ? (
          <EmptyState icon="refresh" title="Menü yüklenemedi" text={menu.text} action={<button className="btn btn-secondary btn-sm" onClick={() => setRetry((n) => n + 1)}>Yeniden dene</button>} />
        ) : !menu.v || menu.v.items.length === 0 ? (
          <EmptyState icon="list" title="Menü bilgisi henüz mevcut değil" text="Bu işletmenin menüsü henüz eklenmedi." />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="search"
            title={budgetOnly ? 'Bütçene uyan ürün yok' : 'Bu kategoride ürün yok'}
            text={budgetOnly ? 'Şu anki bütçene sığan, fiyatı bilinen ürün bulunamadı.' : 'Başka bir kategori seçebilirsin.'}
            action={
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setBudgetOnly(false);
                  setCat(null);
                }}
              >
                Tüm menüyü göster
              </button>
            }
          />
        ) : (
          <div className="menu menu--v2" data-testid="menu-liste">
            {rows.map(({ d, i }) => {
              const plannable = isPlannable(d);
              // M48: kaynak alerjen yayımladıysa o; yoksa ada göre "olası" liste ve yaklaşık kalori. Liste yoksa "yok" denmez.
              const nut = nutritionFor({ name: d.name, category: d.category, restaurantId: id });
              const kcal = kcalText(nut?.kcal ?? null);
              const allergen = d.allergens.status === 'unknown' ? (allergenLine(nut?.allergens ?? null) ?? 'Alerjen bilgisi yok') : `Alerjen: ${d.allergens.items.join(', ')}`;
              return (
                <article key={d.id} className={'mi2' + (hl === d.id ? ' is-highlight' : '')} data-item={d.id}>
                  <div className="mi2__media">
                    <FoodImage images={[d.photo ? uploadedPhoto(d.id, d.photo) : menuImages[i]]} alt={d.name} className="mi2__img" />
                    {/* Aşama 7.2.6: gerçek menü ürünleri de favorilere eklenebilir */}
                    <FavButton on={favs.isDishFav(d.id)} onToggle={() => favs.toggleDish(d.id, d.name)} label={d.name} />
                  </div>
                  <div className="mi2__body">
                    <div className="mi2__top">
                      <h3>{d.name}</h3>
                      {d.price == null ? (
                        <span className="mi2__price mi2__price--none">Fiyat yok</span>
                      ) : menu.v?.priceStatus === 'unconfirmed' || d.priceUnverified ? (
                        <span className="mi2__price mi2__price--old tnum" title="Güncel olmayabilir">
                          {formatTL(d.price)}*
                        </span>
                      ) : (
                        <b className="mi2__price tnum">
                          {/* M21: turuncu "Tahmini" kutucuğu yerine ≈ işareti; açıklama menü başlığında ve menünün altında */}
                          {d.priceEstimated ? <EstMark /> : null}
                          {formatTL(d.price)}
                        </b>
                      )}
                    </div>
                    {d.description ? <p className="mi2__desc">{d.description}</p> : null}
                    {menu.v?.priceStatus === 'unconfirmed' ? (
                      <p className="mi2__warn">* Güncel olmayabilir</p>
                    ) : d.priceUnverified ? (
                      <p className="mi2__warn">* Bütçe önerilerinde kullanılmaz</p>
                    ) : null}
                    {kcal ? (
                      <p className="mi2__kcal tnum" data-testid="menu-kalori" data-official={nut?.kcal?.official ? '1' : '0'}>
                        {kcal}
                      </p>
                    ) : null}
                    <div className="mi2__foot">
                      <span className={'mi2__allergen' + (d.allergens.status === 'unknown' ? '' : ' is-known')} title={allergenText(d.allergens)}>
                        <Icon name="info" size={13} />
                        {allergen}
                      </span>
                      {/* M57: kullanıcıya özel uyarı — kart ve detayla AYNI merkezi değerlendirme; alerji belirtilmemişse görünmez */}
                      {d.allergens.status === 'unknown' && personal(d).label && personal(d).level !== 'check' ? (
                        <span className={`dalg dalg--${personal(d).level} mi2__personal`} data-testid="alerjen-durum" data-level={personal(d).level}>
                          {personal(d).label}
                        </span>
                      ) : null}
                      {/* Teyitsiz ya da bilinmeyen fiyatlı ürün plana fiyatla eklenmez */}
                      {plannable && venue.s === 'ok' ? (
                        <button
                          className="mi2__add"
                          aria-label={`${d.name} ürününü öğün planıma ekle`}
                          onClick={() => openAddToPlan(pickOf(d))}
                        >
                          <Icon name="plus" size={16} strokeWidth={2.4} />
                          Planıma ekle
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {menu.s === 'ok' && menu.v?.disclaimer ? (
          menu.v.priceMix ? (
            /* M53: fiyat kaynağını anlatan paragraf kaldırıldı (ayrıntı "Bilgi ve kaynaklar" bölümünde ve yemek detayındaki
               bilgi düğmesinde). Yalnız tahmini ürün varsa ≈ işaretinin anlamı tek kısa cümleyle kalır; yoksa kutu hiç çizilmez. */
            menu.v.priceMix.estimated ? (
              <div className="notice notice--soft menu-est-note" data-testid="fiyat-turu-bilgi">
                <Icon name="info" size={18} />
                <p>{menu.v.dataStatus === 'sample' ? '≈ işaretli ürünler temsilidir; fiyatları tahminidir.' : '≈ işaretli fiyatlar tahminidir.'}</p>
              </div>
            ) : null
          ) : menu.v.dataStatus === 'brand' || menu.v.dataStatus === 'sample' ? (
            <div className="notice notice--soft menu-est-note" data-testid="tahmini-bilgi">
              <Icon name="info" size={18} />
              {/* M22: tek kısa cümle. Kaynak ayrıntısı aşağıdaki "Kaynak ve doğrulama bilgileri" bölümündedir. */}
              <p>
                {menu.v.dataStatus === 'sample'
                  ? 'Temsili menü: ürünler mutfak türüne göre seçildi, işletmenin gerçek menüsü değildir. Fiyatlar tahminidir.'
                  : 'Marka menüsü: ürünler markanın genel menüsünden alındı. Fiyatlar tahminidir.'}
              </p>
            </div>
          ) : (
            <p className="help">{menu.v.disclaimer}</p>
          )
        ) : null}

        {/* Yalnız BU şubenin değerlendirmeleri (aynı markanın diğer şubeleri karışmaz) */}
        <div className="vd-anchor" ref={reviewsRef} data-testid="degerlendirme-bolumu" />
        {REVIEWS_ENABLED ? <ReviewsSection branchId={id} venueName={v.name} request={reviewAsk} /> : (
          <>
            <div className="section-head">
              <div>
                <h2>Değerlendirmeler</h2>
              </div>
            </div>
            <p className="muted">Değerlendirmeler bu pakette kullanılamıyor (NEYSEK sunucusuna bağlı değil).</p>
          </>
        )}
        {/* M27: Google Maps puanı — NEYSEK değerlendirmelerinden AYRI kutuda; yalnız sunucuda açıkça etkinleştirilirse görünür */}
        <GoogleRatingBlock venueId={v.id} />
        {v.mapsUrl ? (
          <a className="btn btn-secondary maps-btn" href={v.mapsUrl} target="_blank" rel="noopener noreferrer" data-testid="google-maps-baglanti">
            <Icon name="pin" size={18} />
            <span>Google Haritalar'da yorumları incele</span>
          </a>
        ) : null}
        {/* Kaynak, lisans ve doğrulama bilgileri tek, katlanabilir bölümde (Aşama 7.0.1) */}
        <details className="info-box">
          <summary>
            <Icon name="info" size={16} /> Bilgi ve kaynaklar
          </summary>
          {ver || venue.v.retrievedAt ? (
            <ul className="info-box__list" data-testid="dogrulama-bilgi">
              {ver ? <li>Son güncelleme: {trDate(ver.checkedAt)}</li> : null}
              {hours ? <li>Çalışma saatleri kaynakta yazdığı gibidir; değişmiş olabilir.</li> : null}
              <li>Kapak ve ürün fotoğrafları temsilidir; işletmenin kendi fotoğrafları değildir.</li>
            </ul>
          ) : null}
          {menu.s === 'ok' && menu.v?.items.length ? <MenuSourceDetails menu={menu.v} /> : null}
          <p className="help">Google puanları NEYSEK'e aktarılmaz ve saklanmaz; bağlantı Google Haritalar'da bu şubenin kendi kaydını (bulunamazsa adıyla ve adresiyle aramasını) açar.</p>
          {ver ? (
            <ul className="info-box__list">
              {ver.sources.map((src) => (
                <li key={src.url}>
                  <a href={src.url} target="_blank" rel="noopener noreferrer">
                    {src.title}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          {v.source.url ? (
            <a className="link-btn" href={v.source.url} target="_blank" rel="noopener noreferrer">
              <Icon name="globe" size={16} /> Kaynağı aç
            </a>
          ) : null}
        </details>
        <OsmAttribution />
      </div>
      {/* M41 · "Planıma ekle": ürün seçilir, ardından MEVCUT öğün planı penceresi açılır (harcama oluşturmaz) */}
      <Sheet open={picker} onClose={() => setPicker(false)} title="Hangi ürünü planına ekleyelim?">
        <ul className="vd-pick" data-testid="plan-secici">
          {plannable.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => {
                  setPicker(false);
                  openAddToPlan(pickOf(d));
                }}
              >
                <span>{d.name}</span>
                <b className="tnum">
                  {d.priceEstimated ? <EstMark /> : null}
                  {formatTL(d.price!)}
                </b>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  );
}

/** Menünün teknik kaynak ayrıntıları (ürün bazındaki "son kontrol" tarihleri ve ek ücret varsayımı) */
function MenuSourceDetails({ menu }: { menu: Menu }) {
  const unchecked = menu.items.filter((d) => !d.source.verifiedAt && !d.priceEstimated).length;
  return (
    <ul className="info-box__list">
      <li>
        {/* M22: temsili menünün kaynağı yoktur; "işletme" ya da eski etiket yazılmaz */}
        {menu.realSource && menu.priceMix ? (
          /* M26.1: doğrulanmış fiyatların kaynağı, türü ve kontrol tarihi */
          <>
            {menu.priceMix.delivery ? 'Paket servis fiyatı kaynağı' : 'Restoran içi fiyat kaynağı'}: {menu.realSource.title} · {trDate(menu.realSource.checkedAt)} ·{' '}
            {menu.priceMix.dineIn + menu.priceMix.delivery} ürün{menu.priceMix.estimated ? ` (${menu.priceMix.estimated} ürün tahmini)` : ''}
          </>
        ) : (
          <>
            Menü kaynağı: {menu.dataStatus === 'sample' ? 'yok (temsili menü; işletmenin kendi menüsü değil)' : (menu.sourceTitle ?? 'işletme')}
            {menu.dataStatus === 'sample' || !menu.priceDate ? '' : ` · ${trDate(menu.priceDate)}`}
          </>
        )}
      </li>
      {menu.estimateNote ? (
        /* M26.2: tahminin kaynağı ve belirsizliği açıkça yazılır */
        <li data-testid="tahmin-notu">
          <Icon name="info" size={14} /> Tahmini fiyat notu: {menu.estimateNote}
        </li>
      ) : null}
      {unchecked ? <li>{unchecked} ürünün fiyatı güncel olmayabilir.</li> : null}
      {menu.fees?.some((f) => f.per === 'unspecified') ? <li>Ek ücret, bütçe önerilerinde temkinli olmak için bir kez alınacak gibi hesaba katılır; gerçek tutar daha yüksek olabilir.</li> : null}
      <li>Alerjen bilgisi yalnız kaynakta yazıyorsa gösterilir; "bilgi yok" içermediği anlamına gelmez.</li>
    </ul>
  );
}
