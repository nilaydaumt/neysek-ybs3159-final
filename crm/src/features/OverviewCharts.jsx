import { Segments } from '../components/Distribution';
import { SwitchPlot } from '../components/Premium';
import { Modal } from '../components/Ui';
import { useState, useMemo } from 'react';
import { Chart } from '../components/Visuals';
import { calculateRfm, rfmSegments } from '../analytics/rfm';
import { overviewSource } from '../analytics/overviewSource';
import { SegmentList } from './SegmentList';
function RfmSummary({ scope, b2c }) {
  const [selection, set] = useState(null);
  const snapshot = useMemo(
    () => (b2c ? calculateRfm(overviewSource, scope.end, scope.type) : null),
    [scope.end, scope.type, b2c],
  );
  return (
    <div data-chart="rfm">
      <Chart
        kind="tiles"
        title="RFM müşteri segmentleri"
        note={b2c ? 'Dönem sonu · tüm kullanım kanalları' : 'Bireysel müşterilere uygulanır'}
        data={
          snapshot?.segments.map((s) => [
            rfmSegments[s.id],
            s.count,
            () => set([rfmSegments[s.id], snapshot.eligible.filter((r) => r.segment === s.id)]),
          ]) ?? []
        }
      />
      <SegmentList selection={selection} close={() => set(null)} />
    </div>
  );
}
import { ChartPanel, EmptyState, ErrorState } from '../components/Ui';
import { chartDefinitions, reportHref, seriesLabels } from '../analytics/overviewLinks';
import { partnerStageLabels } from '../analytics/overview';
import { formatCount, formatMoney } from './recordPresentation';

const colors = ['#187b68', '#f3a044', '#477ed8', '#9272be', '#35b69a'];
const percentages = new Intl.NumberFormat('tr-TR', { style: 'percent', maximumFractionDigits: 1 });
const colorOf = (series, index) =>
  series === 'planned'
    ? '#477ed8'
    : series === 'actual'
      ? '#187b68'
      : series === 'new'
        ? '#477ed8'
        : series === 'existing'
          ? '#8061b3'
          : ['Traveler'].includes(series)
            ? colors[1]
            : ['Student', 'planned', 'new'].includes(series)
              ? colors[0]
              : colors[index % colors.length];

function Legend({ items, muted, toggle }) {
  return (
    <ul className="chart-legend">
      {items.map(({ name, color }) => (
        <li key={name}>
          <button
            aria-pressed={muted !== name}
            disabled={items.length < 2}
            onClick={() => toggle(muted === name ? '' : name)}
          >
            <span style={{ backgroundColor: color }} aria-hidden="true" />
            {name}
          </button>
        </li>
      ))}
    </ul>
  );
}

function ChartLink({ href, label, className, children, style }) {
  return (
    <a href={href} aria-label={label} data-tip={label} className={className} style={style}>
      {children}
    </a>
  );
}

function ChartTable({ rows, title }) {
  const [open, set] = useState(false);
  return (
    <>
      <button className="tableLink" onClick={() => set(true)}>
        Verileri incele →
      </button>
      {open && (
        <Modal open title={title} onClose={() => set(false)}>
          <div className="table-scroll" role="region" tabIndex={0} aria-label={title}>
            <table>
              <caption className="sr-only">{title}</caption>
              <thead>
                <tr>
                  <th scope="col">Grup</th>
                  <th scope="col">Değer</th>
                  <th scope="col">Kayıtlar</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ label, value, href }) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td>{value}</td>
                    <td>
                      <a className="text-button" href={href} aria-label={`${label} kayıtlarını aç`}>
                        Aç
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
    </>
  );
}

function AxisLabels({ groups }) {
  return (
    <div className="chart-axis-labels" style={{ '--slots': groups.length }}>
      {groups.map((group) => (
        <span key={group.id} data-tip={group.label ?? seriesLabels[group.id]}>
          {group.label ?? seriesLabels[group.id]}
        </span>
      ))}
    </div>
  );
}

