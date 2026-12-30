import { Gauge } from '../components/Premium';
import { crmData } from '../data/crmData';
import { monthSeries } from '../components/Metric';
import { validPlanItems } from '../domain/crmMetrics';
import { Panels } from '../components/Premium';
import { Board } from '../components/Board';
import { Chart, Stats, buckets, percent } from '../components/Visuals';
import { meals, monthlySpend } from '../analytics/boards';
import { formatMoney } from './recordPresentation';
export const compactMoney = (n) =>
  n == null ? '—' : (n / 100).toLocaleString('tr-TR', { maximumFractionDigits: 0 }) + ' ₺';
export function SpendingChart({ rows, pick }) {
  const groups = ['Student', 'Traveler'].map((t) => {
    const g = rows.filter((r) => r.spend?.complete && r.CustomerType === t);
    const lab = t === 'Student' ? 'Öğrenci' : 'Gezgin';
    return [
      lab,
      ['plannedKurus', 'netRecordedKurus'].map((k) =>
        g.length ? g.reduce((a, p) => a + p.spend[k], 0) : null,
      ),
      () => pick(lab, g),
    ];
  });
  return (
    <section className="spendPanel">
      <Chart
        kind="pair"
        title="Planlanan ve gerçekleşen harcama"
        note="Tam kayıtlı planlar · toplam"
        series={['Planlanan', 'Net kayıtlı']}
        format={formatMoney}
        data={groups}
      />
      <details>
        <summary>Aylık karşılaştırma</summary>
        <Monthly rows={rows} pick={pick} />
      </details>
    </section>
  );
}
function Monthly({ rows, pick }) {
  return (
    <Chart
      title="Planlanan ve gerçekleşen harcama"
      note="Aylık toplam · yalnız tam kayıtlı geçerli planlar"
      format={compactMoney}
      kind="columns"
      series={['Planlanan', 'Net kayıtlı']}
      data={monthlySpend(rows).map(([month, values, group]) => [
        month,
        values,
        () => pick('Ay ' + month, group),
      ])}
    />
  );
}
export function Meals() {
  return (
    <Board
      title="Yemek planları"
      rows={meals}
      rowKey="MealPlanID"
      dates
      searchLabel="Plan ara"
      fields={{
        MealPlanID: 'Plan',
        CustomerID: 'Müşteri',
        PlanDate: 'Tarih',
        BudgetKurus: 'Günlük bütçe',
        NetKurus: {
          label: 'Net kayıtlı',
          render: (r) => (r.NetKurus == null ? '—' : formatMoney(r.NetKurus)),
        },
        Compliance: 'Bütçeye uyum',
        PlanStatus: 'Durum',
      }}
      filters={{
        CustomerType: 'Müşteri türü',
        PlanStatus: 'Plan durumu',
        Compliance: 'Bütçeye uyum',
        UsageChannel: 'Kanal',
        Replan: 'Yeniden planlama',
      }}
    >
      {(rows, pick, range) => {
        const inRange = (_, i) =>
          (!range.start || '2027-' + String(i + 1).padStart(2, '0') >= range.start.slice(0, 7)) &&
          (!range.end || '2027-' + String(i + 1).padStart(2, '0') <= range.end.slice(0, 7));
        const complete = rows.filter((r) => r.spend?.complete);
        const compliant = complete.filter((r) => r.spend.remainingKurus >= 0);
        const done = rows.filter((r) => r.PlanStatus === 'Completed');
        const revised = rows.filter((r) => r.replans.length);
        const valid = rows.filter((r) => r.spend),
          cancelled = rows.filter((r) => r.PlanStatus === 'Cancelled');
        const saved = rows.filter((p) => p.PlanStatus === 'Saved');
        const products = new Map();
        const categories = new Map();
        for (const plan of valid)
          for (const item of validPlanItems(plan.items)) {
            const name =
              crmData.Products.find((p) => p.ProductID === item.ProductID)?.ProductName ||
              item.CustomItemName;
            if (name) {
              const g = products.get(name) || { n: 0, plans: new Set() };
              g.n += item.Quantity;
              g.plans.add(plan);
              products.set(name, g);
            }
            const group = categories.get(item.Category) ?? { count: 0, plans: new Set() };
            group.count += item.Quantity;
            group.plans.add(plan);
            categories.set(item.Category, group);
          }
        return (
          <>
            <Stats
              family="meals"
              visuals={[
                {
                  kind: 'trace',
                  values: monthSeries(rows, 'PlanDate').filter(inRange),
                  label: 'Aylık plan sayısı',
                },
                { ratio: rows.length ? done.length / rows.length : null, tone: '#187b68' },
                {
                  kind: 'semi',
                  ratio: complete.length ? compliant.length / complete.length : null,
                  tone: '#187b68',
                  label: 'Bütçeye uyum',
                },
                {
                  kind: 'bars',
                  values: monthSeries(saved, 'PlanDate').filter(inRange),
                  label: 'Aylık kayıt',
                },
                {
                  ratio: cancelled.length / rows.length,
                  tone: '#d95362',
                  label: 'Tüm planlarda iptal payı',
                },
                {
                  kind: 'trace',
                  values: monthSeries(revised, 'PlanDate').filter(inRange),
                  label: 'Plan ayına göre',
                },
              ]}
              items={[
                ['Toplam plan', rows.length, () => pick('Tümü', rows)],
                [
                  'Tamamlanan',
                  done.length,
                  () => pick('Tamamlanan', done),
                  percent(rows.length ? done.length / rows.length : null) + ' · tüm planlar',
                ],
                [
                  'Bütçeye uyum',
                  percent(complete.length ? compliant.length / complete.length : null),
                  () => pick('Uyumlu', compliant),
                  compliant.length + ' / ' + complete.length + ' tam kayıt',
                ],
                ['Kaydedildi', saved.length, () => pick('Kaydedildi', saved)],
                ['İptal edildi', cancelled.length, () => pick('İptal', cancelled)],
                [
                  'Yeniden planlanan',
                  revised.length,
                  () => pick('Yeniden planlanan', revised),
                  revised.reduce((s, r) => s + r.replans.length, 0) + ' değişiklik olayı',
                ],
              ]}
            />
            <div className="pills">
              <button onClick={() => pick('Geçerli', valid)}>Geçerli plan · {valid.length}</button>
              <button onClick={() => pick('İptal', cancelled)}>
                İptal · {cancelled.length} / {percent(rows.length ? cancelled.length / rows.length : null)}
              </button>
            </div>
            <Panels labels={['Bütçe ve durum', 'Tercihler ve değişiklikler']}>
              <div className="charts">
                <section className="card viz">
                  <h3>Bütçeye uyum</h3>
                  <Gauge
                    ratio={complete.length ? compliant.length / complete.length : null}
                    label={compliant.length + ' / ' + complete.length + ' tam plan'}
                  />
                </section>
                <SpendingChart rows={rows} pick={pick} />
                <Chart title="Plan durumları" kind="ring" data={buckets(rows, 'PlanStatus', pick)} />
              </div>
              <div className="charts">
                <Chart
                  title="Yemek kategorileri"
                  note="Geçerli planlarda ürün adedi"
                  kind="tiles"
                  data={[...categories].map(([name, g]) => [name, g.count, () => pick(name, [...g.plans])])}
                />
                <Chart
                  kind="lollipop"
                  title="Yeniden planlama nedenleri"
                  note="Olay sayısı · seçimde benzersiz planlar"
                  data={buckets(
                    revised.flatMap((r) => r.replans),
                    'ReplanReason',
                    (label, events) =>
                      pick(
                        label,
                        events.map((e) => ({ MealPlanID: e.RelatedMealPlanID })),
                      ),
                  )}
                />
                <Chart
                  title="Aylık kullanım"
                  kind="line"
                  note="Geçerli plan · 2027"
                  data={monthSeries(valid, 'PlanDate')
                    .map((n, i) => [
                      String(i + 1).padStart(2, '0'),
                      n,
                      () =>
                        pick(
                          'Plan ayı ' + (i + 1),
                          valid.filter((r) => +r.PlanDate.slice(5, 7) === i + 1),
                        ),
                    ])
                    .filter(inRange)}
                />
                <Chart
                  title="En çok tercih edilenler"
                  note="İlk 5 ürün · miktar"
                  data={[...products]
                    .sort((a, b) => b[1].n - a[1].n)
                    .slice(0, 5)
                    .map(([l, g]) => [l, g.n, () => pick(l, [...g.plans])])}
                />
              </div>
            </Panels>
          </>
        );
      }}
    </Board>
  );
}
