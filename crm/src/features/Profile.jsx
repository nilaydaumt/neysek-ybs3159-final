import { Notice } from '../components/WorkspaceTools';
import { Clock, ArrowLeft, CalendarCheck, Edit3 } from 'lucide-react';
import { monthSeries } from '../components/Metric';
import { createContext, useContext, useState, useSyncExternalStore } from 'react';
import { Avatar, Gauge } from '../components/Premium';
import { Tabs } from '../components/Visuals';
import { customerById } from '../analytics/dashboardData';
import { Modal } from '../components/Ui';
import { Chart, Stats, percent } from '../components/Visuals';
import { people, firms, meals } from '../analytics/boards';
import { calculateRfm, rfmSegments } from '../analytics/rfm';
import { overviewSource } from '../analytics/overviewSource';
import { crmData } from '../data/crmData';
import { productById } from '../analytics/dashboardData';
import { dayDistance } from '../domain/crmDates';
import { simulation } from '../domain/simulation';
import { supportRepository, canEditSupport, followUpStatus } from '../data/supportRepository';
import { campaignFinanceRepository, canEditCampaignFinance } from '../data/campaignFinanceRepository';
import { campaignNetLabel, campaignScenarioNotice } from '../domain/campaignFinance';
import { TicketEditor } from './SupportTickets';
import { FinanceEditor } from './MarketingCampaigns';
import { displayField, formatMoney as money, labelFor } from './recordPresentation';
export const Role = createContext(null);
const end = simulation.reportEnd;
const date = (v) => displayField('Date', v?.slice(0, 10));
const rfm = new Map(calculateRfm(overviewSource).records.map((r) => [r.id, r]));
const tables = {
  CustomerID: people,
  PartnerID: firms,
  MealPlanID: meals,
  MealPlanItemID: crmData.MealPlanItems,
};
function Progress({ label, n, total }) {
  return (
    <div className="progressBox">
      {label} ·{' '}
      {total && n != null ? (
        <>
          <strong>{percent(n / total)}</strong>
          <progress max={Math.max(total, n)} value={n} />
          {n > total && <b>Aşım · {money(n - total)}</b>}
        </>
      ) : (
        'Hesaplanamadı'
      )}
    </div>
  );
}
function Timeline({ events }) {
  return events.length ? (
    <ol className="timeline">
      {events.map(([when, text, target], i) => (
        <li key={i}>
          <Clock aria-hidden="true" size={13} />
          <time dateTime={when}>
            {date(when)} {when?.includes('T') ? when.slice(11, 16) : ''}
          </time>{' '}
          {text} {target}
        </li>
      ))}
    </ol>
  ) : (
    <p>Olay yok</p>
  );
}
function Tags({ values }) {
  return (
    <div className="flow">
      {values.filter(Boolean).map((v, i) => (
        <span key={i}>{labelFor(v)}</span>
      ))}
    </div>
  );
}
function ProfileEdit({ id, setDraft }) {
  const key = 'neysek.profile.v3.' + id;
  const [msg, set] = useState(null);
  const [dirty, mark] = useState(false);
  const [value, change] = useState(() => {
    try {
      return localStorage.getItem(key) || '';
    } catch {
      return '';
    }
  });
  return (
    <form
      className="form"
      data-dirty={dirty || undefined}
      onSubmit={(e) => {
        e.preventDefault();
        try {
          localStorage.setItem(key, value);
          mark(false);
          setDraft(false);
          set({ text: 'Profil notu bu tarayıcıda kaydedildi.' });
        } catch {
          set({ error: true, text: 'Kayıt yapılamadı. Tarayıcı izinlerini kontrol edin.' });
        }
      }}
    >
      <label className="field">
        Profil notu
        <textarea
          rows={5}
          maxLength={1200}
          value={value}
          onChange={(e) => {
            change(e.target.value);
            mark(true);
            setDraft(true);
            set(null);
          }}
        />
      </label>
      <p className="muted">
        Yalnızca yerel not düzenlenebilir. Kimlik ve segment bilgileri kaynak kayıttan gelir.
      </p>
      <button className="button primary">Kaydet</button>
      {dirty && <small className="dirty">Kaydedilmemiş değişiklikler</small>}
      <Notice message={msg} />
    </form>
  );
}
function Client({ r, tickets, link }) {
  const [tab, setTab] = useState(0);
  const role = useContext(Role);
  const partner = !!r.PartnerID;
  const [draft, setDraft] = useState(false);
  function navigate(i) {
    if (tab === i) return;
    if (draft && !confirm('Profil notu kaydedilmedi. Kaydetmeden sekme değiştirilsin mi?')) return;
    setDraft(false);
    setTab(i);
  }
  const mine = tickets.filter((t) => t.CustomerID === r.CustomerID);
  const plans = meals
    .filter((p) => p.CustomerID === r.CustomerID && p.spend)
    .sort((a, b) => a.PlanDate.localeCompare(b.PlanDate));
  const complete = plans.filter((p) => p.spend.complete);
  const total = complete.reduce((a, p) => a + p.NetKurus, 0);
  const score = rfm.get(r.CustomerID);
  const interactions = crmData.Interactions.filter((e) => e.CustomerID === r.CustomerID).sort((a, b) =>
    a.InteractionDate.localeCompare(b.InteractionDate),
  );
  const permissions = crmData.Consents.filter((e) => e.CustomerID === r.CustomerID).sort((a, b) =>
    a.UpdatedAt.localeCompare(b.UpdatedAt),
  );
  const current = [...new Map(permissions.map((e) => [e.Channel, e])).values()];
  return (
    <>
      <h3 className="clientName">
        <Avatar name={r.BusinessName || r.DisplayName} />
        {r.BusinessName || r.DisplayName}
      </h3>
      <small>360° profil · {date(end)}</small>
      <Tags
        values={[
          r.CustomerID,
          r.City,
          r.District,
          r.BusinessType || r.CustomerType,
          r.Stage || r.Segment,
          r.Status,
          r.AcquisitionChannel,
          r.CreatedAt && date(r.CreatedAt),
        ]}
      />
      {!partner && (
        <section className="journey" aria-label="Kullanım özeti">
          <span>
            <CalendarCheck size={14} />
            Kazanım <b>{date(r.CreatedAt)}</b>
          </span>
          <span>
            İlk kullanım <b>{plans.length ? date(plans[0].PlanDate) : 'Henüz yok'}</b>
          </span>
          <span>
            Son kullanım <b>{r.Last ? date(r.Last) : 'Henüz yok'}</b>
          </span>
          <span>
            Güncel durum <b>{r.Segment}</b>
          </span>
          <span>
            RFM <b>{rfmSegments[score?.segment] ?? (plans.length ? 'Veri yetersiz' : 'Aktive olmadı')}</b>
          </span>
        </section>
      )}
      <Tabs
        labels={[
          'Genel bakış',
          ...(partner ? ['İlişki geçmişi'] : ['Yemek planları', 'Harcamalar', 'Etkileşim geçmişi']),
          'Destek talepleri',
          ...(role === 'manager' ? ['Düzenle'] : []),
        ]}
        value={tab}
        onChange={navigate}
      />
      {role === 'manager' && tab === (partner ? 3 : 5) && (
        <ProfileEdit id={r.CustomerID} setDraft={setDraft} />
      )}
      {partner ? (
        <>
          {tab === 0 && (
            <>
              <Stats
                family="firm"
                visuals={[
                  { values: monthSeries(r.history, 'EventDate'), kind: 'bars', label: 'Aylık hareketler' },
                  null,
                  null,
                  {
                    kind: 'mix',
                    label: 'Düşük / orta / yüksek',
                    values: ['Low', 'Medium', 'High'].map(
                      (k) => mine.filter((t) => t.Priority === k).length,
                    ),
                  },
                ]}
                items={[
                  ['Son iletişim', date(r.Last)],
                  ['Temastan beri', r.Last ? dayDistance(r.Last, end) + ' gün' : '—'],
                  ['Pasifleşme riski', r.state.atRisk ? 'Riskli' : r.state.active ? 'Aktif' : '—'],
                  ['Destek', mine.length],
                ]}
              />
              <Chart
                title="İş ortaklığı hareketleri"
                data={Object.entries(
                  r.history.reduce((a, e) => {
                    const key = labelFor(e.RelationshipStage);
                    a[key] = (a[key] || 0) + 1;
                    return a;
                  }, {}),
                )}
              />
              <h3>İlişki aşamaları</h3>
              {r.activeDays != null && <p>Kesintisiz aktif süre · {r.activeDays} gün</p>}
              <Tags
                values={r.history.map((e) => e.RelationshipStage).filter((s, i, a) => s !== a[i - 1])}
              />
            </>
          )}
          {tab === 1 && <Timeline events={r.history.map((e) => [e.EventDate, e.Notes])} />}
        </>
      ) : (
        <>
          {tab === 0 && (
            <>
              <Stats
                visuals={[
                  { values: monthSeries(plans, 'PlanDate'), kind: 'area', label: 'Aylık kullanım' },
                  null,
                  {
                    kind: 'bars',
                    values: complete.slice(-10).map((p) => p.NetKurus),
                    label: 'Son 10 tam plan tutarı',
                  },
                  {
                    kind: 'mix',
                    values: ['Low', 'Medium', 'High'].map(
                      (k) => mine.filter((t) => t.Priority === k).length,
                    ),
                    label: 'Düşük / orta / yüksek',
                  },
                  { kind: 'trace', values: complete.map((p) => p.NetKurus), label: 'Tam kayıtlı planlar' },
                  {
                    ratio: complete.filter((p) => p.spend.remainingKurus >= 0).length / complete.length,
                    label: 'Tam kayıtlı planlar',
                  },
                ]}
                items={[
                  ['Geçerli plan', plans.length],
                  ['Son kullanım', date(r.Last)],
                  [
                    'Ortalama harcama',
                    complete.length
                      ? money(complete.reduce((s, p) => s + p.NetKurus, 0) / complete.length)
                      : '—',
                    null,
                    'Tam kayıtlı planlar',
                  ],
                  ['Destek', mine.length],
                  ['Toplam harcama', complete.length ? money(total) : '—'],
                  [
                    'Bütçeye uyum',
                    percent(
                      complete.length
                        ? complete.filter((p) => p.spend.remainingKurus >= 0).length / complete.length
                        : null,
                    ),
                  ],
                ]}
              />
            </>
          )}
          {tab === 0 && (
            <>
              <Chart
                title="Plan günleri · ay bazında"
                kind="line"
                data={
                  plans.length
                    ? Array.from({ length: 10 }, (_, i) => [
                        String(i + 1).padStart(2, '0'),
                        plans.filter((p) => Number(p.PlanDate.slice(5, 7)) === i + 1).length,
                      ]).filter(([m]) => m >= r.CreatedAt.slice(5, 7))
                    : []
                }
              />
            </>
          )}
          {tab === 2 && (
            <>
              <Chart
                title="Bütçe ve net harcama"
                note="Tam kayıtlı planlar"
                kind="columns"
                series={['Bütçe', 'Harcama']}
                format={money}
                data={complete.map((p) => [p.MealPlanID, [p.BudgetKurus, p.NetKurus]])}
              />
              <Chart
                kind="line"
                title="Harcama eğilimi"
                note="Tam kayıtlı planlar · tarih sırasıyla"
                data={complete.map((p) => [p.PlanDate.slice(5), p.NetKurus])}
                format={money}
              />
              <div className="timeline">
                {plans.map((p) => (
                  <p key={p.MealPlanID}>
                    {link('MealPlanID', p.MealPlanID)} · {date(p.PlanDate)} · {money(p.NetKurus)} ·{' '}
                    {p.Compliance}
                  </p>
                ))}
              </div>
            </>
          )}
          {tab === 0 && (
            <>
              <h3>
                {rfmSegments[score?.segment] ??
                  (plans.length ? 'RFM için veri yetersiz' : 'Henüz aktive olmadı')}
              </h3>
              {score?.scores && (
                <div className="flow">
                  {Object.entries(score.scores).map(([key, v]) => (
                    <span key={key}>
                      {key.toUpperCase()} · {v}/5 <meter min="0" max="5" value={v} />
                    </span>
                  ))}
                </div>
              )}
            </>
          )}
          {tab === 1 && (
            <>
              <h3>Geçerli planlar · {plans.length}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {['Plan', 'Tarih', 'Bütçe', 'Uyum'].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {plans.map((p) => (
                      <tr key={p.MealPlanID}>
                        <td>{link('MealPlanID', p.MealPlanID)}</td>
                        <td>{date(p.PlanDate)}</td>
                        <td>{money(p.BudgetKurus)}</td>
                        <td>{p.Compliance}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {tab === 3 && (
            <>
              <h3>Etkileşimler · {interactions.length}</h3>
              <Timeline
                events={interactions.map((e) => [
                  e.InteractionDate,
                  labelFor(e.InteractionType) + (e.Notes ? ' · ' + e.Notes : ''),
                  link('MealPlanID', e.RelatedMealPlanID),
                ])}
              />
            </>
          )}
        </>
      )}
      {tab === (partner ? 2 : 4) && (
        <>
          <h3>Destek talepleri · {mine.length}</h3>
          {mine.map((t) => (
            <div key={t.TicketID}>
              {link('TicketID', t.TicketID)} · {labelFor(t.Category)} · {labelFor(t.Status)}
            </div>
          ))}
        </>
      )}
      {tab === 0 && (
        <details>
          <summary>İletişim izinleri</summary>
          <Timeline
            events={current.map((e) => [
              e.UpdatedAt,
              labelFor(e.Channel) + ' · ' + labelFor(e.PermissionStatus),
            ])}
          />
        </details>
      )}
    </>
  );
}
function Meal({ r, link }) {
  const s = r.spend;
  return (
    <>
      <Tags values={[r.PlanStatus, date(r.PlanDate), r.UsageChannel, r.Compliance]} />
      Müşteri {link('CustomerID', r.CustomerID)} · Rezerv {money(r.ReserveKurus)}
      <Stats
        family="plan"
        visuals={[
          { kind: 'segments', ratio: r.ReserveKurus / r.BudgetKurus, label: 'Rezerv payı' },
          { ratio: s?.plannedKurus / r.BudgetKurus, label: 'Bütçeye oranı' },
          s?.complete
            ? {
                ratio: Math.min(1, r.NetKurus / r.BudgetKurus),
                tone: s.remainingKurus < 0 ? '#d95362' : '#187b68',
                label: 'Kullanım ' + percent(r.NetKurus / r.BudgetKurus),
              }
            : null,
        ]}
        items={[
          ['Günlük bütçe', money(r.BudgetKurus)],
          ['Planlanan harcama', s ? money(s.plannedKurus) : 'Uygulanamaz'],
          ['Net kayıtlı harcama', s ? money(s.netRecordedKurus) : 'Uygulanamaz'],
          ['Bütçe bakiyesi', s?.complete ? money(s.remainingKurus) : '—'],
        ]}
      />
      {s && (
        <>
          <div className="spendDetail">
            <Gauge
              label="Bütçe kullanımı"
              ratio={s.complete && r.BudgetKurus ? r.NetKurus / r.BudgetKurus : null}
            />
            <div>
              {s.complete ? (
                <>
                  <Progress label="Kayıtlı harcama" n={r.NetKurus} total={r.BudgetKurus} />
                  <b style={{ color: s.remainingKurus < 0 ? '#ae2643' : '#24685a' }}>
                    {s.remainingKurus < 0 ? 'Bütçe aşımı ' + money(-s.remainingKurus) + ' · ' : ''}
                    Gerçekleşen − planlanan {money(r.NetKurus - s.plannedKurus)}
                  </b>
                </>
              ) : (
                <p className="muted">Eksik harcama kaydı · bakiye ve kullanım oranı hesaplanamadı.</p>
              )}
              <Chart
                title="Plan ve gerçekleşme"
                data={[
                  ['Planlanan', s.plannedKurus],
                  ['Net kayıtlı', s.netRecordedKurus],
                ]}
                format={money}
              />
            </div>
          </div>
        </>
      )}
      <div className="table-scroll mealTiles">
        <table>
          <thead>
            <tr>
              {['Öğün', 'Ürün', 'Adet', 'Birim fiyat', 'Kayıt', 'İade'].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.items
              .filter((i) => i.ItemStatus !== 'Voided')
              .map((i) => (
                <tr key={i.MealPlanItemID}>
                  <td>{labelFor(i.MealType)}</td>
                  <td>{i.CustomItemName ?? productById.get(i.ProductID)?.ProductName}</td>
                  <td>{i.Quantity}</td>
                  <td>{money(i.UnitPriceAtPlanKurus)}</td>
                  <td>{money(i.ActualAmountKurus)}</td>
                  <td>{money(i.RefundAmountKurus)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {r.replans.length > 0 && (
        <>
          <h3>Yeniden planlama</h3>
          <Timeline
            events={r.replans.map((e) => [
              e.InteractionDate,
              e.ReplanReason + ' ' + money(e.PreviousAmountKurus) + ' → ' + money(e.NewAmountKurus),
            ])}
          />
        </>
      )}
    </>
  );
}
function Campaign({ r, role }) {
  return (
    <>
      <h3>{r.CampaignName}</h3>
      <Tags values={[r.TargetCustomerType, r.TargetSegment, r.Channel, r.Status, r.FinanceStatus]} />
      <p data-campaign-scenario>{campaignScenarioNotice}</p>
      <Stats
        family="money"
        visuals={[
          { ratio: r.CostKurus == null ? null : r.CostKurus / r.BudgetKurus, label: 'Bütçe kullanımı' },
          {
            kind: 'bars',
            paired: true,
            values: [r.CostKurus, r.ReturnKurus].every(Number.isFinite) ? [r.CostKurus, r.ReturnKurus] : [],
            label: 'Maliyet / getiri',
          },
          { kind: 'signed', values: r.NetKurus == null ? [] : [r.NetKurus], label: 'Net sonuç' },
          { kind: 'zero', ratio: r.Roi, label: 'ROI · ±%100 ölçeği' },
        ]}
        items={[
          ['Maliyet', money(r.CostKurus)],
          ['Modellenmiş getiri', money(r.ReturnKurus)],
          [campaignNetLabel, money(r.NetKurus)],
          ['ROI', r.CostKurus === 0 ? 'Tanımsız' : percent(r.Roi)],
        ]}
      />
      <Progress
        label={'Kampanya bütçesi · ' + money(r.BudgetKurus)}
        n={r.CostKurus}
        total={r.BudgetKurus}
      />
      <div className="charts">
        <Chart
          title="Maliyet ve getiri"
          kind="columns"
          format={money}
          data={[
            ['Maliyet', r.CostKurus],
            ['Getiri', r.ReturnKurus],
          ]}
        />
        <Chart
          title="Kampanya etkileşimleri"
          kind="lollipop"
          data={[
            ['Teslim', r.delivered],
            ['Açılma', r.opened],
            ['Tıklama', r.clicked],
          ]}
        />
      </div>
      <strong>Teslim sonrası ilgili davranış · {r.subsequent} müşteri</strong>
      <Timeline
        events={[
          [r.StartDate, 'Başlangıç'],
          [r.EndDate, 'Bitiş'],
        ]}
      />
      <details>
        <summary>Senaryo ve hesaplama</summary>
        {r.reason} Net sonuç = getiri − maliyet. ROI = net sonuç / maliyet × 100.
      </details>
      {canEditCampaignFinance(role) && (
        <details>
          <summary>Finansal değerleri düzenle</summary>
          <FinanceEditor record={r} role={role} />
        </details>
      )}
    </>
  );
}
function Ticket({ r, role, link, reference }) {
  return (
    <>
      <div className="clientName">
        <Avatar name={customerById.get(r.CustomerID)?.DisplayName} />
        {customerById.get(r.CustomerID)?.DisplayName} {link('CustomerID', r.CustomerID)} ·{' '}
        {labelFor(customerById.get(r.CustomerID)?.CustomerType)}
      </div>
      <div className="flow">
        <span>{labelFor(r.Category)}</span>
        <span
          className="record-badge"
          data-tone={{ High: 'alert', Medium: 'amber', Low: 'blue' }[r.Priority]}
        >
          {labelFor(r.Priority)} öncelik
        </span>
        <span>Sorumlu · {r.Assignee}</span>
      </div>
      <div className="flow">
        {['Open', 'InProgress', 'Resolved'].map((k) => (
          <span key={k} aria-current={k === r.Status ? 'step' : undefined}>
            {labelFor(k)}
          </span>
        ))}
      </div>
      <p>
        Takip · {date(r.FollowUpDate)} · {followUpStatus(r, reference)}{' '}
        {r.Status !== 'Resolved' &&
          r.FollowUpDate &&
          '(' +
            Math.abs(dayDistance(reference, r.FollowUpDate)) +
            (reference > r.FollowUpDate ? ' gün gecikme)' : ' gün kaldı)')}
      </p>
      <div className="charts ticketNotes">
        {[
          ['Müşterinin sorunu', r.Description],
          ['Ekibin yaptığı işlem', r.ActionNotes],
          ['Çözüm açıklaması', r.ResolutionNotes || 'Çözüm henüz kaydedilmedi.'],
        ].map(([k, v]) => (
          <section className="card viz" key={k}>
            <h3>{k}</h3>
            {v?.length > 105 ? (
              <details>
                <summary>{v.slice(0, 90)}… Devamı</summary>
                {v}
              </details>
            ) : (
              v
            )}
          </section>
        ))}
      </div>
      <Timeline events={[[r.CreatedAt, 'Açılış'], ...(r.ResolvedAt ? [[r.ResolvedAt, 'Çözüm']] : [])]} />
      {link('MealPlanID', r.RelatedMealPlanID)} {productById.get(r.RelatedProductID)?.ProductName}
      {canEditSupport(role) && (
        <details>
          <summary>Talebi düzenle</summary>
          <TicketEditor ticket={r} role={role} />
        </details>
      )}
    </>
  );
}
export function Profile({ field, id, close, reference = end }) {
  const [next, set] = useState(null);
  const role = useContext(Role);
  const tickets = useSyncExternalStore(supportRepository.subscribe, supportRepository.getSnapshot);
  const campaigns = useSyncExternalStore(
    campaignFinanceRepository.subscribe,
    campaignFinanceRepository.getSnapshot,
  );
  const rows = field === 'TicketID' ? tickets : field === 'CampaignID' ? campaigns : tables[field];
  const r =
    rows?.find((x) => x[field] === id) ??
    (field === 'CustomerID' ? firms.find((f) => f.CustomerID === id) : null);
  function link(key, value) {
    return (
      value && (
        <button className="text-button" onClick={() => set([key, value])}>
          {value} ↗
        </button>
      )
    );
  }
  if (!r) return null;
  return (
    <Modal
      open
      title={
        id +
        ' · ' +
        ({
          TicketID: 'Talep yönetimi',
          CampaignID: 'Kampanya performansı',
          MealPlanID: 'Yemek planı',
          MealPlanItemID: 'Öğün kalemi',
        }[field] || '360° profil')
      }
      onClose={close}
    >
      <div className="profileBody">
        <div className="profileNav">
          <button
            className="crumbBack"
            onClick={(e) =>
              e.currentTarget.closest('dialog').querySelector('.dialog-heading button').click()
            }
          >
            <ArrowLeft size={14} />
            Geri
          </button>
          <span>
            {{
              TicketID: 'Müşteri hizmetleri',
              CampaignID: 'Pazarlama',
              MealPlanID: 'Yemek planları',
              MealPlanItemID: 'Yemek planları',
            }[field] || 'Müşteri yönetimi'}{' '}
            / {id}
          </span>
          {((field === 'TicketID' && canEditSupport(role)) ||
            (field === 'CampaignID' && canEditCampaignFinance(role))) && (
            <button
              className="crumbBack"
              onClick={(e) => {
                const form = e.currentTarget.closest('.profileBody').querySelector('form');
                if (form) {
                  form.closest('details').open = true;
                  form.querySelector('select,input,textarea')?.focus();
                  form.scrollIntoView({ block: 'center' });
                }
              }}
            >
              <Edit3 size={14} />
              Düzenle
            </button>
          )}
        </div>
        {field === 'TicketID' ? (
          <Ticket r={r} role={role} link={link} reference={reference} />
        ) : field === 'CampaignID' ? (
          <Campaign r={r} role={role} />
        ) : field === 'MealPlanID' ? (
          <Meal r={r} link={link} />
        ) : field === 'MealPlanItemID' ? (
          <>
            <Tags
              values={[
                r.CustomItemName ?? productById.get(r.ProductID)?.ProductName,
                r.ItemStatus,
                r.Quantity + ' adet',
                'Harcama ' + money(r.ActualAmountKurus),
                'İade ' + money(r.RefundAmountKurus),
              ]}
            />
            {link('MealPlanID', r.MealPlanID)}
          </>
        ) : (
          <Client r={r} tickets={tickets} link={link} />
        )}
      </div>
      {next && <Profile field={next[0]} id={next[1]} close={() => set(null)} />}
    </Modal>
  );
}
