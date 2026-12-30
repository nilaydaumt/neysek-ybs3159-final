/**
 * Gerçek restoranlar (OpenStreetMap, NEYSEK backend üzerinden). Mevcut kart ve ekran sınıflarını kullanır;
 * kart ölçüleri ve tasarım değişmez. Demo verisiyle aynı listede GÖSTERİLMEZ.
 */
import { GoogleRatingInline } from '../google/GoogleRating';
import { useRouteState } from '../../state/router';
import { useFavoriteToggle } from '../favorites/useFavorites';
import { useEffect, useMemo, useRef, useState } from 'react';
import { analyzeFood } from '../../lib/foodProfile';
import { useApp } from '../../state/store';
import { EmptyState, FoodImage } from '../../components/common';
import { HScroll } from '../../components/HScroll';
import { Icon } from '../../components/Icon';
import { api, apiErrorText } from '../../data/providers/api';
import type { Venue, VenueCategory, VenuePage } from '../../data/providers/types';
import { navigate } from '../../state/router';
import { FavButton } from '../../components/cards';
import { ReviewBadge, SampleNote } from '../reviews/Reviews';
import { loadLocation, locationCoords, locationPrecision } from '../location/locationStore';
import { CATEGORY_LABEL, formatDistance, representativeImage, venueArea, venueSubtitle, cardHours } from './format';

const PAGE = 15;

export function VenueCard({ v, showDistance }: { v: Venue; showDistance: boolean }) {
  const fav = useFavoriteToggle();
  const open = () => navigate(`/venue/${encodeURIComponent(v.id)}`);
  const dist = showDistance ? formatDistance(v.distanceM) : null;
  const area = venueArea(v);
  const hours = cardHours(v.openingHours);
  const title = (v.branchCount ?? 1) > 1 ? v.brandName ?? v.name : v.name;
  return (
    <article className="rcard rcard--v2" onClick={open} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && open()} data-venue={v.id}>
      <div className="rcard__media">
        <FoodImage images={[representativeImage(v)]} alt={v.name} className="rcard__img" />
        <div className="rcard__badges">
          <span className="badge badge--muted">{v.category ? CATEGORY_LABEL[v.category] : 'İşletme'}</span>
          {(v.branchCount ?? 1) > 1 ? <span className="badge badge--muted">{v.branchCount} şube</span> : null}
        </div>
        <FavButton floating on={fav.isVenueFav(v.id)} onToggle={() => fav.toggleVenue(v.id, title)} label={title} />
      </div>
      <div className="rcard__body">
        <h3 className="rcard__name">{title}</h3>
        {/* Puan kendi satırında: adı sıkıştırmaz. Çok şubeli markada "marka geneli" ağırlıklı ortalama */}
        <div className="rcard__rating">
          <ReviewBadge quiet branchId={v.id} brandId={v.brandId} brandWide={(v.branchCount ?? 1) > 1} />
          {/* M27: Google Maps puanı yalnız tek şubeli kartta (marka geneli kartta hangi şubenin puanı olduğu belirsiz kalmasın); varsayılan kapalı */}
          {(v.branchCount ?? 1) > 1 ? null : <GoogleRatingInline venueId={v.id} />}
        </div>
        <p className="rcard__sub">{venueSubtitle(v)}</p>
        <div className="rcard__meta">
          <span className="meta">
            <Icon name="pin" size={15} />
            {dist ? (
              <>
                {dist} <span className="muted">kuş uçuşu</span>
              </>
            ) : area ? (
              <span>{area}</span>
            ) : (
              <span className="muted">Konum bilgisi yok</span>
            )}
          </span>
          {/* M44: saat yalnız kaynakta net yazıyorsa görünür; bilinmiyorsa satır hiç çıkmaz. "Doğrulanmış menü" etiketi kaldırıldı. */}
          {hours ? (
            <span className="meta" data-testid="kart-saat">
              <Icon name="clock" size={15} />
              {hours}
            </span>
          ) : null}
          {v.hasMenu ? null : <span className="rcard__menu">Menü henüz yok</span>}
        </div>
      </div>
    </article>
  );
}

type Status = 'loading' | 'ready' | 'error' | 'more';

