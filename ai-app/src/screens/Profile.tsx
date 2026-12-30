import { PersonalFlag } from '../components/cards';
import { useState } from 'react';
import { favoriteCounts } from '../features/favorites/favorites';
import { useFavoriteItems, useFavoriteToggle } from '../features/favorites/useFavorites';
import { VenueCard } from '../features/venues/RealVenues';
import { SampleNote } from '../features/reviews/Reviews';
import { resolveDishImage } from '../data/images/registry';
import { IS_DEMO, IS_PRESENTATION } from '../config/mode';
import { RestaurantCard } from '../components/cards';
import { DemoNote, EmptyState, FoodImage, Logo, MealIcon, PriceMark, PriceNote, TopBar } from '../components/common';
import { Icon, type IconName } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { useUI } from '../components/ui';
import { AVOIDS, cuisineLabel, dishById, restaurantById } from '../data/restaurants';
import { summarize } from '../lib/budget';
import { formatLongDate, formatTime, parseDateKey } from '../lib/date';
import { formatTL } from '../lib/money';
import { navigate } from '../state/router';
import { resetStorage, useApp } from '../state/store';
import { ACCOUNTS, LocationPreference, PasswordSheet, SyncNotice } from './Account';
import { leaveAccount } from '../features/account/actions';
import { loadLocation, locationLabel } from '../features/location/locationStore';

/* ───────── Ekran 14 — Favoriler ve harcama geçmişi ───────── */

