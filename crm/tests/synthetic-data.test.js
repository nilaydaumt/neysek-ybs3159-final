import assert from 'node:assert/strict';
import test from 'node:test';
import { createDataProfile } from '../src/analytics/dataProfile.js';
import { crmData, initialCrmData, initialDataValidation } from '../src/data/crmData.js';
import { generateSyntheticData } from '../src/data/generateSyntheticData.js';
import { budgets, catalog, monthlyAcquisition, campaignScenarios } from '../src/data/synthetic/scenario.js';
import { validateCrmData } from '../src/data/validateCrmData.js';
import { dateOf, epoch } from '../src/domain/crmDates.js';
import { consentAt, groupBy, selectValidMealPlans } from '../src/domain/crmMetrics.js';

const expectedSeed = 20261205;
const data = generateSyntheticData(expectedSeed);
const profile = createDataProfile(data);

test('same seed reproduces the complete ordered dataset and profile', () => {
  const duplicate = generateSyntheticData(expectedSeed);
  assert.deepEqual(duplicate, data);
  assert.deepEqual(createDataProfile(duplicate), profile);
  const other = generateSyntheticData(42);
  assert.notDeepEqual(other, data);
  assert.equal(validateCrmData(other, { initialSnapshot: true }).ok, true);
  assert.strictEqual(crmData, initialCrmData);
  assert.deepEqual(crmData, data);
  assert.ok(Object.isFrozen(crmData.Customers[0]));
  assert.equal(initialDataValidation.warnings.length, 0);
});

test('all records pass the relational validator and exact targets', () => {
  assert.deepEqual(initialDataValidation.errors, []);
  assert.ok(Object.values(initialDataValidation.excludedCounts).every((count) => count === 0));
  assert.deepEqual(profile.customerTypes, { Student: 520, Traveler: 200, Business: 80 });
  assert.deepEqual(Object.values(profile.monthlyCustomers).map(({ Student, Traveler, Business }) =>
    [Student, Traveler, Business]), monthlyAcquisition);
  assert.equal(profile.tables.Products, 20);
  assert.equal(profile.tables.MealPlans, 2500);
  assert.equal(profile.planStatuses.Cancelled, 150);
  assert.equal(profile.planStatuses.Draft, 100);
  assert.equal(selectValidMealPlans(data).length, 2250);
  assert.deepEqual(profile.cohorts, { 0: 108, 1: 216, '2–4': 252, '5+': 144 });
  assert.deepEqual(profile.interactions, { Replan: 300, MenuView: 300, Favorite: 200, BusinessContact: 200, AppOpen: 120, RecommendationView: 80 });
  assert.equal(profile.tables.Campaigns, 6);
  assert.equal(profile.tables.Tickets, 120);
  assert.equal(profile.tables.BusinessPartners, 80);
  assert.equal(profile.tables.PartnershipHistory, 400);
});

test('catalog, known prices, plan budgets and same-day spending satisfy the scenario', () => {
  assert.deepEqual(data.Products.map(({ ProductID, Category, ProductName, CurrentPriceKurus }) =>
    [ProductID, Category, ProductName, CurrentPriceKurus / 100]), catalog);
  const people = new Map(data.Customers.map((row) => [row.CustomerID, row]));
  const items = groupBy(data.MealPlanItems, ({ MealPlanID }) => MealPlanID);
  assert.equal(Object.keys(profile.categories).length, 5);
  assert.equal(Object.keys(profile.budgetGroups).length, 6);
  for (const plan of data.MealPlans) {
    const customer = people.get(plan.CustomerID);
    assert.ok(budgets[customer.CustomerType].some(([min, max]) => plan.BudgetKurus >= min * 100 && plan.BudgetKurus <= max * 100));
    assert.equal(plan.BudgetKurus % 100, 0);
    assert.ok(plan.CreatedAt >= customer.CreatedAt);
    assert.equal(dateOf(plan.CreatedAt), plan.PlanDate);
    assert.equal(dateOf(plan.UpdatedAt), plan.PlanDate);
    const lines = items.get(plan.MealPlanID);
    assert.ok(lines.length >= 1 && lines.length <= 5);
    assert.ok(lines.every(({ RecordedAt }) => RecordedAt === null || dateOf(RecordedAt) === plan.PlanDate));
  }
  assert.ok(data.MealPlanItems.some(({ ProductID }) => ProductID === null));
  assert.ok(data.MealPlanItems.some(({ ItemStatus }) => ItemStatus === 'Voided'));
  assert.ok(data.MealPlanItems.some(({ RefundAmountKurus }) => RefundAmountKurus > 0));
  for (const field of ['complete', 'incomplete', 'under', 'equal', 'over', 'recordedZero']) assert.ok(profile.spend[field] > 0);
});

