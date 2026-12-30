/** Dekoratif öğeler: vurgu çizgileri, alt çizgi kıvrımı, organik şekiller ve yay biçimli bütçe göstergesi. */
import { formatTL, type Kurus } from '../lib/money';

export function Sparks({ className, color = 'var(--orange)' }: { className?: string; color?: string }) {
  return (
    <svg className={'sparks ' + (className ?? '')} width="34" height="30" viewBox="0 0 34 30" fill="none" aria-hidden>
      <path d="M8 13 3 5" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M17 11 18 2" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M24 17 32 12" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function Swoosh({ className, width = 140 }: { className?: string; width?: number }) {
  return (
    <svg className={'swoosh ' + (className ?? '')} width={width} height="14" viewBox="0 0 140 14" fill="none" aria-hidden preserveAspectRatio="none">
      <path d="M3 10c30-7 82-9 134-5" stroke="var(--orange)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const BLOBS = [
  'M44 -12c58 -8 118 20 124 78 6 54 -40 92 -96 98 -58 6 -98 -30 -104 -78 -6 -46 18 -90 76 -98Z',
  'M60 4c46 4 92 40 86 92 -6 50 -58 70 -104 60 -46 -10 -70 -50 -58 -94 10 -40 36 -62 76 -58Z',
];

export function Blob({ className, variant = 0, color }: { className?: string; variant?: 0 | 1; color: string }) {
  return (
    <svg className={'blob ' + (className ?? '')} viewBox="-20 -20 200 200" aria-hidden>
      <path d={BLOBS[variant]} fill={color} />
    </svg>
  );
}

/**
 * 270°'lik yay biçimli bütçe göstergesi. Yeşil yay kalan bütçenin günlük bütçeye oranıdır;
 * aşımda yay turuncuya döner. Değerler uygulama durumundan gelir.
 */
export function ArcGauge({ budget, spent }: { budget: Kurus; spent: Kurus }) {
  const S = 220;
  const stroke = 16;
  const r = (S - stroke) / 2;
  const c = 2 * Math.PI * r;
  const arc = c * 0.75;
  const remaining = budget - spent;
  const over = remaining < 0;
  const f = budget > 0 ? Math.max(0, Math.min(1, remaining / budget)) : 0;
  const endAngle = ((135 + 270 * f) * Math.PI) / 180;
  const kx = S / 2 + r * Math.cos(endAngle);
  const ky = S / 2 + r * Math.sin(endAngle);
  const H = Math.ceil(S / 2 + r * Math.SQRT1_2 + stroke / 2 + 2);
  return (
    <div className={'gauge' + (over ? ' is-over' : '')}>
      <svg viewBox={`0 0 ${S} ${H}`} role="img" aria-label={`Kalan bütçe ${formatTL(remaining)}, günlük bütçe ${formatTL(budget)}`}>
        <circle cx={S / 2} cy={S / 2} r={r} fill="none" className="gauge__track" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${arc} ${c}`} transform={`rotate(135 ${S / 2} ${S / 2})`} />
        {over ? (
          <circle cx={S / 2} cy={S / 2} r={r} fill="none" className="gauge__over" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${arc} ${c}`} transform={`rotate(135 ${S / 2} ${S / 2})`} />
        ) : f > 0 ? (
          <>
            <circle cx={S / 2} cy={S / 2} r={r} fill="none" className="gauge__value" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${arc * f} ${c}`} transform={`rotate(135 ${S / 2} ${S / 2})`} />
            <circle cx={kx} cy={ky} r={stroke / 2 - 3.5} className="gauge__knob" />
          </>
        ) : null}
      </svg>
      <div className="gauge__center">
        <strong className="tnum">{formatTL(remaining)}</strong>
        <span>{over ? 'Bütçe aşımı' : 'Kalan bütçe'}</span>
        <small className="tnum">/ {formatTL(budget)}</small>
      </div>
    </div>
  );
}
