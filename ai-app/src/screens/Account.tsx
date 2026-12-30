/**
 * Aşama 6 — hesap ekranları: gerçek kayıt/giriş/doğrulama/şifre sıfırlama, gizlilik bilgilendirmesi,
 * konum adımı, cihaz verisi aktarımı, gizlilik ve güvenlik ayarları, belge görüntüleme, hesap silme.
 * Mevcut tasarım sınıfları (auth, setup, card settings, notice, btn…) kullanılır.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { BrandLoader, TopBar } from '../components/common';
import { Icon, type IconName } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { useUI } from '../components/ui';
import { IS_DEMO, IS_PRESENTATION } from '../config/mode';
import { apiConfigured } from '../data/providers/api';
import type { AppState, DocId, OnboardingStep } from '../domain/types';
import { accountApi } from '../features/account/api';
import { enterAccount, leaveAccount, refreshAccount, useSyncStatus } from '../features/account/actions';
import { AccountError, accountErrorText, storedAccount, type SessionPayload } from '../features/account/session';
import { hasGuestData, importPayload } from '../features/account/sync';
import { LEGAL, LEGAL_ORDER, LEGAL_VERSION } from '../features/legal/texts';
import { useAiConsent } from '../features/assistant/consent';
import { clearSeenDocs, pendingSeenDocs, useDocShown } from '../features/legal/seen';
import { LocationLayer } from '../features/location/LocationLayer';
import { saveLocation, setLocationStepDone } from '../features/location/locationStore';
import { toUuid } from '../lib/ids';
import { passwordChecks, passwordProblem } from '../lib/password';
import * as storage from '../lib/storage';
import { readDraft, writeDraft, clearDrafts } from '../lib/onboardingDraft';
import { AuthDivider, AuthField, AuthShell, AuthTabs, LegalSheet, PasswordInput, PasswordRules } from '../features/account/AuthShell';
import { goBack, navigate } from '../state/router';
import { hydrateFrom, useApp } from '../state/store';

/** Gerçek hesap sistemi yalnız gerçek veri modunda ve NEYSEK sunucusu tanımlıysa vardır */
// Sunum modunda hesap yok (sunucuya bağlanılmaz): uygulama misafir olarak açılır
export const ACCOUNTS = !IS_DEMO && !IS_PRESENTATION && apiConfigured();
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

/** Başlangıç akışında kullanıcının kaldığı adımın adresi */
export function stepRoute(s: AppState): string {
  if (!s.session) return '/welcome';
  const step: OnboardingStep = s.onboardingStep ?? (s.onboarded ? 'done' : 'privacy');
  return { privacy: '/onboarding/privacy', location: '/onboarding/location', budget: '/onboarding/budget', prefs: '/onboarding/prefs', done: '/home' }[step];
}

/** Hesaba girişte cihazdaki misafir verisi için karar bekleniyor mu? */
export function needsImport(s: AppState): boolean {
  return s.session?.mode === 'account' && !s.localImport && hasGuestData(storage.loadGuest<AppState>());
}

// M42: şifre kuralları tek kaynaktan (lib/password.ts) gelir; kayıt, sıfırlama ve değiştirme aynısını kullanır
export { passwordProblem };

/* Kayıtta kabul edilen Kullanım Koşulları: hesap oturumu ilk açıldığında hesaba işlenir (bu cihazda geçici) */
const TERMS_KEY = 'neysek.pendingTerms';
function savePendingTerms(email: string) {
  try {
    localStorage.setItem(TERMS_KEY, JSON.stringify({ e: toUuid(email.trim().toLowerCase()), v: LEGAL_VERSION }));
  } catch {
    /* yok say */
  }
}
function takePendingTerms(email: string): boolean {
  try {
    const j = JSON.parse(localStorage.getItem(TERMS_KEY) || 'null') as { e: string; v: string } | null;
    return !!j && j.e === toUuid(email.trim().toLowerCase()) && j.v === LEGAL_VERSION;
  } catch {
    return false;
  }
}
const clearPendingTerms = () => {
  try {
    localStorage.removeItem(TERMS_KEY);
  } catch {
    /* yok say */
  }
};

const PasswordField = PasswordInput;

function ErrorText({ error }: { error: string | null }) {
  return error ? (
    <p className="help help--error" role="alert">
      {error}
    </p>
  ) : null;
}

