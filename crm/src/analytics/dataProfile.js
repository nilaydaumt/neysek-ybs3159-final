import { b2cCustomerTypes } from '../domain/businessRules.js';
import { dateOf, epoch } from '../domain/crmDates.js';
import {
  averageResolutionHours, budgetComplianceRate, consentAt, customerActivity, firstValidPlanDate, groupBy,
  partnerActivity, planSpending, selectValidMealPlans,
} from '../domain/crmMetrics.js';
import { simulation } from '../domain/simulation.js';
import { budgets } from '../data/synthetic/scenario.js';

export const countsBy = (rows, key) => Object.fromEntries(
  [...groupBy(rows, key)].map(([value, group]) => [value, group.length]),
);
export const byId = (rows, key) => new Map(rows.map((row) => [row[key], row]));

export function campaignProfile(campaign, events, plansByCustomer, partnerByCustomer, historyByPartner) {
  const deliveries = events.filter(({ EventType }) => EventType === 'Delivered');
  const later = (row, at) => epoch(row) > epoch(at);
  const subsequent = deliveries.filter(({ CustomerID, EventDate }) => {
    const plans = plansByCustomer.get(CustomerID) ?? [];
    const history = historyByPartner.get(partnerByCustomer.get(CustomerID)) ?? [];
    switch (campaign.TargetSegment) {
      case 'Potential':
        return history.some(({ EventType, EventDate: eventDate }) =>
          ['FirstContact', 'FreeListing'].includes(EventType) && later(eventDate, EventDate));
      case 'Listed':
        return history.some(({ EventType, EventDate: eventDate }) =>
          ['MenuVerified', 'PriceUpdated'].includes(EventType) && later(eventDate, EventDate));
      case 'ActivationPending': {
        const first = plans[0];
        return first && later(first.CreatedAt, EventDate);
      }
      default:
        return plans.some(({ CreatedAt }) => later(CreatedAt, EventDate));
    }
  });
  return {
    name: campaign.CampaignName,
    delivered: new Set(deliveries.map(({ CustomerID }) => CustomerID)).size,
    opened: new Set(events.filter(({ EventType }) => EventType === 'Opened').map(({ CustomerID }) => CustomerID)).size,
    clicked: new Set(events.filter(({ EventType }) => EventType === 'Clicked').map(({ CustomerID }) => CustomerID)).size,
    subsequent: new Set(subsequent.map(({ CustomerID }) => CustomerID)).size,
  };
}

