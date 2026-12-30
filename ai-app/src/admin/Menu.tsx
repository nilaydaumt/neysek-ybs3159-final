/** Menü, fiyat, ek ücret, toplu aktarım ve görsel yönetimi (şube bazında) */
import { useMemo, useState } from 'react';
import { call, apiBase } from './api';
import type { Restaurant } from './Venues';
import { Field, Modal, Status, StatusPill, tl, today, trDate, useLoad, useSubmit, useUI } from './ui';
import { readSheet, TEMPLATE_CSV } from '../lib/sheetImport';
import type { PreviewRow, RawRow, RowIssue } from '../lib/menuImport';

interface Price { id: string; price_kurus: number; observed_at: string; verified_at: string | null; source_id: string; created_at: string }
interface Dish {
  id: string; name: string; description: string | null; category_id: string | null; source_id: string; status: string; is_available: boolean;
  allergen_status: string; allergens: string[]; dish_prices: Price[]; image_mappings: { kind: string; library_key: string | null; media_id: string | null }[] | { kind: string; library_key: string | null; media_id: string | null } | null;
}
interface Source { id: string; kind: string; url: string | null; title: string | null; price_status: string; price_date: string | null; captured_at: string; verified_at: string | null }
interface Fee { id: string; label: string; amount_kurus: number; per: string; note: string | null; source_id: string }
interface Media { id: string; kind: string; is_representative: boolean; license: string; source_url: string | null; status: string; width: number; height: number; bytes: number; created_at: string }
interface MenuData { categories: { id: string; name: string; position: number }[]; dishes: Dish[]; sources: Source[]; fees: Fee[]; media: Media[] }

const SRC_TR: Record<string, string> = { restaurant: 'İşletmenin kendisi', team: 'NEYSEK ekibi', community: 'Topluluk', municipal: 'Belediye', news: 'Haber', osm: 'OpenStreetMap', gustu: 'Gustu' };
const PER_TR: Record<string, string> = { item: 'Ürün başına', person: 'Kişi başına', order: 'Sipariş başına', unspecified: 'Belirtilmemiş' };
const mapping = (d: Dish) => (Array.isArray(d.image_mappings) ? d.image_mappings[0] : d.image_mappings) ?? null;
const toKurus = (s: string) => {
  const n = Number(s.replace(/\s|₺/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : NaN;
};

async function allBranches(): Promise<{ id: string; label: string; status: string }[]> {
  const out: { id: string; label: string; status: string }[] = [];
  for (let page = 1; page < 50; page++) {
    const r = await call<{ items: Restaurant[]; total: number | null; pageSize: number }>(`/api/admin/restaurants?page=${page}`);
    for (const x of r.items) for (const b of x.branches) out.push({ id: b.id, label: b.name, status: b.status });
    if (r.items.length < r.pageSize) break;
  }
  return out.sort((a, b) => a.label.localeCompare(b.label, 'tr'));
}

export function MenuPage() {
  const branches = useLoad(allBranches, []);
  const [branch, setBranch] = useState('');
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Menü, fiyat ve görsel</h1>
          <p className="muted small">Fiyat değişikliği yeni kayıt olarak eklenir, geçmiş korunur. Doğrulanmamış fiyat menüde uyarıyla görünür, bütçe önerilerine girmez.</p>
        </div>
        <select className="inp" style={{ minWidth: 320 }} value={branch} onChange={(e) => setBranch(e.target.value)} aria-label="Şube seç">
          <option value="">Şube seç…</option>
          {branches.data?.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
              {b.status !== 'published' ? ' (yayında değil)' : ''}
            </option>
          ))}
        </select>
      </div>
      <Status loading={branches.loading} error={branches.error} retry={branches.reload} />
      {branch ? <BranchMenu key={branch} branchId={branch} /> : <p className="muted">Düzenlemek için bir şube seç.</p>}
    </>
  );
}

function BranchMenu({ branchId }: { branchId: string }) {
  const { data, error, loading, reload } = useLoad(() => call<MenuData>(`/api/admin/branches/${branchId}/menu`), [branchId]);
  const [tab, setTab] = useState<'menu' | 'fees' | 'sources' | 'import' | 'images'>('menu');
  return (
    <>
      <div className="tabs" role="tablist">
        {(
          [
            ['menu', 'Ürünler ve fiyatlar'],
            ['fees', 'Ek ücretler'],
            ['sources', 'Fiyat kaynakları'],
            ['import', 'Toplu aktarım (Excel/CSV)'],
            ['images', 'Kapak görseli'],
          ] as const
        ).map(([k, t]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={'tab' + (tab === k ? ' is-on' : '')} onClick={() => setTab(k)}>
            {t}
          </button>
        ))}
      </div>
      <Status loading={loading} error={error} retry={reload} />
      {data && tab === 'menu' ? <Dishes branchId={branchId} m={data} reload={reload} /> : null}
      {data && tab === 'fees' ? <Fees branchId={branchId} m={data} reload={reload} /> : null}
      {data && tab === 'sources' ? <Sources branchId={branchId} m={data} reload={reload} /> : null}
      {data && tab === 'import' ? <Import branchId={branchId} reload={reload} /> : null}
      {data && tab === 'images' ? <Images branchId={branchId} m={data} reload={reload} /> : null}
    </>
  );
}

