import {
  acquisitionChannels, b2cCustomerTypes, businessCustomerType, campaignChannels,
  customerAccountStatuses, replanReasons, supportStatuses, usageChannels, validPlanStatuses,
} from '../domain/businessRules.js';

const field = (type, options = {}) => Object.freeze({ type, ...options });
const text = field('text');
const money = field('money');
const date = field('date');
const time = field('time');
const bool = field('boolean');
const choice = (values) => field('enum', { values: Object.freeze([...values]) });
const nullable = (definition) => Object.freeze({ ...definition, nullable: true });
const fk = (table) => field('text', { references: table });
const table = (primaryKey, fields) => Object.freeze({
  primaryKey, fields: Object.freeze({ [primaryKey]: text, ...fields }),
});

export const customerTypes = Object.freeze([...b2cCustomerTypes, businessCustomerType]);
export const partnerContacts = Object.freeze(['MenuVerified', 'PriceUpdated', 'MeaningfulContact']);
export const partnerStages = Object.freeze({
  Prospect: 'Potential', FirstContact: 'Contacted', FreeListing: 'Listed',
  Suspended: 'Suspended', Reactivated: 'Listed',
  ...Object.fromEntries(partnerContacts.map((event) => [event, 'Listed'])),
});

const foodCategory = choice(['Ana yemekler', 'Kahvaltı ve atıştırmalık', 'Çorba ve salata', 'İçecekler', 'Tatlılar']);
const mealType = choice(['Breakfast', 'Lunch', 'Dinner', 'CoffeeDessert']);
const campaignChannel = choice(campaignChannels);

export const crmSchema = Object.freeze({
  Customers: table('CustomerID', {
    DisplayName: text, CustomerType: choice(customerTypes), City: text, CreatedAt: time,
    AcquisitionChannel: choice(new Set([...acquisitionChannels.B2C, ...acquisitionChannels.B2B])),
    Status: choice(customerAccountStatuses),
  }),
  Products: table('ProductID', {
    PartnerID: nullable(fk('BusinessPartners')), ProductName: text, Category: foodCategory,
    CurrentPriceKurus: money, PriceUpdatedAt: time, Active: bool,
  }),
  MealPlans: table('MealPlanID', {
    CustomerID: fk('Customers'), PlanDate: date, CreatedAt: time, UpdatedAt: time,
    PlanStatus: choice(['Draft', ...validPlanStatuses, 'Cancelled']), UsageChannel: choice(usageChannels),
    BudgetKurus: money, ReserveKurus: money, SpendingRecordComplete: bool,
  }),
  MealPlanItems: table('MealPlanItemID', {
    MealPlanID: fk('MealPlans'), ProductID: nullable(fk('Products')), CustomItemName: nullable(text),
    Category: foodCategory, MealType: mealType, Quantity: field('positiveInteger'),
    UnitPriceAtPlanKurus: money, DiscountAmountKurus: money, ActualAmountKurus: nullable(money),
    RefundAmountKurus: field('money', { defaultValue: 0 }), ItemStatus: choice(['Planned', 'Recorded', 'Voided']),
    RecordedAt: nullable(time),
  }),
  Interactions: table('InteractionID', {
    CustomerID: fk('Customers'), RelatedMealPlanID: nullable(fk('MealPlans')), InteractionDate: time,
    Channel: choice(['Web', 'Mobile', 'Social', 'Support', 'Direct']),
    InteractionType: choice(['AppOpen', 'MenuView', 'Favorite', 'RecommendationView', 'Replan', 'Feedback', 'BusinessContact']),
    Notes: text, ReplanReason: nullable(choice(replanReasons)), AffectedMealType: nullable(mealType),
    PreviousAmountKurus: nullable(money), NewAmountKurus: nullable(money),
    PreviousBudgetKurus: nullable(money), NewBudgetKurus: nullable(money),
  }),
  Tickets: table('TicketID', {
    CustomerID: fk('Customers'), RelatedMealPlanID: nullable(fk('MealPlans')), RelatedProductID: nullable(fk('Products')),
    CreatedAt: time, Category: choice(['PriceInfo', 'BudgetIssue', 'MenuInfo', 'Technical', 'Recommendation', 'BusinessInfoUpdate', 'Other']),
    Priority: choice(['Low', 'Medium', 'High']), Status: choice(supportStatuses), ResolvedAt: nullable(time),
    Description: text, ResolutionNotes: nullable(text),
  }),
  Campaigns: table('CampaignID', {
    CampaignName: text, TargetCustomerType: choice([...customerTypes, 'B2C']),
    TargetSegment: choice(['All', 'ActivationPending', 'Existing', 'Potential', 'Listed', 'AtRisk']),
    StartDate: date, EndDate: date, Channel: campaignChannel, BudgetKurus: money,
    Status: choice(['Planned', 'Active', 'Completed', 'Cancelled']),
  }),
  CampaignEvents: table('EventID', {
    CampaignID: fk('Campaigns'), CustomerID: fk('Customers'), EventDate: time,
    EventType: choice(['Delivered', 'Opened', 'Clicked']),
  }),
  Consents: table('ConsentID', {
    CustomerID: fk('Customers'), Channel: campaignChannel,
    PermissionStatus: choice(['Granted', 'Denied']), UpdatedAt: time,
  }),
  BusinessPartners: table('PartnerID', {
    CustomerID: field('text', { references: 'Customers', unique: true }), BusinessName: text,
    BusinessType: choice(['Restaurant', 'Cafe']), City: text, District: text,
  }),
  PartnershipHistory: table('HistoryID', {
    PartnerID: fk('BusinessPartners'), EventDate: time, EventType: choice(Object.keys(partnerStages)),
    RelationshipStage: choice(new Set(Object.values(partnerStages))), Notes: text,
  }),
});

export const crmRelationships = Object.freeze(
  Object.entries(crmSchema).flatMap(([childTable, { fields }]) =>
    Object.entries(fields).filter(([, rule]) => rule.references).map(([childField, rule]) => Object.freeze({
      childTable, childField, parentTable: rule.references, parentField: crmSchema[rule.references].primaryKey,
      cardinality: rule.unique ? '1:1' : '1:N', nullable: rule.nullable === true,
    }))),
);

export function createEmptyCrmData() {
  return Object.fromEntries(Object.keys(crmSchema).map((name) => [name, []]));
}

export function createCrmRecord(tableName, fields) {
  const schema = crmSchema[tableName];
  if (!schema) throw new Error('Bilinmeyen CRM tablosu.');
  const defaults = Object.entries(schema.fields).filter(([, rule]) => 'defaultValue' in rule);
  return { ...Object.fromEntries(defaults.map(([key, rule]) => [key, rule.defaultValue])), ...fields };
}
