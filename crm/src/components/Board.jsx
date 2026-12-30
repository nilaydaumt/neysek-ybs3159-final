import { fold } from '../features/enterprise';
import { ContextInsight } from '../features/Actions';
import { useEffect } from 'react';
const filtersByView = new Map();
import { useState, useRef } from 'react';
import { FilterSelect, SearchField } from './Ui';
import { RecordList } from './RecordList';
import { labelFor } from '../features/recordPresentation';
import { ListFilter } from 'lucide-react';
export function Board({
  memoryKey = undefined,
  revision,
  title,
  rows,
  rowKey,
  fields,
  filters,
  children,
  dates,
  searchLabel,
  extra,
  reset,
  reference,
}) {
  const cacheKey = memoryKey ?? title;
  const [values, set] = useState(() => filtersByView.get(cacheKey)?.values || {});

  const [picked, pick] = useState(null);
  const selection = picked?.revision === revision ? picked : null;
  const [advanced, expand] = useState(() => filtersByView.get(cacheKey)?.advanced || false);
  useEffect(() => {
    filtersByView.set(cacheKey, { values, advanced });
  }, [cacheKey, values, advanced]);
  const list = useRef();
  const update = (k, v) => {
    set({ ...values, [k]: v });
    pick(null);
  };
  const filtered = rows.filter((row) =>
    Object.entries(values).every(([k, v]) => {
      if (!v) return true;
      if (k === 'start') return row.PlanDate >= v;
      if (k === 'end') return row.PlanDate <= v;
      if (k === 'search')
        return [rowKey, ...Object.keys(fields)].some((key) =>
          [row[key], labelFor(row[key])].some((x) => fold(x).includes(fold(v))),
        );
      return row[k] === v;
    }),
  );
  function choose(label, group) {
    const ids = new Set(group.map((r) => r[rowKey]));
    pick({ revision, label, ids, top: window.scrollY });
    requestAnimationFrame(() => list.current?.focus());
  }
  const shown = selection ? filtered.filter((r) => selection.ids.has(r[rowKey])) : filtered;
  return (
    <>
      <div className="card boardTools">
        {extra}
        {dates &&
          ['start', 'end'].map((k, i) => (
            <label className="field" key={k}>
              {i ? 'Bitiş' : 'Başlangıç'}
              <input
                type="date"
                min="2027-01-01"
                max="2027-10-31"
                value={values[k] || ''}
                onChange={(e) => update(k, e.target.value)}
              />
            </label>
          ))}
        {Object.entries(filters)
          .slice(0, advanced ? undefined : 2)
          .map(([k, label]) => (
            <FilterSelect
              key={k}
              label={label}
              value={values[k] || ''}
              onChange={(e) => update(k, e.target.value)}
              options={['', ...new Set(rows.map((r) => r[k]).concat(values[k]).filter(Boolean))].map((v) => ({
                value: v,
                label: labelFor(v) || 'Tümü',
              }))}
            />
          ))}
        <SearchField
          label={searchLabel}
          value={values.search || ''}
          placeholder="Ara…"
          onChange={(e) => update('search', e.target.value)}
        />
        {Object.keys(filters).length > 2 && (
          <button
            className="button secondary advanced"
            aria-expanded={advanced}
            onClick={() => expand(!advanced)}
          >
            <ListFilter size={15} />
            {advanced ? 'Daha az' : 'Diğer filtreler'}
          </button>
        )}
        <button
          className="button secondary"
          onClick={() => {
            filtersByView.delete(cacheKey);
            set({});
            pick(null);
            reset?.();
          }}
        >
          Sıfırla
        </button>
      </div>
      {Object.values(values).some(Boolean) && (
        <div className="pills">
          {Object.entries(values)
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <button key={k} onClick={() => update(k, '')}>
                {filters[k] || { start: 'Başlangıç', end: 'Bitiş', search: 'Arama' }[k]} · {labelFor(v)} ×
              </button>
            ))}
        </div>
      )}
      {values.start > values.end && values.end && (
        <p role="alert">Bitiş tarihi başlangıçtan önce olamaz.</p>
      )}
      <ContextInsight field={rowKey} rows={filtered} pick={choose} />
      {children(filtered, choose, values)}
      <section ref={list} tabIndex={-1} className="card record-section">
        <div className="panel-heading">
          <h2 aria-live="polite">
            {title} · {shown.length} / {rows.length}
          </h2>
          {selection && (
            <button
              className="text-button returnSelection"
              onClick={() => {
                pick(null);
                requestAnimationFrame(() => window.scrollTo(0, selection.top));
              }}
            >
              {selection.label} · Seçimi kaldır ve geri dön
            </button>
          )}
        </div>
        <RecordList
          key={JSON.stringify(values) + picked?.label}
          reference={reference}
          title={title}
          rows={shown}
          rowKey={rowKey}
          icon={ListFilter}
          empty="Eşleşen kayıt yok"
          columns={Object.entries(fields).map(([key, label]) =>
            typeof label === 'string' ? { key, label } : { key, ...label },
          )}
        />
      </section>
    </>
  );
}