export function RealVenues({ q }: { q: string }) {
  // Aşama 7.2.6: tür filtresi ve yüklenmiş liste ekran belleğinde → geri dönüşte liste ve kaydırma konumu korunur
  const [cat, setCat] = useRouteState<VenueCategory | null>('venueCat', null);
  const [list, setList] = useRouteState<Venue[]>('venueList', []);
  const [meta, setMeta] = useRouteState<VenuePage | null>('venueMeta', null);
  const restored = useRef(list.length > 0);
  const [status, setStatus] = useState<Status>('loading');
  const [errText, setErrText] = useState('');
  const [retry, setRetry] = useState(0);
  const { state } = useApp();
  const loc = loadLocation();
  const here = locationCoords(loc);
  const precision = locationPrecision(loc);
  const term = useDebounced(q.trim(), 300);
  const ctl = useRef<AbortController | null>(null);

  const load = (page: number) => {
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    setStatus(page === 1 ? 'loading' : 'more');
    api
      .venues({ lat: here?.lat, lon: here?.lon, category: cat ?? undefined, q: term || undefined, page, pageSize: PAGE }, c.signal)
      .then((p) => {
        setMeta(p);
        setList((l) => (page === 1 ? p.venues : [...l, ...p.venues]));
        setStatus('ready');
      })
      .catch((e) => {
        if ((e as Error)?.name === 'AbortError') return;
        setErrText(apiErrorText(e));
        setStatus('error');
      });
  };

  useEffect(() => {
    // Geri dönüşte bellekteki liste hemen gösterilir; yeniden istek atılmaz (filtre/arama değişince normal yüklenir)
    if (restored.current) {
      restored.current = false;
      setStatus('ready');
      return;
    }
    load(1);
    return () => ctl.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, term, retry]);

  // M28: kişisel sıralama — kullanıcı mesafeye göre sıralamıyorsa (konum paylaşılmamışsa) sevdiği kategorilere uyan
  // işletmeler öne alınır. Sıra kararlıdır: eşit puanlılar sunucunun verdiği sırada kalır. Konumla (GPS) sıralamada dokunulmaz.
  const prefs = state.prefs.cuisines;
  const shown = useMemo(() => {
    if (precision === 'gps' || !prefs.length) return list;
    const score = (v: Venue) => analyzeFood(`${v.name} ${(v.cuisines ?? []).join(' ')}`, '', v.category ?? '').cuisines.filter((c) => prefs.includes(c)).length;
    return list.map((v, i) => ({ v, i, s: score(v) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.v);
  }, [list, prefs, precision]);
  const cats: (VenueCategory | null)[] = [null, 'restaurant', 'cafe', 'fast_food'];
  return (
    <>
      <HScroll wrapClassName="dx-chips-wrap" className="dx-chips" label="İşletme türü">
        {cats.map((c) => (
          <button key={c ?? 'all'} type="button" className={'dx-chip' + (cat === c ? ' is-on' : '')} aria-pressed={cat === c} onClick={() => setCat(c)}>
            {c ? CATEGORY_LABEL[c] : 'Tümü'}
          </button>
        ))}
      </HScroll>
      {/* M30: liste üstündeki uzun açıklama satırları kaldırıldı. Mesafenin yaklaşık/kuş uçuşu olduğu her kartta mesafenin
          yanında yazar; temsili fotoğraf bilgisi restoran detayında görünür. Ekran okuyucu için kısa özet korunur. */}
      <p className="sr-only" data-testid="kesfet-siralama-ozeti">
        {precision === 'gps' ? 'Yakından uzağa sıralı; mesafeler yaklaşık ve kuş uçuşudur.' : prefs.length ? 'Sevdiğin kategorilere uyan işletmeler önce.' : 'Bandırma işletmeleri listelenir.'}
      </p>

      {status === 'loading' ? (
        <p className="result-count muted small" role="status" aria-live="polite" data-loading>
          Gerçek restoranlar yükleniyor…
        </p>
      ) : status === 'error' && list.length === 0 ? (
        <EmptyState
          icon="refresh"
          title="Bağlantı kurulamadı"
          text={errText}
          action={
            <button className="btn btn-secondary btn-sm" onClick={() => setRetry((n) => n + 1)}>
              Yeniden dene
            </button>
          }
        />
      ) : list.length === 0 ? (
        <EmptyState icon="search" title="Sonuç bulunamadı" text="Aramanı ya da işletme türü filtresini değiştirmeyi deneyebilirsin." />
      ) : (
        <>
          {meta?.stale ? <p className="result-count muted small">Önbellekteki son veri gösteriliyor</p> : null}
          <SampleNote items={shown.map((v) => ({ id: v.id, brandId: v.brandId, brandWide: (v.branchCount ?? 1) > 1 }))} />
          <div className="stack">
            {shown.map((v) => (
              <VenueCard key={v.id} v={v} showDistance={precision === 'gps'} />
            ))}
          </div>
          {meta?.hasMore ? (
            <button className="btn btn-secondary btn-sm link-btn--center" style={{ alignSelf: 'center' }} disabled={status === 'more'} onClick={() => load((meta?.page ?? 1) + 1)}>
              {status === 'more' ? 'Yükleniyor…' : 'Daha fazla göster'}
            </button>
          ) : null}
          {status === 'error' ? <p className="help help--error">Devamı yüklenemedi. Tekrar dene.</p> : null}
        </>
      )}
      <OsmAttribution page={meta} />
    </>
  );
}

/** M40.1: yalnız zorunlu atıf (kısa). Doğrulama kaynağı ve kontrol tarihi restoran detayındaki katlanır bölümdedir. */
export function OsmAttribution(_: { page?: Pick<VenuePage, 'attribution' | 'retrievedAt'> | null }) {
  return (
    <p className="help osm-attr" data-testid="osm-atif">
      Konum verisi{' '}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
        © OpenStreetMap katkıda bulunanlar
      </a>{' '}
      (ODbL)
    </p>
  );
}

function useDebounced<T>(v: T, ms: number): T {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = window.setTimeout(() => setD(v), ms);
    return () => window.clearTimeout(t);
  }, [v, ms]);
  return d;
}

/** "2026-11-26" → "26.11.2026", "2026-03" → "Mart 2026" (gün uydurulmaz) */
export function trDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(iso);
  if (!m) return iso;
  if (!m[3]) return new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
  return `${m[3]}.${m[2]}.${m[1]}`;
}