function YAxis({ max, format }) {
  return (
    <div className="chart-y-axis" aria-hidden="true">
      {[max, max / 2, 0].map((value) => (
        <span key={value}>{format(value)}</span>
      ))}
    </div>
  );
}

function scaleMax(groups) {
  const max = Math.max(1, ...groups.flatMap(({ series }) => series.map(({ value }) => value ?? 0)));
  const order = 10 ** Math.floor(Math.log10(max));
  return (Math.ceil(max / (order / 2)) * order) / 2;
}

function seriesRows(groups, filters, key, format) {
  return groups.flatMap((group) =>
    group.series
      .filter(({ value }) => value !== null)
      .map((point) => {
        const label = `${group.label ?? seriesLabels[group.id]} · ${seriesLabels[point.id]}`;
        return { label, value: format(point.value), href: reportHref(filters, key, group.id, point.id) };
      }),
  );
}

function Trend({ groups, filters, types }) {
  const [muted, toggle] = useState('');
  const [bars, toggleBars] = useState(false);
  const max = scaleMax(groups);
  const x = (index) => ((index + 0.5) / groups.length) * 100;
  const y = (value) => 100 - (value / max) * 100;
  const linked = seriesRows(groups, filters, 'trend', formatCount);
  return (
    <div className="report-chart-visual">
      <SwitchPlot bars={bars} toggle={toggleBars} />
      <Legend
        muted={muted}
        toggle={toggle}
        items={types.map((id, index) => ({ name: seriesLabels[id], color: colorOf(id, index) }))}
      />
      <div className="chart-plot-wrap">
        <YAxis max={max} format={formatCount} />
        <div
          className="chart-plot trend-plot"
          role="group"
          aria-label="Öğrenci ve gezginlere göre geçerli plan sayısı"
        >
          {bars ? (
            <div className="chart-column-plot trendColumns" style={{ '--slots': groups.length }}>
              {groups.map((group) => (
                <div className="chart-column-group" key={group.id}>
                  {group.series.map((p, i) =>
                    muted === seriesLabels[p.id] ? null : (
                      <ChartLink
                        key={p.id}
                        href={reportHref(filters, 'trend', group.id, p.id)}
                        className="chart-column-link"
                        label={group.label + ' · ' + seriesLabels[p.id] + ' · ' + p.value}
                        style={{
                          '--height': (p.value / max) * 100 + '%',
                          '--series-color': colorOf(p.id, i),
                        }}
                      >
                        <span />
                      </ChartLink>
                    ),
                  )}
                </div>
              ))}
            </div>
          ) : (
            <>
              <svg
                className="trend-svg"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {types.map((type, index) =>
                  muted === seriesLabels[type] ? null : (
                    <g key={type}>
                      <defs>
                        <linearGradient id={'shade' + type} x2="0" y2="1">
                          <stop stopColor={colorOf(type, index)} stopOpacity=".22" />
                          <stop offset="1" stopColor={colorOf(type, index)} stopOpacity=".01" />
                        </linearGradient>
                      </defs>
                      <polygon
                        fill={'url(#shade' + type + ')'}
                        points={[
                          x(0) + ',100',
                          ...groups.map(
                            (g, i) => x(i) + ',' + y(g.series.find((p) => p.id === type).value),
                          ),
                          x(groups.length - 1) + ',100',
                        ].join(' ')}
                      />
                      <polyline
                        fill="none"
                        stroke={colorOf(type, index)}
                        strokeWidth="2"
                        vectorEffect="non-scaling-stroke"
                        points={groups
                          .map(
                            (group, index) =>
                              `${x(index)},${y(group.series.find(({ id }) => id === type)?.value ?? 0)}`,
                          )
                          .join(' ')}
                      />
                    </g>
                  ),
                )}
              </svg>
              {types.map((type, seriesIndex) =>
                muted === seriesLabels[type]
                  ? null
                  : groups.map((group, index) => {
                      const point = group.series.find(({ id }) => id === type);
                      // Limit the hit area when two series nearly coincide.
                      const other = group.series.find((p) => p.id !== type && seriesLabels[p.id] !== muted);
                      const gap = other ? Math.abs(y(point.value) - y(other.value)) : 100;
                      const label = `${group.label} · ${seriesLabels[type]}: ${formatCount(point.value)} plan`;
                      return (
                        <ChartLink
                          key={`${type}-${group.id}`}
                          href={reportHref(filters, 'trend', group.id, type)}
                          label={label}
                          className="chart-point"
                          style={{
                            left: `${x(index)}%`,
                            top: `${y(point.value)}%`,
                            height: `clamp(12px, ${gap}%, 24px)`,
                            '--series-color': colorOf(type, seriesIndex),
                          }}
                        >
                          <span aria-hidden="true" />
                        </ChartLink>
                      );
                    }),
              )}
            </>
          )}
        </div>
        <AxisLabels groups={groups} />
      </div>
      <ChartTable rows={linked} title="Yemek planı trendi verileri" />
    </div>
  );
}

