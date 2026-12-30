import { catalog, campaignScenarios, monthlyAcquisition } from '../data/synthetic/scenario.js';

const tableTargets = {
  Customers: 800, Products: 20, MealPlans: 2500, Interactions: 1200, Tickets: 120, Campaigns: 6,
  BusinessPartners: 80, PartnershipHistory: 400,
};

export function compareBaselineTargets(profile, baseline) {
  const rows = [];
  const add = (name, target, actual, kind = 'exact', explanation) => rows.push({
    name, target, actual, kind, explanation, delta: typeof target === 'number' && typeof actual === 'number'
      ? actual - target : null,
  });
  for (const [name, actual] of Object.entries(profile.tables)) {
    if (name === 'MealPlanItems') {
      const linked = new Set(baseline.MealPlanItems.map(({ MealPlanID }) => MealPlanID));
      const missing = baseline.MealPlans.filter(({ MealPlanID }) => !linked.has(MealPlanID)).length;
      add(name, 'Plan başına ≥1', actual, 'minimum', `${missing} kalemsiz plan`);
    } else if (Object.hasOwn(tableTargets, name)) {
      add(name, tableTargets[name], actual, name === 'PartnershipHistory' ? 'approximate' : 'exact',
        name === 'PartnershipHistory' ? 'Tarihli temas sayısı iş ortaklığı akışlarına göre oluşur.' : undefined);
    } else add(name, 'Veriye bağlı', actual, 'derived');
  }
  const groups = [
    ['Müşteri türü', { Student: 520, Traveler: 200, Business: 80 }, profile.customerTypes],
    ['Plan durumu', { Geçerli: 2250, Cancelled: 150, Draft: 100 }, { ...profile.planStatuses, Geçerli: Object.values(profile.monthlyPlans).reduce((a, b) => a + b, 0) }],
    ['B2C kohortu', { 0: 108, 1: 216, '2–4': 252, '5+': 144 }, profile.cohorts],
    ['Etkileşim', { Replan: 300, MenuView: 300, Favorite: 200, BusinessContact: 200, AppOpen: 120, RecommendationView: 80 }, profile.interactions],
    ['Destek kategorisi', { PriceInfo: 30, BudgetIssue: 20, MenuInfo: 20, Technical: 20, Recommendation: 15, BusinessInfoUpdate: 15 }, profile.ticketCategories],
    ['Destek durumu', { Resolved: 84, Open: 24, InProgress: 12 }, profile.ticketStatuses],
    ['Destek müşteri türü', { B2C: 90, Business: 30 }, profile.ticketTypes],
    ['B2B aşaması', { Potential: 20, Contacted: 16, 'Listed-active': 30, 'Listed-at-risk': 14 }, profile.partners],
  ];
  for (const [group, expected, actual] of groups) {
    for (const [key, target] of Object.entries(expected)) add(`${group} · ${key}`, target, actual[key] ?? 0);
  }
  add('Kesintisiz aktif işletme', 18, profile.sustainedPartners, 'approximate',
    'Alt grup, tarihli temaslar ve üç takvim ayı koşuluyla hesaplanır.');
  for (const [index, quotas] of monthlyAcquisition.entries()) {
    const month = `2027-${String(index + 1).padStart(2, '0')}`;
    for (const [typeIndex, type] of ['Student', 'Traveler', 'Business'].entries()) {
      add(`${month} · ${type}`, quotas[typeIndex], profile.monthlyCustomers[month]?.[type] ?? 0);
    }
  }
  const products = new Map(baseline.Products.map((row) => [row.ProductID, row]));
  for (const [id, category, name, price] of catalog) {
    const row = products.get(id);
    add(`${id} · ${name}`, price * 100, row?.CurrentPriceKurus ?? 'Kayıt yok', 'exact',
      row?.ProductName === name && row?.Category === category ? 'Ad ve kategori uyumlu.' : 'Ad veya kategori hedefle uyuşmuyor.');
    rows.at(-1).mismatch = row?.ProductName !== name || row?.Category !== category;
  }
  const campaigns = new Map(baseline.Campaigns.map((row) => [row.CampaignName, row]));
  for (const [name, start, end, type, segment, channel] of campaignScenarios) {
    const row = campaigns.get(name);
    const expected = [`2027-${start}`, `2027-${end}`, type, segment, channel].join(' / ');
    const actual = row && [row.StartDate, row.EndDate, row.TargetCustomerType, row.TargetSegment, row.Channel].join(' / ');
    add(name, expected, actual ?? 'Kayıt yok');
    rows.at(-1).mismatch = actual !== expected;
  }
  return rows;
}
