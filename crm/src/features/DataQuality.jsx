import { meals } from '../analytics/boards';
import { Chart, Tabs, colors, Stats } from '../components/Visuals';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, CircleAlert, Clock3, DatabaseZap, RefreshCw } from 'lucide-react';
import { ErrorState, FilterSelect, LoadingState, PageHeading, SuccessState } from '../components/Ui';
import { initialCrmData } from '../data/crmData';
import { simulation } from '../domain/simulation';
import { auditFinancialUi } from '../quality/auditFinancialUi';
import { profileSections } from '../quality/profileSections';
import { formatCount, formatMoney, labelFor } from './recordPresentation';

const statuses = {
  PASS: { text: 'PASS · Başarılı', icon: CheckCircle2 },
  FAIL: { text: 'FAIL · Başarısız', icon: CircleAlert },
  NOT_RUN: { text: 'Çalıştırılamadı', icon: Clock3 },
};
const number = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const timestamp = new Intl.DateTimeFormat('tr-TR', {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: simulation.timeZone,
});
const groups = { base: 'Temel', custom: 'Özgün' };
const targetTypes = { exact: 'Kesin', approximate: 'Yaklaşık', derived: 'Veriye bağlı', minimum: 'Asgari' };

function valueText(value) {
  if (value == null) return '—';
  return typeof value === 'object'
    ? JSON.stringify(value)
    : typeof value === 'number'
      ? number.format(value)
      : String(value);
}

