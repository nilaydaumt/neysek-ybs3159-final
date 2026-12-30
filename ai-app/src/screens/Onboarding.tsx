import { ObBrand, ObCoins, ObWallet } from '../components/ObDecor';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { IS_DEMO, IS_PRESENTATION } from '../config/mode';
import { BackFloat, BrandRing, Logo, Money } from '../components/common';
import { bootReady, warmCatalog } from '../features/catalog/boot';
import { heroBannerBowl, welcomeBurger800 } from '../data/images';
import { Icon } from '../components/Icon';
import { useUI } from '../components/ui';
import { suggestedMeals, summarize } from '../lib/budget';
import { digitLen, formatTL, MAX_AMOUNT, parseTL, TL } from '../lib/money';
import { readDraft, writeDraft } from '../lib/onboardingDraft';
import { navigate } from '../state/router';
import { useApp } from '../state/store';
import { ACCOUNTS, AccountAuth, stepRoute } from './Account';
import { AuthShell } from '../features/account/AuthShell';

/* ───────── Ekran 1 — Açılış ─────────
 * Orijinal logo (theme.css: .sp__logo → logo-full-splash.png) opacity + scale ile gelir; ~1,5 sn sonra
 * ya da dokununca karşılamaya geçer. Geçişte App, açılışın bir kopyasını karşılamanın üstünde eritir (SplashGhost).
 * Gizli eski katmanlar (halo/bar/not) CSS ile kapalıdır; yapı prototiple aynı kalsın diye korunur. */

