import { Scatter } from '../components/Insights';
import { monthSeries } from '../components/Metric';
import { ScoreMap } from '../components/Distribution';
import { useState } from 'react';
import { calculateRfm, rfmSegments } from '../analytics/rfm';
import { overviewSource } from '../analytics/overviewSource';
import { Panels } from '../components/Premium';
const snapshot = calculateRfm(overviewSource);
const scores = new Map(snapshot.records.map((r) => [r.id, rfmSegments[r.segment] || 'Puanlanamadı']));
import { people, firms } from '../analytics/boards';
import { Board } from '../components/Board';
import { Stats, Chart, Tabs, buckets } from '../components/Visuals';
export function Customers({ initialGroup }) {
  const [tab, setTab] = useState(initialGroup === 'b2b' ? 1 : 0);
  const [type, setType] = useState('');
  function change(i, t = '') {
    setTab(i);
    setType(t);
  }
  const rows =
    tab === 2
      ? [...people, ...firms.map((f) => ({ ...f, DisplayName: f.BusinessName, CustomerType: 'Business' }))]
      : tab
        ? firms
        : people.filter((p) => !type || p.CustomerType === type);
  return (
    <>
      <h1>Müşteri yönetimi</h1>
      <small className="muted">Tüm portföy · 31 Ekim 2027</small>
      <Stats
        family="clients"
        visuals={[
          {
            kind: 'area',
            values: monthSeries(overviewSource.data.Customers, 'CreatedAt'),
            label: 'Aylık kazanım',
          },
          ...['Student', 'Traveler', 'Business'].map((t, i) => ({
            kind: i === 2 ? 'bars' : 'radial',
            values:
              i === 2
                ? monthSeries(
                    overviewSource.data.Customers.filter((c) => c.CustomerType === t),
                    'CreatedAt',
                  )
                : undefined,
            ratio:
              overviewSource.data.Customers.filter((c) => c.CustomerType === t).length /
              overviewSource.data.Customers.length,
            label:
              'Portföy payı · ' +
              (
                overviewSource.data.Customers.filter((c) => c.CustomerType === t).length /
                overviewSource.data.Customers.length
              ).toLocaleString('tr-TR', { style: 'percent' }),
            tone: ['#187b68', '#c17217', '#477ed8'][i],
          })),
        ]}
        items={[
          ['Toplam müşteri', people.length + firms.length, () => change(2)],
          ...['Student', 'Traveler'].map((t, i) => [
            i ? 'Genç gezgin' : 'Öğrenci',
            people.filter((p) => p.CustomerType === t).length,
            () => change(0, t),
          ]),
          ['İş ortağı', firms.length, () => change(1)],
        ]}
      />
      <Tabs
        labels={['Bireysel müşteriler · B2C', 'İş ortakları · B2B', 'Tümü']}
        value={tab}
        onChange={change}
      />
      {type && (
        <button className="text-button" onClick={() => setType('')}>
          {type === 'Student' ? 'Öğrenci' : 'Gezgin'} · Seçimi kaldır
        </button>
      )}
      <Board
        memoryKey={'customers-' + tab + type}
        key={tab + type}
        rows={rows}
        title={tab === 1 ? 'İş ortakları' : 'Müşteriler'}
        rowKey={tab === 1 ? 'PartnerID' : 'CustomerID'}
        searchLabel="Müşteri ara"
        reset={() => setType('')}
        fields={
          tab === 1
            ? {
                PartnerID: 'Numara',
                BusinessName: 'İşletme',
                BusinessType: 'Tür',
                Stage: 'İlişki aşaması',
                Last: 'Son iletişim',
                City: 'Şehir',
              }
            : tab === 2
              ? { CustomerID: 'Numara', DisplayName: 'Ad', CustomerType: 'Tür', City: 'Şehir' }
              : {
                  CustomerID: 'Numara',
                  DisplayName: 'Ad',
                  CustomerType: 'Tür',
                  Segment: 'Davranış',
                  Last: 'Son kullanım',
                  Status: 'Durum',
                }
        }
        filters={
          tab === 1
            ? { BusinessType: 'Tür', Stage: 'İlişki aşaması', City: 'Şehir' }
            : tab === 2
              ? { CustomerType: 'Tür', City: 'Şehir' }
              : { CustomerType: 'Tür', Segment: 'Segment', Status: 'Durum', City: 'Şehir' }
        }
      >
        {(data, pick) => (
          <Panels
            key={tab}
            labels={
              tab === 0 ? ['Davranış ve kazanım', 'Kullanım ve RFM', 'Davranış haritası'] : ['Dağılım']
            }
          >
            <div className="charts">
              {tab === 0 && (
                <Chart title="Bireysel müşteriler" kind="ring" data={buckets(data, 'CustomerType', pick)} />
              )}
              {tab === 2 && (
                <Chart
                  title="Müşteri portföyü"
                  kind="segment"
                  data={buckets(
                    data,
                    (r) => (r.CustomerType === 'Business' ? 'İşletme' : 'Bireysel'),
                    pick,
                  )}
                />
              )}
              {(tab === 1
                ? [
                    ['İş ortaklığı aşamaları', 'Stage'],
                    ['İşletme türü', 'BusinessType'],
                  ]
                : tab === 2
                  ? [
                      ['Müşteri türü', 'CustomerType'],
                      ['Şehir', 'City'],
                    ]
                  : [
                      ['Davranış segmenti', 'Segment'],
                      ['Müşteri kazanım kanalları', 'AcquisitionChannel'],
                    ]
              ).map(([title, key], i) => (
                <Chart
                  key={key}
                  title={title}
                  kind={
                    key === 'BusinessType' || key === 'CustomerType'
                      ? 'ring'
                      : key === 'Segment' || key === 'Stage' || key === 'CustomerType'
                        ? 'segment'
                        : 'lollipop'
                  }
                  data={buckets(data, key, pick)}
                />
              ))}
            </div>
            <>
              <Behavior data={data} pick={pick} />
              <div className="charts">
                <Chart
                  title="Kullanım durumu"
                  note="Aktivasyon bekleyenler hariç"
                  kind="share"
                  series={['Aktif', 'Pasif']}
                  data={['Student', 'Traveler'].map((t) => {
                    const g = data.filter(
                        (c) => c.CustomerType === t && c.Segment !== 'Aktivasyon bekliyor',
                      ),
                      n = g.filter((c) => c.Segment === 'Pasifleşme riski').length;
                    const lab = t === 'Student' ? 'Öğrenci' : 'Gezgin';
                    return [lab, [g.length - n, n], () => pick(lab, g)];
                  })}
                />
                <Chart
                  title="Aylık müşteri kazanımı"
                  kind="line"
                  note="2027 · kayıt ayı"
                  data={monthSeries(data, 'CreatedAt').map((n, i) => [
                    String(i + 1).padStart(2, '0'),
                    n,
                    () =>
                      pick(
                        'Kayıt ayı ' + (i + 1),
                        data.filter((r) => +r.CreatedAt.slice(5, 7) === i + 1),
                      ),
                  ])}
                />
                <Chart
                  title="RFM · dönem sonu"
                  kind="waffle"
                  note="Puanlananlar · her kare yaklaşık %1"
                  data={buckets(
                    data.filter((c) => scores.get(c.CustomerID) !== 'Puanlanamadı'),
                    (r) => scores.get(r.CustomerID),
                    pick,
                  )}
                />
              </div>
            </>
            <div className="charts">
              <Scatter
                records={snapshot.eligible.filter((r) => data.some((c) => c.CustomerID === r.id))}
                pick={(name, g) =>
                  pick(
                    name,
                    data.filter((c) => g.some((r) => r.id === c.CustomerID)),
                  )
                }
              />
              <ScoreMap
                records={snapshot.eligible.filter((r) => data.some((c) => c.CustomerID === r.id))}
                pick={(name, g) =>
                  pick(
                    name,
                    data.filter((c) => g.some((r) => r.id === c.CustomerID)),
                  )
                }
              />
            </div>
          </Panels>
        )}
      </Board>
    </>
  );
}

function Behavior({ data, pick }) {
  const sets = [
    data.filter((c) => !['Pasifleşme riski', 'Aktivasyon bekliyor'].includes(c.Segment)),
    data.filter((c) => c.Segment === 'Pasifleşme riski'),
    data.filter((c) => c.Segment === 'Sadık'),
  ];
  return (
    <Stats
      family="behavior"
      items={['Aktif', 'Pasifleşme riski', 'Sadık'].map((l, i) => [
        l,
        sets[i].length,
        () => pick(l, sets[i]),
        'Bireysel müşteri payı',
      ])}
      visuals={sets.map((g, i) => ({
        ratio: g.length / data.length,
        kind: ['radial', 'semi', 'segments'][i],
        tone: ['#187b68', '#d95362', '#477ed8'][i],
      }))}
    />
  );
}
