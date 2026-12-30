import { campaignSegmentAt } from '../domain/campaignEligibility.js';
import { acquisitionChannels, b2cCustomerTypes, businessCustomerType, validPlanStatuses } from '../domain/businessRules.js';
import { dateOf, epoch, inPeriod, isCrmDate, isCrmTime } from '../domain/crmDates.js';
import {
  consentAt, groupBy, isConsistentItemSpending, isMoney, isValidMealPlan,
  plannedItemAmount, selectValidMealPlans, spendingRecordComplete, ticketResolutionHours,
} from '../domain/crmMetrics.js';
import { simulation } from '../domain/simulation.js';
import { createEmptyCrmData, crmRelationships, crmSchema, partnerStages } from './schema.js';

const tableEntries = Object.entries(crmSchema);
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const inSimulation = (day) => inPeriod(day, simulation.dataStart, simulation.dataEnd);
const byTime = (field) => (left, right) => epoch(left[field]) - epoch(right[field]);
const keyFor = (...values) => JSON.stringify(values);
const replanFields = [
  'ReplanReason', 'AffectedMealType', 'PreviousAmountKurus', 'NewAmountKurus', 'PreviousBudgetKurus', 'NewBudgetKurus',
];
const transitionFrom = {
  Prospect: [null], FirstContact: ['Potential'], FreeListing: ['Contacted'], Suspended: ['Listed'],
  Reactivated: ['Suspended'], MenuVerified: ['Listed'], PriceUpdated: ['Listed'], MeaningfulContact: ['Listed'],
};

const typeChecks = {
  text: (value) => typeof value === 'string' && value.trim() !== '',
  money: isMoney,
  positiveInteger: (value) => Number.isSafeInteger(value) && value > 0,
  date: (value) => isCrmDate(value) && inSimulation(value),
  time: (value) => isCrmTime(value) && inSimulation(dateOf(value)),
  boolean: (value) => typeof value === 'boolean',
  enum: (value, rule) => rule.values.includes(value),
};

const typeMessages = {
  text: 'Boş olmayan metin gerekir.',
  money: 'Negatif olmayan tam kuruş gerekir.',
  positiveInteger: 'Pozitif tam sayı gerekir.',
  date: 'Simülasyon döneminde geçerli bir YYYY-MM-DD tarihi gerekir.',
  time: 'Simülasyon döneminde geçerli bir ISO 8601 +03:00 zaman damgası gerekir.',
  boolean: 'true veya false gerekir.',
  enum: 'Onaylanmış kodlardan biri gerekir.',
};

function addRowIssues(table, rows, schema, issue) {
  const ids = new Map();
  rows.forEach((row, index) => {
    if (!isObject(row)) {
      issue(table, index, null, 'TYPE', 'Satır bir kayıt nesnesi olmalıdır.');
      return;
    }
    for (const key of Object.keys(row)) {
      if (!Object.hasOwn(schema.fields, key)) issue(table, index, key, 'UNKNOWN_FIELD', 'Alan onaylı şemada yok.');
    }
    for (const [key, rule] of Object.entries(schema.fields)) {
      const value = row[key];
      if (!Object.hasOwn(row, key) || value === undefined || (value === null && !rule.nullable)) {
        issue(table, index, key, 'REQUIRED', 'Zorunlu alan eksik. İsteğe bağlı değerler açıkça null olmalıdır.');
      } else if (value !== null && !typeChecks[rule.type](value, rule)) {
        issue(table, index, key, 'FIELD_TYPE', typeMessages[rule.type]);
      }
    }
    const id = row[schema.primaryKey];
    if (typeChecks.text(id)) {
      if (!ids.has(id)) ids.set(id, []);
      ids.get(id).push(index);
    }
  });
  for (const indexes of ids.values()) {
    if (indexes.length < 2) continue;
    for (const index of indexes) issue(table, index, schema.primaryKey, 'DUPLICATE_PK', 'Birincil anahtar benzersiz olmalıdır.');
  }
}

function buildLookups(rows, invalid) {
  return Object.fromEntries(tableEntries.map(([table, schema]) => [
    table,
    new Map(rows[table].flatMap((row, index) => invalid[table].has(index) ? [] : [[row[schema.primaryKey], index]])),
  ]));
}

