import { acquisitionChannels, campaignChannels } from '../../domain/businessRules.js';
import { dateOf } from '../../domain/crmDates.js';
import { simulation } from '../../domain/simulation.js';
import { partnerStages } from '../schema.js';
import { at, daysBetween, id, shiftDay } from './random.js';
import { catalog, monthlyAcquisition } from './scenario.js';

const kinds = ['Student', 'Traveler', 'Business'];

export function generatePeople(data, random) {
  let individualCount = 0;
  for (const [monthIndex, quotas] of monthlyAcquisition.entries()) {
    const month = id('2027-', monthIndex + 1, 2);
    const monthEnd = new Date(Date.UTC(2027, monthIndex + 1, 0)).toISOString().slice(0, 10);
    const dates = daysBetween(`${month}-01`, monthEnd);
    for (const [kindIndex, count] of quotas.entries()) {
      const CustomerType = kinds[kindIndex];
      const business = CustomerType === 'Business';
      for (let index = 0; index < count; index++) {
        const CustomerID = id('C', data.Customers.length + 1);
        const City = random.pick(business ? ['Bandırma', 'Bandırma', 'Balıkesir'] : ['Bandırma', 'Bandırma', 'Bandırma', 'Balıkesir', 'Çanakkale']);
        const businessName = business ? id('İşletme ', data.BusinessPartners.length + 1) : null;
        data.Customers.push({
          CustomerID, DisplayName: businessName ?? id('Müşteri ', ++individualCount), CustomerType, City,
          CreatedAt: at(random.pick(dates), random.int(7, 8), random.int(0, 59)),
          AcquisitionChannel: random.pick(acquisitionChannels[business ? 'B2B' : 'B2C']), Status: 'Enabled',
        });
        if (business) data.BusinessPartners.push({
          PartnerID: id('B', data.BusinessPartners.length + 1), CustomerID, BusinessName: businessName,
          BusinessType: random.pick(['Restaurant', 'Cafe']), City,
          District: City === 'Bandırma' ? random.pick(['Merkez', 'Paşabayır', 'Paşakent']) : 'Merkez',
        });
      }
    }
  }
  for (const [ProductID, Category, ProductName, price] of catalog) {
    // İlk ayda kayıtlı işletmelerle sınırlı isteğe bağlı katalog bağlantıları.
    const partner = Number(ProductID.slice(1)) % 4 === 0 ? data.BusinessPartners[(Number(ProductID.slice(1)) / 4 - 1) % 4] : null;
    const customer = partner && data.Customers.find(({ CustomerID }) => CustomerID === partner.CustomerID);
    data.Products.push({
      ProductID, Category, ProductName, PartnerID: partner?.PartnerID ?? null,
      CurrentPriceKurus: price * 100, PriceUpdatedAt: customer ? customer.CreatedAt : at(simulation.dataStart, 0), Active: true,
    });
  }
}

export function generateConsents(data, random) {
  for (const customer of data.Customers) {
    const first = dateOf(customer.CreatedAt);
    for (const channel of campaignChannels) {
      if (random.next() < 0.16) continue;
      const status = random.next() < (channel === 'Email' && customer.CustomerType === 'Business' ? 0.83 : 0.71) ? 'Granted' : 'Denied';
      const add = (day, value) => data.Consents.push({
        ConsentID: id('CN', data.Consents.length + 1), CustomerID: customer.CustomerID, Channel: channel,
        PermissionStatus: value, UpdatedAt: at(day, 9),
      });
      add(first, status);
      const laterDates = daysBetween(shiftDay(first, 8), simulation.dataEnd);
      if (laterDates.length && random.next() < 0.24) {
        add(random.pick(laterDates), status === 'Granted' ? 'Denied' : 'Granted');
      }
    }
  }
}

