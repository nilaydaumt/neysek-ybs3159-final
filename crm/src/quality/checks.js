import { campaignNetLabel, campaignScenarioNotice } from '../domain/campaignFinance.js';
import { crmRelationships, crmSchema } from '../data/schema.js';
import { generateSyntheticData } from '../data/generateSyntheticData.js';
import { replanMeal } from '../data/replanMeal.js';
import { createDataProfile } from '../analytics/dataProfile.js';
import { campaignSegmentAt } from '../domain/campaignEligibility.js';
import { b2cCustomerTypes } from '../domain/businessRules.js';
import { dayDistance, epoch } from '../domain/crmDates.js';
import {
  activatedCustomerIds, budgetComplianceRate, consentAt, customerActivity, firstValidPlanDate, groupBy, isValidMealPlan,
  partnerActivity, plannedItemAmount, planHistoryAt, planSpending, repeatUsageRate, selectValidMealPlans,
  spendingRecordComplete, ticketStateAt,
} from '../domain/crmMetrics.js';
import { simulation } from '../domain/simulation.js';
import { exampleData, exampleItem, examplePlan, plannedExample } from './fixtures.js';

const tables = Object.keys(crmSchema);
const byTime = (key) => (left, right) => epoch(left[key]) - epoch(right[key]);
const keyOf = (...values) => JSON.stringify(values);
const has = (value) => value != null && (typeof value !== 'string' || value.trim() !== '');
const compare = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const planned = (row) => row.Quantity * row.UnitPriceAtPlanKurus - row.DiscountAmountKurus;
const amount = (row) => row.ActualAmountKurus - row.RefundAmountKurus;
const isB2C = (row) => b2cCustomerTypes.includes(row?.CustomerType);
const itemsFor = (ctx, plan) => ctx.items.get(plan.MealPlanID) ?? [];

export function finding(table, id, field, reason, expected, actual, suggestion, source = 'Veri girişi veya üretici') {
  return { table, id, field, reason, expected, actual, suggestion, source };
}

export function validatePrimaryKeys(ctx) {
  for (const table of tables) {
    const field = crmSchema[table].primaryKey;
    const groups = groupBy(ctx.rows[table], (row) => row?.[field]);
    ctx.rows[table].forEach((row, index) => {
      const value = row?.[field];
      ctx.row(table, row, typeof value === 'string' && has(value) && groups.get(value).length === 1,
        field, 'Dolu ve tablo içinde benzersiz metin', value, 'Birincil anahtar eksik veya yineleniyor.', index);
    });
  }
}

export function validateRequiredFields(ctx) {
  for (const table of tables) {
    for (const row of ctx.rows[table]) {
      for (const [field, rule] of Object.entries(crmSchema[table].fields)) {
        ctx.row(table, row, row?.[field] === null ? rule.nullable === true : has(row?.[field]),
          field, rule.nullable ? 'Dolu değer veya null' : 'Dolu değer', row?.[field], 'Alan değeri eksik.');
      }
      if (!row) continue;
      const requireFields = (fields) => fields.forEach((field) =>
        ctx.row(table, row, has(row[field]), field, 'Dolu değer', row[field], 'Kayıt türü için koşullu alan zorunlu.'));
      if (table === 'MealPlanItems' && row.ProductID === null) requireFields(['CustomItemName', 'Category']);
      if (table === 'MealPlanItems' && row.ItemStatus === 'Recorded') requireFields(['ActualAmountKurus', 'RecordedAt']);
      if (table === 'Tickets' && row.Status === 'Resolved') requireFields(['ResolvedAt', 'ResolutionNotes']);
      if (table === 'Interactions' && row.InteractionType === 'Replan') {
        requireFields(['RelatedMealPlanID', 'ReplanReason', 'PreviousAmountKurus', 'NewAmountKurus']);
      }
    }
  }
  ctx.modelIssues(({ table, field, code }) => ['TABLE_TYPE', 'UNKNOWN_TABLE', 'UNKNOWN_FIELD', 'TYPE'].includes(code)
    || code === 'FIELD_TYPE' && ['boolean', 'enum', 'text'].includes(crmSchema[table]?.fields[field]?.type));
}

