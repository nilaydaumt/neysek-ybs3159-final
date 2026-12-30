import { activityRules, b2cCustomerTypes, validPlanStatuses } from './businessRules.js';
import { dateOf, dayDistance, epoch, inPeriod, isCrmTime, monthsBefore } from './crmDates.js';
import { partnerContacts } from '../data/schema.js';

export const isMoney = (value) => Number.isSafeInteger(value) && value >= 0;

export function plannedItemAmount(item) {
  const { Quantity, UnitPriceAtPlanKurus, DiscountAmountKurus } = item;
  const gross = Quantity * UnitPriceAtPlanKurus;
  return Number.isSafeInteger(Quantity) && Quantity > 0 && isMoney(UnitPriceAtPlanKurus)
    && isMoney(DiscountAmountKurus) && isMoney(gross) && DiscountAmountKurus <= gross
    ? gross - DiscountAmountKurus : null;
}

export function isConsistentItemSpending(item) {
  const { ItemStatus, ActualAmountKurus, RecordedAt, RefundAmountKurus } = item;
  if (!isMoney(RefundAmountKurus)) return false;
  if (ActualAmountKurus === null || RecordedAt === null) {
    return ItemStatus !== 'Recorded' && ActualAmountKurus === null && RecordedAt === null && RefundAmountKurus === 0;
  }
  return ItemStatus !== 'Planned' && isMoney(ActualAmountKurus) && isCrmTime(RecordedAt)
    && RefundAmountKurus <= ActualAmountKurus;
}

export function validPlanItems(items) {
  return items.filter((item) => ['Planned', 'Recorded'].includes(item.ItemStatus)
    && plannedItemAmount(item) !== null && isConsistentItemSpending(item));
}

export function isValidMealPlan(plan, items) {
  return validPlanStatuses.includes(plan.PlanStatus) && isMoney(plan.BudgetKurus)
    && plan.BudgetKurus > 0 && validPlanItems(items).length > 0;
}

export function spendingRecordComplete(items) {
  const included = items.filter(({ ItemStatus }) => ItemStatus !== 'Voided');
  return included.length > 0 && included.every((item) =>
    item.ItemStatus === 'Recorded' && isConsistentItemSpending(item) && plannedItemAmount(item) !== null);
}

export function planSpending(plan, items) {
  if (!isValidMealPlan(plan, items)) return null;
  const included = validPlanItems(items);
  const recorded = included.filter(({ ItemStatus }) => ItemStatus === 'Recorded');
  const sum = (rows, value) => rows.reduce((total, row) => total + value(row), 0);
  const plannedKurus = sum(included, plannedItemAmount);
  const netRecordedKurus = recorded.length
    ? sum(recorded, (item) => item.ActualAmountKurus - item.RefundAmountKurus) : null;
  const complete = spendingRecordComplete(items);
  const remainingKurus = complete ? plan.BudgetKurus - netRecordedKurus : null;
  return {
    plannedKurus, netRecordedKurus, complete, remainingKurus,
    availableKurus: remainingKurus === null ? null : Math.max(0, remainingKurus - plan.ReserveKurus),
  };
}

export function groupBy(rows, keyOf) {
  const groups = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return groups;
}

export function selectValidMealPlans(data) {
  const items = groupBy(data.MealPlanItems, (item) => item.MealPlanID);
  const customers = new Set(data.Customers.filter(({ CustomerType }) => b2cCustomerTypes.includes(CustomerType))
    .map(({ CustomerID }) => CustomerID));
  return data.MealPlans.filter((plan) => customers.has(plan.CustomerID)
    && isValidMealPlan(plan, items.get(plan.MealPlanID) ?? []));
}

export function firstValidPlanDate(validPlans) {
  return validPlans.reduce((first, { PlanDate }) => first === null || PlanDate < first ? PlanDate : first, null);
}

export function customerActivity(customerType, validPlans, referenceDate) {
  if (!b2cCustomerTypes.includes(customerType)) return null;
  const rule = activityRules[customerType];
  const elapsed = validPlans.filter(({ PlanDate }) => PlanDate <= referenceDate);
  const days = new Set(elapsed.filter(({ PlanDate }) => dayDistance(PlanDate, referenceDate) < rule.windowDays)
    .map(({ PlanDate }) => PlanDate)).size;
  return {
    active: days >= rule.activePlanDays,
    loyal: customerType === 'Student' && days >= rule.loyaltyPlanDays,
    repeat: customerType === 'Traveler' && days >= rule.repeatPlanDays,
    atRisk: days === 0 && elapsed.length > 0,
    activationPending: elapsed.length === 0,
  };
}