function StackedArea({ groups, filters, max, muted }) {
  const x = (i) => ((i + 0.5) * 100) / groups.length;
  const y = (g, j) =>
    100 -
    (100 * g.series.slice(0, j + 1).reduce((a, p) => a + (seriesLabels[p.id] === muted ? 0 : p.value), 0)) /
      max;
  return (
    <div className="chart-plot trend-plot">
      <svg className="trend-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {groups[0].series.map(
          (p, j) =>
            seriesLabels[p.id] !== muted && (
              <g key={p.id}>
                <polygon
                  fill={colorOf(p.id, j)}
                  fillOpacity=".35"
                  points={[
                    ...groups.map((g, i) => x(i) + ',' + y(g, j)),
                    ...groups.map((g, i) => x(i) + ',' + y(g, j - 1)).reverse(),
                  ].join(' ')}
                />
                <polyline
                  points={groups.map((g, i) => x(i) + ',' + y(g, j)).join(' ')}
                  stroke={colorOf(p.id, j)}
                  vectorEffect="non-scaling-stroke"
                  strokeWidth="2"
                  fill="none"
                />
              </g>
            ),
        )}
      </svg>
      {groups.map((g, i) =>
        g.series.map(
          (p, j) =>
            seriesLabels[p.id] !== muted && (
              <ChartLink
                key={g.id + p.id}
                href={reportHref(filters, 'newExisting', g.id, p.id)}
                className="stackPin"
                style={{ left: x(i) + '%', top: y(g, j) + '%', background: colorOf(p.id, j) }}
                label={g.label + ' · ' + seriesLabels[p.id] + ' · ' + p.value}
              >
                <span />
              </ChartLink>
            ),
        ),
      )}
    </div>
  );
}
function Columns({ groups, filters, chartKey, format, caption }) {
  const [muted, toggle] = useState('');
  const max =
    chartKey === 'newExisting'
      ? Math.ceil(Math.max(1, ...groups.map((g) => g.series.reduce((s, p) => s + p.value, 0))) / 2) * 2
      : scaleMax(groups);
  const series = groups[0]?.series ?? [];
  return (
    <div className="report-chart-visual">
      <Legend
        muted={muted}
        toggle={toggle}
        items={series.map(({ id }, index) => ({ name: seriesLabels[id], color: colorOf(id, index) }))}
      />
      <div className="chart-plot-wrap">
        <YAxis max={max} format={format} />
        {chartKey === 'newExisting' && groups.length > 1 ? (
          <StackedArea {...{ groups, filters, max, muted }} />
        ) : (
          <div
            className="chart-plot chart-column-plot"
            style={{ '--slots': groups.length }}
            role="group"
            aria-label={caption}
          >
            {groups.map((group) => (
              <div className="chart-column-group" key={group.id}>
                {group.series.map((point, index) =>
                  point.value === null || seriesLabels[point.id] === muted ? (
                    <span key={point.id} className="chart-column-placeholder" />
                  ) : (
                    <ChartLink
                      key={point.id}
                      href={reportHref(filters, chartKey, group.id, point.id)}
                      label={
                        (group.label ?? seriesLabels[group.id]) +
                        ' · ' +
                        seriesLabels[point.id] +
                        ' · ' +
                        format(point.value) +
                        (chartKey === 'expenses' && group.included
                          ? ' · Fark ' + format(group.series[1].value - group.series[0].value)
                          : '')
                      }
                      className="chart-column-link"
                      style={{
                        '--height': `${(point.value / max) * 100}%`,
                        '--series-color': colorOf(point.id, index),
                      }}
                    >
                      <span aria-hidden="true" />
                    </ChartLink>
                  ),
                )}
              </div>
            ))}
          </div>
        )}
        <AxisLabels groups={groups} />
      </div>
      {chartKey === 'expenses' && (
        <ul className="chart-notes">
          {groups.map((group) => (
            <li key={group.id}>
              {seriesLabels[group.id]} · {group.included} tam · {group.excluded} eksik
              {group.included > 0 && (
                <strong> · Fark {formatMoney(group.series[1].value - group.series[0].value)}</strong>
              )}
            </li>
          ))}
        </ul>
      )}
      <ChartTable rows={seriesRows(groups, filters, chartKey, format)} title={caption} />
    </div>
  );
}

