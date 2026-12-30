import { GateVeil, useScreenGate } from './components/ScreenGate';
import { KremBg, type KremKind } from './components/KremDecor';
import { useEffect, useState, type ReactNode, useRef } from 'react';
import { BottomNav } from './components/BottomNav';
import { MiniCart, miniCartRoute, useCartCount } from './features/cart/MiniCart';
import { Logo } from './components/common';
import { UIProvider } from './components/ui';
import { CartHost } from './features/cart/CartHost';
import { loadDelivery } from './features/cart/deliveryStore';
import { Assistant } from './screens/Assistant';
import { Discover } from './screens/Discover';
import { Home } from './screens/Home';
import { Auth, BudgetSetup, Splash, SplashGhost } from './screens/Onboarding';
import { Welcome } from './screens/Welcome';
import { Planner } from './screens/Planner';
import { Preferences } from './screens/Preferences';
import { Library, Profile } from './screens/Profile';
import { RestaurantDetail, ReviewForm } from './screens/Restaurant';
import { Weekly } from './screens/Weekly';
import { match, navigate, useRoute, isBackNavigation, scrollMemory, livePath } from './state/router';
import { VenueDetail } from './features/venues/VenueDetail';
import { DishDetail } from './features/dishes/DishDetail';
import { SearchScreen } from './features/search/SearchScreen';
import { loadCatalog } from './features/catalog/loadCatalog';
import { loadReviewData } from './features/reviews/data';
import { MyReviews, RealWeeklyScreen } from './features/reviews/Reviews';
import { IS_DEMO, IS_PRESENTATION } from './config/mode';
import { AppProvider, useApp } from './state/store';
import { AccountBridge } from './features/account/AccountBridge';
import { DeleteAccount, ForgotPassword, ImportStep, LegalScreen, LocationStep, needsImport, PrivacySettings, PrivacyStep, stepRoute } from './screens/Account';

const PUBLIC = ['/welcome', '/auth', '/auth/forgot', '/onboarding/privacy', '/onboarding/location', '/onboarding/budget', '/onboarding/prefs', '/onboarding/import'];
const KREM: Record<string, KremKind | undefined> = { '/home': 'home', '/discover': 'discover', '/plan': 'plan', '/assistant': 'assistant', '/profile': 'profile' };
const isPublicPath = (p: string) => PUBLIC.includes(p) || p.startsWith('/legal/');

