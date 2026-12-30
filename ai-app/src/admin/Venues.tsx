/** İşletme (marka) ve şube yönetimi: arama, filtre, sayfalama, ekleme/düzenleme, doğrulama, yayın ve arşiv (geri alınabilir) */
import { useState } from 'react';
import { call } from './api';
import { imageSrc, libraryIds } from '../data/images/registry';
import { Field, Modal, Pager, Status, StatusPill, today, trDate, useLoad, useSubmit, useUI } from './ui';

export interface Verification { status: string; basis: string; checked_at: string; reason: string | null }
export interface VSource { id: string; kind: string; url: string; title: string; accessed_at: string }
export interface Branch {
  id: string; name: string; slug: string; branch_label: string | null; category: string; status: string; address: string | null; neighbourhood: string | null;
  opening_hours: string | null; lat: number | null; lon: number | null; cuisines: string[]; student_priority: number; cover_key: string | null; cover_media_id: string | null;
  branch_verifications: Verification | Verification[] | null; verification_sources: VSource[];
}
export interface Restaurant { id: string; name: string; slug: string; brand: string | null; website: string | null; status: string; branches: Branch[] }
const verOf = (b: Branch): Verification | null => (Array.isArray(b.branch_verifications) ? b.branch_verifications[0] ?? null : b.branch_verifications);

const CAT_TR: Record<string, string> = { restaurant: 'Restoran', cafe: 'Kafe', fast_food: 'Fast food', food_court: 'Yemek alanı' };
const BASIS_TR: Record<string, string> = { official_site: 'Resmî site', municipal: 'Belediye', delivery_platform: 'Sipariş platformu', field_visit: 'Yerinde ziyaret', directory: 'Rehber sitesi', osm_only: 'Yalnız OSM' };
const VSRC_TR: Record<string, string> = { official_site: 'Resmî site', municipal: 'Belediye', news: 'Haber', delivery_platform: 'Sipariş platformu', directory: 'Rehber', osm: 'OpenStreetMap' };

