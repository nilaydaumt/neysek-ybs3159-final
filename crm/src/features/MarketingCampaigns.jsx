import { Notice } from '../components/WorkspaceTools';
import { NetBridge } from '../components/Distribution';
import { Panels } from '../components/Premium';
import { campaignNetLabel, campaignScenarioNotice } from '../domain/campaignFinance';
import { useState, useSyncExternalStore } from 'react';
import { Board } from '../components/Board';
import { Chart, Stats, buckets, percent } from '../components/Visuals';
import { totals } from '../analytics/boards';
import { compactMoney } from './Meals';
import { campaignFinanceRepository } from '../data/campaignFinanceRepository';
import { labelFor, formatMoney } from './recordPresentation';

const tone = { Kârlı: 'green', Zararlı: 'alert', Başabaş: 'neutral', Hesaplanamadı: 'neutral' };
const money = (value) => (value === null ? 'Eksik veri' : formatMoney(value));
const asInput = (value) => (value === null ? '' : (value / 100).toFixed(2).replace('.', ','));

export const financeColumns = [
  { key: 'CostKurus', label: 'Maliyet', render: (row) => money(row.CostKurus) },
  { key: 'ReturnKurus', label: 'Getiri', render: (row) => money(row.ReturnKurus) },
  {
    key: 'NetKurus',
    label: campaignNetLabel,
    render: (row) => (row.NetKurus === null ? 'Hesaplanamadı' : formatMoney(row.NetKurus)),
  },
  {
    key: 'Roi',
    label: 'ROI',
    render: (row) =>
      row.FinanceStatus === 'Hesaplanamadı'
        ? 'Hesaplanamadı'
        : row.Roi === null
          ? 'Tanımsız (sıfır maliyet)'
          : percent(row.Roi),
  },
  {
    key: 'FinanceStatus',
    label: 'Finansal durum',
    render: (row) => row.FinanceStatus,
    present: (label) => (
      <span className="record-badge" data-tone={tone[label]}>
        {label}
      </span>
    ),
  },
];

export function FinanceEditor({ record, role }) {
  const [original, setOriginal] = useState(record);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState(null);
  function save(event) {
    event.preventDefault();
    const amounts = Object.fromEntries(new FormData(event.currentTarget));
    try {
      campaignFinanceRepository.save(record.CampaignID, amounts, role, original);
      setOriginal(
        campaignFinanceRepository.getSnapshot().find(({ CampaignID }) => CampaignID === record.CampaignID),
      );
      setDirty(false);
      setMessage({ text: 'Finansal değerler bu tarayıcıya kaydedildi.' });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'Kayıt yapılamadı.', error: true });
    }
  }
  return (
    <form
      data-dirty={dirty || undefined}
      onChange={() => {
        setDirty(true);
        setMessage(null);
      }}
      className="campaign-editor"
      onSubmit={save}
      aria-label="Kampanya finansını düzenle"
    >
      <h3>Senaryo tutarlarını düzenle</h3>
      <div className="campaign-fields">
        <label className="field">
          Kampanya maliyeti (TL)
          <input name="cost" inputMode="decimal" defaultValue={asInput(record.CostKurus)} />
        </label>
        <label className="field">
          Kampanya getirisi (TL)
          <input name="returns" inputMode="decimal" defaultValue={asInput(record.ReturnKurus)} />
        </label>
      </div>
      <p className="muted">Binlik ayırıcı kullanmayın. Bilinmeyen tutarları boş bırakın.</p>
      <button className="button primary" type="submit">
        Finansal değerleri kaydet
      </button>
      {dirty && <small className="dirty">Kaydedilmemiş değişiklikler</small>}
      <Notice message={message} />
    </form>
  );
}

