import { b2cCustomerTypes, replanReasons } from '../../domain/businessRules.js';
import { dateOf } from '../../domain/crmDates.js';
import { plannedItemAmount, spendingRecordComplete } from '../../domain/crmMetrics.js';
import { simulation } from '../../domain/simulation.js';
import { at, daysBetween, id, shiftDay } from './random.js';
import { budgets } from './scenario.js';

function allocateDays(customers, random) {
  const pool = random.shuffle(customers);
  const frequent = pool.filter(({ CreatedAt }) => dateOf(CreatedAt) <= '2027-09-01').slice(0, 144);
  const remaining = pool.filter((row) => !frequent.includes(row));
  const four = remaining.filter(({ CreatedAt }) => dateOf(CreatedAt) <= '2027-10-28').slice(0, 84);
  const afterFour = remaining.filter((row) => !four.includes(row));
  const three = afterFour.filter(({ CreatedAt }) => dateOf(CreatedAt) <= '2027-10-29').slice(0, 84);
  const afterThree = afterFour.filter((row) => !three.includes(row));
  const two = afterThree.filter(({ CreatedAt }) => dateOf(CreatedAt) <= '2027-10-30').slice(0, 84);
  const one = afterThree.filter((row) => !two.includes(row)).slice(0, 216);

  const counts = frequent.map(() => 5);
  let extra = 1278 - counts.length * 5;
  while (extra > 0) {
    const index = random.int(0, counts.length - 1);
    if (counts[index] < 14) {
      counts[index]++;
      extra--;
    }
  }
  return [
    ...frequent.map((row, index) => [row, counts[index]]),
    ...[[four, 4], [three, 3], [two, 2], [one, 1]].flatMap(([rows, count]) => rows.map((row) => [row, count])),
  ];
}

function choosePlanDays(customer, count, random) {
  const registration = dateOf(customer.CreatedAt);
  const paused = registration <= '2027-06-01' && random.next() < 0.24;
  const pauseThrough = customer.CustomerType === 'Student' ? '2027-09-20' : '2027-06-25';
  const end = paused ? pauseThrough : simulation.dataEnd;
  const candidates = daysBetween(registration, end);
  const weighted = candidates.map((day) => {
    const weekday = new Date(day).getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    const month = Number(day.slice(5, 7));
    const student = customer.CustomerType === 'Student';
    const preferred = student ? !weekend : weekend;
    const season = student ? [3, 4, 5, 9, 10].includes(month) : [6, 7, 8].includes(month);
    const weight = (preferred ? 1.65 : 1) * (season ? 1.5 : 1) * (month === 10 ? 1.35 : 1);
    return { day, score: -Math.log(1 - random.next()) / weight };
  });
  if (weighted.length < count) throw new Error(`${customer.CustomerID} için plan günü kapasitesi yetersiz.`);
  return weighted.sort((left, right) => left.score - right.score).slice(0, count).map(({ day }) => day).sort();
}

const budgetFor = (type, random) => {
  const group = random.pick(type === 'Student' ? [0, 0, 0, 1, 1, 2] : [0, 1, 1, 1, 2, 2]);
  return random.int(...budgets[type][group]) * 100;
};

function createPlan(data, customer, day, status, random) {
  const BudgetKurus = budgetFor(customer.CustomerType, random);
  const student = customer.CustomerType === 'Student';
  const start = random.pick(student ? [10, 11, 11, 16, 17] : [10, 12, 16, 17, 18]);
  const plan = {
    MealPlanID: id('MP', data.MealPlans.length + 1), CustomerID: customer.CustomerID, PlanDate: day,
    CreatedAt: at(day, start), UpdatedAt: at(day, 22), PlanStatus: status,
    UsageChannel: random.pick(['Web', 'Mobile', 'Mobile']),
    BudgetKurus, ReserveKurus: random.int(0, Math.floor(BudgetKurus / 500)) * 100, SpendingRecordComplete: false,
  };
  data.MealPlans.push(plan);
  return plan;
}

function buildItems(plan, products, itemOffset, random) {
  const max = plan.BudgetKurus < 45000 ? 3 : 5;
  const count = random.int(1, max);
  const chosen = random.shuffle(products).slice(0, count);
  return chosen.map((product, index) => {
    const manual = random.next() < 0.08;
    const UnitPriceAtPlanKurus = manual ? random.int(60, 240) * 100 : product.CurrentPriceKurus;
    return {
      MealPlanItemID: id('MI', itemOffset + index + 1), MealPlanID: plan.MealPlanID,
      ProductID: manual ? null : product.ProductID, CustomItemName: manual ? 'Katalog dışı yemek kalemi' : null,
      Category: product.Category,
      MealType: product.Category === 'Kahvaltı ve atıştırmalık' ? random.pick(['Breakfast', 'Lunch'])
        : ['Tatlılar', 'İçecekler'].includes(product.Category) ? random.pick(['Lunch', 'CoffeeDessert'])
          : random.pick(['Lunch', 'Dinner', 'Dinner']),
      Quantity: random.next() < 0.08 ? 2 : 1, UnitPriceAtPlanKurus,
      DiscountAmountKurus: random.next() < 0.16 ? random.int(5, 15) * 100 : 0,
      ActualAmountKurus: null, RefundAmountKurus: 0, ItemStatus: 'Planned', RecordedAt: null,
    };
  });
}