/* ───────── Kayıt / giriş (gerçek hesap) ───────── */
export function AccountAuth({ initialMode }: { initialMode: 'login' | 'register' }) {
  const { state, dispatch } = useApp();
  const [mode, setMode] = useState<'login' | 'register' | 'verify'>(() => {
    writeDraft('mode', initialMode);
    return initialMode;
  });
  const [name, setName] = useState(() => readDraft('name'));
  const [email, setEmail] = useState(() => readDraft('email'));
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [terms, setTerms] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [doc, setDoc] = useState<DocId | null>(null);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const switchMode = (m: 'login' | 'register') => {
    setMode(m);
    setError(null);
    setInfo(null);
    writeDraft('mode', m);
  };

  const enter = async (p: SessionPayload) => {
    const next = await enterAccount(p, dispatch);
    setPassword('');
    setPassword2('');
    clearDrafts();
    navigate(needsImport(next) ? '/onboarding/import' : stepRoute(next), { replace: true });
  };

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      if (e instanceof AccountError && e.code === 'email_not_confirmed') {
        setMode('verify');
        setInfo('E-posta adresin henüz doğrulanmadı. Gelen kutundaki bağlantıya tıkla ya da e-postadaki kodu aşağıya yaz.');
      } else setError(accountErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    if (mode === 'register' && name.trim().length < 2) return setError('Adını yaz (en az 2 harf).');
    if (!EMAIL_RE.test(em)) return setError('Geçerli bir e-posta adresi yaz (ör. ad@ornek.com).');
    if (mode === 'login') {
      if (!password) return setError('Şifreni yaz.');
      return void run(async () => enter(await accountApi.login(em, password)));
    }
    const pw = passwordProblem(password);
    if (pw) return setError(pw);
    if (!passwordChecks(password, password2).match) return setError('Şifreler aynı değil.');
    if (!terms) return setError('Devam etmek için Kullanım Koşulları’nı kabul etmelisin.');
    void run(async () => {
      const r = await accountApi.signup(em, password, name.trim());
      savePendingTerms(em);
      if ('accessToken' in r) return enter(r);
      setPassword('');
      setPassword2('');
      setMode('verify');
      setCooldown(60);
      setInfo(`${em} adresine doğrulama e-postası gönderdik (bu adresle daha önce hesap açıldıysa yeni hesap oluşmaz). Bağlantıya tıkla ya da e-postadaki kodu yaz.`);
    });
  };

  if (mode === 'verify') {
    return (
      <AuthShell onBack={() => switchMode('login')} title="E-postanı doğrula" subtitle="Hesabını etkinleştirmek için son adım.">
        {info ? (
          <div className="notice notice--soft" role="status">
            <Icon name="mail" size={18} />
            <p>{info}</p>
          </div>
        ) : null}
        <form
          className="form auth-card"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const c = code.replace(/\s/g, '');
            if (!/^\d{6,10}$/.test(c)) return setError('E-postadaki kodu (yalnız rakam) yaz.');
            void run(async () => enter(await accountApi.verify(email.trim().toLowerCase(), c)));
          }}
        >
          <label className="field">
            <span className="field-label">Doğrulama kodu (e-postada varsa)</span>
            <input className="input code-input" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, '').slice(0, 10))} placeholder="000000" />
          </label>
          <ErrorText error={error} />
          <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>
            {busy ? 'Doğrulanıyor…' : 'Kodu doğrula'}
          </button>
          <p className="auth__hint">Bağlantıya tıkladıysan doğrulama tamamdır. E-posta gelmezse gereksiz (spam) klasörüne bak.</p>
        </form>
        <div className="btn-col auth__alt">
          <button className="btn btn-secondary" onClick={() => switchMode('login')}>
            Doğruladım, giriş yap
          </button>
          <button
            className="btn btn-ghost"
            disabled={busy || cooldown > 0}
            onClick={() =>
              void run(async () => {
                await accountApi.resend(email.trim().toLowerCase());
                setCooldown(60);
                setInfo('Doğrulama e-postası yeniden gönderildi.');
              })
            }
          >
            {cooldown > 0 ? `Yeniden gönder (${cooldown} sn)` : 'E-postayı yeniden gönder'}
          </button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      onBack={() => navigate('/welcome', { replace: true })}
      title={mode === 'login' ? 'Tekrar hoş geldin' : 'Hesabını oluştur'}
      subtitle={mode === 'login' ? 'Bütçeni planla, gününü koru.' : 'Planın ve harcamaların her cihazda seninle.'}
    >
      <AuthTabs mode={mode === 'register' ? 'register' : 'login'} onChange={switchMode} />

      <form className="form auth-card" key={mode} onSubmit={submit} noValidate>
        {mode === 'register' ? (
          <AuthField
            label="Adın"
            icon="user"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              writeDraft('name', e.target.value);
            }}
            placeholder="Elif"
            autoComplete="given-name"
            maxLength={30}
          />
        ) : null}
        <AuthField
          label="E-posta"
          icon="mail"
          type="email"
          inputMode="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            writeDraft('email', e.target.value);
          }}
          placeholder="ornek@ogrenci.edu.tr"
          autoComplete="email"
          maxLength={320}
        />
        <PasswordField label="Şifre" value={password} onChange={setPassword} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder={mode === 'register' ? 'En az 8 karakter' : 'Şifreni gir'} />
        {mode === 'login' ? (
          <button type="button" className="link-btn auth__forgot" onClick={() => navigate('/auth/forgot' + (email ? '?email=' + encodeURIComponent(email.trim()) : ''))}>
            Şifremi unuttum
          </button>
        ) : (
          <>
            <PasswordField label="Şifre (tekrar)" value={password2} onChange={setPassword2} autoComplete="new-password" placeholder="Şifreni tekrar yaz" />
            <PasswordRules pw={password} pw2={password2} />
            <p className="auth__hint">Başka sitelerde kullandığın bir şifreyi kullanma.</p>
            {/* Kullanım Koşulları: sözleşme kabulü (zorunlu, önceden işaretli DEĞİL). KVKK aydınlatması onay değil, bilgilendirmedir. */}
            <label className="check-row auth__check">
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
              <span>
                <button type="button" className="link-btn" onClick={() => setDoc('kullanim_kosullari')}>
                  Kullanım Koşulları
                </button>
                ’nı okudum ve kabul ediyorum.
              </span>
            </label>
            <p className="auth__kvkk">
              <Icon name="shield" size={16} />
              <span>
                Kişisel verilerinin nasıl işlendiğini{' '}
                <button type="button" className="link-btn" onClick={() => setDoc('aydinlatma')}>
                  KVKK Aydınlatma Metni
                </button>{' '}
                ve{' '}
                <button type="button" className="link-btn" onClick={() => setDoc('gizlilik')}>
                  Gizlilik Politikası
                </button>
                ’nda okuyabilirsin.
              </span>
            </p>
          </>
        )}
        <ErrorText error={error} />
        <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>
          {busy ? 'Lütfen bekle…' : mode === 'login' ? 'Giriş yap' : 'Kayıt ol'}
        </button>
      </form>

      <AuthDivider />
      <button
        className="btn btn-secondary btn-lg auth__guest"
        onClick={() => {
          dispatch({ type: 'LOGIN', session: { mode: 'guest', name: 'Misafir' } });
          navigate(stepRoute({ ...state, session: { mode: 'guest', name: 'Misafir' } }), { replace: true });
        }}
      >
        Misafir olarak devam et
      </button>
      <p className="auth__hint center">Misafir olarak verilerin yalnız bu cihazda kalır.</p>
      <LegalSheet id={doc} onClose={() => setDoc(null)} />
    </AuthShell>
  );
}

