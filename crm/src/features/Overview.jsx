import { Executive } from './Actions';
import { Metric } from '../components/Metric';
import { Mini } from '../components/Metric';
import { priority, duration } from '../components/Insights';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Info,
  Clock3,
  DatabaseZap,
  Headset,
  Repeat2,
  UserRoundPlus,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { calculateOverview, compareMetric, validateReportFilters } from '../analytics/overview';
import { dayDistance } from '../domain/crmDates';
import { simulation } from '../domain/simulation';
import { overviewSource } from '../analytics/overviewSource';
import { kpiDefinitions, overviewHref, reportHref } from '../analytics/overviewLinks';
import { metricQuality } from '../analytics/reportQuality';
import { initialDataValidation } from '../data/crmData';
import { ErrorState, LoadingState, StatusBadge } from '../components/Ui';
import { ReportFilters } from '../components/ReportFilters';
import { OverviewCharts } from './OverviewCharts';

const icons = {
  plans: CalendarDays,
  active: UsersRound,
  activated: UserRoundPlus,
  repeat: Repeat2,
  budget: Wallet,
  partners: Building2,
  open: Headset,
  resolution: Clock3,
};
const number = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const signed = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const date = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Istanbul',
});
const dateRange = (start, end) => date.formatRange(new Date(start), new Date(end));