function addReplan(data, plan, items, customer, sequence, random, available) {
  const reason = replanReasons[data.Interactions.length % replanReasons.length];
  const sum = () => items.reduce((total, row) => total + (row.ItemStatus === 'Voided' ? 0 : plannedItemAmount(row)), 0);
  const PreviousAmountKurus = sum();
  let PreviousBudgetKurus = null;
  let NewBudgetKurus = null;
  let AffectedMealType = null;
  const included = items.filter(({ ItemStatus }) => ItemStatus !== 'Voided');
  const item = random.pick(included);
  if (reason === replanReasons[3]) {
    PreviousBudgetKurus = plan.BudgetKurus;
    NewBudgetKurus = budgetFor(customer.CustomerType, random);
    if (NewBudgetKurus === PreviousBudgetKurus) {
      NewBudgetKurus += NewBudgetKurus === budgets[customer.CustomerType][2][1] * 100 ? -100 : 100;
    }
    plan.BudgetKurus = NewBudgetKurus;
    plan.ReserveKurus = Math.min(plan.ReserveKurus, NewBudgetKurus);
  } else {
    AffectedMealType = item.MealType;
    if ([replanReasons[2], replanReasons[4], replanReasons[5]].includes(reason)) {
      const replacement = random.pick(available.filter(({ ProductID }) => ProductID !== item.ProductID));
      item.ProductID = replacement.ProductID;
      item.CustomItemName = null;
      item.Category = replacement.Category;
      item.UnitPriceAtPlanKurus = replacement.CurrentPriceKurus;
      item.DiscountAmountKurus = 0;
    } else {
      // Anlık teklif, yalnızca plan kaleminin tarihsel fiyatını değiştirir.
      const difference = random.int(5, 25) * 100;
      item.UnitPriceAtPlanKurus = Math.max(100, item.UnitPriceAtPlanKurus + (reason === replanReasons[6] ? difference : -difference));
      item.DiscountAmountKurus = Math.min(item.DiscountAmountKurus, item.UnitPriceAtPlanKurus * item.Quantity);
    }
  }
  data.Interactions.push({
    InteractionID: id('IN', data.Interactions.length + 1), CustomerID: plan.CustomerID, RelatedMealPlanID: plan.MealPlanID,
    InteractionDate: at(plan.PlanDate, 19, sequence * 15), Channel: plan.UsageChannel, InteractionType: 'Replan',
    Notes: 'Günlük yemek planı güncellendi.', ReplanReason: reason, AffectedMealType,
    PreviousAmountKurus, NewAmountKurus: sum(), PreviousBudgetKurus, NewBudgetKurus,
  });
}

function recordSpending(plan, items, random) {
  const included = items.filter(({ ItemStatus }) => ItemStatus !== 'Voided');
  const outcome = random.int(1, 100);
  const net = outcome <= 4 ? 0 : outcome <= 16 ? plan.BudgetKurus
    : outcome <= 43 ? plan.BudgetKurus + random.int(10, 110) * 100
      : Math.round(plan.BudgetKurus * (0.58 + random.next() * 0.39));
  const plannedTotal = included.reduce((sum, row) => sum + plannedItemAmount(row), 0);
  const incomplete = random.next() < (plan.PlanStatus === 'Saved' ? 0.3 : 0.13);
  const missing = incomplete ? random.pick(included) : null;
  let remaining = net;
  for (const [index, item] of included.entries()) {
    const share = index === included.length - 1 ? remaining
      : Math.min(remaining, Math.floor(net * plannedItemAmount(item) / plannedTotal));
    remaining -= share;
    if (item === missing) continue;
    const refund = share > 0 && random.next() < 0.16 ? Math.min(share, random.int(5, 40) * 100) : 0;
    item.ActualAmountKurus = share + refund;
    item.RefundAmountKurus = refund;
    item.RecordedAt = at(plan.PlanDate, 21, index * 5);
    item.ItemStatus = 'Recorded';
  }
  plan.SpendingRecordComplete = spendingRecordComplete(items);
}

export function generatePlans(data, random) {
  const customers = data.Customers.filter(({ CustomerType }) => b2cCustomerTypes.includes(CustomerType));
  const byId = new Map(customers.map((row) => [row.CustomerID, row]));
  for (const [customer, count] of allocateDays(customers, random)) {
    for (const day of choosePlanDays(customer, count, random)) {
      createPlan(data, customer, day, random.next() < 0.65 ? 'Completed' : 'Saved', random);
    }
  }
  if (data.MealPlans.length !== 2250) throw new Error('Geçerli plan hedefi karşılanmadı.');
  const replanCandidates = random.shuffle(data.MealPlans).slice(0, 240);
  const replanCounts = new Map(replanCandidates.map((row, index) => [row.MealPlanID, index < 60 ? 2 : 1]));
  for (const [index, customer] of random.shuffle(customers).slice(0, 250).entries()) {
    const day = random.pick(daysBetween(dateOf(customer.CreatedAt), simulation.dataEnd));
    createPlan(data, customer, day, index < 150 ? 'Cancelled' : 'Draft', random);
  }
  data.MealPlans.sort((left, right) => left.CreatedAt.localeCompare(right.CreatedAt));
  for (const plan of data.MealPlans) {
    const available = data.Products.filter(({ PriceUpdatedAt }) => PriceUpdatedAt <= plan.CreatedAt);
    const items = buildItems(plan, available, data.MealPlanItems.length, random);
    if (random.next() < 0.09 && items.length > 1) random.pick(items).ItemStatus = 'Voided';
    const count = replanCounts.get(plan.MealPlanID) ?? 0;
    for (let index = 0; index < count; index++) addReplan(data, plan, items, byId.get(plan.CustomerID), index, random, available);
    if (['Saved', 'Completed'].includes(plan.PlanStatus)) recordSpending(plan, items, random);
    data.MealPlanItems.push(...items);
  }
}
