import { b2cCustomerTypes } from '../../domain/businessRules.js';
import { campaignSegmentAt } from '../../domain/campaignEligibility.js';
import { dateOf } from '../../domain/crmDates.js';
import { consentAt, groupBy, selectValidMealPlans } from '../../domain/crmMetrics.js';
import { simulation } from '../../domain/simulation.js';
import { at, daysBetween, id, shiftDay } from './random.js';
import { campaignScenarios } from './scenario.js';

export function generateCampaigns(data, random) {
  for (const [index, [CampaignName, start, end, TargetCustomerType, TargetSegment, Channel]] of campaignScenarios.entries()) {
    const StartDate = `2027-${start}`;
    const EndDate = `2027-${end}`;
    data.Campaigns.push({
      CampaignID: id('K', index + 1, 2), CampaignName, TargetCustomerType, TargetSegment, StartDate, EndDate, Channel,
      BudgetKurus: random.int(1800, 9000) * 100, Status: EndDate < simulation.dataEnd ? 'Completed' : 'Active',
    });
  }
}

export function generateCampaignEvents(data, random, validPlans) {
  const consents = groupBy(data.Consents, ({ CustomerID }) => CustomerID);
  const plans = groupBy(data.MealPlans, ({ CustomerID }) => CustomerID);
  const eligiblePlans = groupBy(validPlans, ({ CustomerID }) => CustomerID);
  const partners = new Map(data.BusinessPartners.map(({ CustomerID, PartnerID }) => [CustomerID, PartnerID]));
  const histories = groupBy(data.PartnershipHistory, ({ PartnerID }) => PartnerID);
  const add = (campaign, customer, event, day, hour) => data.CampaignEvents.push({
    EventID: id('CE', data.CampaignEvents.length + 1), CampaignID: campaign.CampaignID, CustomerID: customer.CustomerID,
    EventType: event, EventDate: at(day, hour),
  });
  for (const campaign of data.Campaigns) {
    const dates = daysBetween(campaign.StartDate, campaign.EndDate);
    for (const customer of data.Customers) {
      if (customer.CustomerType !== campaign.TargetCustomerType &&
        !(campaign.TargetCustomerType === 'B2C' && b2cCustomerTypes.includes(customer.CustomerType))) continue;
      if (random.next() < 0.26) continue;
      const customerId = customer.CustomerID;
      const candidate = random.shuffle(dates).find((day) => {
        const sendAt = at(day, 9, 30);
        return customer.CreatedAt <= sendAt && consentAt(consents.get(customerId) ?? [], campaign.Channel, sendAt) === 'Granted'
          && campaignSegmentAt(campaign, customer, sendAt, eligiblePlans.get(customerId) ?? [],
            plans.get(customerId) ?? [], histories.get(partners.get(customerId)) ?? []) === true;
      });
      if (!candidate) continue;
      // Initial consents take effect by 09:00; business eligibility may change at 09:00.
      data.CampaignEvents.push({
        EventID: id('CE', data.CampaignEvents.length + 1), CampaignID: campaign.CampaignID, CustomerID: customerId,
        EventType: 'Delivered', EventDate: at(candidate, 9, 30),
      });
      if (random.next() < 0.48) add(campaign, customer, 'Opened', candidate, random.int(10, 14));
      if (random.next() < 0.23) add(campaign, customer, 'Clicked', candidate, random.int(15, 20));
    }
  }
  data.CampaignEvents.sort((left, right) => left.EventDate.localeCompare(right.EventDate));
}

