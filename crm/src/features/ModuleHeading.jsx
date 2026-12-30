import { BarChart3, CalendarCheck, CheckCircle2, CircleAlert, GraduationCap, Headset, Megaphone, Store, UsersRound } from 'lucide-react';
import { crmData } from '../data/crmData';
import { profile } from '../analytics/dashboardData';
import { formatCount } from './recordPresentation';

function count(rows, key, value) {
  return rows.filter((row) => row[key] === value).length;
}

const { Customers, BusinessPartners, MealPlans, Campaigns } = crmData;
const summaries = {
  Customers: [
    ['Toplam müşteri', Customers.length, UsersRound],
    ['Öğrenci müşteriler', count(Customers, 'CustomerType', 'Student'), GraduationCap],
    ['İş ortakları', BusinessPartners.length, Store],
  ],
  MealPlans: [
    ['Toplam plan', MealPlans.length, BarChart3],
    ['Tamamlanan plan', count(MealPlans, 'PlanStatus', 'Completed'), CalendarCheck],
    ['Kaydedilen plan', count(MealPlans, 'PlanStatus', 'Saved'), CheckCircle2],
  ],
  Marketing: [
    ['Toplam kampanya', Campaigns.length, Megaphone],
    ['Tamamlanan kampanya', count(Campaigns, 'Status', 'Completed'), CheckCircle2],
    ['Aktif kampanya', count(Campaigns, 'Status', 'Active'), BarChart3],
  ],
  Analytics: [
    ['Müşteri kaydı', Customers.length, UsersRound],
    ['Tam harcama kayıtlı plan', profile.spend.complete, CalendarCheck],
    ['Kesintisiz aktif işletme', profile.sustainedPartners, Store],
  ],
};

export function ModuleHeading({ id, title, description, icon: Icon, tickets = crmData.Tickets }) {
  const stats = id === 'Service' ? [
    ['Toplam destek talebi', tickets.length, Headset],
    ['Çözülen talep', count(tickets, 'Status', 'Resolved'), CheckCircle2],
    ['Yüksek öncelikli talep', count(tickets, 'Priority', 'High'), CircleAlert],
  ] : summaries[id];
  return (
    <>
      <header className="module-hero" data-module={id}>
        <div className="module-hero-copy">
          <span className="module-hero-icon"><Icon size={23} strokeWidth={1.7} aria-hidden="true" /></span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <Icon className="module-hero-art" strokeWidth={1} aria-hidden="true" />
      </header>
      <dl className="module-summary" aria-label={`${title} özeti · tüm kayıtlar`}>
        {stats.map(([label, value, SummaryIcon]) => (
          <div className="card module-stat" key={label}>
            <dt><SummaryIcon size={17} aria-hidden="true" /><span>{label}</span></dt>
            <dd>{formatCount(value)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
