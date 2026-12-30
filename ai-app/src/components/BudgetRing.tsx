import { digitLen, formatTL, type Kurus } from '../lib/money';

/**
 * Logodaki saat halkasından türeyen günlük bütçe halkası.
 * Yeşil: kalan, turuncu: harcanan. Aşımda halka turuncuya döner ve aşım miktarı yazılır.
 */
export function BudgetRing({ budget, spent, size = 148, stroke = 14 }: { budget: Kurus; spent: Kurus; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const over = spent > budget;
  const spentFrac = budget > 0 ? Math.min(1, spent / budget) : 0;
  const remaining = budget - spent;
  const gap = spent > 0 && !over && spentFrac < 1 ? 6 : 0;
  const spentLen = Math.max(0, spentFrac * c - gap);
  const remainLen = Math.max(0, (1 - spentFrac) * c - gap);

  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Kalan bütçe ${formatTL(remaining)}, toplam ${formatTL(budget)}`}>
        <circle cx={size / 2} cy={size / 2} r={r} className="ring__track" strokeWidth={stroke} fill="none" />
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {remainLen > 0 ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              className="ring__remain"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${remainLen} ${c}`}
              strokeDashoffset={-(spentFrac * c + gap / 2)}
            />
          ) : null}
          {spent > 0 ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              className={'ring__spent' + (over ? ' is-over' : '')}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${over ? c : spentLen} ${c}`}
              strokeDashoffset={-(gap / 2)}
            />
          ) : null}
        </g>
      </svg>
      <div className="ring__center">
        <span className="ring__label">{over ? 'Bütçe aşımı' : 'Kalan'}</span>
        <span className={'ring__value tnum' + (over ? ' is-over' : '')} data-len={digitLen(formatTL(remaining))}>{formatTL(remaining)}</span>
        <span className="ring__sub tnum">/ {formatTL(budget)}</span>
      </div>
    </div>
  );
}