/* ───────── Ürünler ───────── */
function Dishes({ branchId, m, reload }: { branchId: string; m: MenuData; reload: () => void }) {
  const [edit, setEdit] = useState<Dish | 'new' | null>(null);
  const [price, setPrice] = useState<Dish | null>(null);
  const [hist, setHist] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const { toast, confirm } = useUI();
  const cat = useMemo(() => new Map(m.categories.map((c) => [c.id, c.name])), [m.categories]);
  const src = useMemo(() => new Map(m.sources.map((s) => [s.id, s])), [m.sources]);
  const list = m.dishes.filter((d) => !filter || d.name.toLocaleLowerCase('tr').includes(filter.toLocaleLowerCase('tr')));
  const toggle = async (d: Dish) => {
    try {
      await call('/api/admin/dishes', { id: d.id, name: d.name, description: d.description, categoryId: d.category_id, active: !d.is_available });
      reload();
      toast(`${d.name}: ${d.is_available ? 'pasif' : 'aktif'}`);
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const archive = async (d: Dish) => {
    const reason = await confirm({ title: `${d.name} menüden kaldırılsın mı?`, text: 'Ürün arşivlenir; fiyat geçmişi silinmez ve geri alınabilir.', ok: 'Kaldır', danger: true, reason: true });
    if (!reason) return;
    try {
      await call('/api/admin/status', { table: 'dishes', id: d.id, status: 'archived', reason });
      reload();
      toast(`${d.name} kaldırıldı`, () => call('/api/admin/status', { table: 'dishes', id: d.id, status: 'published', reason: 'Geri alındı' }).then(reload));
    } catch (e) {
      toast((e as Error).message);
    }
  };
  return (
    <>
      <div className="row" style={{ marginBottom: 10 }}>
        <input className="inp grow" placeholder="Ürün ara" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <button className="btn" disabled={!m.sources.length} title={m.sources.length ? '' : 'Önce bir fiyat kaynağı ekle'} onClick={() => setEdit('new')}>
          Ürün ekle
        </button>
      </div>
      {!m.sources.length ? <div className="note" style={{ marginBottom: 10 }}>Bu şubenin fiyat kaynağı yok. Ürün eklemek için önce "Fiyat kaynakları" sekmesinden kaynak ekle.</div> : null}
      <table className="tbl">
        <thead>
          <tr>
            <th>Ürün</th>
            <th>Kategori</th>
            <th>Güncel fiyat</th>
            <th>Fiyat durumu</th>
            <th>Alerjen</th>
            <th>Durum</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {list.length === 0 ? (
            <tr>
              <td colSpan={7} className="muted">
                Ürün yok.
              </td>
            </tr>
          ) : null}
          {list.map((d) => {
            const p = d.dish_prices[0];
            const s = p ? src.get(p.source_id) : undefined;
            const verified = !!p?.verified_at && s?.price_status === 'current';
            return [
              <tr key={d.id}>
                <td>
                  <b>{d.name}</b>
                  {d.description ? <div className="muted small">{d.description}</div> : null}
                  {mapping(d)?.media_id ? <div className="small">Yüklenen görsel</div> : null}
                </td>
                <td>{d.category_id ? cat.get(d.category_id) : '—'}</td>
                <td className="tnum">
                  {tl(p?.price_kurus)}
                  <div className="muted small">{p ? trDate(p.observed_at) : ''}</div>
                </td>
                <td>{p ? verified ? <span className="pill">Doğrulandı</span> : <span className="pill unconfirmed">Doğrulanmadı · bütçeye girmez</span> : '—'}</td>
                <td className="small">{d.allergen_status === 'listed' && d.allergens.length ? d.allergens.join(', ') : <span className="muted">Bilinmiyor</span>}</td>
                <td>{d.status === 'archived' ? <StatusPill s="archived" /> : d.is_available ? <span className="pill">Aktif</span> : <span className="pill passive">Pasif</span>}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button className="btn ghost sm" onClick={() => setPrice(d)}>
                    Fiyat
                  </button>
                  <button className="btn ghost sm" onClick={() => setHist(hist === d.id ? null : d.id)}>
                    Geçmiş ({d.dish_prices.length})
                  </button>
                  <button className="btn ghost sm" onClick={() => setEdit(d)}>
                    Düzenle
                  </button>
                  {d.status !== 'archived' ? (
                    <>
                      <button className="btn ghost sm" onClick={() => void toggle(d)}>
                        {d.is_available ? 'Pasif yap' : 'Aktif yap'}
                      </button>
                      <button className="btn ghost sm" onClick={() => void archive(d)}>
                        Kaldır
                      </button>
                    </>
                  ) : null}
                </td>
              </tr>,
              hist === d.id ? (
                <tr key={d.id + ':h'}>
                  <td colSpan={7} style={{ background: '#fbfaf6' }}>
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>Fiyat</th>
                          <th>Gözlem tarihi</th>
                          <th>Kaynak</th>
                          <th>Doğrulama</th>
                          <th>Kayıt</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.dish_prices.map((x) => (
                          <tr key={x.id}>
                            <td className="tnum">{tl(x.price_kurus)}</td>
                            <td className="tnum">{trDate(x.observed_at)}</td>
                            <td className="small">{src.get(x.source_id)?.title ?? SRC_TR[src.get(x.source_id)?.kind ?? ''] ?? '—'}</td>
                            <td>{x.verified_at ? trDate(x.verified_at) : <span className="pill unconfirmed">Yok</span>}</td>
                            <td className="tnum small">{trDate(x.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </td>
                </tr>
              ) : null,
            ];
          })}
        </tbody>
      </table>
      {edit ? <DishForm branchId={branchId} m={m} d={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} onSaved={() => (setEdit(null), reload(), toast('Ürün kaydedildi'))} /> : null}
      {price ? <PriceForm d={price} m={m} onClose={() => setPrice(null)} onSaved={(v) => (setPrice(null), reload(), toast(v ? 'Fiyat eklendi (doğrulandı)' : 'Fiyat eklendi — doğrulanmadığı için bütçe önerilerine girmez'))} /> : null}
    </>
  );
}

const ALLERGENS: [string, string][] = [
  ['gluten', 'Gluten'], ['sut', 'Süt'], ['yumurta', 'Yumurta'], ['yer_fistigi', 'Yer fıstığı'], ['kabuklu_yemis', 'Kabuklu yemiş'], ['soya', 'Soya'], ['balik', 'Balık'],
  ['kabuklu_deniz', 'Kabuklu deniz ürünü'], ['susam', 'Susam'], ['hardal', 'Hardal'], ['kereviz', 'Kereviz'], ['sulfit', 'Sülfit'], ['lupin', 'Acı bakla'], ['yumusakca', 'Yumuşakça'],
];

function DishForm({ branchId, m, d, onClose, onSaved }: { branchId: string; m: MenuData; d?: Dish; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: d?.name ?? '',
    description: d?.description ?? '',
    categoryId: d?.category_id ?? m.categories[0]?.id ?? '',
    newCategory: '',
    active: d?.is_available ?? true,
    allergenKnown: d ? d.allergen_status === 'listed' : false,
    allergens: d?.allergens ?? [],
    sourceId: m.sources[0]?.id ?? '',
    price: '',
  });
  const [image, setImage] = useState<ImageDraft | null>(null);
  const { busy, error, run, setError } = useSubmit();
  const save = () =>
    run(async () => {
      let categoryId = f.categoryId || null;
      if (f.newCategory.trim()) categoryId = (await call<{ id: string }>('/api/admin/categories', { branchId, name: f.newCategory.trim(), position: m.categories.length })).id;
      const priceKurus = d ? undefined : toKurus(f.price);
      if (!d && !Number.isFinite(priceKurus)) return setError('Fiyat geçersiz (örnek: 125 ya da 125,50).');
      const r = await call<{ id: string }>('/api/admin/dishes', {
        id: d?.id,
        branchId,
        sourceId: f.sourceId,
        name: f.name,
        description: f.description || null,
        categoryId,
        active: f.active,
        allergens: f.allergenKnown ? f.allergens : [],
        priceKurus,
      });
      if (image) await uploadImage({ ...image, kind: 'dish', branchId, dishId: r.id });
      onSaved();
    });
  return (
    <Modal
      title={d ? `Ürünü düzenle · ${d.name}` : 'Ürün ekle'}
      onClose={onClose}
      wide
      footer={
        <button className="btn" disabled={busy || !f.name.trim() || (!!image && !image.ok)} onClick={() => void save()}>
          {busy ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
      }
    >
      <div className="stack">
        <div className="grid2">
          <Field label="Ürün adı">
            <input value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Kategori">
            <select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}>
              <option value="">— Kategorisiz —</option>
              {m.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid2">
          <Field label="Açıklama">
            <input value={f.description} maxLength={500} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
          <Field label="Yeni kategori (isteğe bağlı)" hint="Doldurulursa ürün bu yeni kategoriye eklenir">
            <input value={f.newCategory} maxLength={80} onChange={(e) => setF({ ...f, newCategory: e.target.value })} />
          </Field>
        </div>
        {!d ? (
          <div className="grid2">
            <Field label="Fiyat (₺)">
              <input value={f.price} inputMode="decimal" placeholder="125,50" onChange={(e) => setF({ ...f, price: e.target.value })} />
            </Field>
            <Field label="Fiyat kaynağı" hint="Doğrulanmamış kaynaktan gelen fiyat bütçe önerilerine girmez">
              <select value={f.sourceId} onChange={(e) => setF({ ...f, sourceId: e.target.value })}>
                {m.sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {(s.title ?? SRC_TR[s.kind]) + ' · ' + (s.price_status === 'current' && s.verified_at ? 'güncel, doğrulandı' : 'teyitsiz')}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}
        <label className="row">
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Aktif (uygulamada görünür)
        </label>
        <div className="card">
          <label className="row">
            <input type="checkbox" checked={f.allergenKnown} onChange={(e) => setF({ ...f, allergenKnown: e.target.checked })} /> İşletme alerjen bilgisini yayımladı
          </label>
          {f.allergenKnown ? (
            <div className="row" style={{ marginTop: 8 }}>
              {ALLERGENS.map(([k, t]) => (
                <label key={k} className="row small" style={{ gap: 4 }}>
                  <input type="checkbox" checked={f.allergens.includes(k)} onChange={(e) => setF({ ...f, allergens: e.target.checked ? [...f.allergens, k] : f.allergens.filter((x) => x !== k) })} />
                  {t}
                </label>
              ))}
            </div>
          ) : (
            <p className="muted small">Yayımlanmadıysa uygulamada "Alerjen bilgisi: Bilinmiyor" görünür. Tahmine dayalı alerjen girilmez.</p>
          )}
        </div>
        <ImagePicker label="Ürün görseli (isteğe bağlı)" draft={image} onChange={setImage} maxSide={1000} />
        {error ? <div className="err">{error}</div> : null}
      </div>
    </Modal>
  );
}

function PriceForm({ d, m, onClose, onSaved }: { d: Dish; m: MenuData; onClose: () => void; onSaved: (verified: boolean) => void }) {
  const [price, setPrice] = useState('');
  const [sourceId, setSourceId] = useState(m.sources[0]?.id ?? '');
  const [observedAt, setObservedAt] = useState(today());
  const { busy, error, run, setError } = useSubmit();
  const save = () =>
    run(async () => {
      const k = toKurus(price);
      if (!Number.isFinite(k)) return setError('Fiyat geçersiz (örnek: 125 ya da 125,50).');
      const r = await call<{ verified: boolean }>('/api/admin/prices', { dishId: d.id, sourceId, priceKurus: k, observedAt });
      onSaved(r.verified);
    });
  return (
    <Modal
      title={`Yeni fiyat · ${d.name}`}
      onClose={onClose}
      footer={
        <button className="btn" disabled={busy || !price || !sourceId} onClick={() => void save()}>
          Fiyatı ekle
        </button>
      }
    >
      <div className="stack">
        <p className="muted small">Mevcut fiyat: {tl(d.dish_prices[0]?.price_kurus)}. Yeni fiyat geçmişe eklenir; eski kayıt silinmez.</p>
        <div className="grid3">
          <Field label="Fiyat (₺)">
            <input value={price} inputMode="decimal" autoFocus onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label="Gözlem tarihi">
            <input type="date" value={observedAt} max={today()} onChange={(e) => setObservedAt(e.target.value)} />
          </Field>
          <Field label="Kaynak">
            <select value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              {m.sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {(s.title ?? SRC_TR[s.kind]) + ' · ' + (s.price_status === 'current' && s.verified_at ? 'doğrulandı' : 'teyitsiz')}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {error ? <div className="err">{error}</div> : null}
      </div>
    </Modal>
  );
}

/* ───────── Ek ücretler ───────── */
function Fees({ branchId, m, reload }: { branchId: string; m: MenuData; reload: () => void }) {
  const [edit, setEdit] = useState<Fee | 'new' | null>(null);
  const { confirm, toast } = useUI();
  const del = async (f: Fee) => {
    if (!(await confirm({ title: `"${f.label}" silinsin mi?`, text: 'Ek ücret kaydı kaldırılır; işlem geçmişinde kalır.', ok: 'Sil', danger: true }))) return;
    try {
      await call('/api/admin/fees/delete', { id: f.id });
      reload();
      toast('Ek ücret silindi', () => call('/api/admin/fees', { branchId, sourceId: f.source_id, label: f.label, amountKurus: f.amount_kurus, per: f.per, note: f.note }).then(reload));
    } catch (e) {
      toast((e as Error).message);
    }
  };
  return (
    <>
      <div className="note" style={{ marginBottom: 10 }}>
        Uygulama birimi belirsiz ek ücret (ör. açıklamasız "Servis ücreti") kesin toplam ya da garantili en kötü durum olarak hesaplanmaz; kullanıcıya "olası ek ücret, uygulanma şekli belirsiz"
        olarak gösterilir.
      </div>
      <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 10 }}>
        <button className="btn" disabled={!m.sources.length} onClick={() => setEdit('new')}>
          Ek ücret ekle
        </button>
      </div>
      <table className="tbl">
        <thead>
          <tr>
            <th>Ücret</th>
            <th>Tutar</th>
            <th>Uygulama birimi</th>
            <th>Not</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {m.fees.length === 0 ? (
            <tr>
              <td colSpan={5} className="muted">
                Ek ücret yok.
              </td>
            </tr>
          ) : null}
          {m.fees.map((f) => (
            <tr key={f.id}>
              <td>
                <b>{f.label}</b>
              </td>
              <td className="tnum">{tl(f.amount_kurus)}</td>
              <td>{f.per === 'unspecified' ? <span className="pill unconfirmed">Belirtilmemiş</span> : PER_TR[f.per]}</td>
              <td className="small">{f.note ?? '—'}</td>
              <td style={{ textAlign: 'right' }}>
                <button className="btn ghost sm" onClick={() => setEdit(f)}>
                  Düzenle
                </button>
                <button className="btn ghost sm" onClick={() => void del(f)}>
                  Sil
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {edit ? <FeeForm branchId={branchId} m={m} f={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} onSaved={() => (setEdit(null), reload(), toast('Ek ücret kaydedildi'))} /> : null}
    </>
  );
}
function FeeForm({ branchId, m, f, onClose, onSaved }: { branchId: string; m: MenuData; f?: Fee; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ label: f?.label ?? 'Servis ücreti', amount: f ? String(f.amount_kurus / 100).replace('.', ',') : '', per: f?.per ?? 'unspecified', note: f?.note ?? '', sourceId: f?.source_id ?? m.sources[0]?.id ?? '' });
  const { busy, error, run, setError } = useSubmit();
  const save = () =>
    run(async () => {
      const k = toKurus(v.amount);
      if (!Number.isFinite(k)) return setError('Tutar geçersiz.');
      await call('/api/admin/fees', { id: f?.id, branchId, sourceId: v.sourceId, label: v.label, amountKurus: k, per: v.per, note: v.note || null });
      onSaved();
    });
  return (
    <Modal
      title={f ? 'Ek ücreti düzenle' : 'Ek ücret ekle'}
      onClose={onClose}
      footer={
        <button className="btn" disabled={busy} onClick={() => void save()}>
          Kaydet
        </button>
      }
    >
      <div className="stack">
        <div className="grid3">
          <Field label="Ücret adı">
            <input value={v.label} maxLength={80} onChange={(e) => setV({ ...v, label: e.target.value })} />
          </Field>
          <Field label="Tutar (₺)">
            <input value={v.amount} inputMode="decimal" onChange={(e) => setV({ ...v, amount: e.target.value })} />
          </Field>
          <Field label="Uygulama birimi">
            <select value={v.per} onChange={(e) => setV({ ...v, per: e.target.value })}>
              {Object.entries(PER_TR).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label={v.per === 'unspecified' ? 'Not (zorunlu: kaynakta ne yazdığını açıkla)' : 'Not'}>
          <textarea value={v.note} maxLength={500} onChange={(e) => setV({ ...v, note: e.target.value })} />
        </Field>
        {!f ? (
          <Field label="Kaynak">
            <select value={v.sourceId} onChange={(e) => setV({ ...v, sourceId: e.target.value })}>
              {m.sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title ?? SRC_TR[s.kind]}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {error ? <div className="err">{error}</div> : null}
      </div>
    </Modal>
  );
}

/* ───────── Fiyat kaynakları ───────── */
function Sources({ branchId, m, reload }: { branchId: string; m: MenuData; reload: () => void }) {
  const [f, setF] = useState({ kind: 'restaurant', url: '', title: '', priceStatus: 'unconfirmed', priceDate: '', verified: false });
  const { busy, error, run } = useSubmit();
  const { toast } = useUI();
  const save = () =>
    run(() =>
      call('/api/admin/sources', { branchId, kind: f.kind, url: f.url.trim() || null, title: f.title, priceStatus: f.priceStatus, priceDate: f.priceDate || null, verified: f.verified }).then(() => {
        reload();
        toast('Kaynak eklendi');
        setF({ ...f, url: '', title: '', priceDate: '' });
      }),
    );
  return (
    <div className="stack">
      <table className="tbl">
        <thead>
          <tr>
            <th>Kaynak</th>
            <th>Tür</th>
            <th>Fiyat durumu</th>
            <th>Fiyat tarihi</th>
            <th>Doğrulama</th>
          </tr>
        </thead>
        <tbody>
          {m.sources.length === 0 ? (
            <tr>
              <td colSpan={5} className="muted">
                Kaynak yok.
              </td>
            </tr>
          ) : null}
          {m.sources.map((s) => (
            <tr key={s.id}>
              <td>
                {s.url ? (
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    {s.title ?? s.url}
                  </a>
                ) : (
                  s.title ?? '—'
                )}
              </td>
              <td>{SRC_TR[s.kind] ?? s.kind}</td>
              <td>
                <StatusPill s={s.price_status} />
              </td>
              <td className="tnum">{s.price_date ?? '—'}</td>
              <td className="tnum">{s.verified_at ? trDate(s.verified_at) : <span className="pill unconfirmed">Yok</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="card stack">
        <h3>Kaynak ekle</h3>
        <div className="grid3">
          <Field label="Tür">
            <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
              {Object.entries(SRC_TR).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Başlık">
            <input value={f.title} maxLength={200} placeholder="ör. İşletme menüsü (web sitesi)" onChange={(e) => setF({ ...f, title: e.target.value })} />
          </Field>
          <Field label="Bağlantı" hint="https:// (ekip gözlemi için boş bırakılabilir)">
            <input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
          </Field>
        </div>
        <div className="grid3">
          <Field label="Fiyat durumu">
            <select value={f.priceStatus} onChange={(e) => setF({ ...f, priceStatus: e.target.value, verified: e.target.value === 'current' ? f.verified : false })}>
              <option value="unconfirmed">Teyitsiz (bütçeye girmez)</option>
              <option value="current">Güncel</option>
            </select>
          </Field>
          <Field label="Fiyat tarihi" hint="YYYY-AA ya da YYYY-AA-GG">
            <input value={f.priceDate} placeholder="2026-11" onChange={(e) => setF({ ...f, priceDate: e.target.value })} />
          </Field>
          <label className="row" style={{ alignSelf: 'end' }}>
            <input type="checkbox" disabled={f.priceStatus !== 'current'} checked={f.verified} onChange={(e) => setF({ ...f, verified: e.target.checked })} /> Fiyatları bugün kaynaktan doğruladım
          </label>
        </div>
        {error ? <div className="err">{error}</div> : null}
        <div>
          <button className="btn" disabled={busy || !f.title.trim()} onClick={() => void save()}>
            Kaynağı ekle
          </button>
        </div>
      </div>
    </div>
  );
}

/* ───────── Toplu aktarım ───────── */
interface Preview { rows: PreviewRow[]; issues: RowIssue[]; summary: { total: number; valid: number; errors: number; new: number; price: number; update: number; same: number }; digest: string }
const ACT_TR: Record<string, string> = { new: 'Yeni ürün', price: 'Fiyat değişikliği', update: 'Bilgi güncelleme', same: 'Değişiklik yok' };

function Import({ branchId, reload }: { branchId: string; reload: () => void }) {
  const [file, setFile] = useState<{ name: string; rows: RawRow[] } | null>(null);
  const [pv, setPv] = useState<Preview | null>(null);
  const [src, setSrc] = useState({ kind: 'restaurant', url: '', title: '', priceStatus: 'unconfirmed', priceDate: '', observedAt: today() });
  const [ok, setOk] = useState(false);
  const { busy, error, run } = useSubmit();
  const { toast } = useUI();
  const pick = async (f: File | undefined) => {
    setPv(null);
    setOk(false);
    setFile(null);
    if (!f) return;
    await run(async () => {
      const rows = await readSheet(f.name, new Uint8Array(await f.arrayBuffer()));
      if (!rows.length) throw new Error('Dosyada veri satırı yok.');
      setFile({ name: f.name, rows });
      setPv(await call<Preview>('/api/admin/import/preview', { branchId, rows }));
    });
  };
  const apply = () =>
    run(async () => {
      if (!file || !pv) return;
      const r = await call<{ inserted: number; updated: number; prices: number; unchanged: number }>('/api/admin/import/apply', {
        branchId,
        rows: file.rows,
        digest: pv.digest,
        confirm: true,
        source: { kind: src.kind, url: src.url.trim() || null, title: src.title, priceStatus: src.priceStatus, priceDate: src.priceDate || null, observedAt: src.observedAt },
      });
      toast(`Aktarıldı: ${r.inserted} yeni ürün, ${r.updated} güncelleme, ${r.prices} yeni fiyat, ${r.unchanged} değişmeyen`);
      setFile(null);
      setPv(null);
      setOk(false);
      reload();
    });
  const template = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + TEMPLATE_CSV], { type: 'text/csv;charset=utf-8' }));
    a.download = 'neysek-menu-sablonu.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="stack">
      <div className="card stack">
        <div className="row">
          <div className="grow">
            <h3>1. Dosya seç</h3>
            <p className="muted small">Excel (.xlsx) ya da CSV. Sütunlar: kategori, ürün, açıklama, fiyat, aktif. En fazla 1000 satır, 2 MB.</p>
          </div>
          <button className="btn secondary sm" onClick={template}>
            Şablonu indir (CSV)
          </button>
        </div>
        <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => void pick(e.target.files?.[0])} />
      </div>
      {error ? <div className="err">{error}</div> : null}
      {busy && !pv ? <p className="muted">Dosya okunuyor ve doğrulanıyor…</p> : null}
      {pv ? (
        <>
          <div className="card stack">
            <h3>2. Önizleme · {file?.name}</h3>
            <div className="stats">
              <div className="stat">
                <span className="muted small">Satır</span>
                <b>{pv.summary.total}</b>
              </div>
              <div className={'stat' + (pv.summary.errors ? ' warn' : '')}>
                <span className="muted small">Hatalı</span>
                <b>{pv.summary.errors}</b>
              </div>
              <div className="stat">
                <span className="muted small">Yeni ürün</span>
                <b>{pv.summary.new}</b>
              </div>
              <div className="stat">
                <span className="muted small">Fiyat değişikliği</span>
                <b>{pv.summary.price}</b>
              </div>
              <div className="stat">
                <span className="muted small">Güncelleme / aynı</span>
                <b>
                  {pv.summary.update} / {pv.summary.same}
                </b>
              </div>
            </div>
            {pv.issues.length ? (
              <div className="err">
                <b>Hatalı satırlar düzeltilmeden aktarım yapılamaz.</b>
                <ul>
                  {pv.issues.slice(0, 30).map((i) => (
                    <li key={i.line}>
                      {i.line}. satır: {i.errors.join(' ')}
                    </li>
                  ))}
                </ul>
                {pv.issues.length > 30 ? <p>… ve {pv.issues.length - 30} satır daha</p> : null}
              </div>
            ) : null}
            <div style={{ maxHeight: 360, overflow: 'auto' }}>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Satır</th>
                    <th>Kategori</th>
                    <th>Ürün</th>
                    <th>Fiyat</th>
                    <th>Önceki</th>
                    <th>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {pv.rows.map((r) => (
                    <tr key={r.line}>
                      <td className="tnum">{r.line}</td>
                      <td>{r.category}</td>
                      <td>
                        {r.name}
                        {!r.active ? <span className="pill passive"> pasif</span> : null}
                      </td>
                      <td className="tnum">{tl(r.priceKurus)}</td>
                      <td className="tnum">{tl(r.oldPriceKurus)}</td>
                      <td>
                        <span className={'pill' + (r.action === 'same' ? ' archived' : r.action === 'price' ? ' pending' : '')}>{ACT_TR[r.action]}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {!pv.issues.length ? (
            <div className="card stack">
              <h3>3. Fiyat kaynağı ve onay</h3>
              <div className="grid3">
                <Field label="Kaynak türü">
                  <select value={src.kind} onChange={(e) => setSrc({ ...src, kind: e.target.value })}>
                    {Object.entries(SRC_TR).map(([k, t]) => (
                      <option key={k} value={k}>
                        {t}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Kaynak başlığı">
                  <input value={src.title} maxLength={200} onChange={(e) => setSrc({ ...src, title: e.target.value })} />
                </Field>
                <Field label="Bağlantı" hint="https://">
                  <input value={src.url} onChange={(e) => setSrc({ ...src, url: e.target.value })} />
                </Field>
              </div>
              <div className="grid3">
                <Field label="Fiyat durumu">
                  <select value={src.priceStatus} onChange={(e) => setSrc({ ...src, priceStatus: e.target.value })}>
                    <option value="unconfirmed">Teyitsiz (bütçeye girmez)</option>
                    <option value="current">Güncel ve bugün doğrulandı</option>
                  </select>
                </Field>
                <Field label="Fiyat tarihi" hint="YYYY-AA ya da YYYY-AA-GG">
                  <input value={src.priceDate} onChange={(e) => setSrc({ ...src, priceDate: e.target.value })} />
                </Field>
                <Field label="Gözlem tarihi">
                  <input type="date" value={src.observedAt} max={today()} onChange={(e) => setSrc({ ...src, observedAt: e.target.value })} />
                </Field>
              </div>
              <label className="row">
                <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> Önizlemeyi kontrol ettim; {pv.summary.new} yeni ürün ve {pv.summary.price} fiyat değişikliği
                aktarılsın. (Tek işlemde uygulanır; hata olursa hiçbir değişiklik kalmaz.)
              </label>
              <div>
                <button className="btn" disabled={busy || !ok || !src.title.trim()} onClick={() => void apply()}>
                  {busy ? 'Aktarılıyor…' : 'Aktarımı uygula'}
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/* ───────── Görseller ───────── */
interface ImageDraft { ok: boolean; preview: string; dataBase64: string; width: number; height: number; bytes: number; isRepresentative: boolean; license: string; sourceUrl: string; attribution: string; error?: string }
const MAX_INPUT = 10 * 1024 * 1024;
const MAX_OUT = 600_000;

/** Tarayıcıda WebP'ye dönüştürür ve boyutlandırır (sunucu yine baytlardan doğrular) */
async function toWebp(file: File, maxSide: number): Promise<Omit<ImageDraft, 'isRepresentative' | 'license' | 'sourceUrl' | 'attribution' | 'ok'>> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Yalnız JPEG, PNG ya da WebP görsel yüklenebilir.');
  if (file.size > MAX_INPUT) throw new Error('Görsel en fazla 10 MB olabilir.');
  const bmp = await createImageBitmap(file);
  if (bmp.width < 64 || bmp.height < 64) throw new Error('Görsel en az 64×64 piksel olmalı.');
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  let blob: Blob | null = null;
  for (const q of [0.82, 0.72, 0.6, 0.5]) {
    blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', q));
    if (!blob || blob.type !== 'image/webp') throw new Error('Bu tarayıcı WebP dönüştürmeyi desteklemiyor; Chrome ya da Edge kullan.');
    if (blob.size <= MAX_OUT) break;
  }
  if (!blob || blob.size > MAX_OUT) throw new Error('Görsel 600 KB altına sıkıştırılamadı; daha küçük bir görsel seç.');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { preview: URL.createObjectURL(blob), dataBase64: btoa(bin), width: w, height: h, bytes: blob.size };
}

function ImagePicker({ label, draft, onChange, maxSide }: { label: string; draft: ImageDraft | null; onChange: (d: ImageDraft | null) => void; maxSide: number }) {
  const [err, setErr] = useState<string | null>(null);
  const meta = draft ?? { isRepresentative: true, license: '', sourceUrl: '', attribution: '' };
  const valid = (d: ImageDraft) => d.license.trim().length >= 3 && (d.isRepresentative || /^https:\/\//.test(d.sourceUrl.trim()));
  const set = (p: Partial<ImageDraft>) => draft && onChange({ ...draft, ...p, ok: valid({ ...draft, ...p }) });
  return (
    <div className="card stack">
      <h3>{label}</h3>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={async (e) => {
          setErr(null);
          const f = e.target.files?.[0];
          if (!f) return onChange(null);
          try {
            const img = await toWebp(f, maxSide);
            const d = { ...img, isRepresentative: meta.isRepresentative, license: meta.license, sourceUrl: meta.sourceUrl, attribution: meta.attribution, ok: false };
            onChange({ ...d, ok: valid(d) });
          } catch (x) {
            setErr((x as Error).message);
            onChange(null);
          }
        }}
      />
      {err ? <div className="err">{err}</div> : null}
      {draft ? (
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <img className="thumb" src={draft.preview} alt="Önizleme" />
          <div className="stack grow">
            <p className="muted small">
              WebP · {draft.width}×{draft.height} · {Math.round(draft.bytes / 1024)} KB
            </p>
            <div className="row">
              <label className="row small">
                <input type="radio" checked={draft.isRepresentative} onChange={() => set({ isRepresentative: true })} /> Temsili görsel (işletmeye ait değil, "Temsili görsel" etiketiyle gösterilir)
              </label>
              <label className="row small">
                <input type="radio" checked={!draft.isRepresentative} onChange={() => set({ isRepresentative: false })} /> İşletmenin gerçek fotoğrafı
              </label>
            </div>
            <div className="grid2">
              <Field label="Lisans / kullanım izni (zorunlu)">
                <input value={draft.license} maxLength={200} placeholder="ör. İşletme izni (e-posta, 27.11.2026)" onChange={(e) => set({ license: e.target.value })} />
              </Field>
              <Field label={draft.isRepresentative ? 'Kaynak bağlantısı (isteğe bağlı)' : 'Kaynak bağlantısı (zorunlu)'}>
                <input value={draft.sourceUrl} placeholder="https://" onChange={(e) => set({ sourceUrl: e.target.value })} />
              </Field>
            </div>
            <Field label="Atıf (isteğe bağlı)">
              <input value={draft.attribution} maxLength={200} onChange={(e) => set({ attribution: e.target.value })} />
            </Field>
            {!draft.ok ? <p className="muted small">Lisans bilgisi{draft.isRepresentative ? '' : ' ve kaynak bağlantısı'} girilmeden yüklenmez.</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

async function uploadImage(d: ImageDraft & { kind: 'cover' | 'dish'; branchId: string; dishId?: string }) {
  return call<{ id: string; url: string }>('/api/admin/media', {
    kind: d.kind,
    branchId: d.branchId,
    dishId: d.dishId,
    isRepresentative: d.isRepresentative,
    license: d.license.trim(),
    sourceUrl: d.sourceUrl.trim() || null,
    attribution: d.attribution.trim() || null,
    dataBase64: d.dataBase64,
  });
}

function Images({ branchId, m, reload }: { branchId: string; m: MenuData; reload: () => void }) {
  const [draft, setDraft] = useState<ImageDraft | null>(null);
  const { busy, error, run } = useSubmit();
  const { toast } = useUI();
  const covers = m.media.filter((x) => x.kind === 'cover');
  return (
    <div className="stack">
      <ImagePicker label="Yeni kapak görseli" draft={draft} onChange={setDraft} maxSide={1600} />
      {error ? <div className="err">{error}</div> : null}
      <div>
        <button
          className="btn"
          disabled={busy || !draft?.ok}
          onClick={() =>
            void run(async () => {
              await uploadImage({ ...draft!, kind: 'cover', branchId });
              setDraft(null);
              reload();
              toast('Kapak görseli yüklendi ve şubeye atandı');
            })
          }
        >
          {busy ? 'Yükleniyor…' : 'Kapak olarak yükle'}
        </button>
      </div>
      <h3>Yüklenen görseller</h3>
      {m.media.length === 0 ? <p className="muted">Bu şube için yüklenmiş görsel yok. Uygulama kütüphanedeki temsili kapağı kullanır.</p> : null}
      <div className="row" style={{ alignItems: 'flex-start' }}>
        {m.media.map((x) => (
          <div key={x.id} className="card" style={{ width: 260 }}>
            <img className="thumb" style={{ width: '100%', height: 140 }} src={`${apiBase()}/api/media/${x.id}`} alt="" onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />
            <div className="row small" style={{ marginTop: 6 }}>
              <span className="pill">{x.kind === 'cover' ? 'Kapak' : 'Ürün'}</span>
              <span className={'pill' + (x.is_representative ? ' pending' : '')}>{x.is_representative ? 'Temsili' : 'Gerçek fotoğraf'}</span>
              {covers[0]?.id === x.id ? <span className="pill">Son kapak</span> : null}
            </div>
            <p className="muted small">
              {x.license}
              {x.source_url ? (
                <>
                  {' · '}
                  <a href={x.source_url} target="_blank" rel="noopener noreferrer">
                    kaynak
                  </a>
                </>
              ) : null}
              <br />
              {x.width}×{x.height} · {Math.round(x.bytes / 1024)} KB · {trDate(x.created_at)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
