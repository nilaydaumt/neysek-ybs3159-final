import { useContext } from 'react';
import { Role } from '../features/Profile';
import { Export } from './WorkspaceTools';
import { fold } from '../features/enterprise';
import { Avatar } from './Premium';
import { Profile } from '../features/Profile';
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { displayField, formatCount } from '../features/recordPresentation';
import { DataTable, EmptyState, FilterSelect, SearchField } from './Ui';

const collator = new Intl.Collator('tr', { numeric: true });
const normalize = fold;

const badgeValues = {
  Student: 'green',
  Traveler: 'amber',
  Business: 'navy',
  Enabled: 'green',
  Archived: 'neutral',
  Draft: 'neutral',
  Saved: 'blue',
  Completed: 'green',
  Cancelled: 'alert',
  Planned: 'navy',
  Active: 'green',
  Open: 'amber',
  InProgress: 'amber',
  Resolved: 'green',
  Low: 'blue',
  Medium: 'amber',
  High: 'alert',
};
const segmentTones = {
  Sadık: 'green',
  'Tekrar kullanıyor': 'navy',
  Aktif: 'green',
  'Pasifleşme riski': 'amber',
  'Aktivasyon bekliyor': 'neutral',
};

function badge(label, tone) {
  return tone ? (
    <span className="record-badge" data-tone={tone}>
      {label}
    </span>
  ) : (
    label
  );
}

const badgeFields = new Set(['CustomerType', 'TargetCustomerType', 'Status', 'PlanStatus', 'Priority']);

export function RecordList({ title, columns, rows, rowKey, icon, empty, searchLabel, filter, reference }) {
  const role = useContext(Role);
  const [query, setQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('');
  const [sort, setSort] = useState(null);
  const [recordKey, setRecordKey] = useState(null);
  const [pageSize, setSize] = useState(10);
  const [page, setPage] = useState(0);
  const displayColumns = columns.map((column) => ({
    ...column,
    render: column.render ?? ((row) => displayField(column.key, row[column.key])),
  }));
  const tableColumns = displayColumns.map((column) => {
    if (['DisplayName', 'BusinessName'].includes(column.key))
      return {
        ...column,
        render: (r) => (
          <span className="clientName">
            <Avatar name={r[column.key]} />
            {r[column.key]}
          </span>
        ),
      };
    if (column.key === 'CampaignName')
      return {
        ...column,
        render: (r) => (
          <button className="text-button" onClick={() => setRecordKey(r[rowKey])}>
            {r.CampaignName}
          </button>
        ),
      };
    if (column.key === 'Segment')
      return { ...column, render: (r) => badge(r.Segment, segmentTones[r.Segment]) };
    if (column.key === 'FollowUpStatus')
      return {
        ...column,
        render: (r) =>
          badge(
            r.FollowUpStatus,
            { Gecikti: 'alert', Bugün: 'amber', Yaklaşıyor: 'amber', Tamamlandı: 'green' }[
              r.FollowUpStatus
            ],
          ),
      };
    if (column.present) return { ...column, render: (row) => column.present(column.render(row)) };
    if (!badgeFields.has(column.key)) return column;
    return { ...column, render: (row) => badge(column.render(row), badgeValues[row[column.key]]) };
  });
  const hasRows = rows.length > 0;
  const term = normalize(query.trim());
  const visibleRows = rows.filter((row) => {
    const matchesSearch =
      !term ||
      normalize(row[rowKey]).includes(term) ||
      displayColumns.some(
        ({ key, render }) => normalize(row[key]).includes(term) || normalize(render(row)).includes(term),
      );
    const matchesFilter = !selectedFilter || String(row[filter.key]) === selectedFilter;
    return matchesSearch && matchesFilter;
  });

  if (sort) {
    visibleRows.sort((left, right) => {
      const a = left[sort.key];
      const b = right[sort.key];
      const order =
        typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(a ?? '', b ?? '');
      return sort.direction === 'ascending' ? order : -order;
    });
  }

  function changeSort(key) {
    const direction = sort?.key === key && sort.direction === 'ascending' ? 'descending' : 'ascending';
    setSort({ key, direction });
    setPage(0);
  }

  const pageCount = Math.ceil(visibleRows.length / pageSize);
  const pageIndex = Math.min(page, Math.max(0, pageCount - 1));
  const offset = pageIndex * pageSize;
  return (
    <>
      {searchLabel && (
        <div className="table-tools">
          <SearchField
            label={searchLabel}
            placeholder="Ara…"
            value={query}
            disabled={!hasRows}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
          />
          {filter && (
            <FilterSelect
              label={filter.label}
              value={selectedFilter}
              disabled={!hasRows}
              onChange={(event) => {
                setSelectedFilter(event.target.value);
                setPage(0);
              }}
              options={[{ value: '', label: 'Tümü' }, ...filter.options]}
            />
          )}
        </div>
      )}
      {searchLabel && (term || selectedFilter) && (
        <div className="pills">
          <button
            onClick={() => {
              setQuery('');
              setSelectedFilter('');
              setPage(0);
            }}
          >
            Aramayı temizle ×
          </button>
        </div>
      )}
      <DataTable
        caption={title}
        columns={tableColumns}
        rows={visibleRows.slice(offset, offset + pageSize)}
        getRowKey={(row) => row[rowKey]}
        sort={sort}
        onSort={hasRows ? changeSort : undefined}
        onDetail={hasRows ? (row) => setRecordKey(row[rowKey]) : undefined}
        empty={
          <EmptyState icon={icon} title={hasRows ? 'Eşleşen kayıt yok' : empty}>
            {hasRows
              ? 'Başka bir arama veya filtre deneyin.'
              : empty === 'Eşleşen kayıt yok'
                ? 'Filtreleri sıfırlayın veya grafik seçimini kaldırın.'
                : 'Bu kapsamda kayıt bulunmuyor.'}
          </EmptyState>
        }
      />
      {hasRows && (
        <div className="list-pagination">
          <p role="status">
            {visibleRows.length
              ? `${formatCount(offset + 1)}–${formatCount(Math.min(offset + pageSize, visibleRows.length))} / `
              : ''}
            {formatCount(visibleRows.length)} kayıt
          </p>
          {role === 'manager' && visibleRows.length > 0 && (
            <Export rows={visibleRows} columns={displayColumns} />
          )}
          <select
            aria-label="Sayfa boyutu"
            value={pageSize}
            onChange={(e) => {
              setSize(+e.target.value);
              setPage(0);
            }}
          >
            {[10, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n} kayıt
              </option>
            ))}
          </select>
          {pageCount > 1 && (
            <div className="pagination-controls">
              <button
                type="button"
                className="icon-button"
                disabled={pageIndex === 0}
                onClick={() => setPage(pageIndex - 1)}
                aria-label="Önceki sayfa"
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-button"
                disabled={pageIndex + 1 >= pageCount}
                onClick={() => setPage(pageIndex + 1)}
                aria-label="Sonraki sayfa"
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
      {recordKey && (
        <Profile field={rowKey} id={recordKey} reference={reference} close={() => setRecordKey(null)} />
      )}
    </>
  );
}
