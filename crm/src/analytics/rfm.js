import { activityRules, b2cCustomerTypes } from '../domain/businessRules.js';
import { dateOf, dayDistance, inPeriod, isCrmDate } from '../domain/crmDates.js';
import { firstValidPlanDate, groupBy, planHistoryAt, planSpending } from '../domain/crmMetrics.js';
import { simulation } from '../domain/simulation.js';

export const returnPeriod = { baseline: '2027-09-30', start: '2027-10-01', end: simulation.dataEnd };
export const rfmSegments = {
  loyal: 'Sadık ve değerli müşteriler',
  potential: 'Gelişme potansiyeli olan müşteriler',
  risk: 'Kaybedilme riski taşıyan müşteriler',
  passive: 'Pasif müşteriler',
};
const keys = Object.keys(rfmSegments);
const mean = (values) =>
  values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;
const share = (part, total) => (total ? part / total : null);

export function validRfmScope(date, type = '') {
  return (
    isCrmDate(date) &&
    inPeriod(date, simulation.dataStart, simulation.dataEnd) &&
    (!type || b2cCustomerTypes.includes(type))
  );
}

function eligibleCustomers(source, reference, type) {
  return source.data.Customers.filter(
    ({ CustomerType, CreatedAt }) =>
      b2cCustomerTypes.includes(CustomerType) &&
      (!type || type === CustomerType) &&
      dateOf(CreatedAt) <= reference,
  );
}

function planSnapshot(source, reference, customers) {
  const ids = new Set(customers.map(({ CustomerID }) => CustomerID));
  const inScope = ({ CustomerID, PlanDate }) => ids.has(CustomerID) && PlanDate <= reference;
  const unknown = new Set(
    source.data.MealPlans.filter(
      (plan) => inScope(plan) && planHistoryAt(plan, reference).state === 'unknown',
    ).map(({ CustomerID }) => CustomerID),
  );
  const plans = source.valid.filter(
    (plan) => inScope(plan) && planHistoryAt(plan, reference).state === 'known',
  );
  return { byCustomer: groupBy(plans, ({ CustomerID }) => CustomerID), unknown };
}

function spendingAt(source, plan, reference) {
  const items = (source.items.get(plan.MealPlanID) ?? []).map((item) =>
    item.RecordedAt && dateOf(item.RecordedAt) > reference
      ? {
          ...item,
          ActualAmountKurus: null,
          RecordedAt: null,
          RefundAmountKurus: 0,
          ItemStatus: item.ItemStatus === 'Recorded' ? 'Planned' : item.ItemStatus,
        }
      : item,
  );
  return planSpending(plan, items);
}

function measure(source, customer, plans, reference) {
  const { CustomerID: id, CustomerType: type } = customer;
  const windowDays = activityRules[type].windowDays;
  if (!plans.length) return { id, type, state: 'notActivated' };

  const latest = plans.reduce((last, { PlanDate }) => (PlanDate > last ? PlanDate : last), '');
  const inWindow = plans.filter(({ PlanDate }) => dayDistance(PlanDate, reference) < windowDays);
  const spending = inWindow.map((plan) => spendingAt(source, plan, reference));
  const recorded = spending.filter((entry) => entry?.netRecordedKurus != null);
  // No activity in a fully observed window is a known empty sum, unlike activity without recorded spending.
  const monetary = !inWindow.length
    ? 0
    : recorded.length
      ? recorded.reduce((sum, row) => sum + row.netRecordedKurus, 0)
      : null;
  return {
    id,
    type,
    windowDays,
    recency: dayDistance(latest, reference),
    frequency: inWindow.length,
    monetary,
    partial: spending.some((entry) => !entry?.complete),
    state: monetary === null ? 'missingSpending' : 'eligible',
  };
}

export function scoreCutoffs(values) {
  if (!values.length) return [];
  const ordered = [...values].sort((a, b) => a - b);
  return [0.2, 0.4, 0.6, 0.8].map((percentile) => ordered[Math.ceil(ordered.length * percentile) - 1]);
}

export function metricScore(value, cutoffs, lowerIsBetter = false) {
  if (value == null || !cutoffs.length) return null;
  const passed = cutoffs.filter((threshold) => value > threshold).length;
  return lowerIsBetter ? 5 - passed : 1 + passed;
}

export function classifyRfm({ recency, windowDays, scores: { r, f, m } }) {
  if (recency >= 2 * windowDays && r + f + m <= 5) return 'passive';
  if (recency >= windowDays || r + f + m <= 7) return 'risk';
  if (r >= 3 && f >= 4 && m >= 4) return 'loyal';
  return 'potential';
}

