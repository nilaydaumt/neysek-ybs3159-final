// Shared CRM rule definitions.
export const b2cCustomerTypes = Object.freeze(['Student', 'Traveler']);
export const businessCustomerType = 'Business';
export const customerAccountStatuses = Object.freeze(['Enabled', 'Archived']);

export const activityRules = Object.freeze({
  Student: Object.freeze({ windowDays: 30, activePlanDays: 1, loyaltyPlanDays: 5 }),
  Traveler: Object.freeze({ windowDays: 120, activePlanDays: 1, repeatPlanDays: 3 }),
  Business: Object.freeze({ windowDays: 60, sustainedMonths: 3 }),
});

export const validPlanStatuses = Object.freeze(['Saved', 'Completed']);
export const supportStatuses = Object.freeze(['Open', 'InProgress', 'Resolved']);

export const acquisitionChannels = Object.freeze({
  B2C: Object.freeze([
    'Instagram ve TikTok', 'Üniversite toplulukları', 'Arkadaş tavsiyesi',
    'Google ve web sitesi', 'Restoran iş ortakları', 'Organik uygulama keşfi',
  ]),
  B2B: Object.freeze([
    'Doğrudan işletme görüşmesi', 'İşletme tavsiyesi', 'Google ve web sitesi', 'Dijital tanıtım',
  ]),
});
export const usageChannels = Object.freeze(['Web', 'Mobile']);
export const campaignChannels = Object.freeze(['Email', 'Push', 'InApp']);

export const replanReasons = Object.freeze([
  'Beklenenden fazla harcama.',
  'Restoranın fiyat değiştirmesi.',
  'Yemek tercihinin değişmesi.',
  'Günlük bütçenin değişmesi.',
  'Restoranın kapalı olması.',
  'Konum veya zaman koşullarının değişmesi.',
  'Beklenenden az harcama.',
]);
