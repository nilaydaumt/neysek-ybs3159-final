import { crmData } from './crmData.js';
import { dateOf, dayDistance, endOfDay, isCrmDate } from '../domain/crmDates.js';
import { simulation } from '../domain/simulation.js';

export const supportAgents = ['Destek Uzmanı A', 'Destek Uzmanı B', 'Destek Uzmanı C'];
export const supportReference = simulation.dataEnd;
const storageKey = 'neysek:support:v1';
const scenarios = {
  PriceInfo: ['Gösterilen fiyatın işletmedeki güncel fiyatla uyuşmadığını bildirdi.', 'Listelenen tutarın güncelliğinin kontrol edilmesini istedi.', 'Fiyat bilgisinin yeniden kontrol edilmesi'],
  BudgetIssue: ['Planın kalan bütçesinin beklediği tutardan farklı olduğunu bildirdi.', 'Öğünleri değiştirdikten sonra bütçe hesabının kontrol edilmesini istedi.', 'Plan tutarlarının ve bütçe hesabının kontrol edilmesi'],
  MenuInfo: ['Menüdeki yemek bilgisinin işletmedeki seçeneklerle uyuşmadığını bildirdi.', 'Listelenen menü seçeneğinin güncelliğinin kontrol edilmesini istedi.', 'Menü kaydındaki bilginin kontrol edilmesi'],
  Technical: ['Yemek planı ekranını kullanırken teknik bir sorun yaşadığını bildirdi.', 'Uygulamada işlem akışını kesintiye uğratan bir hata bildirdi.', 'Uygulama davranışının incelenmesi'],
  Recommendation: ['Önerilen öğünün yemek tercihine uygun olmadığını bildirdi.', 'Yemek önerisinin kendisine neden gösterildiğinin kontrol edilmesini istedi.', 'Önerinin ve seçim ölçütlerinin incelenmesi'],
  BusinessInfoUpdate: ['Restoran veya kafe profilindeki bilgilerin güncellenmesini istedi.', 'Yayındaki işletme bilgilerinin yeniden kontrol edilmesini istedi.', 'İşletme kaydındaki bilginin kontrol edilmesi'],
  Other: ['Destek ekibinden bildirimine ilişkin inceleme istedi.', 'İlettiği bildirimin değerlendirilmesini istedi.', 'Bildirimin değerlendirilmesi'],
};

function initialRecord(ticket, index) {
  const scenario = scenarios[ticket.Category];
  const subject = ticket.RelatedMealPlanID ? `Müşteri ${ticket.CustomerID}, ${ticket.RelatedMealPlanID} numaralı planı için`
    : ticket.RelatedProductID ? `Müşteri ${ticket.CustomerID}, ${ticket.RelatedProductID} numaralı ürün için` : `Müşteri ${ticket.CustomerID},`;
  const description = scenario[index % 2];
  const reference = [ticket.RelatedProductID && `ürün ${ticket.RelatedProductID}`, ticket.RelatedMealPlanID && `plan ${ticket.RelatedMealPlanID}`].filter(Boolean).join(', ');
  const context = reference ? ` İnceleme kapsamı: ${reference}.` : '';
  const closed = ticket.Status === 'Resolved';
  return {
    ...ticket,
    Description: `${subject} şu bildirimi iletti: ${description}${context} (Talep ${ticket.TicketID})`,
    ResolutionNotes: closed ? `${scenario[2]} tamamlandı. Bildirim incelenerek ${ticket.TicketID} kapatıldı.` : null,
    ActionNotes: closed ? `Ekip, ${scenario[2].toLocaleLowerCase('tr')} için bildirimdeki bilgileri kullandı ve değerlendirmeyi kayda aldı.`
      : ticket.Status === 'InProgress' ? `İnceleme başlatıldı. Sıradaki işlem: ${scenario[2].toLocaleLowerCase('tr')}.`
        : 'Talep kayda alındı ve inceleme sırasına eklendi.',
    Assignee: supportAgents[index % supportAgents.length],
    FollowUpDate: closed ? dateOf(ticket.ResolvedAt) : index % 3 === 0 ? '2027-11-02' : index % 3 === 1 && dateOf(ticket.CreatedAt) <= '2027-10-30' ? '2027-10-30' : supportReference,
  };
}

const baseline = crmData.Tickets.map(initialRecord);
const baselineById = new Map(baseline.map((row) => [row.TicketID, row]));
const statuses = ['Open', 'InProgress', 'Resolved'];
const priorities = ['Low', 'Medium', 'High'];

