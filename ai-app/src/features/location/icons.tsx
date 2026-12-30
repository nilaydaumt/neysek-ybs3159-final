/* Konum adımı ikonları — prototipteki çizimlerle birebir aynı (stroke tabanlı, currentColor). */
const base = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export const IcBack = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth="1.8" {...base}><path d="M15 6l-6 6 6 6" /></svg>
);
export const IcPin = ({ size = 22, sw = 1.8 }: { size?: number; sw?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth={sw} {...base}>
    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);
export const IcRoute = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth="1.8" {...base}>
    <circle cx="6" cy="18" r="2" />
    <circle cx="18" cy="6" r="2" />
    <path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" />
  </svg>
);
export const IcSearch = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth="1.8" {...base}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
);
export const IcCheck = ({ sw = 3 }: { sw?: number }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" strokeWidth={sw} {...base}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
export const IcShield = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" strokeWidth="1.8" {...base}><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" /></svg>
);
export const IcDown = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" strokeWidth="2" {...base}><path d="M6 9l6 6 6-6" /></svg>
);
export const IcChev = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth="2" {...base}><path d="M9 6l6 6-6 6" /></svg>
);