/** Geliştirici test modu (kurgusal demo kataloğu): eski liste */
function DemoFavorites() {
  const { state, dispatch } = useApp();
  const favR = state.favorites.restaurants.map(restaurantById).filter(Boolean);
  const favD = state.favorites.dishes.map(dishById).filter(Boolean);
  if (!favR.length && !favD.length) return <EmptyState icon="heart" title="Henüz favorin yok" text="Kalp simgesine dokunarak ekleyebilirsin." />;
  return (
    <>
      <div className="stack">
        {favR.map((r) => (
          <RestaurantCard key={r!.id} r={r!} compact />
        ))}
      </div>
      <div className="card list-card">
        {favD.map((d) => (
          <div className="fav-dish" key={d!.id}>
            <button className="fav-dish__main" onClick={() => navigate(`/dish/${encodeURIComponent(d!.id)}`)}>
              <FoodImage images={[d!.image]} alt={d!.name} className="fav-dish__img" />
              <span>
                <b>{d!.name}</b>
                <small className="muted tnum">{formatTL(d!.price)}</small>
                <PersonalFlag name={d!.name} restaurantId={d!.restaurantId} category={d!.category} dishId={d!.id} />
              </span>
            </button>
            <button className="icon-btn icon-btn--soft" aria-label="Favorilerden çıkar" onClick={() => dispatch({ type: 'TOGGLE_FAV_DISH', id: d!.id })}>
              <Icon name="heart-fill" size={18} className="is-fav" />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

/**
 * Aşama 7.2.6 · Favorilerim: Restoranlar ve Yemekler ayrı sekmelerde. Her favori kendi kimliğiyle işletme/menü ucundan
 * çözülür (menüsü olmayan gerçek işletmeler de görünür); arşivlenen işletmeler listelenmez.
 */
function Favorites({ sec }: { sec: 'venues' | 'dishes' }) {
  const { venues, dishes, retry } = useFavoriteItems();
  const favs = useFavoriteToggle();
  const setSec = (x: 'venues' | 'dishes') => navigate(`/library?tab=fav${x === 'dishes' ? '&sec=dishes' : ''}`, { replace: true });
  const list = sec === 'venues' ? venues : dishes;
  const loading = list.some((x) => x.s === 'loading');
  const failed = list.some((x) => x.s === 'error');
  const gone = list.filter((x) => x.s === 'missing');
  const explore = (
    <button className="btn btn-primary btn-sm" onClick={() => navigate('/discover')}>
      <Icon name="compass" size={16} />
      Keşfet'e git
    </button>
  );
  return (
    <>
      <div className="segmented" role="tablist" aria-label="Favori türü">
        <button role="tab" aria-selected={sec === 'venues'} className={sec === 'venues' ? 'is-on' : ''} onClick={() => setSec('venues')}>
          Restoranlar <span className="muted tnum">{venues.length}</span>
        </button>
        <button role="tab" aria-selected={sec === 'dishes'} className={sec === 'dishes' ? 'is-on' : ''} onClick={() => setSec('dishes')}>
          Yemekler <span className="muted tnum">{dishes.length}</span>
        </button>
      </div>

      {list.length === 0 ? (
        sec === 'venues' ? (
          <EmptyState icon="heart" title="Henüz favori restoranın yok" text="Beğendiğin restoranların kartındaki kalbe dokun; burada toplanır ve bir dokunuşla açılır." action={explore} />
        ) : (
          <EmptyState icon="bowl" title="Henüz favori yemeğin yok" text="Restoran menülerinde yemek görselinin üzerindeki kalbe dokunarak kaydedebilirsin." action={explore} />
        )
      ) : (
        <>
          {failed ? (
            <div className="notice notice--warm" role="alert">
              <Icon name="info" size={18} />
              <p>
                Bazı favoriler şu an yüklenemedi.{' '}
                <button className="link-btn" onClick={retry}>
                  Tekrar dene
                </button>
              </p>
            </div>
          ) : null}
          {loading ? (
            <p className="result-count muted small" role="status">
              Favoriler yükleniyor…
            </p>
          ) : null}
          {sec === 'venues' ? (
            <div className="stack fav-venues">
              <SampleNote items={venues.flatMap((f) => (f.s === 'ok' ? [{ id: f.venue.id, brandId: f.venue.brandId, brandWide: (f.venue.branchCount ?? 1) > 1 }] : []))} />
              {venues.map((f) => (f.s === 'ok' ? <VenueCard key={f.id} v={f.venue} showDistance={false} /> : null))}
            </div>
          ) : (
            <>
            <PriceNote est={dishes.some((f) => f.s === 'ok' && f.item.priceEstimated)} del={dishes.some((f) => f.s === 'ok' && f.item.priceKind === 'delivery')} />
            <div className="card list-card fav-dishes">
              {dishes.map((f) => {
                if (f.s !== 'ok') return null;
                const d = f.item;
                const est = !!d.priceEstimated;
                return (
                  <div className="fav-dish" key={f.id} data-fav-dish={f.id}>
                    <button className="fav-dish__main" onClick={() => navigate(`/venue/${encodeURIComponent(d.venueId)}?item=${encodeURIComponent(d.id)}`)}>
                      <FoodImage images={[d.imageKey ?? resolveDishImage({ id: d.id, name: d.name, category: d.category ?? undefined })]} alt={d.name} className="fav-dish__img" />
                      <span>
                        <b>{d.name}</b>
                        <small className="muted">
                          {f.venue?.name ?? 'İşletme'}
                          {d.price != null ? (
                            <>
                              {' · '}
                              <span className="tnum">
                                <PriceMark est={est} kind={d.priceKind} />
                                {formatTL(d.price)}
                              </span>
                            </>
                          ) : null}
                        </small>
                        <PersonalFlag name={d.name} restaurantId={d.venueId} category={d.category} />
                      </span>
                    </button>
                    <button className="icon-btn icon-btn--soft" aria-label={`${d.name} favorilerden çıkar`} onClick={() => favs.toggleDish(d.id, d.name)}>
                      <Icon name="heart-fill" size={18} className="is-fav" />
                    </button>
                  </div>
                );
              })}
            </div>
            </>
          )}
          {gone.length ? (
            <div className="card fav-gone">
              <p className="muted small">
                {gone.length} favori artık katalogda bulunmuyor (işletme ya da ürün kaldırılmış olabilir).
              </p>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => gone.forEach((g) => (sec === 'venues' ? favs.toggleVenue(g.id, 'Kaldırılmış kayıt') : favs.toggleDish(g.id, 'Kaldırılmış kayıt')))}
              >
                Listeden çıkar
              </button>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}

export function Library({ query }: { query: URLSearchParams }) {
  const { state, dispatch } = useApp();
  const { openExpense, confirm, toast } = useUI();
  // Aşama 7.2.6: Favorilerim ve Harcama geçmişi ayrı ekranlardır (Profil'de ayrı satırlar); sekme adreste tutulur,
  // böylece detaya gidip geri dönünce aynı sekme açılır.
  const tab: 'fav' | 'history' = query.get('tab') === 'history' ? 'history' : 'fav';

  const byDate = new Map<string, typeof state.expenses>();
  for (const e of [...state.expenses].sort((a, b) => b.createdAt - a.createdAt)) {
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date)!.push(e);
  }
  const dates = [...byDate.keys()].sort((a, b) => b.localeCompare(a));

  return (
    <div className="screen screen-in">
      <TopBar back backTo="/profile" title={tab === 'fav' ? 'Favorilerim' : 'Harcama geçmişi'} />

      {tab === 'fav' ? (
        IS_DEMO ? <DemoFavorites /> : <Favorites sec={query.get('sec') === 'dishes' ? 'dishes' : 'venues'} />
      ) : dates.length === 0 ? (
        <EmptyState icon="receipt" title="Henüz harcama kaydın yok" text="Kaydettiğin harcamalar gün gün burada listelenir." />
      ) : (
        dates.map((date) => {
          const list = byDate.get(date)!;
          const plan = state.plans[date];
          const sum = summarize(plan ?? { date, budget: state.defaultBudget, meals: [] }, list);
          return (
            <section key={date} className="history-day">
              <header>
                <b>{formatLongDate(parseDateKey(date))}</b>
                <span className="muted small tnum">
                  {list.length} harcama · toplam {formatTL(sum.spent)} / bütçe {formatTL(sum.budget)}
                  {sum.remaining < 0 ? ` · ${formatTL(-sum.remaining)} aşım` : ` · ${formatTL(sum.remaining)} kaldı`}
                </span>
              </header>
              <div className="card list-card">
                {list.map((e) => {
                  const meal = plan?.meals.find((m) => m.id === e.mealId);
                  // Planlanan yemekten dönüşen harcamada ürün ve restoran bilgisi plan kaleminden gelir
                  const it = (state.mealItems ?? []).find((i) => i.expenseId === e.id);
                  return (
                    <div className="exp-row" key={e.id}>
                      <MealIcon kind={meal?.kind ?? 'custom'} size={18} />
                      <div className="exp-row__text">
                        <b>{it ? (it.addOn ? `${it.dishName} + ${it.addOn.name}` : it.dishName) : e.label || meal?.name || 'Harcama'}</b>
                        <small className="muted">
                          {[it?.venueName, meal?.name ?? 'Öğün', formatTime(e.createdAt)].filter(Boolean).join(' · ')}
                        </small>
                      </div>
                      <b className="tnum">{formatTL(e.amount)}</b>
                      <button className="icon-btn icon-btn--soft" aria-label="Harcamayı düzenle" onClick={() => openExpense({ mode: 'edit', expenseId: e.id })}>
                        <Icon name="edit" size={18} />
                      </button>
                      <button
                        className="icon-btn icon-btn--soft"
                        aria-label="Harcamayı sil"
                        onClick={async () => {
                          if (await confirm({ title: 'Harcama silinsin mi?', text: `${formatTL(e.amount)} tutarındaki kayıt silinir ve o günün kalanı yeniden hesaplanır.${it ? ' Bağlı yemek planında "planlandı" olarak kalır.' : ''}`, confirmLabel: 'Sil', danger: true })) {
                            dispatch({ type: 'DELETE_EXPENSE', id: e.id });
                            toast('Harcama silindi');
                          }
                        }}
                      >
                        <Icon name="trash" size={18} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}

/* ───────── Ekran 15 — Profil ───────── */

function Row({ icon, title, value, onClick }: { icon: IconName; title: string; value?: string; onClick: () => void }) {
  return (
    <button className="settings-row" onClick={onClick}>
      <span className="settings-row__icon">
        <Icon name={icon} size={20} />
      </span>
      <span className="settings-row__text">
        <b>{title}</b>
        {value ? <small className="muted">{value}</small> : null}
      </span>
      <Icon name="chevron-right" size={18} className="muted" />
    </button>
  );
}

export function Profile() {
  const { state, dispatch, summary, persistent, today } = useApp();
  const { confirm, toast } = useUI();
  const [about, setAbout] = useState(false);
  const [editName, setEditName] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [name, setName] = useState(state.session?.name ?? '');
  const account = state.session?.mode === 'account';
  const prefsText = state.prefs.cuisines.length ? state.prefs.cuisines.map(cuisineLabel).join(', ') : 'Seçim yapılmadı';
  const avoidText = state.prefs.avoid.length ? AVOIDS.filter((a) => state.prefs.avoid.includes(a.id)).map((a) => a.label).join(', ') : '';
  const loc = loadLocation();
  const budgetText =
    state.budgetPeriod === 'weekly' && state.weeklyBudget ? `${formatTL(state.weeklyBudget)} / hafta · ${formatTL(summary.budget)} / gün` : `${formatTL(summary.budget)} / gün`;
  const badge = account ? 'Hesap' : state.session?.mode === 'demo' ? 'Demo hesap' : 'Misafir';

  const logout = async () => {
    if (!account) {
      if (await confirm({ title: 'Çıkış yapılsın mı?', text: 'Misafir oturumu kapanır. Bütçe ve harcamaların bu cihazda kalır.', confirmLabel: 'Çıkış yap' })) {
        dispatch({ type: 'LOGOUT' });
        toast('Çıkış yapıldı', 'info');
        navigate('/welcome', { replace: true });
      }
      return;
    }
    if (!(await confirm({ title: 'Çıkış yapılsın mı?', text: 'Hesabının bu cihazdaki kopyası ve oturum bilgileri silinir; verilerin hesabında kalır.', confirmLabel: 'Çıkış yap' }))) return;
    let r = await leaveAccount(state, dispatch);
    if (!r.ok) {
      const force = await confirm({
        title: 'Gönderilmemiş değişiklikler var',
        text: `${r.pending} değişiklik henüz sunucuya kaydedilemedi. Şimdi çıkarsan bu değişiklikler kaybolur. Bağlantı gelince yeniden denemek için vazgeçebilirsin.`,
        confirmLabel: 'Yine de çıkış yap',
        danger: true,
      });
      if (!force) return;
      r = await leaveAccount(state, dispatch, { force: true });
    }
    toast('Çıkış yapıldı; bu cihazdaki hesap bilgileri temizlendi.', 'info');
    navigate('/welcome', { replace: true });
  };

  return (
    <div className="screen screen-in">
      <TopBar title="Profil" />

      <section className="card profile-head profile-head--v2">
        <span className="avatar avatar--lg">{(state.session?.name ?? 'M').charAt(0).toLocaleUpperCase('tr')}</span>
        <div className="profile-head__text">
          <h2 className="h2">{state.session?.name ?? 'Misafir'}</h2>
          <span className="profile-head__badge">{badge}</span>
          {account && state.session?.email ? <small className="profile-head__mail">{state.session.email}</small> : null}
        </div>
        <button className="icon-btn icon-btn--soft" onClick={() => { setName(state.session?.name ?? ''); setEditName(true); }} aria-label="Adını düzenle">
          <Icon name="edit" size={18} />
        </button>
        <p className="profile-head__note">
          {account
            ? 'Verilerin hesabında saklanır; aynı hesapla başka bir cihazdan da erişebilirsin.'
            : state.session?.mode === 'demo'
              ? 'Geliştirici test modu: gerçek bir hesap açılmadı. Bilgilerin yalnızca bu cihazda tutulur.'
              : 'Misafir olarak kullanıyorsun; bilgilerin yalnızca bu cihazda tutulur.'}
        </p>
        {!account && state.session?.mode !== 'demo' && !IS_PRESENTATION ? (
          // Misafir kullanıcı giriş, kayıt ve şifre sıfırlamaya buradan ulaşır. Cihazdaki veriler silinmez;
          // hesaba aktarım ilk girişte ayrıca sorulur (onaysız aktarım yok).
          <div className="profile-head__actions">
            <button className="btn btn-orange" onClick={() => { dispatch({ type: 'LOGOUT' }); navigate('/auth?mode=login'); }}>
              Giriş yap
            </button>
            <button className="btn btn-ghost-light" onClick={() => { dispatch({ type: 'LOGOUT' }); navigate('/auth?mode=register'); }}>
              Kayıt ol
            </button>
          </div>
        ) : null}
      </section>
      {account ? <SyncNotice /> : null}
      {!persistent ? (
        <div className="notice notice--warm">
          <Icon name="info" size={18} />
          <p>Bu tarayıcı yerel saklamaya izin vermiyor; sayfa kapanınca cihazdaki veriler sıfırlanır. Dosyayı Chrome veya Safari’de açmayı dene.</p>
        </div>
      ) : null}

      <div className="section-head">
        <h2>Hesabım</h2>
      </div>
      <div className="card settings">
        <Row icon="user" title="Profili düzenle" value={`Görünen ad: ${state.session?.name ?? 'Misafir'}`} onClick={() => { setName(state.session?.name ?? ''); setEditName(true); }} />
        {account ? (
          <>
            <div className="settings-row settings-row--static">
              <span className="settings-row__icon">
                <Icon name="mail" size={20} />
              </span>
              <span className="settings-row__text">
                <b>E-posta</b>
                <small className="muted">{state.session?.email} · doğrulandı</small>
              </span>
            </div>
            <Row icon="lock" title="Şifre değiştir" value="Mevcut şifren doğrulanır" onClick={() => setPwOpen(true)} />
          </>
        ) : null}
      </div>

      <div className="section-head">
        <h2>Tercihler</h2>
      </div>
      <div className="card settings">
        <Row icon="wallet" title="Bütçe ayarlarım" value={budgetText} onClick={() => navigate('/settings/budget')} />
        <Row icon="leaf" title="Yemek tercihlerim" value={prefsText + (avoidText ? ` · Kaçınılan (yalnız cihazda): ${avoidText}` : '')} onClick={() => navigate('/settings/prefs')} />
        <Row icon="pin" title="Konum tercihim" value={loc ? `${locationLabel(loc)}${loc.gps ? ' · konumunla, yalnız bu cihazda' : ''}` : 'Seçilmedi'} onClick={() => setLocOpen(true)} />
      </div>

      <div className="section-head">
        <h2>Kayıtlarım</h2>
      </div>
      <div className="card settings">
        <Row icon="heart" title="Favorilerim" value={`${favoriteCounts(state.favorites).venues} restoran · ${favoriteCounts(state.favorites).dishes} yemek`} onClick={() => navigate('/library?tab=fav')} />
        <Row icon="history" title="Harcama geçmişim" value={`${state.expenses.length} kayıt`} onClick={() => navigate('/library?tab=history')} />
        {account ? <Row icon="star" title="Değerlendirmelerim" value="Yazdığın puan ve yorumlar" onClick={() => navigate('/reviews/mine')} /> : null}
        <Row icon="calendar" title="Öğün planım" value={`${summary.meals.length} öğün · ${(state.mealItems ?? []).filter((i) => i.date === today && i.status === 'planned').length} planlanan yemek`} onClick={() => navigate('/plan')} />
      </div>

      <div className="section-head">
        <h2>Gizlilik ve güvenlik</h2>
      </div>
      <div className="card settings">
        <Row icon="shield" title="Gizlilik ve güvenlik" value="Belgeler, verilerimi görüntüle/dışa aktar" onClick={() => navigate('/settings/privacy')} />
        {account ? <Row icon="trash" title="Hesabımı sil" value="Hesap ve bağlı tüm veriler silinir" onClick={() => navigate('/settings/delete')} /> : null}
      </div>

      <div className="section-head">
        <h2>Uygulama</h2>
      </div>
      <div className="card settings">
        <Row icon="info" title="Uygulama hakkında" value="Sürüm 0.7" onClick={() => setAbout(true)} />
        {!account ? (
          <Row
            icon="reset"
            title="Bu cihazdaki verileri sil"
            value="Bütçe, harcama, favori ve plan kayıtları silinir"
            onClick={async () => {
              if (await confirm({ title: 'Cihazdaki veriler silinsin mi?', text: 'Bu cihazdaki bütçe, plan, harcama, favori ve değerlendirmelerin silinir. Bu işlem geri alınamaz.', confirmLabel: 'Sil', danger: true })) {
                resetStorage();
                dispatch({ type: 'RESET' });
                navigate('/welcome', { replace: true });
              }
            }}
          />
        ) : null}
        <Row icon="logout" title="Çıkış yap" value={account ? 'Bu cihazdaki hesap kopyası silinir' : 'Verilerin bu cihazda kalır'} onClick={() => void logout()} />
      </div>

      <Sheet open={about} onClose={() => setAbout(false)} title="Uygulama hakkında">
        <div className="about">
          <div className="about__logo">
            <Logo variant="full" height={150} />
          </div>
          <p>
            <b>NEYSEK?</b>, günlük yemek bütçeni öğünlere dağıtan, bir seçimin sonraki öğünleri nasıl etkilediğini gösteren ve koşullar değişince planı yeniden hesaplayan
            bir karar destek uygulaması fikridir.
          </p>
          <h3 className="h4">Nasıl çalışır?</h3>
          <ul>
            <li>Bütçe hesapları cihazında, kurallara göre ve gerçek matematiksel işlemlerle yapılır.</li>
            <li>
              {IS_DEMO
                ? 'Geliştirici test modu: restoranlar, menüler, fiyatlar, puanlar ve yorumlar temsili örnek veridir.'
                : 'Bandırma işletmeleri gösterilir. ≈ işaretli fiyatlar tahminidir. Örnek puanlar gerçek değerlendirme değildir.'}
            </li>
            <li>Yemek görselleri temsilidir; gerçek restoran fotoğrafı değildir.</li>
            <li>Yemek Asistanı, menülerden bütçene ve tercihlerine uygun yemekleri önerir.</li>
            <li>
              {ACCOUNTS
                ? 'Hesabındaki verileri yalnız sen görebilirsin. Misafir olarak kullanırsan verilerin yalnız bu cihazda kalır.'
                : 'Bu pakette hesap sistemi yok; veriler yalnız bu cihazda kalır.'}
            </li>
            <li>Sipariş, ödeme ve rezervasyon yoktur. Konum yalnız izin verirsen, yaklaşık olarak ve bu cihazda kullanılır.</li>
          </ul>
          <p className="muted small">
            SYNTAX ekibi · Bandırma Onyedi Eylül Üniversitesi, Yönetim Bilişim Sistemleri · YBS3159 Üretici Yapay Zekâ. Yazı tipleri: Inter ve Plus Jakarta Sans (SIL Open Font License).
          </p>
        </div>
      </Sheet>

      <Sheet
        open={editName}
        onClose={() => setEditName(false)}
        title="Adını düzenle"
        footer={
          <div className="btn-row">
            <button className="btn btn-secondary" onClick={() => setEditName(false)}>
              Vazgeç
            </button>
            <button
              className="btn btn-primary"
              disabled={name.trim().length < 2}
              onClick={() => {
                dispatch({ type: 'SET_NAME', name });
                setEditName(false);
                toast('Adın güncellendi');
              }}
            >
              Kaydet
            </button>
          </div>
        }
      >
        <input className="input" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} aria-label="Ad" />
      </Sheet>
      <PasswordSheet open={pwOpen} onClose={() => setPwOpen(false)} />
      <LocationPreference open={locOpen} onClose={() => setLocOpen(false)} />
      {/* M35: "Örnek verilerle hazırlanmış prototiptir" kutusu kaldırıldı; yalnız geliştirici test modunda küçük bir not kalır */}
      {IS_DEMO ? <DemoNote>Geliştirici test modu · örnek veriler</DemoNote> : null}
    </div>
  );
}
