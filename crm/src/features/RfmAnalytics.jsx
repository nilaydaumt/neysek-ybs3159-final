import { Scatter } from '../components/Insights';
import { ScoreMap } from '../components/Distribution';
import { Stats, Chart } from '../components/Visuals';
import { SegmentList } from './SegmentList';
import { compactMoney } from './Meals';
import { useMemo, useState } from 'react';
import {
  calculateCohorts,
  calculateRfm,
  calculateSegmentReturn,
  rfmSegments,
  returnPeriod,
  validRfmScope,
} from '../analytics/rfm';
import { overviewSource } from '../analytics/overviewSource';
import { simulation } from '../domain/simulation';
import { FilterSelect } from '../components/Ui';
import { displayField, formatCount, formatMoney, labelFor } from './recordPresentation';

const decimal = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const pct = new Intl.NumberFormat('tr-TR', { style: 'percent', maximumFractionDigits: 2 });
const monthName = new Intl.DateTimeFormat('tr-TR', { month: 'long', timeZone: 'UTC' });
const dateLabel = (date) => displayField('Date', date);
const number = (value) => (value === null ? '—' : decimal.format(value));
const percentage = (value) => (value === null ? '—' : pct.format(value));
const money = (value) => (value === null ? '—' : formatMoney(value));
const excludedLabels = {
  notActivated: 'Henüz aktive olmamış',
  missingSpending: 'Doğrulanabilir harcaması yetersiz',
  unknownHistory: 'Geçmiş plan durumu doğrulanamıyor',
};
const rules = [
  ['passive', 'Son kullanımdan en az iki değerlendirme penceresi geçmiş ve R + F + M en fazla 5.'],
  ['risk', 'Son kullanım değerlendirme penceresinin dışında veya R + F + M en fazla 7.'],
  ['loyal', 'R en az 3, F en az 4 ve M en az 4.'],
  ['potential', 'Puanlanabilen ve önceki üç kuralın kapsamına girmeyen müşteri.'],
];

