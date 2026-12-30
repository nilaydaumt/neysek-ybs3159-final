/** Değerlendirme moderasyonu: bildirimler ve tüm GERÇEK değerlendirmeler (sentetik/sunum verisi burada yoktur) */
import { useState } from 'react';
import { call } from './api';
import { Pager, Status, StatusPill, trDateTime, useLoad, useUI } from './ui';

interface Review {
  id: string; overall: number; taste: number | null; price_value: number | null; service: number | null; student_friendly: number | null;
  comment: string | null; author_name: string; status: string; hidden_reason: string | null; created_at: string; updated_at: string;
  branch: { name: string } | null; reports?: { count: number }[];
}
interface Report {
  id: string; reason: string; note: string | null; status: string; resolution: string | null; created_at: string; resolved_at: string | null;
  rating: { id: string; overall: number; comment: string | null; author_name: string; status: string; hidden_reason: string | null; branch: { name: string } | null };
}
const REASON_TR: Record<string, string> = { spam: 'Spam / reklam', hakaret: 'Hakaret / nefret', alakasiz: 'İlgisiz', kisisel_bilgi: 'Kişisel bilgi', diger: 'Diğer' };
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

export function ReviewsPage() {
  const [tab, setTab] = useState<'open' | 'reviewed' | 'all'>('open');
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Değerlendirmeler</h1>
          <p className="muted small">
            Yalnız gerçek kullanıcı değerlendirmeleri. Yönetici puanı ya da yorumu değiştiremez, değerlendirme yazamaz ve silemez; yalnız gerekçeyle gizler ya da yeniden görünür yapar.
          </p>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {(
          [
            ['open', 'Açık bildirimler'],
            ['reviewed', 'Sonuçlanan bildirimler'],
            ['all', 'Tüm değerlendirmeler'],
          ] as const
        ).map(([k, t]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={'tab' + (tab === k ? ' is-on' : '')} onClick={() => setTab(k)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 'all' ? <AllReviews /> : <Reports key={tab} status={tab} />}
    </>
  );
}

function useModerate(reload: () => void) {
  const { confirm, toast } = useUI();
  return async (id: string, action: 'hide' | 'show', reportId?: string) => {
    const reason = await confirm({
      title: action === 'hide' ? 'Değerlendirme gizlensin mi?' : 'Değerlendirme yeniden görünür olsun mu?',
      text: action === 'hide' ? 'Gizlenen değerlendirme listeden ve ortalamalardan çıkar; silinmez ve yeniden görünür yapılabilir.' : 'Değerlendirme yeniden listede ve ortalamalarda yer alır.',
      ok: action === 'hide' ? 'Gizle' : 'Görünür yap',
      danger: action === 'hide',
      reason: true,
    });
    if (!reason) return;
    try {
      await call('/api/admin/reviews/moderate', { id, action, reason });
      if (reportId) await call('/api/admin/reports/resolve', { id: reportId, resolution: action === 'hide' ? 'hidden' : 'kept' });
      reload();
      toast(action === 'hide' ? 'Değerlendirme gizlendi' : 'Değerlendirme görünür', () =>
        call('/api/admin/reviews/moderate', { id, action: action === 'hide' ? 'show' : 'hide', reason: `Geri alındı (${reason})` }).then(reload),
      );
    } catch (e) {
      toast((e as Error).message);
    }
  };
}

function Reports({ status }: { status: 'open' | 'reviewed' }) {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useLoad(() => call<{ items: Report[]; total: number | null; pageSize: number }>(`/api/admin/reports?status=${status}&page=${page}`), [status, page]);
  const moderate = useModerate(reload);
  const { toast } = useUI();
  const keep = async (r: Report) => {
    try {
      await call('/api/admin/reports/resolve', { id: r.id, resolution: 'kept' });
      reload();
      toast('Bildirim kapatıldı; değerlendirme görünür kalıyor');
    } catch (e) {
      toast((e as Error).message);
    }
  };
  return (
    <>
      <Status loading={loading} error={error} retry={reload} />
      {data ? (
        <div className="stack">
          {data.items.length === 0 ? <p className="muted">{status === 'open' ? 'Açık bildirim yok.' : 'Sonuçlanan bildirim yok.'}</p> : null}
          {data.items.map((r) => (
            <div key={r.id} className="card">
              <div className="row">
                <b className="grow">
                  {r.rating.branch?.name ?? 'Şube'} · <span className="tnum">{stars(r.rating.overall)}</span>
                </b>
                <span className="pill pending">{REASON_TR[r.reason] ?? r.reason}</span>
                <StatusPill s={r.rating.status} />
              </div>
              <p>{r.rating.comment ?? <span className="muted">(yorum yok, yalnız puan)</span>}</p>
              <p className="muted small">
                Yazan: {r.rating.author_name} · bildirildi {trDateTime(r.created_at)}
                {r.note ? ` · bildirim notu: "${r.note}"` : ''}
                {r.rating.hidden_reason ? ` · gizleme gerekçesi: ${r.rating.hidden_reason}` : ''}
                {r.resolved_at ? ` · sonuç: ${r.resolution === 'hidden' ? 'gizlendi' : 'görünür bırakıldı'} (${trDateTime(r.resolved_at)})` : ''}
              </p>
              {status === 'open' ? (
                <div className="row">
                  {r.rating.status === 'visible' ? (
                    <button className="btn danger sm" onClick={() => void moderate(r.rating.id, 'hide', r.id)}>
                      Gizle ve kapat
                    </button>
                  ) : null}
                  <button className="btn secondary sm" onClick={() => void keep(r)}>
                    Uygunsuz değil, kapat
                  </button>
                </div>
              ) : null}
            </div>
          ))}
          <Pager page={page} total={data.total} size={data.pageSize} onPage={setPage} />
        </div>
      ) : null}
    </>
  );
}

function AllReviews() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const { data, error, loading, reload } = useLoad(() => call<{ items: Review[]; total: number | null; pageSize: number }>(`/api/admin/reviews?page=${page}${status ? `&status=${status}` : ''}`), [page, status]);
  const moderate = useModerate(reload);
  return (
    <>
      <div className="row" style={{ marginBottom: 10, justifyContent: 'flex-end' }}>
        <select className="inp" value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))} aria-label="Durum">
          <option value="">Tümü</option>
          <option value="visible">Görünür</option>
          <option value="hidden">Gizli</option>
        </select>
      </div>
      <Status loading={loading} error={error} retry={reload} />
      {data ? (
        <>
          <table className="tbl">
            <thead>
              <tr>
                <th>Şube</th>
                <th>Puan</th>
                <th>Yorum</th>
                <th>Yazan</th>
                <th>Tarih</th>
                <th>Durum</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="muted">
                    Değerlendirme yok.
                  </td>
                </tr>
              ) : null}
              {data.items.map((r) => (
                <tr key={r.id}>
                  <td>{r.branch?.name ?? '—'}</td>
                  <td className="tnum">
                    {stars(r.overall)}
                    <div className="muted small">
                      L {r.taste ?? '–'} · F/P {r.price_value ?? '–'} · H {r.service ?? '–'} · Ö {r.student_friendly ?? '–'}
                    </div>
                  </td>
                  <td style={{ maxWidth: 360 }}>
                    {r.comment ?? <span className="muted">—</span>}
                    {r.hidden_reason ? <div className="muted small">Gizleme gerekçesi: {r.hidden_reason}</div> : null}
                  </td>
                  <td>{r.author_name}</td>
                  <td className="tnum small">{trDateTime(r.updated_at)}</td>
                  <td>
                    <StatusPill s={r.status} />
                    {r.reports?.[0]?.count ? <div className="small">{r.reports[0].count} bildirim</div> : null}
                  </td>
                  <td>
                    {r.status === 'visible' ? (
                      <button className="btn ghost sm" onClick={() => void moderate(r.id, 'hide')}>
                        Gizle
                      </button>
                    ) : (
                      <button className="btn ghost sm" onClick={() => void moderate(r.id, 'show')}>
                        Görünür yap
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={page} total={data.total} size={data.pageSize} onPage={setPage} />
        </>
      ) : null}
    </>
  );
}