export function Venues() {
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ kind: 'restaurant'; r?: Restaurant } | { kind: 'branch'; r: Restaurant; b?: Branch } | { kind: 'verify'; b: Branch } | null>(null);
  const { confirm, toast } = useUI();
  const { data, error, loading, reload } = useLoad(
    () => call<{ items: Restaurant[]; total: number | null; pageSize: number }>(`/api/admin/restaurants?page=${page}&q=${encodeURIComponent(term)}${status ? `&status=${status}` : ''}`),
    [page, term, status],
  );

  async function setState(table: 'restaurants' | 'branches', id: string, from: string, to: string, label: string) {
    const reason = await confirm({
      title: to === 'archived' ? `${label} arşivlensin mi?` : to === 'published' ? `${label} yayınlansın mı?` : `${label} taslağa alınsın mı?`,
      text:
        to === 'archived'
          ? 'Arşivlenen kayıt uygulamada görünmez; veriler silinmez ve geri alınabilir.'
          : to === 'published'
            ? 'Yalnız doğrulanmış ve en az bir kaynağı olan şube yayınlanabilir; veritabanı bunu ayrıca denetler.'
            : 'Taslaktaki kayıt uygulamada görünmez.',
      ok: to === 'archived' ? 'Arşivle' : to === 'published' ? 'Yayınla' : 'Taslağa al',
      danger: to === 'archived',
      reason: true,
    });
    if (!reason) return;
    try {
      await call('/api/admin/status', { table, id, status: to, reason });
      reload();
      toast(`${label}: ${to === 'archived' ? 'arşivlendi' : to === 'published' ? 'yayınlandı' : 'taslağa alındı'}`, () =>
        call('/api/admin/status', { table, id, status: from, reason: `Geri alındı (${reason})` })
          .then(() => (reload(), toast('İşlem geri alındı')))
          .catch((e) => toast(String((e as Error).message))),
      );
    } catch (e) {
      toast((e as Error).message);
    }
  }

  return (
    <>
      <div className="adm-head">
        <div>
          <h1>İşletmeler ve şubeler</h1>
          <p className="muted small">Yeni kayıtlar taslak başlar. Yalnız doğrulanmış ve kaynaklı şube yayınlanabilir. Kalıcı silme yoktur, arşivleme geri alınabilir.</p>
        </div>
        <button className="btn" onClick={() => setEdit({ kind: 'restaurant' })}>
          Yeni işletme
        </button>
      </div>
      <form
        className="row"
        style={{ marginBottom: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setTerm(q.trim());
        }}
      >
        <input className="inp grow" placeholder="Marka adıyla ara" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="inp" value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))} aria-label="Durum">
          <option value="">Tüm durumlar</option>
          <option value="published">Yayında</option>
          <option value="draft">Taslak / onay bekleyen</option>
          <option value="archived">Arşivde</option>
        </select>
        <button className="btn secondary">Ara</button>
      </form>
      <Status loading={loading} error={error} retry={reload} />
      {data ? (
        <table className="tbl">
          <thead>
            <tr>
              <th>Marka</th>
              <th>Şube</th>
              <th>Durum</th>
              <th>Doğrulama</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.items.length === 0 ? (
              <tr>
                <td colSpan={5} className="muted">
                  Sonuç yok.
                </td>
              </tr>
            ) : null}
            {data.items.map((r) => {
              const pending = r.branches.filter((b) => b.status !== 'published' || verOf(b)?.status !== 'verified').length;
              return [
                <tr key={r.id} className="click" onClick={() => setOpen(open === r.id ? null : r.id)}>
                  <td>
                    <b>{r.name}</b>
                    <div className="muted small">{r.slug}</div>
                  </td>
                  <td className="tnum">{r.branches.length}</td>
                  <td>
                    <StatusPill s={r.status} />
                  </td>
                  <td>{pending ? <span className="pill pending">{pending} şube incelenecek</span> : <span className="pill">Tamam</span>}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn ghost sm" onClick={(e) => (e.stopPropagation(), setEdit({ kind: 'restaurant', r }))}>
                      Düzenle
                    </button>
                    {r.status !== 'archived' ? (
                      <button className="btn ghost sm" onClick={(e) => (e.stopPropagation(), void setState('restaurants', r.id, r.status, 'archived', r.name))}>
                        Arşivle
                      </button>
                    ) : (
                      <button className="btn ghost sm" onClick={(e) => (e.stopPropagation(), void setState('restaurants', r.id, r.status, 'published', r.name))}>
                        Arşivden çıkar
                      </button>
                    )}
                  </td>
                </tr>,
                open === r.id ? (
                  <tr key={r.id + ':b'}>
                    <td colSpan={5} style={{ background: '#fbfaf6' }}>
                      <div className="stack">
                        {r.branches.map((b) => {
                          const v = verOf(b);
                          return (
                            <div key={b.id} className="card">
                              <div className="row">
                                <div className="grow">
                                  <h3>{b.name}</h3>
                                  <div className="muted small">
                                    {CAT_TR[b.category] ?? b.category} · {b.address ?? 'adres yok'}
                                    {b.neighbourhood ? `, ${b.neighbourhood}` : ''} · {b.opening_hours ?? 'saat bilgisi yok'}
                                  </div>
                                </div>
                                <StatusPill s={b.status} />
                                {v ? <StatusPill s={v.status} /> : <span className="pill pending">Doğrulama yok</span>}
                              </div>
                              <div className="small muted" style={{ marginTop: 6 }}>
                                {v ? `${BASIS_TR[v.basis] ?? v.basis} · kontrol ${trDate(v.checked_at)}` : 'Doğrulama kaydı yok'} · {b.verification_sources.length} kaynak
                                {b.verification_sources.map((s) => (
                                  <span key={s.id}>
                                    {' · '}
                                    <a href={s.url} target="_blank" rel="noopener noreferrer">
                                      {s.title}
                                    </a>
                                  </span>
                                ))}
                              </div>
                              <div className="row" style={{ marginTop: 8 }}>
                                <button className="btn secondary sm" onClick={() => setEdit({ kind: 'branch', r, b })}>
                                  Şubeyi düzenle
                                </button>
                                <button className="btn secondary sm" onClick={() => setEdit({ kind: 'verify', b })}>
                                  Doğrulama ve kaynak
                                </button>
                                {b.status !== 'published' ? (
                                  <button className="btn sm" onClick={() => void setState('branches', b.id, b.status, 'published', b.name)}>
                                    Yayınla
                                  </button>
                                ) : null}
                                {b.status !== 'archived' ? (
                                  <button className="btn secondary sm" onClick={() => void setState('branches', b.id, b.status, 'archived', b.name)}>
                                    Arşivle
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                        <div>
                          <button className="btn secondary sm" onClick={() => setEdit({ kind: 'branch', r })}>
                            Şube ekle
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : null,
              ];
            })}
          </tbody>
        </table>
      ) : null}
      {data ? <Pager page={page} total={data.total} size={data.pageSize} onPage={setPage} /> : null}
      {edit?.kind === 'restaurant' ? <RestaurantForm r={edit.r} onClose={() => setEdit(null)} onSaved={() => (setEdit(null), reload(), toast('Kaydedildi'))} /> : null}
      {edit?.kind === 'branch' ? <BranchForm r={edit.r} b={edit.b} onClose={() => setEdit(null)} onSaved={() => (setEdit(null), reload(), toast('Şube kaydedildi'))} /> : null}
      {edit?.kind === 'verify' ? <VerifyForm b={edit.b} onClose={() => setEdit(null)} onSaved={() => (setEdit(null), reload(), toast('Doğrulama kaydedildi'))} /> : null}
    </>
  );
}

const slugify = (s: string) =>
  s.toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);

function RestaurantForm({ r, onClose, onSaved }: { r?: Restaurant; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: r?.name ?? '', brand: r?.brand ?? '', website: r?.website ?? '', slug: r?.slug ?? '' });
  const { busy, error, run } = useSubmit();
  const save = () => run(() => call('/api/admin/restaurants', { id: r?.id, name: f.name, brand: f.brand || null, website: f.website || null, slug: r ? undefined : f.slug || slugify(f.name) }).then(onSaved));
  return (
    <Modal
      title={r ? 'İşletmeyi düzenle' : 'Yeni işletme (taslak)'}
      onClose={onClose}
      footer={
        <button className="btn" disabled={busy || !f.name.trim()} onClick={() => void save()}>
          Kaydet
        </button>
      }
    >
      <div className="stack">
        {!r ? <div className="note">Yeni işletme taslak olarak eklenir; doğrulanıp kaynak girilmeden uygulamada görünmez.</div> : null}
        <Field label="Marka adı">
          <input value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <div className="grid2">
          <Field label="Marka (zincirse)">
            <input value={f.brand} maxLength={120} onChange={(e) => setF({ ...f, brand: e.target.value })} />
          </Field>
          <Field label="Web sitesi" hint="https:// ile">
            <input value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />
          </Field>
        </div>
        {!r ? (
          <Field label="Kısa ad (slug)" hint={`Boş bırakılırsa: ${slugify(f.name) || '—'}`}>
            <input value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} />
          </Field>
        ) : null}
        {error ? <div className="err">{error}</div> : null}
      </div>
    </Modal>
  );
}

function BranchForm({ r, b, onClose, onSaved }: { r: Restaurant; b?: Branch; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: b?.name ?? r.name,
    branchLabel: b?.branch_label ?? '',
    category: b?.category ?? 'restaurant',
    address: b?.address ?? '',
    neighbourhood: b?.neighbourhood ?? '',
    openingHours: b?.opening_hours ?? '',
    lat: b?.lat?.toString() ?? '',
    lon: b?.lon?.toString() ?? '',
    cuisines: (b?.cuisines ?? []).join(', '),
    studentPriority: String(b?.student_priority ?? 2),
    coverKey: b?.cover_key ?? '',
    slug: b?.slug ?? 'bnd-' + slugify(r.name),
  });
  const { busy, error, run } = useSubmit();
  const n = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));
  const save = () =>
    run(() =>
      call('/api/admin/branches', {
        id: b?.id,
        restaurantId: b ? undefined : r.id,
        slug: b ? undefined : f.slug,
        name: f.name,
        branchLabel: f.branchLabel || null,
        category: f.category,
        address: f.address || null,
        neighbourhood: f.neighbourhood || null,
        openingHours: f.openingHours || null,
        lat: n(f.lat),
        lon: n(f.lon),
        cuisines: f.cuisines.split(',').map((c) => c.trim()).filter(Boolean),
        studentPriority: Number(f.studentPriority),
        coverKey: f.coverKey || null,
      }).then(onSaved),
    );
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal
      title={b ? `Şubeyi düzenle · ${b.name}` : `Yeni şube · ${r.name}`}
      onClose={onClose}
      wide
      footer={
        <button className="btn" disabled={busy} onClick={() => void save()}>
          Kaydet
        </button>
      }
    >
      <div className="stack">
        <div className="grid3">
          <Field label="Şube adı">
            <input value={f.name} onChange={set('name')} />
          </Field>
          <Field label="Şube etiketi" hint="ör. Kurtuluş Caddesi">
            <input value={f.branchLabel} onChange={set('branchLabel')} />
          </Field>
          <Field label="Kategori">
            <select value={f.category} onChange={set('category')}>
              {Object.entries(CAT_TR).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid2">
          <Field label="Adres">
            <input value={f.address} onChange={set('address')} />
          </Field>
          <Field label="Mahalle">
            <input value={f.neighbourhood} onChange={set('neighbourhood')} />
          </Field>
        </div>
        <div className="grid3">
          <Field label="Enlem">
            <input value={f.lat} inputMode="decimal" onChange={set('lat')} />
          </Field>
          <Field label="Boylam">
            <input value={f.lon} inputMode="decimal" onChange={set('lon')} />
          </Field>
          <Field label="Öğrenci önceliği" hint="1 en yüksek">
            <select value={f.studentPriority} onChange={set('studentPriority')}>
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
            </select>
          </Field>
        </div>
        <div className="grid3">
          <Field label="Çalışma saatleri" hint="OSM biçimi, ör. Mo-Sa 10:00-21:00">
            <input value={f.openingHours} onChange={set('openingHours')} />
          </Field>
          <Field label="Mutfak türleri" hint="virgülle: homestyle, pizza…">
            <input value={f.cuisines} onChange={set('cuisines')} />
          </Field>
          <Field label="Temsili kapak (kütüphane anahtarı)" hint="Listeden seç; yüklenen görsel bunun yerine geçer">
            <input value={f.coverKey} onChange={set('coverKey')} list="cover-library" placeholder="ör. temsili__kapak-pide" />
          </Field>
        </div>
        <datalist id="cover-library">
          {libraryIds().map((k) => (
            <option key={k} value={k} />
          ))}
        </datalist>
        <div className="cover-preview">
          {f.coverKey && imageSrc(f.coverKey) ? (
            <>
              <img src={imageSrc(f.coverKey)} alt="" loading="lazy" />
              <span className="muted small">Temsili görsel — işletmenin kendi fotoğrafı değildir.</span>
            </>
          ) : f.coverKey ? (
            <span className="err small">Bu anahtar görsel kütüphanesinde yok; uygulamada ikon gösterilir.</span>
          ) : (
            <span className="muted small">Kapak seçilmedi; uygulamada ikon gösterilir.</span>
          )}
        </div>
        {!b ? (
          <Field label="Kısa ad (slug)" hint='"bnd-" ile başlamalı'>
            <input value={f.slug} onChange={set('slug')} />
          </Field>
        ) : null}
        {error ? <div className="err">{error}</div> : null}
      </div>
    </Modal>
  );
}

