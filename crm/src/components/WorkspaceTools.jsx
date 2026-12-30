import { createPortal } from 'react-dom';
import { useState, useEffect, useSyncExternalStore, useMemo, useRef } from 'react';
import {
  Search,
  ChevronRight,
  Download,
  CheckCircle2,
  TriangleAlert,
  ArrowUpRight,
  UsersRound,
  Building2,
  CalendarDays,
  Headset,
  Megaphone,
} from 'lucide-react';
import { people, firms, meals } from '../analytics/boards';
import { campaignFinanceRepository } from '../data/campaignFinanceRepository';
import { canSearch, csvText, fold } from '../features/enterprise';
import { displayField, labelFor } from '../features/recordPresentation';
import { Profile, Role } from '../features/Profile';
import { Modal } from './Ui';
const definitions = [
  ['CustomerID', 'Müşteriler', UsersRound, ['DisplayName', 'CustomerType', 'City', 'Segment']],
  ['PartnerID', 'İşletmeler', Building2, ['BusinessName', 'City', 'CustomerID', 'Stage']],
  ['MealPlanID', 'Yemek planları', CalendarDays, ['CustomerID', 'PlanDate', 'PlanStatus']],
  ['CampaignID', 'Kampanyalar', Megaphone, ['CampaignName', 'Channel', 'Status']],
  ['TicketID', 'Destek talepleri', Headset, ['Category', 'CustomerID', 'Status', 'Assignee', 'Priority']],
];
export function GlobalSearch({ role, tickets }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    function keyboard(e) {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault();
        setOpen(true);
      }
    }
    document.addEventListener('keydown', keyboard);
    return () => document.removeEventListener('keydown', keyboard);
  }, []);
  return (
    <>
      <button
        className="lookupTrigger"
        aria-label="Tüm kayıtlarda ara"
        aria-keyshortcuts="Control+k"
        onClick={() => setOpen(true)}
      >
        <Search size={15} />
        <span>Kayıt ara</span>
        <kbd>Ctrl K</kbd>
      </button>
      {open &&
        createPortal(
          <div className="enterprisePortal">
            <Role.Provider value={role}>
              <Lookup tickets={tickets} role={role} close={() => setOpen(false)} />
            </Role.Provider>
          </div>,
          document.body,
        )}
    </>
  );
}
function Lookup({ role, tickets, close }) {
  const [query, set] = useState(''),
    [selected, select] = useState(null),
    [limit, more] = useState({});
  const ref = useRef();
  useEffect(() => {
    ref.current.focus();
  }, []);
  const campaigns = useSyncExternalStore(
    campaignFinanceRepository.subscribe,
    campaignFinanceRepository.getSnapshot,
  );
  const index = useMemo(
    () =>
      definitions
        .filter(([key]) => canSearch(role, key))
        .map(([key, name, icon, fields]) => {
          const list = {
            CustomerID: people,
            PartnerID: firms,
            MealPlanID: meals,
            CampaignID: campaigns,
            TicketID: tickets,
          }[key];
          return {
            key,
            name,
            icon,
            items: list.map((row) => {
              const id = row[key],
                line = fields.map((f) => displayField(f, row[f])).join(' · ');
              return { id, line, search: fold(id + ' ' + line + ' ' + (row.PlanDate ?? '')) };
            }),
          };
        }),
    [tickets, campaigns, role],
  );
  const term = fold(query);
  const result = term
    ? index
        .map((g) => ({
          ...g,
          items: g.items.filter((r) => term.split(/\s+/).every((w) => r.search.includes(w))),
        }))
        .filter((g) => g.items.length)
    : [];
  return (
    <Modal open title="Tüm kayıtlarda ara" onClose={close}>
      <div className="lookup">
        <input
          ref={ref}
          type="search"
          value={query}
          aria-label="Kayıt ara"
          placeholder="Ad, kayıt numarası, şehir veya kategori"
          onChange={(e) => {
            set(e.target.value);
            more({});
          }}
        />
        <p role="status">
          {!term
            ? 'Örneğin C0001, MP0752 veya T0058'
            : result.length
              ? result.reduce((n, g) => n + g.items.length, 0) + ' sonuç'
              : 'Eşleşen kayıt yok. Aramayı kısaltmayı deneyin.'}
        </p>
        {result.map(({ key, name, icon: Icon, items }) => (
          <section key={key}>
            <h3>
              <Icon size={16} />
              {name} · {items.length}
            </h3>
            {items.slice(0, limit[key] || 4).map(({ id, line }) => (
              <button className="match" key={id} onClick={() => select([key, id])}>
                <b>{id}</b>
                <span>{line}</span>
                <ChevronRight size={14} />
              </button>
            ))}
            {items.length > (limit[key] || 4) && (
              <button
                className="text-button"
                onClick={() => more({ ...limit, [key]: (limit[key] || 4) + 20 })}
              >
                Daha fazla göster
              </button>
            )}
          </section>
        ))}
      </div>
      {selected && (
        <div className="main lookupProfile">
          <Profile field={selected[0]} id={selected[1]} close={() => select(null)} />
        </div>
      )}
    </Modal>
  );
}
export function Export({ columns, rows }) {
  const [error, set] = useState(false);
  function save() {
    try {
      const url = URL.createObjectURL(
        new Blob([csvText(columns, rows)], { type: 'text/csv;charset=utf-8' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = 'NEYSEK-' + rows.length + '-kayit.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      set(false);
    } catch {
      set(true);
    }
  }
  return (
    <>
      <button
        className="exportCsv"
        onClick={save}
        data-tip={'Tüm sayfalar · ' + rows.length + ' görünür kayıt'}
      >
        <Download size={14} /> CSV
      </button>
      {error && <span role="alert">Dosya oluşturulamadı.</span>}
    </>
  );
}
export function Notice({ message }) {
  const [visible, set] = useState(true);
  useEffect(() => {
    set(true);
    if (!message || message.error) return;
    const t = setTimeout(() => set(false), 4500);
    return () => clearTimeout(t);
  }, [message]);
  if (!visible || !message) return null;
  const Icon = message.error ? TriangleAlert : CheckCircle2;
  return (
    <p role={message.error ? 'alert' : 'status'} className="saveNotice">
      <Icon size={16} />
      {message.text}
    </p>
  );
}
export function Insight({ children, onClick, href, warn }) {
  const Tag = href ? 'a' : onClick ? 'button' : 'span';
  return (
    <Tag className={'insight' + (warn ? ' caution' : '')} onClick={onClick} href={href}>
      {children}
      {(href || onClick) && <ArrowUpRight size={13} />}
    </Tag>
  );
}
