import { b2cCustomerTypes, usageChannels } from '../domain/businessRules.js';
import { dateOf, dayDistance, inPeriod, isCrmDate } from '../domain/crmDates.js';
import {
  customerActivity, groupBy, partnerActivity, planHistoryAt, planSpending,
  selectValidMealPlans, ticketResolutionHours, ticketStateAt, validPlanItems,
} from '../domain/crmMetrics.js';
import { simulation } from '../domain/simulation.js';
import { crmSchema } from '../data/schema.js';
import { byId } from './dataProfile.js';

export const defaultReportFilters = Object.freeze({
  start: simulation.reportStart, end: simulation.reportEnd, type: '', channel: '',
});
export const reportTypes = Object.freeze(['', ...b2cCustomerTypes, 'Business']);

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const shift = (day, amount) => isoDay(Date.parse(day) + amount * 86400000);
const nextMonth = (day) => {
  const date = new Date(day);
  date.setUTCMonth(date.getUTCMonth() + 1, 1);
  return isoDay(date);
};
const uniqueBy = (rows, get) => [...new Map(rows.map((row) => [get(row), row])).values()];
const mean = (values) => values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;
const calendarLabel = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const monthLabel = new Intl.DateTimeFormat('tr-TR', { month: 'short', timeZone: 'UTC' });

export function validateReportFilters({ start, end, type, channel }) {
  if (![start, end].every((value) => isCrmDate(value) && inPeriod(value, simulation.dataStart, simulation.dataEnd))) {
    return 'Başlangıç ve bitiş 1 Ocak–31 Ekim 2027 arasında olmalı.';
  }
  if (start > end) return 'Başlangıç tarihi bitişten sonra olamaz.';
  if (!reportTypes.includes(type) || !['', ...usageChannels].includes(channel)) return 'Müşteri türünü ve kullanım kanalını kontrol edin.';
  return '';
}

export function previousReportPeriod(filters) {
  const days = dayDistance(filters.start, filters.end) + 1;
  const end = shift(filters.start, -1);
  const start = shift(end, 1 - days);
  return { ...filters, start, end, available: start >= simulation.dataStart };
}

export function reportBuckets(start, end) {
  const weekly = start.slice(0, 7) === end.slice(0, 7);
  const buckets = [];
  for (let day = start; day <= end;) {
    const daysUntilSunday = (7 - new Date(day).getUTCDay()) % 7;
    const last = weekly ? shift(day, daysUntilSunday) : shift(nextMonth(day), -1);
    const clipped = last > end ? end : last;
    buckets.push({
      id: day, start: day, end: clipped,
      label: weekly ? calendarLabel.formatRange(new Date(day), new Date(clipped)) : monthLabel.format(new Date(day)),
    });
    day = shift(clipped, 1);
  }
  return buckets;
}

const metric = (value, options = {}) => ({
  value, status: value === null ? 'noData' : 'value', ...options,
});
const notApplicable = () => metric(null, { status: 'na' });
const unknown = () => metric(null, { status: 'unknown' });
const ids = (rows, field) => rows.map((row) => row[field]);
const groupPlans = (rows) => groupBy(rows, ({ CustomerID }) => CustomerID);
const countDays = (plans) => new Set(plans.map(({ PlanDate }) => PlanDate)).size;

export function createOverviewSource(data) {
  const customer = byId(data.Customers, 'CustomerID');
  const valid = uniqueBy(selectValidMealPlans(data), ({ MealPlanID }) => MealPlanID);
  const items = groupBy(data.MealPlanItems, (row) => row.MealPlanID);
  const history = groupBy(data.PartnershipHistory, (row) => row.PartnerID);
  const byCustomer = groupPlans(valid);
  for (const plans of byCustomer.values()) plans.sort((a, b) => a.PlanDate.localeCompare(b.PlanDate));
  const spend = new Map(valid.map((row) => [row.MealPlanID, planSpending(row, items.get(row.MealPlanID) ?? [])]));
  return { data, customer, valid, items, history, byCustomer, spend };
}

export const partnerStageLabels = {
  Potential: 'Potansiyel', Contacted: 'İletişim kurulmuş', 'Listed-active': 'Listelenmiş ve aktif',
  'Listed-at-risk': 'Listelenmiş, pasifleşme riski', Suspended: 'Askıya alınmış',
  'Listed-awaiting': 'İlk etkileşim bekleniyor',
};

function stageAt(activity) {
  if (activity.stage !== 'Listed') return activity.stage;
  if (activity.active) return 'Listed-active';
  return activity.atRisk ? 'Listed-at-risk' : 'Listed-awaiting';
}

