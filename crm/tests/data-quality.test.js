import assert from 'node:assert/strict';
import test from 'node:test';
import { initialCrmData } from '../src/data/crmData.js';
import { validateCrmData } from '../src/data/validateCrmData.js';
import { runDataQualityChecks } from '../src/quality/runDataQualityChecks.js';
import { profileSections } from '../src/quality/profileSections.js';

const options = { initialSnapshot: true, baseline: initialCrmData };
const clone = () => structuredClone(initialCrmData);

test('baseline runs 18 data groups without claiming an unseen financial UI passed', () => {
  const before = JSON.stringify(initialCrmData);
  const report = runDataQualityChecks(initialCrmData, options);
  assert.deepEqual(report.totals, { PASS: 18, FAIL: 0, NOT_RUN: 1 });
  assert.equal(report.results.find(({ id }) => id === 16).status, 'NOT_RUN');
  assert.equal(report.results.filter(({ kind }) => kind === 'base').length, 12);
  assert.equal(report.results.filter(({ kind }) => kind === 'custom').length, 7);
  assert.equal(JSON.stringify(initialCrmData), before);
  assert.equal(report.targets.filter(({ kind, delta, mismatch }) => kind === 'exact' && (delta || mismatch)).length, 0);
  assert.equal(report.profile.spend.complete, 1804);
  assert.equal(report.profile.currentConsents.Email.Granted, 406);
  const sections = profileSections(report.profile, report.targets, { money: String, formatNumber: String, label: String });
  assert.equal(sections.length, 13);
  assert.equal(sections[0].tables[0].rows.length, 10);
});

test('bad PK, FK, date, amount, consent, duplicate plan and incomplete records produce actionable failures', () => {
  const bad = clone();
  const firstCustomer = bad.Customers[0];
  bad.Customers.push({ ...firstCustomer });
  bad.Customers[1].DisplayName = '';
  bad.Customers[2].CreatedAt = '2027-02-30T10:00:00+03:00';
  const foreignTicket = bad.Tickets[0];
  foreignTicket.RelatedProductID = 'MISSING-PRODUCT';
  const item = bad.MealPlanItems.find(({ ItemStatus }) => ItemStatus === 'Recorded');
  item.RefundAmountKurus = item.ActualAmountKurus + 1;
  const incompletePlan = bad.MealPlans.find((row) => row.SpendingRecordComplete && row.CustomerID !== firstCustomer.CustomerID);
  incompletePlan.SpendingRecordComplete = false;
  const plan = bad.MealPlans.find((row) => row.PlanStatus === 'Completed' && row.SpendingRecordComplete
    && row.CustomerID !== firstCustomer.CustomerID && ![item.MealPlanID, incompletePlan.MealPlanID].includes(row.MealPlanID)
    && !bad.Customers.slice(0, 3).some(({ CustomerID }) => CustomerID === row.CustomerID));
  bad.MealPlans.push({ ...plan, MealPlanID: 'DUPLICATE-DAY-PLAN' });
  bad.MealPlanItems.push(...bad.MealPlanItems.filter(({ MealPlanID }) => MealPlanID === plan.MealPlanID)
    .map((row) => ({ ...row, MealPlanItemID: `DUP-${row.MealPlanItemID}`, MealPlanID: 'DUPLICATE-DAY-PLAN' })));
  const delivery = bad.CampaignEvents.find(({ EventType }) => EventType === 'Delivered');
  const channel = bad.Campaigns.find(({ CampaignID }) => CampaignID === delivery.CampaignID).Channel;
  bad.Consents = bad.Consents.filter((row) => row.CustomerID !== delivery.CustomerID || row.Channel !== channel);
  const before = JSON.stringify(bad);
  const report = runDataQualityChecks(bad, options);
  for (const id of [1, 2, 3, 4, 5, 6, 8, 11, 17, 19]) {
    const row = report.results.find((result) => result.id === id);
    assert.equal(row.status, 'FAIL', row.name);
    assert.ok(row.issues.every(({ reason, suggestion, source }) => reason && suggestion && source));
  }
  assert.ok(report.validation.excludedCounts.MealPlans > 0);
  assert.ok(report.validation.excludedCounts.Tickets > 0);
  assert.equal(JSON.stringify(bad), before);
  assert.equal(report.baselineProfile.tables.MealPlans, 2500);
});

test('cancelled initial campaign cannot have deliveries and historical cancellation is uncertain', () => {
  const bad = clone();
  const delivery = bad.CampaignEvents.find(({ EventType }) => EventType === 'Delivered');
  bad.Campaigns.find(({ CampaignID }) => CampaignID === delivery.CampaignID).Status = 'Cancelled';
  const before = validateCrmData(bad, { initialSnapshot: true });
  assert.ok(before.errors.some(({ table, id }) => table === 'CampaignEvents' && id === delivery.EventID));
  assert.equal(before.validData.CampaignEvents.some(({ EventID }) => EventID === delivery.EventID), false);
  const historical = validateCrmData(bad);
  assert.ok(historical.warnings.some(({ code }) => code === 'UNKNOWN_CANCEL_TIME'));
  assert.equal(historical.validData.CampaignEvents.some(({ EventID }) => EventID === delivery.EventID), false);
});

test('financial audit fails for a misleading label, and genuine missing surfaces remain unverified', () => {
  const fakeLabel = runDataQualityChecks(initialCrmData, {
    ...options,
    financialAudit: { surfaces: [{ name: 'Negatif teknik örnek', text: 'Şirket cirosu', required: ['Net kayıtlı harcama'] }], missing: ['Diğer ekranlar açılmadı.'] },
  });
  const result = fakeLabel.results.find(({ id }) => id === 16);
  assert.equal(result.status, 'FAIL');
  assert.equal(result.issues.length, 2);
  assert.equal(result.pending.length, 1);
});
