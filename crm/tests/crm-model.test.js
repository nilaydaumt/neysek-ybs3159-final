import assert from 'node:assert/strict';
import test from 'node:test';
import { createCrmRecord, createEmptyCrmData, crmRelationships, crmSchema } from '../src/data/schema.js';
import { validateCrmData } from '../src/data/validateCrmData.js';
import { replanMeal } from '../src/data/replanMeal.js';
import { isCrmDate, isCrmTime, monthsBefore } from '../src/domain/crmDates.js';
import {
  activatedCustomerIds, averageResolutionHours, budgetComplianceRate, consentAt, customerActivity, groupBy,
  partnerActivity, planHistoryAt, planSpending, repeatUsageRate, selectValidMealPlans, ticketStateAt,
} from '../src/domain/crmMetrics.js';

const at = (day, hour = '09') => `${day}T${hour}:00:00+03:00`;
const customer = {
  CustomerID: 'C1', DisplayName: 'Test', CustomerType: 'Student', City: 'Bandırma',
  CreatedAt: at('2027-01-01'), AcquisitionChannel: 'Google ve web sitesi', Status: 'Enabled',
};
const plan = {
  MealPlanID: 'P1', CustomerID: 'C1', PlanDate: '2027-07-01',
  CreatedAt: at('2027-07-01'), UpdatedAt: at('2027-07-01', '12'),
  PlanStatus: 'Saved', UsageChannel: 'Web', BudgetKurus: 60000,
  ReserveKurus: 2000, SpendingRecordComplete: true,
};
const item = createCrmRecord('MealPlanItems', {
  MealPlanItemID: 'I1', MealPlanID: 'P1', ProductID: null, CustomItemName: 'Test yemek',
  Category: 'Ana yemekler', MealType: 'Lunch', Quantity: 2, UnitPriceAtPlanKurus: 30000,
  DiscountAmountKurus: 1000, ActualAmountKurus: 70000, RefundAmountKurus: 5000, ItemStatus: 'Recorded',
  RecordedAt: at('2027-07-01', '11'),
});
const ticket = {
  TicketID: 'T1', CustomerID: 'C1', RelatedMealPlanID: 'P1', RelatedProductID: null,
  CreatedAt: at('2027-07-01', '10'), Category: 'BudgetIssue', Priority: 'Medium',
  Status: 'Resolved', ResolvedAt: at('2027-07-01', '12'), Description: 'Test', ResolutionNotes: 'Test çözüm',
};
function fixture() {
  return {
    ...createEmptyCrmData(), Customers: [{ ...customer }], MealPlans: [{ ...plan }],
    MealPlanItems: [{ ...item }], Tickets: [{ ...ticket }],
  };
}

test('approved tables, keys, relationships, default and empty source', () => {
  assert.equal(Object.keys(crmSchema).length, 11);
  assert.equal(crmRelationships.length, 14);
  assert.equal(crmRelationships.filter(({ cardinality }) => cardinality === '1:1').length, 1);
  assert.equal(createCrmRecord('MealPlanItems', {}).RefundAmountKurus, 0);
  assert.ok(Object.values(createEmptyCrmData()).every((rows) => rows.length === 0));
  const report = validateCrmData(fixture(), { initialSnapshot: true });
  assert.equal(report.ok, true, JSON.stringify(report.errors));
});

test('invalid shapes, fields, foreign keys, dates and malformed records are rejected', () => {
  const data = fixture();
  data.Customers.push(null, { ...customer, CustomerID: 'C2', CreatedAt: at('2027-02-30') });
  data.Tickets[0].RelatedProductID = 'missing';
  data.MealPlanItems[0].Quantity = 0;
  data.MealPlanItems[0].Extra = true;
  const report = validateCrmData(data);
  assert.equal(report.ok, false);
  for (const code of ['TYPE', 'FIELD_TYPE', 'FOREIGN_KEY', 'UNKNOWN_FIELD', 'BUSINESS_RULE']) {
    assert.ok(report.errors.some((error) => error.code === code));
  }
  assert.equal(report.validData.MealPlans.length, 0);
  assert.equal(report.excludedCounts.Tickets, 1);
  assert.equal(isCrmDate('2027-02-30'), false);
  assert.equal(isCrmTime('2027-01-01T09:00:00Z'), false);
  assert.equal(monthsBefore('2027-05-31', 3), '2027-02-28');
});

