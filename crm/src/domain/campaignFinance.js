export const campaignScenarioNotice = 'Sentetik finansal senaryo · varsayımsal işletme getirisi';
export const campaignNetLabel = 'Net kâr/zarar';

const maxKurus = 99_999_999_999;

export function validAmount(value) {
  return value === null || (Number.isSafeInteger(value) && value >= 0 && value <= maxKurus);
}

export function parseCampaignAmount(input) {
  const value = typeof input === 'string' ? input.trim() : '';
  if (typeof input !== 'string') throw new Error('Geçerli bir tutar girin.');
  if (value === '') return null;
  // A single point or comma is the decimal separator. Thousands separators are not accepted.
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(value);
  if (!match) throw new Error('Tutarı binlik ayırıcı olmadan, sıfır veya pozitif ve en fazla iki ondalık basamakla girin.');
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

export function calculateCampaignFinance(cost, returns) {
  if (!validAmount(cost) || !validAmount(returns)) throw new Error('Geçersiz finansal tutar.');
  if (cost === null || returns === null) return { NetKurus: null, Roi: null, FinanceStatus: 'Hesaplanamadı' };
  const net = returns - cost;
  return { NetKurus: net, Roi: cost === 0 ? null : net / cost,
    FinanceStatus: net > 0 ? 'Kârlı' : net < 0 ? 'Zararlı' : 'Başabaş' };
}

