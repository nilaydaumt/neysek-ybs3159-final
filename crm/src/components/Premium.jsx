import { useState, useId } from 'react';
import { ChartColumn, ChartSpline } from 'lucide-react';
import { percent } from './Visuals';
export function Avatar({ name }) {
  return (
    <span className="avatar" aria-hidden="true">
      {name
        ?.split(' ')
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toLocaleUpperCase('tr')}
    </span>
  );
}
export function Gauge({ ratio, label }) {
  const arc = 'M 12 71 A 59 59 0 0 1 130 71';
  return (
    <div className="gauge">
      <svg viewBox="0 0 142 79" aria-hidden="true" fill="none" strokeWidth="12" strokeLinecap="round">
        <path d={arc} stroke="#e7ecf1" />
        {ratio > 0 && (
          <path
            d={arc}
            stroke={ratio > 1 ? '#d95362' : '#187b68'}
            pathLength="100"
            strokeDasharray={Math.min(1, ratio) * 100 + ' 100'}
          />
        )}
      </svg>
      <strong>{percent(ratio)}</strong>
      <small>{label}</small>
    </div>
  );
}
export function SwitchPlot({ bars, toggle }) {
  return (
    <div className="plotSwitch">
      {[ChartSpline, ChartColumn].map((Icon, i) => (
        <button
          key={i}
          aria-pressed={bars === !!i}
          aria-label={i ? 'Sütun görünümü' : 'Çizgi görünümü'}
          onClick={() => toggle(!!i)}
        >
          <Icon size={16} />
        </button>
      ))}
    </div>
  );
}
export function Panels({ labels, children }) {
  const [tab, set] = useState(0);
  return (
    <>
      <div className="subTabs">
        {labels.map((x, i) => (
          <button key={x} aria-pressed={i === tab} onClick={() => set(i)}>
            {x}
          </button>
        ))}
      </div>
      {children[tab]}
    </>
  );
}
export function Spark({ values, label }) {
  const uid = useId();
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const points = values
    .map((n, i) => [2 + (i * 94) / (values.length - 1), 32 - (29 * n) / max].join(','))
    .join(' ');
  return (
    <svg
      className="spark"
      preserveAspectRatio="none"
      viewBox="0 0 100 36"
      role="img"
      aria-label={label + ' · ' + values.join(', ')}
    >
      <title>
        {label} · {values.join(' / ')}
      </title>
      <defs>
        <linearGradient id={uid} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".24" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={'2,36 ' + points + ' 96,36'} fill={'url(#' + uid + ')'} />
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
      <circle cx="96" cy={32 - (29 * values.at(-1)) / max} r="3" fill="currentColor" />
    </svg>
  );
}
