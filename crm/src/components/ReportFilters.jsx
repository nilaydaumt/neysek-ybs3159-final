import { RotateCcw } from 'lucide-react';
import { defaultReportFilters } from '../analytics/overview';
import { usageChannels } from '../domain/businessRules';
import { simulation } from '../domain/simulation';
import { FilterSelect } from './Ui';

const channelOptions = [
  { value: '', label: 'Tüm kanallar' },
  ...usageChannels.map((value) => ({ value, label: value === 'Web' ? 'Web' : 'Mobil' })),
];
const customerOptions = [
  { value: '', label: 'Tüm müşteri türleri' }, { value: 'Student', label: 'Öğrenci' },
  { value: 'Traveler', label: 'Gezgin' }, { value: 'Business', label: 'İşletme' },
];

export function ReportFilters({ filters, onChange }) {
  const update = (field, value) => onChange({
    ...filters, [field]: value, ...(field === 'type' && value === 'Business' ? { channel: '' } : {}),
  });
  return (
    <fieldset className="card report-filters overview-filters" aria-describedby="report-filter-note">
      <legend className="sr-only">Rapor filtreleri</legend>
      <div className="report-fields">
        <label className="field">Başlangıç tarihi<input type="date" min={simulation.dataStart} max={simulation.dataEnd}
          value={filters.start} onChange={(event) => update('start', event.target.value)} /></label>
        <label className="field">Bitiş tarihi<input type="date" min={simulation.dataStart} max={simulation.dataEnd}
          value={filters.end} onChange={(event) => update('end', event.target.value)} /></label>
        <FilterSelect label="Müşteri türü" options={customerOptions} value={filters.type}
          onChange={(event) => update('type', event.target.value)} />
        <FilterSelect label="Kullanım kanalı" options={channelOptions} value={filters.channel}
          disabled={filters.type === 'Business'} onChange={(event) => update('channel', event.target.value)} />
        <button type="button" className="button secondary report-reset" onClick={() => onChange(defaultReportFilters)}>
          <RotateCcw size={16} aria-hidden="true" /> Filtreleri sıfırla
        </button>
      </div>
      <p className="muted" id="report-filter-note">{filters.type === 'Business'
        ? 'Kullanım kanalı işletme ve destek göstergelerine uygulanmaz.'
        : 'Kullanım kanalı yalnızca bireysel plan ve kullanım göstergelerini etkiler.'}</p>
    </fieldset>
  );
}