function checkForeignKeys(rows, lookups, invalid, issue) {
  for (const { childTable, childField, parentTable, parentField } of crmRelationships) {
    rows[childTable].forEach((row, index) => {
      if (invalid[childTable].has(index)) return;
      const id = row[childField];
      if (id !== null && !lookups[parentTable].has(id)) {
        issue(childTable, index, childField, 'FOREIGN_KEY', `${parentTable}.${parentField} için geçerli üst kayıt bulunamadı.`);
      }
    });
  }
}

function checkBusinessRules(rows, invalid, issue, warn, initialSnapshot) {
  const accepted = (table) => rows[table].flatMap((row, index) => invalid[table].has(index) ? [] : [{ row, index }]);
  const ensure = (table, index, field, condition, message) => {
    if (!condition) issue(table, index, field, 'BUSINESS_RULE', message);
  };
  const check = (table, callback) => {
    for (const { row, index } of accepted(table)) callback(row,
      (field, condition, message) => ensure(table, index, field, condition, message), index);
  };
  const byId = (table) => new Map(accepted(table).map(({ row }) => [row[crmSchema[table].primaryKey], row]));
  const customers = byId('Customers');
  const plans = byId('MealPlans');

  check('Customers', (row, require) => {
    const group = row.CustomerType === businessCustomerType ? 'B2B' : 'B2C';
    require('AcquisitionChannel', acquisitionChannels[group].includes(row.AcquisitionChannel), 'Kazanım kanalı müşteri türüne uygun olmalıdır.');
  });

  const partnerGroups = groupBy(accepted('BusinessPartners'), ({ row }) => row.CustomerID);
  check('BusinessPartners', (row, require) => {
    const customer = customers.get(row.CustomerID);
    require('CustomerID', customer.CustomerType === businessCustomerType && partnerGroups.get(row.CustomerID).length === 1,
      'İş ortağı yalnızca tek bir Business müşterisine bire bir bağlanabilir.');
    require('City', customer.City === row.City, 'İş ortağı ve müşteri şehri eşleşmelidir.');
  });
  const linkedBusinessCustomers = new Set(accepted('BusinessPartners').map(({ row }) => row.CustomerID));
  check('Customers', (row, require) => {
    require('CustomerID', row.CustomerType !== businessCustomerType || linkedBusinessCustomers.has(row.CustomerID),
      'Business müşterisine bir geçerli iş ortağı bağlanmalıdır.');
  });
  const partners = byId('BusinessPartners');

  check('MealPlanItems', (row, require) => {
    const plan = plans.get(row.MealPlanID);
    require('CustomItemName', row.ProductID !== null || row.CustomItemName !== null, 'Manuel kalemde yemek adı zorunludur.');
    require('DiscountAmountKurus', plannedItemAmount(row) !== null, 'İndirim kalemin brüt tutarını aşamaz ve tutar güvenli aralıkta olmalıdır.');
    require('ActualAmountKurus', isConsistentItemSpending(row), 'Harcama, kayıt zamanı ve iade kalem durumuyla uyumlu olmalıdır.');
    if (row.RecordedAt !== null) require('RecordedAt', epoch(row.RecordedAt) >= epoch(plan.CreatedAt)
      && (!initialSnapshot || dateOf(row.RecordedAt) === plan.PlanDate), 'Harcama plan oluşturulduktan sonra kaydedilmelidir. Başlangıç verisinde aynı plan gününde olmalıdır.');
  });

  const itemsByPlan = groupBy(accepted('MealPlanItems').map(({ row }) => row), (row) => row.MealPlanID);
  check('MealPlans', (row, require) => {
    const customer = customers.get(row.CustomerID);
    const items = itemsByPlan.get(row.MealPlanID) ?? [];
    require('CustomerID', b2cCustomerTypes.includes(customer.CustomerType), 'Yemek planı yalnızca bireysel müşteriye bağlanabilir.');
    require('CreatedAt', epoch(customer.CreatedAt) <= epoch(row.CreatedAt) && dateOf(customer.CreatedAt) <= row.PlanDate
      && epoch(row.CreatedAt) <= epoch(row.UpdatedAt), 'Müşteri, plan ve güncelleme tarihleri kronolojik olmalıdır.');
    if (initialSnapshot) require('PlanDate', dateOf(row.CreatedAt) === row.PlanDate && dateOf(row.UpdatedAt) === row.PlanDate,
      'Başlangıç planı ve güncellemeleri PlanDate gününde olmalıdır.');
    require('ReserveKurus', row.ReserveKurus <= row.BudgetKurus, 'Rezerv günlük bütçeyi aşamaz.');
    require('SpendingRecordComplete', row.SpendingRecordComplete === spendingRecordComplete(items), 'Harcama tamlık bilgisi kalemlerle eşleşmiyor.');
    if (validPlanStatuses.includes(row.PlanStatus)) require('PlanStatus', isValidMealPlan(row, items),
      'Kaydedilmiş veya tamamlanmış plan için pozitif bütçe ve geçerli kalem gerekir.');
  });
  const daily = groupBy(accepted('MealPlans').filter(({ row }) => isValidMealPlan(row, itemsByPlan.get(row.MealPlanID) ?? [])),
    ({ row }) => keyFor(row.CustomerID, row.PlanDate));
  for (const entries of daily.values()) {
    if (entries.length > 1) for (const { index } of entries) issue('MealPlans', index, 'PlanDate', 'DUPLICATE_DAILY_PLAN',
      'Aynı müşteri ve gün için yalnızca bir geçerli plan olabilir.');
  }

  check('Interactions', (row, require) => {
    const customer = customers.get(row.CustomerID);
    const plan = plans.get(row.RelatedMealPlanID);
    require('InteractionDate', epoch(row.InteractionDate) >= epoch(customer.CreatedAt) &&
      (!plan || epoch(row.InteractionDate) >= epoch(plan.CreatedAt)), 'Etkileşim kayıt ve plan oluşturma zamanından önce olamaz.');
    require('RelatedMealPlanID', !plan || plan.CustomerID === row.CustomerID, 'İlişkili plan aynı müşteriye ait olmalıdır.');
    if (row.InteractionType === 'Replan') {
      require('RelatedMealPlanID', Boolean(plan) && b2cCustomerTypes.includes(customer.CustomerType), 'Yeniden planlama için bireysel müşterinin planı zorunludur.');
      for (const field of ['ReplanReason', 'PreviousAmountKurus', 'NewAmountKurus']) {
        require(field, row[field] !== null, 'Yeniden planlama alanı zorunludur.');
      }
      require('PreviousBudgetKurus', (row.PreviousBudgetKurus === null) === (row.NewBudgetKurus === null)
        && (row.ReplanReason !== 'Günlük bütçenin değişmesi.' || row.PreviousBudgetKurus !== null),
      'Bütçe değişiminde önceki ve yeni bütçe birlikte kaydedilmelidir.');
      if (plan) require('InteractionDate', epoch(row.InteractionDate) <= epoch(plan.UpdatedAt)
        && (!initialSnapshot || dateOf(row.InteractionDate) === plan.PlanDate), 'Yeniden planlama zamanı planın güncelleme aralığı içinde olmalıdır.');
    } else {
      for (const field of replanFields) require(field, row[field] === null, 'Bu alan yalnızca yeniden planlama olayında kullanılabilir.');
    }
    if (row.InteractionType === 'BusinessContact') require('CustomerID', customer.CustomerType === businessCustomerType,
      'İşletme iletişimi yalnızca Business müşterisine bağlanabilir.');
  });
  checkReplanHistory(accepted('Interactions'), plans, itemsByPlan, ensure);

  check('Tickets', (row, require) => {
    const customer = customers.get(row.CustomerID);
    const plan = plans.get(row.RelatedMealPlanID);
    require('CreatedAt', epoch(row.CreatedAt) >= epoch(customer.CreatedAt) &&
      (!plan || epoch(row.CreatedAt) >= epoch(plan.CreatedAt)), 'Talep müşteri veya ilişkili plan oluşturulmadan açılamaz.');
    require('RelatedMealPlanID', !plan || (customer.CustomerType !== businessCustomerType && plan.CustomerID === row.CustomerID),
      'Talep planı aynı bireysel müşteriye ait olmalıdır.');
    if (row.Status === 'Resolved') {
      require('ResolvedAt', ticketResolutionHours(row) !== null, 'Çözüm zamanı talep oluşturma zamanına eşit veya daha sonra olmalıdır.');
      require('ResolutionNotes', row.ResolutionNotes !== null, 'Çözülen talep için çözüm notu zorunludur.');
    } else {
      require('ResolvedAt', row.ResolvedAt === null, 'Açık veya işlemdeki talepte çözüm zamanı bulunamaz.');
    }
  });

  check('Campaigns', (row, require) => {
    require('EndDate', row.StartDate <= row.EndDate, 'Kampanya bitişi başlangıçtan önce olamaz.');
    const allowed = row.TargetCustomerType === businessCustomerType ? ['All', 'Potential', 'Listed', 'AtRisk']
      : ['All', 'ActivationPending', 'Existing', 'AtRisk'];
    require('TargetSegment', allowed.includes(row.TargetSegment), 'Kampanya segmenti müşteri türüne uygun olmalıdır.');
    if (initialSnapshot && row.Status !== 'Cancelled') {
      const date = simulation.dataEnd;
      const status = date < row.StartDate ? 'Planned' : date > row.EndDate ? 'Completed' : 'Active';
      require('Status', row.Status === status, 'Başlangıç kampanya durumu simülasyon sonuna göre belirlenir.');
    }
  });

  check('Consents', (row, require) => {
    require('UpdatedAt', epoch(row.UpdatedAt) >= epoch(customers.get(row.CustomerID).CreatedAt), 'İzin müşteri kaydından önce olamaz.');
  });
  const consentGroups = groupBy(accepted('Consents'), ({ row }) => keyFor(row.CustomerID, row.Channel, epoch(row.UpdatedAt)));
  for (const entries of consentGroups.values()) {
    if (new Set(entries.map(({ row }) => row.PermissionStatus)).size > 1) {
      for (const { index } of entries) issue('Consents', index, 'UpdatedAt', 'CONSENT_CONFLICT', 'Aynı anda çelişkili kanal izinleri kayıtlı.');
    }
  }

  const histories = groupBy(accepted('PartnershipHistory'), ({ row }) => row.PartnerID);
  for (const [partnerId, entries] of histories) {
    const partner = partners.get(partnerId);
    if (!partner) continue;
    let stage = null;
    const seen = new Set();
    for (const { row, index } of entries.sort((a, b) => byTime('EventDate')(a.row, b.row))) {
      const eventKey = keyFor(epoch(row.EventDate), row.EventType);
      const valid = !seen.has(eventKey) && transitionFrom[row.EventType].includes(stage)
        && row.RelationshipStage === partnerStages[row.EventType]
        && epoch(row.EventDate) >= epoch(customers.get(partner.CustomerID).CreatedAt);
      ensure('PartnershipHistory', index, 'RelationshipStage', valid,
        'İş ortaklığı olayı tarih, tekrar ve ilişki aşaması sırasına uymalıdır.');
      if (valid) stage = row.RelationshipStage;
      seen.add(eventKey);
    }
  }

  checkCampaignEvents({
    accepted, byId, itemsByPlan, customers, ensure, issue, warn, initialSnapshot,
  });
}