function calculatePeriod(source, filters, snapshotDate) {
  const { start, end, type, channel } = filters;
  const { data, customer, valid, history, byCustomer, spend } = source;
  const b2c = type !== 'Business';
  const b2b = !type || type === 'Business';
  const matchesType = (row) => !type || customer.get(row.CustomerID)?.CustomerType === type;
  const matchesChannel = (plan) => !channel || plan.UsageChannel === channel;
  const inRange = (plan) => inPeriod(plan.PlanDate, start, end);
  const cannotReconstruct = data.MealPlans.filter((plan) => matchesType(plan) && plan.PlanDate <= end
    && planHistoryAt(plan, end).state === 'unknown');
  const uncertainIds = new Set(cannotReconstruct.map(({ CustomerID }) => CustomerID));
  const periodUncertain = cannotReconstruct.some(inRange);
  const activityUncertain = cannotReconstruct.some((plan) => dayDistance(plan.PlanDate, end) < (customer.get(plan.CustomerID)?.CustomerType === 'Student' ? 30 : 120));
  const periodPlans = valid.filter((plan) => matchesType(plan) && matchesChannel(plan) && inRange(plan)
    && planHistoryAt(plan, end).state === 'known');
  const activeIds = [...byCustomer].filter(([id, plans]) => {
    const client = customer.get(id);
    return client && matchesType(client) && customerActivity(client.CustomerType,
      plans.filter((plan) => matchesChannel(plan) && planHistoryAt(plan, end).state === 'known'), end)?.active;
  }).map(([id]) => id);
  const activatedIds = [...byCustomer].filter(([id, plans]) => matchesType({ CustomerID: id })
    && !uncertainIds.has(id) && inRange(plans[0]) && matchesChannel(plans[0])).map(([id]) => id);
  const periodByCustomer = groupPlans(periodPlans);
  const repeatIds = [...periodByCustomer].filter(([, plans]) => countDays(plans) >= 2).map(([id]) => id);
  const planGroups = { compliant: [], over: [], incomplete: [] };
  for (const plan of periodPlans) {
    const result = spend.get(plan.MealPlanID);
    const group = !plan.SpendingRecordComplete || !result?.complete ? 'incomplete'
      : result.remainingKurus >= 0 ? 'compliant' : 'over';
    planGroups[group].push(plan.MealPlanID);
  }
  const countComplete = planGroups.compliant.length + planGroups.over.length;
  const partners = b2b ? data.BusinessPartners.map((partner) => ({
    partner, activity: partnerActivity(history.get(partner.PartnerID) ?? [], end),
  })).filter(({ activity }) => activity.stage !== null) : [];
  const activePartners = partners.filter(({ activity }) => activity.active);
  const sustained = activePartners.filter(({ activity }) => activity.sustained);

  const open = [], inProgress = [], unresolvedUnknown = [], resolved = [];
  for (const ticket of data.Tickets.filter(matchesType)) {
    const status = ticketStateAt(ticket, end, snapshotDate);
    if (status === 'Open') open.push(ticket);
    if (status === 'InProgress') inProgress.push(ticket);
    if (status === 'unknown') unresolvedUnknown.push(ticket);
    if (ticket.ResolvedAt && inPeriod(dateOf(ticket.ResolvedAt), start, end) && ticketResolutionHours(ticket) !== null) resolved.push(ticket);
  }

  const personal = (uncertain, result) => !b2c ? notApplicable() : uncertain ? unknown() : result;
  const kpis = {
    plans: personal(periodUncertain, metric(periodPlans.length, { groups: { all: ids(periodPlans, 'MealPlanID') } })),
    active: personal(activityUncertain, metric(activeIds.length, { groups: { all: activeIds } })),
    activated: personal(uncertainIds.size > 0, metric(activatedIds.length, { groups: { all: activatedIds } })),
    repeat: personal(periodUncertain, metric(periodByCustomer.size ? repeatIds.length / periodByCustomer.size * 100 : null,
      { numerator: repeatIds.length, denominator: periodByCustomer.size, groups: { repeat: repeatIds, users: [...periodByCustomer.keys()] } })),
    budget: personal(periodUncertain, metric(countComplete ? planGroups.compliant.length / countComplete * 100 : null,
      { numerator: planGroups.compliant.length, denominator: countComplete, excluded: planGroups.incomplete.length, groups: planGroups })),
    partners: !b2b ? notApplicable() : metric(activePartners.length,
      { groups: { active: activePartners.map(({ partner }) => partner.PartnerID), sustained: sustained.map(({ partner }) => partner.PartnerID) } }),
    open: unresolvedUnknown.length ? metric(null, { status: 'unknown', unknownCount: unresolvedUnknown.length,
      groups: { unverified: ids(unresolvedUnknown, 'TicketID') } })
      : metric(open.length, { inProgress: inProgress.length,
        groups: { open: ids(open, 'TicketID'), inProgress: ids(inProgress, 'TicketID') } }),
    resolution: metric(mean(resolved.map(ticketResolutionHours)), { denominator: resolved.length, groups: { all: ids(resolved, 'TicketID') } }),
  };

  return { kpis, b2c, b2b, periodPlans, partners, planGroups, periodUncertain, activationUncertain: uncertainIds.size > 0 };
}