export function validateForeignKeys(ctx) {
  for (const { childTable, childField, parentTable, nullable } of crmRelationships) {
    for (const row of ctx.rows[childTable]) {
      const value = row?.[childField];
      ctx.row(childTable, row, (nullable && value === null) || ctx.index[parentTable].has(value),
        childField, `Var olan ${parentTable} anahtarı${nullable ? ' veya null' : ''}`, value, 'Bağlı kayıt bulunamadı.');
    }
  }
  for (const table of ['Tickets', 'Interactions']) {
    for (const row of ctx.rows[table]) {
      const plan = ctx.index.MealPlans.get(row?.RelatedMealPlanID);
      if (plan) ctx.row(table, row, plan.CustomerID === row.CustomerID,
        'RelatedMealPlanID', row.CustomerID, plan.CustomerID, 'Plan farklı müşteriye ait.');
    }
  }
  ctx.modelIssues(({ table, field, code }) => code === 'FOREIGN_KEY' ||
    (code === 'BUSINESS_RULE' && table === 'BusinessPartners' && ['CustomerID', 'City'].includes(field)));
}

export function validateDateConsistency(ctx) {
  ctx.modelIssues(({ table, field, code }) => {
    const type = crmSchema[table]?.fields[field]?.type;
    return (code === 'FIELD_TYPE' && ['date', 'time'].includes(type))
      || (code === 'BUSINESS_RULE' && (['date', 'time'].includes(type) && table !== 'CampaignEvents'
        || table === 'PartnershipHistory'));
  });
  for (const row of ctx.rows.CampaignEvents.filter(Boolean)) {
    const campaign = ctx.index.Campaigns.get(row.CampaignID);
    const customer = ctx.index.Customers.get(row.CustomerID);
    const day = row.EventDate?.slice?.(0, 10);
    const valid = campaign && customer && day >= campaign.StartDate && day <= campaign.EndDate
      && epoch(row.EventDate) >= epoch(customer.CreatedAt);
    ctx.row('CampaignEvents', row, valid, 'EventDate', 'Kampanya içinde ve kayıt sonrası', row.EventDate,
      'Kampanya olay tarihi kapsam dışında.');
  }
  ctx.expect('Geçersiz takvim günü', false, ctx.validatorDate('2027-02-30'));
}

export function validateMealPlanTotals(ctx) {
  for (const item of ctx.safe.MealPlanItems) {
    ctx.row('MealPlanItems', item, plannedItemAmount(item) === planned(item), 'UnitPriceAtPlanKurus',
      planned(item), plannedItemAmount(item), 'Kalem planlama formülü farklı sonuç verdi.');
  }
  for (const plan of ctx.validPlans) {
    const items = itemsFor(ctx, plan).filter(({ ItemStatus }) => ItemStatus !== 'Voided');
    const recorded = items.filter(({ ItemStatus }) => ItemStatus === 'Recorded');
    const expected = items.reduce((sum, item) => sum + planned(item), 0);
    const net = recorded.length ? recorded.reduce((sum, item) => sum + amount(item), 0) : null;
    const actual = planSpending(plan, items);
    ctx.row('MealPlans', plan, actual?.plannedKurus === expected, 'MealPlanID', expected, actual?.plannedKurus, 'Planlanan kalem toplamı uyuşmuyor.');
    ctx.row('MealPlans', plan, actual?.netRecordedKurus === net, 'MealPlanID', net, actual?.netRecordedKurus, 'Net harcama toplamı uyuşmuyor.');
  }
  ctx.modelIssues(({ table, field, code }) => table === 'MealPlanItems' &&
    ['DiscountAmountKurus', 'UnitPriceAtPlanKurus', 'ActualAmountKurus', 'RefundAmountKurus', 'Quantity'].includes(field)
    && ['FIELD_TYPE', 'BUSINESS_RULE'].includes(code));
}

function checkAmounts(ctx) {
  ctx.modelIssues(({ table, field, code }) => {
    const type = crmSchema[table]?.fields[field]?.type;
    return code === 'FIELD_TYPE' && ['money', 'positiveInteger'].includes(type)
      || code === 'BUSINESS_RULE' && ['DiscountAmountKurus', 'ActualAmountKurus', 'ReserveKurus', 'PlanStatus'].includes(field);
  });
  ctx.expect('Brüt fiyatı aşan indirim', null, plannedItemAmount({ ...exampleItem, DiscountAmountKurus: 60001 }));
  ctx.expect('Bütçe aşımı geçerli davranış', -5000, planSpending(examplePlan, [exampleItem])?.remainingKurus);
}

