import { GlobalSearch } from './components/WorkspaceTools';
import { useLayoutEffect } from 'react';
import { Role } from './features/Profile';
import { supportRepository, ticketRowsForKpis } from './data/supportRepository';
import { overviewSource } from './analytics/overviewSource';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { PanelLeftClose, PanelLeftOpen, ShieldCheck } from 'lucide-react';
import { roles, simulation } from './domain/simulation';
import { chartDefinitions, kpiDefinitions, readReportRoute } from './analytics/overviewLinks';
import { ReportDetail } from './features/ReportDetail';
import { initialCrmData, initialDataValidation } from './data/crmData';
import { ErrorState } from './components/Ui';
import { DataQuality } from './features/DataQuality';
import { Customers } from './features/Customers';
import { ModulePage } from './features/ModulePage';
import { modules } from './features/modules';
import { Overview } from './features/Overview';

function subscribeToRoute(update) {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
}

function getRoute() {
  return window.location.hash;
}

export function App({ role = 'manager' }) {
  const tickets = useSyncExternalStore(supportRepository.subscribe, supportRepository.getSnapshot);
  const source = useMemo(
    () => ({
      ...overviewSource,
      data: { ...overviewSource.data, Tickets: ticketRowsForKpis(tickets) },
    }),
    [tickets],
  );
  const route = useSyncExternalStore(subscribeToRoute, getRoute);
  const reportRoute = readReportRoute(route);
  const [, modulePath, customerGroup] = reportRoute.path.split('/');
  const active = modules.find(({ path }) => path === modulePath) ?? modules[0];
  const canAudit = role === 'manager';
  const showQuality = active.id === 'Overview' && customerGroup === 'quality' && canAudit;
  const detailDefinition = kpiDefinitions[reportRoute.detail] ?? chartDefinitions[reportRoute.detail];
  const showDetail = Boolean(detailDefinition && reportRoute.path === `#/${detailDefinition.route}`);
  const pageId = showQuality ? 'DataQuality' : showDetail ? route : active.id;
  const title = showQuality ? 'Veri kalitesi' : active.title;
  const savedOverview = useRef('#/overview');
  const positions = useRef(new Map());
  useLayoutEffect(() => {
    const key = pageId;
    return () => {
      if (!showDetail) positions.current.set(key, window.scrollY);
    };
  }, [pageId]);
  const previousPage = useRef(pageId);
  const overviewScroll = useRef(0);
  const affectedTables = Object.entries(initialDataValidation.excludedCounts).filter(
    ([, count]) => count > 0,
  );
  const main = useRef(null);
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 820px)').matches);
  useEffect(() => {
    const mobile = matchMedia('(max-width:820px)');
    const update = () => setCompact(mobile.matches);
    mobile.addEventListener('change', update);
    return () => mobile.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const tip = document.createElement('div');
    tip.className = 'tip';
    tip.hidden = true;
    let active;
    const hide = () => {
      tip.hidden = true;
      active = null;
    };
    function show(e) {
      const el = e.target.closest?.('[data-tip]');
      if (!el) return hide();
      if (el === active) return;
      active = el;
      const box = el.getBoundingClientRect();
      (el.closest('dialog') || document.body).append(tip);
      tip.hidden = false;
      tip.textContent = el.dataset.tip;
      tip.style.left =
        Math.max(
          6,
          Math.min(innerWidth - tip.offsetWidth - 6, box.left + box.width / 2 - tip.offsetWidth / 2),
        ) + 'px';
      tip.style.top =
        (box.top > tip.offsetHeight + 12 ? box.top - tip.offsetHeight - 6 : box.bottom + 6) + 'px';
    }
    const events = {
      mouseover: show,
      focusin: show,
      focusout: hide,
      scroll: hide,
      click: hide,
      keydown: hide,
      mouseout: (e) => {
        if (active && !active.contains(e.relatedTarget)) hide();
      },
    };
    for (const [k, v] of Object.entries(events)) document.addEventListener(k, v, true);
    return () => {
      tip.remove();
      for (const [k, v] of Object.entries(events)) document.removeEventListener(k, v, true);
    };
  }, []);
  const [quality, setQuality] = useState(null);
  const auditFrame =
    window.parent !== window &&
    (window.name === 'neysek-financial-audit' ||
      new URLSearchParams(window.location.search).get('dq-audit') === '1');
  const needsQuality = !auditFrame && !showQuality && (active.id === 'Overview' || showDetail);
  const qualityPending = needsQuality && quality === null;

  useEffect(() => {
    if (!qualityPending) return;
    let cancelled = false;
    import('./quality/runDataQualityChecks')
      .then(({ runDataQualityChecks }) => {
        if (!cancelled) setQuality(runDataQualityChecks(initialCrmData, { initialSnapshot: true }));
      })
      .catch(() => {
        if (!cancelled)
          setQuality({
            results: [
              {
                id: 0,
                status: 'FAIL',
                issues: [{ table: 'Teknik kontrol', reason: 'Veri kalitesi denetimi çalıştırılamadı.' }],
              },
            ],
          });
      });
    return () => {
      cancelled = true;
    };
  }, [qualityPending]);
  const SidebarIcon = compact ? PanelLeftOpen : PanelLeftClose;

  useEffect(() => {
    if (pageId === 'Overview') savedOverview.current = window.location.hash || '#/overview';
    document.title = `${title} · NEYSEK? CRM`;
    if (previousPage.current !== pageId) {
      main.current.focus({ preventScroll: true });
      window.scrollTo(
        0,
        pageId === 'Overview' && previousPage.current.includes('detail=')
          ? overviewScroll.current
          : (positions.current.get(pageId) ?? 0),
      );
    }
    previousPage.current = pageId;
  }, [pageId, title]);

  return (
    <div className={compact ? 'app compact' : 'app'}>
      <a
        href="#main-content"
        className="skip-link"
        onClick={(event) => {
          event.preventDefault();
          main.current.focus();
        }}
      >
        İçeriğe geç
      </a>
      <aside className="sidebar">
        <a className="brand" href="#/overview" aria-label="NEYSEK? CRM yönetim paneli">
          NEYSEK<span>?</span> <small>CRM</small>
        </a>
        <nav id="module-nav" aria-label="CRM modülleri">
          {modules.map(({ id, path, title, icon: Icon }) => (
            <a
              key={id}
              href={id === 'Overview' ? savedOverview.current : `#/${path}`}
              aria-current={id === active.id ? 'page' : undefined}
              title={title}
            >
              <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
              <span className="nav-label">{title}</span>
            </a>
          ))}
        </nav>
        <div className="sidebar-footer">Ne yesek? Bütçene göre seç.</div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-location">
            <button
              type="button"
              className="icon-button sidebar-toggle"
              aria-controls="module-nav"
              aria-expanded={!compact}
              aria-label={compact ? 'Menüyü genişlet' : 'Menüyü daralt'}
              onClick={() => setCompact(!compact)}
            >
              <SidebarIcon size={19} aria-hidden="true" />
            </button>
            <p>
              <span>NEYSEK? CRM</span>
              <span className="breadcrumb-separator" aria-hidden="true">
                /
              </span>
              {title}
            </p>
          </div>
          <GlobalSearch role={role} tickets={tickets} />
          <span className="role">
            <ShieldCheck size={17} aria-hidden="true" />
            {roles[role]}
          </span>
        </header>
        <Role.Provider value={role}>
          <main
            onClickCapture={(event) => {
              if (pageId === 'Overview' && event.target.closest('a[href*="detail="]'))
                overviewScroll.current = window.scrollY;
            }}
            id="main-content"
            ref={main}
            tabIndex={-1}
            className="main"
          >
            {!showQuality && affectedTables.length > 0 && (
              <ErrorState>
                Denetimde dışlanan kayıtlar:{' '}
                {affectedTables.map(([table, count]) => `${table} ${count}`).join(', ')}.
              </ErrorState>
            )}
            {showQuality && <DataQuality onReport={setQuality} />}
            {active.id === 'Overview' && !showQuality && (
              <Overview
                source={source}
                canAudit={canAudit}
                remember={(url) => {
                  savedOverview.current = url;
                }}
                initialFilters={reportRoute.filters}
                quality={quality}
                qualityPending={qualityPending}
              />
            )}
            {showDetail && (
              <ReportDetail
                source={source}
                tickets={tickets}
                key={route}
                route={reportRoute}
                quality={quality}
                qualityPending={qualityPending}
              />
            )}
            {!showDetail && active.id === 'Customers' && (
              <Customers tickets={tickets} key={customerGroup ?? 'b2c'} initialGroup={customerGroup} />
            )}
            {!showDetail && active.id !== 'Overview' && active.id !== 'Customers' && (
              <ModulePage
                key={active.id}
                module={active}
                tickets={tickets}
                role={role}
                referenceDate={reportRoute.filters.end}
                customerType={reportRoute.filters.type}
              />
            )}
            <footer className="footer">
              NEYSEK? CRM — {simulation.dataStart.slice(0, 4)} Eğitim Amaçlı Sentetik İşletme Simülasyonu.
            </footer>
          </main>
        </Role.Provider>
      </div>
    </div>
  );
}
