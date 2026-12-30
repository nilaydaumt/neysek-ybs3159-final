import { useState } from 'react';
import { rfmSegments } from '../analytics/rfm';
import { ticketResolutionHours } from '../domain/crmMetrics';
const pct = (n) => n.toLocaleString('tr-TR', { style: 'percent', maximumFractionDigits: 1 });
const ink = { loyal: '#187b68', risk: '#d95362', passive: '#71849c', potential: '#e99a45' };
export const priority = (rows) => ({
  kind: 'mix',
  values: ['Low', 'Medium', 'High'].map((k) => rows.filter((r) => r.Priority === k).length),
  label: 'Düşük / orta / yüksek',
});
export function duration(rows) {
  const sorted = rows
    .filter((t) => Number.isFinite(ticketResolutionHours(t)))
    .sort((a, b) => a.ResolvedAt.localeCompare(b.ResolvedAt));
  const hours = sorted.map((t) => +ticketResolutionHours(t).toFixed(2));
  return { kind: 'trace', values: hours, label: 'Çözüm sırasıyla süre · saat' };
}
export function MarkRows({ rows, kind, format, colors, series, max }) {
  const scale = kind === 'scores' ? 5 : kind === 'rates' ? 1 : max === 0.001 ? 1 : max;
  return (
    <div className={'marks ' + kind}>
      {rows.map(({ label, values, click, color }) => {
        const tip =
          label +
          ' · ' +
          values.map((v, i) => (series[i] || '') + ' ' + (v == null ? '—' : format(v))).join(' / ') +
          (kind === 'pair' && values.every(Number.isFinite)
            ? ' · Fark ' + format(values[1] - values[0])
            : '');
        const pts = values.map((v) => (v == null ? null : (100 * v) / scale));
        const Tag = click ? 'button' : 'div';
        return (
          <Tag key={label} onClick={click} tabIndex={0} aria-label={tip} data-tip={tip}>
            <span>{label}</span>
            <b>{values.map((v) => (v == null ? '—' : format(v))).join(' / ')}</b>
            <span className="axisDots">
              {kind === 'pair' && pts.every(Number.isFinite) && (
                <i style={{ left: Math.min(...pts) + '%', width: Math.abs(pts[1] - pts[0]) + '%' }} />
              )}
              {pts.map(
                (x, i) =>
                  x != null && (
                    <em
                      key={i}
                      style={{
                        left: x + '%',
                        background: kind === 'rates' ? color : colors[i],
                        top:
                          kind === 'scores' || kind === 'dots'
                            ? ((i + 0.5) * 100) / pts.length + '%'
                            : '50%',
                      }}
                    />
                  ),
              )}
            </span>
          </Tag>
        );
      })}
      <small>0 — {format(scale)}</small>
    </div>
  );
}
export function Matrix({ rows, format, max, series, colors }) {
  return (
    <div className="eventMatrix">
      {rows.map(({ label, values, click }) => (
        <button key={label} onClick={click}>
          <b>{label}</b>
          {values.map((v, i) => (
            <span
              key={i}
              data-tip={label + ' · ' + series[i] + ' · ' + (v ?? '—')}
              style={{
                background:
                  'color-mix(in srgb,' +
                  colors[i] +
                  ' ' +
                  (v == null ? 0 : 8 + (v / max) * 38) +
                  '%, white)',
              }}
            >
              {v == null ? '—' : format(v)}
            </span>
          ))}
        </button>
      ))}
    </div>
  );
}
export function Waffle({ rows, total }) {
  let cursor = 0;
  const ends = rows.map((r) => (cursor += (100 * r.values[0]) / total));
  return (
    <div className="waffle" aria-hidden="true">
      {Array.from({ length: 100 }, (_, i) => {
        const r = rows[ends.findIndex((x) => x >= i + 0.5)];
        return (
          <i
            key={i}
            data-tip={r.label + ' · ' + pct(r.values[0] / total)}
            style={{ background: r.color }}
          />
        );
      })}
    </div>
  );
}
export function Scatter({ records, pick, bubble = false }) {
  const [chosen, set] = useState('');
  const filter = records.some((r) => r.segment === chosen) ? chosen : '';
  const shown = records.filter((r) => !filter || r.segment === filter);
  const groups = new Map();
  for (const r of shown) {
    const key = [r.frequency, r.monetary, r.segment, bubble ? r.recency : ''].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  const fx = Math.max(1, ...records.map((r) => r.frequency)),
    my = Math.max(1, ...records.map((r) => r.monetary)),
    days = Math.max(1, ...records.map((r) => r.recency));
  const tl = (v) => (v / 100).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺';
  return (
    <section className="card viz">
      <h3>Müşteri davranışı</h3>
      <p>Harcama (₺) × geçerli plan sayısı{bubble ? ' · Alan: son plandan geçen gün' : ''}</p>
      <div className="legend">
        {Object.keys(ink).map((s, i) => (
          <button key={s} aria-pressed={!filter || filter === s} onClick={() => set(filter === s ? '' : s)}>
            <i style={{ background: ink[s] }} />
            {['Sadık', 'Riskli', 'Pasif', 'Potansiyel'][i]}
          </button>
        ))}
      </div>
      {!records.length ? (
        'Puanlanabilir kayıt yok'
      ) : (
        <div className="scatter">
          <small>{tl(my)}</small>
          <small>0</small>
          <small>{fx} plan</small>
          {[...groups.values()]
            .sort((a, b) => b[0].recency - a[0].recency)
            .map((g) => {
              const r = g[0],
                size = bubble ? Math.max(5, 24 * Math.sqrt(r.recency / days)) : 8;
              const tip =
                rfmSegments[r.segment] +
                ' · ' +
                g.length +
                ' kişi · ' +
                r.frequency +
                ' plan · ' +
                tl(r.monetary) +
                (bubble ? ' · ' + r.recency + ' gün' : '');
              return (
                <button
                  key={r.id}
                  aria-label={tip}
                  data-tip={tip}
                  style={{
                    left: (r.frequency / fx) * 100 + '%',
                    bottom: (r.monetary / my) * 100 + '%',
                    width: size,
                    height: size,
                    background: ink[r.segment],
                  }}
                  onClick={() => pick(tip, g)}
                />
              );
            })}
        </div>
      )}
    </section>
  );
}
export function Calendar({ rows, pick, date }) {
  const dates = rows.filter((t) => t.FollowUpDate);
  const months = [...new Set(dates.map((t) => t.FollowUpDate.slice(0, 7)))].sort();
  const [selected, set] = useState('');
  const month = months.includes(selected)
    ? selected
    : months.includes(date.slice(0, 7))
      ? date.slice(0, 7)
      : months.at(-1);
  const start = new Date(month + '-01T00:00:00Z');
  const days = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  return (
    <section className="card viz">
      <h3>Takip takvimi</h3>
      {!month ? (
        'Takip tarihi yok'
      ) : (
        <>
          <select aria-label="Takip ayı" value={month} onChange={(e) => set(e.target.value)}>
            {months.map((m) => (
              <option key={m} value={m}>
                {new Date(m + '-01').toLocaleDateString('tr-TR', {
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'UTC',
                })}
              </option>
            ))}
          </select>
          <div className="calGrid">
            {['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pa'].map((x) => (
              <b key={x}>{x}</b>
            ))}
            {Array.from({ length: days }, (_, i) => {
              const d = month + '-' + String(i + 1).padStart(2, '0'),
                g = dates.filter((t) => t.FollowUpDate === d),
                tip = d + ' · ' + g.length + ' takip';
              return (
                <button
                  key={d}
                  disabled={!g.length}
                  data-tip={tip}
                  aria-label={tip}
                  style={{
                    gridColumnStart: i ? undefined : ((start.getUTCDay() + 6) % 7) + 1,
                    background: !g.length
                      ? '#f3f6f9'
                      : g.length === 1
                        ? '#b4e6db'
                        : g.length === 2
                          ? '#57c5b0'
                          : '#146756',
                    color: g.length > 2 ? 'white' : '#20364a',
                  }}
                  onClick={() => pick(d, g)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <p>Koyu renk daha çok takip gösterir. Çözülenler dahil.</p>
        </>
      )}
    </section>
  );
}