function cancellationAndRefunds(ctx) {
  for (const row of ctx.safe.MealPlans) {
    const items = itemsFor(ctx, row);
    const valid = ['Saved', 'Completed'].includes(row.PlanStatus) && row.BudgetKurus > 0
      && items.some(({ ItemStatus }) => ItemStatus !== 'Voided');
    ctx.row('MealPlans', row, isValidMealPlan(row, items) === valid, 'PlanStatus', valid,
      isValidMealPlan(row, items), 'Plan geçerlilik ve Voided dışlama kuralı uyuşmuyor.');
  }
  const voided = { ...exampleItem, MealPlanItemID: 'FIX-VOID', ItemStatus: 'Voided' };
  ctx.expect('İptal dışlanır', null, planSpending({ ...examplePlan, PlanStatus: 'Cancelled' }, [exampleItem]));
  ctx.expect('Taslak dışlanır', null, planSpending({ ...examplePlan, PlanStatus: 'Draft' }, [exampleItem]));
  ctx.expect('Yalnız Voided plan geçersizdir', false, isValidMealPlan(examplePlan, [voided]));
  ctx.expect('Voided ve tek iade', 65000, planSpending(examplePlan, [voided, exampleItem])?.netRecordedKurus);
  ctx.expect('Saved ve Completed geçerlidir', [true, true], ['Saved', 'Completed'].map((PlanStatus) =>
    isValidMealPlan({ ...examplePlan, PlanStatus }, [exampleItem])));
}

function supportRelations(ctx) {
  for (const row of ctx.rows.Tickets.filter(Boolean)) {
    const customer = ctx.index.Customers.get(row.CustomerID);
    const plan = ctx.index.MealPlans.get(row.RelatedMealPlanID);
    const validLinks = customer && (row.RelatedMealPlanID === null || (isB2C(customer) && plan?.CustomerID === row.CustomerID))
      && (row.RelatedProductID === null || ctx.index.Products.has(row.RelatedProductID));
    const resolved = row.Status === 'Resolved';
    const validResolution = resolved ? has(row.ResolutionNotes) && epoch(row.ResolvedAt) >= epoch(row.CreatedAt)
      : ['Open', 'InProgress'].includes(row.Status) && row.ResolvedAt === null;
    ctx.row('Tickets', row, validLinks && validResolution, 'CustomerID / ResolvedAt',
      'Geçerli ilişkiler, durum ve çözüm bilgisi', row, 'Talep ilişkisi veya çözüm bilgisi uyuşmuyor.');
  }
  ctx.modelIssues(({ table }) => table === 'Tickets');
}

function campaignRelations(ctx) {
  ctx.modelIssues(({ table, code, field }) => (table === 'Campaigns' || table === 'CampaignEvents')
    && !(table === 'CampaignEvents' && field === 'EventDate' && code === 'CAMPAIGN_CONSENT'));
  for (const row of ctx.rows.CampaignEvents.filter(Boolean)) {
    const campaign = ctx.index.Campaigns.get(row.CampaignID);
    const expected = campaign?.EndDate < simulation.dataEnd ? 'Completed' : 'Active';
    ctx.row('CampaignEvents', row, campaign && (campaign.Status === expected || (!ctx.initialSnapshot && campaign.Status === 'Cancelled')),
      'CampaignID', `Olay tarihinde kapsamı geçerli kampanya (${expected})`, campaign?.Status,
      'Olay kampanya durumuyla uyumlu değil.');
    if (!ctx.initialSnapshot && campaign?.Status === 'Cancelled') {
      ctx.unverified('İptal zamanı saklanmadığından tarihsel kampanya kapsamı doğrulanamıyor.');
    }
  }
}

function firstPlan(ctx) {
  for (const plan of ctx.rows.MealPlans.filter(Boolean)) {
    const customer = ctx.index.Customers.get(plan.CustomerID);
    ctx.row('MealPlans', plan, customer && epoch(plan.CreatedAt) >= epoch(customer.CreatedAt)
      && plan.PlanDate >= customer.CreatedAt.slice(0, 10), 'PlanDate', 'Müşteri kaydından sonra',
    plan.CreatedAt, 'Plan müşteri kaydından önce oluşturulmuş.');
  }
  for (const customer of ctx.safe.Customers.filter(isB2C)) {
    const plans = ctx.plansByCustomer.get(customer.CustomerID) ?? [];
    const first = firstValidPlanDate(plans);
    ctx.row('Customers', customer, (first === null || first >= customer.CreatedAt.slice(0, 10))
      && customerActivity(customer.CustomerType, plans, simulation.dataEnd).activationPending === !plans.length,
    'CreatedAt', 'Kayıt sonrası ilk plan veya aktivasyon bekliyor', first, 'İlk geçerli plan ile aktivasyon durumu uyuşmuyor.');
  }
}

