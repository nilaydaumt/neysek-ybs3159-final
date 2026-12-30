import {
  ArrowUpRight,
  UsersRound,
  GraduationCap,
  Compass,
  Building2,
  CalendarDays,
  CheckCheck,
  Wallet,
  RefreshCcw,
  Receipt,
  TrendingUp,
  Scale,
  Percent,
  Headset,
  CircleCheck,
  Clock3,
  Target,
  Heart,
  UserRoundPlus,
  TriangleAlert,
  UserRoundMinus,
  Database,
  ShieldCheck,
  CircleX,
  PauseCircle,
  Activity,
  History,
  ChartNoAxesCombined,
  CalendarClock,
} from 'lucide-react';
import { Spark } from './Premium';

const sets = {
  clients: [UsersRound, GraduationCap, Compass, Building2],
  meals: [CalendarDays, CheckCheck, Wallet, History, CircleX, RefreshCcw],
  behavior: [UsersRound, TriangleAlert, Heart],
  campaigns: [Receipt, Activity, CheckCheck],
  support: [Headset, TriangleAlert, Clock3, CalendarClock],
  money: [Receipt, TrendingUp, Scale, Percent],
  service: [Headset, CircleCheck, Clock3, Target],
  analytics: [UsersRound, Wallet, Building2],
  rfm: [Heart, UserRoundPlus, TriangleAlert, UserRoundMinus],
  returns: [UsersRound, RefreshCcw, UserRoundMinus, Percent],
  health: [Database, ShieldCheck, CircleX, PauseCircle, Activity],
  profile: [CalendarDays, History, Wallet, Headset],
  plan: [Wallet, Receipt, Scale, Activity],
  firm: [CalendarClock, Clock3, Activity, Headset],
};
const accent = ['#187b68', '#477ed8', '#c17217', '#8263bf', '#16845b'];
export function Metric({
  label,
  icon: Icon = ChartNoAxesCombined,
  action,
  children,
  tools,
  overview,
  style,
}) {
  const Tag = action ? 'button' : 'article';
  return (
    <Tag
      data-kpi={overview}
      style={style}
      className={'card metric ' + (overview ? 'dashboard-kpi' : 'stat')}
      onClick={action}
    >
      <div className={overview ? 'dashboard-kpi-top' : 'metricTop'}>
        <span className={'tile-icon ' + (['plans', 'open'].includes(overview) ? 'orange' : '')}>
          <Icon size={17} aria-hidden="true" />
        </span>
        <h3>{label}</h3>
        {tools}
        {action && <ArrowUpRight size={15} aria-hidden="true" />}
      </div>
      {children}
    </Tag>
  );
}

export function monthSeries(rows, key, months = 10) {
  return Array.from(
    { length: months },
    (_, i) => rows.filter((r) => Number(r[key]?.slice(5, 7)) === i + 1).length,
  );
}
export function Mini({ spec }) {
  if (!spec) return null;
  const { values, ratio, kind, label } = spec;
  if (kind === 'mix' && values.some((n) => n > 0))
    return (
      <span
        className="mixBar"
        role="img"
        data-tip={label + ' · ' + values.join(' / ')}
        aria-label={label + ' · ' + values.join(' / ')}
      >
        {values.map((n, i) =>
          n > 0 ? (
            <i
              key={i}
              style={{ flex: n, background: (spec.colors || ['#477ed8', '#e99a45', '#d95362'])[i] }}
            />
          ) : null,
        )}
      </span>
    );
  if (kind === 'zero' && Number.isFinite(ratio)) {
    const size = Math.min(50, Math.abs(ratio) * 50);
    return (
      <span className="zeroBar" role="img" aria-label={label + ' · ' + (ratio * 100).toFixed(2) + '%'}>
        <i
          style={{
            width: size + '%',
            left: (ratio < 0 ? 50 - size : 50) + '%',
            background: ratio < 0 ? '#d95362' : '#187b68',
          }}
        />
      </span>
    );
  }
  if ((kind === 'trace' || kind === 'area') && values?.length > 1) {
    return (
      <span className={kind}>
        <Spark values={values} label={label} />
      </span>
    );
  }
  if (values?.length >= 1 && kind !== 'mix') {
    if (kind === 'spark') return <Spark values={values} label={label} />;
    const max = Math.max(...values.map(Math.abs), 1);
    return (
      <span
        className={'miniBars ' + (kind === 'signed' ? 'split' : spec.paired ? 'pairs' : '')}
        role="img"
        data-tip={label + ' · ' + values.map((n) => n.toLocaleString('tr-TR')).join(' / ')}
        aria-label={label + ' · ' + values.join(' / ')}
      >
        {values.map((n, i) => (
          <i
            key={i}
            style={{
              background: spec.paired ? (i % 2 ? '#187b68' : '#477ed8') : undefined,
              height: (Math.abs(n) / max) * (kind === 'signed' ? 49 : 100) + '%',
              ...(kind === 'signed'
                ? {
                    top: '50%',
                    transform: n >= 0 ? 'translateY(-100%)' : 'none',
                    background: n < 0 ? '#d95362' : '#187b68',
                  }
                : {}),
            }}
          />
        ))}
      </span>
    );
  }
  if (!Number.isFinite(ratio) || ratio < 0 || ratio > 1) return null;
  const text = ratio.toLocaleString('tr-TR', { style: 'percent', maximumFractionDigits: 2 });
  return (
    <span
      className={'miniRatio ' + (kind || 'radial')}
      role="img"
      data-tip={(label || 'Pay') + ' · ' + text}
      aria-label={(label || 'Pay') + ' · ' + text}
      style={{ '--fraction': ratio * 100 + '%' }}
    >
      {kind === 'semi' ? (
        <svg viewBox="0 0 64 36">
          <path d="M4 32 A28 28 0 0 1 60 32" stroke="#e6edf3" />
          {ratio > 0 && (
            <path
              d="M4 32 A28 28 0 0 1 60 32"
              stroke="currentColor"
              pathLength="100"
              strokeDasharray={ratio * 100 + ' 100'}
            />
          )}
        </svg>
      ) : null}
    </span>
  );
}
export function Stats({ items, family = 'profile', visuals = [], className = '' }) {
  return (
    <div className={'stats metrics ' + className} data-family={family}>
      {items.map(([label, value, action, hint], i) => {
        const spec = visuals[i];
        const tone = spec?.tone || accent[i % accent.length];
        return (
          <Metric
            key={label}
            label={label}
            icon={sets[family]?.[i]}
            action={action}
            style={{ '--accent': tone }}
          >
            <div className="metricLine">
              <strong>{value ?? '—'}</strong>
              {!['area', 'mix', 'zero', 'segments'].includes(spec?.kind) && <Mini spec={spec} />}
            </div>
            {['area', 'mix', 'zero', 'segments'].includes(spec?.kind) && <Mini spec={spec} />}
            {(hint || spec?.label) && <small>{hint || spec.label}</small>}
          </Metric>
        );
      })}
    </div>
  );
}
