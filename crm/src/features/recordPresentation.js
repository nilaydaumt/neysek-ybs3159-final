import {
  customerById, historyByPartner, interactionsByPlan, itemsByPlan, plansByCustomer,
  productById, profile, ticketsByCustomer,
} from '../analytics/dashboardData';
import { customerActivity, partnerActivity, planSpending } from '../domain/crmMetrics';
import { simulation } from '../domain/simulation';

const number = new Intl.NumberFormat('tr-TR');
const currency = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });
const date = new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: simulation.timeZone });
export const formatCount = (value) => number.format(value);
export const formatMoney = (value) => value == null ? 'Bilinmiyor' : currency.format(value / 100);

const labels = {CoffeeDessert:'Kahve ve tatlı',Breakfast:'Kahvaltı',Lunch:'Öğle',Dinner:'Akşam',Snack:'Ara öğün',ActivationPending:'Aktivasyon bekliyor',Existing:'Mevcut',All:'Tümü',AtRisk:'Risk altında',Recorded:'Kayıtlı',
  Student: 'Öğrenci', Traveler: 'Gezgin', Business: 'İşletme', B2C: 'Bireysel',
  Enabled: 'Açık', Archived: 'Arşivli', Restaurant: 'Restoran', Cafe: 'Kafe',
  Draft: 'Taslak', Saved: 'Kaydedildi', Completed: 'Tamamlandı', Cancelled: 'İptal edildi',
  Email: 'E-posta', Push: 'Bildirim', InApp: 'Uygulama içi', Mobile: 'Mobil',
  Open: 'Açık', InProgress: 'İşlemde', Resolved: 'Çözüldü', Planned: 'Planlandı', Active: 'Aktif',
  Low: 'Düşük', Medium: 'Orta', High: 'Yüksek',
  PriceInfo: 'Hatalı fiyat bilgisi', BudgetIssue: 'Bütçe hesaplama sorunu', MenuInfo: 'Hatalı menü bilgisi',
  Technical: 'Teknik sorun', Recommendation: 'Uygun olmayan yemek önerisi', BusinessInfoUpdate: 'İşletme bilgisi güncelleme', Other: 'Diğer',
  Potential: 'Potansiyel', Contacted: 'İletişim kurulmuş', Listed: 'Listelenmiş', Suspended: 'Askıda',
  'Listed-active': 'Listelenmiş ve aktif', 'Listed-at-risk': 'Listelenmiş, pasifleşme riski', 'Listed-awaiting': 'İlk etkileşimi bekliyor',
  Granted: 'İzin verildi', Denied: 'İzin yok',
  AppOpen: 'Uygulama açılışı', MenuView: 'Menü görüntüleme', Favorite: 'Favori', BusinessContact: 'İşletme iletişimi',
  RecommendationView: 'Öneri görüntüleme', Replan: 'Yeniden planlama',
};
export const labelFor = (value) => labels[value] ?? value;