export function MarketingCampaigns({ module, role }) {
  const rows = useSyncExternalStore(
    campaignFinanceRepository.subscribe,
    campaignFinanceRepository.getSnapshot,
  );

  return (
    <>
      <p className="muted">{campaignScenarioNotice}</p>
      <Board
        rows={rows}
        revision={rows}
        rowKey="CampaignID"
        title="Kampanyalar"
        searchLabel="Kampanya ara"
        fields={{ ...module.columns, ...Object.fromEntries(financeColumns.map((c) => [c.key, c])) }}
        filters={{
          Channel: 'Kanal',
          Status: 'Durum',
          FinanceStatus: 'Finansal durum',
          TargetCustomerType: 'Hedef kitle',
          TargetSegment: 'Hedef grup',
        }}
      >
        {(data, pick) => {
          const { known, cost, income, net, roi } = totals(data);
          const select = () => pick('Tam finansal kayıtlar', known);
          return (
            <>
              <Stats
                family="money"
                visuals={[
                  ...['CostKurus', 'ReturnKurus', 'NetKurus'].map((k, i) => ({
                    kind: i === 2 ? 'signed' : 'bars',
                    paired: i === 0,
                    values:
                      i === 0
                        ? known.flatMap((c) => [c.CostKurus / 100, c.ReturnKurus / 100])
                        : known.map((c) => c[k] / 100),
                    label: i === 0 ? 'Maliyet / getiri · TL' : 'Kampanya bazında · TL',
                    tone: ['#477ed8', '#187b68', net < 0 ? '#d95362' : '#187b68'][i],
                  })),
                  {
                    kind: 'zero',
                    ratio: roi,
                    label: 'ROI · ±%100 ölçeği',
                    tone: roi < 0 ? '#d95362' : '#187b68',
                  },
                ]}
                items={[
                  ['Maliyet', formatMoney(cost), select],
                  ['Modellenmiş getiri', formatMoney(income), select],
                  ['Net sonuç', formatMoney(net), select],
                  [
                    'Toplam ROI',
                    cost === 0 ? 'Tanımsız' : percent(roi),
                    select,
                    known.length + ' / ' + data.length + ' tam kayıt',
                  ],
                ]}
              />
              <CampaignCounts rows={data} pick={pick} />
              <Panels labels={['Finansal performans', 'Kanallar ve hedef kitle', 'Net katkı ve hedefler']}>
                <div className="charts">
                  <Chart
                    title="Kampanya maliyeti ve getiri"
                    kind="columns"
                    series={['Maliyet', 'Getiri']}
                    format={compactMoney}
                    data={data.map((c) => [
                      c.CampaignID,
                      [c.CostKurus, c.ReturnKurus],
                      () => pick(c.CampaignName, [c]),
                    ])}
                  />
                  <Chart
                    title="Kampanya ROI"
                    kind="signed"
                    format={percent}
                    data={data.map((c) => [c.CampaignName, c.Roi, () => pick(c.CampaignName, [c])])}
                  />
                  <Chart title="Finansal durum" kind="ring" data={buckets(data, 'FinanceStatus', pick)} />
                </div>
                <div className="charts">
                  <Chart
                    title="Kanal etkileşimleri"
                    note="Bağımsız olay sayıları"
                    kind="matrix"
                    series={['Teslim', 'Açılma', 'Tıklama']}
                    data={[...new Set(data.map((r) => r.Channel))].map((k) => {
                      const g = data.filter((c) => c.Channel === k);
                      return [
                        labelFor(k),
                        ['delivered', 'opened', 'clicked'].map((f) => g.reduce((s, r) => s + r[f], 0)),
                        () => pick(labelFor(k), g),
                      ];
                    })}
                  />
                  <Chart
                    title="Hedef kitle"
                    kind="segment"
                    note="Kampanya sayısı"
                    data={buckets(data, 'TargetCustomerType', pick)}
                  />
                  <Chart
                    title="İletişim kanalları"
                    note="Kampanya sayısı"
                    kind="ring"
                    data={buckets(data, 'Channel', pick)}
                  />
                </div>
                <div className="charts">
                  <NetBridge known={known} pick={pick} />
                  <Chart
                    title="Hedef gruplar"
                    kind="lollipop"
                    data={buckets(data, 'TargetSegment', pick)}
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

function CampaignCounts({ rows, pick }) {
  const sets = [rows, ...['Active', 'Completed'].map((k) => rows.filter((r) => r.Status === k))];
  return (
    <Stats
      family="campaigns"
      items={['Tüm kampanyalar', 'Aktif', 'Tamamlanan'].map((l, i) => [
        l,
        sets[i].length,
        () => pick(l, sets[i]),
      ])}
      visuals={[
        {
          kind: 'mix',
          values: [sets[1].length, sets[2].length, rows.length - sets[1].length - sets[2].length],
          colors: ['#477ed8', '#187b68', '#8495a9'],
          label: 'Aktif / tamamlanan / diğer',
        },
        { ratio: sets[1].length / rows.length, label: 'Aktif payı' },
        { ratio: sets[2].length / rows.length, tone: '#187b68', label: 'Tamamlanma payı' },
      ]}
    />
  );
}