function AnalyticsTable({ label, columns, children, className = '' }) {
  return (
    <div className={`table-scroll rfm-table ${className}`} tabIndex={0} role="region" aria-label={label}>
      <table>
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            {columns.map((name) => (
              <th scope="col" key={name}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function RfmSegmentTable({ snapshot, select }) {
  return (
    <>
      <AnalyticsTable
        label="RFM segment karşılaştırması"
        columns={[
          'Segment',
          'Müşteri',
          'Oran',
          'Ort. R',
          'Ort. F',
          'Ort. M',
          'Ort. plan',
          'Doğrulanabilir harcama',
          'Kısmi kayıtlı müşteri',
        ]}
      >
        {snapshot.segments.map((row) => (
          <tr key={row.id}>
            <th scope="row">{rfmSegments[row.id]}</th>
            <td>{formatCount(row.count)}</td>
            <td>{percentage(row.rate)}</td>
            {['r', 'f', 'm'].map((key) => (
              <td key={key}>{number(row.scores[key])}</td>
            ))}
            <td>{number(row.frequency)}</td>
            <td>{money(row.spending)}</td>
            <td>{formatCount(row.partial)}</td>
          </tr>
        ))}
      </AnalyticsTable>
      <div className="rfm-method">
        <details>
          <summary>Sınıflandırma kuralları ve puan eşikleri</summary>
          <p>
            Öğrenci penceresi 30, gezgin penceresi 120 gündür. Eşikler analiz tarihindeki uygun grup için
            %20, %40, %60 ve %80 yüzdelikleridir. Eşit değerler aynı puanı alır.
          </p>
          <ol>
            {rules.map(([key, rule]) => (
              <li key={key}>
                <strong>{rfmSegments[key]}</strong> · {rule}
              </li>
            ))}
          </ol>
          <AnalyticsTable
            label="RFM puan eşikleri"
            columns={['Müşteri türü', 'R · gün', 'F · plan', 'M · TL']}
          >
            {Object.entries(snapshot.cutoffByType).map(([type, values]) => (
              <tr key={type}>
                <th scope="row">{labelFor(type)}</th>
                <td>{values.r.map(formatCount).join(' / ') || '—'}</td>
                <td>{values.f.map(formatCount).join(' / ') || '—'}</td>
                <td>{values.m.map(formatMoney).join(' / ') || '—'}</td>
              </tr>
            ))}
          </AnalyticsTable>
        </details>
        <details>
          <summary>Analiz dışında kalan müşteriler</summary>
          <ul>
            {Object.entries(snapshot.excluded).map(([key, count]) => (
              <li key={key}>
                {excludedLabels[key]} · {formatCount(count)}
              </li>
            ))}
          </ul>
          <button
            className="text-button"
            onClick={() =>
              select([
                'Kapsam dışı',
                snapshot.records
                  .filter((r) => r.state !== 'eligible')
                  .map((r) => ({ ...r, reason: excludedLabels[r.state] })),
              ])
            }
          >
            Kapsam dışı · {snapshot.records.length - snapshot.eligible.length} kişiyi incele
          </button>
        </details>
      </div>
    </>
  );
}

export function RfmAnalytics({ returning, referenceDate = simulation.reportEnd, customerType = '' }) {
  const [selection, select] = useState(null);
  const [segment, choose] = useState('');
  const [reference, setReference] = useState(referenceDate);
  const [type, setType] = useState(customerType === 'Business' ? '' : customerType);
  const snapshot = useMemo(
    () => (validRfmScope(reference, type) ? calculateRfm(overviewSource, reference, type) : null),
    [reference, type],
  );
  const returns = useMemo(() => calculateSegmentReturn(overviewSource, type), [type]);
  const cohorts = useMemo(() => calculateCohorts(overviewSource, type, true), [type]);

  const groups = snapshot?.segments.filter((r) => !segment || r.id === segment);
  const show = (id) => () => select([rfmSegments[id], snapshot.eligible.filter((r) => r.segment === id)]);
  const base = returns.snapshot.eligible;
  const back = base.filter((r) => returns.returned.has(r.id));
  const lost = base.filter((r) => !returns.returned.has(r.id));
  const compare = [...returns.segments].sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1));
  const compareGroup = (id) => () =>
    select([
      rfmSegments[id],
      base
        .filter((r) => r.segment === id)
        .map((r) => ({ ...r, reason: returns.returned.has(r.id) ? 'Dönen' : 'Dönmeyen' })),
    ]);
  const short = { loyal: 'Sadık', risk: 'Riskli', potential: 'Potansiyel', passive: 'Pasif' };
  return (
    <section className="rfm-analytics" aria-label="RFM ve müşteri geri dönüşü">
      <SegmentList selection={selection} close={() => select(null)} />
      {!returning ? (
        <section className="card panel">
          <div className="panel-heading">
            <h2>RFM segmentleri</h2>
            <p>
              Sentetik 2027 verisi · R son planın üzerinden geçen gün, F geçerli plan sayısı, M
              doğrulanabilir müşteri harcamasıdır. M, NEYSEK? işletme geliri değildir.
            </p>
          </div>
          <div className="table-tools rfm-filters">
            <label className="field">
              RFM analiz tarihi
              <input
                type="date"
                value={reference}
                min={simulation.dataStart}
                max={simulation.dataEnd}
                onChange={(event) => setReference(event.target.value)}
              />
            </label>
            <FilterSelect
              label="Bireysel müşteri türü"
              value={type}
              onChange={(event) => setType(event.target.value)}
              options={[
                { value: '', label: 'Tüm bireysel müşteriler' },
                { value: 'Student', label: 'Öğrenci' },
                { value: 'Traveler', label: 'Gezgin' },
              ]}
            />
            <FilterSelect
              label="RFM segmenti"
              value={segment}
              onChange={(e) => choose(e.target.value)}
              options={[
                { label: 'Tümü', value: '' },
                ...Object.entries(rfmSegments).map(([value, label]) => ({ value, label })),
              ]}
            />
          </div>
          {snapshot ? (
            <>
              <p className="rfm-note muted">
                {dateLabel(reference)} itibarıyla {formatCount(snapshot.records.length)} bireysel müşteri,{' '}
                {formatCount(snapshot.eligible.length)} puanlanabilir. Oranlar puanlanabilir müşteriler
                üzerinden hesaplanır. Kısmi harcamada yalnızca doğrulanmış tutar toplanır.
              </p>
              <Stats
                family="rfm"
                visuals={groups.map((g) => ({
                  ratio: g.rate,
                  label: 'Puanlananlar içindeki pay',
                  tone: { loyal: '#187b68', potential: '#c17217', risk: '#d95362', passive: '#64748b' }[
                    g.id
                  ],
                }))}
                items={groups.map((r) => [rfmSegments[r.id], r.count, show(r.id), percentage(r.rate)])}
              />
              <div className="charts">
                <Chart
                  title="Segment dağılımı"
                  kind="tiles"
                  note="Görüntülenen grupların payı"
                  data={groups.map((r) => [short[r.id], r.count, show(r.id)])}
                />
                <Chart
                  title="Ortalama puanlar"
                  kind="scores"
                  series={['R', 'F', 'M']}
                  format={(v) => v.toFixed(1).replace('.', ',')}
                  data={groups.map((r) => [short[r.id], Object.values(r.scores), show(r.id)])}
                />
                <Chart
                  kind="lollipop"
                  title="Doğrulanabilir harcama"
                  format={compactMoney}
                  data={groups.map((r) => [short[r.id], r.spending, show(r.id)])}
                />
              </div>
              <div className="charts">
                <Scatter
                  key={segment + reference + type}
                  bubble
                  records={snapshot.eligible.filter((r) => !segment || r.segment === segment)}
                  pick={(l, g) => select([l, g])}
                />
                <Chart
                  title="Analiz kapsamı"
                  kind="ring"
                  note="Tarih ve müşteri türü · tüm segmentler"
                  data={['Puanlanabilir', 'Kapsam dışı'].map((l, i) => {
                    const g = snapshot.records.filter((r) => !!r.segment === !i);
                    return [l, g.length, () => select([l, g])];
                  })}
                />
              </div>
              <details className="scoreDetail">
                <summary>RFM puan dağılımını incele</summary>
                <ScoreMap
                  records={snapshot.eligible.filter((r) => !segment || r.segment === segment)}
                  pick={(name, g) => select([name, g])}
                />
              </details>
              <RfmSegmentTable snapshot={{ ...snapshot, segments: groups }} select={select} />
            </>
          ) : (
            <p className="rfm-note" role="alert">
              1 Ocak–31 Ekim 2027 aralığında bir analiz tarihi seçin.
            </p>
          )}
        </section>
      ) : (
        <>
          <FilterSelect
            label="Bireysel müşteri türü"
            value={type}
            onChange={(event) => setType(event.target.value)}
            options={[
              { value: '', label: 'Tüm bireysel müşteriler' },
              { value: 'Student', label: 'Öğrenci' },
              { value: 'Traveler', label: 'Gezgin' },
            ]}
          />
          <Stats
            family="returns"
            visuals={[
              { kind: 'bars', values: returns.segments.map((r) => r.count), label: 'RFM grupları' },
              { ratio: back.length / base.length, label: 'Geri dönen payı', tone: '#187b68' },
              { ratio: lost.length / base.length, label: 'Geri dönmeyen payı', tone: '#d95362' },
              { kind: 'segments', ratio: back.length / base.length, label: '30 Eylül grubu' },
            ]}
            items={[
              ['30 Eylül grubu', base.length, () => select(['Başlangıç', base])],
              ['Dönen', back.length, () => select(['Dönen', back])],
              ['Dönmeyen', lost.length, () => select(['Dönmeyen', lost])],
              [
                'Ekim geri dönüşü',
                percentage(base.length ? back.length / base.length : null),
                () => select(['Dönen', back]),
              ],
            ]}
          />
          <div className="charts">
            <Chart
              kind="rates"
              title="Segmentlere göre geri dönüş"
              format={percentage}
              data={compare.map((r) => [rfmSegments[r.id], r.rate, compareGroup(r.id)])}
            />
            <Chart
              title="Ekim müşteri sayıları"
              kind="share"
              series={['Dönen', 'Dönmeyen']}
              data={compare.map((r) => [short[r.id], [r.returned, r.notReturned], compareGroup(r.id)])}
            />
          </div>
          <section className="card panel">
            <div className="panel-heading">
              <h2>Ekim müşteri geri dönüşü</h2>
              <p>
                Segment tarihi {dateLabel(returnPeriod.baseline)} · gözlem aralığı{' '}
                {dateLabel(returnPeriod.start)}–{dateLabel(returnPeriod.end)}. Ekim ayında ilk kez plan
                oluşturanlar kapsam dışıdır.
              </p>
              {returns.leaders.length > 0 && (
                <p>
                  En yüksek geri dönüş ·{' '}
                  <strong>
                    {returns.leaders.map(({ id }) => rfmSegments[id]).join(', ')} (
                    {percentage(returns.leaders[0].rate)})
                  </strong>
                </p>
              )}
              <p>
                {formatCount(returns.snapshot.eligible.length)} başlangıç müşterisi puanlandı.{' '}
                {formatCount(
                  Object.values(returns.snapshot.excluded).reduce((sum, count) => sum + count, 0),
                )}{' '}
                kayıt puanlanamadı.
              </p>
            </div>
            <AnalyticsTable
              label="Ekim segment geri dönüşü"
              columns={['30 Eylül segmenti', 'Başlangıç', 'Dönen', 'Dönmeyen', 'Geri dönüş oranı']}
            >
              {returns.segments.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{rfmSegments[row.id]}</th>
                  <td>{formatCount(row.count)}</td>
                  <td>{formatCount(row.returned)}</td>
                  <td>{formatCount(row.notReturned)}</td>
                  <td>{percentage(row.rate)}</td>
                </tr>
              ))}
            </AnalyticsTable>
          </section>
          <Chart
            kind="line"
            title="İlk kullanımdan sonra geri dönüş"
            note="Her ay yalnız gözlemlenen kohortlar · başlangıç sayısıyla ağırlıklı"
            format={percentage}
            data={Array.from({ length: 10 }, (_, i) => {
              const observed = cohorts.filter((r) => r.cells[i] && r.count);
              const ids = observed.flatMap((r) => r.cells[i].ids),
                base = observed.reduce((a, r) => a + r.count, 0);
              return [
                'M' + i,
                base ? ids.length / base : null,
                () => select(['M' + i + ' · dönenler', ids.map((id) => ({ id }))]),
              ];
            }).filter((r) => r[1] != null)}
          />
          <section className="card panel">
            <div className="panel-heading">
              <h2>Aylık geri dönüş kohortları</h2>
              <p>
                Ocak–Ekim 2027 · M0 ilk geçerli plan ayıdır. Her hücre benzersiz müşteri sayısını ve
                başlangıç grubuna oranını gösterir. Çizgi, gözlemlenmeyen ayı gösterir.
              </p>
            </div>
            <AnalyticsTable
              label="Aylık geri dönüş kohortları"
              className="rfm-cohorts"
              columns={[
                'İlk kullanım',
                'Başlangıç',
                ...Array.from({ length: 10 }, (_, index) => `M${index}`),
              ]}
            >
              {cohorts.map((row) => (
                <tr key={row.month}>
                  <th scope="row">{monthName.format(new Date(`${row.month}-01`))}</th>
                  <td>{formatCount(row.count)}</td>
                  {row.cells.map((cell, offset) => (
                    <td key={offset}>
                      {cell ? (
                        <button
                          className="heat"
                          style={{
                            backgroundColor:
                              'rgba(36,104,90,' +
                              (cell.rate > 0.65 ? 0.92 + 0.08 * cell.rate : 0.05 + 0.66 * cell.rate) +
                              ')',
                            color: cell.rate > 0.65 ? 'white' : '#142533',
                          }}
                          data-tip={
                            row.month +
                            ' · M' +
                            offset +
                            ' · ' +
                            cell.count +
                            ' / ' +
                            row.count +
                            ' · ' +
                            percentage(cell.rate)
                          }
                          aria-label={
                            row.month +
                            ' M' +
                            offset +
                            ' · ' +
                            cell.count +
                            ' müşteri · ' +
                            percentage(cell.rate)
                          }
                          onClick={() =>
                            select([row.month + ' · M' + offset, cell.ids.map((id) => ({ id }))])
                          }
                        >
                          {percentage(cell.rate)} <small>{cell.count} kişi</small>
                        </button>
                      ) : (
                        <span aria-label="Henüz gözlemlenmedi">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </AnalyticsTable>
          </section>
        </>
      )}
    </section>
  );
}
