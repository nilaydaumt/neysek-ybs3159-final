/**
 * Değerlendirme arayüzü (Aşama 6.1) — mevcut tasarım sınıfları kullanılır (rating-card, score-bar, review, sheet…).
 * Yorum metni React ile DÜZ METİN olarak basılır (HTML yorumlanmaz).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { IS_PRESENTATION } from '../../config/mode';
import { EmptyState, FoodImage, fmtScore, RatingPill, StarInput, Stars, TopBar } from '../../components/common';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { useUI } from '../../components/ui';
import { restaurantById } from '../../data/restaurants';
import { navigate } from '../../state/router';
import { useApp } from '../../state/store';
import {
  CRITERIA,
  REPORT_REASONS,
  reviewErrorText,
  reviewsApi,
  STUDENT_MIN,
  useReviewData,
  type MyReview,
  type ReviewInput,
  type ReviewItem,
  type ReviewPage,
  type Summary,
} from './data';

const trDate = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
const trShort = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });

/* ───────── Kartlardaki puan ───────── */
/**
 * M44 · Liste kartlarında "Örnek" kutucuğu her kartta tekrarlanmaz (quiet); bunun yerine listenin başında TEK bilgilendirme
 * (SampleNote) görünür. Puan yine gerçek puanla birleştirilmez; ekran okuyucu için kartta "örnek puan" metni kalır.
 */
type BadgeRef = { id: string; brandId?: string; brandWide?: boolean };
export function useAnySampleRating(items: BadgeRef[]): boolean {
  const { branches, brands, samples, status } = useReviewData();
  if (status !== 'ready') return false;
  return items.some((it) => {
    const s = it.brandWide && it.brandId ? brands[it.brandId] : branches[it.id];
    if (s && s.count > 0) return IS_PRESENTATION; // sunumdaki puanlar da örnektir
    return samples[it.id]?.avg.overall != null;
  });
}
export function SampleNote({ items }: { items: BadgeRef[] }) {
  if (!useAnySampleRating(items)) return null;
  return (
    <p className="sample-note" data-testid="ornek-puan-notu">
      <Icon name="info" size={14} />
      <span>{IS_PRESENTATION ? 'Puan ve yorumlar örnektir.' : 'Puanlar örnektir; gerçek değerlendirme değildir.'}</span>
    </p>
  );
}

export function ReviewBadge({ branchId, brandId, brandWide, quiet }: { branchId: string; brandId?: string; brandWide?: boolean; quiet?: boolean }) {
  const { branches, brands, samples, status } = useReviewData();
  const s: Summary | undefined = brandWide && brandId ? brands[brandId] : branches[branchId];
  if (status !== 'ready') return null; // yüklenmemişken "yok" denmez
  // M07: gerçek değerlendirme yoksa etiketli ÖRNEK puan (gerçek puanla asla birleştirilmez)
  const sample = !s || s.count === 0 ? samples[branchId] : undefined;
  if (sample && sample.avg.overall != null)
    return (
      <span className="rv-badge" data-sample="1" title="Örnek puan: gerçek kullanıcı değerlendirmesi değildir">
        <RatingPill value={sample.avg.overall} count={sample.count} />
        {quiet ? <span className="sr-only">örnek puan</span> : <span className="rv-sim">Örnek</span>}
      </span>
    );
  if (!s || s.count === 0)
    return (
      <span className="rv-none">
        <Icon name="star" size={13} />
        Henüz değerlendirme yok
      </span>
    );
  return (
    <span className="rv-badge">
      <RatingPill value={s.avg.overall ?? 0} count={s.count} />
      {brandWide ? <span className="muted small">marka geneli</span> : null}
      {/* Sunumdaki puanlar örnek veridir: gerçek puan gibi görünmesin */}
      {IS_PRESENTATION ? quiet ? <span className="sr-only">örnek puan</span> : <span className="rv-sim">Simülasyon</span> : null}
      {s.studentCount >= STUDENT_MIN && s.avg.studentFriendly != null ? (
        <span className="rv-student" title={`${s.studentCount} değerlendirmeden`}>
          Öğrenci dostu {fmtScore(s.avg.studentFriendly)}
        </span>
      ) : null}
    </span>
  );
}