function Router() {
  const { path, query } = useRoute();
  const { state } = useApp();
  const ready = state.onboarded && !!state.session;

  // Aşama 7.2.6 · Kaydırma konumu: her adresin konumu kaydırırken saklanır. İLERİ gidişte yeni ekran en üstten başlar;
  // GERİ dönüşte (geri oku, sistem geri tuşu) önceki konum geri yüklenir. İçerik sonradan yüklendiği için kısa süre yeniden denenir.
  const routeKey = path + '?' + query.toString();
  const keyRef = useRef(routeKey);
  keyRef.current = routeKey; // render sırasında: yeni ekranın ilk kaydırma olayı eski adrese yazılmasın
  useEffect(() => {
    const el = document.getElementById('app-scroll');
    const save = () => scrollMemory.set(keyRef.current, Math.max(el?.scrollTop ?? 0, window.scrollY));
    el?.addEventListener('scroll', save, { passive: true });
    window.addEventListener('scroll', save, { passive: true });
    return () => {
      el?.removeEventListener('scroll', save);
      window.removeEventListener('scroll', save);
    };
  }, [ready]);
  useEffect(() => {
    const el = document.getElementById('app-scroll');
    const to = (y: number) => {
      window.scrollTo(0, y);
      el?.scrollTo(0, y);
    };
    const saved = isBackNavigation() ? (scrollMemory.get(path + '?' + query.toString()) ?? 0) : 0;
    to(saved);
    if (!saved) return;
    let tries = 0;
    const t = window.setInterval(() => {
      const now = Math.max(el?.scrollTop ?? 0, window.scrollY);
      if (Math.abs(now - saved) <= 2 || ++tries > 24) return window.clearInterval(t);
      to(saved);
    }, 60);
    const stop = () => window.clearInterval(t); // kullanıcı kaydırmaya başlarsa zorlanmaz
    window.addEventListener('wheel', stop, { once: true, passive: true });
    window.addEventListener('touchstart', stop, { once: true, passive: true });
    return () => (window.clearInterval(t), window.removeEventListener('wheel', stop), window.removeEventListener('touchstart', stop));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  const importPending = needsImport(state);
  useEffect(() => {
    // Aşama 7.2.7: yönlendirme kararı güncel adrese göre verilir. Açılış ekranı artık hızlı kapandığı için, bu etki çalışmadan
    // hemen önce adres değişmiş olabilir (ör. doğrudan bağlantı); eski yola göre yönlendirme yeni adresi ezmesin.
    if (livePath() !== path) return;
    const isPublic = isPublicPath(path);
    // Hesaba ilk girişte cihazdaki misafir verisi için karar (onaysız aktarım yok)
    if (importPending && path !== '/onboarding/import' && !path.startsWith('/legal/')) {
      navigate('/onboarding/import', { replace: true });
    } else if (!importPending && path === '/onboarding/import') {
      navigate(ready ? '/home' : stepRoute(state), { replace: true });
    } else if (path === '/' || (!isPublic && !ready)) {
      // Yarım kalan başlangıç akışı kaldığı adımdan sürer
      navigate(ready ? '/home' : stepRoute(state), { replace: true });
    } else if (ready && (path === '/welcome' || path === '/auth' || path === '/auth/forgot' || path.startsWith('/onboarding'))) {
      navigate('/home', { replace: true });
    } else if (state.session && !ready && (path === '/welcome' || path === '/auth') && state.session.mode === 'account') {
      navigate(stepRoute(state), { replace: true });
    }
  }, [path, ready, state, importPending]);

  let screen: ReactNode = null;
  let nav = true;
  let p: Record<string, string> | null;

  if (path === '/welcome') (screen = <Welcome />), (nav = false);
  else if (path === '/auth') (screen = <Auth key={query.get('mode') ?? 'login'} initialMode={query.get('mode') === 'register' ? 'register' : 'login'} />), (nav = false);
  else if (path === '/auth/forgot') (screen = <ForgotPassword query={query} />), (nav = false);
  else if (path === '/onboarding/privacy') (screen = <PrivacyStep />), (nav = false);
  else if (path === '/onboarding/location') (screen = <LocationStep />), (nav = false);
  else if (path === '/onboarding/import') (screen = <ImportStep />), (nav = false);
  else if ((p = match('/legal/:id', path))) (screen = <LegalScreen id={p.id} />), (nav = false);
  else if (path === '/onboarding/budget') (screen = <BudgetSetup mode="onboarding" />), (nav = false);
  else if (path === '/onboarding/prefs') (screen = <Preferences mode="onboarding" />), (nav = false);
  else if (!ready) screen = null;
  else if (path === '/home') screen = <Home query={query} />;
  else if (path === '/discover') screen = <Discover key={query.toString()} query={query} />;
  // Akıllı arama (Aşama 7.1): alt ekran → geri oku var, alt menü gizli (mobil klavye açılınca çakışmasın)
  else if (path === '/search') (screen = <SearchScreen query={query} />), (nav = false);
  else if (path === '/plan') screen = <Planner key={query.get('meal') ?? ''} query={query} />;
  else if (path === '/assistant') screen = <Assistant query={query} />;
  else if (path === '/profile') screen = <Profile />;
  else if (path === '/weekly') screen = IS_DEMO ? <Weekly /> : <RealWeeklyScreen />;
  else if (path === '/reviews/mine') (screen = <MyReviews />), (nav = false);
  else if (path === '/library') screen = <Library key={query.get('tab') ?? ''} query={query} />;
  else if (path === '/settings/budget') (screen = <BudgetSetup mode="settings" />), (nav = false);
  else if (path === '/settings/prefs') (screen = <Preferences mode="settings" />), (nav = false);
  else if (path === '/settings/privacy') (screen = <PrivacySettings focus={query.get('b')} />), (nav = false);
  else if (path === '/settings/delete') (screen = <DeleteAccount />), (nav = false);
  else if ((p = match('/restaurant/:id/review', path))) (screen = <ReviewForm id={p.id} />), (nav = false);
  // M40.2: yemek detayı (ortak yemek kartları burayı açar)
  else if ((p = match('/dish/:id', path))) screen = <DishDetail key={p.id} id={p.id} />;
  else if ((p = match('/venue/:id', path))) screen = <VenueDetail key={p.id} id={decodeURIComponent(p.id)} highlight={query.get('item')} />;
  else if ((p = match('/restaurant/:id', path)))
    // Gerçek modda işletme detayı doğrulanmış veriden (kaynak, tarih, menü) gösterilir; örnek değerlendirme yoktur.
    screen = IS_DEMO ? <RestaurantDetail key={p.id} id={p.id} highlight={query.get('dish')} /> : <VenueDetail key={p.id} id={p.id} />;
  else screen = <Home />;

  // M53: mini sepet — yalnız izinli ekranlarda ve sepette ürün varken (içerik alt boşluğu da buna göre açılır)
  const cartCount = useCartCount();
  const mini = ready && miniCartRoute(path);
  const mainRef = useRef<HTMLElement>(null);
  const gate = useScreenGate(path, mainRef);
  return (
    <>
      {/* Aşama 7.2.2.1: asistan ekranı tam yükseklik esnek düzen kullanır (sohbet kendi içinde kayar, yazma alanı alt menünün üstünde) */}
      {/* M33: ekran, verisi ve görünür alandaki görselleri hazır olunca tek parça açılır (bkz. components/ScreenGate.tsx) */}
      <main ref={mainRef} className={'app-main' + (nav && ready ? ' has-nav' : '') + (path === '/assistant' ? ' app-main--fill' : '') + (mini && cartCount > 0 ? ' has-mini' : '') + (gate.waiting ? ' is-gating' : ' is-gated')} key={path}>
        {/* Premium krem arka plan: yalnız beş ana ekranda, içeriğin arkasında */}
        {nav && ready && KREM[path] ? <KremBg kind={KREM[path]} /> : null}
        {screen}
      </main>
      <GateVeil show={gate.waiting && gate.slow} />
      {mini ? <MiniCart withNav={nav} routeKey={path} /> : null}
      {nav && ready ? <BottomNav path={path} /> : null}
    </>
  );
}

function DesktopAside() {
  return (
    <aside className="desk-aside" aria-hidden>
      <Logo variant="full" height={180} />
      <p>
        <b>Bütçene göre seç</b>
        <br />
        En iyi deneyim için telefonda açın.{IS_DEMO ? ' Geliştirici test modu: örnek verilerle çalışır.' : ''}
        {IS_PRESENTATION ? ' Sunum sürümü: puan ve yorumlar örnektir.' : ''}
      </p>
    </aside>
  );
}

export default function App() {
  const [splash, setSplash] = useState(true);
  const [ghost, setGhost] = useState<DOMRect | null>(null);
  useEffect(() => loadCatalog(), []);
  // M49.1: sipariş platformları ve bağlantıları sunucudan (Supabase) yüklenir; ulaşılamazsa cihazdaki son kopya kullanılır
  useEffect(() => void loadDelivery(), []);
  useEffect(() => loadReviewData(), []);
  return (
    <AppProvider>
      <DesktopAside />
      <div className="app">
        <UIProvider>
          <AccountBridge />
          {IS_PRESENTATION ? (
            <div className="presentation-strip" role="note">
              Sunum Modu — Örnek Veriler
            </div>
          ) : null}
          <div className="app-scroll" id="app-scroll">
            {splash ? (
              <Splash
                onDone={(rect) => {
                  setGhost(rect);
                  setSplash(false);
                }}
              />
            ) : (
              <Router />
            )}
          </div>
          {/* M49: sepet, platform seçimi ve sipariş dönüşü pencereleri (Planım'ın görünümü; kendi verisi yok) */}
          {splash ? null : <CartHost />}
        </UIProvider>
      </div>
      {ghost ? <SplashGhost rect={ghost} onEnd={() => setGhost(null)} /> : null}
    </AppProvider>
  );
}