function addInteractions(data, random, validPlans) {
  const byId = new Map(data.Customers.map((row) => [row.CustomerID, row]));
  const interactions = [
    ['MenuView', 300], ['Favorite', 200], ['AppOpen', 120], ['RecommendationView', 80],
  ];
  for (const [InteractionType, count] of interactions) {
    for (const plan of random.shuffle(validPlans).slice(0, count)) {
      const customer = byId.get(plan.CustomerID);
      const hour = Number(plan.CreatedAt.slice(11, 13));
      data.Interactions.push({
        InteractionID: id('IN', data.Interactions.length + 1), CustomerID: plan.CustomerID, RelatedMealPlanID: plan.MealPlanID,
        InteractionDate: at(plan.PlanDate, hour, random.int(5, 45)), Channel: plan.UsageChannel,
        InteractionType, Notes: customer.CustomerType === 'Student' ? 'Öğrenci kullanım senaryosu.' : 'Gezgin kullanım senaryosu.',
        ReplanReason: null, AffectedMealType: null, PreviousAmountKurus: null, NewAmountKurus: null,
        PreviousBudgetKurus: null, NewBudgetKurus: null,
      });
    }
  }
  const partners = new Map(data.BusinessPartners.map((row) => [row.PartnerID, row]));
  const contactEvents = data.PartnershipHistory.filter(({ EventType }) =>
    ['FirstContact', 'FreeListing', 'MenuVerified', 'PriceUpdated', 'MeaningfulContact', 'Reactivated'].includes(EventType));
  for (const event of random.shuffle(contactEvents).slice(0, 200)) {
    data.Interactions.push({
      InteractionID: id('IN', data.Interactions.length + 1), CustomerID: partners.get(event.PartnerID).CustomerID,
      RelatedMealPlanID: null, InteractionDate: event.EventDate, Channel: 'Direct', InteractionType: 'BusinessContact',
      Notes: `İş ortaklığı geçmişi referansı ${event.HistoryID}.`, ReplanReason: null, AffectedMealType: null,
      PreviousAmountKurus: null, NewAmountKurus: null, PreviousBudgetKurus: null, NewBudgetKurus: null,
    });
  }
  data.Interactions.sort((left, right) => left.InteractionDate.localeCompare(right.InteractionDate));
}

const ticketMix = [
  ['PriceInfo', 'Hatalı fiyat bilgisi', 24, 6], ['BudgetIssue', 'Bütçe hesaplama sorunu', 20, 0],
  ['MenuInfo', 'Hatalı menü bilgisi', 14, 6], ['Technical', 'Teknik sorun', 17, 3],
  ['Recommendation', 'Uygun olmayan yemek önerisi', 15, 0], ['BusinessInfoUpdate', 'İşletme bilgisi güncelleme', 0, 15],
];

function addTickets(data, random, validPlans) {
  const people = data.Customers.filter(({ CustomerType }) => b2cCustomerTypes.includes(CustomerType));
  const businesses = data.Customers.filter(({ CustomerType }) => CustomerType === 'Business');
  const byCustomer = groupBy(validPlans, ({ CustomerID }) => CustomerID);
  const statuses = random.shuffle([...Array(84).fill('Resolved'), ...Array(24).fill('Open'), ...Array(12).fill('InProgress')]);
  for (const [Category, description, b2c, b2b] of ticketMix) {
    for (const [pool, count] of [[people, b2c], [businesses, b2b]]) {
      for (const customer of random.shuffle(pool).slice(0, count)) {
        const candidate = byCustomer.get(customer.CustomerID) ?? [];
        const plan = candidate.length && random.next() < 0.7 ? random.pick(candidate) : null;
        const first = plan?.PlanDate ?? dateOf(customer.CreatedAt);
        const days = daysBetween(first, simulation.dataEnd);
        const day = random.pick(days.slice(0, 21));
        const Status = statuses[data.Tickets.length];
        const resolutionDay = shiftDay(day, random.int(0, Math.min(5, daysBetween(day, simulation.dataEnd).length - 1)));
        const product = ['PriceInfo', 'MenuInfo', 'Recommendation'].includes(Category) && random.next() < 0.55
          ? random.pick(data.Products.filter(({ PriceUpdatedAt }) => dateOf(PriceUpdatedAt) <= day)) : null;
        data.Tickets.push({
          TicketID: id('T', data.Tickets.length + 1), CustomerID: customer.CustomerID,
          RelatedMealPlanID: plan?.MealPlanID ?? null, RelatedProductID: product?.ProductID ?? null,
          CreatedAt: at(day, random.int(18, 19), 10), Category, Priority: random.pick(['Low', 'Medium', 'Medium', 'High']),
          Status, ResolvedAt: Status === 'Resolved' ? at(resolutionDay, random.int(20, 22), 30) : null,
          Description: `${description} için sentetik destek talebi.`,
          ResolutionNotes: Status === 'Resolved' ? 'Bildirim incelendi ve simülasyon kaydı kapatıldı.' : null,
        });
      }
    }
  }
  data.Tickets.sort((left, right) => left.CreatedAt.localeCompare(right.CreatedAt));
}

export function generateActivityRecords(data, random) {
  const validPlans = selectValidMealPlans(data);
  addInteractions(data, random, validPlans);
  addTickets(data, random, validPlans);
  generateCampaignEvents(data, random, validPlans);
}