/* ───────── Şifremi unuttum ───────── */
export function ForgotPassword({ query }: { query: URLSearchParams }) {
  const [email, setEmail] = useState(query.get('email') ?? '');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useUI();
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(accountErrorText(e));
    } finally {
      setBusy(false);
    }
  };
  const back = () => navigate('/auth?mode=login', { replace: true });
  // Sunucusu olmayan pakette (ve sunum modunda) hesap yoktur: çalışmayan bir form gösterilmez
  if (!ACCOUNTS)
    return (
      <AuthShell onBack={back} title="Şifremi unuttum">
        <div className="notice notice--soft" role="note">
          <Icon name="info" size={18} />
          <p>{IS_PRESENTATION ? 'Sunum modunda hesap işlemleri kapalıdır.' : 'Şifre sıfırlama için uygulamanın bir NEYSEK sunucusuna bağlı olması gerekir; bu paket bağlı değil.'}</p>
        </div>
      </AuthShell>
    );
  return (
    <AuthShell onBack={back} title="Şifremi unuttum" subtitle={sent ? 'E-postana gelen kodu ve yeni şifreni yaz.' : 'Hesabının e-posta adresini yaz; sıfırlama e-postası gönderelim.'}>
      {!sent ? (
        <form
          className="form auth-card"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const em = email.trim().toLowerCase();
            if (!EMAIL_RE.test(em)) return setError('Geçerli bir e-posta adresi yaz.');
            void run(async () => {
              await accountApi.forgot(em);
              setSent(true);
            });
          }}
        >
          <AuthField label="E-posta" icon="mail" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ornek@ogrenci.edu.tr" autoComplete="email" maxLength={320} />
          <ErrorText error={error} />
          <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>
            {busy ? 'Gönderiliyor…' : 'Sıfırlama e-postası gönder'}
          </button>
        </form>
      ) : (
        <>
          <div className="notice notice--soft" role="status">
            <Icon name="mail" size={18} />
            <p>Bu adresle bir hesap varsa sıfırlama e-postası gönderildi. E-postadaki bağlantıya tıklayıp açılan sayfada da yeni şifre belirleyebilirsin.</p>
          </div>
          <form
            className="form auth-card"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              const c = code.replace(/\s/g, '');
              if (!/^\d{6,10}$/.test(c)) return setError('E-postadaki kodu (yalnız rakam) yaz.');
              const p = passwordProblem(pw);
              if (p) return setError(p);
              if (!passwordChecks(pw, pw2).match) return setError('Şifreler aynı değil.');
              void run(async () => {
                await accountApi.reset(email.trim().toLowerCase(), c, pw);
                setPw('');
                setPw2('');
                toast('Şifren güncellendi. Yeni şifrenle giriş yap.');
                navigate('/auth?mode=login', { replace: true });
              });
            }}
          >
            <label className="field">
              <span className="field-label">E-postadaki kod</span>
              <input className="input code-input" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, '').slice(0, 10))} placeholder="000000" />
            </label>
            <PasswordField label="Yeni şifre" value={pw} onChange={setPw} autoComplete="new-password" placeholder="En az 8 karakter" />
            <PasswordField label="Yeni şifre (tekrar)" value={pw2} onChange={setPw2} autoComplete="new-password" placeholder="Yeni şifreni tekrar yaz" />
            <PasswordRules pw={pw} pw2={pw2} />
            <ErrorText error={error} />
            <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>
              {busy ? 'Güncelleniyor…' : 'Şifreyi güncelle'}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}

/* ───────── Başlangıç: adım göstergesi ve yasal kayıt kapısı ─────────
   Mobil revizyon M03: ayrı "Verilerin nasıl kullanılır?" sayfası başlangıç akışından çıkarıldı. Aynı bilgi
   Profil › Gizlilik ve güvenlik ekranındadır; KVKK Aydınlatma Metni ve Gizlilik Politikası kayıt formundan da açılır.
   Bu bileşen artık yalnız bir geçittir: hesabın yasal kayıtlarını (gösterildi / kabul edildi) işler ve konum adımına geçer.
   Kullanım Koşulları kabulü kayıtta alınır; kabulü hiç olmayan hesapta (ör. başka cihazda açılmış) yalnız o onay sorulur. */
export const ONBOARDING_STEPS = 3;
export function Steps({ at }: { at: number }) {
  return (
    <div className="steps" aria-label={`Adım ${at} / ${ONBOARDING_STEPS}`}>
      {Array.from({ length: ONBOARDING_STEPS }, (_, i) => (
        <span key={i} className={i < at ? 'is-on' : ''} />
      ))}
    </div>
  );
}