function duplicates(ctx) {
  const groups = [
    ['MealPlans', ctx.validPlans, (r) => keyOf(r.CustomerID, r.PlanDate)],
    ['BusinessPartners', ctx.rows.BusinessPartners.filter(Boolean), (r) => r.CustomerID],
    ['CampaignEvents', ctx.rows.CampaignEvents.filter(Boolean), (r) => keyOf(r.CampaignID, r.CustomerID, r.EventType)],
    ['PartnershipHistory', ctx.rows.PartnershipHistory.filter(Boolean), (r) => keyOf(r.PartnerID, epoch(r.EventDate), r.EventType)],
    ['Interactions', ctx.rows.Interactions.filter((r) => r?.InteractionType === 'Replan'), (r) => keyOf(r.RelatedMealPlanID, epoch(r.InteractionDate))],
  ];
  for (const [table, rows, key] of groups) {
    for (const repeated of groupBy(rows, key).values()) {
      for (const row of repeated) ctx.row(table, row, repeated.length === 1, 'Mantıksal anahtar', 'Tek kayıt', key(row), 'Aynı mantıksal kayıt yineleniyor.');
    }
  }
  ctx.modelIssues(({ code }) => ['DUPLICATE_DAILY_PLAN', 'DUPLICATE_PK'].includes(code));
  const recurring = [examplePlan, { ...examplePlan, MealPlanID: 'FIX-P2', PlanDate: '2027-07-02' }];
  ctx.expect('Farklı günlerde aynı müşterinin tekrarı', 100, repeatUsageRate(recurring, '2027-07-01', '2027-07-31'));
}

function determinism(ctx) {
  const first = generateSyntheticData(simulation.seed);
  const second = generateSyntheticData(simulation.seed);
  for (const table of tables) {
    const mismatch = first[table].findIndex((row, index) => !compare(row, second[table][index]));
    ctx.expect(`${table} kayıt adedi`, first[table].length, second[table].length);
    if (mismatch >= 0) {
      ctx.row(table, first[table][mismatch], false, 'Sıralı kayıt içeriği', first[table][mismatch], second[table][mismatch],
        'Aynı seed ile ilk farklı kayıt bulundu.');
    }
  }
  ctx.expect('KPI ve profil karşılaştırması', createDataProfile(first), createDataProfile(second));
  const metrics = (data) => {
    const valid = selectValidMealPlans(data);
    return [valid.length, activatedCustomerIds(valid, simulation.reportStart, simulation.reportEnd).length,
      repeatUsageRate(valid, simulation.reportStart, simulation.reportEnd)];
  };
  ctx.expect('Geçerli plan, aktivasyon ve tekrar kullanım KPI’ları', metrics(first), metrics(second));
}

function budget(ctx) {
  const actual = planSpending(examplePlan, [exampleItem]);
  ctx.expect('Planlanan kalem toplamı', 59000, actual?.plannedKurus);
  ctx.expect('700 TL brüt ve 50 TL iade', 65000, actual?.netRecordedKurus);
  ctx.expect('600 TL bütçe ve 20 TL rezerv', [-5000, 0], [actual?.remainingKurus, actual?.availableKurus]);
  ctx.expect('Eksik kayıtta tam bakiye', null, planSpending(examplePlan, [exampleItem, plannedExample])?.remainingKurus);
}

