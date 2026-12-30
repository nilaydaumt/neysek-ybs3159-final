import assert from 'node:assert/strict';
import test from 'node:test';
import { crmData, initialDataValidation } from '../src/data/crmData.js';
import { exampleData, exampleItem, examplePlan, plannedExample } from '../src/quality/fixtures.js';
import { calculateOverview, compareMetric, createOverviewSource, defaultReportFilters, previousReportPeriod, reportBuckets, validateReportFilters } from '../src/analytics/overview.js';
import { readReportRoute, reportHref, selectReportDetail } from '../src/analytics/overviewLinks.js';
import { metricQuality } from '../src/analytics/reportQuality.js';

const source = createOverviewSource(crmData);
const at = (date) => `${date}T10:00:00+03:00`;
const filters = (overrides) => ({ ...defaultReportFilters, ...overrides });
const overview = (overrides) => calculateOverview(source, filters(overrides));

test('default report calculates eight KPI results and five chart datasets from the preserved baseline', () => {
  const report = overview();
  const { plans, active, activated, repeat, budget, partners, open, resolution } = report.kpis;
  assert.deepEqual([plans.value, active.value, activated.value, partners.value, open.value], [825, 422, 169, 30, 24]);
  assert.deepEqual([repeat.numerator, repeat.denominator], [215, 372]);
  assert.deepEqual([budget.numerator, budget.denominator, budget.excluded], [483, 662, 163]);
  assert.equal(resolution.denominator, 28);
  assert.ok(Math.abs(resolution.value - 39.154761904761905) < 1e-10);
  assert.equal(open.inProgress, 12);
  assert.equal(report.previous.open.status, 'unknown');
  assert.equal(report.charts.trend.length, 5);
  assert.equal(report.charts.categories.length, 5);
  assert.equal(report.charts.newExisting.length, 5);
  assert.equal(report.charts.expenses.length, 2);
  assert.deepEqual(report.charts.stages.map(({ value }) => value), [20, 16, 30, 14]);
  assert.equal(report.charts.stages.find(({ id }) => id === 'Listed-active').sustained.length, 18);
  assert.equal(report.charts.trend.flatMap(({ series }) => series).reduce((sum, row) => sum + row.value, 0), plans.value);
  assert.ok(Math.abs(report.charts.categories.reduce((total, { share }) => total + share, 0) - 1) < 1e-10);
});

test('period comparison is inclusive, rejects partial prior periods, and distinguishes pp from relative percentage', () => {
  assert.deepEqual(previousReportPeriod(defaultReportFilters), {
    ...defaultReportFilters, start: '2027-08-31', end: '2027-09-30', available: true,
  });
  assert.equal(previousReportPeriod(filters({ start: '2027-01-01', end: '2027-01-31' })).available, false);
  assert.equal(previousReportPeriod(filters({ start: '2027-02-01', end: '2027-02-01' })).start, '2027-01-31');
  const asMetric = (value) => ({ value, status: 'value' });
  assert.deepEqual(compareMetric(asMetric(75), asMetric(70), 'percent'), { difference: 5, relative: null, unit: 'pp' });
  assert.deepEqual(compareMetric(asMetric(3), asMetric(0), 'plan'), { difference: 3, relative: null, unit: 'plan' });
  assert.equal(compareMetric(asMetric(3), { status: 'unknown' }, 'plan'), null);
  assert.ok(validateReportFilters(filters({ start: '2027-02-30' })));
  assert.ok(validateReportFilters(filters({ start: '2027-10-31', end: '2027-10-30' })));
  const clipped = reportBuckets('2027-10-02', '2027-10-08');
  assert.deepEqual(clipped.map(({ start, end }) => [start, end]), [['2027-10-02', '2027-10-03'], ['2027-10-04', '2027-10-08']]);
});

