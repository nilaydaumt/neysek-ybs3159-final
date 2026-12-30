import { defaultReportFilters, partnerStageLabels, validateReportFilters } from './overview.js';

export const kpiDefinitions = {
  plans: { title: 'Geçerli yemek planı sayısı', unit: 'plan', method: 'Geçerli günlük planlar', route: 'meal-plans' },
  active: { title: 'Aktif bireysel müşteri', unit: 'müşteri', method: 'Öğrenci 30 gün · gezgin 120 gün', route: 'customers' },
  activated: { title: 'Yeni aktive olan müşteri', unit: 'müşteri', method: 'İlk geçerli plan seçili dönemde', route: 'customers' },
  repeat: { title: 'Tekrar kullanım oranı', unit: 'percent', method: 'En az iki farklı günde plan yapanlar', route: 'customers' },
  budget: { title: 'Bütçeye uyum oranı', unit: 'percent', method: 'Tam harcama kaydı olan planlar', route: 'meal-plans' },
  partners: { title: 'Aktif işletme', unit: 'işletme', method: 'Listelenmiş ve son 60 günde temas var', route: 'customers/b2b', unfiltered: true },
  open: { title: 'Açık destek talebi', unit: 'talep', method: 'Dönem sonundaki açık talepler', route: 'service', unfiltered: true },
  resolution: { title: 'Ortalama çözüm süresi', unit: 'saat', method: 'Dönemde çözülen taleplerin ortalaması', route: 'service', unfiltered: true },
};

export const chartDefinitions = {
  trend: { title: 'Yemek planı trendi', route: 'meal-plans', table: 'MealPlans' },
  expenses: { title: 'Planlanan ve gerçekleşen harcama', route: 'meal-plans', table: 'MealPlans' },
  categories: { title: 'Yemek kategorilerine göre tercih', route: 'meal-plans', table: 'MealPlanItems' },
  newExisting: { title: 'Yeni ve mevcut müşteri karşılaştırması', route: 'customers', table: 'Customers' },
  stages: { title: 'İş ortaklığı aşamaları', route: 'customers/b2b', table: 'BusinessPartners' },
};

const groupNames = {
  all: 'İlgili kayıtlar', repeat: 'Tekrar kullananlar', users: 'En az bir plan yapanlar',
  compliant: 'Bütçeye uyanlar', over: 'Bütçeyi aşanlar', incomplete: 'Eksik harcama kaydı',
  active: 'Aktif işletmeler', sustained: 'Kesintisiz aktif alt grup',
  open: 'Açık talepler', inProgress: 'İşlemdeki talepler', unverified: 'Durumu doğrulanamayan talepler',
};

export const seriesLabels = {
  Student: 'Öğrenci', Traveler: 'Gezgin', planned: 'Planlanan', actual: 'Net gerçekleşen',
  new: 'Yeni aktive', existing: 'Mevcut',
};

function scopeParams(filters) {
  return new URLSearchParams({ start: filters.start, end: filters.end, type: filters.type, channel: filters.channel });
}

export function readReportRoute(hash) {
  const [path, query = ''] = hash.split('?');
  const params = new URLSearchParams(query);
  const picked = Object.fromEntries(Object.keys(defaultReportFilters).map((key) => [key, params.get(key) ?? defaultReportFilters[key]]));
  if (picked.type === 'Business') picked.channel = '';
  const filters = validateReportFilters(picked) ? defaultReportFilters : picked;
  return { path, filters, detail: params.get('detail'), bucket: params.get('bucket'), series: params.get('series') };
}

export function overviewHref(filters) {
  return `#/overview?${scopeParams(filters)}`;
}

export function reportHref(filters, key, bucket, series) {
  const definition = kpiDefinitions[key] ?? chartDefinitions[key];
  const params = scopeParams(filters);
  params.set('detail', key);
  if (bucket) params.set('bucket', bucket);
  if (series) params.set('series', series);
  return `#/${definition.route}?${params}`;
}

export function selectReportDetail(report, key, bucket, series) {
  const kpi = kpiDefinitions[key];
  if (kpi) {
    const item = report.kpis[key];
    if (!item?.groups) return null;
    return {
      key, title: kpi.title, status: item.status,
      table: kpi.route === 'meal-plans' ? 'MealPlans' : kpi.route === 'service' ? 'Tickets'
        : key === 'partners' ? 'BusinessPartners' : 'Customers',
      groups: Object.entries(item.groups).map(([id, ids]) => ({ id, label: groupNames[id], ids })),
    };
  }
  const chart = chartDefinitions[key];
  if (!chart) return null;
  if (key === 'stages') {
    const selected = report.charts.stages.find(({ id }) => id === bucket);
    if (!report.b2b || !selected) return null;
    return {
      key, table: chart.table, title: partnerStageLabels[bucket],
      groups: [
        { id: 'all', label: 'Aşamadaki işletmeler', ids: selected.ids },
        ...(bucket === 'Listed-active' ? [{ id: 'sustained', label: groupNames.sustained, ids: selected.sustained }] : []),
      ],
    };
  }
  if (!report.b2c || report.periodUncertain || (key === 'newExisting' && report.activationUncertain)) return null;
  const selected = report.charts[key].find(({ id }) => id === bucket);
  const point = key === 'categories' ? selected : selected?.series.find(({ id }) => id === series);
  if (!point) return null;
  const subtitle = key === 'categories' ? bucket : `${selected.label ?? seriesLabels[bucket]} · ${seriesLabels[series]}`;
  return {
    key, table: chart.table, title: `${chart.title} · ${subtitle}`,
    groups: [{ id: 'all', label: 'İlgili kayıtlar', ids: point.ids }],
  };
}