function replan(ctx) {
  ctx.modelIssues(({ table, rowIndex }) => table === 'Interactions' && ctx.rows.Interactions[rowIndex]?.InteractionType === 'Replan');
  let data = exampleData();
  for (let i = 1; i <= 3; i++) {
    const result = replanMeal(data, {
      mealPlanId: 'FIX-P', items: [{ ...exampleItem, UnitPriceAtPlanKurus: 30000 + i * 1000 }],
      budgetKurus: 60000 + i * 1000,
      interaction: {
        InteractionID: `FIX-R${i}`, InteractionDate: `2027-07-01T${12 + i}:00:00+03:00`, Channel: 'Web',
        Notes: 'Test', ReplanReason: 'Günlük bütçenin değişmesi.', AffectedMealType: 'Lunch',
      },
    });
    ctx.expect(`Yeniden planlama işlemi ${i}`, true, result.ok);
    if (!result.ok) return;
    data = result.data;
  }
  ctx.expect('Bir geçerli plan, üç ayrı olay, aynı kimlik', [1, 3, 'FIX-P'],
    [selectValidMealPlans(data).length, data.Interactions.length, data.MealPlans[0].MealPlanID]);
  ctx.expect('Önceki/yeni plan ve bütçe zinciri', [
    [59000, 61000, 60000, 61000], [61000, 63000, 61000, 62000], [63000, 65000, 62000, 63000],
  ], data.Interactions.map((row) => [row.PreviousAmountKurus, row.NewAmountKurus, row.PreviousBudgetKurus, row.NewBudgetKurus]));
  ctx.expect('Kayıtlı harcama ve iade korundu', [70000, 5000, exampleItem.RecordedAt],
    [data.MealPlanItems[0].ActualAmountKurus, data.MealPlanItems[0].RefundAmountKurus, data.MealPlanItems[0].RecordedAt]);
}

function b2b(ctx) {
  for (const row of ctx.rows.MealPlans.filter(Boolean)) {
    const type = ctx.index.Customers.get(row.CustomerID)?.CustomerType;
    ctx.row('MealPlans', row, isB2C({ CustomerType: type }), 'CustomerID', 'Student veya Traveler', type, 'İşletmeye plan ve günlük bütçe atanamaz.');
  }
  for (const row of ctx.rows.BusinessPartners.filter(Boolean)) {
    const type = ctx.index.Customers.get(row.CustomerID)?.CustomerType;
    ctx.row('BusinessPartners', row, type === 'Business', 'CustomerID', 'Business', type, 'İş ortağı Business müşterisine bağlı olmalıdır.');
  }
  const partners = groupBy(ctx.rows.BusinessPartners.filter(Boolean), ({ CustomerID }) => CustomerID);
  for (const row of ctx.rows.Customers.filter((record) => record?.CustomerType === 'Business')) {
    const total = partners.get(row.CustomerID)?.length ?? 0;
    ctx.row('Customers', row, total === 1, 'CustomerID', 'Bir iş ortağı', total, 'Business ilişkisi bire bir olmalıdır.');
  }
  for (const row of ctx.rows.PartnershipHistory.filter(Boolean)) {
    ctx.row('PartnershipHistory', row, ctx.index.BusinessPartners.has(row.PartnerID), 'PartnerID',
      'Geçerli iş ortağı', row.PartnerID, 'İş ortaklığı geçmişinin üst kaydı yok.');
  }
  ctx.expect('İşletmeye bireysel sadakat hesaplanmaz', null, customerActivity('Business', [examplePlan], simulation.dataEnd));
}

function financialLabels(ctx) {
  ctx.expect('Net kullanıcı harcaması dönüş değeri', ['plannedKurus', 'netRecordedKurus', 'complete', 'remainingKurus', 'availableKurus'],
    Object.keys(planSpending(examplePlan, [exampleItem])));
  if (!ctx.financialAudit?.surfaces?.length) {
    ctx.unverified('Finansal etiketlerin tarayıcıda görünürlüğü doğrulanamadı.');
    return;
  }
  for (const { name, text, required, campaignScenario } of ctx.financialAudit.surfaces) {
    ctx.expect(`${name} ölçüm etiketleri`, [], required.filter((label) => !text.includes(label)));
    const textToCheck = campaignScenario && text.includes(campaignScenarioNotice)
      ? text.replace(campaignNetLabel, '').replace(/(^|\n)Kârlı(?=\n|$)/g, '$1') : text;
    const misleading = textToCheck.match(/(?:^|[^\p{L}])(?:ciro\p{L}*|kâr\p{L}*|komisyon\p{L}*|net satış\p{L}*|şirket gelir\p{L}*)(?=$|[^\p{L}])/giu) ?? [];
    ctx.expect(`${name} gelir etiketi`, [], misleading);
  }
  for (const reason of ctx.financialAudit.missing ?? []) ctx.unverified(reason);
}

