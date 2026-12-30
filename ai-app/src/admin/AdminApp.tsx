/** NEYSEK yönetim paneli: giriş, kabuk, genel bakış, kullanıcılar ve işlem geçmişi */
import { useEffect, useState } from 'react';
import logoWord from '../assets/brand/logo-word.webp';
import { call, hasStoredSession, login, logout, onExpired, session, type AdminUser } from './api';
import { Field, Pager, Status, StatusPill, trDateTime, UIProvider, useLoad, useSubmit } from './ui';
import { Venues } from './Venues';
import { MenuPage } from './Menu';
import { ReviewsPage } from './Reviews';

type Page = 'genel' | 'isletmeler' | 'menu' | 'yorumlar' | 'kullanicilar' | 'gecmis';
const PAGES: { id: Page; label: string; admin?: boolean }[] = [
  { id: 'genel', label: 'Genel bakış' },
  { id: 'isletmeler', label: 'İşletmeler ve şubeler' },
  { id: 'menu', label: 'Menü, fiyat ve görsel' },
  { id: 'yorumlar', label: 'Değerlendirmeler' },
  { id: 'kullanicilar', label: 'Kullanıcılar', admin: true },
  { id: 'gecmis', label: 'İşlem geçmişi', admin: true },
];
const pageFromHash = (): Page => {
  const h = location.hash.replace(/^#\/?/, '').split('?')[0] as Page;
  return PAGES.some((p) => p.id === h) ? h : 'genel';
};

export default function AdminApp() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(hasStoredSession());
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!checking) return;
    session()
      .then(setUser)
      .catch(() => logout())
      .finally(() => setChecking(false));
  }, [checking]);
  useEffect(() => onExpired(() => (setUser(null), setMsg('Oturumun sona erdi. Yeniden giriş yap.'))), []);
  if (checking) return <p className="muted" style={{ padding: 40 }}>Oturum denetleniyor…</p>;
  return <UIProvider>{user ? <Shell user={user} onLogout={() => logout().then(() => setUser(null))} /> : <Login onIn={setUser} message={msg} />}</UIProvider>;
}

function Login({ onIn, message }: { onIn: (u: AdminUser) => void; message: string | null }) {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const { busy, error, run } = useSubmit();
  return (
    <div className="login">
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => onIn(await login(email.trim(), pw))).then(() => setPw(''));
        }}
      >
        <img src={logoWord} alt="NEYSEK?" />
        <h1>Yönetim paneli</h1>
        {message ? <div className="note">{message}</div> : null}
        <Field label="E-posta">
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Şifre">
          <input type="password" autoComplete="current-password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        {error ? <div className="err">{error}</div> : null}
        <button className="btn" disabled={busy}>
          {busy ? 'Giriş yapılıyor…' : 'Giriş yap'}
        </button>
        <p className="muted small">Yalnız yönetici ya da editör rolü atanmış hesaplar girebilir.</p>
      </form>
    </div>
  );
}

