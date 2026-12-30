import { StudentBadge } from '../components/cards';
import { IS_DEMO } from '../config/mode';
import { DemoNote, FoodImage, fmtScore, TopBar } from '../components/common';
import { Icon } from '../components/Icon';
import { restaurantById } from '../data/restaurants';
import { formatShortDate, weekRange } from '../lib/date';
import { isStudentFriendly, RANKING, toPercent } from '../lib/ranking';
import { navigate } from '../state/router';
import { useApp } from '../state/store';

const f2 = (n: number) => n.toFixed(2).replace('.', ',');

/* ───────── Ekran 11 — Haftanın Öğrenci Dostu (yöntem ve sıralama) ───────── */

export function Weekly() {
  const { weekly, stats } = useApp();
  const wr = weekRange();
  const w = weekly.winner;
  const r = w ? restaurantById(w.id) : undefined;
  const W = RANKING.WEIGHTS;
  const parts = w
    ? [
        { label: 'Fiyat / performans', weight: W.value, value: w.bayes.value },
        { label: 'Genel memnuniyet', weight: W.overall, value: w.bayes.overall },
        { label: 'Lezzet', weight: W.taste, value: w.bayes.taste },
        { label: 'Güncel değerlendirmeler', weight: W.recent, value: w.recentScore },
      ]
    : [];

  return (
    <div className="screen screen-in">
      <TopBar back title="Haftanın Öğrenci Dostu" subtitle={`${formatShortDate(wr.start)} – ${formatShortDate(wr.end)}`} />

      {w && r ? (
        <button className="weekly-hero" onClick={() => navigate(`/restaurant/${r.id}`)}>
          <FoodImage images={r.images} alt={r.name} className="weekly-hero__img" label />
          <div className="weekly-hero__body">
            <span className="badge badge--weekly">
              <Icon name="trophy" size={14} /> Bu haftanın seçimi
            </span>
            <h2 className="h2">{r.name}</h2>
            <p className="muted small">{r.tagline}</p>
            <div className="weekly-hero__score">
              <strong className="tnum">{f2(w.score)}</strong>
              <span className="muted small">/ 5 bileşik skor · {toPercent(w.score)}/100</span>
              {isStudentFriendly(r, stats.get(r.id)) ? <StudentBadge small /> : null}
            </div>
          </div>
        </button>
      ) : (
        <div className="card weekly__empty">
          <Icon name="trophy" size={28} />
          <p>Bu haftanın öğrenci dostu henüz belirlenmedi.</p>
          <small className="muted">Eşiği geçen yeterli sayıda güncel değerlendirme yok.</small>
        </div>
      )}

      {w ? (
        <section className="card">
          <h2 className="h3">Skor nasıl oluştu?</h2>
          <div className="contrib">
            {parts.map((p) => (
              <div className="contrib__row" key={p.label}>
                <div className="contrib__label">
                  <b>{p.label}</b>
                  <small className="muted tnum">
                    %{Math.round(p.weight * 100)} × {f2(p.value)} = {f2(p.weight * p.value)}
                  </small>
                </div>
                <span className="score-bar__track">
                  <span style={{ width: `${(p.value / 5) * 100}%` }} />
                </span>
              </div>
            ))}
          </div>
          <p className="help">Toplam: {parts.map((p) => f2(p.weight * p.value)).join(' + ')} = <b className="tnum">{f2(w.score)}</b></p>
        </section>
      ) : null}

      <section className="card">
        <h2 className="h3">Sıralama</h2>
        <ol className="rank-list">
          {weekly.ranking.map((s, i) => {
            const rr = restaurantById(s.id)!;
            return (
              <li key={s.id}>
                <button onClick={() => navigate(`/restaurant/${s.id}`)}>
                  <span className={'rank-list__pos' + (i === 0 ? ' is-first' : '')}>{i + 1}</span>
                  <span className="rank-list__name">
                    <b>{rr.name}</b>
                    <small className="muted tnum">
                      {s.windowCount} değerlendirme · son 30 gün {s.recentCount}
                    </small>
                  </span>
                  <b className="tnum">{f2(s.score)}</b>
                </button>
              </li>
            );
          })}
        </ol>
        {weekly.ineligible.length ? (
          <>
            <h3 className="h4">Hesaplamaya alınmayanlar</h3>
            <ul className="inelig">
              {weekly.ineligible.map((s) => (
                <li key={s.id}>
                  <b>{restaurantById(s.id)?.name}</b>
                  <span className="muted small">
                    {s.ineligibleReason} {s.count > 0 ? `Ortalaması ${fmtScore(s.avg.overall)} olsa da az veriyle haksız avantaj sağlamaması için dahil edilmedi.` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>

      <section className="card method">
        <h2 className="h3">Yöntem</h2>
        <p>Rastgele seçim ya da ayrı bir oylama yoktur. Skor, kullanıcıların restoranlara verdiği değerlendirmelerden hesaplanır:</p>
        <p className="formula">Skor = 0,40·FP + 0,30·GM + 0,20·L + 0,10·G</p>
        <ul>
          <li>
            <b>FP, GM, L</b> — son {RANKING.WINDOW_DAYS} gündeki Fiyat/Performans, Genel memnuniyet ve Lezzet puanlarının Bayes ortalaması:
            <span className="formula">(n·x̄ + {RANKING.PRIOR_M}·C) / (n + {RANKING.PRIOR_M})</span>
            C, aynı dönemde tüm restoranların genel ortalamasıdır. Az değerlendirmesi olan restoranın puanı genel ortalamaya doğru çekilir.
          </li>
          <li>
            <b>G — Güncel değerlendirmeler</b>: son {RANKING.RECENT_DAYS} gündeki genel memnuniyet puanlarının zaman ağırlıklı ortalaması. Her puanın ağırlığı
            <span className="formula">w = 0,5^(gün / {RANKING.HALF_LIFE_DAYS})</span>
            (14 günlük yarı ömür; bugün yazılan puan 1, 14 gün önceki 0,5 ağırlık alır), {RANKING.PRIOR_RECENT_M} puanlık genel ortalama ile dengelenir.
          </li>
          <li>
            <b>Asgari eşik</b>: son {RANKING.WINDOW_DAYS} günde en az {RANKING.MIN_REVIEWS}, son {RANKING.RECENT_DAYS} günde en az {RANKING.MIN_RECENT} değerlendirme. Eşiği geçen
            restoran yoksa “henüz belirlenmedi” gösterilir. Eşitlikte daha çok değerlendirmesi olan önde gelir.
          </li>
          <li>
            <b>Öğrenci Dostu rozeti</b>: Bayes F/P puanı en az {fmtScore(RANKING.STUDENT_FRIENDLY_VALUE)} ve menüde 100 ₺ ya da altında ana yemek bulunması.
          </li>
        </ul>
      </section>

      <DemoNote icon="info">
        {IS_DEMO
          ? 'Prototipte gerçek kullanıcı verisi yoktur; gösterilen ödül örnek değerlendirmelere dayanır. Senin bu cihazda yaptığın değerlendirmeler de hesaba katılır.'
          : 'Henüz gerçek kullanıcı değerlendirmesi toplanmıyor; ödül, değerlendirme sistemi açıldığında ve eşik sağlandığında verilecek. Sahte ya da örnek puan kullanılmaz.'}
      </DemoNote>
    </div>
  );
}