export function validateCampaignConsents(ctx) {
  const consents = groupBy(ctx.safe.Consents, (row) => row.CustomerID);
  const plans = groupBy(ctx.safe.MealPlans, (row) => row.CustomerID);
  const partnerByCustomer = new Map(ctx.safe.BusinessPartners.map(({ CustomerID, PartnerID }) => [CustomerID, PartnerID]));
  const partners = groupBy(ctx.safe.PartnershipHistory, ({ PartnerID }) => PartnerID);
  for (const row of ctx.rows.CampaignEvents.filter((r) => r?.EventType === 'Delivered')) {
    const campaign = ctx.index.Campaigns.get(row.CampaignID);
    const customer = ctx.index.Customers.get(row.CustomerID);
    const history = (consents.get(row.CustomerID) ?? []).filter((entry) => entry.Channel === campaign?.Channel
      && epoch(entry.UpdatedAt) <= epoch(row.EventDate)).sort(byTime('UpdatedAt'));
    const latest = history.at(-1)?.PermissionStatus ?? null;
    const actual = consentAt(consents.get(row.CustomerID) ?? [], campaign?.Channel, row.EventDate);
    const typeMatches = campaign && customer && (campaign.TargetCustomerType === customer.CustomerType
      || campaign.TargetCustomerType === 'B2C' && isB2C(customer));
    const segment = typeMatches && campaignSegmentAt(campaign, customer, row.EventDate,
      ctx.plansByCustomer.get(row.CustomerID) ?? [], plans.get(row.CustomerID) ?? [],
      partners.get(partnerByCustomer.get(row.CustomerID)) ?? []);
    if (segment === null) ctx.unverified('Gönderim anındaki hedef segment doğrulanamıyor.');
    ctx.row('CampaignEvents', row, (segment === true || segment === null) && ['Enabled', 'Archived'].includes(customer.Status)
      && latest === 'Granted' && actual === latest && (!ctx.initialSnapshot || customer.Status === 'Enabled'),
    'EventDate', 'Gönderimde Granted ve uygun müşteri', { permission: actual, account: customer?.Status }, 'Teslim için uygun izin yok.');
  }
  ctx.modelIssues(({ code }) => ['CONSENT_CONFLICT', 'CAMPAIGN_CONSENT', 'UNKNOWN_ARCHIVE_TIME'].includes(code));
  const base = { Channel: 'Email', UpdatedAt: '2027-07-01T10:00:00+03:00', PermissionStatus: 'Granted' };
  const denied = { ...base, UpdatedAt: '2027-07-02T10:00:00+03:00', PermissionStatus: 'Denied' };
  ctx.expect('Tam gönderim anında verilen izin', 'Granted', consentAt([base], 'Email', base.UpdatedAt));
  ctx.expect('Sonradan verilen izin geçmişe uygulanmaz', null, consentAt([base], 'Email', '2027-07-01T09:00:00+03:00'));
  ctx.expect('Geri çekilen izin', 'Denied', consentAt([base, denied], 'Email', denied.UpdatedAt));
  ctx.expect('Eksik kanal izni', null, consentAt([base], 'Push', denied.UpdatedAt));
  const archived = exampleData();
  archived.Customers[0].Status = 'Archived';
  archived.Consents = [{ ...base, ConsentID: 'FIX-CN', CustomerID: 'FIX-C' }];
  archived.Campaigns = [{
    CampaignID: 'FIX-CP', CampaignName: 'Test', TargetCustomerType: 'Student', TargetSegment: 'All',
    StartDate: '2027-07-01', EndDate: '2027-07-31', Channel: 'Email', BudgetKurus: 0, Status: 'Completed',
  }];
  archived.CampaignEvents = [{
    EventID: 'FIX-CE', CampaignID: 'FIX-CP', CustomerID: 'FIX-C', EventDate: '2027-07-02T09:00:00+03:00', EventType: 'Delivered',
  }];
  ctx.expect('Başlangıçta arşivli hesaba teslim reddedilir', true, ctx.validate(archived).errors.some(({ code }) => code === 'CAMPAIGN_CONSENT'));
}

