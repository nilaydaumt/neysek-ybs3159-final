import assert from 'node:assert/strict';
import test from 'node:test';
import { crmData } from '../src/data/crmData.js';
import { createOverviewSource } from '../src/analytics/overview.js';
import { calculateCohorts, calculateRfm, calculateSegmentReturn, classifyRfm, metricScore, scoreCutoffs } from '../src/analytics/rfm.js';

const source = createOverviewSource(crmData);

test('RFM leaves the relational data intact and scores only eligible individual customers', () => {
  assert.equal(crmData.Customers.length, 800);
  assert.equal(crmData.MealPlans.length, 2500);
  assert.equal(crmData.BusinessPartners.length, 80);
  assert.equal(crmData.Campaigns.length, 6);
  const result = calculateRfm(source);
  assert.equal(result.records.length, 720);
  assert.equal(result.eligible.length, result.segments.reduce((sum, row) => sum + row.count, 0));
  assert.equal(result.excluded.notActivated + result.excluded.missingSpending + result.excluded.unknownHistory + result.eligible.length, 720);
  assert.deepEqual(result.segments.map(({ count }) => count), [130, 127, 245, 101]);
  assert.equal(calculateRfm(source, '2027-10-31', 'Student').records.length, 520);
  const travelers = calculateRfm(source, '2027-10-31', 'Traveler');
  assert.equal(travelers.records.length, 200);
  assert(travelers.eligible.every((row) => row.windowDays === 120));
  assert(result.eligible.filter((row) => row.type === 'Student').every((row) => row.windowDays === 30));
  assert(result.eligible.every(({ scores }) => Object.values(scores).every((score) => Number.isInteger(score) && score >= 1 && score <= 5)));
  assert(result.records.filter(({ state }) => state === 'notActivated').every(({ recency }) => recency === undefined));
  assert.throws(() => calculateRfm(source, '2027-10-31', 'Business'));
});

test('cutoffs are tie-safe and the four ordered RFM rules classify one segment', () => {
  const cutoffs = scoreCutoffs([50, 40, 30, 20, 10]);
  assert.deepEqual(cutoffs, [10, 20, 30, 40]);
  assert.equal(metricScore(10, cutoffs, true), 5);
  assert.equal(metricScore(50, cutoffs), 5);
  assert.equal(metricScore(10, cutoffs), 1);
  assert.equal(metricScore(null, cutoffs), null);
  assert.equal(metricScore(2, [1, 2, 2, 3]), 2);
  const classify = (recency, r, f, m) => classifyRfm({ recency, windowDays: 30, scores: { r, f, m } });
  assert.equal(classify(60, 2, 1, 1), 'passive');
  assert.equal(classify(30, 3, 1, 1), 'risk');
  assert.equal(classify(2, 5, 4, 4), 'loyal');
  assert.equal(classify(2, 5, 4, 3), 'potential');
});

test('September segmentation does not use October plans or October customer registrations', () => {
  const oldPlans = crmData.MealPlans.filter(({ PlanDate }) => PlanDate <= '2027-09-30');
  const oldPlanIds = new Set(oldPlans.map(({ MealPlanID }) => MealPlanID));
  const september = createOverviewSource({
    ...crmData,
    Customers: crmData.Customers.filter(({ CreatedAt }) => CreatedAt.slice(0, 10) <= '2027-09-30'),
    MealPlans: oldPlans,
    MealPlanItems: crmData.MealPlanItems.filter(({ MealPlanID }) => oldPlanIds.has(MealPlanID)),
  });
  const result = calculateSegmentReturn(source);
  assert.deepEqual(result.snapshot, calculateRfm(september, '2027-09-30'));
  assert.deepEqual(result.segments.map(({ count, returned, notReturned }) => [count, returned, notReturned]),
    [[62, 47, 15], [115, 68, 47], [166, 63, 103], [91, 21, 70]]);
  for (const group of result.segments) assert.equal(group.rate, group.returned / group.count);
  assert.equal(result.leaders[0].id, 'loyal');
  assert(result.snapshot.eligible.every(({ id }) => source.byCustomer.get(id)[0].PlanDate <= '2027-09-30'));
  assert.deepEqual(calculateSegmentReturn({ ...source, valid: [...source.valid, ...source.valid.filter(({ PlanDate }) => PlanDate.startsWith('2027-10'))] }).segments, result.segments);
});

const customer = { CustomerID: 'C', CustomerType: 'Student', CreatedAt: '2027-01-01T10:00:00+03:00' };
const plan = (id, day, status = 'Completed') => ({
  CustomerID: 'C', MealPlanID: id, PlanDate: day, PlanStatus: status,
  BudgetKurus: 10000, ReserveKurus: 0, CreatedAt: `${day}T10:00:00+03:00`, UpdatedAt: `${day}T21:00:00+03:00`,
});
const item = (id, actual, recordedAt) => ({
  MealPlanID: id, ItemStatus: actual === null ? 'Planned' : 'Recorded',
  ActualAmountKurus: actual, RecordedAt: recordedAt, RefundAmountKurus: 0,
  UnitPriceAtPlanKurus: 7000, Quantity: 1, DiscountAmountKurus: 0,
});
const makeSource = (plans, items) => createOverviewSource({ ...crmData, Customers: [customer], MealPlans: plans, MealPlanItems: items });

test('recorded spending is as of cutoff, missing is excluded and a recorded zero is valid', () => {
  const valid = plan('P1', '2027-09-25', 'Saved');
  const draft = plan('P2', '2027-09-26', 'Draft');
  const cancelled = plan('P3', '2027-09-27', 'Cancelled');
  const futureSpend = item('P1', 5000, '2027-10-01T12:00:00+03:00');
  const data = makeSource([valid, valid, draft, cancelled], [futureSpend, item('P2', null, null), item('P3', null, null)]);
  const snapshot = calculateRfm(data, '2027-09-30');
  assert.equal(snapshot.records[0].frequency, 1);
  assert.equal(snapshot.records[0].monetary, null);
  assert.equal(snapshot.excluded.missingSpending, 1);
  const zero = calculateRfm(makeSource([valid], [item('P1', 0, '2027-09-25T19:00:00+03:00')]), '2027-09-30');
  assert.equal(zero.eligible[0].monetary, 0);
  assert.equal(zero.eligible[0].state, 'eligible');
  const futureEdit = calculateRfm(makeSource([{ ...valid, UpdatedAt: '2027-10-02T18:00:00+03:00' }], [futureSpend]), '2027-09-30');
  assert.equal(futureEdit.excluded.unknownHistory, 1);
});

test('cohort cells distinguish zero observed returns from future months and deduplicate monthly use', () => {
  const a = plan('P1', '2027-01-04'), b = plan('P2', '2027-03-04'), c = plan('P3', '2027-03-06');
  const sample = makeSource([a, b, c], [item('P1', null, null), item('P2', null, null), item('P3', null, null)]);
  const [january, february, , , , , , , , october] = calculateCohorts(sample);
  assert.deepEqual(january.cells.slice(0, 3), [{ count: 1, rate: 1 }, { count: 0, rate: 0 }, { count: 1, rate: 1 }]);
  assert.deepEqual(february.cells[0], { count: 0, rate: null });
  assert.equal(october.cells[1], null);
  assert.equal(calculateCohorts(source).reduce((sum, { count }) => sum + count, 0), 612);
});