export function activatedCustomerIds(validPlans, start, end) {
  return [...groupBy(validPlans, (plan) => plan.CustomerID)].filter(([, plans]) =>
    inPeriod(firstValidPlanDate(plans), start, end)).map(([id]) => id);
}

export function repeatUsageRate(validPlans, start, end) {
  const period = validPlans.filter(({ PlanDate }) => inPeriod(PlanDate, start, end));
  const groups = groupBy(period, (plan) => plan.CustomerID);
  if (!groups.size) return null;
  return [...groups.values()].filter((plans) => new Set(plans.map(({ PlanDate }) => PlanDate)).size >= 2).length
    / groups.size * 100;
}

export function budgetComplianceRate(validPlans, itemsByPlan) {
  const complete = validPlans.filter(({ SpendingRecordComplete }) => SpendingRecordComplete)
    .map((plan) => planSpending(plan, itemsByPlan.get(plan.MealPlanID) ?? []))
    .filter((spending) => spending?.complete);
  return complete.length ? complete.filter(({ remainingKurus }) => remainingKurus >= 0).length / complete.length * 100 : null;
}

export function partnerActivity(history, referenceDate) {
  const events = history.filter(({ EventDate }) => dateOf(EventDate) <= referenceDate)
    .sort((left, right) => epoch(left.EventDate) - epoch(right.EventDate));
  const stage = events.at(-1)?.RelationshipStage ?? null;
  const result = { stage, active: false, atRisk: false, awaitingContact: false, sustained: false };
  if (stage !== 'Listed') return result;
  const listedIndex = events.findLastIndex(({ EventType }) => EventType === 'FreeListing' || EventType === 'Reactivated');
  if (listedIndex < 0) return result;
  const listing = dateOf(events[listedIndex].EventDate);
  const contacts = events.slice(listedIndex + 1).filter(({ EventType }) => partnerContacts.includes(EventType))
    .map(({ EventDate }) => dateOf(EventDate));
  const { windowDays, sustainedMonths } = activityRules.Business;
  const elapsed = dayDistance(contacts.at(-1) ?? listing, referenceDate);
  result.active = contacts.length > 0 && elapsed < windowDays;
  result.atRisk = elapsed >= windowDays;
  result.awaitingContact = contacts.length === 0 && !result.atRisk;
  let continuousStart = contacts[0];
  for (let index = 1; index < contacts.length; index++) {
    if (dayDistance(contacts[index - 1], contacts[index]) > windowDays) continuousStart = contacts[index];
  }
  result.sustained = result.active && continuousStart <= monthsBefore(referenceDate, sustainedMonths);
  return result;
}

export function consentAt(consents, channel, at) {
  let latestTime = -Infinity;
  let statuses = new Set();
  for (const consent of consents) {
    const time = epoch(consent.UpdatedAt);
    if (consent.Channel !== channel || time > epoch(at) || time < latestTime) continue;
    if (time > latestTime) statuses = new Set();
    latestTime = time;
    statuses.add(consent.PermissionStatus);
  }
  return statuses.size === 1 ? [...statuses][0] : null;
}

export function ticketResolutionHours(ticket) {
  if (ticket.Status !== 'Resolved' || !isCrmTime(ticket.ResolvedAt) || !isCrmTime(ticket.CreatedAt)) return null;
  const elapsed = epoch(ticket.ResolvedAt) - epoch(ticket.CreatedAt);
  return elapsed >= 0 ? elapsed / 3_600_000 : null;
}

export function averageResolutionHours(tickets, start, end) {
  const hours = tickets.filter(({ ResolvedAt }) => isCrmTime(ResolvedAt) && inPeriod(dateOf(ResolvedAt), start, end))
    .map(ticketResolutionHours).filter((value) => value !== null);
  return hours.length ? hours.reduce((sum, value) => sum + value, 0) / hours.length : null;
}

// Current rows can identify affected history, but cannot reconstruct old field values.
export function planHistoryAt(plan, referenceDate) {
  if (dateOf(plan.CreatedAt) > referenceDate) return { state: 'absent' };
  if (dateOf(plan.UpdatedAt) > referenceDate) return { state: 'unknown' };
  return { state: 'known', plan };
}

export function ticketStateAt(ticket, referenceDate, snapshotDate) {
  if (dateOf(ticket.CreatedAt) > referenceDate) return 'absent';
  if (isCrmTime(ticket.ResolvedAt) && dateOf(ticket.ResolvedAt) <= referenceDate) return 'Resolved';
  return referenceDate === snapshotDate ? ticket.Status : 'unknown';
}
