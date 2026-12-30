import { test } from 'node:test';
import assert from 'node:assert/strict';
import { people, firms, meals, monthlySpend, totals } from '../src/analytics/boards.js';
import { campaignFinanceRepository } from '../src/data/campaignFinanceRepository.js';
import { calculateCohorts, calculateSegmentReturn } from '../src/analytics/rfm.js';
import { overviewSource } from '../src/analytics/overviewSource.js';
test('board counts and monthly charts use distinct plans and comparable spending', () => {
  assert.deepEqual([people.length, firms.length, meals.length], [720, 80, 2500]);
  assert.equal(meals.filter((r) => r.replans.length).length, 240);
  assert.equal(meals.flatMap((r) => r.replans).length, 300);
  const complete = monthlySpend(meals).flatMap((r) => r[2]);
  assert.equal(new Set(complete.map((r) => r.MealPlanID)).size, 1804);
  assert.ok(complete.every((r) => r.spend.complete));
  assert.ok(meals.some((r) => r.Compliance === 'Aşım' && r.NetKurus > r.BudgetKurus));
  assert.ok(meals.filter((r) => r.PlanStatus === 'Cancelled').every((r) => !r.spend));
  assert.equal(meals.filter((r) => r.Compliance === 'Eksik kayıt').length, 446);
});
test('paired campaign totals exclude missing inputs and derive ROI from totals', () => {
  const rows = campaignFinanceRepository.getSnapshot();
  const result = totals([...rows, { CostKurus: 5, ReturnKurus: null }]);
  assert.deepEqual([result.cost, result.income, result.net], [2550700, 2613000, 62300]);
  assert.equal(result.roi, 62300 / 2550700);
  assert.equal(totals([{ CostKurus: 0, ReturnKurus: 10 }]).roi, null);
  assert.equal(totals([]).net, null);
});
test('cohort drilldowns match counts and October returns match eligible September customers', () => {
  for (const row of calculateCohorts(overviewSource, '', true)) {
    for (const cell of row.cells.filter(Boolean)) {
      assert.equal(new Set(cell.ids).size, cell.count);
      assert.ok(cell.ids.every((id) => row.cells[0].ids.includes(id)));
    }
  }
  const result = calculateSegmentReturn(overviewSource);
  assert.equal(result.snapshot.eligible.filter((r) => result.returned.has(r.id)).length, 199);
});
