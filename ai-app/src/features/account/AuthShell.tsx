/**
 * Aşama 7.2.4 · Giriş, kayıt ve şifre sıfırlama ekranlarının ortak premium kabuğu.
 * - Orijinal logo (değiştirilmeden), marka renkleri, sağ üstte ana sayfadaki köşe dalgasının karşılığı.
 * - Sol üstte geri tuşu; form beyaz bir kart içinde; Giriş yap / Kayıt ol arasında kayan seçici.
 * - Klavye açılınca odaklanan alan görünür alana kaydırılır; küçük ekranlarda sayfa doğal kayar.
 * - Belgeler (Kullanım Koşulları, KVKK Aydınlatma Metni) form kaybolmadan uygulama içi pencerede açılır.
 * Mantık (kimlik doğrulama, doğrulama, sıfırlama) Account.tsx'te kalır; bu dosya yalnız görünüm bileşenleridir.
 */
import { ObBrand, ObLeaf } from '../../components/ObDecor';
import { useDocShown } from '../legal/seen';
import { useState, type FocusEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { Logo } from '../../components/common';
import { Icon, type IconName } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import type { DocId } from '../../domain/types';
import { LEGAL } from '../legal/texts';
import { passwordChecks } from '../../lib/password';

export function AuthShell({ onBack, title, subtitle, children }: { onBack: () => void; title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="auth auth--v2 ob ob--auth screen-in" onFocusCapture={keepFocusedVisible}>
      <ObBrand />
      <ObLeaf className="ob-deco ob-deco--a" />
      <ObLeaf className="ob-deco ob-deco--b" />
      <svg className="auth__corner" viewBox="0 0 180 132" preserveAspectRatio="none" aria-hidden focusable="false">
        <path d="M180 0H44C60 14 70 34 88 52C110 74 142 82 180 96Z" />
      </svg>
      <header className="auth__head">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Geri">
          <Icon name="back" />
        </button>
      </header>
      <div className="auth__brand">
        <Logo variant="symbol" height={52} />
        <h1 className="auth__title">
          {/* Son sözcük turuncu vurguyla (yalnız görsel; başlık metni aynı) */}
          {title.includes(' ') ? (
            <>
              {title.slice(0, title.lastIndexOf(' ') + 1)}
              <em className="ob-hl">{title.slice(title.lastIndexOf(' ') + 1)}</em>
            </>
          ) : (
            title
          )}
        </h1>
        {subtitle ? <p className="auth__sub">{subtitle}</p> : null}
      </div>
      {children}
    </div>
  );
}

/** Mobil klavye açıldığında odaklanan alanı ortaya getirir (klavye animasyonu bitsin diye kısa gecikmeyle) */
function keepFocusedVisible(e: FocusEvent<HTMLDivElement>) {
  const t = e.target as HTMLElement;
  if (t.tagName !== 'INPUT') return;
  window.setTimeout(() => {
    try {
      t.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch {
      /* eski tarayıcı */
    }
  }, 280);
}

export function AuthTabs({ mode, onChange }: { mode: 'login' | 'register'; onChange: (m: 'login' | 'register') => void }) {
  return (
    <div className="auth-tabs" role="tablist" aria-label="Hesap işlemi" data-mode={mode}>
      <span className="auth-tabs__thumb" aria-hidden />
      <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'is-on' : ''} onClick={() => onChange('login')}>
        Giriş yap
      </button>
      <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'is-on' : ''} onClick={() => onChange('register')}>
        Kayıt ol
      </button>
    </div>
  );
}

export function AuthField({ label, icon, ...input }: { label: string; icon: IconName } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="input-wrap">
        <Icon name={icon} size={18} />
        <input className="input" {...input} />
      </span>
    </label>
  );
}

export function PasswordInput({ label, value, onChange, autoComplete, placeholder }: { label: string; value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="input-wrap">
        <Icon name="lock" size={18} />
        <input className="input" type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} placeholder={placeholder} maxLength={72} />
        <button type="button" className="input-icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Şifreyi gizle' : 'Şifreyi göster'} aria-pressed={show}>
          <Icon name={show ? 'eye-off' : 'eye'} size={18} />
        </button>
      </span>
    </label>
  );
}

/**
 * M42 · Şifre kurallarının canlı gösterimi (kayıt, şifre değiştirme ve şifre sıfırlama ortak kullanır).
 * Durumlar: nötr (henüz yazılmadı) · sağlandı (yeşil tik) · sağlanmadı (kırmızı çarpı). Her tuşta güncellenir;
 * bir koşul sonradan bozulursa yeniden kırmızıya döner. Renk tek başına bilgi taşımaz: ikon ve ekran okuyucu metni de vardır.
 * Kuralların kendisi lib/password.ts içindedir (sunucuyla aynı).
 */
export function PasswordRules({ pw, pw2 }: { pw: string; pw2?: string }) {
  // "Yazmaya başlandı mı" bilgisi: alan sonradan boşaltılsa da koşul nötre değil kırmızıya döner
  const [t1, setT1] = useState(false);
  const [t2, setT2] = useState(false);
  if (pw && !t1) setT1(true);
  if (pw2 && !t2) setT2(true);
  const c = passwordChecks(pw, pw2 ?? '');
  const rules: Array<[string, string, boolean, boolean]> = [
    ['uzunluk', 'En az 8 karakter', c.length, t1],
    ['tur', 'Harf, rakam, simgeden 2 tür', c.kinds, t1],
  ];
  if (pw2 !== undefined) rules.push(['eslesme', 'Şifreler aynı', c.match, t2]);
  return (
    <ul className="pw-rules" aria-label="Şifre kuralları" data-testid="sifre-kurallari">
      {rules.map(([id, t, ok, touched]) => {
        const st = ok ? 'ok' : touched ? 'bad' : 'idle';
        return (
          <li key={id} className={st === 'ok' ? 'is-ok' : st === 'bad' ? 'is-bad' : ''} data-rule={id} data-state={st}>
            <span className="pw-rules__mark" aria-hidden>
              <Icon name="check" size={12} strokeWidth={3} />
              <Icon name="close" size={12} strokeWidth={3} />
            </span>
            {t}
            <span className="sr-only">{st === 'ok' ? ' (sağlandı)' : st === 'bad' ? ' (sağlanmadı)' : ' (henüz yazılmadı)'}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Belgeyi uygulama içi, kaydırılabilir pencerede açar; formdaki bilgiler kaybolmaz */
export function LegalSheet({ id, onClose }: { id: DocId | null; onClose: () => void }) {
  const doc = id ? LEGAL[id] : null;
  useDocShown(id); // M03: "gösterildi" kaydı yalnız metin gerçekten açılınca
  return (
    <Sheet open={!!doc} onClose={onClose} title={doc?.title} page>
      {doc ? (
        <article className="legal legal--sheet">
          <p className="legal__status">Taslak metin</p>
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
          <p className="legal__version">Sürüm {doc.version} · Taslak</p>
        </article>
      ) : null}
    </Sheet>
  );
}

export function AuthDivider() {
  return (
    <div className="divider auth__divider">
      <span>ya da</span>
    </div>
  );
}
