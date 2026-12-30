import { dayDistance } from '../domain/crmDates.js';
import { activityRules } from '../domain/businessRules.js';
import { crmData } from '../data/crmData.js';
import {
  itemsByPlan,
  customerById,
  interactionsByPlan,
  plansByCustomer,
  historyByPartner,
} from './dashboardData.js';
import { groupBy, customerActivity, planSpending, partnerActivity } from '../domain/crmMetrics.js';
import { simulation } from '../domain/simulation.js';
import { partnerContacts } from '../data/schema.js';
const end = simulation.reportEnd;
export const people = crmData.Customers.filter((c) => c.CustomerType !== 'Business').map((c) => {
  const plans = plansByCustomer.get(c.CustomerID) ?? [];
  const a = customerActivity(c.CustomerType, plans, end);
  return {
    ...c,
    Segment: a.loyal
      ? 'Sadık'
      : a.repeat
        ? 'Tekrar kullanıyor'
        : a.active
          ? 'Aktif'
          : a.atRisk
            ? 'Pasifleşme riski'
            : 'Aktivasyon bekliyor',
    Last: plans
      .map((p) => p.PlanDate)
      .sort()
      .at(-1),
  };
});
export const firms = crmData.BusinessPartners.map((b) => {
  const history = [...(historyByPartner.get(b.PartnerID) ?? [])].sort((a, b) =>
    a.EventDate.localeCompare(b.EventDate),
  );
  const state = partnerActivity(history, end);
  const last = history.findLast((e) => partnerContacts.includes(e.EventType) || e.EventType === 'FirstContact');
  const listing = history.findLastIndex((e) => ['FreeListing', 'Reactivated'].includes(e.EventType));
  const contacts = history
    .slice(listing + 1)
    .filter((e) => partnerContacts.includes(e.EventType))
    .map((e) => e.EventDate.slice(0, 10));
  const start = contacts.findLast(
    (d, i) => i === 0 || dayDistance(contacts[i - 1], d) > activityRules.Business.windowDays,
  );
  return {
    ...b,
    history,
    state,
    activeDays: state.active && start ? dayDistance(start, end) : null,
    Stage: state.active
      ? 'Listed-active'
      : state.atRisk
        ? 'Listed-at-risk'
        : state.awaitingContact
          ? 'Listed-awaiting'
          : state.stage,
    Last: last?.EventDate.slice(0, 10),
  };
});
export const meals = crmData.MealPlans.map((p) => {
  const items = itemsByPlan.get(p.MealPlanID) ?? [];
  const spend = planSpending(p, items);
  const replans = (interactionsByPlan.get(p.MealPlanID) ?? [])
    .filter((e) => e.InteractionType === 'Replan')
    .sort((a, b) => a.InteractionDate.localeCompare(b.InteractionDate));
  return {
    ...p,
    items,
    spend,
    replans,
    CustomerType: customerById.get(p.CustomerID)?.CustomerType,
    NetKurus: spend?.netRecordedKurus,
    Replan: replans.length ? 'Var' : 'Yok',
    Compliance: !spend
      ? 'Uygulanamaz'
      : !spend.complete
        ? 'Eksik kayıt'
        : spend.remainingKurus >= 0
          ? 'Uyumlu'
          : 'Aşım',
  };
});
export function totals(rows) {
  const known = rows.filter((r) => r.CostKurus != null && r.ReturnKurus != null);
  const cost = known.length ? known.reduce((n, r) => n + r.CostKurus, 0) : null;
  const income = known.length ? known.reduce((n, r) => n + r.ReturnKurus, 0) : null;
  return {
    known,
    cost,
    income,
    net: cost == null ? null : income - cost,
    roi: cost ? (income - cost) / cost : null,
  };
}
export function monthlySpend(rows) {
  const months = groupBy(
    rows.filter((r) => r.spend?.complete),
    (r) => r.PlanDate.slice(0, 7),
  );
  return [...months]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, group]) => [
      month.slice(5),
      ['plannedKurus', 'netRecordedKurus'].map((k) => group.reduce((n, r) => n + r.spend[k], 0)),
      group,
    ]);
}
