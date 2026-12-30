/* ───────── Premium onboarding süslemeleri (Açılış · Hesap · Konum · Bütçe · Tercihler) ─────────
 * Yalnız görsel bileşenlerdir; veri okumaz, olay dinlemez, ekran okuyucudan gizlidir (aria-hidden).
 * Üst alanda ORİJİNAL marka sembolü (logo-symbol.webp: çatal + saat + yaprak) kullanılır: yeniden çizilmez, oranı korunur,
 * kutu/kapsül içine alınmaz. Tam logo (yazı + slogan) dar üst alana sığmadığı için yalnız açılış ekranında kalır.
 * Çizimler elle yazılmış SVG'dir (dış kaynak, üretilmiş görsel ya da ek bağımlılık yoktur). */
import { logoSymbol } from '../data/images';

/** Yaprak: tek yol, iki tonlu. `className` ile konumlanır. */
export function ObLeaf({ className = '' }: { className?: string }) {
  return (
    <svg className={'ob-leaf ' + className} viewBox="0 0 64 64" aria-hidden focusable="false">
      <defs>
        <linearGradient id="obLeafG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8FD06A" />
          <stop offset=".55" stopColor="#3F9A4E" />
          <stop offset="1" stopColor="#1F6B3C" />
        </linearGradient>
      </defs>
      <path d="M6 58C4 30 20 8 58 6c2 30-12 50-40 52-4 .3-8 0-12 0Z" fill="url(#obLeafG)" />
      <path d="M8 56C22 40 36 26 54 10" fill="none" stroke="#DDF3C9" strokeOpacity=".55" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 40l-9-3M33 31l-10-4M42 22l-9-4M27 37l2 10M36 28l3 11M45 19l3 10" fill="none" stroke="#DDF3C9" strokeOpacity=".35" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

/** Üst bölüm: iki kenara uzanan krem dalga + tam ortada orijinal marka sembolü. Ekranın en üstüne mutlak konumla oturur.
 *  Dalga ortada en derin (yüksekliğin ≈%89'u), kenarlarda ≈%68: sembol her ekran ve güvenli alan değerinde krem içinde kalır. */
export function ObBrand() {
  return (
    <div className="ob-brand" aria-hidden>
      <svg className="ob-brand__wave" viewBox="0 0 390 170" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id="obCream" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FBF7EC" />
            <stop offset="1" stopColor="#F1E7CF" />
          </linearGradient>
        </defs>
        <path className="ob-brand__shade" d="M0 0H390V122C350 138 310 160 250 162C215 163 180 160 140 160C90 160 40 142 0 130Z" />
        <path fill="url(#obCream)" d="M0 0H390V112C350 128 310 150 250 152C215 153 180 150 140 150C90 150 40 132 0 120Z" />
      </svg>
      <img className="ob-brand__logo" src={logoSymbol} alt="" width={360} height={299} draggable={false} decoding="async" />
      <ObLeaf className="ob-brand__leaf" />
    </div>
  );
}

/** Alt köşe dalgası: koyu zeminde krem bir kıvrım + yaprak. */
export function ObFootWave() {
  return (
    <div className="ob-footwave" aria-hidden>
      <svg viewBox="0 0 390 90" preserveAspectRatio="none" focusable="false">
        <path d="M0 90V52C40 30 78 26 120 44C150 57 176 78 214 90Z" fill="#F4ECD8" fillOpacity=".95" />
        <path d="M390 90V60C360 44 330 46 300 62C284 70 270 82 256 90Z" fill="#F4ECD8" fillOpacity=".9" />
      </svg>
      <ObLeaf className="ob-footwave__leaf" />
    </div>
  );
}

/** Konum: katlanmış harita + turuncu pin. */
export function ObMapPin({ className = '' }: { className?: string }) {
  return (
    <svg className={'ob-art ' + className} viewBox="0 0 120 110" aria-hidden focusable="false">
      <defs>
        <linearGradient id="obPinG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFC56B" />
          <stop offset=".5" stopColor="#F39A32" />
          <stop offset="1" stopColor="#D9701A" />
        </linearGradient>
      </defs>
      <ellipse cx="62" cy="98" rx="40" ry="7" fill="#021E17" fillOpacity=".35" />
      <path d="M8 74l26-12 26 10 26-12 26 10v24L86 84 60 96 34 86 8 98Z" fill="#F4ECD8" />
      <path d="M34 62v24M60 72v24M86 60v24" stroke="#CDBE9B" strokeWidth="1.5" />
      <path d="M8 74l26-12v24L8 98Z" fill="#CFE7C6" />
      <path d="M60 72l26-12v24L60 96Z" fill="#DDEFD2" />
      <path d="M14 88c10-8 18-2 26-8s14-10 22-4 18 8 26 0 16-6 22-2" fill="none" stroke="#E9A04A" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="1 6" />
      <path d="M62 8c-13 0-23 10-23 22 0 17 23 40 23 40s23-23 23-40C85 18 75 8 62 8Z" fill="url(#obPinG)" />
      <path d="M62 8c-13 0-23 10-23 22 0 4 1 8 3 12 0-14 9-26 24-26 6 0 12 2 16 6-4-8-11-14-20-14Z" fill="#fff" fillOpacity=".28" />
      <circle cx="62" cy="30" r="9" fill="#073D30" />
      <circle cx="62" cy="30" r="4" fill="#F4ECD8" />
    </svg>
  );
}

/** Bütçe: cüzdan (kartın köşesinde). */
export function ObWallet({ className = '' }: { className?: string }) {
  return (
    <svg className={'ob-art ' + className} viewBox="0 0 96 80" aria-hidden focusable="false">
      <defs>
        <linearGradient id="obWalG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6A948" />
          <stop offset="1" stopColor="#C4631A" />
        </linearGradient>
        <linearGradient id="obCoinG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFE08A" />
          <stop offset="1" stopColor="#E9A029" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="72" rx="34" ry="5" fill="#021E17" fillOpacity=".3" />
      <circle cx="34" cy="20" r="11" fill="url(#obCoinG)" stroke="#B8741A" strokeWidth="1.5" />
      <circle cx="52" cy="14" r="11" fill="url(#obCoinG)" stroke="#B8741A" strokeWidth="1.5" />
      <text x="52" y="19" textAnchor="middle" fontSize="13" fontWeight="800" fill="#9A5A10">₺</text>
      <rect x="12" y="22" width="68" height="46" rx="11" fill="url(#obWalG)" />
      <path d="M12 36c0-8 6-14 14-14h40c8 0 14 4 14 10H22c-6 0-10 2-10 4Z" fill="#FFD08A" fillOpacity=".5" />
      <rect x="58" y="38" width="28" height="18" rx="9" fill="#A44E12" />
      <circle cx="68" cy="47" r="4" fill="#FFE08A" />
      <path d="M20 60h30" stroke="#FFE3B5" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round" strokeDasharray="2 5" />
    </svg>
  );
}

/** Bütçe: madeni para yığını (alt köşe). */
export function ObCoins({ className = '' }: { className?: string }) {
  const coin = (y: number, k: number) => (
    <g key={k}>
      <ellipse cx="30" cy={y + 5} rx="22" ry="8" fill="#B8741A" />
      <ellipse cx="30" cy={y} rx="22" ry="8" fill="#F4B63F" />
      <ellipse cx="30" cy={y} rx="15" ry="4.6" fill="none" stroke="#FFE7A6" strokeOpacity=".8" strokeWidth="1.4" />
    </g>
  );
  return (
    <svg className={'ob-art ' + className} viewBox="0 0 96 70" aria-hidden focusable="false">
      <ellipse cx="46" cy="64" rx="40" ry="5" fill="#021E17" fillOpacity=".3" />
      {[54, 44, 34, 24].map(coin)}
      <g transform="translate(40 14)">
        <ellipse cx="30" cy="45" rx="22" ry="8" fill="#B8741A" />
        <ellipse cx="30" cy="40" rx="22" ry="8" fill="#F4B63F" />
        <ellipse cx="30" cy="35" rx="22" ry="8" fill="#B8741A" />
        <ellipse cx="30" cy="30" rx="22" ry="8" fill="#FFCB52" />
        <ellipse cx="30" cy="30" rx="15" ry="4.6" fill="none" stroke="#FFF0C2" strokeOpacity=".85" strokeWidth="1.4" />
      </g>
    </svg>
  );
}

/** Açılış: alt şeritteki ince çizgili yemek simgeleri (burger · içecek · pizza). */
export function ObFoodLine() {
  return (
    <svg className="ob-foodline" viewBox="0 0 150 40" aria-hidden focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 20c0-8 7-12 15-12s15 4 15 12ZM5 25h32M7 30h28c0 3-2 5-5 5H12c-3 0-5-2-5-5ZM14 14h.1M21 12h.1M28 14h.1" />
        <path d="M64 14h22l-3 21H67ZM62 14h26M75 14V6l6-3M68 22h14" />
        <path d="M112 34l30-12c-3-8-10-14-19-16ZM123 6l-11 28M124 16h.1M130 22h.1M121 25h.1" />
      </g>
    </svg>
  );
}