test('duplicate keys and duplicate valid daily plans are excluded', () => {
  const data = fixture();
  data.MealPlans.push({ ...plan, MealPlanID: 'P2' });
  data.MealPlanItems.push({ ...item, MealPlanItemID: 'I2', MealPlanID: 'P2' });
  let report = validateCrmData(data);
  assert.equal(report.errors.filter(({ code }) => code === 'DUPLICATE_DAILY_PLAN').length, 2);
  data.Customers.push({ ...customer });
  report = validateCrmData(data);
  assert.equal(report.errors.filter(({ code }) => code === 'DUPLICATE_PK').length, 2);
});

test('plan arithmetic preserves partial, zero, over-budget and refund semantics', () => {
  assert.deepEqual(planSpending(plan, [item]), {
    plannedKurus: 59000, netRecordedKurus: 65000, complete: true, remainingKurus: -5000, availableKurus: 0,
  });
  const planned = { ...item, ItemStatus: 'Planned', ActualAmountKurus: null, RefundAmountKurus: 0, RecordedAt: null };
  assert.equal(planSpending(plan, [planned]).netRecordedKurus, null);
  assert.equal(planSpending(plan, [item, planned]).remainingKurus, null);
  assert.equal(planSpending(plan, [{ ...item, ActualAmountKurus: 0, RefundAmountKurus: 0 }]).netRecordedKurus, 0);
  assert.equal(planSpending({ ...plan, PlanStatus: 'Cancelled' }, [item]), null);
  assert.equal(budgetComplianceRate([plan], groupBy([item], (row) => row.MealPlanID)), 0);
  assert.equal(budgetComplianceRate([], new Map()), null);
});

test('customer activity uses distinct days and includes the reference day', () => {
  assert.equal(customerActivity('Student', [{ PlanDate: '2027-10-02' }], '2027-10-31').active, true);
  assert.equal(customerActivity('Student', [{ PlanDate: '2027-10-01' }], '2027-10-31').atRisk, true);
  assert.equal(customerActivity('Traveler', [{ PlanDate: '2027-07-04' }], '2027-10-31').active, true);
  assert.equal(customerActivity('Traveler', [{ PlanDate: '2027-07-03' }], '2027-10-31').atRisk, true);
  const plans = selectValidMealPlans(fixture());
  assert.deepEqual(activatedCustomerIds(plans, '2027-07-01', '2027-07-31'), ['C1']);
  assert.equal(repeatUsageRate([...plans, ...plans], '2027-07-01', '2027-07-31'), 0);
  assert.equal(repeatUsageRate([...plans, { ...plan, PlanDate: '2027-07-02' }], '2027-07-01', '2027-07-31'), 100);
});

test('partner history controls listing, activity, continuity and B2B relationship integrity', () => {
  const data = fixture();
  data.Customers.push({ ...customer, CustomerID: 'B1', CustomerType: 'Business' });
  data.BusinessPartners.push({ PartnerID: 'BP1', CustomerID: 'B1', BusinessName: 'Test', BusinessType: 'Cafe', City: 'Bandırma', District: 'Merkez' });
  const events = [
    ['2027-06-01', 'Prospect', 'Potential'], ['2027-06-02', 'FirstContact', 'Contacted'],
    ['2027-06-03', 'FreeListing', 'Listed'], ['2027-06-03', 'MenuVerified', 'Listed'],
    ['2027-07-31', 'PriceUpdated', 'Listed'], ['2027-09-29', 'MeaningfulContact', 'Listed'],
  ];
  data.PartnershipHistory = events.map(([day, EventType, RelationshipStage], index) => ({
    HistoryID: `H${index}`, PartnerID: 'BP1', EventDate: at(day, index === 3 ? '11' : '09'), EventType, RelationshipStage, Notes: 'Test',
  }));
  assert.equal(validateCrmData(data).ok, true);
  assert.equal(partnerActivity(data.PartnershipHistory, '2027-10-31').sustained, true);
  assert.equal(partnerActivity(data.PartnershipHistory, '2027-09-28').active, true);
  data.PartnershipHistory.splice(1, 1);
  const report = validateCrmData(data);
  assert.equal(report.ok, false);
  assert.equal(report.validData.BusinessPartners.length, 0);
});