function checkReplanHistory(interactions, plans, itemsByPlan, ensure) {
  const history = groupBy(interactions.filter(({ row }) => row.InteractionType === 'Replan'), ({ row }) => row.RelatedMealPlanID);
  for (const [planId, entries] of history) {
    entries.sort((a, b) => byTime('InteractionDate')(a.row, b.row));
    let previous = null;
    let latestBudget = null;
    for (const { row, index } of entries) {
      ensure('Interactions', index, 'PreviousAmountKurus', !previous || (
        row.PreviousAmountKurus === previous.NewAmountKurus && epoch(row.InteractionDate) > epoch(previous.InteractionDate)),
      'Yeniden planlama olayları sıralı olmalı ve önceki/yeni plan tutarları birbirini izlemelidir.');
      if (row.PreviousBudgetKurus !== null) {
        ensure('Interactions', index, 'PreviousBudgetKurus', latestBudget === null || row.PreviousBudgetKurus === latestBudget,
          'Önceki bütçe son yeniden planlama bütçesiyle eşleşmelidir.');
        latestBudget = row.NewBudgetKurus;
      }
      previous = row;
    }
    const plan = plans.get(planId);
    if (!plan) continue;
    const { row, index } = entries.at(-1);
    const currentTotal = (itemsByPlan.get(planId) ?? []).filter(({ ItemStatus }) => ItemStatus !== 'Voided')
      .reduce((total, item) => total + plannedItemAmount(item), 0);
    ensure('Interactions', index, 'NewAmountKurus', row.NewAmountKurus === currentTotal,
      'Son yeniden planlama tutarı güncel plan kalemleriyle eşleşmelidir.');
    ensure('Interactions', index, 'NewBudgetKurus', latestBudget === null || latestBudget === plan.BudgetKurus,
      'Son yeniden planlama bütçesi güncel bütçeyle eşleşmelidir.');
  }
}

