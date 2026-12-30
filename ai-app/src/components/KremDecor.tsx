/* ───────── Premium krem arka plan (Ana Sayfa · Keşfet · Planım · Yemek Asistanı · Profil) ─────────
 * Tek, tekrar kullanılabilir süs katmanı: App içinde ekranın ARKASINA yerleşir (z-index 0, pointer-events yok,
 * aria-hidden). İçerik her zaman üstte kalır; süsler yazıyı, kartı ya da düğmeyi kapatamaz, dokunmayı engellemez.
 * Sayfayla birlikte kayar (sabit katman değil → kaydırmada yeniden boyama yükü yok).
 * Çizimler elle yazılmış SVG'dir; referans görselden hiçbir parça kırpılmadı. Logo bu katmanda YOKTUR. */
import { ObLeaf } from './ObDecor';

export type KremKind = 'home' | 'discover' | 'plan' | 'assistant' | 'profile';

/** Domates: bütün (varsayılan) ya da dilim. */
export function KremTomato({ className = '', slice = false }: { className?: string; slice?: boolean }) {
  return (
    <svg className={'krem-tomato ' + className} viewBox="0 0 64 64" aria-hidden focusable="false">
      <defs>
        <radialGradient id="krTomG" cx=".36" cy=".3" r=".8">
          <stop offset="0" stopColor="#FF7A5A" />
          <stop offset=".55" stopColor="#E23A28" />
          <stop offset="1" stopColor="#B3201A" />
        </radialGradient>
      </defs>
      <ellipse cx="33" cy="58" rx="20" ry="3.4" fill="#7A5520" fillOpacity=".16" />
      <circle cx="32" cy="34" r="24" fill="url(#krTomG)" />
      {slice ? (
        <>
          <circle cx="32" cy="34" r="19" fill="#F25A44" />
          <circle cx="32" cy="34" r="19" fill="none" stroke="#FFD9C9" strokeOpacity=".7" strokeWidth="1.4" />
          <path d="M32 34 22 22a15 15 0 0 1 20 0ZM32 34l15 4a15 15 0 0 1-9 11ZM32 34l-6 15a15 15 0 0 1-9-11Z" fill="#C92C1E" fillOpacity=".75" />
          <g fill="#FFE2A8">
            <circle cx="27" cy="24" r="1.3" /><circle cx="36" cy="24" r="1.3" /><circle cx="43" cy="40" r="1.3" /><circle cx="39" cy="45" r="1.3" /><circle cx="22" cy="41" r="1.3" /><circle cx="26" cy="46" r="1.3" />
          </g>
        </>
      ) : (
        <>
          <path d="M14 26c3-9 12-14 21-12" fill="none" stroke="#fff" strokeOpacity=".38" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M32 14c-5-5-11-4-13-1 4 0 6 2 8 4-4 0-8 3-8 6 4-3 8-3 13-3 5 0 9 0 13 3 0-3-4-6-8-6 2-2 4-4 8-4-2-3-8-4-13 1Z" fill="#3F9A4E" />
          <path d="M32 16c0-4 1-7 4-9" fill="none" stroke="#2C7A3C" strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

function Waves({ className }: { className: string }) {
  return (
    <svg className={'krem-waves ' + className} viewBox="0 0 390 200" preserveAspectRatio="none" aria-hidden focusable="false">
      <defs>
        <linearGradient id="krW1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F8E3C2" />
          <stop offset="1" stopColor="#F3E7CF" />
        </linearGradient>
        <linearGradient id="krW2" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FBEBD3" />
          <stop offset="1" stopColor="#F5ECD9" />
        </linearGradient>
      </defs>
      <path d="M0 0H390V92C340 128 286 118 232 96C170 70 108 76 0 142Z" fill="url(#krW1)" fillOpacity=".75" />
      <path d="M0 0H390V58C330 96 270 90 214 70C150 47 86 52 0 104Z" fill="url(#krW2)" />
      <path d="M0 104C86 52 150 47 214 70C270 90 330 96 390 58" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2" />
      <path d="M0 142C108 76 170 70 232 96C286 118 340 128 390 92" fill="none" stroke="#E9C99A" strokeOpacity=".35" strokeWidth="1.2" />
    </svg>
  );
}

export function KremBg({ kind }: { kind: KremKind }) {
  return (
    <div className={'krem-bg krem-bg--' + kind} aria-hidden>
      <Waves className="krem-waves--top" />
      <Waves className="krem-waves--bottom" />
      <ObLeaf className="krem-leaf krem-leaf--a" />
      <ObLeaf className="krem-leaf krem-leaf--b" />
      {kind === 'home' || kind === 'profile' ? <ObLeaf className="krem-leaf krem-leaf--c" /> : null}
      {kind === 'discover' || kind === 'assistant' ? (
        <>
          <KremTomato className="krem-tomato--a" />
          <KremTomato className="krem-tomato--b" slice />
        </>
      ) : null}
    </div>
  );
}