/* ───────── Değerlendirme yazma / düzenleme ───────── */
const empty: ReviewInput = { overall: 0, taste: 0, priceValue: 0, service: 0, studentFriendly: 0, comment: '' };

export function ReviewSheet({ branchId, venueName, initial, onClose, onSaved }: { branchId: string; venueName: string; initial: ReviewItem | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useUI();
  const [v, setV] = useState<ReviewInput>(() =>
    initial
      ? { overall: initial.overall, taste: initial.taste ?? 0, priceValue: initial.priceValue ?? 0, service: initial.service ?? 0, studentFriendly: initial.studentFriendly ?? 0, comment: initial.comment ?? '' }
      : empty,
  );
  const [step, setStep] = useState<'edit' | 'check'>('edit');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const missing = CRITERIA.filter((c) => !v[c.key]);
  const text = v.comment.trim();
  const check = () => {
    if (missing.length) return setError(`Puan ver: ${missing.map((m) => m.label).join(', ')}.`);
    if (text && (text.length < 3 || text.length > 500)) return setError('Yorum 3–500 karakter arasında olmalı.');
    if (/<\s*[A-Za-z/!?]/.test(text)) return setError('Yorumda HTML ya da kod benzeri ifade kullanılamaz (ör. "<b>").');
    setError(null);
    setStep('check');
  };
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await reviewsApi.save(branchId, v);
      toast(initial ? 'Değerlendirmen güncellendi' : 'Değerlendirmen kaydedildi. Teşekkürler!');
      onSaved();
      onClose();
    } catch (e) {
      setError(reviewErrorText(e));
      setStep('edit');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={step === 'edit' ? (initial ? 'Değerlendirmeni düzenle' : 'Değerlendirme yaz') : 'Göndermeden önce kontrol et'}
      footer={
        step === 'edit' ? (
          <div className="btn-row">
            <button className="btn btn-secondary" onClick={onClose}>
              Vazgeç
            </button>
            <button className="btn btn-primary" onClick={check}>
              Kontrol et
            </button>
          </div>
        ) : (
          <div className="btn-row">
            <button className="btn btn-secondary" onClick={() => setStep('edit')} disabled={busy}>
              Düzenle
            </button>
            <button className="btn btn-primary" onClick={() => void send()} disabled={busy}>
              {busy ? 'Gönderiliyor…' : 'Gönder'}
            </button>
          </div>
        )
      }
    >
      <p className="muted small">{venueName} · yalnız bu şube için</p>
      {step === 'edit' ? (
        <>
          {CRITERIA.map((c) => (
            <div className="rv-criterion" key={c.key}>
              <span className="field-label">{c.label}</span>
              <StarInput value={v[c.key]} onChange={(n) => setV({ ...v, [c.key]: n })} label={c.label} />
            </div>
          ))}
          <label className="field">
            <span className="field-label">Yorumun (isteğe bağlı)</span>
            <textarea className="input rv-text" rows={4} maxLength={500} value={v.comment} onChange={(e) => setV({ ...v, comment: e.target.value })} placeholder="Porsiyon, fiyat, hizmet… Kişisel bilgi yazma." />
            <small className="muted rv-count">{v.comment.length}/500</small>
          </label>
          <p className="muted small">Yorumun adının kısaltılmış hâliyle (ör. "Ayşe K.") herkese açık görünür. E-posta adresin görünmez.</p>
        </>
      ) : (
        <div className="review">
          <div className="rating-card__bars">
            {CRITERIA.map((c) => (
              <div className="score-bar" key={c.key}>
                <span>{c.label}</span>
                <Stars value={v[c.key]} size={14} />
                <b className="tnum">{v[c.key]}</b>
              </div>
            ))}
          </div>
          {text ? <p className="rv-comment">{text}</p> : <p className="muted small">Yazılı yorum yok.</p>}
        </div>
      )}
      {error ? (
        <p className="help help--error" role="alert">
          {error}
        </p>
      ) : null}
    </Sheet>
  );
}

