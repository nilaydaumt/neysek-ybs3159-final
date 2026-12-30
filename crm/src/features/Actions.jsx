import { useMemo, useState } from 'react';
import { Insight } from '../components/WorkspaceTools';
import { calculateRfm, rfmSegments } from '../analytics/rfm';
import { reportHref } from '../analytics/overviewLinks';
import { partnerStageLabels } from '../analytics/overview';
import { SegmentList } from './SegmentList';
import { labelFor } from './recordPresentation';
import { budgetByGroup, rankGroups } from './enterprise';
import { percent } from '../components/Visuals';
export function Executive({ report, source, qualityFor }) {
  const [selection, set] = useState(null);
  const { scope, kpis, b2c, b2b, charts, previous } = report;
  const risky = useMemo(
    () =>
      b2c ? calculateRfm(source, scope.end, scope.type).eligible.filter((r) => r.segment === 'risk') : [],
    [source, b2c, scope.end, scope.type],
  );
  const change =
    b2c && previous?.plans.groups && kpis.plans.groups && !qualityFor('plans').blocked
      ? charts.companyTypes
          .map((t) => {
            const count = (ids) =>
              ids.reduce((n, id) => n + (source.customer.get(id)?.CustomerType === t ? 1 : 0), 0);
            const ids = new Set(previous.plans.groups.all);
            return [
              t,
              count(report.periodPlans.map((p) => p.CustomerID)) -
                count(source.valid.filter((p) => ids.has(p.MealPlanID)).map((p) => p.CustomerID)),
            ];
          })
          .sort((a, b) => b[1] - a[1])[0]
      : null;
  const stage = charts.stages?.slice().sort((a, b) => b.value - a.value)[0];
  return (
    <div className="insightRow" aria-label="Yönetici özeti">
      {change && (
        <Insight href={reportHref(scope, 'plans')}>
          {labelFor(change[0])} · {change[1] > 0 ? '+' : ''}
          {change[1]} plan
        </Insight>
      )}
      {b2c && risky.length > 0 && !qualityFor('plans').blocked && (
        <Insight
          warn
          onClick={() => set([rfmSegments.risk + ' · ' + scope.end + ' · tüm kanallar', risky])}
        >
          RFM riski · {risky.length} kişi (tüm kanallar)
        </Insight>
      )}
      {kpis.open.status === 'value' && !qualityFor('open').blocked && (
        <Insight href={reportHref(scope, 'open')}>Açık talepler · {kpis.open.value}</Insight>
      )}
      {kpis.budget.status === 'value' && !qualityFor('budget').blocked && (
        <Insight href={reportHref(scope, 'budget')}>Bütçe uyumu</Insight>
      )}
      {b2b && stage?.value > 0 && !qualityFor('stages').blocked && (
        <Insight href={reportHref(scope, 'stages', stage.id)}>
          {partnerStageLabels[stage.id]} · {stage.value}
        </Insight>
      )}
      <Insight href="#/marketing">Kampanyalar</Insight>
      <SegmentList selection={selection} close={() => set(null)} />
    </div>
  );
}
export function ContextInsight({ rows, pick, field }) {
  if (!rows.length) return null;
  let items = [];
  function add(text, g, warn = false) {
    if (g.length)
      items.push(
        <Insight key={text} warn={warn} onClick={() => pick(text, g)}>
          {text}
        </Insight>,
      );
  }
  if (field === 'MealPlanID') {
    const groups = budgetByGroup(rows);
    for (const g of groups) add(labelFor(g.type) + ' · uyum ' + percent(g.rate), g.plans);
    add(
      'Bütçe aşımı · ' + rows.filter((p) => p.Compliance === 'Aşım').length,
      rows.filter((p) => p.Compliance === 'Aşım'),
      true,
    );
  } else if (field === 'CampaignID') {
    const eligible = rows.filter((c) => Number.isFinite(c.Roi)).sort((a, b) => b.Roi - a.Roi);
    if (eligible.length) {
      const first = eligible[0];
      add('En yüksek modellenmiş ROI · ' + first.CampaignName + ' · ' + percent(first.Roi), [first]);
    }
  } else if (field === 'TicketID') {
    const [name, g] = rankGroups(rows, 'Category')[0] || [];
    if (g) add('En sık · ' + labelFor(name) + ' (' + g.length + ')', g);
    const late = rows.filter((t) => t.FollowUpStatus === 'Gecikti');
    add(late.length + ' gecikmiş takip', late, true);
  } else if (field === 'PartnerID') {
    const [name, g] = rankGroups(rows, 'Stage')[0] || [];
    if (g) add('En yaygın aşama · ' + labelFor(name) + ' (' + g.length + ')', g);
  } else if (field === 'CustomerID' && rows.every((r) => r.Segment)) {
    for (const [name, g] of rankGroups(rows, 'CustomerType')) {
      const risk = g.filter((c) => c.Segment === 'Pasifleşme riski');
      add(labelFor(name) + ' · pasifleşme riski ' + percent(risk.length / g.length), risk, true);
    }
  }
  return items.length ? <div className="insightRow">{items}</div> : null;
}
