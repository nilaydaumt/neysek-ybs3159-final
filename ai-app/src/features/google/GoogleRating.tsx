/**
 * M27 · Google Maps puanı (VARSAYILAN KAPALI).
 *
 * Sunucu `/api/google/status` → {enabled:false} döndükçe bu bileşen HİÇBİR ŞEY çizmez ve Google'a/puan uç noktasına istek atmaz.
 * Açıldığında puan yalnız o an gösterilir: tarayıcı deposuna (localStorage vb.) yazılmaz, uygulama durumuna ya da NEYSEK
 * değerlendirmelerine karışmaz (Places API politikası: puan saklanamaz). NEYSEK kullanıcı puanları ayrı bölümde kalır.
 * Gösterim kuralları (Google): "Google Maps" ibaresi çevrilmeden/değiştirilmeden yazılır ve kaynağa bağlantı verilir.
 */
import { useEffect, useState } from 'react';
import { IS_DEMO, IS_PRESENTATION } from '../../config/mode';
import { apiConfigured } from '../../data/providers/api';
import { call } from '../account/session';

type Rating = { enabled: true; available: true; rating: number; count: number; mapsUri: string; attribution: 'Google Maps' };
type Result = Rating | { enabled: boolean; available?: false };

let statusP: Promise<boolean> | null = null;
/** Özellik açık mı? Oturum başına tek istek; sunum ve demo modunda hiç sorulmaz. */
export function googleRatingsEnabled(): Promise<boolean> {
  if (IS_DEMO || IS_PRESENTATION || !apiConfigured()) return Promise.resolve(false);
  statusP ??= call<{ enabled: boolean }>('/api/google/status', { auth: false })
    .then((r) => r?.enabled === true)
    .catch(() => false);
  return statusP;
}
/** Yalnız testler için */
export function resetGoogleRatingsStatus() {
  statusP = null;
}

const fmt = (n: number) => n.toFixed(1).replace('.', ',');
const fmtCount = (n: number) => n.toLocaleString('tr-TR');

function useGoogleRating(venueId: string): Rating | null {
  const [r, setR] = useState<Rating | null>(null);
  useEffect(() => {
    let alive = true;
    setR(null);
    googleRatingsEnabled().then((on) => {
      if (!on || !alive) return;
      call<Result>(`/api/google/rating?venue=${encodeURIComponent(venueId)}`, { auth: false })
        .then((x) => {
          if (alive && x && x.enabled && x.available) setR(x);
        })
        .catch(() => undefined);
    });
    return () => {
      alive = false;
    };
  }, [venueId]);
  return r;
}

/** Kartlarda: "★ 4,3 (1.234) Google Maps" — tek satır, kaynağı belli; kapalıyken hiçbir şey çizilmez */
export function GoogleRatingInline({ venueId }: { venueId: string }) {
  const r = useGoogleRating(venueId);
  if (!r) return null;
  return (
    <span className="g-rating" data-testid="google-puan" title="Google Maps puanı; NEYSEK değerlendirmesi değildir">
      <span className="g-rating__score tnum">★ {fmt(r.rating)}</span>
      <span className="g-rating__count tnum">({fmtCount(r.count)})</span>
      <span className="g-rating__src" translate="no">
        Google Maps
      </span>
    </span>
  );
}

/** Detay ekranında: puan + toplam değerlendirme + kaynak ibaresi + Google Maps'te yorumlara bağlantı */
export function GoogleRatingBlock({ venueId }: { venueId: string }) {
  const r = useGoogleRating(venueId);
  if (!r) return null;
  return (
    <div className="g-rating-box" data-testid="google-puan-detay">
      <div className="g-rating-box__row">
        <b className="g-rating__score tnum">★ {fmt(r.rating)}</b>
        <span className="g-rating__count tnum">{fmtCount(r.count)} değerlendirme</span>
        <span className="g-rating__src" translate="no">
          Google Maps
        </span>
      </div>
      <a className="g-rating-box__link" href={r.mapsUri} target="_blank" rel="noopener noreferrer">
        Yorumları Google Maps'te incele
      </a>
      <p className="help">Bu puan Google Maps'ten anlık okunur; NEYSEK kullanıcı değerlendirmelerinden ayrıdır ve NEYSEK'te saklanmaz.</p>
    </div>
  );
}