function Donut({ categories, filters, total }) {
  let offset = 0;
  const segments = categories.map((item, index) => {
    const start = offset;
    offset += item.share ?? 0;
    return {
      ...item,
      start,
      color:
        {
          'Ana yemekler': colors[0],
          'Kahvaltı ve atıştırmalık': colors[1],
          'Çorba ve salata': colors[2],
          İçecekler: colors[3],
          Tatlılar: colors[4],
        }[item.id] || colors[index],
      href: reportHref(filters, 'categories', item.id),
    };
  });
  return (
    <div className="report-chart-visual donut-visual">
      <svg
        viewBox="0 0 140 140"
        className="donut-svg"
        role="group"
        aria-label="Yemek kategorisi miktarları ve payları"
      >
        {segments
          .filter(({ value }) => value > 0)
          .map(({ id, color, start, share, href }) => (
            <a
              key={id}
              href={href}
              className="chart-svg-link"
              data-tip={id + ' · ' + percentages.format(share)}
              aria-label={`${id} · ${percentages.format(share)}`}
            >
              <circle
                cx="70"
                cy="70"
                r="51"
                fill="none"
                strokeWidth="18"
                stroke={color}
                pathLength="1"
                strokeDasharray={`${share * 0.975} ${1 - share * 0.975}`}
                strokeDashoffset={-start - share * 0.0125}
                transform="rotate(-90 70 70)"
              />
            </a>
          ))}
        <text x="70" y="73" textAnchor="middle" className="donut-number">
          {formatCount(total)}
        </text>
        <text x="70" y="90" textAnchor="middle" className="donut-caption">
          kalem miktarı
        </text>
      </svg>
      <ul className="donut-legend">
        {segments.map(({ id, color, share, value, href }) => (
          <li key={id}>
            <a href={href}>
              <span className="donut-key" style={{ backgroundColor: color }} aria-hidden="true" />
              <span>{id}</span>
              <strong>
                {formatCount(value)} · {percentages.format(share ?? 0)}
              </strong>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PartnerBars({ stages, filters }) {
  const color = (id) =>
    ({
      'Listed-active': '#187b68',
      'Listed-at-risk': '#d95362',
      Potential: '#477ed8',
      Contacted: '#f3a044',
      Suspended: '#8495a9',
    })[id] || '#9272be';
  return (
    <div className="stageDist">
      <Segments
        total={stages.reduce((n, s) => n + s.value, 0)}
        rows={stages.map((s) => ({
          label: partnerStageLabels[s.id],
          values: [s.value],
          color: color(s.id),
          href: reportHref(filters, 'stages', s.id),
        }))}
      />
      <ul className="stage-bars">
        {stages.map(({ id, value, sustained }, index) => (
          <li key={id}>
            <a href={reportHref(filters, 'stages', id)}>
              <span>{partnerStageLabels[id]}</span>
              <strong>
                {formatCount(value)}
                <span className="sr-only"> işletme</span>
              </strong>
              <i style={{ background: color(id) }} />
            </a>
            {id === 'Listed-active' && (
              <p className="muted">
                {formatCount(sustained.length)} kesintisiz aktif işletme · aktiflerin alt grubu
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function OverviewCharts({ report, qualityFor }) {
  const { scope, charts, b2c, b2b, periodPlans, periodUncertain, activationUncertain, partners } = report;
  function panel(key, description, available, hasData, children, wide = false) {
    const quality = qualityFor(key);
    const unknown = key !== 'stages' && (periodUncertain || (key === 'newExisting' && activationUncertain));
    return (
      <div className={wide ? 'overview-chart-wide' : undefined} data-chart={key}>
        <ChartPanel heading="h3" title={chartDefinitions[key].title} description={description}>
          {!available ? (
            <EmptyState title="Uygulanamaz" />
          ) : quality.blocked ? (
            <ErrorState>
              Veri kalitesi nedeniyle doğrulanamıyor. {quality.exclusions} dışlanan kayıt. {quality.reason}
            </ErrorState>
          ) : unknown ? (
            <EmptyState title="Tarihsel kayıtlar doğrulanamıyor" />
          ) : !hasData ? (
            <EmptyState title="Bu kapsamda grafik verisi yok" />
          ) : (
            children
          )}
        </ChartPanel>
      </div>
    );
  }
  return (
    <section aria-labelledby="overview-charts">
      <div className="sr-only">
        <h2 id="overview-charts">Dönem grafikleri</h2>
      </div>
      <div className="overview-chart-grid">
        {panel(
          'trend',
          'Öğrenci ve gezgin · benzersiz geçerli plan',
          b2c,
          periodPlans.length > 0,
          <Trend key={scope.type} groups={charts.trend} filters={scope} types={charts.companyTypes} />,
          true,
        )}
        {panel(
          'expenses',
          'Tam kayıtlı aynı planlarda günlük ortalamalar · Türk lirası',
          b2c,
          charts.expenses.some(({ included }) => included > 0),
          <Columns
            key={scope.type}
            groups={charts.expenses}
            filters={scope}
            chartKey="expenses"
            format={formatMoney}
            caption="Ortalama harcama verileri"
          />,
        )}
        {panel(
          'categories',
          'Geçerli yemek kalemlerinin miktarı ve toplam içindeki payı',
          b2c,
          charts.totalQuantity > 0,
          <Donut categories={charts.categories} filters={scope} total={charts.totalQuantity} />,
        )}
        {panel(
          'newExisting',
          scope.channel
            ? 'İlk planı başka kanalda olanlar ilk aktivasyon diliminde gösterilmez.'
            : 'Zaman dilimi başına benzersiz müşteri · dilim toplamları birleştirilmez.',
          b2c,
          charts.newExisting.some(({ series }) => series.some(({ value }) => value > 0)),
          <Columns
            key={scope.type}
            groups={charts.newExisting}
            filters={scope}
            chartKey="newExisting"
            format={formatCount}
            caption="Yeni ve mevcut müşteri verileri"
          />,
        )}
        {panel(
          'stages',
          'Dönem sonundaki durum · işletme başına bir aşama',
          b2b,
          partners.length > 0,
          <PartnerBars stages={charts.stages} filters={scope} />,
        )}
        <RfmSummary scope={scope} b2c={b2c} />
      </div>
    </section>
  );
}