export function canEditSupport(role) {
  return role === 'manager' || role === 'service';
}

export function followUpStatus(ticket, reference = supportReference) {
  if (ticket.Status === 'Resolved') return 'Tamamlandı';
  if (!ticket.FollowUpDate) return 'Takip planlanmadı';
  const remaining = dayDistance(reference, ticket.FollowUpDate);
  if (remaining < 0) return 'Gecikti';
  if (remaining === 0) return 'Bugün';
  return remaining <= 3 ? 'Yaklaşıyor' : 'Planlandı';
}

export function supportUpdate(current, input) {
  const { Status, Priority, Assignee, ActionNotes, ResolutionNotes, FollowUpDate } = input;
  if (!statuses.includes(Status) || !priorities.includes(Priority) || !supportAgents.includes(Assignee)) {
    throw new Error('Geçerli bir durum, öncelik ve sorumlu seçin.');
  }
  if (typeof ActionNotes !== 'string' || !ActionNotes.trim() || ActionNotes.length > 2000 ||
      typeof ResolutionNotes !== 'string' || ResolutionNotes.length > 2000) {
    throw new Error('Ekip işlemini doldurun ve notları 2.000 karakterle sınırlayın.');
  }
  if (FollowUpDate !== '' && (!isCrmDate(FollowUpDate) || FollowUpDate < dateOf(current.CreatedAt) || !FollowUpDate.startsWith('2027-'))) {
    throw new Error('Takip tarihi 2027 içinde ve talep açılış gününde veya sonrasında olmalıdır.');
  }
  if (Status === 'Resolved' && !ResolutionNotes.trim()) throw new Error('Çözülen talep için çözüm açıklaması girin.');
  return {
    Status, Priority, Assignee, ActionNotes: ActionNotes.trim(), FollowUpDate,
    ResolutionNotes: Status === 'Resolved' ? ResolutionNotes.trim() : null,
    ResolvedAt: Status === 'Resolved' ? current.ResolvedAt ?? endOfDay(supportReference) : null,
  };
}

function readChanges(storage) {
  const valid = Object.create(null);
  try {
    if (!storage) return valid;
    const raw = storage.getItem(storageKey);
    const entries = raw === null ? {} : JSON.parse(raw);
    for (const [id, value] of Object.entries(entries ?? {})) {
      const original = baselineById.get(id);
      if (!original) continue;
      try {
        const current = value.ResolvedAt === original.ResolvedAt || value.ResolvedAt === endOfDay(supportReference)
          ? { ...original, ResolvedAt: value.ResolvedAt } : { ...original, ResolvedAt: null };
        valid[id] = supportUpdate(current, { ...value, ResolutionNotes: value.ResolutionNotes ?? '' });
      } catch { /* A damaged entry cannot replace the validated baseline. */ }
    }
  } catch { /* Invalid or unavailable storage leaves the baseline usable. */ }
  return valid;
}

export function createSupportRepository(storage) {
  const listeners = new Set();
  let changes = readChanges(storage);
  let snapshot = baseline.map((row) => ({ ...row, ...changes[row.TicketID] }));
  function refresh(next) {
    changes = next;
    snapshot = baseline.map((row) => ({ ...row, ...changes[row.TicketID] }));
    listeners.forEach((listener) => listener());
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    refresh: () => refresh(readChanges(storage)),
    save(id, input, role, expected) {
      if (!canEditSupport(role)) throw new Error('Bu talebi düzenleme yetkiniz yok.');
      const original = baselineById.get(id);
      if (!original) throw new Error('Talep bulunamadı.');
      if (!storage) throw new Error('Tarayıcı deposu kullanılamıyor.');
      const latest = readChanges(storage);
      const current = { ...original, ...latest[id] };
      if (expected && Object.keys(current).some((key) => current[key] !== expected[key])) {
        refresh(latest);
        throw new Error('Talep başka bir oturumda değişti. Ayrıntıyı yeniden açın.');
      }
      const next = { ...latest, [id]: supportUpdate(current, input) };
      storage.setItem(storageKey, JSON.stringify(next));
      refresh(next);
    },
  };
}

function browserStorage() {
  try { return globalThis.localStorage; } catch { return undefined; }
}

export const supportRepository = createSupportRepository(browserStorage());
globalThis.addEventListener?.('storage', (event) => {
  if (event.key === storageKey || event.key === null) supportRepository.refresh();
});

export function ticketRowsForKpis(rows) {
  return rows.map(({ ActionNotes, Assignee, FollowUpDate, ...ticket }) => ticket);
}