function Shell({ user, onLogout }: { user: AdminUser; onLogout: () => void }) {
  const [page, setPage] = useState<Page>(pageFromHash);
  const isAdmin = user.roles.includes('admin');
  useEffect(() => {
    const f = () => setPage(pageFromHash());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  const go = (p: Page) => (location.hash = '/' + p);
  const visible = PAGES.filter((p) => !p.admin || isAdmin);
  const current = visible.some((p) => p.id === page) ? page : 'genel';
  return (
    <div className="adm">
      <nav className="adm-side" aria-label="Yönetim menüsü">
        <img src={logoWord} alt="NEYSEK?" />
        {visible.map((p) => (
          <button key={p.id} className={'adm-nav' + (current === p.id ? ' is-on' : '')} onClick={() => go(p.id)}>
            {p.label}
          </button>
        ))}
        <div className="foot">
          <div>{user.email}</div>
          <div>{isAdmin ? 'Yönetici' : 'Editör'}</div>
          <button className="adm-nav" style={{ padding: '8px 0' }} onClick={onLogout}>
            Çıkış yap
          </button>
        </div>
      </nav>
      <main className="adm-main">
        {current === 'genel' ? <Overview isAdmin={isAdmin} go={go} /> : null}
        {current === 'isletmeler' ? <Venues /> : null}
        {current === 'menu' ? <MenuPage /> : null}
        {current === 'yorumlar' ? <ReviewsPage /> : null}
        {current === 'kullanicilar' ? <Users /> : null}
        {current === 'gecmis' ? <Audit /> : null}
      </main>
    </div>
  );
}

interface Overview {
  restaurants: Record<string, number> | null;
  branches: Record<string, number> | null;
  dishes: number;
  inactiveDishes: number;
  prices: number;
  unverifiedPrices: number;
  unconfirmedSources: number;
  fees: number;
  ratings: number;
  hiddenRatings: number;
  openReports: number;
  missingCovers: number;
  media: number;
  users: number | null;
}
const sum = (o: Record<string, number> | null) => Object.values(o ?? {}).reduce((a, b) => a + b, 0);

function Overview({ isAdmin, go }: { isAdmin: boolean; go: (p: Page) => void }) {
  const { data: o, error, loading, reload } = useLoad(() => call<Overview>('/api/admin/overview'), []);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Genel bakış</h1>
          <p className="muted small">Canlı veritabanındaki gerçek kayıtlardan hesaplanır. Sunum (simülasyon) değerlendirmeleri dahil değildir.</p>
        </div>
        <button className="btn secondary" onClick={reload}>
          Yenile
        </button>
      </div>
      <Status loading={loading} error={error} retry={reload} />
      {o ? (
        <div className="stack">
          <div className="stats">
            <Stat label="Marka" value={sum(o.restaurants)} sub={`${o.restaurants?.published ?? 0} yayında`} />
            <Stat label="Şube" value={sum(o.branches)} sub={`${o.branches?.published ?? 0} yayında · ${o.branches?.draft ?? 0} taslak · ${o.branches?.archived ?? 0} arşivde`} />
            <Stat label="Menü ürünü" value={o.dishes} sub={`${o.inactiveDishes} pasif`} />
            <Stat label="Fiyat kaydı (geçmiş dahil)" value={o.prices} />
            <Stat label="Doğrulanmamış güncel fiyat" value={o.unverifiedPrices} warn={o.unverifiedPrices > 0} sub="Bütçe önerilerine girmez" />
            <Stat label="Teyitsiz menü kaynağı" value={o.unconfirmedSources} warn={o.unconfirmedSources > 0} />
            <Stat label="Ek ücret kaydı" value={o.fees} />
            <Stat label="Gerçek değerlendirme" value={o.ratings} sub={`${o.hiddenRatings} gizli`} />
            <Stat label="Açık bildirim" value={o.openReports} warn={o.openReports > 0} onClick={() => go('yorumlar')} />
            <Stat label="Kapaksız yayındaki şube" value={o.missingCovers} warn={o.missingCovers > 0} />
            <Stat label="Yüklenen görsel" value={o.media} />
            {isAdmin ? <Stat label="Kullanıcı hesabı" value={o.users ?? 0} onClick={() => go('kullanicilar')} /> : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
function Stat({ label, value, sub, warn, onClick }: { label: string; value: number; sub?: string; warn?: boolean; onClick?: () => void }) {
  const inner = (
    <>
      <span className="muted small">{label}</span>
      <b className="tnum">{value.toLocaleString('tr-TR')}</b>
      {sub ? <span className="muted small">{sub}</span> : null}
    </>
  );
  return onClick ? (
    <button className={'stat' + (warn ? ' warn' : '')} style={{ textAlign: 'left', cursor: 'pointer' }} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <div className={'stat' + (warn ? ' warn' : '')}>{inner}</div>
  );
}

interface UserRow { id: string; email_masked: string | null; created_at: string; last_sign_in_at: string | null; confirmed: boolean; roles: string[]; ratings: number; hidden_ratings: number; reports: number }
function Users() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useLoad(() => call<{ items: UserRow[] }>(`/api/admin/users?page=${page}`), [page]);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Kullanıcılar</h1>
          <p className="muted small">E-postalar maskelidir. Şifre, harcama, bütçe ve plan bilgisi gösterilmez. Rol ataması yalnız Supabase üzerinden yapılır.</p>
        </div>
      </div>
      <Status loading={loading} error={error} retry={reload} />
      {data ? (
        <table className="tbl">
          <thead>
            <tr>
              <th>E-posta</th>
              <th>Kayıt</th>
              <th>Son giriş</th>
              <th>Durum</th>
              <th>Rol</th>
              <th>Değerlendirme</th>
              <th>Bildirim</th>
            </tr>
          </thead>
          <tbody>
            {data.items.length ? (
              data.items.map((u) => (
                <tr key={u.id}>
                  <td>{u.email_masked ?? '—'}</td>
                  <td className="tnum">{trDateTime(u.created_at)}</td>
                  <td className="tnum">{trDateTime(u.last_sign_in_at)}</td>
                  <td>{u.confirmed ? <span className="pill">Doğrulandı</span> : <span className="pill pending">E-posta bekliyor</span>}</td>
                  <td>{u.roles.length ? u.roles.join(', ') : 'Kullanıcı'}</td>
                  <td className="tnum">
                    {u.ratings}
                    {u.hidden_ratings ? <span className="muted"> ({u.hidden_ratings} gizli)</span> : null}
                  </td>
                  <td className="tnum">{u.reports}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="muted">
                  Henüz kullanıcı yok.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      ) : null}
      {data ? <Pager page={page} total={data.items.length < 50 ? (page - 1) * 50 + data.items.length : null} size={50} onPage={setPage} /> : null}
    </>
  );
}

interface AuditRow { id: number; at: string; actor: string | null; actor_roles: string[]; action: string; table_name: string; row_id: string | null; changes: Record<string, unknown>; reason: string | null }
const TABLE_TR: Record<string, string> = {
  restaurants: 'Marka', branches: 'Şube', branch_verifications: 'Doğrulama', verification_sources: 'Doğrulama kaynağı', menu_sources: 'Menü kaynağı',
  menu_categories: 'Kategori', dishes: 'Ürün', dish_prices: 'Fiyat', menu_fees: 'Ek ücret', image_mappings: 'Ürün görseli', media_assets: 'Görsel', ratings: 'Değerlendirme', rating_reports: 'Bildirim',
};
const ACTION_TR: Record<string, string> = { insert: 'Ekleme', update: 'Güncelleme', delete: 'Silme', note: 'Not' };
function Audit() {
  const [page, setPage] = useState(1);
  const [table, setTable] = useState('');
  const { data, error, loading, reload } = useLoad(() => call<{ items: AuditRow[]; total: number | null }>(`/api/admin/audit?page=${page}${table ? `&table=${table}` : ''}`), [page, table]);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>İşlem geçmişi</h1>
          <p className="muted small">Yetkili işlemler veritabanı tetikleyicisiyle kaydedilir; kayıtlar değiştirilemez ve silinemez. Kullanıcı yorum metinleri buraya kopyalanmaz.</p>
        </div>
        <select className="inp" value={table} onChange={(e) => (setTable(e.target.value), setPage(1))} aria-label="Kayıt türü">
          <option value="">Tüm kayıtlar</option>
          {Object.entries(TABLE_TR).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <Status loading={loading} error={error} retry={reload} />
      {data ? (
        <table className="tbl">
          <thead>
            <tr>
              <th>Zaman</th>
              <th>İşlem</th>
              <th>Kayıt</th>
              <th>Rol</th>
              <th>Değişiklik / gerekçe</th>
            </tr>
          </thead>
          <tbody>
            {data.items.length ? (
              data.items.map((a) => (
                <tr key={a.id}>
                  <td className="tnum small">{trDateTime(a.at)}</td>
                  <td>
                    <StatusPill s={a.action === 'delete' ? 'archived' : a.action === 'note' ? 'reviewed' : 'published'} /> {ACTION_TR[a.action] ?? a.action}
                  </td>
                  <td>
                    {TABLE_TR[a.table_name] ?? a.table_name}
                    <div className="muted small">{a.row_id?.slice(0, 8)}</div>
                  </td>
                  <td className="small">{a.actor_roles.join(', ') || '—'}</td>
                  <td>{a.reason ? <b>{a.reason}</b> : <div className="diff">{summarizeChanges(a)}</div>}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="muted">
                  Kayıt yok.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      ) : null}
      {data ? <Pager page={page} total={data.total} size={50} onPage={setPage} /> : null}
    </>
  );
}
function summarizeChanges(a: AuditRow): string {
  const c = a.changes ?? {};
  if (a.action === 'update')
    return Object.entries(c)
      .map(([k, v]) => {
        const d = v as { old: unknown; new: unknown };
        return `${k}: ${JSON.stringify(d.old)} → ${JSON.stringify(d.new)}`;
      })
      .join('\n');
  const keys = ['name', 'status', 'price_kurus', 'label', 'amount_kurus', 'title', 'kind'].filter((k) => k in c);
  return keys.map((k) => `${k}: ${JSON.stringify(c[k])}`).join('\n') || '—';
}
