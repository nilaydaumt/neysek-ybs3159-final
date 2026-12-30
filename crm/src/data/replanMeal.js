import { b2cCustomerTypes, validPlanStatuses } from '../domain/businessRules.js';
import { epoch, isCrmTime } from '../domain/crmDates.js';
import { plannedItemAmount, spendingRecordComplete } from '../domain/crmMetrics.js';
import { createCrmRecord } from './schema.js';
import { validateCrmData } from './validateCrmData.js';

const failure = (field, message) => ({
  ok: false, errors: [{ table: 'MealPlans', field, message }],
});

function plannedTotal(items) {
  return items.filter(({ ItemStatus }) => ItemStatus !== 'Voided')
    .reduce((total, item) => total + plannedItemAmount(item), 0);
}

export function replanMeal(data, { mealPlanId, items, budgetKurus, reserveKurus, interaction }) {
  const plan = data.MealPlans.find(({ MealPlanID }) => MealPlanID === mealPlanId);
  const customer = data.Customers.find(({ CustomerID }) => CustomerID === plan?.CustomerID);
  if (!customer || !b2cCustomerTypes.includes(customer.CustomerType) || customer.Status !== 'Enabled'
    || !validPlanStatuses.includes(plan.PlanStatus)) {
    return failure('MealPlanID', 'Yalnızca etkin bireysel hesaba ait geçerli plan yeniden düzenlenebilir.');
  }
  if (!isCrmTime(interaction?.InteractionDate) || epoch(interaction.InteractionDate) <= epoch(plan.UpdatedAt)) {
    return failure('UpdatedAt', 'Yeniden planlama önceki plan güncellemesinden sonra gerçekleşmelidir.');
  }
  if (!Array.isArray(items) || items.some((item) => !item || item.MealPlanID !== mealPlanId)) {
    return failure('MealPlanID', 'Tüm kalemler düzenlenen plana ait olmalıdır.');
  }

  const previousItems = data.MealPlanItems.filter(({ MealPlanID }) => MealPlanID === mealPlanId);
  const nextItems = items.map((item) => createCrmRecord('MealPlanItems', item));
  const nextItemsById = new Map(nextItems.map((item) => [item.MealPlanItemID, item]));
  for (const before of previousItems) {
    const after = nextItemsById.get(before.MealPlanItemID);
    if (!after || (before.ItemStatus === 'Voided' && after.ItemStatus !== 'Voided')) {
      return failure('MealPlanID', 'Önceki kalemler korunmalı, kaldırılan kalemler Voided olarak işaretlenmelidir.');
    }
    if (before.ActualAmountKurus !== null && ['ActualAmountKurus', 'RefundAmountKurus', 'RecordedAt']
      .some((field) => before[field] !== after[field])) {
      return failure('MealPlanID', 'Daha önce kaydedilmiş harcama, iade ve kayıt zamanı korunmalıdır.');
    }
  }

  const nextPlan = {
    ...plan, BudgetKurus: budgetKurus ?? plan.BudgetKurus, ReserveKurus: reserveKurus ?? plan.ReserveKurus,
    UpdatedAt: interaction.InteractionDate, SpendingRecordComplete: spendingRecordComplete(nextItems),
  };
  const budgetChanged = nextPlan.BudgetKurus !== plan.BudgetKurus;
  const event = createCrmRecord('Interactions', {
    ...interaction, CustomerID: plan.CustomerID, RelatedMealPlanID: mealPlanId, InteractionType: 'Replan',
    PreviousAmountKurus: plannedTotal(previousItems), NewAmountKurus: plannedTotal(nextItems),
    PreviousBudgetKurus: budgetChanged ? plan.BudgetKurus : null,
    NewBudgetKurus: budgetChanged ? nextPlan.BudgetKurus : null,
  });
  const candidate = {
    ...data, MealPlans: data.MealPlans.map((row) => row === plan ? nextPlan : row),
    MealPlanItems: [...data.MealPlanItems.filter(({ MealPlanID }) => MealPlanID !== mealPlanId), ...nextItems],
    Interactions: [...data.Interactions, event],
  };
  const report = validateCrmData(candidate);
  return report.ok ? { ok: true, data: candidate, warnings: report.warnings } : report;
}