export function generatePartnerHistory(data, random) {
  const byCustomer = new Map(data.Customers.map((row) => [row.CustomerID, row]));
  const registered = (partner) => dateOf(byCustomer.get(partner.CustomerID).CreatedAt);
  const choose = (pool, count) => random.shuffle(pool).slice(0, count);
  const remove = (list, selected) => list.filter((item) => !selected.includes(item));
  const sustained = choose(data.BusinessPartners.filter((row) => registered(row) <= '2027-07-10'), 18);
  let remaining = remove(data.BusinessPartners, sustained);
  const risk = choose(remaining.filter((row) => registered(row) <= '2027-08-13'), 14);
  remaining = remove(remaining, risk);
  const recent = choose(remaining, 12);
  remaining = remove(remaining, recent);
  const contacted = choose(remaining, 16);
  const routes = [
    ['sustained', sustained], ['risk', risk], ['recent', recent],
    ['contacted', contacted], ['potential', remove(remaining, contacted)],
  ];
  const windows = [];
  const append = (partner, date, hour, event, notes) => {
    data.PartnershipHistory.push({
      HistoryID: id('H', data.PartnershipHistory.length + 1), PartnerID: partner.PartnerID,
      EventDate: at(date, hour), EventType: event, RelationshipStage: partnerStages[event], Notes: notes,
    });
  };

  for (const [group, partners] of routes) {
    for (const [index, partner] of partners.entries()) {
      const registeredDay = registered(partner);
      append(partner, registeredDay, 9, 'Prospect', 'Sentetik iş ortaklığı adayı.');
      if (group === 'potential') continue;
      const contactedDay = shiftDay(registeredDay, random.int(0, 5));
      const firstContact = contactedDay <= simulation.dataEnd ? contactedDay : simulation.dataEnd;
      append(partner, firstContact, 10, 'FirstContact', 'İlk işletme görüşmesi.');
      if (group === 'contacted') continue;

      const earliestListing = shiftDay(firstContact, 1);
      const lower = group === 'recent' && earliestListing < '2027-09-05' ? '2027-09-05' : earliestListing;
      const latest = { sustained: '2027-07-26', risk: '2027-08-22', recent: simulation.dataEnd }[group];
      const options = daysBetween(lower, latest);
      const listed = options.length ? random.pick(options.slice(0, 12)) : latest;
      append(partner, listed, 11, 'FreeListing', 'Ücretsiz listeleme.');
      append(partner, listed, 12, 'MenuVerified', 'Listeleme gününde menü doğrulandı.');

      let after = listed;
      if (group === 'sustained') {
        for (let day = shiftDay(listed, 35); day <= simulation.dataEnd; day = shiftDay(day, 35)) {
          append(partner, day, 13, 'PriceUpdated', 'Düzenli referans fiyat kontrolü.');
        }
      } else if (group === 'recent' && index < 4 && listed <= '2027-10-19') {
        append(partner, shiftDay(listed, 3), 13, 'Suspended', 'Geçici askıya alma.');
        after = shiftDay(listed, 7);
        append(partner, after, 11, 'Reactivated', 'Ücretsiz listeleme yeniden açıldı.');
        append(partner, after, 12, 'MenuVerified', 'Yeniden açılışta menü kontrolü.');
      }
      const last = group === 'risk' ? '2027-08-29' : simulation.dataEnd;
      windows.push({ partner, dates: random.shuffle(daysBetween(after, last)) });
    }
  }

  // Temaslar, grubun geçerli zaman aralığında eklenir. Geç kayıtlar risk grubuna alınmaz.
  let remainingEvents = 400 - data.PartnershipHistory.length;
  while (remainingEvents > 0) {
    let added = 0;
    for (const { partner, dates } of random.shuffle(windows)) {
      if (!dates.length || remainingEvents === 0) continue;
      const event = random.pick(['MeaningfulContact', 'MenuVerified', 'PriceUpdated']);
      append(partner, dates.pop(), 15, event, 'İşletme ile içerik ve ilişki kontrolü.');
      added++;
      remainingEvents--;
    }
    if (!added) break;
  }
  data.PartnershipHistory.sort((left, right) => left.EventDate.localeCompare(right.EventDate));
}