const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function Splash({ onDone }: { onDone: (rect: DOMRect | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone(reducedMotion() ? null : ref.current?.getBoundingClientRect() ?? null);
  };
  // Aşama 7.2.7 · M12: açılış sabit süre BEKLEMEZ. İlk ekranın ihtiyacı (yazı tipleri, ilk görseller; oturum varsa katalog)
  // hazır olur olmaz geçilir. Ağ yanıt vermezse en geç 6 sn sonra yine geçilir; ekranlar kendi hata/yeniden dene durumunu gösterir.
  const { state } = useApp();
  const hasSession = !!state.session && !!state.onboarded;
  useEffect(() => {
    let live = true;
    const t = window.setTimeout(finish, 6000);
    void bootReady(hasSession, [hasSession ? heroBannerBowl : welcomeBurger800]).then(() => live && finish());
    if (!hasSession) warmCatalog();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        finish();
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      live = false;
      window.clearTimeout(t);
      document.removeEventListener('keydown', key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="splash" ref={ref} onClick={finish} role="button" tabIndex={0} aria-label="NEYSEK? — Ne yesek? Bütçene göre seç. Geçmek için dokun.">
      <div className="splash__halo" aria-hidden />
      <div className="splash__logo">
        <Logo variant="full" height={236} />
      </div>
      <div className="splash__bar" aria-hidden>
        <span />
      </div>
      <p className="splash__note">{IS_DEMO ? 'Etkileşimli prototip · Örnek verilerle hazırlanmıştır' : 'Bütçene göre seç · Bandırma'}</p>
      <div className="sp" aria-hidden>
        <BrandRing />
        <div className="sp__logo" />
      </div>
      <p className="sp__text" role="status">
        Lezzetler hazırlanıyor…
      </p>
      <span className="sp__skip">Geç</span>
    </div>
  );
}

/** Açılış → karşılama geçişi: açılışın sabit bir kopyası karşılamanın üstünde erir. */
export function SplashGhost({ rect, onEnd }: { rect: DOMRect; onEnd: () => void }) {
  const [out, setOut] = useState(false);
  useEffect(() => {
    let r2 = 0;
    const r1 = requestAnimationFrame(() => (r2 = requestAnimationFrame(() => setOut(true))));
    const t = window.setTimeout(onEnd, 620);
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={'sp-ghost' + (out ? ' is-out' : '')} aria-hidden style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}>
      <div className="sp-ghost__in">
        <div className="sp__logo" />
      </div>
    </div>
  );
}

/* ───────── Ekran 3 — Giriş / Kayıt (yalnızca demo) ───────── */

export function Auth({ initialMode }: { initialMode: 'login' | 'register' }) {
  // Gerçek veri modunda (NEYSEK sunucusu tanımlı) gerçek hesap; demo girişi YALNIZ geliştirici test modunda
  if (ACCOUNTS) return <AccountAuth initialMode={initialMode} />;
  if (!IS_DEMO) return <GuestOnly />;
  return <DemoAuth initialMode={initialMode} />;
}

/** Sunucusuz gerçek paket: hesap yok, yalnız misafir (çalışmayan giriş formu gösterilmez) */
function GuestOnly() {
  const { state, dispatch } = useApp();
  return (
    <AuthShell onBack={() => navigate('/welcome', { replace: true })} title={IS_PRESENTATION ? 'Sunuma hoş geldin' : 'Misafir olarak devam et'} subtitle="Bütçeni planla, gününü koru.">
      <div className="auth-card auth-card--note">
        <div className="notice notice--soft" role="note">
          <Icon name="info" size={18} />
          <p>
            {IS_PRESENTATION
              ? 'Sunum modunda hesap açılamaz ve giriş yapılamaz; uygulama misafir olarak çalışır. İşletmeler gerçek, puan ve yorumlar simülasyon verisidir.'
              : 'Giriş, kayıt ve şifre sıfırlama için uygulamanın bir NEYSEK sunucusuna bağlı olması gerekir; bu paket bağlı değil.'}
          </p>
        </div>
        <button
          className="btn btn-primary btn-lg"
          onClick={() => {
            const session = { mode: 'guest' as const, name: 'Misafir' };
            dispatch({ type: 'LOGIN', session });
            navigate(stepRoute({ ...state, session }), { replace: true });
          }}
        >
          Misafir olarak devam et
        </button>
        <p className="auth__hint center">Verilerin yalnız bu cihazda tutulur.</p>
      </div>
    </AuthShell>
  );
}

function DemoAuth({ initialMode }: { initialMode: 'login' | 'register' }) {
  const { state, dispatch } = useApp();
  const [mode, setMode] = useState(() => {
    writeDraft('mode', initialMode);
    return initialMode;
  });
  // Geri dönüşte ad ve e-posta korunur (sessionStorage); şifre hiçbir zaman saklanmaz.
  const [name, setName] = useState(() => readDraft('name'));
  const [email, setEmail] = useState(() => readDraft('email'));
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const proceed = () => navigate(state.onboarded ? '/home' : '/onboarding/privacy', { replace: true });
  const switchMode = (m: 'login' | 'register') => {
    setMode(m);
    setError(null);
    writeDraft('mode', m);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'register' && name.trim().length < 2) return setError('Adını yaz (en az 2 harf).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Geçerli bir e-posta adresi yaz.');
    if (password.length < 4) return setError('Demo için en az 4 karakterlik bir şifre yaz (gerçek şifreni kullanma).');
    const derived =
      mode === 'register'
        ? name.trim()
        : email
            .trim()
            .split('@')[0]
            .replace(/[._\-\d]+/g, ' ')
            .trim()
            .split(' ')[0];
    const display = derived ? derived.charAt(0).toLocaleUpperCase('tr') + derived.slice(1) : 'Kullanıcı';
    // Şifre hiçbir yerde saklanmaz veya gönderilmez; e-posta da hesaba kaydedilmez.
    setPassword('');
    dispatch({ type: 'LOGIN', session: { mode: 'demo', name: display } });
    proceed();
  };

  return (
    <div className="auth screen-in">
      <header className="auth__head">
        <button className="icon-btn" onClick={() => navigate('/welcome', { replace: true })} aria-label="Geri">
          <Icon name="back" />
        </button>
      </header>
      <div className="auth__brand">
        <Logo variant="symbol" height={84} />
        <h1 className="h1">{mode === 'login' ? 'Tekrar hoş geldin' : 'Hesabını oluştur'}</h1>
        <p className="muted">Bütçeni planla, gününü koru.</p>
      </div>

      <div className="segmented" role="tablist">
        <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'is-on' : ''} onClick={() => switchMode('login')}>
          Giriş yap
        </button>
        <button role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'is-on' : ''} onClick={() => switchMode('register')}>
          Kayıt ol
        </button>
      </div>

      <div className="notice notice--demo" role="note">
        <Icon name="lock" size={18} />
        <p>
          {IS_DEMO ? (
            <>
              <b>Geliştirici test modu.</b> Gerçek kimlik doğrulama yapılmaz; şifren kaydedilmez ve hiçbir yere gönderilmez. Lütfen gerçek şifreni yazma.
            </>
          ) : (
            <>
              <b>Hesap sistemi kullanılamıyor.</b> Bu paket bir NEYSEK sunucusuna bağlı değil; yalnız misafir olarak devam edebilirsin.
            </>
          )}
        </p>
      </div>

      <form className="form" onSubmit={submit} noValidate>
        {mode === 'register' ? (
          <label className="field">
            <span className="field-label">Adın</span>
            <span className="input-wrap">
              <Icon name="user" size={18} />
              <input
                className="input"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  writeDraft('name', e.target.value);
                }}
                placeholder="Elif"
                autoComplete="off"
                maxLength={30}
              />
            </span>
          </label>
        ) : null}
        <label className="field">
          <span className="field-label">E-posta</span>
          <span className="input-wrap">
            <Icon name="mail" size={18} />
            <input
              className="input"
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                writeDraft('email', e.target.value);
              }}
              placeholder="ornek@ogrenci.edu.tr"
              autoComplete="off"
            />
          </span>
        </label>
        <label className="field">
          <span className="field-label">Şifre (demo)</span>
          <span className="input-wrap">
            <Icon name="lock" size={18} />
            <input
              className="input"
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Gerçek şifreni kullanma"
              autoComplete="new-password"
            />
            <button type="button" className="input-icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Şifreyi gizle' : 'Şifreyi göster'}>
              <Icon name={show ? 'eye-off' : 'eye'} size={18} />
            </button>
          </span>
        </label>
        {error ? (
          <p className="help help--error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="btn btn-primary btn-lg" type="submit">
          {mode === 'login' ? 'Giriş yap (demo)' : 'Kayıt ol (demo)'}
        </button>
      </form>

      <div className="divider">
        <span>ya da</span>
      </div>
      <button
        className="btn btn-secondary btn-lg"
        onClick={() => {
          dispatch({ type: 'LOGIN', session: { mode: 'guest', name: 'Misafir' } });
          proceed();
        }}
      >
        Misafir olarak devam et
      </button>
    </div>
  );
}

