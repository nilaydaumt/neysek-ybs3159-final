import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ExpenseSheet, type ExpensePrefill } from './ExpenseSheet';
import { ReplanSheet } from './ReplanSheet';
import { Sheet } from './Sheet';
import { Icon } from './Icon';
import { AddToPlanSheet, type PlanPick } from '../features/mealplan/MealPlan';
import { useRoute } from '../state/router';

interface ToastState {
  id: number;
  text: string;
  tone: 'ok' | 'info';
  /** Zengin bildirim (Aşama 7.2.4.1): başlık ve eylemler (ör. "Planı gör", "Geri al") */
  title?: string;
  actions?: { label: string; onClick: () => void }[];
}
export interface Notice {
  title: string;
  text: string;
  actions?: { label: string; onClick: () => void }[];
}

interface ConfirmState {
  title: string;
  text: string;
  confirmLabel: string;
  danger?: boolean;
  resolve: (v: boolean) => void;
}

interface UI {
  toast: (text: string, tone?: ToastState['tone']) => void;
  openExpense: (prefill?: ExpensePrefill) => void;
  openReplan: (opts?: { afterExpense?: boolean }) => void;
  confirm: (opts: Omit<ConfirmState, 'resolve'>) => Promise<boolean>;
  /** Başlıklı, eylemli başarı bildirimi (yalnız işlem gerçekten başarılıysa çağrılır) */
  notify: (n: Notice) => void;
  /** Seçilen yemeği öğün planına ekleme penceresi (harcama oluşturmaz) */
  openAddToPlan: (pick: PlanPick) => void;
}

const UICtx = createContext<UI | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const [expense, setExpense] = useState<ExpensePrefill | null>(null);
  const [replan, setReplan] = useState<{ afterExpense?: boolean } | null>(null);
  const [confirmState, setConfirm] = useState<ConfirmState | null>(null);
  const [planPick, setPlanPick] = useState<PlanPick | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const showToast = useCallback((text: string, tone: ToastState['tone'] = 'ok') => {
    window.clearTimeout(timer.current);
    setToast({ id: Date.now(), text, tone });
    timer.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  const notify = useCallback((n: Notice) => {
    window.clearTimeout(timer.current);
    setToast({ id: Date.now(), text: n.text, title: n.title, actions: n.actions, tone: 'ok' });
    timer.current = window.setTimeout(() => setToast(null), n.actions?.length ? 6000 : 3500);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Ekran değişince (geri tuşu, alt menü) yemek ekleme penceresi açık kalmaz; kayıt yapılmadan kapanır
  const { path } = useRoute();
  useEffect(() => {
    setPlanPick(null);
    // Aşama 7.2.6: harcama ve yeniden planlama pencereleri de başka ekrana geçince açık kalmaz; onay penceresi "vazgeç" sayılır
    setExpense(null);
    setReplan(null);
    setConfirm((c) => {
      c?.resolve(false);
      return null;
    });
  }, [path]);

  const api: UI = {
    toast: showToast,
    notify,
    openExpense: useCallback((p?: ExpensePrefill) => {
      setToast(null); // bildirim, açılan pencerenin düğmelerini kapatmasın
      setExpense(p ?? { mode: 'add' });
    }, []),
    openReplan: useCallback((o?: { afterExpense?: boolean }) => {
      setToast(null);
      setReplan(o ?? {});
    }, []),
    openAddToPlan: useCallback((p: PlanPick) => setPlanPick(p), []),
    confirm: useCallback(
      (opts: Omit<ConfirmState, 'resolve'>) => new Promise<boolean>((resolve) => setConfirm({ ...opts, resolve })),
      [],
    ),
  };

  const closeConfirm = (v: boolean) => {
    confirmState?.resolve(v);
    setConfirm(null);
  };

  return (
    <UICtx.Provider value={api}>
      {children}
      {expense ? (
        <ExpenseSheet
          prefill={expense}
          onClose={() => setExpense(null)}
          onSaved={(needsReplan, msg) => {
            setExpense(null);
            if (needsReplan) setReplan({ afterExpense: true });
            else showToast(msg);
          }}
        />
      ) : null}
      {planPick ? <AddToPlanSheet pick={planPick} onClose={() => setPlanPick(null)} /> : null}
      {replan ? <ReplanSheet afterExpense={replan.afterExpense} onClose={() => setReplan(null)} onDone={(m) => showToast(m)} /> : null}
      <Sheet
        open={!!confirmState}
        onClose={() => closeConfirm(false)}
        title={confirmState?.title}
        footer={
          <div className="btn-row">
            <button className="btn btn-secondary" onClick={() => closeConfirm(false)}>
              Vazgeç
            </button>
            <button className={'btn ' + (confirmState?.danger ? 'btn-danger' : 'btn-primary')} onClick={() => closeConfirm(true)}>
              {confirmState?.confirmLabel}
            </button>
          </div>
        }
      >
        <p className="muted">{confirmState?.text}</p>
      </Sheet>
      <div className="toast-wrap" aria-live="polite">
        {toast?.title ? (
          <div key={toast.id} className="toast toast--rich" role="status">
            <span className="toast__badge" aria-hidden>
              <Icon name="check" size={18} strokeWidth={2.6} />
            </span>
            <span className="toast__body">
              <b>{toast.title}</b>
              <span>{toast.text}</span>
            </span>
            {toast.actions?.length ? (
              <span className="toast__actions">
                {toast.actions.map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    onClick={() => {
                      window.clearTimeout(timer.current);
                      setToast(null);
                      a.onClick();
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </span>
            ) : null}
          </div>
        ) : toast ? (
          <div key={toast.id} className={'toast toast--' + toast.tone}>
            <Icon name={toast.tone === 'ok' ? 'check' : 'info'} size={18} />
            <span>{toast.text}</span>
          </div>
        ) : null}
      </div>
    </UICtx.Provider>
  );
}

export function useUI(): UI {
  const c = useContext(UICtx);
  if (!c) throw new Error('useUI, UIProvider içinde kullanılmalı');
  return c;
}