export function validateCustomerSegments(ctx) {
  const plans = (...days) => days.map((PlanDate) => ({ PlanDate }));
  const ref = '2027-10-31';
  for (const [type, inside, outside] of [['Student', '2027-10-02', '2027-10-01'], ['Traveler', '2027-07-04', '2027-07-03']]) {
    ctx.expect(`${type} pencere başlangıcı`, true, customerActivity(type, plans(inside), ref).active);
    ctx.expect(`${type} pencere dışı`, true, customerActivity(type, plans(outside), ref).atRisk);
  }
  ctx.expect('Öğrenci beş farklı gün', true, customerActivity('Student', plans('2027-10-02', '2027-10-03', '2027-10-04', '2027-10-05', ref), ref).loyal);
  ctx.expect('Tekrarlanan öğrenci günü', false, customerActivity('Student', plans('2027-10-02', '2027-10-03', '2027-10-04', ref, ref), ref).loyal);
  ctx.expect('Gezgin üç farklı gün', true, customerActivity('Traveler', plans('2027-07-04', '2027-08-01', ref), ref).repeat);
  ctx.expect('Tekrarlanan gezgin günü', false, customerActivity('Traveler', plans('2027-07-04', ref, ref), ref).repeat);
  const event = (day, EventType, RelationshipStage, hour = '10') => ({ EventDate: `${day}T${hour}:00:00+03:00`, EventType, RelationshipStage });
  const listed = [event('2027-07-31', 'FreeListing', 'Listed'), event('2027-07-31', 'MenuVerified', 'Listed', '11')];
  ctx.expect('B2B 59 gün aktif', true, partnerActivity([...listed, event('2027-09-02', 'PriceUpdated', 'Listed')], ref).active);
  ctx.expect('B2B 60 gün risk', true, partnerActivity([...listed, event('2027-09-01', 'PriceUpdated', 'Listed')], ref).atRisk);
  const continuous = [...listed, event('2027-09-15', 'PriceUpdated', 'Listed'), event('2027-10-15', 'MeaningfulContact', 'Listed')];
  ctx.expect('Üç takvim ayı kesintisiz', true, partnerActivity(continuous, ref).sustained);
  const interrupted = [...continuous, event('2027-10-16', 'Suspended', 'Suspended'),
    event('2027-10-17', 'Reactivated', 'Listed'), event('2027-10-17', 'MenuVerified', 'Listed', '11')];
  ctx.expect('Askıya alma aktifliği keser', [false, true], [
    partnerActivity(interrupted, '2027-10-16').active, partnerActivity(interrupted, ref).active,
  ]);
  ctx.expect('Yeniden açılış sürekliliği sıfırlar', false, partnerActivity(interrupted, ref).sustained);
  ctx.expect('Potansiyel işletme riskli listeleme değildir', false, partnerActivity([event('2027-07-01', 'Prospect', 'Potential')], ref).atRisk);
  ctx.expect('Tarihsel plan durumu belirsiz', 'unknown', planHistoryAt({ ...examplePlan, UpdatedAt: '2027-07-02T12:00:00+03:00' }, '2027-07-01').state);
  ctx.expect('Geçmiş Open/InProgress belirsiz', 'unknown', ticketStateAt({
    CreatedAt: '2027-07-01T09:00:00+03:00', ResolvedAt: null, Status: 'Open',
  }, '2027-07-15', ref));
  const histories = groupBy(ctx.safe.PartnershipHistory, ({ PartnerID }) => PartnerID);
  const qualifying = new Set(['MenuVerified', 'PriceUpdated', 'MeaningfulContact']);
  for (const partner of ctx.safe.BusinessPartners) {
    const records = (histories.get(partner.PartnerID) ?? []).filter(({ EventDate }) => EventDate.slice(0, 10) <= ref).sort(byTime('EventDate'));
    const stage = records.at(-1)?.RelationshipStage ?? null;
    const start = records.findLastIndex(({ EventType }) => ['FreeListing', 'Reactivated'].includes(EventType));
    const touchDays = start < 0 ? [] : records.slice(start + 1).filter(({ EventType }) => qualifying.has(EventType))
      .map(({ EventDate }) => EventDate.slice(0, 10));
    const active = stage === 'Listed' && touchDays.some((day) => dayDistance(day, ref) < 60);
    const searchStart = Date.parse('2027-07-31');
    const searchEnd = Date.parse(ref);
    const sustained = active && Array.from({ length: (searchEnd - searchStart) / 86400000 + 1 }, (_, day) =>
      touchDays.some((touch) => {
        const distance = (searchStart + day * 86400000 - Date.parse(touch)) / 86400000;
        return distance >= 0 && distance < 60;
      })).every(Boolean);
    const actual = partnerActivity(records, ref);
    ctx.row('BusinessPartners', partner, compare([stage, active, sustained], [actual.stage, actual.active, actual.sustained]),
      'PartnerID', [stage, active, sustained], [actual.stage, actual.active, actual.sustained], 'Tarihli temaslar ile işletme aktifliği uyuşmuyor.');
  }
  for (const row of ctx.safe.Customers.filter(isB2C)) {
    const history = ctx.plansByCustomer.get(row.CustomerID) ?? [];
    const window = row.CustomerType === 'Student' ? 30 : 120;
    const days = new Set(history.filter(({ PlanDate }) => PlanDate <= ref && dayDistance(PlanDate, ref) < window).map(({ PlanDate }) => PlanDate)).size;
    const expected = [days > 0, row.CustomerType === 'Student' && days >= 5, row.CustomerType === 'Traveler' && days >= 3];
    const { active, loyal, repeat } = customerActivity(row.CustomerType, history, ref);
    ctx.row('Customers', row, compare(expected, [active, loyal, repeat]), 'CustomerType', expected, [active, loyal, repeat],
      'Aktiflik veya sadakat farklı gün sayısıyla eşleşmiyor.');
  }
}

