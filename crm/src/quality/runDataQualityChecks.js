import { createDataProfile } from '../analytics/dataProfile.js';
import { crmSchema } from '../data/schema.js';
import { validateCrmData } from '../data/validateCrmData.js';
import { isCrmDate } from '../domain/crmDates.js';
import { groupBy, selectValidMealPlans } from '../domain/crmMetrics.js';
import { simulation } from '../domain/simulation.js';
import { finding, qualityChecks } from './checks.js';
import { compareBaselineTargets } from './targets.js';

const checkedResult = (issues, pending) => issues.length ? 'FAIL' : pending.length ? 'NOT_RUN' : 'PASS';

export function runDataQualityChecks(data, { financialAudit, initialSnapshot = false, baseline = data } = {}) {
  const rows = Object.fromEntries(Object.keys(crmSchema).map((table) => [table, Array.isArray(data?.[table]) ? data[table] : []]));
  const validation = validateCrmData(data, { initialSnapshot });
  const safe = validation.validData;
  const validPlans = selectValidMealPlans(safe);
  const shared = {
    financialAudit, initialSnapshot, rows, safe, validPlans, validatorDate: isCrmDate,
    validate: (snapshot) => validateCrmData(snapshot, { initialSnapshot: true }),
    index: Object.fromEntries(Object.entries(rows).map(([table, records]) => [
      table, new Map(records.filter(Boolean).map((row) => [row[crmSchema[table].primaryKey], row]).filter(([id]) => id)),
    ])),
    items: groupBy(safe.MealPlanItems, ({ MealPlanID }) => MealPlanID),
    plansByCustomer: groupBy(validPlans, ({ CustomerID }) => CustomerID),
  };
  const results = qualityChecks.map(([name, tables, check], index) => {
    const issues = [];
    const pending = [];
    let assertions = 0;
    const ctx = {
      ...shared,
      row(table, row, ok, field, expected, actual, reason, rowIndex) {
        if (!ok) issues.push(finding(table, row?.[crmSchema[table]?.primaryKey] ?? (rowIndex === undefined ? null : `Satır ${rowIndex + 1}`),
          field, reason, expected, actual, 'Kaynak kaydı ve ilgili üretim veya giriş kuralını inceleyin.'));
      },
      expect(label, expected, actual) {
        assertions++;
        if (JSON.stringify(expected) !== JSON.stringify(actual)) {
          issues.push(finding('Teknik kontrol', label, null, 'Gerçek sonuç beklenen örnekle eşleşmedi.', expected, actual,
            'Hesaplama veya kural uygulamasını düzeltip testi tekrar çalıştırın.', 'Hesaplama veya arayüz'));
        }
      },
      unverified(reason) { if (!pending.includes(reason)) pending.push(reason); },
      modelIssues(select) {
        for (const issue of validation.errors.filter(select)) {
          const row = issue.rowIndex == null ? null : rows[issue.table]?.[issue.rowIndex];
          issues.push(finding(issue.table, issue.id ?? (issue.rowIndex == null ? null : `Satır ${issue.rowIndex + 1}`), issue.field,
            issue.message, issue.message, issue.field ? row?.[issue.field] : row ?? null,
            'Alanı, üst kaydı veya kaynak senaryoyu onaylı kurala göre düzeltin.'));
        }
        for (const warning of validation.warnings.filter(select)) ctx.unverified(warning.message);
      },
    };
    try {
      check(ctx);
      if (tables.some((table) => !Array.isArray(data?.[table]))) ctx.unverified('Bir veya daha fazla kaynak tablo okunamadı.');
    } catch (error) {
      ctx.unverified(error instanceof Error ? error.message : String(error));
    }
    const distinct = new Map(issues.map((entry) => [JSON.stringify([entry.table, entry.id, entry.field, entry.reason]), entry]));
    return {
      id: index + 1, name, kind: index < 12 ? 'base' : 'custom', tables,
      status: checkedResult(issues, pending), pending, issues: [...distinct.values()], assertions,
      scanned: tables.reduce((sum, table) => sum + rows[table].length, 0),
      affected: new Set(issues.map(({ table, id }) => JSON.stringify([table, id]))).size,
    };
  });

  const profile = createDataProfile(safe);
  const baselineProfile = baseline === data && validation.errors.length === 0 && validation.warnings.length === 0
    ? profile : createDataProfile(validateCrmData(baseline, { initialSnapshot: true }).validData);
  const totals = { PASS: 0, FAIL: 0, NOT_RUN: 0 };
  for (const row of results) totals[row.status]++;
  const targets = compareBaselineTargets(baselineProfile, baseline);
  return {
    results, profile, baselineProfile, targets, totals, validation,
    completedAt: new Date().toISOString(), isBaseline: baseline === data,
  };
}
