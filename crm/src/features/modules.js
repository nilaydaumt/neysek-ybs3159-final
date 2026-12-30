import { CalendarDays, ChartNoAxesCombined, Headset, LayoutDashboard, Megaphone, UsersRound } from 'lucide-react';

import { campaignChannels } from '../domain/businessRules';

export const modules = [
  { id: 'Overview', path: 'overview', title: 'Yönetim paneli', icon: LayoutDashboard },
  { id: 'Customers', path: 'customers', title: 'Müşteri yönetimi', icon: UsersRound },
  {
    id: 'MealPlans', path: 'meal-plans', title: 'Yemek planları', icon: CalendarDays,
    description: 'Günlük bütçeleri, öğünleri, harcamaları ve yeniden planlama geçmişini inceleyin.',
    empty: 'Henüz yemek planı yok',
    columns: { MealPlanID: 'Plan numarası', CustomerID: 'Müşteri numarası', PlanDate: 'Plan tarihi', BudgetKurus: 'Bütçe', PlanStatus: 'Durum' },
    rowKey: 'MealPlanID',
    searchLabel: 'Plan ara',
    filter: { key: 'PlanStatus', label: 'Plan durumu', options: [
      { value: 'Draft', label: 'Taslak' }, { value: 'Saved', label: 'Kaydedildi' },
      { value: 'Completed', label: 'Tamamlandı' }, { value: 'Cancelled', label: 'İptal edildi' },
    ] },
  },
  {
    id: 'Marketing', path: 'marketing', title: 'Pazarlama', icon: Megaphone,
    description: 'İzinli kampanyaları, müşteri aktivasyonunu ve işletme iletişimini değerlendirin.',
    empty: 'Henüz kampanya yok',
    table: 'Campaigns',
    columns: { CampaignName: 'Kampanya', TargetCustomerType: 'Hedef kitle', Channel: 'Kanal', Status: 'Durum' },
    rowKey: 'CampaignID',
    searchLabel: 'Kampanya ara',
    filter: { key: 'Channel', label: 'İletişim kanalı', options: campaignChannels.map((value, index) => ({
      value, label: ['E-posta', 'Bildirim', 'Uygulama içi'][index],
    })) },
  },
  {
    id: 'Service', path: 'service', title: 'Müşteri hizmetleri', icon: Headset,
    description: 'Destek taleplerini, önceliklerini ve çözüm sürecini izleyin.',
    empty: 'Henüz destek talebi yok',
    table: 'Tickets',
    columns: { TicketID: 'Talep numarası', Category: 'Kategori', Priority: 'Öncelik', Status: 'Durum' },
    rowKey: 'TicketID',
    searchLabel: 'Talep ara',
    filter: { key: 'Status', label: 'Talep durumu', options: [
      { value: 'Open', label: 'Açık' }, { value: 'InProgress', label: 'İşlemde' },
      { value: 'Resolved', label: 'Çözüldü' },
    ] },
  },
  {
    id: 'Analytics', path: 'analytics', title: 'Analitik', icon: ChartNoAxesCombined,
    description: 'Kullanımı, sadakati, yemek tercihlerini, harcamaları ve iş ortaklığı davranışlarını analiz edin.',
    empty: 'Henüz analiz edilecek veri yok',
  },
];