/* ───────── Bildir ───────── */
function ReportSheet({ review, onClose }: { review: ReviewItem; onClose: () => void }) {
  const { toast } = useUI();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet
      open
      onClose={onClose}
      title="Değerlendirmeyi bildir"
      footer={
        <div className="btn-row">
          <button className="btn btn-secondary" onClick={onClose}>
            Vazgeç
          </button>
          <button
            className="btn btn-primary"
            disabled={!reason || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await reviewsApi.report(review.id, reason, note);
                toast('Bildirimin alındı. Yorum incelenene kadar görünür kalır.', 'info');
                onClose();
              } catch (e) {
                setError(reviewErrorText(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            Bildir
          </button>
        </div>
      }
    >
      <div className="preset-row" role="radiogroup" aria-label="Bildirim nedeni">
        {REPORT_REASONS.map((r) => (
          <button key={r.id} role="radio" aria-checked={reason === r.id} className={'chip' + (reason === r.id ? ' is-on' : '')} onClick={() => setReason(r.id)}>
            {r.label}
          </button>
        ))}
      </div>
      <label className="field">
        <span className="field-label">Açıklama (isteğe bağlı)</span>
        <textarea className="input rv-text" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <p className="muted small">Bildirilen yorumlar otomatik silinmez; ekibimiz inceler.</p>
      {error ? (
        <p className="help help--error" role="alert">
          {error}
        </p>
      ) : null}
    </Sheet>
  );
}

/* ───────── Tek değerlendirme ───────── */
function ReviewCard({ r, onReport, onEdit, onDelete }: { r: ReviewItem; onReport?: () => void; onEdit?: () => void; onDelete?: () => void }) {
  return (
    <article className={'review' + (r.mine ? ' review--mine' : '')}>
      <header>
        <span className="avatar avatar--sm">{r.author.charAt(0).toLocaleUpperCase('tr')}</span>
        <div>
          <b>{r.mine ? `${r.author} (sen)` : r.author}</b>
          <small className="muted">
            {trDate(r.createdAt)}
            {r.edited ? ` · düzenlendi ${trDate(r.updatedAt)}` : ''}
            {IS_PRESENTATION ? ' · simülasyon verisi' : ''}
          </small>
        </div>
        <Stars value={r.overall} size={14} />
      </header>
      {r.hidden ? (
        <p className="help help--warm">Bu değerlendirme moderasyon nedeniyle gizlendi; başkalarına görünmez ve puan ortalamalarına katılmaz.</p>
      ) : null}
      {r.comment ? <p className="rv-comment">{r.comment}</p> : null}
      <footer className="muted small tnum">
        Lezzet {r.taste ?? '–'} · F/P {r.priceValue ?? '–'} · Hizmet {r.service ?? '–'} · Öğrenci dostu {r.studentFriendly ?? '–'}
      </footer>
      {onEdit || onDelete || onReport ? (
        <div className="meal-item__actions">
          {onEdit ? (
            <button className="btn btn-secondary btn-xs" onClick={onEdit}>
              Düzenle
            </button>
          ) : null}
          {onDelete ? (
            <button className="btn btn-ghost btn-xs" onClick={onDelete}>
              Sil
            </button>
          ) : null}
          {onReport ? (
            <button className="btn btn-ghost btn-xs" onClick={onReport}>
              Bildir
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/* ───────── Şube detayındaki bölüm ───────── */
export function ReviewsSection({ branchId, venueName, request }: { branchId: string; venueName: string; /** M41: değeri artınca değerlendirme yazma akışı açılır (restoran detayındaki "Değerlendir" düğmesi) */ request?: number }) {
  const { state, dispatch } = useApp();
  const { confirm, toast } = useUI();
  const account = state.session?.mode === 'account';
  const [sort, setSort] = useState<ReviewPage['sort']>('new');
  const [data, setData] = useState<{ s: 'loading' } | { s: 'error'; text: string } | { s: 'ok'; page: number; v: ReviewPage; items: ReviewItem[] }>({ s: 'loading' });
  const [more, setMore] = useState(false);
  const [writing, setWriting] = useState(false);
  const [reporting, setReporting] = useState<ReviewItem | null>(null);
  // Aşama 7.0.1: önce ilk 4 yorum; "Tüm değerlendirmeleri gör" ile sıralama ve sayfalama açılır
  const [expanded, setExpanded] = useState(false);

  const load = useCallback(
    (page = 1) => {
      if (page === 1) setData({ s: 'loading' });
      else setMore(true);
      reviewsApi
        .list(branchId, sort, page)
        .then((v) => setData((d) => ({ s: 'ok', page, v, items: page === 1 || d.s !== 'ok' ? v.items : [...d.items, ...v.items] })))
        .catch((e) => (page === 1 ? setData({ s: 'error', text: reviewErrorText(e) }) : toast(reviewErrorText(e), 'info')))
        .finally(() => setMore(false));
    },
    [branchId, sort, toast],
  );
  useEffect(() => load(1), [load]);

  const write = async () => {
    if (account) return setWriting(true);
    if (await confirm({ title: 'Giriş yapman gerekiyor', text: 'Değerlendirmeleri herkes okuyabilir; yazmak için hesabınla giriş yapmalısın. Misafir verilerin bu cihazda kalır.', confirmLabel: 'Giriş yap' })) {
      dispatch({ type: 'LOGOUT' });
      navigate('/auth?mode=login');
    }
  };
  // M41: dışarıdan gelen "Değerlendir" isteği — sunumda örnek değerlendirmeler vardır, yazma kapalıdır (yalnız bölüme kaydırılır)
  const asked = useRef(request ?? 0);
  useEffect(() => {
    if (!request || request === asked.current) return;
    asked.current = request;
    if (!IS_PRESENTATION) void write();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);
  const mine = data.s === 'ok' ? data.v.mine : null;
  /** Boş durum kartı kendi "Değerlendir" düğmesini gösteriyor mu (başlıktaki düğme o zaman tekrarlanmaz) */
  const emptyCta = data.s === 'ok' && data.items.length === 0 && !mine;
  const remove = async () => {
    if (!(await confirm({ title: 'Değerlendirmen silinsin mi?', text: 'Yıldızların ve yorumun bu şubeden kaldırılır; ortalamalar yeniden hesaplanır.', confirmLabel: 'Sil', danger: true }))) return;
    try {
      await reviewsApi.remove(branchId);
      toast('Değerlendirmen silindi');
      load(1);
    } catch (e) {
      toast(reviewErrorText(e), 'info');
    }
  };
  const s = data.s === 'ok' ? data.v.summary : null;
  // M07: yalnız gerçek değerlendirme yokken gösterilen, etiketli örnek puan özeti
  // Kaynak, açılışta bir kez yüklenen özet deposudur (gerçek ve örnek özetler ayrı alanlardadır)
  const rd = useReviewData();
  const sampleS = rd.status === 'ready' && !(rd.branches[branchId]?.count) && !(s && s.count > 0) ? (rd.samples[branchId] ?? null) : null;

  return (
    <>
      <div className="section-head">
        <div>
          <h2>
            Değerlendirmeler {IS_PRESENTATION ? <span className="badge badge--est">Örnek değerlendirmeler</span> : null}
          </h2>
          <p className="muted small">{IS_PRESENTATION ? 'Sunum için hazırlanmış örneklerdir; gerçek müşteri yorumu değildir.' : 'Yalnız bu şubenin gerçek kullanıcı değerlendirmeleri'}</p>
        </div>
        {/* M20: tek "Değerlendir" düğmesi. Henüz değerlendirme yoksa çağrı boş durum kartındadır; kendi değerlendirmen varsa
            "Düzenle / Sil" o kartın üzerindedir → başlıkta ikinci bir düğme gösterilmez. */}
        {IS_PRESENTATION || mine || emptyCta ? null : (
          <button className="btn btn-secondary btn-sm" onClick={() => void write()}>
            <Icon name="star" size={16} />
            Değerlendir
          </button>
        )}
      </div>

      {/* M20: bölümün kartları tek akışta, aralarında eşit boşlukla (styles/theme.css › .rv-flow) */}
      <div className="rv-flow">
      {sampleS && !IS_PRESENTATION ? (
        <section className="card rv-criteria rv-sample" aria-label="Örnek puanlar" data-testid="ornek-puan">
          <p className="rv-sample__head">
            <span className="badge badge--est">Örnek puanlar</span>
            <b className="tnum">
              <Icon name="star-fill" size={14} /> {fmtScore(sampleS.avg.overall ?? 0)}
            </b>
          </p>
          <p className="muted small rv-sample__note">Gerçek kullanıcı değerlendirmesi değildir; bu şube için henüz gerçek değerlendirme yok.</p>
          <div className="rating-card__bars">
            {(
              [
                ['Fiyat-performans', sampleS.avg.priceValue],
                ['Öğrenci dostu', sampleS.avg.studentFriendly],
                ['Lezzet', sampleS.avg.taste],
                ['Hizmet kalitesi', sampleS.avg.service],
              ] as [string, number | null][]
            ).map(([label, v]) => (
              <div className="score-bar" key={label}>
                <span>{label}</span>
                <span className="score-bar__track">
                  <span style={{ width: `${((v ?? 0) / 5) * 100}%` }} />
                </span>
                <b className="tnum">{v == null ? '–' : fmtScore(v)}</b>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {data.s === 'loading' ? (
        <p className="result-count muted small" role="status">
          Değerlendirmeler yükleniyor…
        </p>
      ) : data.s === 'error' ? (
        <EmptyState icon="refresh" title="Değerlendirmeler yüklenemedi" text={data.text} action={<button className="btn btn-secondary btn-sm" onClick={() => load(1)}>Yeniden dene</button>} />
      ) : (
        <>
          {s && s.count > 0 ? (
            <section className="card rating-card" aria-label="Puan özeti">
              <div className="rating-card__big">
                <strong className="tnum">{fmtScore(s.avg.overall ?? 0)}</strong>
                <Stars value={s.avg.overall ?? 0} size={16} />
                <small className="muted">{s.count} değerlendirme</small>
              </div>
              <div className="rating-card__bars">
                {[5, 4, 3, 2, 1].map((n) => (
                  <div className="score-bar" key={n}>
                    <span>{n} yıldız</span>
                    <span className="score-bar__track">
                      <span style={{ width: `${(s.dist[n - 1] / s.count) * 100}%` }} />
                    </span>
                    <b className="tnum">{s.dist[n - 1]}</b>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          {s && s.count > 0 ? (
            <section className="card rv-criteria" aria-label="Kriter ortalamaları">
              <div className="rating-card__bars">
                {(
                  [
                    ['Lezzet', s.avg.taste],
                    ['Fiyat-performans', s.avg.priceValue],
                    ['Hizmet kalitesi', s.avg.service],
                    ['Öğrenci dostu', s.avg.studentFriendly],
                  ] as [string, number | null][]
                ).map(([label, v]) => (
                  <div className="score-bar" key={label}>
                    <span>{label}</span>
                    <span className="score-bar__track">
                      <span style={{ width: `${((v ?? 0) / 5) * 100}%` }} />
                    </span>
                    <b className="tnum">{v == null ? '–' : fmtScore(v)}</b>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {mine ? (
            <div className="rv-mine">
              <h3 className="h4">Senin değerlendirmen</h3>
              <ReviewCard r={mine} onEdit={() => setWriting(true)} onDelete={() => void remove()} />
            </div>
          ) : null}

          {data.items.length === 0 && !mine ? (
            <EmptyState
              icon="message"
              title="Henüz değerlendirme yok"
              text="Bu şubeyi ilk değerlendiren sen ol."
              action={
                IS_PRESENTATION ? undefined : (
                  <button className="btn btn-primary btn-sm" onClick={() => void write()}>
                    <Icon name="star" size={16} /> Değerlendir
                  </button>
                )
              }
            />
          ) : data.items.filter((r) => !r.mine).length ? (
            <>
              {expanded ? (
              <div className="preset-row" role="radiogroup" aria-label="Sıralama">
                {(
                  [
                    ['new', 'En yeni'],
                    ['high', 'En yüksek puan'],
                    ['low', 'En düşük puan'],
                  ] as const
                ).map(([id, label]) => (
                  <button key={id} role="radio" aria-checked={sort === id} className={'chip' + (sort === id ? ' is-on' : '')} onClick={() => setSort(id)}>
                    {label}
                  </button>
                ))}
              </div>
              ) : null}
              <div className="stack">
                {data.items
                  .filter((r) => !r.mine)
                  .slice(0, expanded ? undefined : 4)
                  .map((r) => (
                    <ReviewCard key={r.id} r={r} onReport={account ? () => setReporting(r) : undefined} />
                  ))}
              </div>
              {!expanded && data.items.filter((r) => !r.mine).length > 4 ? (
                <button className="btn btn-secondary btn-sm btn-block" onClick={() => setExpanded(true)}>
                  Tüm değerlendirmeleri gör{s ? ` (${s.count})` : ''}
                </button>
              ) : expanded && data.v.hasMore ? (
                <button className="link-btn link-btn--center" disabled={more} onClick={() => load(data.page + 1)}>
                  {more ? 'Yükleniyor…' : 'Daha fazla göster'}
                </button>
              ) : null}
            </>
          ) : null}
        </>
      )}
      </div>
      {writing ? <ReviewSheet branchId={branchId} venueName={venueName} initial={mine} onClose={() => setWriting(false)} onSaved={() => load(1)} /> : null}
      {reporting ? <ReportSheet review={reporting} onClose={() => setReporting(null)} /> : null}
    </>
  );
}

/* ───────── Profil › Değerlendirmelerim ───────── */
export function MyReviews() {
  const { confirm, toast } = useUI();
  const [data, setData] = useState<{ s: 'loading' } | { s: 'error'; text: string } | { s: 'ok'; items: MyReview[] }>({ s: 'loading' });
  const [editing, setEditing] = useState<MyReview | null>(null);
  const load = useCallback(() => {
    setData({ s: 'loading' });
    reviewsApi
      .mine()
      .then((r) => setData({ s: 'ok', items: r.items }))
      .catch((e) => setData({ s: 'error', text: reviewErrorText(e) }));
  }, []);
  useEffect(load, [load]);
  return (
    <div className="screen screen-in">
      <TopBar title="Değerlendirmelerim" back />
      {data.s === 'loading' ? (
        <p className="result-count muted small">Yükleniyor…</p>
      ) : data.s === 'error' ? (
        <EmptyState icon="refresh" title="Yüklenemedi" text={data.text} action={<button className="btn btn-secondary btn-sm" onClick={load}>Yeniden dene</button>} />
      ) : data.items.length === 0 ? (
        <EmptyState icon="star" title="Henüz değerlendirme yazmadın" text="Bir işletmenin sayfasından değerlendirme yazabilirsin." />
      ) : (
        <div className="stack">
          {data.items.map((r) => (
            <div key={r.id}>
              <button className="link-btn" onClick={() => navigate('/venue/' + encodeURIComponent(r.branchId))}>
                {r.branchName} <Icon name="chevron-right" size={14} />
              </button>
              <ReviewCard
                r={r}
                onEdit={() => setEditing(r)}
                onDelete={async () => {
                  if (!(await confirm({ title: 'Değerlendirme silinsin mi?', text: `${r.branchName} için yıldızların ve yorumun silinir.`, confirmLabel: 'Sil', danger: true }))) return;
                  try {
                    await reviewsApi.remove(r.branchId);
                    toast('Değerlendirme silindi');
                    load();
                  } catch (e) {
                    toast(reviewErrorText(e), 'info');
                  }
                }}
              />
            </div>
          ))}
        </div>
      )}
      <p className="help">Hesabını silersen değerlendirmelerin ve yorumların da kalıcı olarak silinir.</p>
      {editing ? <ReviewSheet branchId={editing.branchId} venueName={editing.branchName} initial={editing} onClose={() => setEditing(null)} onSaved={load} /> : null}
    </div>
  );
}

/* ───────── Haftanın Öğrenci Dostu (gerçek veri) ───────── */
export function RealWeeklySection({ showHow = true }: { showHow?: boolean }) {
  const { weekly, weeklyStatus } = useReviewData();
  // M07: gerçek kazanan önceliklidir; yoksa etiketli örnek kazanan (örnek puanlar gerçek hesaba girmez)
  const isSample = !weekly?.winner && !!weekly?.sampleWinner;
  const w = weekly?.winner ?? weekly?.sampleWinner;
  const r = w ? restaurantById(w.branchId) : undefined;
  return (
    <section className="weekly" aria-label="Haftanın Öğrenci Dostu">
      <div className="weekly__ribbon">
        <Icon name="trophy" size={18} />
        Haftanın Öğrenci Dostu
        {weekly ? (
          <span className="weekly__dates">
            {trShort(weekly.week.start)} – {trShort(weekly.week.end)}
            {IS_PRESENTATION ? ' · simülasyon verisi' : isSample ? ' · örnek kazanan' : ''}
          </span>
        ) : null}
      </div>
      {isSample ? (
        <p className="notice notice--soft weekly__sample" data-testid="ornek-kazanan">
          <Icon name="info" size={18} />
          <span>
            <b>Örnek kazanan.</b> Bu hafta yeterli gerçek değerlendirme yok. Aşağıdaki sonuç örnek puanlarla hesaplandı; gerçek kullanıcı değerlendirmesi değildir ve gerçek kazanan
            hesabına katılmaz.
          </span>
        </p>
      ) : null}
      {w ? (
        <button className="weekly__card" onClick={() => navigate('/venue/' + encodeURIComponent(w.branchId))}>
          <FoodImage images={r?.images?.length ? r.images : w.cover?.kind === 'library' ? [w.cover.key] : []} alt={w.name} className="weekly__img" label />
          <div className="weekly__body">
            <div className="weekly__title">
              <h3>{w.name}</h3>
            </div>
            <div className="weekly__scores">
              <span>
                <b className="tnum">{fmtScore(w.score)}</b>
                <small>Öğrenci dostu puanı</small>
              </span>
              <span>
                <b className="tnum">{w.count}</b>
                <small>Değerlendirme</small>
              </span>
            </div>
            <span className="btn btn-secondary btn-xs">Restoranı incele</span>
          </div>
        </button>
      ) : (
        <div className="weekly__empty">
          <Icon name="trophy" size={28} />
          <p>Bu haftanın öğrenci dostu henüz belirlenmedi.</p>
          <small className="muted">
            {weeklyStatus === 'error'
              ? 'Değerlendirme verisine şu an ulaşılamıyor.'
              : `Bir şubenin seçilebilmesi için hafta içinde en az ${weekly?.rule.minReviews ?? 5} farklı kullanıcıdan değerlendirme alması gerekir.`}
          </small>
        </div>
      )}
      {showHow ? (
        <button className="weekly__how" onClick={() => navigate('/weekly')}>
          <Icon name="info" size={16} />
          <span>
            {IS_PRESENTATION ? 'Sunum modu: simülasyon değerlendirmeleriyle hesaplanır' : 'Gerçek kullanıcı değerlendirmeleriyle hesaplanır'} · <b>Haftanın Öğrenci Dostu nasıl seçiliyor?</b>
          </span>
        </button>
      ) : null}
    </section>
  );
}

export function RealWeeklyScreen() {
  const { weekly } = useReviewData();
  const w = weekly?.winner ?? weekly?.sampleWinner;
  const rule = weekly?.rule;
  const pct = (n: number) => `%${Math.round(n * 100)}`;
  const f2 = (n: number) => n.toFixed(2).replace('.', ',');
  return (
    <div className="screen screen-in">
      <TopBar back title="Haftanın Öğrenci Dostu" subtitle={weekly ? `${trShort(weekly.week.start)} – ${trShort(weekly.week.end)}` : undefined} />
      <RealWeeklySection showHow={false} />
      {w && rule ? (
        <section className="card">
          <h2 className="h3">Skor nasıl oluştu?</h2>
          <div className="contrib">
            {(
              [
                ['Fiyat-performans', rule.weights.priceValue, w.avg.priceValue],
                ['Öğrenci dostu', rule.weights.studentFriendly, w.avg.studentFriendly],
                ['Lezzet', rule.weights.taste, w.avg.taste],
                ['Hizmet kalitesi', rule.weights.service, w.avg.service],
              ] as [string, number, number][]
            ).map(([label, weight, v]) => (
              <div className="contrib__row" key={label}>
                <div className="contrib__label">
                  <b>{label}</b>
                  <small className="muted tnum">
                    {pct(weight)} · haftalık ortalama {f2(v)}
                  </small>
                </div>
                <span className="score-bar__track">
                  <span style={{ width: `${(v / 5) * 100}%` }} />
                </span>
              </div>
            ))}
          </div>
          <p className="help">
            Bileşik skor: <b className="tnum">{f2(w.score)}</b> / 5 · {w.count} farklı kullanıcının değerlendirmesi
          </p>
        </section>
      ) : null}
      <section className="card method">
        <h2 className="h3">Yöntem</h2>
        {IS_PRESENTATION ? (
          <p>
            <b>Sunum modu:</b> işletme adları, menüler ve fiyatlar gerçektir; bu ekrandaki puan ve yorumlar ise yöntemi göstermek için üretilmiş SİMÜLASYON verisidir ve gerçek müşteri
            deneyimini yansıtmaz. Yöntem gerçek uygulamadakiyle aynıdır; gerçek uygulamada simülasyon verisi hiçbir hesaba katılmaz ve yalnız NEYSEK kullanıcılarının gerçek değerlendirmeleri sayılır.
          </p>
        ) : (
          <p>Rastgele seçim, ayrı oylama ya da örnek veri yoktur. Skor, NEYSEK kullanıcılarının şubelere verdiği gerçek değerlendirmelerden hesaplanır.</p>
        )}
        <p>
          <b>Skor</b> = %40 Fiyat-performans + %30 Öğrenci dostu + %20 Lezzet + %10 Hizmet kalitesi
        </p>
        <ul>
          <li>
            <b>Dönem</b>: tamamlanan son takvim haftası, Türkiye saatiyle pazartesi 00:00 – pazar 23:59. Bu hafta içinde yazılan ya da güncellenen değerlendirmeler sayılır.
          </li>
          <li>
            <b>Asgari şart</b>: şubenin o hafta en az {rule?.minReviews ?? 5} farklı kullanıcıdan değerlendirme alması. Her kullanıcının bir şubede tek değerlendirmesi vardır. Şartı sağlayan şube
            yoksa kazanan ilan edilmez.
          </li>
          <li>
            <b>Az veri dengesi</b>: her kriter, Bayes ortalamasıyla haftanın genel ortalamasına doğru dengelenir: (n·x̄ + {rule?.priorWeight ?? 5}·C) / (n + {rule?.priorWeight ?? 5}). Az
            değerlendirmeli şube uç puanla öne geçemez.
          </li>
          <li>
            <b>Hariç tutulanlar</b>:{' '}
            {IS_PRESENTATION
              ? 'moderasyonla gizlenen yorumlar (simülasyon verisinde gizlenmiş spam örnekleri de vardır ve hesaba katılmaz). Gerçek uygulamada simülasyon (sentetik) değerlendirmeleri de tamamen hariçtir.'
              : 'moderasyonla gizlenen yorumlar ve örnek (sentetik) değerlendirmeler.'}{' '}
            Şubeler ayrı değerlendirilir; aynı markanın şubeleri birleştirilmez.
          </li>
        </ul>
      </section>
    </div>
  );
}