/* ───────── Ekran 4 — Günlük bütçe belirleme ───────── */

const PRESETS = [150, 200, 300, 400, 500];
const WEEK_PRESETS = [1000, 1500, 2000, 2500, 3000];
const MAX_WEEK = MAX_AMOUNT * 7;

export function BudgetSetup({ mode }: { mode: 'onboarding' | 'settings' }) {
  const { state, dispatch, plan, dayExpenses } = useApp();
  const { toast } = useUI();
  const [period, setPeriod] = useState<'daily' | 'weekly'>(state.budgetPeriod ?? 'daily');
  const weekly = period === 'weekly';
  const dailyInitial = mode === 'settings' ? plan.budget : state.defaultBudget;
  const initial = weekly ? (state.weeklyBudget ?? dailyInitial * 7) : dailyInitial;
  const [text, setText] = useState(String(initial / 100).replace('.', ','));
  const [touched, setTouched] = useState(false);
  const entered = parseTL(text);
  // Haftalık bütçe günlük plana 7'ye bölünerek (kuruşa yuvarlanarak) aktarılır
  const value = entered === null ? null : weekly ? Math.floor(entered / 7) : entered;
  const switchPeriod = (p: 'daily' | 'weekly') => {
    if (p === period) return;
    const base = entered && entered > 0 ? entered : 0;
    const next = p === 'weekly' ? base * 7 : Math.floor(base / 7);
    setPeriod(p);
    if (next > 0) setText(String(Math.round(next / 100)));
  };
  const error =
    text.trim() === ''
      ? 'Bir tutar gir.'
      : /^[-−]/.test(text.trim())
        ? 'Bütçe 0’dan büyük olmalı.'
        : value === null
          ? 'Geçerli bir tutar gir.'
          : value <= 0
            ? 'Bütçe 0’dan büyük olmalı.'
            : weekly && (entered ?? 0) > MAX_WEEK
              ? 'Haftalık bütçe en fazla 700.000 ₺ olabilir.'
              : value < 100
                ? 'Bütçe günde en az 1 ₺ olmalı.'
                : value > MAX_AMOUNT
                  ? 'Günlük bütçe en fazla 100.000 ₺ olabilir.'
                  : null;
  const preview = value && value > 0 ? suggestedMeals(value) : null;
  const s = summarize(plan, dayExpenses);
  const willRescale = mode === 'settings' && value !== null && value > 0 && value < s.committed;

  const step = (delta: number) => {
    const base = entered && entered > 0 ? entered : 0;
    const next = Math.max(TL(10), Math.round((base + TL(delta)) / TL(10)) * TL(10));
    setText(String(next / 100));
    setTouched(true);
  };

  const confirm = () => {
    setTouched(true);
    if (error || value === null || value <= 0) return;
    dispatch({ type: 'SET_BUDGET_PERIOD', period, weekly: weekly ? entered : null });
    if (mode === 'onboarding') {
      dispatch({ type: 'SET_ONBOARDING_BUDGET', amount: value });
      dispatch({ type: 'SET_ONBOARDING_STEP', step: 'prefs' });
      navigate('/onboarding/prefs');
    } else {
      dispatch({ type: 'CHANGE_BUDGET', amount: value });
      toast(willRescale ? 'Bütçe güncellendi; öğün planın yeni tutara sığdırıldı' : weekly ? `Haftalık bütçen ${formatTL(entered!)} · günlük ${formatTL(value)}` : `Günlük bütçen ${formatTL(value)} oldu`);
      navigate('/plan', { replace: true });
    }
  };

  return (
    <div className="setup ob ob--budget screen-in">
      <ObBrand />
      {/* M17: Geri tuşu kaydırmada sol üstte sabit kalır */}
      <BackFloat
        onBack={() => {
            if (mode === 'onboarding') {
              dispatch({ type: 'SET_ONBOARDING_STEP', step: 'location' });
              navigate('/onboarding/location', { replace: true });
            } else window.history.back();
          }}
      />
      <header className="setup__head">
        <span className="topbar__back-slot" aria-hidden />
        {mode === 'onboarding' ? (
          <div className="steps" aria-label="Adım 2 / 3">
            <span className="is-on" />
            <span className="is-on" />
            <span />
          </div>
        ) : (
          <span className="setup__title">Bütçe</span>
        )}
        <span className="topbar__spacer" />
      </header>

      <div className="segmented" role="tablist" aria-label="Bütçe dönemi">
        <button role="tab" aria-selected={!weekly} className={!weekly ? 'is-on' : ''} onClick={() => switchPeriod('daily')}>
          Günlük
        </button>
        <button role="tab" aria-selected={weekly} className={weekly ? 'is-on' : ''} onClick={() => switchPeriod('weekly')}>
          Haftalık
        </button>
      </div>
      <span className="eyebrow">{weekly ? 'Haftalık bütçe' : 'Günlük bütçe'}</span>
      <h1 className="h1">
        {weekly ? 'Bu hafta yemeğe ' : 'Bugün yemeğe '}
        <em className="ob-hl">ne kadar</em> ayırıyorsun?
      </h1>
      <p className="muted">
        {weekly
          ? `Haftalık tutar günlük plana eşit bölünür${value && value > 0 ? `: günde ${formatTL(value)}` : ''}. İstediğin zaman değiştirebilirsin.`
          : 'Kahvaltıdan akşama, bütün öğünler için toplam tutar. İstediğin zaman değiştirebilirsin.'}
      </p>

      <div className={"budget-input" + (weekly ? " budget-input--weekly" : "")}>
        <button className="round-btn" onClick={() => step(-10)} aria-label="10 ₺ azalt">
          <Icon name="minus" />
        </button>
        <label className={'budget-input__field' + (touched && error ? ' has-error' : '')}>
          {/* Gizli kopya metin kutuyu rakamların gerçek genişliğine göre boyutlandırır; hiçbir rakam kırpılmaz */}
          <span className="autosize" data-value={text || '0'} data-len={digitLen(text || '0', 9)}>
            <input
              inputMode="decimal"
              value={text}
              onChange={(e) => setText(e.target.value.replace(/[^\d.,\-−]/g, ''))}
              onBlur={() => setTouched(true)}
              aria-label={weekly ? 'Haftalık bütçe (₺)' : 'Günlük bütçe (₺)'}
              aria-invalid={touched && !!error}
              size={1}
            />
          </span>
          <span>₺</span>
        </label>
        <button className="round-btn" onClick={() => step(10)} aria-label="10 ₺ artır">
          <Icon name="plus" />
        </button>
      </div>
      {touched && error ? (
        <p className="help help--error center" role="alert">
          {error}
        </p>
      ) : null}

      <div className="preset-row" role="group" aria-label="Hazır bütçeler">
        {(weekly ? WEEK_PRESETS : PRESETS).map((p) => (
          <button
            key={p}
            className={'chip' + (entered === TL(p) ? ' is-on' : '')}
            onClick={() => {
              setText(String(p));
              setTouched(true);
            }}
          >
            {p}{"\u00A0"}₺
          </button>
        ))}
      </div>

      {preview && mode === 'onboarding' ? (
        <div className="card split-preview">
          <ObWallet className="ob-wallet" />
          <span className="eyebrow">Önerilen başlangıç dağılımı</span>
          <div className="split-bar">
            {preview.map((m) => (
              <span key={m.id} className={'split-bar__seg split-bar__seg--' + m.kind} style={{ flexGrow: Math.max(m.planned, 1) }} />
            ))}
          </div>
          <div className="split-legend">
            {preview.map((m) => (
              <span key={m.id}>
                <i className={'dot dot--' + m.kind} />
                {m.name} <b className="tnum" data-len={digitLen(formatTL(m.planned))}>{formatTL(m.planned)}</b>
              </span>
            ))}
          </div>
          <p className="muted small">Öğün tutarlarını bir sonraki adımlardan sonra Planım ekranında değiştirebilirsin.</p>
        </div>
      ) : null}

      {mode === 'settings' && value && value > 0 ? (
        <div className={'notice ' + (willRescale ? 'notice--warm' : 'notice--soft')}>
          <Icon name={willRescale ? 'refresh' : 'info'} size={18} />
          <p>
            {willRescale
              ? `Planındaki öğünler toplam ${formatTL(s.committed)}. Yeni bütçeye sığması için açık öğünler orantılı olarak küçültülecek.`
              : value > s.committed
                ? `Planına ${formatTL(value - s.committed)} dağıtılmamış tutar eklenecek; Planım ekranından dağıtabilirsin.`
                : 'Planın yeni bütçeyle uyumlu.'}
            {s.spent > 0 ? (
              <>
                {' '}
                Bugünkü harcaman: <Money value={s.spent} />.
              </>
            ) : null}
          </p>
        </div>
      ) : null}

      <ObCoins className="ob-coins" />
      <div className="setup__foot">
        <button className="btn btn-primary btn-lg" onClick={confirm}>
          {mode === 'onboarding' ? 'Bütçemi belirle' : 'Değişiklikleri kaydet'}
        </button>
      </div>
    </div>
  );
}
