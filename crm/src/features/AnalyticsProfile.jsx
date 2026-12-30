import { monthSeries } from '../components/Metric';
import { useState } from 'react';
import { RfmAnalytics } from './RfmAnalytics';
import { profile } from '../analytics/dashboardData';
import { Chart, Stats, Tabs, buckets } from '../components/Visuals';
import { RecordList } from '../components/RecordList';
import { Modal } from '../components/Ui';
import { meals, firms, people } from '../analytics/boards';
import { SpendingChart } from './Meals';
import { formatMoney } from './recordPresentation';
import { List } from 'lucide-react';
function General() {
  const [group, set] = useState(null);
  function pick(name, rows, key = 'MealPlanID') {
    set({ name, rows, key });
  }
  const columns = {
    MealPlanID: ['MealPlanID', 'CustomerID', 'PlanDate', 'PlanStatus'],
    PartnerID: ['PartnerID', 'BusinessName', 'Stage'],
    CustomerID: ['CustomerID', 'DisplayName', 'CustomerType'],
  };
  const labels = {
    MealPlanID: 'Plan',
    CustomerID: 'Müşteri',
    PlanDate: 'Tarih',
    PlanStatus: 'Durum',
    PartnerID: 'İş ortağı',
    BusinessName: 'İşletme',
    Stage: 'Aşama',
    DisplayName: 'Ad',
    CustomerType: 'Tür',
  };
  return (
    <>
      <Stats
        family="analytics"
        visuals={[
          { kind: 'area', values: monthSeries(people, 'CreatedAt'), label: 'Aylık bireysel kazanım' },
          {
            kind: 'segments',
            ratio: profile.spend.complete / (profile.spend.complete + profile.spend.incomplete),
            label: 'Geçerli planlar içinde',
          },
          {
            ratio: profile.sustainedPartners / firms.filter((f) => f.state.active).length,
            label: 'Aktiflerin payı',
          },
        ]}
        items={[
          [
            'Müşteri kaydı',
            people.length + firms.length,
            () =>
              pick(
                'Müşteriler',
                [
                  ...people,
                  ...firms.map((f) => ({ ...f, DisplayName: f.BusinessName, CustomerType: 'Business' })),
                ],
                'CustomerID',
              ),
          ],
          [
            'Tam harcama kayıtlı plan',
            profile.spend.complete,
            () =>
              pick(
                'Tam kayıtlar',
                meals.filter((p) => p.spend?.complete),
              ),
          ],
          [
            'Kesintisiz aktif işletme',
            profile.sustainedPartners,
            () =>
              pick(
                'Kesintisiz aktif',
                firms.filter((f) => f.state.sustained),
                'PartnerID',
              ),
            'Aktif işletmelerin alt grubu',
          ],
        ]}
      />
      <div className="charts mainPair">
        <Chart
          title="Aylık geçerli planlar"
          kind="line"
          note="Ocak – Ekim 2027"
          data={Object.entries(profile.monthlyPlans)
            .sort()
            .map(([m, n]) => [
              m.slice(-2),
              n,
              () =>
                pick(
                  m,
                  meals.filter((p) => p.spend && p.PlanDate.startsWith(m)),
                ),
            ])}
        />
        <Chart title="Plan durumları" kind="ring" data={buckets(meals, 'PlanStatus', pick)} />
      </div>
      <div className="charts mainPair">
        <SpendingChart rows={meals} pick={pick} />
        <Chart
          title="Müşteri dağılımı"
          kind="waffle"
          note="Her kare yaklaşık %1"
          data={buckets(
            [
              ...people,
              ...firms.map((f) => ({ ...f, DisplayName: f.BusinessName, CustomerType: 'Business' })),
            ],
            'CustomerType',
            (name, g) => pick(name, g, 'CustomerID'),
          )}
        />
      </div>
      <p className="muted">
        Planlanan toplam · {formatMoney(profile.spend.plannedKurus)} (tüm geçerli planlar). Net kayıtlı
        toplam · {formatMoney(profile.spend.recordedKurus)} (kısmi kayıtlar dahil ·{' '}
        {profile.spend.incomplete} eksik kayıt).
      </p>
      <div className="charts">
        <Chart
          title="Yemek tercihleri"
          kind="tiles"
          note="Kalem adedi · seçimde ilgili planlar"
          data={Object.entries(profile.categories)
            .sort((a, b) => b[1] - a[1])
            .map(([key, n]) => [
              key,
              n,
              () =>
                pick(
                  key,
                  meals.filter(
                    (p) => p.spend && p.items.some((i) => i.ItemStatus !== 'Voided' && i.Category === key),
                  ),
                ),
            ])}
        />
        <Chart
          kind="segment"
          title="İş ortaklığı durumları"
          data={buckets(firms, 'Stage', (name, rows) => pick(name, rows, 'PartnerID'))}
        />
      </div>
      {group && (
        <Modal open title={group.name} onClose={() => set(null)}>
          <RecordList
            title={group.name}
            rows={group.rows}
            rowKey={group.key}
            icon={List}
            searchLabel="Ara"
            empty="Kayıt yok"
            columns={columns[group.key].map((key) => ({ key, label: labels[key] }))}
          />
        </Modal>
      )}
    </>
  );
}
export function AnalyticsProfile(props) {
  const [tab, set] = useState(0);
  return (
    <>
      <Tabs
        labels={['Genel Analiz', 'RFM Segmentasyonu', 'Müşteri Geri Dönüşü']}
        value={tab}
        onChange={set}
      />
      {tab === 0 ? <General /> : <RfmAnalytics {...props} returning={tab === 2} />}
    </>
  );
}