function checkCampaignEvents({ accepted, byId, itemsByPlan, customers, ensure, issue, warn, initialSnapshot }) {
  const uniqueEvents = groupBy(accepted('CampaignEvents'), ({ row }) => keyFor(row.CampaignID, row.CustomerID, row.EventType));
  const campaigns = byId('Campaigns');
  const consents = groupBy(accepted('Consents').map(({ row }) => row), (row) => row.CustomerID);
  const allPlans = accepted('MealPlans').map(({ row }) => row);
  const validPlans = selectValidMealPlans({
    Customers: [...customers.values()],
    MealPlans: allPlans,
    MealPlanItems: [...itemsByPlan.values()].flat(),
  });
  const plansByCustomer = groupBy(validPlans, (row) => row.CustomerID);
  const allPlansByCustomer = groupBy(allPlans, (row) => row.CustomerID);
  const partnerByCustomer = new Map(accepted('BusinessPartners').map(({ row }) => [row.CustomerID, row.PartnerID]));
  const history = groupBy(accepted('PartnershipHistory').map(({ row }) => row), (row) => row.PartnerID);
  const eventIsValid = (row, index) => {
    const campaign = campaigns.get(row.CampaignID);
    const customer = customers.get(row.CustomerID);
    const day = dateOf(row.EventDate);
    const noDuplicate = uniqueEvents.get(keyFor(row.CampaignID, row.CustomerID, row.EventType)).length === 1;
    const typeMatches = campaign?.TargetCustomerType === customer.CustomerType
      || (campaign?.TargetCustomerType === 'B2C' && b2cCustomerTypes.includes(customer.CustomerType));
    const valid = Boolean(campaign) && (!initialSnapshot || campaign.Status !== 'Cancelled') && noDuplicate && typeMatches && inPeriod(day, campaign.StartDate, campaign.EndDate)
      && epoch(row.EventDate) >= epoch(customer.CreatedAt);
    ensure('CampaignEvents', index, 'EventDate', valid, 'Kampanya olayı benzersiz olmalı ve hedef tür, kayıt tarihi ve kampanya dönemiyle uyuşmalıdır.');
    return valid;
  };
  const deliveries = new Map();
  const uncertain = new Set();
  for (const { row, index } of accepted('CampaignEvents')) {
    if (row.EventType !== 'Delivered' || !eventIsValid(row, index)) continue;
    const campaign = campaigns.get(row.CampaignID);
    const customer = customers.get(row.CustomerID);
    const permission = consentAt(consents.get(row.CustomerID) ?? [], campaign.Channel, row.EventDate);
    const allowed = permission === 'Granted' && (!initialSnapshot || customer.Status === 'Enabled');
    if (!allowed) issue('CampaignEvents', index, 'EventDate', 'CAMPAIGN_CONSENT',
      'Teslim için gönderim anında geçerli Granted kanal izni ve uygun hesap gerekir.');
    const unknownCancellation = !initialSnapshot && campaign.Status === 'Cancelled';
    if (unknownCancellation) warn('CampaignEvents', index, 'CampaignID', 'UNKNOWN_CANCEL_TIME',
      'Kampanya iptal zamanı gönderim tarihinde doğrulanamıyor.');
    if (!initialSnapshot && customer.Status === 'Archived') {
      warn('CampaignEvents', index, 'CustomerID', 'UNKNOWN_ARCHIVE_TIME', 'Gönderim anındaki arşiv durumu doğrulanamıyor.');
    }
    const segment = campaignSegmentAt(campaign, customer, row.EventDate, plansByCustomer.get(row.CustomerID) ?? [],
      allPlansByCustomer.get(row.CustomerID) ?? [], history.get(partnerByCustomer.get(row.CustomerID)) ?? []);
    if (segment === null) {
      warn('CampaignEvents', index, 'EventDate', 'UNKNOWN_HISTORICAL_SEGMENT', 'Gönderim anındaki plan durumu doğrulanamadığı için hedef segment belirsiz.');
    } else {
      ensure('CampaignEvents', index, 'EventDate', segment, 'Müşteri gönderim anındaki hedef segmente uygun değildir.');
    }
    const key = keyFor(row.CampaignID, row.CustomerID);
    if (allowed && segment === true && (initialSnapshot || customer.Status !== 'Archived') && !unknownCancellation) {
      deliveries.set(key, epoch(row.EventDate));
    } else if (allowed && segment !== false) {
      deliveries.set(key, epoch(row.EventDate));
      uncertain.add(key);
    }
  }
  for (const { row, index } of accepted('CampaignEvents')) {
    if (row.EventType === 'Delivered' || !eventIsValid(row, index)) continue;
    const key = keyFor(row.CampaignID, row.CustomerID);
    const delivery = deliveries.get(key);
    if (uncertain.has(key) && epoch(row.EventDate) > delivery) {
      warn('CampaignEvents', index, 'EventDate', 'UNKNOWN_DELIVERY', 'İlgili teslimin tarihsel uygunluğu doğrulanamıyor.');
    }
    ensure('CampaignEvents', index, 'EventDate', delivery !== undefined && epoch(row.EventDate) > delivery,
      'Açılma veya tıklama geçerli bir teslimden sonra gerçekleşmelidir.');
  }
}