export function createDataProfile(data, reference = simulation.dataEnd) {
  const valid = selectValidMealPlans(data).filter(({ PlanDate }) => PlanDate <= reference);
  const customers = data.Customers.filter(({ CreatedAt }) => dateOf(CreatedAt) <= reference);
  const b2c = customers.filter(({ CustomerType }) => b2cCustomerTypes.includes(CustomerType));
  const registration = groupBy(customers, ({ CreatedAt }) => CreatedAt.slice(0, 7));
  const plans = groupBy(valid, ({ CustomerID }) => CustomerID);
  const items = groupBy(data.MealPlanItems, ({ MealPlanID }) => MealPlanID);
  const history = groupBy(data.PartnershipHistory, ({ PartnerID }) => PartnerID);
  const campaignEvents = groupBy(data.CampaignEvents, ({ CampaignID }) => CampaignID);
  const partnerOf = new Map(data.BusinessPartners.map(({ CustomerID, PartnerID }) => [CustomerID, PartnerID]));
  const cohort = (customer) => {
    const count = new Set((plans.get(customer.CustomerID) ?? []).map(({ PlanDate }) => PlanDate)).size;
    return count < 2 ? String(count) : count < 5 ? '2–4' : '5+';
  };
  const behavior = Object.fromEntries(b2cCustomerTypes.map((type) => {
    const metrics = { active: 0, loyal: 0, repeat: 0, atRisk: 0, activationPending: 0 };
    for (const { CustomerID } of b2c.filter(({ CustomerType }) => CustomerType === type)) {
      const activity = customerActivity(type, plans.get(CustomerID) ?? [], reference);
      for (const key of Object.keys(metrics)) metrics[key] += Number(activity[key]);
    }
    return [type, metrics];
  }));
  const partnerStates = data.BusinessPartners.map(({ PartnerID }) => partnerActivity(history.get(PartnerID) ?? [], reference));
  const spend = valid.map((row) => planSpending(row, items.get(row.MealPlanID) ?? []));
  const spendCounts = { complete: 0, incomplete: 0, under: 0, equal: 0, over: 0, recordedZero: 0, plannedKurus: 0, recordedKurus: 0 };
  for (const row of spend) {
    spendCounts.plannedKurus += row.plannedKurus;
    spendCounts.recordedKurus += row.netRecordedKurus ?? 0;
    spendCounts[row.complete ? 'complete' : 'incomplete']++;
    if (row.complete) {
      spendCounts[row.remainingKurus > 0 ? 'under' : row.remainingKurus === 0 ? 'equal' : 'over']++;
      if (row.netRecordedKurus === 0) spendCounts.recordedZero++;
    }
  }
  const categories = {};
  for (const { MealPlanID } of valid) {
    for (const item of items.get(MealPlanID) ?? []) {
      if (item.ItemStatus !== 'Voided') categories[item.Category] = (categories[item.Category] ?? 0) + item.Quantity;
    }
  }
  const types = byId(data.Customers, 'CustomerID');
  const budgetGroups = countsBy(valid, ({ CustomerID, BudgetKurus }) => {
    const type = types.get(CustomerID).CustomerType;
    const group = budgets[type].findIndex(([min, max]) => BudgetKurus >= min * 100 && BudgetKurus <= max * 100);
    return `${type} / ${['Ekonomik', 'Orta', 'Yüksek'][group]}`;
  });
  const currentConsents = groupBy(data.Consents, ({ CustomerID }) => CustomerID);
  return {
    tables: Object.fromEntries(Object.entries(data).map(([name, rows]) => [name, rows.length])),
    customerTypes: countsBy(data.Customers, ({ CustomerType }) => CustomerType),
    monthlyCustomers: Object.fromEntries([...registration].map(([month, rows]) => [month, countsBy(rows, ({ CustomerType }) => CustomerType)])),
    monthlyPlans: countsBy(valid, ({ PlanDate }) => PlanDate.slice(0, 7)),
    monthlyAllPlans: countsBy(data.MealPlans, ({ PlanDate }) => PlanDate.slice(0, 7)),
    planStatuses: countsBy(data.MealPlans, ({ PlanStatus }) => PlanStatus), cohorts: countsBy(b2c, cohort),
    firstActivation: countsBy(b2c, ({ CustomerID }) => firstValidPlanDate(plans.get(CustomerID) ?? [])?.slice(0, 7) ?? 'Bekliyor'),
    behavior, budgetGroups, spend: spendCounts, budgetCompliance: budgetComplianceRate(valid, items), categories,
    partners: countsBy(partnerStates, ({ stage, active, atRisk }) => stage === 'Listed'
      ? active ? 'Listed-active' : atRisk ? 'Listed-at-risk' : 'Listed-awaiting' : stage ?? 'Unknown'),
    sustainedPartners: partnerStates.filter(({ sustained }) => sustained).length,
    interactions: countsBy(data.Interactions, ({ InteractionType }) => InteractionType),
    replanReasons: countsBy(data.Interactions.filter(({ InteractionType }) => InteractionType === 'Replan'), ({ ReplanReason }) => ReplanReason),
    campaigns: data.Campaigns.map((campaign) => campaignProfile(campaign, campaignEvents.get(campaign.CampaignID) ?? [],
      plans, partnerOf, history)),
    consentEvents: countsBy(data.Consents, ({ Channel, PermissionStatus }) => `${Channel} / ${PermissionStatus}`),
    currentConsents: Object.fromEntries(['Email', 'Push', 'InApp'].map((channel) => [
      channel, countsBy(customers, ({ CustomerID }) => consentAt(currentConsents.get(CustomerID) ?? [], channel, `${reference}T23:59:59.999+03:00`) ?? 'Yok'),
    ])),
    ticketCategories: countsBy(data.Tickets, ({ Category }) => Category),
    ticketStatuses: countsBy(data.Tickets, ({ Status }) => Status),
    ticketTypes: countsBy(data.Tickets, ({ CustomerID }) => types.get(CustomerID).CustomerType === 'Business' ? 'Business' : 'B2C'),
    ticketPriorities: countsBy(data.Tickets, ({ Priority }) => Priority),
    averageResolutionHours: averageResolutionHours(data.Tickets, simulation.dataStart, reference),
  };
}