test('filters are scoped to the correct facts and activation uses the global first plan', () => {
  const web = overview({ channel: 'Web' });
  const mobile = overview({ channel: 'Mobile' });
  assert.equal(web.kpis.plans.value + mobile.kpis.plans.value, 825);
  assert.equal(web.kpis.activated.value + mobile.kpis.activated.value, 169);
  for (const key of ['partners', 'open', 'resolution']) assert.equal(web.kpis[key].value, mobile.kpis[key].value);
  const business = overview({ type: 'Business', channel: 'Web' });
  assert.equal(business.scope.channel, '');
  assert.equal(business.kpis.plans.status, 'na');
  assert.equal(business.kpis.active.status, 'na');
  const student = overview({ type: 'Student', channel: 'Mobile' });
  assert.equal(student.kpis.partners.status, 'na');
  assert.ok(student.periodPlans.every(({ CustomerID, UsageChannel }) => source.customer.get(CustomerID).CustomerType === 'Student' && UsageChannel === 'Mobile'));
  const fromSameDate = overview({ start: '2027-10-31', end: '2027-10-31' });
  assert.equal(fromSameDate.kpis.active.value, 422);
  const historical = overview({ start: '2027-08-01', end: '2027-08-31' });
  assert.equal(historical.kpis.open.status, 'unknown');
  assert.equal(historical.kpis.open.value, null);
});

test('missing spending stays unknown, explicit zero remains known, and modified past plans are guarded', () => {
  const data = exampleData();
  data.MealPlans[0].SpendingRecordComplete = false;
  data.MealPlanItems = [{ ...plannedExample }];
  const range = filters({ start: examplePlan.PlanDate, end: examplePlan.PlanDate });
  let report = calculateOverview(createOverviewSource(data), range);
  assert.equal(report.kpis.budget.status, 'noData');
  assert.equal(report.kpis.budget.excluded, 1);
  assert.equal(report.charts.expenses[0].series[1].value, null);
  data.MealPlans[0].SpendingRecordComplete = true;
  data.MealPlanItems = [{ ...exampleItem, ActualAmountKurus: 0, RefundAmountKurus: 0 }];
  report = calculateOverview(createOverviewSource(data), range);
  assert.equal(report.kpis.budget.value, 100);
  assert.equal(report.charts.expenses[0].series[1].value, 0);
  data.MealPlans[0].UpdatedAt = at('2027-07-02');
  report = calculateOverview(createOverviewSource(data), range);
  assert.equal(report.kpis.plans.status, 'unknown');
  assert.equal(report.kpis.active.status, 'unknown');
  assert.equal(report.kpis.activated.status, 'unknown');
});

test('drill-down reconstructs identical KPI and chart record sets with range, type and channel', () => {
  const report = overview({ type: 'Student', channel: 'Web' });
  for (const key of ['plans', 'active', 'activated', 'repeat', 'budget', 'open', 'resolution']) {
    const route = readReportRoute(reportHref(report.scope, key));
    assert.deepEqual(route.filters, report.scope);
    const detail = selectReportDetail(calculateOverview(source, route.filters), route.detail);
    assert.deepEqual(Object.fromEntries(detail.groups.map(({ id, ids }) => [id, ids])), report.kpis[key].groups);
  }
  for (const key of ['trend', 'expenses', 'newExisting']) {
    const bucket = report.charts[key][0];
    const point = bucket.series[0];
    const route = readReportRoute(reportHref(report.scope, key, bucket.id, point.id));
    assert.deepEqual(selectReportDetail(report, route.detail, route.bucket, route.series).groups[0].ids, point.ids);
  }
  const category = report.charts.categories[0];
  assert.deepEqual(selectReportDetail(report, 'categories', category.id).groups[0].ids, category.ids);
  const active = overview().charts.stages.find(({ id }) => id === 'Listed-active');
  assert.deepEqual(selectReportDetail(overview(), 'stages', active.id).groups[1].ids, active.sustained);
});

test('quality failures block affected metrics without replacing values with zero', () => {
  const quality = { results: [{ id: 19, status: 'FAIL', issues: [{ table: 'Teknik kontrol', reason: 'Fixture farkı' }] }] };
  assert.equal(metricQuality('budget', quality, initialDataValidation).blocked, true);
  assert.equal(metricQuality('partners', quality, initialDataValidation).blocked, false);
  const validation = { ...initialDataValidation, excludedCounts: { ...initialDataValidation.excludedCounts, Tickets: 2 } };
  assert.equal(metricQuality('resolution', quality, validation).exclusions, 2);
  assert.equal(metricQuality('resolution', quality, validation).blocked, true);
});
