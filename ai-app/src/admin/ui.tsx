/** Yönetim paneli ortak bileşenleri: alan, pencere, onay, bildirim, sayfalama, yükleme durumu */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AdminApiError } from './api';

export const tl = (k: number | null | undefined) => (k == null ? '—' : (k / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺');
export const trDate = (iso?: string | null) => (iso ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('tr-TR') : '—');
export const trDateTime = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
export const errText = (e: unknown) => (e instanceof AdminApiError || e instanceof Error ? e.message : 'Beklenmeyen bir hata oluştu.');
export const today = () => new Date().toISOString().slice(0, 10);

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <button className="btn ghost" onClick={onClose} aria-label="Kapat">
            Kapat
          </button>
        </header>
        {children}
        {footer ? <footer>{footer}</footer> : null}
      </div>
    </div>
  );
}

/* Onay ve bildirim (geri al düğmeli) */
interface Confirm {
  title: string;
  text: string;
  ok: string;
  danger?: boolean;
  reason?: boolean;
}
interface UI {
  confirm: (c: Confirm) => Promise<string | null>;
  toast: (text: string, undo?: () => void) => void;
}
const Ctx = createContext<UI>(null as never);
export const useUI = () => useContext(Ctx);

export function UIProvider({ children }: { children: ReactNode }) {
  const [dlg, setDlg] = useState<(Confirm & { done: (v: string | null) => void }) | null>(null);
  const [reason, setReason] = useState('');
  const [toast, setToast] = useState<{ text: string; undo?: () => void; id: number } | null>(null);
  const confirm = useCallback((c: Confirm) => new Promise<string | null>((done) => (setReason(''), setDlg({ ...c, done }))), []);
  const showToast = useCallback((text: string, undo?: () => void) => setToast({ text, undo, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.undo ? 8000 : 3500);
    return () => window.clearTimeout(t);
  }, [toast]);
  const close = (v: string | null) => {
    dlg?.done(v);
    setDlg(null);
  };
  return (
    <Ctx.Provider value={{ confirm, toast: showToast }}>
      {children}
      {dlg ? (
        <Modal
          title={dlg.title}
          onClose={() => close(null)}
          footer={
            <>
              <button className="btn secondary" onClick={() => close(null)}>
                Vazgeç
              </button>
              <button className={'btn' + (dlg.danger ? ' danger' : '')} disabled={dlg.reason && reason.trim().length < 3} onClick={() => close(dlg.reason ? reason.trim() : 'ok')}>
                {dlg.ok}
              </button>
            </>
          }
        >
          <p>{dlg.text}</p>
          {dlg.reason ? (
            <Field label="Gerekçe (işlem geçmişine yazılır)" hint="En az 3 karakter">
              <input autoFocus value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
            </Field>
          ) : null}
        </Modal>
      ) : null}
      {toast ? (
        <div className="toast" role="status" key={toast.id}>
          {toast.text}
          {toast.undo ? (
            <button
              onClick={() => {
                toast.undo!();
                setToast(null);
              }}
            >
              Geri al
            </button>
          ) : null}
        </div>
      ) : null}
    </Ctx.Provider>
  );
}

export function Pager({ page, total, size, onPage }: { page: number; total: number | null; size: number; onPage: (p: number) => void }) {
  const pages = total == null ? null : Math.max(1, Math.ceil(total / size));
  return (
    <div className="pager small">
      <span className="muted">{total == null ? `Sayfa ${page}` : `${total} kayıt · sayfa ${page}/${pages}`}</span>
      <button className="btn secondary sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Önceki
      </button>
      <button className="btn secondary sm" disabled={pages != null && page >= pages} onClick={() => onPage(page + 1)}>
        Sonraki
      </button>
    </div>
  );
}

/** Veri yükleme kancası: yükleniyor / hata / veri; yeniden yükleme fonksiyonu döner */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | null; error: string | null; loading: boolean; reload: () => void } {
  const [s, setS] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setS((x) => ({ ...x, loading: true, error: null }));
    fn()
      .then((data) => live && setS({ data, error: null, loading: false }))
      .catch((e) => live && setS({ data: null, error: errText(e), loading: false }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { ...s, reload: () => setN((x) => x + 1) };
}

export function Status({ loading, error, retry }: { loading: boolean; error: string | null; retry?: () => void }) {
  if (error)
    return (
      <div className="err row">
        <span className="grow">{error}</span>
        {retry ? (
          <button className="btn secondary sm" onClick={retry}>
            Yeniden dene
          </button>
        ) : null}
      </div>
    );
  return loading ? <p className="muted">Yükleniyor…</p> : null;
}

/** Form gönderimi: hata metni ve meşgul durumu */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError(errText(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run, setError };
}

export const STATUS_TR: Record<string, string> = {
  draft: 'Taslak',
  published: 'Yayında',
  archived: 'Arşivde',
  verified: 'Doğrulandı',
  pending: 'Onay bekliyor',
  rejected: 'Reddedildi',
  visible: 'Görünür',
  hidden: 'Gizli',
  open: 'Açık',
  reviewed: 'İncelendi',
  current: 'Güncel',
  unconfirmed: 'Teyitsiz',
};
export function StatusPill({ s }: { s: string }) {
  return <span className={'pill ' + s}>{STATUS_TR[s] ?? s}</span>;
}