function ReportTable({ title, columns, rows }) {
  return (
    <div className="table-scroll quality-table" role="region" aria-label={title} tabIndex={0}>
      <table>
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th scope="col" key={column}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row, index) => (
              <tr key={index}>
                {row.map((value, column) => (
                  <td key={column}>{valueText(value)}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={columns.length}>Kayıt bulunamadı.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function CheckDetails({ result }) {
  const [offset, setOffset] = useState(0);
  const { icon: Icon, text } = statuses[result.status];
  return (
    <details className="quality-check">
      <summary>
        <span>
          <strong>
            {String(result.id).padStart(2, '0')} · {result.name}
          </strong>
          <small>{groups[result.kind]}</small>
        </span>
        <span>{result.issues.length} bulgu · Ayrıntı</span>
        <span className={`quality-status ${result.status.toLowerCase()}`}>
          <Icon size={16} aria-hidden="true" />
          {text}
        </span>
      </summary>
      <div className="quality-check-body">
        <p>
          Beklenen · 0 uyuşmazlık · Gerçekleşen ·{' '}
          {result.status === 'NOT_RUN' ? 'Doğrulanamadı' : result.issues.length}
        </p>
        <p>{result.tables.join(', ')}</p>
        <p>
          {formatCount(result.scanned)} kapsam kaydı · {formatCount(result.affected)} etkilenen kayıt veya
          teknik kontrol · {result.assertions} örnek doğrulaması
        </p>
        {result.pending.map((reason) => (
          <p key={reason} className="quality-note">
            {reason}
          </p>
        ))}
        {result.issues.length > 0 && (
          <>
            <ReportTable
              title={`Test ${result.id} bulguları`}
              columns={['Tablo', 'Kayıt', 'Alan', 'Neden / kaynak', 'Beklenen', 'Gerçekleşen', 'Düzeltme']}
              rows={result.issues
                .slice(offset, offset + 20)
                .map((issue) => [
                  issue.table,
                  issue.id,
                  issue.field,
                  `${issue.reason} (${issue.source})`,
                  issue.expected,
                  issue.actual,
                  issue.suggestion,
                ])}
            />
            {result.issues.length > 20 && (
              <div className="list-pagination">
                <p>
                  {offset + 1}–{Math.min(offset + 20, result.issues.length)} /{' '}
                  {formatCount(result.issues.length)} bulgu
                </p>
                <div className="pagination-controls">
                  <button
                    type="button"
                    className="button secondary"
                    disabled={!offset}
                    onClick={() => setOffset(offset - 20)}
                  >
                    Önceki
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    disabled={offset + 20 >= result.issues.length}
                    onClick={() => setOffset(offset + 20)}
                  >
                    Sonraki
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </details>
  );
}

function QualityReport({ report, previous }) {
  const [tab, setTab] = useState(0);
  const [profileIndex, selectProfile] = useState(0);
  const volumes = report.targets.slice(0, 11);
  function tests(key, group = '') {
    setKind(group);
    setStatus(key);
    setTab(1);
  }
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const results = report.results.filter(
    (row) => (!status || row.status === status) && (!kind || row.kind === kind),
  );
  const exclusions = Object.entries(report.validation.excludedCounts).filter(([, count]) => count > 0);
  const deviations = report.targets.filter(
    (row) => row.kind === 'exact' && (row.delta || row.mismatch),
  ).length;
  const sections = profileSections(report.profile, report.targets, {
    money: formatMoney,
    formatNumber: (value) => number.format(value),
    label: labelFor,
  });
  return (
    <>
      {report.totals.FAIL > 0 && <ErrorState>{report.totals.FAIL} test grubu başarısız.</ErrorState>}
      {report.totals.NOT_RUN > 0 && (
        <p className="quality-note" role="status">
          {report.totals.NOT_RUN} test grubu doğrulanamadı.
        </p>
      )}
      {!report.totals.FAIL && !report.totals.NOT_RUN && (
        <SuccessState>Tüm test grupları başarıyla tamamlandı.</SuccessState>
      )}
      <Tabs
        labels={['Genel Durum', 'Test Sonuçları', 'Hedef Kontrolü', 'Veri Profilleri']}
        value={tab}
        onChange={setTab}
      />
      {tab === 0 && (
        <>
          <Stats
            className="quality-overview"
            family="health"
            items={[
              ['Toplam kontrol', report.results.length, () => tests('')],
              ['PASS · Başarılı', report.totals.PASS, () => tests('PASS')],
              ['FAIL · Hatalı', report.totals.FAIL, () => tests('FAIL')],
              ['Çalıştırılamadı', report.totals.NOT_RUN, () => tests('NOT_RUN')],
              [
                'Başarı oranı',
                '%' + number.format((report.totals.PASS / report.results.length) * 100),
                () => tests('PASS'),
              ],
            ]}
            visuals={[
              {
                kind: 'bars',
                values: Object.keys(groups).map((k) => report.results.filter((r) => r.kind === k).length),
                label: 'Temel / özgün',
              },
              ...['PASS', 'FAIL', 'NOT_RUN'].map((k, i) => ({
                ratio: report.totals[k] / report.results.length,
                kind: ['segments', 'semi', 'radial'][i],
                tone: ['#187b68', '#d95362', '#64748b'][i],
              })),
              { ratio: report.totals.PASS / report.results.length },
            ]}
          />
          <div className="charts">
            <Chart
              title="Test sonuçları"
              kind="segment"
              data={Object.entries(report.totals)
                .filter(([k]) => statuses[k])
                .map(([k, n]) => [
                  statuses[k].text,
                  n,
                  () => tests(k),
                  k === 'PASS' ? colors[0] : k === 'FAIL' ? colors[3] : '#767676',
                ])}
            />
            <section className="card viz">
              <h3>Kontrol kategorileri</h3>
              <Stats
                family="health"
                visuals={Object.keys(groups).map((k, i) => {
                  const a = report.results.filter((r) => r.kind === k);
                  return {
                    kind: i ? 'segments' : 'radial',
                    ratio: a.filter((r) => r.status === 'PASS').length / a.length,
                  };
                })}
                items={Object.entries(groups).map(([key, name]) => {
                  const g = report.results.filter((r) => r.kind === key);
                  const count = g.filter((r) => r.status === 'PASS').length;
                  return [
                    name,
                    g.length ? '%' + number.format((count / g.length) * 100) : '—',
                    () => tests('', key),
                    count + ' / ' + g.length + ' başarılı',
                  ];
                })}
              />
              <div className="checkMap" aria-label="Kontrol numarası ve durum">
                {report.results.map((r) => (
                  <button
                    key={r.id}
                    aria-label={groups[r.kind] + ' · ' + r.id + ' · ' + r.status}
                    onClick={() => tests(r.status, r.kind)}
                    data-tip={groups[r.kind] + ' · ' + r.id + ' · ' + r.status}
                    className={r.status}
                  >
                    {r.id}
                  </button>
                ))}
              </div>
            </section>
            <Chart
              title="Eksik harcama kayıtları"
              note="Geçerli planlar · aylık sayı, test hatası sayılmaz"
              data={Array.from({ length: 10 }, (_, i) => [
                String(i + 1).padStart(2, '0') + '. ay',
                meals.filter((p) => p.spend && !p.spend.complete && +p.PlanDate.slice(5, 7) === i + 1)
                  .length,
              ]).sort((a, b) => b[1] - a[1])}
            />
          </div>
          <div className="charts">
            <Chart
              title="Kayıt hacimleri"
              kind="lollipop"
              data={volumes.map((r) => [r.name, r.actual, () => setTab(2)])}
            />
            <Chart
              title="Kesin hedeflerin gerçekleşmesi"
              kind="target"
              format={(v) => '%' + number.format(v)}
              data={volumes
                .filter((r) => r.kind === 'exact' && r.target > 0)
                .map((r) => [r.name, (100 * r.actual) / r.target, () => setTab(2)])}
            />
          </div>
        </>
      )}
      <p className="muted quality-meta">
        Son çalışma{' '}
        <time dateTime={report.completedAt}>{timestamp.format(new Date(report.completedAt))}</time>
        {' · '}Seed {simulation.seed}
        {' · '}1 Ocak–31 Ekim 2027
      </p>
      {previous && (
        <p className="muted quality-meta">
          Önceki ve son çalışma: PASS {previous.PASS} → {report.totals.PASS}, FAIL {previous.FAIL} →{' '}
          {report.totals.FAIL}, çalıştırılamadı {previous.NOT_RUN} → {report.totals.NOT_RUN}.
        </p>
      )}
      {exclusions.length > 0 && (
        <section className="card quality-section" aria-label="Dışlanan kayıtlar">
          <ErrorState>
            Profillerden dışlanan kayıtlar:{' '}
            {exclusions.map(([table, count]) => `${table} ${count}`).join(', ')}.
          </ErrorState>
          <details>
            <summary>Dışlama nedenleri ve etkilenen tablolar</summary>
            <ReportTable
              title="Dışlama nedenleri"
              columns={['Tablo', 'Kayıt', 'Alan', 'Neden']}
              rows={[...report.validation.errors, ...report.validation.warnings].map((issue) => [
                issue.table,
                issue.id ?? (issue.rowIndex == null ? '—' : `Satır ${issue.rowIndex + 1}`),
                issue.field,
                issue.message,
              ])}
            />
          </details>
        </section>
      )}

      <section hidden={tab !== 1} className="card quality-section" aria-labelledby="quality-test-title">
        <h2 id="quality-test-title">Test sonuçları</h2>
        <div className="quality-filters">
          <FilterSelect
            label="Test grubu"
            value={kind}
            options={[
              { value: '', label: 'Tümü' },
              { value: 'base', label: 'Temel' },
              { value: 'custom', label: 'Özgün' },
            ]}
            onChange={(event) => setKind(event.target.value)}
          />
          <FilterSelect
            label="Test durumu"
            value={status}
            options={[
              { value: '', label: 'Tümü' },
              ...Object.entries(statuses).map(([value, { text }]) => ({ value, label: text })),
            ]}
            onChange={(event) => setStatus(event.target.value)}
          />
        </div>
        <p role="status" className="muted quality-meta">
          {results.length} test grubu
        </p>
        {results.length ? (
          results.map((result) => (
            <CheckDetails key={`${result.id}-${report.completedAt}`} result={result} />
          ))
        ) : (
          <p className="quality-note">Bu filtreye uyan test sonucu yok.</p>
        )}
      </section>

      <section hidden={tab !== 2} className="card quality-section" aria-labelledby="quality-target-title">
        <h2 id="quality-target-title">Başlangıç hedefleri ve gerçekleşen</h2>
        <p className="muted quality-meta">
          {deviations} kesin hedef sapması. {report.validation.errors.length} veri bütünlüğü bulgusu.
        </p>
        <details open>
          <summary>11 tablo ve kayıt hacmi</summary>
          <ReportTable
            title="Başlangıç kayıt hacmi"
            columns={['Tablo', 'Hedef türü', 'Hedef', 'Gerçekleşen', 'Sapma', 'Durum', 'Not']}
            rows={report.targets
              .slice(0, 11)
              .map((row) => [
                row.name,
                targetTypes[row.kind],
                row.target,
                row.actual,
                row.delta,
                row.delta || row.mismatch ? 'Sapma' : 'Uyumlu',
                row.explanation,
              ])}
          />
        </details>
        <details>
          <summary>Dağılımlar, referans fiyatlar ve kampanya takvimi</summary>
          <ReportTable
            title="Senaryo hedefleri"
            columns={['Ölçü', 'Hedef türü', 'Hedef', 'Gerçekleşen', 'Sapma', 'Durum', 'Not']}
            rows={report.targets
              .slice(11)
              .map((row) => [
                row.name,
                targetTypes[row.kind],
                row.target,
                row.actual,
                row.delta ?? (row.mismatch ? 'Uyuşmuyor' : '—'),
                row.kind === 'exact'
                  ? row.delta || row.mismatch
                    ? 'Sapma'
                    : 'Uyumlu'
                  : targetTypes[row.kind],
                row.explanation,
              ])}
          />
        </details>
      </section>

      <section hidden={tab !== 3} className="card quality-section" aria-labelledby="quality-profile-title">
        <h2 id="quality-profile-title">Veri profilleri</h2>
        <p className="muted quality-meta">Mevcut veri üzerinden hesaplanan {sections.length} profil.</p>
        <FilterSelect
          label="Profil"
          value={profileIndex}
          onChange={(e) => selectProfile(+e.target.value)}
          options={sections.map((s, i) => ({ label: s.title, value: i }))}
        />
        {sections.map(
          (section, index) =>
            index === profileIndex && (
              <details open key={section.title}>
                <summary>
                  {index + 1}. {section.title}
                </summary>
                {section.description && <p className="muted quality-meta">{section.description}</p>}
                {section.tables.map(({ columns, rows }, tableIndex) => (
                  <ReportTable
                    key={tableIndex}
                    title={section.tables.length > 1 ? `${section.title} · ${columns[0]}` : section.title}
                    columns={columns}
                    rows={rows}
                  />
                ))}
              </details>
            ),
        )}
      </section>
    </>
  );
}

export function DataQuality({ data = initialCrmData, baseline = initialCrmData, onReport }) {
  const [report, setReport] = useState(null);
  const [previous, setPrevious] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const running = useRef(false);
  const current = useRef(null);

  async function run() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      const [financialAudit, { runDataQualityChecks }] = await Promise.all([
        auditFinancialUi(),
        import('../quality/runDataQualityChecks'),
      ]);
      const result = runDataQualityChecks(data, {
        baseline,
        initialSnapshot: data === baseline,
        financialAudit,
      });
      setPrevious(current.current?.totals ?? null);
      current.current = result;
      setReport(result);
      onReport?.(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    run();
  }, [data, baseline]);

  return (
    <div className="quality-page">
      <a className="quality-back" href="#/overview">
        <ArrowLeft size={16} aria-hidden="true" /> Yönetim paneline dön
      </a>
      <div className="quality-heading">
        <PageHeading
          title="Veri kalitesi"
          description="Kayıtları, senaryo hedeflerini ve hesaplamaları denetleyin."
          icon={DatabaseZap}
        />
        <button type="button" className="button primary quality-run" disabled={busy} onClick={run}>
          <RefreshCw size={16} aria-hidden="true" /> Testleri yeniden çalıştır
        </button>
      </div>
      {busy && <LoadingState>Veri kalitesi testleri çalışıyor…</LoadingState>}
      {error && <ErrorState>Testler çalıştırılamadı. {error}</ErrorState>}
      {report && <QualityReport report={report} previous={previous} />}
    </div>
  );
}