export function validateCrmData(data, { initialSnapshot = false } = {}) {
  const rows = createEmptyCrmData();
  const invalid = Object.fromEntries(tableEntries.map(([table]) => [table, new Set()]));
  const errors = [];
  const warnings = [];
  const makeIssue = (table, rowIndex, field, code, message) => ({
    table, rowIndex, id: rowIndex === null ? null : rows[table][rowIndex]?.[crmSchema[table].primaryKey] ?? null,
    field, code, message,
  });
  const issue = (table, index, field, code, message) => {
    if (index !== null) invalid[table].add(index);
    errors.push(makeIssue(table, index, field, code, message));
  };
  const warn = (table, index, field, code, message) => {
    warnings.push(makeIssue(table, index, field, code, message));
  };

  for (const key of Object.keys(data ?? {})) {
    if (!Object.hasOwn(crmSchema, key)) issue(key, null, null, 'UNKNOWN_TABLE', 'Tablo onaylı şemada yok.');
  }
  for (const [table, schema] of tableEntries) {
    if (!Array.isArray(data?.[table])) {
      issue(table, null, null, 'TABLE_TYPE', 'Tablo bir kayıt dizisi olmalıdır.');
      continue;
    }
    rows[table] = data[table];
    addRowIssues(table, rows[table], schema, issue);
  }

  function closeInvalidRelationships() {
    let count;
    do {
      count = errors.length;
      checkForeignKeys(rows, buildLookups(rows, invalid), invalid, issue);
    } while (count !== errors.length);
  }
  closeInvalidRelationships();
  checkBusinessRules(rows, invalid, issue, warn, initialSnapshot);
  closeInvalidRelationships();

  // A partial plan must not contribute an understated budget or usage result.
  const invalidPlanIds = new Set([...invalid.MealPlanItems].map((index) => rows.MealPlanItems[index]?.MealPlanID));
  for (const [index, row] of rows.MealPlans.entries()) {
    if (!invalid.MealPlans.has(index) && invalidPlanIds.has(row.MealPlanID)) {
      issue('MealPlans', index, 'MealPlanID', 'INVALID_CHILD', 'Geçersiz kalemi olan plan analitikten dışlanır.');
    }
  }
  const invalidHistoryPartners = new Set([...invalid.PartnershipHistory].map((index) => rows.PartnershipHistory[index]?.PartnerID));
  for (const [index, row] of rows.BusinessPartners.entries()) {
    if (!invalid.BusinessPartners.has(index) && invalidHistoryPartners.has(row.PartnerID)) {
      issue('BusinessPartners', index, 'PartnerID', 'INVALID_CHILD', 'Geçersiz geçmiş olayı olan iş ortağı analitikten dışlanır.');
    }
  }
  closeInvalidRelationships();
  for (const { table, rowIndex } of warnings) invalid[table].add(rowIndex);
  return {
    ok: errors.length === 0, errors, warnings,
    excludedCounts: Object.fromEntries(tableEntries.map(([table]) => [table, invalid[table].size])),
    validData: Object.fromEntries(tableEntries.map(([table]) => [
      table, rows[table].filter((_, index) => !invalid[table].has(index)),
    ])),
  };
}