/** Başlangıç akışının ilk adımından geri: misafir giriş ekranına döner; hesapta çıkış onayı istenir. false = vazgeçildi */
function useLeaveOnboarding() {
  const { state, dispatch } = useApp();
  const { confirm } = useUI();
  return async (): Promise<boolean> => {
    if (state.session?.mode !== 'account') {
      // M14: misafir için ilk adımdan geri = karşılama ekranı (oturum bu cihazda kapanır; cihazdaki veriler silinmez)
      dispatch({ type: 'LOGOUT' });
      navigate('/welcome', { replace: true });
      return true;
    }
    if (await confirm({ title: 'Çıkış yapılsın mı?', text: 'Başlangıç adımlarını daha sonra kaldığın yerden sürdürebilirsin.', confirmLabel: 'Çıkış yap' })) {
      await leaveAccount(state, dispatch, { force: true });
      navigate('/welcome', { replace: true });
      return true;
    }
    return false;
  };
}

export function PrivacyStep() {
  const { state, dispatch } = useApp();
  const leaveOnboarding = useLeaveOnboarding();
  const account = state.session?.mode === 'account';
  const termsOnRecord = state.docs?.kullanim_kosullari?.action === 'accepted';
  const pending = useMemo(() => (account && state.session?.email ? takePendingTerms(state.session.email) : false), [account, state.session?.email]);
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const needTerms = account && !termsOnRecord && !pending;

  const next = async () => {
    setError(null);
    if (needTerms && !terms) return setError('Devam etmek için Kullanım Koşulları’nı kabul etmelisin.');
    if (account) {
      setBusy(true);
      try {
        const now = new Date().toISOString();
        // M03 (7.2.7): "gösterildi" kaydı YALNIZ kullanıcının bu cihazda tam metnini gerçekten açtığı belgeler için yazılır
        // (kayıt formundaki bağlantılar → features/legal/seen.ts). Açılmamış belge için kayıt oluşturulmaz.
        for (const { doc, at } of pendingSeenDocs()) {
          if ((doc === 'aydinlatma' || doc === 'gizlilik') && state.docs?.[doc]?.version !== LEGAL_VERSION) {
            await accountApi.consent(doc, LEGAL_VERSION, 'shown');
            dispatch({ type: 'SET_DOC', doc, record: { version: LEGAL_VERSION, action: 'shown', at } });
          }
        }
        clearSeenDocs();
        if (!termsOnRecord) {
          await accountApi.consent('kullanim_kosullari', LEGAL_VERSION, 'accepted');
          dispatch({ type: 'SET_DOC', doc: 'kullanim_kosullari', record: { version: LEGAL_VERSION, action: 'accepted', at: now } });
          clearPendingTerms();
        }
      } catch (e) {
        setBusy(false);
        return setError(accountErrorText(e));
      }
      setBusy(false);
    }
    dispatch({ type: 'SET_ONBOARDING_STEP', step: 'location' });
    navigate('/onboarding/location', { replace: true });
  };

  // Sorulacak bir şey yoksa ekran gösterilmez: kayıtlar işlenir ve doğrudan konum adımına geçilir
  const auto = !needTerms;
  const started = useRef(false);
  useEffect(() => {
    if (!auto || started.current) return;
    started.current = true;
    void next();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  if (auto) {
    return (
      <div className="setup screen-in" aria-busy={!error}>
        {error ? (
          <>
            <span className="eyebrow">Bağlantı</span>
            <h1 className="h1">Hesabın hazırlanamadı</h1>
            <ErrorText error={error} />
            <div className="setup__foot">
              <button className="btn btn-primary btn-lg" onClick={() => void next()} disabled={busy}>
                {busy ? 'Deneniyor…' : 'Yeniden dene'}
              </button>
            </div>
          </>
        ) : (
          <BrandLoader text="Hesabın hazırlanıyor…" />
        )}
      </div>
    );
  }

  return (
    <div className="setup screen-in">
      <header className="setup__head">
        <button className="icon-btn" onClick={() => void leaveOnboarding()} aria-label="Geri">
          <Icon name="back" />
        </button>
        <span className="setup__title">Kullanım Koşulları</span>
        <span className="topbar__spacer" />
      </header>
      <span className="eyebrow">Son bir onay</span>
      <h1 className="h1">Kullanım Koşulları</h1>
      <p className="muted">Hesabını kullanmaya başlamadan önce Kullanım Koşulları’nı kabul etmen gerekiyor.</p>
      <label className="check-row">
        <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
        <span>
          <button type="button" className="link-btn" onClick={() => navigate('/legal/kullanim_kosullari')}>
            Kullanım Koşulları
          </button>
          ’nı okudum ve kabul ediyorum.
        </span>
      </label>
      <p className="muted small">
        Kişisel verilerinin nasıl işlendiğini{' '}
        <button type="button" className="link-btn" onClick={() => navigate('/legal/aydinlatma')}>
          KVKK Aydınlatma Metni
        </button>{' '}
        ve{' '}
        <button type="button" className="link-btn" onClick={() => navigate('/legal/gizlilik')}>
          Gizlilik Politikası
        </button>
        ’nda okuyabilirsin.
      </p>
      <ErrorText error={error} />
      <div className="setup__foot">
        <button className="btn btn-primary btn-lg" onClick={() => void next()} disabled={busy}>
          {busy ? 'Kaydediliyor…' : 'Devam et'}
        </button>
      </div>
    </div>
  );
}

function InfoRow({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <div className="settings-row settings-row--static">
      <span className="settings-row__icon">
        <Icon name={icon} size={20} />
      </span>
      <span className="settings-row__text">
        <b>{title}</b>
        <small className="muted">{text}</small>
      </span>
    </div>
  );
}

/* ───────── Başlangıç: konum/bölge ───────── */
export function LocationStep() {
  const { dispatch } = useApp();
  const leaveOnboarding = useLeaveOnboarding();
  // Çıkış onayında vazgeçilirse katman yeniden kurulur (kapanış animasyonu oynamış olur)
  const [layerKey, setLayerKey] = useState(0);
  return (
    <div className="setup screen-in">
      <LocationLayer
        key={layerKey}
        mode="setup"
        onDone={(loc) => {
          // Hesaba yalnız bölge adı kaydedilir; GPS koordinatı cihazda kalır
          // M15: seçim bir mahalledir ve yalnız cihazda saklanır; hesaba bölge/konum yazılmaz (eski "genel bölge" alanı boş kalır)
          dispatch({ type: 'SET_REGION', region: null, locationOnDevice: !!loc.gps });
          setLocationStepDone(true);
          dispatch({ type: 'SET_ONBOARDING_STEP', step: 'budget' });
          navigate('/onboarding/budget'); // M14: ileri adım geçmişe eklenir → sistem geri hareketi konum adımına döner
        }}
        onBack={() => {
          // Konum artık ilk adım: geri = başlangıç akışından çıkış (M03)
          void leaveOnboarding().then((left) => {
            if (left) setLocationStepDone(false);
            else setLayerKey((k) => k + 1);
          });
        }}
      />
    </div>
  );
}

/* ───────── Hesaba ilk girişte: cihazdaki misafir verisi ───────── */
export function ImportStep() {
  const { state, dispatch } = useApp();
  const { toast } = useUI();
  const guest = useMemo(() => {
    const g = storage.loadGuest<AppState>();
    return g ? hydrateFrom(g) : null;
  }, []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = () => navigate(stepRoute(state), { replace: true });
  const leaveOnboarding = useLeaveOnboarding();
  if (!guest) {
    return null;
  }
  const counts = { expenses: guest.expenses.length, fav: guest.favorites.restaurants.length + guest.favorites.dishes.length, items: guest.mealItems?.length ?? 0, days: Object.keys(guest.plans).length };

  const decide = async (doImport: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (doImport) {
        const r = await accountApi.importLocal(importPayload(guest, state.session!.userId!));
        dispatch({ type: 'SET_LOCAL_IMPORT', value: 'imported' });
        await refreshAccount({ ...state, localImport: 'imported' }, dispatch);
        toast(`Aktarıldı: ${r.imported.expenses ?? 0} harcama, ${r.imported.favorites ?? 0} favori${r.skippedFavorites ? ` (${r.skippedFavorites} favori artık listede olmadığı için atlandı)` : ''}.`);
      } else {
        await accountApi.profile({ localImport: 'declined' });
        dispatch({ type: 'SET_LOCAL_IMPORT', value: 'declined' });
        toast('Cihazdaki veriler aktarılmadı; misafir olarak bu cihazda kalmaya devam ediyor.', 'info');
      }
      go();
    } catch (e) {
      setError(accountErrorText(e) + ' Hiçbir veri silinmedi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="setup screen-in">
      {/* M14: bu karar ekranından da çıkılabilir (onaylı çıkış → karşılama); karar verilmeden hiçbir veri aktarılmaz ya da silinmez */}
      <header className="setup__head">
        <button className="icon-btn" onClick={() => void leaveOnboarding()} aria-label="Geri" disabled={busy}>
          <Icon name="back" />
        </button>
        <span className="setup__title">Cihazdaki veriler</span>
        <span className="topbar__spacer" />
      </header>
      <span className="eyebrow">Cihazdaki veriler</span>
      <h1 className="h1">Misafir verilerini hesabına aktaralım mı?</h1>
      <p className="muted">Bu cihazda misafir olarak kaydettiğin veriler var. Sen onaylamadan hiçbir şey hesabına gönderilmez.</p>
      <div className="card settings">
        <InfoRow icon="receipt" title={`${counts.expenses} harcama`} text="Tutar, öğün ve açıklama" />
        <InfoRow icon="heart" title={`${counts.fav} favori`} text="Listeden kalkmış işletmeler atlanır" />
        <InfoRow icon="calendar" title={`${counts.days} günlük plan${counts.items ? ` · ${counts.items} planlanan yemek` : ''}`} text="Bütçe ve öğün dağılımı" />
        <InfoRow icon="lock" title="Aktarılmayan" text="Kaçınılan içerik/alerji tercihlerin yalnız cihazda kalır." />
      </div>
      <p className="muted small">Aynı kayıtlar ikinci kez aktarılırsa çoğalmaz. Aktarmasan da misafir verilerin bu cihazda silinmez.</p>
      <ErrorText error={error} />
      <div className="setup__foot btn-col">
        <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => void decide(true)}>
          {busy ? 'Lütfen bekle…' : 'Hesabıma aktar'}
        </button>
        <button className="btn btn-secondary" disabled={busy} onClick={() => void decide(false)}>
          Aktarma, cihazda kalsın
        </button>
      </div>
    </div>
  );
}

/* ───────── Belge görüntüleme ───────── */
export function LegalScreen({ id }: { id: string }) {
  const doc = (LEGAL as Record<string, (typeof LEGAL)[DocId] | undefined>)[id];
  useDocShown(doc ? (id as DocId) : null); // M03: tam metin açıldığında "gösterildi" kaydı
  if (!doc) return <TopBar title="Belge bulunamadı" back />;
  return (
    <div className="screen screen-in">
      {/* M35: sürüm numarası sayfanın altına taşındı. Metin tamamlanıp doğrulanmadığı için "Taslak" durumu üstte görünür kalır. */}
      <TopBar title={doc.title} back />
      <article className="card legal">
        <p className="legal__status" data-testid="belge-durum">Taslak metin</p>
        {doc.sections.map((s) => (
          <section key={s.h}>
            <h3>{s.h}</h3>
            {s.p.map((p, i) => (
              <p key={i} className={p.startsWith('TASLAKTIR') ? 'legal__draft' : undefined}>
                {p}
              </p>
            ))}
          </section>
        ))}
        <p className="legal__version" data-testid="belge-surum">Sürüm {doc.version} · Taslak</p>
      </article>
    </div>
  );
}

/* ───────── Gizlilik ve güvenlik ───────── */
const trDateTime = (iso: string) => new Date(iso).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function download(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function PrivacySettings({ focus }: { focus?: string | null } = {}) {
  // M35: ana sayfadaki küçük nottan gelindiğinde "Veriler hakkında" bölümü görünür alana getirilir
  useEffect(() => {
    if (focus !== 'veriler') return;
    const t = window.setTimeout(() => document.getElementById('veriler-hakkinda')?.scrollIntoView({ block: 'start' }), 60);
    return () => window.clearTimeout(t);
  }, [focus]);
  const { state } = useApp();
  const { toast } = useUI();
  const account = state.session?.mode === 'account';
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState(false);
  const ai = useAiConsent();

  const docStatus = (id: DocId): string => {
    // M38: yapay zekâ izni isteğe bağlıdır; durum kullanıcının kendi kaydından okunur (izin yoksa hiçbir sohbet içeriği dışarı gitmez)
    if (id === 'acik_riza_yapay_zeka') {
      const r = state.docs?.[id];
      if (ai.consent === 'granted' && r) return `İzin verildi · ${trDateTime(r.at)} · sürüm ${r.version}`;
      if (ai.consent === 'declined' && r) return `İzin yok · ${trDateTime(r.at)}`;
      return 'İsteğe bağlı · izin verilmedi';
    }
    const r = state.docs?.[id];
    if (!account) return `Sürüm ${LEGAL_VERSION}`;
    if (!r) return id === 'kullanim_kosullari' ? 'Kabul kaydı yok' : 'Henüz açılmadı · okumak için dokun';
    const what = r.action === 'accepted' ? 'Kabul edildi' : 'Gösterildi';
    return `${what} · ${trDateTime(r.at)} · sürüm ${r.version}${r.version !== LEGAL_VERSION ? ' (yeni sürüm var)' : ''}`;
  };

  const exportData = async () => {
    setBusy(true);
    try {
      if (account) download('neysek-verilerim.json', await accountApi.exportData());
      else
        download('neysek-cihaz-verilerim.json', {
          format: 'neysek-cihaz-verisi/1',
          exportedAt: new Date().toISOString(),
          note: 'Misafir olarak yalnız bu cihazda tutulan veriler.',
          prefs: state.prefs, defaultBudget: state.defaultBudget, plans: state.plans, expenses: state.expenses, mealItems: state.mealItems ?? [], favorites: state.favorites,
        });
      toast('Verilerin JSON dosyası olarak indirildi');
    } catch (e) {
      toast(accountErrorText(e), 'info');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen screen-in">
      <TopBar title="Gizlilik ve güvenlik" back />
      <div className="section-head">
        <h2>Verilerin nasıl kullanılır?</h2>
      </div>
      <p className="help">{LEGAL.aydinlatma.summary}</p>
      <div className="card settings">
        <InfoRow icon="shield" title="Sunucuya giden" text={account ? 'E-posta, ad, bütçe, harcama, öğün planı, favori ve mutfak tercihleri. Yalnız sen görebilirsin.' : 'Misafir olarak hiçbir kişisel verin sunucuya gönderilmez.'} />
        <InfoRow icon="lock" title="Yalnız bu cihazda kalan" text="Kaçınılan içerik/alerji tercihlerin ve GPS konumun. Konum izni isteğe bağlıdır; bölgeyi elle de seçebilirsin." />
        <InfoRow
          icon="info"
          title="Yemek Asistanı"
          text={
            ai.consent === 'granted'
              ? 'İznin var: mesajın ve bütçe özetin yanıt üretmek için Anthropic’in Claude hizmetine gönderilebilir. Adın, e-postan ve konumun gönderilmez.'
              : 'Önerileri menülerden, kurallarla hazırlar. İzin vermediğin sürece mesajların hiçbir yapay zekâ sağlayıcısına gönderilmez.'
          }
        />
        {/* M38: yapay zekâ izni buradan verilir / geri alınır (IS_DEMO ve sunum sürümünde yapay zekâ yoktur) */}
        {!IS_DEMO && !IS_PRESENTATION ? (
          <SettingsLink
            icon="message"
            title={ai.consent === 'granted' ? 'Yapay zekâ iznini geri al' : 'Yapay zekâ ile sohbete izin ver'}
            value={ai.consent === 'granted' ? 'Asistan kural tabanlı çalışmaya döner' : 'İsteğe bağlı · metni aşağıdaki belgelerden okuyabilirsin'}
            onClick={() => {
              if (ai.consent === 'granted') {
                ai.revoke();
                toast('Yapay zekâ izni geri alındı');
              } else {
                ai.grant();
                toast('Yapay zekâ ile sohbete izin verildi');
              }
            }}
          />
        ) : null}
      </div>

      <div className="section-head">
        <h2>Belgeler</h2>
      </div>
      <div className="card settings">
        {LEGAL_ORDER.filter((id) => id !== 'acik_riza_yapay_zeka' || !IS_PRESENTATION).map((id) => (
          <SettingsLink key={id} icon={id === 'kullanim_kosullari' ? 'list' : 'shield'} title={LEGAL[id].title} value={docStatus(id)} onClick={() => navigate('/legal/' + id)} />
        ))}
      </div>
      <p className="help">Metinler üniversite projesi için hazırlanmış taslaklardır; hukuki inceleme gerektirir.</p>

      {/* M35: ana sayfadaki ve Keşfet'teki "Veriler hakkında" kutularının içeriği burada, tek yerde toplanır */}
      <div className="section-head" id="veriler-hakkinda">
        <h2>Veriler hakkında</h2>
      </div>
      <div className="card data-about" data-testid="veriler-hakkinda">
        {IS_DEMO ? (
          <p>
            <b>Geliştirici test modu.</b> Restoran, fiyat ve puanlar temsili örnek veridir.
          </p>
        ) : (
          <>
            <p>
              <b>İşletmeler.</b> Bandırma'daki işletmeler gösterilir; kaynakları restoran sayfasındaki “Bilgi ve kaynaklar” bölümündedir.
            </p>
            <p>
              <b>Fiyatlar.</b> İşaretsiz fiyatlar işletmenin kendi menüsünden alınır. Menüsüne ulaşılamayan şubeler “Marka menüsü” ya da “Temsili menü” olarak, ≈ işaretli
              tahmini fiyatlarla yer alır. Fiyatlar değişebilir.
            </p>
            <p>
              <b>Puanlar ve yorumlar.</b>{' '}
              {IS_PRESENTATION
                ? 'Sunum sürümünde puan ve yorumlar örnek değerlendirmelerdir; gerçek müşteri deneyimi değildir.'
                : 'Gerçek değerlendirmesi olmayan şubelerde puanlar “Örnek” etiketlidir ve gerçek değerlendirme değildir. Örnek puanlar gerçek ortalamalara ve Haftanın Öğrenci Dostu sıralamasına katılmaz.'}
            </p>
            <p>
              <b>Alerjenler.</b> İşletme yayımlamadıysa alerjen bilgisi “bilinmiyor”dur; “olası” uyarıları ürün adından çıkarılan tahminlerdir, garanti değildir.
            </p>
          </>
        )}
        <p>
          <b>Görseller.</b> Yemek görselleri temsilidir; işletmenin kendi fotoğrafı değildir.
        </p>
        <p>
          <b>Harcamaların.</b> {account ? 'Hesabında saklanır ve yalnız sen görebilirsin.' : 'Misafir olarak yalnız bu cihazda saklanır.'}
        </p>
      </div>

      <div className="section-head">
        <h2>Verilerim</h2>
      </div>
      <div className="card settings">
        <SettingsLink icon="list" title="Verilerimi görüntüle" value={account ? 'Hesabında kayıtlı olanların özeti' : 'Bu cihazdaki kayıtların özeti'} onClick={() => setView(true)} />
        <SettingsLink icon="receipt" title={busy ? 'Hazırlanıyor…' : 'Verilerimi dışa aktar'} value="JSON dosyası olarak indir" onClick={() => !busy && void exportData()} />
        {account ? <SettingsLink icon="trash" title="Hesabımı sil" value="Hesap ve bağlı tüm veriler kalıcı olarak silinir" onClick={() => navigate('/settings/delete')} /> : null}
      </div>
      <div className="notice notice--soft">
        <Icon name="lock" size={18} />
        <p>
          Kaçınılan içerik/alerji tercihlerin ve GPS konumun sunucuya gönderilmez, yalnız bu cihazda kalır.
          {account ? ' Çıkış yaptığında hesabının bu cihazdaki kopyası silinir.' : ''}
        </p>
      </div>

      <Sheet open={view} onClose={() => setView(false)} title="Verilerin">
        <div className="card settings">
          <InfoRow icon="user" title="Hesap" text={account ? `${state.session?.name ?? ''} · ${state.session?.email ?? ''}` : 'Misafir (hesap yok)'} />
          <InfoRow icon="wallet" title="Bütçe" text={`${state.budgetPeriod === 'weekly' ? 'Haftalık' : 'Günlük'} · ${(state.defaultBudget / 100).toLocaleString('tr-TR')} ₺ / gün`} />
          <InfoRow icon="receipt" title="Harcamalar" text={`${state.expenses.length} kayıt`} />
          <InfoRow icon="calendar" title="Planlar" text={`${Object.keys(state.plans).length} gün · ${state.mealItems?.length ?? 0} planlanan yemek`} />
          <InfoRow icon="heart" title="Favoriler" text={`${state.favorites.restaurants.length} işletme · ${state.favorites.dishes.length} yemek`} />
          <InfoRow icon="leaf" title="Tercihler" text={`${state.prefs.cuisines.length} mutfak tercihi · mahalle/konum hesaba kaydedilmez (yalnız bu cihazda)`} />
        </div>
      </Sheet>
    </div>
  );
}

export function SettingsLink({ icon, title, value, onClick, children }: { icon: IconName; title: string; value?: string; onClick: () => void; children?: ReactNode }) {
  return (
    <button className="settings-row" onClick={onClick}>
      <span className="settings-row__icon">
        <Icon name={icon} size={20} />
      </span>
      <span className="settings-row__text">
        <b>{title}</b>
        {value ? <small className="muted">{value}</small> : null}
        {children}
      </span>
      <Icon name="chevron-right" size={18} className="muted" />
    </button>
  );
}

/* ───────── Hesabımı sil ───────── */
export function DeleteAccount() {
  const { state, dispatch } = useApp();
  const { toast } = useUI();
  const [pw, setPw] = useState('');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (state.session?.mode !== 'account') return <TopBar title="Hesap bulunamadı" back />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (typed.trim() !== 'HESABIMI SİL') return setError('Onaylamak için kutuya büyük harflerle HESABIMI SİL yaz.');
    if (!pw) return setError('Şifreni yaz.');
    setBusy(true);
    setError(null);
    try {
      await accountApi.deleteAccount(pw);
      setPw('');
      await leaveAccount(state, dispatch, { skipServer: true });
      toast('Hesabın ve bağlı tüm verilerin silindi.');
      navigate('/welcome', { replace: true });
    } catch (err) {
      setError(accountErrorText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="screen screen-in">
      <TopBar title="Hesabımı sil" back />
      <div className="notice notice--warm">
        <Icon name="info" size={18} />
        <p>
          Bu işlem geri alınamaz. Hesabın, profilin, bütçe ve harcama kayıtların, öğün planların, favorilerin ve belge kayıtların veritabanından hemen silinir. Silmeden önce
          verilerini dışa aktarabilirsin.
        </p>
      </div>
      <button className="btn btn-ghost" onClick={() => navigate('/settings/privacy')}>
        Önce verilerimi dışa aktar
      </button>
      <form className="form" onSubmit={(e) => void submit(e)} noValidate>
        <PasswordField label="Şifren" value={pw} onChange={setPw} autoComplete="current-password" placeholder="Şifreni gir" />
        <label className="field">
          <span className="field-label">Onay: HESABIMI SİL yaz</span>
          <input className="input" value={typed} onChange={(e) => setTyped(e.target.value.toLocaleUpperCase('tr'))} autoComplete="off" />
        </label>
        <ErrorText error={error} />
        <button className="btn btn-danger btn-lg" type="submit" disabled={busy}>
          {busy ? 'Siliniyor…' : 'Hesabımı kalıcı olarak sil'}
        </button>
      </form>
    </div>
  );
}

/* ───────── Şifre değiştir (Profil'den açılır) ───────── */
export function PasswordSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useUI();
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const close = () => {
    setCur('');
    setPw('');
    setPw2('');
    setError(null);
    onClose();
  };
  const save = async () => {
    const p = passwordProblem(pw);
    if (!cur) return setError('Mevcut şifreni yaz.');
    if (p) return setError(p);
    if (!passwordChecks(pw, pw2).match) return setError('Yeni şifreler aynı değil.');
    if (pw === cur) return setError('Yeni şifre eskisiyle aynı olamaz.');
    setBusy(true);
    setError(null);
    try {
      await accountApi.changePassword(cur, pw);
      toast('Şifren değişti; diğer cihazlardaki oturumların kapatıldı.');
      close();
    } catch (e) {
      setError(accountErrorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      open={open}
      onClose={close}
      title="Şifre değiştir"
      footer={
        <div className="btn-row">
          <button className="btn btn-secondary" onClick={close}>
            Vazgeç
          </button>
          <button className="btn btn-primary" disabled={busy} onClick={() => void save()}>
            {busy ? 'Kaydediliyor…' : 'Kaydet'}
          </button>
        </div>
      }
    >
      <PasswordField label="Mevcut şifre" value={cur} onChange={setCur} autoComplete="current-password" placeholder="Şu anki şifren" />
      <PasswordField label="Yeni şifre" value={pw} onChange={setPw} autoComplete="new-password" placeholder="En az 8 karakter" />
      <PasswordField label="Yeni şifre (tekrar)" value={pw2} onChange={setPw2} autoComplete="new-password" placeholder="Yeni şifreni tekrar yaz" />
      {/* M42: kayıt ekranındaki canlı kural göstergesinin aynısı */}
      <PasswordRules pw={pw} pw2={pw2} />
      <ErrorText error={error} />
    </Sheet>
  );
}

/** Profilde senkron durumu (çevrimdışı/bekleyen değişiklik) */
export function SyncNotice() {
  const { status, pendingCount } = useSyncStatus();
  if (status === 'idle' || status === 'syncing') return null;
  return (
    <div className="notice notice--warm sync-note" role="status">
      <Icon name="refresh" size={18} />
      <p>
        {status === 'offline'
          ? `Sunucuya ulaşılamıyor. ${pendingCount} değişiklik bu cihazda bekliyor; bağlantı gelince otomatik gönderilecek. Verilerin silinmedi.`
          : `${pendingCount} değişiklik sunucuya kaydedilemedi ve bu cihazda tutuluyor. Biraz sonra yeniden denenecek.`}
      </p>
    </div>
  );
}

/** Konum tercihini değiştir (Profil) */
export function LocationPreference({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { dispatch } = useApp();
  const { toast } = useUI();
  if (!open) return null;
  return (
    <LocationLayer
      mode="edit"
      onDone={(loc) => {
        saveLocation(loc);
        dispatch({ type: 'SET_REGION', region: null, locationOnDevice: !!loc.gps });
        toast(`Konum tercihin: ${loc.label}${loc.gps ? ' (konumunla, yalnız bu cihazda)' : ''}`);
        onClose();
      }}
      onBack={onClose}
    />
  );
}

/** Kayıtlı oturum var mı (yükleme sırasında boş ekran yerine) */
export const hasStoredSession = () => !!storedAccount();
export { goBack };
