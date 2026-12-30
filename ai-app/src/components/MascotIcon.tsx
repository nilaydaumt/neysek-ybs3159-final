/* ───────── M34 · Maskot simgesi (ortak, yeniden kullanılabilir) ─────────
 * Yemek Asistanı maskotunun (features/assistant/Mascot.tsx) KÜÇÜK boyutta okunabilen, sadeleştirilmiş yüzü:
 * aşçı şapkası + turuncu şapka bandı + krem not defteri yüzü + iki göz + gülümseme. Karakterin renkleri ve kimliği
 * büyük maskotla aynıdır; yalnız ayrıntılar (kol, pano, önlük, spiral) küçük boyutta seçilemediği için çıkarıldı.
 *
 * Yapay zekâyı simgeleyen hazır "parıltı" (sparkle) ikonunun yerine kullanılır. Durağandır (animasyon yok),
 * gradyan/id kullanmaz; bu yüzden aynı ekranda birden çok kez güvenle çizilebilir.
 *
 *  tone="color"  → marka renkleriyle dolu (etkin sekme, asistan balonu)
 *  tone="mono"   → tek renk, çizgisel; rengi bulunduğu yerin `color` değerinden alır (pasif sekme)
 */
export function MascotIcon({ size = 24, tone = 'color', className = '' }: { size?: number; tone?: 'color' | 'mono'; className?: string }) {
  const mono = tone === 'mono';
  const line = mono ? 'currentColor' : undefined;
  return (
    <svg
      className={'mascot-icon mascot-icon--' + tone + (className ? ' ' + className : '')}
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden
      focusable="false"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Aşçı şapkası (üç kabartı) */}
      <path
        d="M10.2 12.2c-3.3-.5-4.6-4.6-1.8-6.5.4-3 4.6-4.2 7-1.9 2.4-2.3 6.6-1.1 7 1.9 2.8 1.9 1.5 6-1.8 6.5Z"
        fill={mono ? 'none' : '#FFFFFF'}
        stroke={line ?? '#D6CCB4'}
        strokeWidth={mono ? 1.8 : 1.1}
      />
      {/* Yüz: krem not defteri gövdesi */}
      <rect x="5.6" y="12.6" width="20.8" height="16.2" rx="6.4" fill={mono ? 'none' : '#FFF8EA'} stroke={line ?? '#D9C59B'} strokeWidth={mono ? 1.8 : 1.1} />
      {/* Şapka bandı */}
      <rect x="9.4" y="10.4" width="13.2" height="3.8" rx="1.9" fill={mono ? 'currentColor' : '#EE9A3A'} stroke="none" />
      {mono ? null : (
        <>
          <ellipse cx="9.8" cy="22.6" rx="1.7" ry="1.1" fill="#F6A98C" fillOpacity=".75" />
          <ellipse cx="22.2" cy="22.6" rx="1.7" ry="1.1" fill="#F6A98C" fillOpacity=".75" />
        </>
      )}
      {/* Gözler */}
      <ellipse cx="12.4" cy="19.8" rx="1.75" ry="2.15" fill={mono ? 'currentColor' : '#0F4636'} />
      <ellipse cx="19.6" cy="19.8" rx="1.75" ry="2.15" fill={mono ? 'currentColor' : '#0F4636'} />
      {mono ? null : (
        <>
          <circle cx="11.8" cy="19" r=".62" fill="#fff" />
          <circle cx="19" cy="19" r=".62" fill="#fff" />
        </>
      )}
      {/* Gülümseme */}
      <path d="M13.2 23.9c1.5 1.7 4.1 1.7 5.6 0" stroke={mono ? 'currentColor' : '#7A2E1E'} strokeWidth={mono ? 1.7 : 1.5} />
    </svg>
  );
}
