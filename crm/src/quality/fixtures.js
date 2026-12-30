import { createEmptyCrmData } from '../data/schema.js';

export const examplePlan = {
  MealPlanID: 'FIX-P', CustomerID: 'FIX-C', PlanDate: '2027-07-01',
  CreatedAt: '2027-07-01T09:00:00+03:00', UpdatedAt: '2027-07-01T12:00:00+03:00',
  PlanStatus: 'Saved', UsageChannel: 'Web', BudgetKurus: 60000, ReserveKurus: 2000, SpendingRecordComplete: true,
};
export const exampleItem = {
  MealPlanItemID: 'FIX-I', MealPlanID: 'FIX-P', ProductID: null, CustomItemName: 'Test kalemi',
  Category: 'Ana yemekler', MealType: 'Lunch', Quantity: 2, UnitPriceAtPlanKurus: 30000,
  DiscountAmountKurus: 1000, ActualAmountKurus: 70000, RefundAmountKurus: 5000,
  ItemStatus: 'Recorded', RecordedAt: '2027-07-01T11:00:00+03:00',
};
export const plannedExample = {
  ...exampleItem, MealPlanItemID: 'FIX-PENDING', ActualAmountKurus: null,
  RefundAmountKurus: 0, RecordedAt: null, ItemStatus: 'Planned',
};
export function exampleData() {
  return {
    ...createEmptyCrmData(), MealPlans: [{ ...examplePlan }], MealPlanItems: [{ ...exampleItem }],
    Customers: [{
      CustomerID: 'FIX-C', DisplayName: 'Test müşterisi', CustomerType: 'Student', City: 'Bandırma',
      CreatedAt: '2027-01-01T09:00:00+03:00', AcquisitionChannel: 'Google ve web sitesi', Status: 'Enabled',
    }],
  };
}