function chartData(source, filters, current) {
  const { start, end, type, channel } = filters;
  const { customer, items, spend, byCustomer } = source;
  const companyTypes = b2cCustomerTypes.filter((kind) => !type || kind === type);
  const buckets = reportBuckets(start, end);
  const { periodPlans: plans } = current;
  function bucketPlans(bucket) {
    return plans.filter(({ PlanDate }) => inPeriod(PlanDate, bucket.start, bucket.end));
  }

  const trend = buckets.map((bucket) => {
    const byType = groupBy(bucketPlans(bucket), (plan) => customer.get(plan.CustomerID).CustomerType);
    return { ...bucket, series: companyTypes.map((type) => {
      const scoped = byType.get(type) ?? [];
      return { id: type, value: scoped.length, ids: ids(scoped, 'MealPlanID') };
    }) };
  });
  const expenses = companyTypes.map((type) => {
    const scoped = plans.filter((plan) => customer.get(plan.CustomerID).CustomerType === type);
    const complete = scoped.filter((plan) => plan.SpendingRecordComplete && spend.get(plan.MealPlanID)?.complete);
    const idsInSeries = ids(complete, 'MealPlanID');
    return {
      id: type, included: complete.length, excluded: scoped.length - complete.length,
      series: [
        { id: 'planned', value: mean(complete.map((plan) => spend.get(plan.MealPlanID).plannedKurus)), ids: idsInSeries },
        { id: 'actual', value: mean(complete.map((plan) => spend.get(plan.MealPlanID).netRecordedKurus)), ids: idsInSeries },
      ],
    };
  });
  const planItems = plans.flatMap((plan) => validPlanItems(items.get(plan.MealPlanID) ?? []));
  const byCategory = groupBy(planItems, (item) => item.Category);
  const totalQuantity = planItems.reduce((total, item) => total + item.Quantity, 0);
  const categories = crmSchema.MealPlanItems.fields.Category.values.map((category) => {
    const scoped = byCategory.get(category) ?? [];
    const value = scoped.reduce((total, item) => total + item.Quantity, 0);
    return { id: category, value, share: totalQuantity ? value / totalQuantity : null, ids: ids(scoped, 'MealPlanItemID') };
  });

  const newExisting = buckets.map((bucket) => {
    const groups = { new: [], existing: [] };
    for (const id of groupPlans(bucketPlans(bucket)).keys()) {
      const first = byCustomer.get(id)?.[0];
      if (!first) continue;
      if (first.PlanDate < bucket.start) groups.existing.push(id);
      else if (inPeriod(first.PlanDate, bucket.start, bucket.end) && (!channel || first.UsageChannel === channel)) groups.new.push(id);
    }
    return { ...bucket, series: Object.entries(groups).map(([id, values]) => ({ id, value: values.length, ids: values })) };
  });
  const byStage = groupBy(current.partners, ({ activity }) => stageAt(activity));
  const stages = Object.keys(partnerStageLabels).flatMap((stage) => {
    const scoped = byStage.get(stage) ?? [];
    if (['Suspended', 'Listed-awaiting'].includes(stage) && !scoped.length) return [];
    return [{
      id: stage, value: scoped.length, ids: scoped.map(({ partner }) => partner.PartnerID),
      sustained: scoped.filter(({ activity }) => activity.sustained).map(({ partner }) => partner.PartnerID),
    }];
  });
  return { trend, expenses, categories, newExisting, stages, totalQuantity, companyTypes };
}

export function calculateOverview(source, filters = defaultReportFilters, { snapshotDate = simulation.dataEnd } = {}) {
  const scope = filters.type === 'Business' ? { ...filters, channel: '' } : filters;
  const error = validateReportFilters(scope);
  if (error) return { error };
  const current = calculatePeriod(source, scope, snapshotDate);
  const previousPeriod = previousReportPeriod(scope);
  const previous = previousPeriod.available ? calculatePeriod(source, previousPeriod, snapshotDate) : null;
  return { scope, ...current, previous: previous?.kpis ?? null, previousPeriod, charts: chartData(source, scope, current) };
}

export function compareMetric(current, previous, unit) {
  if (current.status !== 'value' || previous?.status !== 'value') return null;
  const difference = current.value - previous.value;
  return {
    difference, relative: unit === 'percent' || previous.value === 0 ? null : difference / previous.value * 100,
    unit: unit === 'percent' ? 'pp' : unit,
  };
}
