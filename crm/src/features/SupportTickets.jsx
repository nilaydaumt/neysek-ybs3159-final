import { Notice } from '../components/WorkspaceTools';
import { priority, duration, Calendar } from '../components/Insights';
import { monthSeries } from '../components/Metric';
import { Panels, Gauge } from '../components/Premium';
import { useId, useState } from 'react';
import { Board } from '../components/Board';
import { Chart, Stats, buckets, percent } from '../components/Visuals';
import { ticketResolutionHours } from '../domain/crmMetrics';

import {
  followUpStatus,
  supportAgents,
  supportReference,
  supportRepository,
} from '../data/supportRepository';
import { dateOf, isCrmDate } from '../domain/crmDates';
import { simulation } from '../domain/simulation';
import { displayField, labelFor } from './recordPresentation';

const statusOptions = ['Open', 'InProgress', 'Resolved'];
const priorityOptions = ['Low', 'Medium', 'High'];

export function TicketEditor({ ticket, role }) {
  const [original, setOriginal] = useState(ticket);
  const [status, setStatus] = useState(ticket.Status);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState(null);
  const id = useId();
  function save(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      supportRepository.save(
        ticket.TicketID,
        { ...values, ResolutionNotes: values.ResolutionNotes ?? '' },
        role,
        original,
      );
      const updated = supportRepository.getSnapshot().find(({ TicketID }) => TicketID === ticket.TicketID);
      setOriginal(updated);
      setDirty(false);
      setMessage({ text: 'Değişiklikler bu tarayıcıya kaydedildi.' });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : 'Kayıt yapılamadı.' });
    }
  }

  return (
    <form
      data-dirty={dirty || undefined}
      onChange={() => {
        setDirty(true);
        setMessage(null);
      }}
      className="support-editor"
      onSubmit={save}
      aria-labelledby={id}
    >
      <h3 id={id}>Talebi düzenle</h3>
      <div className="support-fields">
        <label className="field">
          Talep durumu
          <select name="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
            {statusOptions.map((item) => (
              <option value={item} key={item}>
                {labelFor(item)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Öncelik
          <select name="Priority" defaultValue={ticket.Priority}>
            {priorityOptions.map((item) => (
              <option value={item} key={item}>
                {labelFor(item)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Sorumlu çalışan
          <select name="Assignee" defaultValue={ticket.Assignee}>
            {supportAgents.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Takip tarihi
          <input
            name="FollowUpDate"
            type="date"
            min={dateOf(ticket.CreatedAt)}
            max="2027-12-31"
            defaultValue={ticket.FollowUpDate}
          />
        </label>
      </div>
      <p className="muted">Takip tarihini silmek için alanı boş bırakıp kaydedin.</p>
      <label className="field">
        Yapılan işlem
        <textarea name="ActionNotes" defaultValue={ticket.ActionNotes} maxLength={2000} rows={3} required />
      </label>
      {status === 'Resolved' && (
        <label className="field">
          Çözüm açıklaması
          <textarea
            name="ResolutionNotes"
            defaultValue={ticket.ResolutionNotes ?? ''}
            maxLength={2000}
            rows={3}
            required
          />
        </label>
      )}
      {status === 'Resolved' && !ticket.ResolvedAt && (
        <p className="muted">
          Çözüm tarihi simülasyon günü ({displayField('Date', supportReference)}) olarak kaydedilir.
        </p>
      )}
      {status !== 'Resolved' && ticket.ResolvedAt && (
        <p className="muted">Yeniden açıldığında çözüm zamanı ve açıklaması temizlenir.</p>
      )}
      <button className="button primary" type="submit">
        Talep değişikliklerini kaydet
      </button>
      {dirty && <small className="dirty">Kaydedilmemiş değişiklikler</small>}
      <Notice message={message} />
    </form>
  );
}

export function SupportTickets({ module, tickets, role, referenceDate }) {
  const [reference, setReference] = useState(referenceDate);

  const [date, setDate] = useState('');
  const asOf =
    isCrmDate(reference) && reference >= simulation.dataStart && reference <= simulation.dataEnd
      ? reference
      : referenceDate;
  const source = tickets
    .filter((t) => dateOf(t.CreatedAt) <= asOf && (!date || t.FollowUpDate === date))
    .map((t) => ({ ...t, FollowUpStatus: followUpStatus(t, asOf) }));
  return (
    <>
      <p className="muted">Güncel durum · takipler değerlendirme tarihine göre</p>
      <Board
        key={reference + date}
        rows={source}
        revision={tickets}
        title="Destek talepleri"
        reference={asOf}
        rowKey="TicketID"
        searchLabel="Talep ara"
        reset={() => {
          setDate('');
          setReference(referenceDate);
        }}
        fields={{
          ...module.columns,
          Assignee: 'Sorumlu',
          FollowUpDate: 'Takip tarihi',
          FollowUpStatus: 'Takip durumu',
        }}
        filters={{
          Category: 'Kategori',
          Priority: 'Öncelik',
          Assignee: 'Sorumlu',
          Status: 'Talep durumu',
          FollowUpStatus: 'Takip durumu',
        }}
        extra={
          <>
            <label className="field">
              Değerlendirme tarihi
              <input
                type="date"
                min={simulation.dataStart}
                max={simulation.dataEnd}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </label>
            <label className="field">
              Takip tarihi
              <input
                type="date"
                min={simulation.dataStart}
                max="2027-12-31"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          </>
        }
      >
        {(rows, pick) => {
          const solved = rows.filter((r) => r.Status === 'Resolved');
          const pending = rows.filter((r) => r.Status !== 'Resolved');
          const opened = rows.filter((t) => t.Status === 'Open'),
            high = rows.filter((t) => t.Priority === 'High'),
            late = rows.filter((t) => t.FollowUpStatus === 'Gecikti');
          const hours = solved.map(ticketResolutionHours).filter(Number.isFinite);
          return (
            <>
              <Stats
                family="service"
                visuals={[
                  {
                    kind: 'area',
                    values: monthSeries(rows, 'CreatedAt', +asOf.slice(5, 7)),
                    label: 'Aylık açılışlar',
                  },
                  {
                    ratio: rows.length ? solved.length / rows.length : null,
                    label: 'Sonuçlanan talepler',
                    tone: '#187b68',
                  },
                  {
                    kind: 'segments',
                    ratio: rows.length ? pending.length / rows.length : null,
                    label: 'Bekleyen payı',
                  },
                  {
                    kind: 'semi',
                    ratio: rows.length ? solved.length / rows.length : null,
                    label: 'Çözülen / toplam',
                    tone: '#187b68',
                  },
                ]}
                items={[
                  ['Toplam talep', rows.length, () => pick('Tümü', rows)],
                  ['Çözülen', solved.length, () => pick('Çözülen', solved)],
                  [
                    'Çözüm bekleyen',
                    pending.length,
                    () => pick('Çözüm bekleyen', pending),
                    'Açık + işlemde',
                  ],
                  [
                    'Çözüm oranı',
                    percent(rows.length ? solved.length / rows.length : null),
                    () => pick('Çözülen', solved),
                  ],
                ]}
              />
              <Stats
                family="support"
                items={[
                  ['Açık talepler', opened.length, () => pick('Açık', opened)],
                  ['Yüksek öncelik', high.length, () => pick('Yüksek', high)],
                  [
                    'Ort. çözüm',
                    hours.length
                      ? (hours.reduce((a, b) => a + b, 0) / hours.length).toLocaleString('tr-TR', {
                          maximumFractionDigits: 2,
                        }) + ' sa.'
                      : '—',
                    () => pick('Çözülen', solved),
                  ],
                  ['Geciken takip', late.length, () => pick('Gecikti', late)],
                ]}
                visuals={[
                  priority(opened),
                  {
                    kind: 'semi',
                    ratio: high.length / rows.length,
                    tone: '#cc4459',
                    label: 'Tüm taleplerde pay',
                  },
                  duration(solved),
                  {
                    kind: 'segments',
                    ratio: late.length / pending.length,
                    tone: '#cc4459',
                    label: 'Bekleyenlerde pay',
                  },
                ]}
              />
              <div className="statusKey">
                {priorityOptions.map((k, i) => (
                  <span key={k}>
                    <i style={{ background: ['#477ed8', '#e99a45', '#d95362'][i] }} />
                    {labelFor(k)} öncelik
                  </span>
                ))}
              </div>
              <div className="pills">
                {[
                  ...['Gecikti', 'Bugün', 'Yaklaşıyor'].map((l) => [
                    l,
                    rows.filter((r) => r.FollowUpStatus === l),
                  ]),
                ].map(([l, g]) => (
                  <button className="followTile" key={l} data-status={l} onClick={() => pick(l, g)}>
                    {l} <b>{g.length}</b>
                  </button>
                ))}
              </div>
              <Panels labels={['Talep dağılımı', 'Takip ve öncelik', 'Süreç ve ekip']}>
                <div className="charts supportCharts">
                  <section className="card viz">
                    <h3>Çözüm performansı</h3>
                    <Gauge
                      ratio={rows.length ? solved.length / rows.length : null}
                      label="Çözülen talepler"
                    />
                    <div className="pills">
                      {['Open', 'InProgress'].map((k) => {
                        const g = rows.filter((t) => t.Status === k);
                        return (
                          <button key={k} onClick={() => pick(labelFor(k), g)}>
                            {labelFor(k)} · {g.length}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                  <Chart title="Talep durumları" kind="ring" data={buckets(rows, 'Status', pick)} />
                  <Chart title="Sorun kategorileri" kind="bar" data={buckets(rows, 'Category', pick)} />
                </div>
                <div className="charts">
                  <Calendar rows={rows} pick={pick} date={asOf} />
                  <Chart kind="segment" title="Öncelik dağılımı" data={buckets(rows, 'Priority', pick)} />
                </div>
                <div className="charts">
                  <Chart
                    title="Aylık talep hareketi"
                    kind="line"
                    series={['Açılış', 'Çözüm']}
                    note="Değerlendirme tarihine kadar"
                    data={Array.from({ length: Number(asOf.slice(5, 7)) }, (_, i) => {
                      const m = asOf.slice(0, 5) + String(i + 1).padStart(2, '0');
                      const g = ['CreatedAt', 'ResolvedAt'].map((k) =>
                        rows.filter((r) => r[k]?.startsWith(m) && dateOf(r[k]) <= asOf),
                      );
                      return [m.slice(5), g.map((x) => x.length), () => pick(m, g.flat())];
                    })}
                  />
                  <Chart
                    title="Önceliğe göre çözüm"
                    kind="bands"
                    series={['Çözüldü', 'Bekliyor']}
                    data={priorityOptions.map((k) => {
                      const g = rows.filter((r) => r.Priority === k);
                      return [
                        labelFor(k),
                        [solved, pending].map((list) => list.filter((t) => t.Priority === k).length),
                        () => pick(labelFor(k), g),
                      ];
                    })}
                  />
                  <Chart
                    title="Sorumluya göre talepler"
                    series={['Çözüldü', 'Bekliyor']}
                    kind="dots"
                    data={[...new Set(rows.map((r) => r.Assignee))].map((k) => [
                      k,
                      [solved, pending].map((g) => g.filter((t) => t.Assignee === k).length),
                      () =>
                        pick(
                          k,
                          rows.filter((t) => t.Assignee === k),
                        ),
                    ])}
                  />
                </div>
              </Panels>
            </>
          );
        }}
      </Board>
    </>
  );
}