test('B2B stages, dated contacts, and support breakdown reach the required counts', () => {
  assert.deepEqual(profile.partners, { Potential: 20, Contacted: 16, 'Listed-active': 30, 'Listed-at-risk': 14 });
  assert.equal(profile.sustainedPartners, 18);
  const histories = groupBy(data.PartnershipHistory, ({ PartnerID }) => PartnerID);
  for (const records of histories.values()) {
    const firstListing = records.find(({ EventType }) => EventType === 'FreeListing');
    if (firstListing) assert.ok(records.some(({ EventType, EventDate }) => EventType === 'MenuVerified' && dateOf(EventDate) === dateOf(firstListing.EventDate)));
  }
  assert.deepEqual(profile.ticketTypes, { B2C: 90, Business: 30 });
  assert.deepEqual(profile.ticketStatuses, { Resolved: 84, Open: 24, InProgress: 12 });
  assert.deepEqual(profile.ticketCategories, {
    PriceInfo: 30, BudgetIssue: 20, MenuInfo: 20, Technical: 20, Recommendation: 15, BusinessInfoUpdate: 15,
  });
});

test('six campaigns derive eligible unique events from historical consents and behaviors', () => {
  assert.deepEqual(data.Campaigns.map((row) => [
    row.CampaignName, row.StartDate.slice(5), row.EndDate.slice(5), row.TargetCustomerType, row.TargetSegment, row.Channel,
  ]), campaignScenarios);
  const campaigns = new Map(data.Campaigns.map((row) => [row.CampaignID, row]));
  const consents = groupBy(data.Consents, ({ CustomerID }) => CustomerID);
  const delivered = new Map();
  const seen = new Set();
  for (const event of data.CampaignEvents) {
    const key = `${event.CampaignID}:${event.CustomerID}`;
    const identity = `${key}:${event.EventType}`;
    assert.ok(!seen.has(identity));
    seen.add(identity);
    const campaign = campaigns.get(event.CampaignID);
    assert.ok(dateOf(event.EventDate) >= campaign.StartDate && dateOf(event.EventDate) <= campaign.EndDate);
    if (event.EventType === 'Delivered') {
      assert.equal(consentAt(consents.get(event.CustomerID), campaign.Channel, event.EventDate), 'Granted');
      delivered.set(key, epoch(event.EventDate));
    } else assert.ok(delivered.get(key) < epoch(event.EventDate));
  }
  assert.ok(profile.campaigns.every(({ delivered: count }) => count > 0));
});

test('replanning reasons and chains use one existing daily plan', () => {
  const events = data.Interactions.filter(({ InteractionType }) => InteractionType === 'Replan');
  assert.equal(Object.keys(profile.replanReasons).length, 7);
  const groups = groupBy(events, ({ RelatedMealPlanID }) => RelatedMealPlanID);
  assert.equal(groups.size, 240);
  assert.equal([...groups.values()].filter((rows) => rows.length === 2).length, 60);
  assert.ok([...groups.values()].every((rows) => rows.length === 1 || rows[0].NewAmountKurus === rows[1].PreviousAmountKurus));
  assert.ok(data.Customers.every(({ DisplayName }) => /^(Müşteri|İşletme) \d{4}$/.test(DisplayName)));
});