function missingSpending(ctx) {
  for (const row of ctx.safe.MealPlans) {
    const items = itemsFor(ctx, row).filter(({ ItemStatus }) => ItemStatus !== 'Voided');
    const expected = items.length > 0 && items.every((item) => item.ItemStatus === 'Recorded'
      && item.ActualAmountKurus !== null && item.RecordedAt !== null);
    ctx.row('MealPlans', row, row.SpendingRecordComplete === expected && spendingRecordComplete(items) === expected,
      'SpendingRecordComplete', expected, row.SpendingRecordComplete, 'Plan harcama tamlığı kalemlerle eşleşmiyor.');
  }
  ctx.modelIssues(({ field, code }) => field === 'SpendingRecordComplete' || field === 'ActualAmountKurus' && code === 'BUSINESS_RULE');
  ctx.expect('Planlanan tutar gerçekleşen sayılmaz', null, planSpending(examplePlan, [plannedExample])?.netRecordedKurus);
  ctx.expect('Açık sıfır harcama', 0, planSpending(examplePlan, [{ ...exampleItem, ActualAmountKurus: 0, RefundAmountKurus: 0 }])?.netRecordedKurus);
  ctx.expect('Kısmi kayıtta tam bakiye', null, planSpending(examplePlan, [exampleItem, plannedExample])?.remainingKurus);
  ctx.expect('Sıfır paydada bütçe uyumu', null, budgetComplianceRate([examplePlan], new Map([['FIX-P', [plannedExample]]])));
}

export const qualityChecks = [
  ['Birincil anahtar benzersizliği', tables, validatePrimaryKeys],
  ['Eksik zorunlu alan', tables, validateRequiredFields],
  ['Yabancı anahtar tutarlılığı', [...new Set(crmRelationships.map(({ childTable }) => childTable))], validateForeignKeys],
  ['Geçersiz tarih ve kronoloji', tables, validateDateConsistency],
  ['Kalem ve toplam tutarlılığı', ['MealPlans', 'MealPlanItems'], validateMealPlanTotals],
  ['Geçersiz miktar ve fiyat', ['Products', 'MealPlans', 'MealPlanItems', 'Interactions', 'Campaigns'], checkAmounts],
  ['İptal ve iade etkisi', ['MealPlans', 'MealPlanItems'], cancellationAndRefunds],
  ['Destek müşteri ilişkisi', ['Tickets'], supportRelations],
  ['Kampanya ilişkileri', ['Campaigns', 'CampaignEvents'], campaignRelations],
  ['Müşteri kayıt tarihi ve ilk plan', ['Customers', 'MealPlans'], firstPlan],
  ['Mükerrer müşteri ve işlem', ['Customers', 'MealPlans', 'BusinessPartners', 'PartnershipHistory', 'CampaignEvents', 'Interactions'], duplicates],
  ['Deterministik üretim', tables, determinism],
  ['Bütçe hesaplama doğruluğu', ['MealPlans', 'MealPlanItems'], budget],
  ['Dinamik yeniden planlama', ['Interactions', 'MealPlans', 'MealPlanItems'], replan],
  ['B2B ve B2C ayrımı', ['Customers', 'BusinessPartners', 'PartnershipHistory', 'MealPlans'], b2b],
  ['Harcama ve şirket geliri ayrımı', ['MealPlans', 'MealPlanItems', 'Campaigns'], financialLabels],
  ['İletişim izinleri', ['Consents', 'CampaignEvents'], validateCampaignConsents],
  ['Aktiflik ve sadakat', ['Customers', 'MealPlans', 'PartnershipHistory', 'Tickets'], validateCustomerSegments],
  ['Eksik gerçekleşen harcama', ['MealPlans', 'MealPlanItems'], missingSpending],
];