export function calculateRfm(source, reference = simulation.reportEnd, type = '') {
  if (!validRfmScope(reference, type))
    throw new RangeError('Geçerli bir analiz tarihi ve bireysel müşteri türü seçin.');
  const customers = eligibleCustomers(source, reference, type);
  const { byCustomer, unknown } = planSnapshot(source, reference, customers);
  const records = customers.map((customer) =>
    unknown.has(customer.CustomerID)
      ? { id: customer.CustomerID, type: customer.CustomerType, state: 'unknownHistory' }
      : measure(source, customer, byCustomer.get(customer.CustomerID) ?? [], reference),
  );

  const eligible = records.filter(({ state }) => state === 'eligible');
  const cutoffByType = Object.fromEntries(
    b2cCustomerTypes
      .filter((entry) => !type || type === entry)
      .map((entry) => {
        const members = eligible.filter((row) => row.type === entry);
        const active = members.filter(({ frequency }) => frequency > 0);
        return [
          entry,
          {
            r: scoreCutoffs(members.map(({ recency }) => recency)),
            f: scoreCutoffs(active.map(({ frequency }) => frequency)),
            m: scoreCutoffs(active.map(({ monetary }) => monetary)),
          },
        ];
      }),
  );
  for (const row of eligible) {
    const cutoffs = cutoffByType[row.type];
    row.scores = {
      r: metricScore(row.recency, cutoffs.r, true),
      f: row.frequency ? metricScore(row.frequency, cutoffs.f) : 1,
      m: row.frequency ? metricScore(row.monetary, cutoffs.m) : 1,
    };
    row.segment = classifyRfm(row);
  }
  const groups = groupBy(eligible, (row) => row.segment);
  return {
    reference,
    type,
    records,
    eligible,
    cutoffByType,
    excluded: {
      notActivated: records.filter((row) => row.state === 'notActivated').length,
      missingSpending: records.filter((row) => row.state === 'missingSpending').length,
      unknownHistory: unknown.size,
    },
    segments: keys.map((id) => {
      const rows = groups.get(id) ?? [];
      return {
        id,
        count: rows.length,
        rate: share(rows.length, eligible.length),
        scores: Object.fromEntries(
          ['r', 'f', 'm'].map((key) => [key, mean(rows.map((row) => row.scores[key]))]),
        ),
        frequency: mean(rows.map((row) => row.frequency)),
        spending: rows.length ? rows.reduce((sum, row) => sum + row.monetary, 0) : null,
        partial: rows.filter((row) => row.partial).length,
      };
    }),
  };
}

export function calculateSegmentReturn(source, type = '') {
  const { baseline, start, end } = returnPeriod;
  const snapshot = calculateRfm(source, baseline, type);
  const returned = new Set(
    source.valid
      .filter((plan) => inPeriod(plan.PlanDate, start, end) && planHistoryAt(plan, end).state === 'known')
      .map(({ CustomerID }) => CustomerID),
  );
  const segments = snapshot.segments.map(({ id, count }) => {
    const returnedCount = snapshot.eligible.filter((row) => row.segment === id && returned.has(row.id)).length;
    return {
      id,
      count,
      returned: returnedCount,
      notReturned: count - returnedCount,
      rate: share(returnedCount, count),
    };
  });
  const highest = Math.max(-1, ...segments.flatMap(({ rate }) => (rate === null ? [] : [rate])));
  return { snapshot, segments, returned, leaders: segments.filter(({ rate }) => rate === highest) };
}

export function calculateCohorts(source, type = '', includeIds = false) {
  const end = simulation.dataEnd;
  const customers = eligibleCustomers(source, end, type);
  const { byCustomer, unknown } = planSnapshot(source, end, customers);
  const months = Array.from({ length: 10 }, (_, index) => `2027-${String(index + 1).padStart(2, '0')}`);
  const activated = [...byCustomer]
    .filter(([id]) => !unknown.has(id))
    .map(([id, plans]) => ({
      id,
      first: firstValidPlanDate(plans).slice(0, 7),
      activeMonths: new Set(plans.map(({ PlanDate }) => PlanDate.slice(0, 7))),
    }));
  const groups = groupBy(activated, ({ first }) => first);
  return months.map((month, index) => {
    const members = groups.get(month) ?? [];
    return {
      month,
      count: members.length,
      cells: months.map((_, offset) => {
        if (index + offset >= months.length) return null;
        const ids = members
          .filter(({ activeMonths }) => activeMonths.has(months[index + offset]))
          .map((row) => row.id);
        const count = ids.length;
        return { ...(includeIds ? { ids } : {}), count, rate: share(count, members.length) };
      }),
    };
  });
}
