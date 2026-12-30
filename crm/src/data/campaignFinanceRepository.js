import { calculateCampaignFinance, parseCampaignAmount, validAmount } from '../domain/campaignFinance.js';
import { crmData } from './crmData.js';
import { profile } from '../analytics/dashboardData.js';
import { dayDistance } from '../domain/crmDates.js';

// All assumptions are in kuruş: setup, daily operations, delivery, attributed value.
const assumptions = {
  K01: [120000, 3000, 800, 9500],
  K02: [230000, 6500, 1500, 165000],
  K03: [260000, 8500, 1200, 16500],
  K04: [145000, 3500, 900, 10000],
  K05: [240000, 6000, 1600, 65000],
  K06: [175000, 4600, 1000, 12000],
};
const reasons = {
  K01: 'Dönem başında öğrencinin ilk planını destekleyen bildirim. Düşük bildirim gideri ve ilk plan davranışı başına sınırlı varsayımsal değer.',
  K02: 'Potansiyel restoran ve kafelere e-posta. Az sayıda teslimata rağmen işletme görüşmesi ve listeleme hazırlığı için daha yüksek ekip gideri; ilgili B2B davranışı başına yüksek varsayımsal değer.',
  K03: 'Final döneminde mevcut öğrencinin yeniden plan kullanımı. Uygulama içi içerik hazırlığı ve günlük işletim gideri yüksek; ilgili plan davranışına orta düzey varsayımsal değer.',
  K04: 'Gezginlere iki ay boyunca şehir ve yemek keşfi bildirimi. Süre işletim maliyetini artırıyor; geniş erişimde plan davranışı başına sınırlı varsayımsal değer.',
  K05: 'Listelenmiş işletmelerde menü ve fiyat güncelliği. Doğrulama ve işletme iletişimi için ekip gideri; doğrulama veya güncelleme davranışına atfedilen varsayımsal değer.',
  K06: 'Pasifleşme riski olan bireysel müşterilere yeniden kullanım bildirimi. Yüksek teslimat ve daha düşük sonraki davranış oranı, modelde giderleri ve getiriyi ayrı etkiliyor.',
};

const baseline = crmData.Campaigns.map((campaign) => {
  const metrics = profile.campaigns.find(({ name }) => name === campaign.CampaignName);
  const days = dayDistance(campaign.StartDate, campaign.EndDate) + 1;
  const [setup, daily, delivery, attributed] = assumptions[campaign.CampaignID];
  return {
    ...campaign, ...metrics, days, reason: reasons[campaign.CampaignID],
    CostKurus: setup + days * daily + metrics.delivered * delivery,
    ReturnKurus: metrics.subsequent * attributed,
    scenarioAssumptions: { setup, daily, delivery, attributed },
  };
});
const ids = new Set(baseline.map(({ CampaignID }) => CampaignID));
const prefix = 'neysek:campaign-finance:v2:';
export const canEditCampaignFinance = (role) => role === 'manager';

export function createCampaignFinanceRepository(storage) {
  const listeners = new Set();
  function read(campaign) {
    try {
      const stored = JSON.parse(storage?.getItem(prefix + campaign.CampaignID) ?? 'null');
      if (stored && validAmount(stored.CostKurus) && validAmount(stored.ReturnKurus)) {
        return { CostKurus: stored.CostKurus, ReturnKurus: stored.ReturnKurus };
      }
    } catch { /* A damaged override cannot replace the base scenario. */ }
    return { CostKurus: campaign.CostKurus, ReturnKurus: campaign.ReturnKurus };
  }

  function project() {
    return baseline.map((campaign) => {
      const amounts = read(campaign);
      return { ...campaign, ...amounts, ...calculateCampaignFinance(amounts.CostKurus, amounts.ReturnKurus) };
    });
  }
  let snapshot = project();
  function refresh() {
    snapshot = project();
    listeners.forEach((listener) => listener());
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    refresh,
    save(id, { cost, returns }, role, expected) {
      if (!canEditCampaignFinance(role)) throw new Error('Kampanya finansını yalnızca yönetici düzenleyebilir.');
      if (!ids.has(id)) throw new Error('Kampanya bulunamadı.');
      const amounts = { CostKurus: parseCampaignAmount(cost), ReturnKurus: parseCampaignAmount(returns) };
      if (!storage) throw new Error('Tarayıcı deposu kullanılamıyor.');
      const current = read(baseline.find(({ CampaignID }) => CampaignID === id));
      if (expected && (current.CostKurus !== expected.CostKurus || current.ReturnKurus !== expected.ReturnKurus)) {
        refresh();
        throw new Error('Tutarlar başka bir sekmede değişti. Ayrıntıyı yeniden açın.');
      }
      storage.setItem(prefix + id, JSON.stringify(amounts));
      refresh();
    },
  };
}

function browserStorage() {
  try { return globalThis.localStorage; } catch { return undefined; }
}

export const campaignFinanceRepository = createCampaignFinanceRepository(browserStorage());
globalThis.addEventListener?.('storage', (event) => {
  if (event.key === null || event.key.startsWith(prefix)) campaignFinanceRepository.refresh();
});