test('campaign consent is historical and event order is enforced', () => {
  const data = fixture();
  data.Campaigns.push({
    CampaignID: 'K1', CampaignName: 'Test', TargetCustomerType: 'B2C', TargetSegment: 'Existing',
    StartDate: '2027-07-01', EndDate: '2027-07-31', Channel: 'Email', BudgetKurus: 0, Status: 'Completed',
  });
  data.Consents.push({
    ConsentID: 'A1', CustomerID: 'C1', Channel: 'Email', PermissionStatus: 'Granted', UpdatedAt: at('2027-07-01'),
  });
  data.CampaignEvents.push(
    { EventID: 'E1', CampaignID: 'K1', CustomerID: 'C1', EventType: 'Delivered', EventDate: at('2027-07-02') },
    { EventID: 'E2', CampaignID: 'K1', CustomerID: 'C1', EventType: 'Clicked', EventDate: at('2027-07-02', '10') },
  );
  assert.equal(validateCrmData(data).ok, true);
  data.Customers[0].Status = 'Archived';
  const historical = validateCrmData(data);
  assert.equal(historical.ok, true);
  assert.equal(historical.validData.CampaignEvents.length, 0);
  assert.ok(historical.warnings.some(({ code }) => code === 'UNKNOWN_ARCHIVE_TIME'));
  data.Consents[0].UpdatedAt = at('2027-07-03');
  assert.equal(consentAt(data.Consents, 'Email', at('2027-07-02')), null);
  assert.equal(validateCrmData(data).ok, false);
});

test('support history never infers Open from an unknown old status', () => {
  assert.equal(averageResolutionHours([ticket], '2027-07-01', '2027-07-31'), 2);
  assert.equal(averageResolutionHours([ticket], '2027-08-01', '2027-08-31'), null);
  const changed = { ...ticket, ResolvedAt: at('2027-07-03') };
  assert.equal(ticketStateAt(changed, '2027-07-02', '2027-07-03'), 'unknown');
  assert.equal(ticketStateAt(changed, '2027-07-03', '2027-07-03'), 'Resolved');
  assert.equal(planHistoryAt({ ...plan, UpdatedAt: at('2027-07-02') }, '2027-07-01').state, 'unknown');
});

test('replanning is atomic, retains the plan ID, and rejects overwriting spending', () => {
  const data = fixture();
  const request = {
    mealPlanId: 'P1', items: [{ ...item, UnitPriceAtPlanKurus: 29000 }], budgetKurus: 61000,
    interaction: {
      InteractionID: 'R1', InteractionDate: at('2027-07-01', '13'), Channel: 'Web', Notes: 'Test',
      ReplanReason: 'Günlük bütçenin değişmesi.', AffectedMealType: 'Lunch',
    },
  };
  const successful = replanMeal(data, request);
  assert.equal(successful.ok, true, JSON.stringify(successful.errors));
  assert.equal(successful.data.MealPlans.length, 1);
  assert.equal(successful.data.MealPlans[0].MealPlanID, 'P1');
  assert.equal(successful.data.Interactions[0].NewAmountKurus, 57000);
  assert.equal(data.Interactions.length, 0);
  request.items[0].ActualAmountKurus = 0;
  assert.equal(replanMeal(data, request).ok, false);
});