function metricDisplay(item, unit) {
  if (item.status === 'na') return 'Uygulanamaz';
  if (item.status === 'unknown') return 'Doğrulanamıyor';
  if (item.status !== 'value') return 'Hesaplanabilir veri bulunmuyor';
  return unit === 'percent'
    ? `%${item.value.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `${number.format(item.value)} ${unit}`;
}

function MetricCard({ kpi, report, quality, source }) {
  const meta = kpiDefinitions[kpi];
  const value = report.kpis[kpi];
  const previous = report.previous?.[kpi];
  const change = !quality.blocked && compareMetric(value, previous, meta.unit);
  const Icon = icons[kpi];
  const link = value.groups && !quality.blocked ? reportHref(report.scope, kpi) : null;
  const supportsComparison = report.previousPeriod.available && value.status !== 'na';
  const preferred = kpi === 'open' || kpi === 'resolution' ? -1 : 1;
  const changeClass =
    change && preferred && change.difference
      ? preferred * change.difference > 0
        ? 'favorable'
        : 'unfavorable'
      : '';
  const label = meta.title;
  const rows = (ids) => source.data.Tickets.filter((t) => ids?.includes(t.TicketID));
  function visual() {
    switch (kpi) {
      case 'plans':
        return {
          kind: 'area',
          values: report.charts.trend.map((g) => g.series.reduce((a, p) => a + p.value, 0)),
          label,
        };
      case 'active':
        return {
          kind: 'bars',
          values: ['Student', 'Traveler'].map(
            (type) =>
              value.groups.all.filter((id) => source.customer.get(id)?.CustomerType === type).length,
          ),
          paired: true,
          label: 'Öğrenci / gezgin',
        };
      case 'activated':
        return { kind: 'trace', values: report.charts.newExisting.map((g) => g.series[0].value), label };
      case 'partners':
        return {
          kind: 'segments',
          ratio: value.value / report.partners.length,
          label: 'Aktif / tüm aşamalar',
        };
      case 'open':
        return priority(rows(value.groups.open));
      case 'resolution':
        return duration(rows(value.groups.all));
      default:
        return { kind: kpi === 'budget' ? 'semi' : 'radial', ratio: value.value / 100, label };
    }
  }
  return (
    <Metric
      overview={kpi}
      icon={Icon}
      label={meta.title}
      tools={
        <>
          <details className="metricInfo">
            <summary aria-label={meta.title + ' hesaplama bilgisi'}>
              <Info size={16} />
            </summary>
            <div>
              {meta.method} {value.numerator != null && 'Pay: ' + value.numerator + '. '}{' '}
              {value.inProgress != null && 'İşlemde: ' + value.inProgress + '. '}{' '}
              {value.denominator != null && 'Payda: ' + value.denominator + '. '}{' '}
              {value.excluded != null && 'Hariç: ' + value.excluded + ' eksik plan. '}{' '}
              {meta.unit === 'percent' && 'yp: yüzde puan.'}{' '}
              {meta.unfiltered && 'Kanal filtresi uygulanmaz.'}
            </div>
          </details>
          {link && (
            <a
              href={link}
              className="icon-button detail-shortcut"
              aria-label={`${meta.title} ayrıntılarını aç`}
            >
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          )}
        </>
      }
    >
      <p
        className={`dashboard-kpi-value ${value.status !== 'value' || quality.blocked ? 'unavailable' : ''}`}
      >
        {quality.blocked ? 'Doğrulanamıyor' : metricDisplay(value, meta.unit)}
      </p>

      {value.status === 'value' && !quality.blocked && (
        <div className="kpiGlyph">
          <Mini spec={visual()} />
        </div>
      )}
      {!quality.blocked && kpi === 'budget' && value.denominator !== undefined && (
        <p className="kpi-scope">Tam harcama kaydı olan planlar</p>
      )}

      {!quality.blocked && value.unknownCount > 0 && (
        <p className="kpi-scope">
          {value.unknownCount} çözülmemiş talebin geçmiş açık/işlemde ayrımı bilinmiyor.
        </p>
      )}
      {quality.blocked ? (
        <p className="quality-note">
          Veri kalitesi uyarısı · {quality.exclusions} dışlanan kayıt. {quality.reason}
        </p>
      ) : (
        value.status !== 'na' && (
          <div className="dashboard-delta">
            {change ? (
              <>
                <span className={`delta-value ${changeClass}`}>
                  {change.difference > 0 ? '↑ ' : change.difference < 0 ? '↓ ' : ''}
                  {signed.format(change.difference)} {change.unit === 'pp' ? 'yp' : change.unit}
                </span>
                {change.relative !== null && (
                  <span className="muted"> (%{signed.format(change.relative)})</span>
                )}
                {changeClass && (
                  <span className={`delta-indicator ${changeClass}`}>
                    {changeClass === 'favorable' ? 'Olumlu' : 'Olumsuz'}
                  </span>
                )}
              </>
            ) : (
              <span className="muted">
                {supportsComparison
                  ? 'Karşılaştırılabilir veri bulunmuyor'
                  : 'Önceki tam dönem kapsam dışında'}
              </span>
            )}
          </div>
        )
      )}
    </Metric>
  );
}

export function Overview({
  remember,
  source = overviewSource,
  canAudit,
  initialFilters,
  quality,
  qualityPending,
}) {
  const [filters, setFilters] = useState(initialFilters);
  const filterError = validateReportFilters(filters);
  const report = useMemo(
    () => (filterError ? null : calculateOverview(source, filters)),
    [source, filters, filterError],
  );
  const qualityFor = (key) => metricQuality(key, quality, initialDataValidation);

  function update(next) {
    setFilters(next);
    if (!validateReportFilters(next)) {
      window.history.replaceState(null, '', overviewHref(next));
      remember?.(overviewHref(next));
    }
  }

  return (
    <>
      <div className="dashboardHead">
        <h1>Yönetim paneli</h1>
        {canAudit && (
          <a className="button quality-hero-link" href="#/overview/quality">
            <DatabaseZap size={16} aria-hidden="true" /> Veri kalitesi{' '}
            <ArrowRight size={15} aria-hidden="true" />
          </a>
        )}
      </div>
      <ReportFilters filters={filters} onChange={update} />
      {filterError && <ErrorState>{filterError}</ErrorState>}
      {!filterError && qualityPending && (
        <LoadingState>Veri kalitesi ve rapor kapsamı kontrol ediliyor…</LoadingState>
      )}
      {report && !qualityPending && (
        <>
          <div className="dashboard-period">
            <p>
              {report.previousPeriod.available ? (
                <>
                  Önceki dönem{' '}
                  <strong>{dateRange(report.previousPeriod.start, report.previousPeriod.end)}</strong>
                </>
              ) : (
                'Önceki eş uzunluklu dönem veri kapsamı dışında.'
              )}
            </p>
            <StatusBadge>Sentetik veri</StatusBadge>
          </div>
          {((report.previousPeriod.available &&
            dayDistance(simulation.dataStart, report.previousPeriod.end) < 119) ||
            dayDistance(simulation.dataStart, report.scope.end) < 119) && (
            <p className="muted dashboard-coverage">
              Aktiflik pencereleri simülasyonun 1 Ocak 2027 başlangıcıyla sınırlıdır.
            </p>
          )}
          <div className="dashboard-kpi-layout">
            {Object.keys(icons).map((key) => (
              <MetricCard source={source} key={key} kpi={key} report={report} quality={qualityFor(key)} />
            ))}
          </div>
          <Executive {...{ source, report, qualityFor }} />
          <OverviewCharts report={report} qualityFor={qualityFor} />
        </>
      )}
    </>
  );
}
