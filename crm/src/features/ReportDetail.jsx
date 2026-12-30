import { ArrowLeft, ChartNoAxesCombined } from 'lucide-react';
import { calculateOverview } from '../analytics/overview';
import { overviewSource } from '../analytics/overviewSource';
import { overviewHref, selectReportDetail } from '../analytics/overviewLinks';
import { metricQuality } from '../analytics/reportQuality';
import { ErrorState, LoadingState, PageHeading } from '../components/Ui';
import { RecordList } from '../components/RecordList';
import { crmData, initialDataValidation } from '../data/crmData';
import { useState } from 'react';
import { labelFor } from './recordPresentation';

const config = {
  Customers: ['CustomerID', { CustomerID: 'Müşteri numarası', DisplayName: 'Ad', CustomerType: 'Tür', City: 'Şehir' }],
  MealPlans: ['MealPlanID', { MealPlanID: 'Plan numarası', CustomerID: 'Müşteri numarası', PlanDate: 'Tarih', BudgetKurus: 'Bütçe', PlanStatus: 'Durum' }],
  BusinessPartners: ['PartnerID', { PartnerID: 'İş ortağı numarası', BusinessName: 'İşletme', BusinessType: 'Tür', City: 'Şehir' }],
  Tickets: ['TicketID', { TicketID: 'Talep numarası', CustomerID: 'Müşteri numarası', Category: 'Kategori', Priority: 'Öncelik', Status: 'Durum' }],
  MealPlanItems: ['MealPlanItemID', { MealPlanItemID: 'Kalem numarası', MealPlanID: 'Plan numarası', Category: 'Kategori', Quantity: 'Miktar', UnitPriceAtPlanKurus: 'Birim fiyat' }],
};
const maps = Object.fromEntries(Object.entries(config).map(([table, [key]]) => [
  table, new Map(crmData[table].map((row) => [row[key], row])),
]));

const date = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeZone: 'Europe/Istanbul' });

export function ReportDetail({ source = overviewSource, tickets = crmData.Tickets, route, quality, qualityPending }) {
  const [selected, setSelected] = useState(null);
  const report = calculateOverview(source, route.filters);
  const detail = selectReportDetail(report, route.detail, route.bucket, route.series);
  const scopeQuality = metricQuality(route.detail, quality, initialDataValidation);
  const { start, end, type, channel } = route.filters;
  const period = date.formatRange(new Date(start), new Date(end));
  const group = detail?.groups.find(({ id }) => selected === id) ?? detail?.groups[0];

  return (
    <>
      <a href={overviewHref(route.filters)} className="quality-back"><ArrowLeft size={16} aria-hidden="true" /> Rapor kapsamına dön</a>
      <PageHeading title={detail?.title ?? 'Rapor ayrıntısı'} description={`${period} · ${type ? labelFor(type) : 'Tüm müşteri türleri'} · ${channel ? labelFor(channel) : 'Tüm kanallar'}`} icon={ChartNoAxesCombined} />
      {qualityPending ? <LoadingState>Rapor kapsamı kontrol ediliyor…</LoadingState>
        : scopeQuality.blocked ? <ErrorState>{scopeQuality.reason} {scopeQuality.exclusions} dışlanan kayıt.</ErrorState>
          : !group ? <ErrorState>Bu rapor ayrıntısı mevcut kapsamda bulunamadı.</ErrorState>
            : <section className="card record-section" aria-label="Rapor kayıtları">
              {detail.status === 'unknown' && <p className="quality-note">Geçmiş açık/işlemde ayrımı doğrulanamıyor. Aşağıda durumu belirsiz çözülmemiş talepler yer alıyor.</p>}
              <div className="report-detail-groups" aria-label="Kayıt grupları">
                {detail.groups.map((entry) => <button type="button" key={entry.id} className="button secondary"
                  aria-pressed={group.id === entry.id} onClick={() => setSelected(entry.id)}>{entry.label} · {entry.ids.length}</button>)}
              </div>
              <RecordList key={group.id} title={group.label} icon={ChartNoAxesCombined} empty="Bu grupta kayıt yok"
                columns={Object.entries(config[detail.table][1]).map(([key, label]) => ({
                  key, label, ...(detail.status === 'unknown' && key === 'Status' ? { render: () => 'Doğrulanamıyor' } : {}),
                }))}
                rows={group.ids.map((id) => detail.table === 'Tickets' ? tickets.find(({ TicketID }) => TicketID === id) : maps[detail.table].get(id)).filter(Boolean)}
                rowKey={config[detail.table][0]} searchLabel="Rapor kayıtlarında ara" reference={route.filters.end} />
            </section>}
    </>
  );
}
