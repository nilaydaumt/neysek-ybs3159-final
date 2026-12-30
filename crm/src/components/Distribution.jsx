import { formatCount, formatMoney } from '../features/recordPresentation';
import { useId } from 'react';
export function SeriesLines({ rows, max, colors, smooth, curve }) {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={colors[0]} stopOpacity=".28" />
          <stop offset="1" stopColor={colors[0]} stopOpacity=".015" />
        </linearGradient>
      </defs>
      {rows[0].values.map((_, j) => {
        if (rows.some((r) => r.values[j] == null)) return null;
        const points = rows
          .map((r, i) => [((i + 0.5) * 100) / rows.length, 100 - (r.values[j] * 100) / max].join(','))
          .join(' ');
        if (smooth) {
          const xy = points.split(' ').map((p) => p.split(',').map(Number));
          const path = xy
            .map(([x, y], i) => {
              if (!i) return 'M' + x + ' ' + y;
              const [a, b] = xy[i - 1],
                mid = (x + a) / 2;
              return 'C' + [mid, b, mid, y, x, y].join(' ');
            })
            .join(' ');
          return (
            <path
              key={j}
              d={path}
              fill="none"
              stroke={colors[j]}
              strokeWidth="2.3"
              vectorEffect="non-scaling-stroke"
            />
          );
        }
        return (
          <g key={j}>
            {!curve && rows[0].values.length === 1 && (
              <polygon
                fill={'url(#' + id + ')'}
                points={50 / rows.length + ',100 ' + points + ' ' + (100 - 50 / rows.length) + ',100'}
              />
            )}
            <polyline
              points={points}
              fill="none"
              stroke={colors[j]}
              strokeWidth="2.3"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        );
      })}
    </svg>
  );
}
export function Segments({ rows, total }) {
  return (
    <div className="segmentTrack">
      {rows.map(({ label, values, click, color, href }) => {
        const n = values.reduce((s, v) => s + (v ?? 0), 0);
        const Tag = href ? 'a' : click ? 'button' : 'span';
        const tip =
          label +
          ' · ' +
          formatCount(n) +
          ' · ' +
          (n / total).toLocaleString('tr-TR', { style: 'percent', maximumFractionDigits: 1 });
        return n > 0 ? (
          <Tag
            key={label}
            href={href}
            aria-label={tip}
            data-tip={tip}
            onClick={click}
            style={{ background: color, flex: n }}
          />
        ) : null;
      })}
    </div>
  );
}
export function ScoreMap({ records, pick }) {
  const max = Math.max(
    1,
    ...Array.from(
      { length: 25 },
      (_, i) =>
        records.filter((t) => t.scores.r === (i % 5) + 1 && t.scores.f === 1 + Math.floor(i / 5)).length,
    ),
  );
  return (
    <section className="card viz">
      <h3>RFM puan dağılımı</h3>
      <p>Sıklık (F) × yakınlık (R) · {records.length} müşteri</p>
      <div className="scoreGrid">
        {[5, 4, 3, 2, 1].map((f) => (
          <div key={f}>
            <small>F{f}</small>
            {[1, 2, 3, 4, 5].map((r) => {
              const group = records.filter((t) => t.scores.r === r && t.scores.f === f);
              const n = group.length,
                ratio = n / max;
              const title = 'R' + r + ' · F' + f;
              const tip =
                title +
                ' · ' +
                n +
                ' kişi' +
                (n
                  ? ' · Ort. M ' +
                    (group.reduce((v, t) => v + t.scores.m, 0) / n).toLocaleString('tr-TR', {
                      maximumFractionDigits: 2,
                    })
                  : '');
              return (
                <button
                  disabled={!n}
                  aria-label={tip}
                  data-tip={tip}
                  key={r}
                  onClick={() => pick(title, group)}
                  style={{
                    background: n
                      ? ratio > 0.5
                        ? '#146c60'
                        : 'rgba(32,164,139,' + (0.1 + 0.65 * ratio) + ')'
                      : '#f3f6f9',
                    color: ratio > 0.5 ? 'white' : '#173445',
                  }}
                >
                  {n}
                </button>
              );
            })}
          </div>
        ))}
        <div>
          <small />
          {[1, 2, 3, 4, 5].map((i) => (
            <small key={i}>R{i}</small>
          ))}
        </div>
      </div>
    </section>
  );
}
export function TileMap({ rows }) {
  const data = rows.filter((r) => r.values[0] > 0).sort((a, b) => b.values[0] - a.values[0]);
  const sum = (arr) => arr.reduce((v, r) => v + r.values[0], 0);
  function layout(arr, x, y, w, h) {
    if (!arr.length) return [];
    if (arr.length === 1) return [{ ...arr[0], x, y, w, h }];
    const k = Math.max(1, arr.findIndex((_, i) => sum(arr.slice(0, i + 1)) >= sum(arr) / 2) + 1);
    const cut = Math.min(k, arr.length - 1),
      a = arr.slice(0, cut),
      b = arr.slice(cut),
      p = sum(a) / sum(arr);
    return w * 1.6 > h
      ? [...layout(a, x, y, w * p, h), ...layout(b, x + w * p, y, w * (1 - p), h)]
      : [...layout(a, x, y, w, h * p), ...layout(b, x, y + h * p, w, h * (1 - p))];
  }
  return (
    <div className="tileMap">
      {layout(data, 0, 0, 100, 100).map(({ x, y, w, h, label, click, color, values }) => (
        <button
          key={label}
          onClick={click}
          style={{ left: x + '%', top: y + '%', width: w + '%', height: h + '%', background: color }}
          data-tip={label + ' · ' + formatCount(values[0])}
          aria-label={label + ' · ' + values[0]}
        >
          {w > 19 && h > 16 ? <span className="tileValue">{formatCount(values[0])}</span> : ''}
        </button>
      ))}
    </div>
  );
}
export function NetBridge({ known, pick }) {
  let total = 0;
  const parts = known.map((c) => {
    const start = total;
    total += c.NetKurus;
    return [c.CampaignID, start, total, [c]];
  });
  const high = Math.max(0, ...parts.map((x) => x[2])),
    low = Math.min(0, ...parts.map((x) => x[2]));
  const y = (v) => (100 * (high - v)) / (high - low || 1);
  return (
    <section className="card viz">
      <h3>Net sonuca katkı</h3>
      <p>Tam kayıtlar · liste sırası · TL</p>
      {known.length ? (
        <div className="bridge">
          <div style={{ top: y(0) + '%' }} />
          {[...parts, ['Net', 0, total, known]].map(([key, a, b, g]) => {
            const tip = key + ' · ' + formatMoney(b - a) + ' · Birikimli ' + formatMoney(b);
            return (
              <button key={key} aria-label={tip} data-tip={tip} onClick={() => pick(key, g)}>
                <i
                  style={{
                    top: y(Math.max(a, b)) + '%',
                    height: Math.abs(y(b) - y(a)) + '%',
                    background: key === 'Net' ? '#36577a' : b < a ? '#d95362' : '#187b68',
                  }}
                />
                {key !== 'Net' && <span style={{ top: y(b) + '%' }} />}
                <small>{key}</small>
              </button>
            );
          })}
        </div>
      ) : (
        <p>Tam finansal kayıt yok</p>
      )}
    </section>
  );
}