export function displayField(key, value) {
  if (value == null) return '—';
  if (key.endsWith('Kurus')) return formatMoney(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return date.format(new Date(value));
  return labelFor(value);
}

const fields = (values) => Object.entries(values).map(([label, value]) => ({ key: label, label, value }));

export const details = {
  Customers(row, currentTickets) {
    const plans = plansByCustomer.get(row.CustomerID) ?? [];
    const tickets = currentTickets?.filter(({ CustomerID }) => CustomerID === row.CustomerID) ?? ticketsByCustomer.get(row.CustomerID) ?? [];
    const activity = customerActivity(row.CustomerType, plans, simulation.reportEnd);
    const label = activity.loyal ? 'Sadık' : activity.repeat ? 'Tekrar kullanıyor'
      : activity.active ? 'Aktif' : activity.atRisk ? 'Pasifleşme riski' : 'Aktivasyon bekliyor';
    return fields({
      Şehir: row.City, 'Kazanım kanalı': row.AcquisitionChannel, 'Davranış segmenti': label,
      'Geçerli planlar': plans.map(({ MealPlanID }) => MealPlanID).join(', ') || 'Yok',
      'Destek talepleri': tickets.map(({ TicketID, Status }) => `${TicketID} · ${labelFor(Status)}`).join(', ') || 'Yok',
    });
  },
  BusinessPartners(row, referenceDate = simulation.reportEnd) {
    const history = (historyByPartner.get(row.PartnerID) ?? []).filter(({ EventDate }) => EventDate.slice(0, 10) <= referenceDate);
    const state = partnerActivity(history, referenceDate);
    return fields({
      'Bağlı müşteri': row.CustomerID, İlçe: row.District,
      'İlişki aşaması': state.active ? 'Listelenmiş ve aktif' : state.atRisk ? 'Listelenmiş, pasifleşme riski' : labelFor(state.stage),
      'Tarihçedeki olaylar': history.map((event) => `${displayField('EventDate', event.EventDate.slice(0, 10))} · ${event.Notes}`).join(' / '),
    });
  },
  MealPlans(row) {
    const items = itemsByPlan.get(row.MealPlanID) ?? [];
    const spending = planSpending(row, items);
    const replans = (interactionsByPlan.get(row.MealPlanID) ?? []).filter(({ InteractionType }) => InteractionType === 'Replan');
    return fields({
      Müşteri: customerById.get(row.CustomerID)?.DisplayName, 'Kullanım kanalı': labelFor(row.UsageChannel),
      Öğünler: items.filter(({ ItemStatus }) => ItemStatus !== 'Voided').map((item) =>
        `${item.Quantity} × ${item.CustomItemName ?? productById.get(item.ProductID)?.ProductName}`).join(', '),
      Rezerv: formatMoney(row.ReserveKurus),
      'Planlanan harcama': spending ? formatMoney(spending.plannedKurus) : 'Uygulanamaz',
      'Net kayıtlı harcama': spending ? `${formatMoney(spending.netRecordedKurus)}${spending.complete ? '' : ' (eksik kayıt)'}` : 'Uygulanamaz',
      'Bütçe bakiyesi': spending ? formatMoney(spending.remainingKurus) : 'Uygulanamaz',
      'Yeniden planlama': replans.map((event) =>
        `${event.ReplanReason} ${formatMoney(event.PreviousAmountKurus)} → ${formatMoney(event.NewAmountKurus)}`).join(' / ') || 'Yok',
    });
  },
  MealPlanItems(row) {
    return fields({
      Yemek: row.CustomItemName ?? productById.get(row.ProductID)?.ProductName, Durum: labelFor(row.ItemStatus),
      'Gerçekleşen kalem harcaması': formatMoney(row.ActualAmountKurus),
      İade: formatMoney(row.RefundAmountKurus),
    });
  },
  Campaigns(row) {
    const metrics = profile.campaigns.find(({ name }) => name === row.CampaignName);
    return fields({
      Başlangıç: displayField('StartDate', row.StartDate), Bitiş: displayField('EndDate', row.EndDate),
      'Kampanya bütçesi': formatMoney(row.BudgetKurus), Teslim: metrics.delivered,
      Açılma: metrics.opened, Tıklama: metrics.clicked,
      'Teslim sonrası ilgili davranış': `${metrics.subsequent} müşteri (simülasyon sonuna kadar)`,
    });
  },
  Tickets(row) {
    return fields({
      Müşteri: customerById.get(row.CustomerID)?.DisplayName, 'Müşterinin sorunu': row.Description,
      'Ekibin yaptığı işlem': row.ActionNotes, 'Sorumlu çalışan': row.Assignee,
      'Çözüm durumu': labelFor(row.Status),
      'İlgili plan': row.RelatedMealPlanID, 'İlgili ürün': productById.get(row.RelatedProductID)?.ProductName,
      Açılış: displayField('CreatedAt', row.CreatedAt.slice(0, 10)), 'Çözüm notu': row.ResolutionNotes ?? 'Çözüm henüz kaydedilmedi.',
      'Takip planı': row.FollowUpDate ? displayField('Date', row.FollowUpDate) : 'Takip planlanmadı',
      'Çözüm zamanı': row.ResolvedAt ? displayField('ResolvedAt', row.ResolvedAt.slice(0, 10)) : '—',
    });
  },
};