function VerifyForm({ b, onClose, onSaved }: { b: Branch; onClose: () => void; onSaved: () => void }) {
  const v = verOf(b);
  const [f, setF] = useState({
    status: v?.status ?? 'pending',
    basis: v?.basis ?? 'official_site',
    checkedAt: v?.checked_at?.slice(0, 10) ?? today(),
    reason: v?.reason ?? '',
    addSource: !b.verification_sources.length,
    sKind: 'official_site',
    sUrl: '',
    sTitle: '',
    sAccessed: today(),
  });
  const { busy, error, run } = useSubmit();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const save = () =>
    run(() =>
      call('/api/admin/verification', {
        branchId: b.id,
        status: f.status,
        basis: f.basis,
        checkedAt: f.checkedAt,
        reason: f.reason || null,
        source: f.addSource ? { kind: f.sKind, url: f.sUrl.trim(), title: f.sTitle.trim(), accessedAt: f.sAccessed } : undefined,
      }).then(onSaved),
    );
  return (
    <Modal
      title={`Doğrulama · ${b.name}`}
      onClose={onClose}
      footer={
        <button className="btn" disabled={busy} onClick={() => void save()}>
          Kaydet
        </button>
      }
    >
      <div className="stack">
        <div className="grid3">
          <Field label="Durum">
            <select value={f.status} onChange={set('status')}>
              <option value="verified">Doğrulandı</option>
              <option value="pending">Onay bekliyor</option>
              <option value="rejected">Reddedildi</option>
            </select>
          </Field>
          <Field label="Dayanak">
            <select value={f.basis} onChange={set('basis')}>
              {Object.entries(BASIS_TR).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Kontrol tarihi">
            <input type="date" value={f.checkedAt} max={today()} onChange={set('checkedAt')} />
          </Field>
        </div>
        <Field label={f.status === 'verified' ? 'Not (isteğe bağlı)' : 'Gerekçe (zorunlu)'}>
          <input value={f.reason} maxLength={500} onChange={set('reason')} />
        </Field>
        <div className="note small">Yalnız OSM ya da rehber kaydı "doğrulandı" sayılmaz. Yayındaki şubenin doğrulaması geri çekilemez; önce şubeyi arşivle.</div>
        <label className="row">
          <input type="checkbox" checked={f.addSource} onChange={(e) => setF({ ...f, addSource: e.target.checked })} /> Kaynak bağlantısı ekle
        </label>
        {f.addSource ? (
          <div className="grid2">
            <Field label="Kaynak türü">
              <select value={f.sKind} onChange={set('sKind')}>
                {Object.entries(VSRC_TR).map(([k, t]) => (
                  <option key={k} value={k}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Erişim tarihi">
              <input type="date" value={f.sAccessed} max={today()} onChange={set('sAccessed')} />
            </Field>
            <Field label="Bağlantı" hint="https://">
              <input value={f.sUrl} onChange={set('sUrl')} />
            </Field>
            <Field label="Başlık">
              <input value={f.sTitle} maxLength={200} onChange={set('sTitle')} />
            </Field>
          </div>
        ) : null}
        {error ? <div className="err">{error}</div> : null}
      </div>
    </Modal>
  );
}
