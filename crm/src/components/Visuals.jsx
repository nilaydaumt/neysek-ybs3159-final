import { MarkRows, Matrix, Waffle } from './Insights';
import { SeriesLines, Segments, TileMap } from './Distribution';
import { SwitchPlot } from './Premium';
import { useState } from 'react';

import { formatCount, labelFor } from '../features/recordPresentation';

export const percent = (n) =>
  n == null ? '—' : n.toLocaleString('tr-TR', { style: 'percent', maximumFractionDigits: 2 });
export const colors = ['#187b68', '#f3a044', '#477ed8', '#d95362', '#8495a9', '#9272be', '#35b69a'];
const tones = {
  Potential: 2,
  Contacted: 1,
  Suspended: 4,
  'Listed-awaiting': 5,
  Active: 2,
  Student: 0,
  Traveler: 1,
  Business: 2,
  'Pasifleşme riski': 3,
  'Aktivasyon bekliyor': 1,
  Aktif: 0,
  Pasif: 4,
  'Tekrar kullanıyor': 2,
  Sadık: 0,
  Potansiyel: 1,
  Riskli: 3,
  'Ana yemekler': 0,
  'Kahvaltı ve atıştırmalık': 1,
  'Çorba ve salata': 2,
  İçecekler: 5,
  Tatlılar: 6,
  High: 3,
  Low: 2,
  Medium: 1,
  'Listed-at-risk': 3,
  'Listed-active': 0,
  Cancelled: 3,
  Resolved: 0,
  Completed: 0,
  Saved: 2,
  Draft: 4,
  Open: 3,
  InProgress: 1,
  Kârlı: 0,
  Zararlı: 3,
  Başabaş: 4,
};
export function Tabs({ labels, value, onChange }) {
  return (
    <div className="switches">
      {labels.map((label, i) => (
        <button key={label} aria-pressed={i === value} onClick={() => onChange(i)}>
          {label}
        </button>
      ))}
    </div>
  );
}
export { Stats } from './Metric';
export function buckets(rows, key, choose) {
  const groups = new Map();
  for (const row of rows) {
    const k = typeof key === 'function' ? key(row) : row[key];
    if (k == null) continue;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(row);
  }
  return Array.from(groups, ([k, group]) => [
    labelFor(k),
    group.length,
    choose && (() => choose(labelFor(k), group)),
    colors[tones[k]],
  ]).sort((a, b) => b[1] - a[1]);
}
export function Chart({ title, data, kind = 'bar', format = formatCount, series = [], note }) {
  const seriesColors = series.map(
    (key, i) =>
      ({
        Planlanan: '#477ed8',
        'Net kayıtlı': '#187b68',
        Maliyet: '#477ed8',
        Getiri: '#187b68',
        Açılış: '#805cba',
        Çözüm: '#187b68',
        R: '#477ed8',
        F: '#187b68',
        M: '#9154be',
        Teslim: '#30517a',
        Açılma: '#208c88',
        Tıklama: '#9963bc',
        Dönen: '#187b68',
        Dönmeyen: '#8495a9',
        Aktif: '#187b68',
        Pasif: '#8495a9',
      })[key] || colors[i],
  );
  const palette = series.length ? seriesColors : colors;
  const switchable = kind === 'line';
  const [bars, setBars] = useState(false);
  if (switchable && bars) kind = 'columns';
  const [hidden, setHidden] = useState([]);
  const rows = data.map(([label, v, click, color], i) => ({
    label,
    click,
    tone: color || colors[tones[label]],
    color:
      color ||
      colors[tones[label]] ||
      (/risk/i.test(label)
        ? colors[3]
        : /pasif/i.test(label)
          ? colors[4]
          : /potansiyel/i.test(label)
            ? colors[1]
            : /sadık/i.test(label)
              ? colors[0]
              : colors[i % colors.length]),
    values: (Array.isArray(v) ? v : [v]).map((n, j) => (hidden.includes(j) ? null : n)),
  }));
  const stacked = kind === 'stack';
  const sum = (r) => r.values.reduce((a, b) => a + (b ?? 0), 0);
  const max = Math.max(0.001, ...rows.flatMap((r) => (stacked ? [sum(r)] : r.values.map(Math.abs))));
  const total = rows.reduce((s, r) => s + sum(r), 0);
  const signed = kind === 'signed';
  let edge = 0;
  const gradient = rows
    .map((r) => {
      let start = edge;
      edge += (sum(r) * 100) / (total || 1);
      const gap = total === sum(r) ? 0 : (edge - start) * 0.018;
      return (
        'transparent ' +
        start +
        '% ' +
        (start + gap) +
        '%,' +
        r.color +
        ' ' +
        (start + gap) +
        '% ' +
        (edge - gap) +
        '%, transparent ' +
        (edge - gap) +
        '% ' +
        edge +
        '%'
      );
    })
    .join(',');
  const empty = !rows.some((r) => r.values.some(Number.isFinite));
  return (
    <section className="card viz" data-visual={kind}>
      {switchable && <SwitchPlot bars={bars} toggle={setBars} />}
      <h3>{title}</h3>
      {note && <p className="muted">{note}</p>}
      {series.length > 1 && (
        <div className="legend">
          {series.map((s, i) => (
            <button
              key={s}
              aria-pressed={!hidden.includes(i)}
              onClick={() =>
                setHidden(
                  hidden.includes(i)
                    ? hidden.filter((x) => x !== i)
                    : hidden.length === series.length - 1
                      ? []
                      : [...hidden, i],
                )
              }
            >
              <i style={{ background: palette[i] }} />
              {s}
            </button>
          ))}
        </div>
      )}
      {empty ? (
        <p className="muted">Gösterilecek veri yok</p>
      ) : ['dots', 'scores', 'rates', 'pair'].includes(kind) ? (
        <MarkRows {...{ rows, kind, format, series, max }} colors={palette} />
      ) : kind === 'matrix' ? (
        <Matrix {...{ rows, format, series, max }} colors={palette} />
      ) : kind === 'target' ? (
        <div className="targetGrid">
          {rows.map((r) => (
            <button
              key={r.label}
              onClick={r.click}
              data-tip={r.label + ' · ' + format(r.values[0])}
              className={r.values[0] === 100 ? 'ok' : ''}
            >
              {r.label}
              <b>
                {r.values[0] === 100 ? '✓ ' : '! '}
                {format(r.values[0])}
              </b>
            </button>
          ))}
        </div>
      ) : ['bands', 'share'].includes(kind) ? (
        <div className="bands">
          {rows.map(({ label, values, click }) => {
            const tip =
              label +
              ' · ' +
              values
                .map((n, i) => (n == null ? '' : series[i] + ' ' + n))
                .filter(Boolean)
                .join(' · ');
            return (
              <button key={label} data-tip={tip} onClick={click} aria-label={tip}>
                <span>{label}</span>
                <b>
                  {kind === 'share'
                    ? values
                        .map((n) =>
                          n == null
                            ? '—'
                            : n + ' (' + (sum({ values }) ? percent(n / sum({ values })) : '—') + ')',
                        )
                        .join(' / ')
                    : values.filter(Number.isFinite).join(' / ')}
                </b>
                <span className="bandRail">
                  {values.map((n, i) =>
                    n > 0 ? (
                      <i
                        key={i}
                        style={{
                          width:
                            (n / (kind === 'share' ? sum({ values }) : Math.max(...rows.map(sum), 1))) *
                              100 +
                            '%',
                          background: palette[i],
                        }}
                      />
                    ) : null,
                  )}
                </span>
              </button>
            );
          })}
        </div>
      ) : kind === 'columns' || stacked || kind === 'line' ? (
        <div className="plotWrap">
          <div className="plot" style={{ minWidth: rows.length * (series.length > 1 ? 48 : 32) }}>
            {kind === 'line' && rows.length > 1 && (
              <SeriesLines
                rows={rows}
                colors={palette}
                max={max}
                smooth={title === 'Aylık müşteri kazanımı'}
                curve={title.startsWith('İlk kullanımdan') || title === 'Harcama eğilimi'}
              />
            )}
            {rows.map(({ label, values, click }) => {
              const Tag = click ? 'button' : 'div';
              const tip =
                label +
                ' · ' +
                values.map((n, j) => (series[j] || '') + ' ' + (n == null ? '—' : format(n))).join(' / ');
              return (
                <Tag
                  className={'column ' + kind}
                  key={label}
                  tabIndex={0}
                  data-tip={tip}
                  aria-label={tip}
                  onClick={click}
                >
                  {values.map((n, j) =>
                    n == null ? null : (
                      <span
                        key={j}
                        style={{
                          height: (n * 100) / max + '%',
                          background: palette[j],
                          '--ink': palette[j],
                        }}
                      >
                        {kind === 'line' && <i style={{ background: palette[j] }} />}
                      </span>
                    ),
                  )}
                  <small>{label}</small>
                  <b>{values.filter(Number.isFinite).map(format).join(' / ')}</b>
                </Tag>
              );
            })}
          </div>
        </div>
      ) : (
        <div className={'bars ' + kind}>
          {kind === 'segment' && total > 0 && <Segments total={total} rows={rows} />}
          {kind === 'waffle' && total > 0 && <Waffle rows={rows} total={total} />}
          {kind === 'tiles' && total > 0 && <TileMap rows={rows} />}
          {kind === 'ring' && total > 0 && (
            <div className="ringShape" style={{ background: 'conic-gradient(' + gradient + ')' }}>
              <strong>{formatCount(total)}</strong>
            </div>
          )}
          <div>
            {rows.map(({ label, values: [v], click, color, tone }) => {
              const Tag = click ? 'button' : 'div';
              const value = v == null ? '—' : format(v);
              return (
                <Tag
                  className="barRow"
                  key={label}
                  data-tip={
                    label +
                    ' · ' +
                    value +
                    (['ring', 'segment', 'tiles', 'waffle'].includes(kind) && total && v != null
                      ? ' · ' + percent(v / total)
                      : '')
                  }
                  tabIndex={0}
                  onClick={click}
                >
                  {['ring', 'segment', 'tiles', 'waffle'].includes(kind) && (
                    <i style={{ background: color }} />
                  )}
                  <span>{label}</span>
                  {!['ring', 'segment', 'tiles', 'waffle'].includes(kind) && (
                    <span className="rail">
                      <i
                        style={{
                          width: (Math.abs(v) / max) * (signed ? 50 : 100) + '%',
                          background: signed
                            ? v < 0
                              ? colors[3]
                              : colors[0]
                            : tone || /risk|pasif|potansiyel|sadık/i.test(label)
                              ? color
                              : colors[0],
                          left: signed ? 50 + (Math.min(v, 0) * 50) / max + '%' : 0,
                        }}
                      />
                    </span>
                  )}
                  <strong>{value}</strong>
                  {['segment', 'tiles', 'waffle'].includes(kind) && total > 0 && (
                    <small>{percent(v / total)}</small>
                  )}
                </Tag>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
