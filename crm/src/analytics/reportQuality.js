const sourceTables = {
  plans: ['Customers', 'MealPlans', 'MealPlanItems'],
  active: ['Customers', 'MealPlans', 'MealPlanItems'],
  activated: ['Customers', 'MealPlans', 'MealPlanItems'],
  repeat: ['Customers', 'MealPlans', 'MealPlanItems'],
  budget: ['Customers', 'MealPlans', 'MealPlanItems'],
  partners: ['Customers', 'BusinessPartners', 'PartnershipHistory'],
  open: ['Customers', 'Tickets'],
  resolution: ['Customers', 'Tickets'],
  trend: ['Customers', 'MealPlans', 'MealPlanItems'],
  expenses: ['Customers', 'MealPlans', 'MealPlanItems'],
  categories: ['Customers', 'MealPlans', 'MealPlanItems'],
  newExisting: ['Customers', 'MealPlans', 'MealPlanItems'],
  stages: ['Customers', 'BusinessPartners', 'PartnershipHistory'],
};
const calculationChecks = {
  plans: [5, 7, 11, 14, 15], active: [7, 11, 15, 18], activated: [7, 10, 11, 15, 18],
  repeat: [7, 11, 15, 18], budget: [5, 6, 7, 13, 16, 19], partners: [15, 18],
  open: [8], resolution: [8], trend: [5, 7, 11, 14, 15], expenses: [5, 6, 7, 13, 16, 19],
  categories: [5, 6, 7, 15], newExisting: [7, 10, 11, 15, 18], stages: [15, 18],
};

export function metricQuality(key, quality, validation) {
  const tables = sourceTables[key] ?? [];
  const issues = (validation?.errors ?? []).filter(({ table }) => tables.includes(table));
  const exclusions = tables.reduce((sum, table) => sum + (validation?.excludedCounts[table] ?? 0), 0);
  const failed = (quality?.results ?? []).filter((result) => result.status === 'FAIL' && (result.id === 0 ||
    result.issues.some((issue) => tables.includes(issue.table))
    || (calculationChecks[key]?.includes(result.id) && result.issues.some(({ table }) => table === 'Teknik kontrol'))
  ));
  const reason = issues[0]?.message ?? failed[0]?.issues[0]?.reason;
  return { blocked: Boolean(issues.length || exclusions || failed.length), exclusions, reason, checks: failed.map(({ id }) => id) };
}
