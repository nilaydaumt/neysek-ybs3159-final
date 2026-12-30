import { useEffect, useId, useRef } from 'react';
import {
  ArrowDown,
  ArrowDownUp,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  CheckCircle2,
  CircleAlert,
  Inbox,
  LoaderCircle,
  Search,
  X,
} from 'lucide-react';

export function EmptyState({ title = 'Henüz kayıt yok', children, icon: Icon = Inbox }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={24} aria-hidden="true" />
      </span>
      <p className="empty-title">{title}</p>
      {children && <p className="empty-description">{children}</p>}
    </div>
  );
}

export function ErrorState({ children }) {
  return (
    <div className="feedback" role="alert">
      <CircleAlert aria-hidden="true" />
      {children}
    </div>
  );
}

export function SuccessState({ children }) {
  return (
    <div className="feedback success" role="status">
      <CheckCircle2 aria-hidden="true" />
      {children}
    </div>
  );
}

export function PageHeading({ title, description, icon: Icon }) {
  return (
    <header className="page-heading">
      <span className="page-icon">
        <Icon size={26} strokeWidth={1.65} aria-hidden="true" />
      </span>
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </header>
  );
}

export function LoadingState({ children = 'Yükleniyor…' }) {
  return (
    <div className="feedback" role="status">
      <LoaderCircle className="spin" aria-hidden="true" />
      {children}
    </div>
  );
}

export function StatusBadge({ children }) {
  return (
    <span className="status">
      <span aria-hidden="true" />
      {children}
    </span>
  );
}

export function KpiCard({ title, value, detail, icon: Icon, accent = 'green', href }) {
  return (
    <article className="card kpi">
      <span className={`tile-icon ${accent}`}>
        <Icon size={19} aria-hidden="true" />
      </span>
      <h3>
        {href ? (
          <a className="kpi-link" href={href}>
            {title}
            <ArrowRight size={15} aria-hidden="true" />
          </a>
        ) : (
          title
        )}
      </h3>
      <p className="kpi-value">
        {value ?? (
          <span>
            <span aria-hidden="true">—</span>
            <span className="sr-only">Veri yok</span>
          </span>
        )}
      </p>
      <p className="muted">{detail}</p>
    </article>
  );
}

export function ChartPanel({ title, description, children, heading: Heading = 'h3' }) {
  return (
    <section className="card panel chart-panel">
      <div className="panel-heading">
        <Heading>{title}</Heading>
        {description && <p>{description}</p>}
      </div>
      <div className="chart-body">{children}</div>
    </section>
  );
}

export function DataTable({ caption, columns, rows, getRowKey, empty, sort, onSort, onDetail }) {
  return (
    <div className="table-scroll" role="region" aria-label={caption} tabIndex={0}>
      <table>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map(({ key, label }) => {
              const direction = sort?.key === key ? sort.direction : undefined;
              const SortIcon =
                direction === 'ascending' ? ArrowUp : direction === 'descending' ? ArrowDown : ArrowDownUp;
              return (
                <th
                  className={/Kurus$|^Roi$|^Quantity$/.test(key) ? 'numeric' : ''}
                  key={key}
                  scope="col"
                  aria-sort={direction}
                >
                  <button
                    type="button"
                    className="sort-button"
                    disabled={!onSort}
                    onClick={() => onSort(key)}
                  >
                    {label}
                    <SortIcon size={14} aria-hidden="true" />
                  </button>
                </th>
              );
            })}
            {onDetail && <th scope="col">Ayrıntı</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={getRowKey(row)}
              className={
                row.TicketID &&
                row.Status !== 'Resolved' &&
                (row.Priority === 'High' || row.FollowUpStatus === 'Gecikti')
                  ? 'urgent'
                  : undefined
              }
            >
              {columns.map(({ key, render }) => (
                <td className={/Kurus$|^Roi$|^Quantity$/.test(key) ? 'numeric' : ''} key={key}>
                  {render ? render(row) : row[key]}
                </td>
              ))}
              {onDetail && (
                <td>
                  <button
                    type="button"
                    className="text-button record-action"
                    onClick={() => onDetail(row)}
                    aria-label={`${getRowKey(row)} ayrıntılarını aç`}
                  >
                    Aç <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                </td>
              )}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={columns.length}>{empty}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function SearchField({ label = 'Ara', ...inputProps }) {
  return (
    <label className="field">
      {label}
      <span className="search-field">
        <Search size={16} aria-hidden="true" />
        <input {...inputProps} type="search" />
      </span>
    </label>
  );
}

export function FilterSelect({ label, options, ...selectProps }) {
  return (
    <label className="field">
      {label}
      <select {...selectProps}>
        {options.map(({ value, label: optionLabel }) => (
          <option key={value} value={value}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Form({ children, onSubmit, ...props }) {
  return (
    <form
      {...props}
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(new FormData(event.currentTarget));
      }}
    >
      {children}
    </form>
  );
}

export function Modal({ open, title, onClose, children }) {
  const dialog = useRef(null);
  const titleId = useId();
  const requestClose = () => {
    if (
      !dialog.current?.querySelector('form[data-dirty]') ||
      window.confirm('Kaydedilmemiş değişiklikler var. Kaydetmeden çıkılsın mı?')
    )
      onClose();
  };
  useEffect(() => {
    const guard = (e) => {
      if (dialog.current?.querySelector('form[data-dirty]')) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.stopPropagation();
        event.preventDefault();
        requestClose();
      }}
    >
      <header className="dialog-heading">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-button" onClick={requestClose} aria-label="Kapat">
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export function DetailPanel({ title, fields, onClose, children }) {
  return (
    <Modal open={Boolean(fields)} title={title} onClose={onClose}>
      <dl className="record-details">
        {fields?.map(({ key, label, value }) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
      {children}
    </Modal>
  );
}

export function ConfirmDialog({ open, title, description, onConfirm, onClose, pending = false, error }) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="muted">{description}</p>
      {error && <ErrorState>{error}</ErrorState>}
      <div className="dialog-actions">
        <button type="button" className="button secondary" onClick={onClose} autoFocus>
          Vazgeç
        </button>
        <button type="button" className="button primary" disabled={pending} onClick={onConfirm}>
          Onayla
        </button>
      </div>
    </Modal>
  );
}
