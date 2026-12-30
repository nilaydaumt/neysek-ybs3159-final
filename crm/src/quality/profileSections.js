const months = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim'];
const monthKey = (index) => `2027-${String(index + 1).padStart(2, '0')}`;

export function profileSections(profile, targets, { money, formatNumber, label }) {
  const pairs = (values) => Object.entries(values).map(([key, value]) => [label(key), value]);
  const summary = (title, values, description) => ({ title, tables: [{ columns: ['Ölçü', 'Sonuç'], rows: pairs(values) }], description });
  return [
    {
      title: 'Aylara göre yemek planı',
      tables: [{ columns: ['Ay', 'Toplam', 'Geçerli'], rows: months.map((month, i) => [
        month, profile.monthlyAllPlans[monthKey(i)] ?? 0, profile.monthlyPlans[monthKey(i)] ?? 0,
      ]) }],
    },
    summary('Müşteri başına geçerli plan günü', Object.fromEntries(['0', '1', '2–4', '5+'].map((key) => [key, profile.cohorts[key] ?? 0]))),
    summary('Yemek planı durumları', Object.fromEntries(['Draft', 'Saved', 'Completed', 'Cancelled'].map((key) => [key, profile.planStatuses[key] ?? 0]))),
    summary('Yemek kategorisi kullanımı', profile.categories, 'Manuel kalemler dahil, geçerli kalem miktarları.'),
    {
      title: 'İlk geçerli plan ayı',
      tables: [{ columns: ['İlk aktivasyon', 'Benzersiz müşteri'], rows: [
        ...months.map((month, i) => [month, profile.firstActivation[monthKey(i)] ?? 0]),
        ['Aktivasyon bekliyor', profile.firstActivation.Bekliyor ?? 0],
      ] }],
    },
    {
      title: 'Müşteri türü ve aylık kazanım',
      tables: [
        { columns: ['Tür', 'Müşteri'], rows: pairs(profile.customerTypes) },
        { columns: ['Ay', 'Öğrenci hedef / gerçekleşen', 'Gezgin hedef / gerçekleşen', 'İşletme hedef / gerçekleşen'],
          rows: months.map((month, i) => [month, ...['Student', 'Traveler', 'Business'].map((type) => {
            const key = monthKey(i);
            const target = targets.find(({ name }) => name === `${key} · ${type}`)?.target;
            return `${target} / ${profile.monthlyCustomers[key]?.[type] ?? 0}`;
          })]) },
      ],
    },
    summary('Günlük bütçe dağılımı', Object.fromEntries(Object.entries(profile.budgetGroups)
      .map(([key, value]) => [key.replace('Student', 'Öğrenci').replace('Traveler', 'Gezgin'), value]))),
    summary('Bütçeye uyum ve harcama', {
      'Planlanan toplam': money(profile.spend.plannedKurus), 'Net kayıtlı toplam': money(profile.spend.recordedKurus),
      'Tam kayıt / uyum paydası': profile.spend.complete, 'Eksik kayıt': profile.spend.incomplete,
      'Bütçe altında': profile.spend.under, 'Bütçeye eşit': profile.spend.equal, 'Bütçe üstünde': profile.spend.over,
      'Bütçeye uyum': profile.budgetCompliance == null ? 'Hesaplanabilir veri bulunmuyor' : `%${formatNumber(profile.budgetCompliance)}`,
    }, 'Net toplam, eksik günlük kayıtların bilinen kısmını da içerir. Uyum oranının paydası tam kayıtlı geçerli planlardır.'),
    summary('Yeniden planlama nedenleri', { ...profile.replanReasons, 'Toplam olay': profile.interactions.Replan ?? 0 }),
    {
      title: 'Müşteri aktifliği ve sadakati',
      description: 'Sadakat ve tekrar kullanım, ilgili aktif grubun alt kümeleridir.',
      tables: [{ columns: ['Tür', 'Aktif', 'Sadık', 'Tekrar kullanım', 'Risk', 'Aktivasyon bekliyor'],
        rows: Object.entries(profile.behavior).map(([type, row]) => [
          label(type), row.active, row.loyal, row.repeat, row.atRisk, row.activationPending,
        ]) }],
    },
    summary('İşletme ilişkileri', {
      ...profile.partners, Askıda: profile.partners.Suspended ?? 0, 'Kesintisiz aktif alt grup': profile.sustainedPartners,
    }, 'Kesintisiz aktif işletmeler, aktif işletmelerin alt kümesidir.'),
    {
      title: 'Kampanya ve iletişim izinleri',
      description: 'Teslim, açılma ve tıklama kampanya başına benzersiz müşteri sayısıdır.',
      tables: [
        { columns: ['Kampanya', 'Benzersiz teslim', 'Açılma', 'Tıklama'],
          rows: profile.campaigns.map((row) => [row.name, row.delivered, row.opened, row.clicked]) },
        { columns: ['Kanal', 'İzinli', 'Reddedilmiş', 'Kayıt yok'],
          rows: Object.entries(profile.currentConsents).map(([channel, row]) => [
            label(channel), row.Granted ?? 0, row.Denied ?? 0, row.Yok ?? 0,
          ]) },
        { columns: ['Tarihli izin', 'Adet'], rows: pairs(profile.consentEvents) },
      ],
    },
    {
      title: 'Müşteri destek süreçleri',
      tables: [
        { columns: ['Kategori', 'Adet'], rows: pairs(profile.ticketCategories) },
        { columns: ['Durum', 'Adet'], rows: pairs(profile.ticketStatuses) },
        { columns: ['Öncelik', 'Adet'], rows: pairs(profile.ticketPriorities) },
        { columns: ['Müşteri türü', 'Adet'], rows: pairs(profile.ticketTypes) },
        { columns: ['Ölçü', 'Sonuç'], rows: [['Ortalama çözüm süresi', profile.averageResolutionHours == null
          ? 'Hesaplanabilir veri bulunmuyor' : `${formatNumber(profile.averageResolutionHours)} saat`]] },
      ],
    },
  ];
}
