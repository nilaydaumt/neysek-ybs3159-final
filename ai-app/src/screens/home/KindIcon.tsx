/**
 * Aşama 7.2.2 · Ana sayfa kategori ikonları. Hepsi aynı çizgi stilinde (24×24, 1,8 px, yuvarlak uçlar, currentColor).
 */
import type { ReactElement } from 'react';
import type { FoodKindId } from '../../features/search/foodKinds';

const P: Record<FoodKindId | 'all', ReactElement> = {
  all: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
    </>
  ),
  kahvalti: (
    <>
      <path d="M3 15.5c.6-5.2 4.2-8.5 9-8.5s8.4 3.3 9 8.5c-1.7 1-3.5 1-4.8-.4-1.2 1.6-3.2 1.9-4.2.6-1 1.3-3 1-4.2-.6C6.5 16.5 4.7 16.5 3 15.5Z" />
      <path d="M9.2 8.1l1.3 6.6M14.8 8.1l-1.3 6.6M12 7v7.6" />
    </>
  ),
  burger: (
    <>
      <path d="M4 11a8 6.5 0 0 1 16 0Z" />
      <path d="M3 14.2h18" />
      <path d="M4.5 17h15a2 2 0 0 1-2 2.5h-11a2 2 0 0 1-2-2.5Z" />
      <path d="M9 8.2h.01M12 7.4h.01M15 8.2h.01" />
    </>
  ),
  doner: (
    <>
      <path d="M6.5 4.5 18 7.8l-6.8 12.7Z" />
      <path d="M6.5 4.5c3.4-1.8 8.4-.6 11.5 3.3" />
      <path d="M10 10.2l4.3 1.3M10.4 14l2.5.8" />
    </>
  ),
  pizza: (
    <>
      <path d="M12 21 3.6 6.2c5.3-3 11.5-3 16.8 0Z" />
      <path d="M5.4 9.3c4.2-2 9-2 13.2 0" />
      <circle cx="10" cy="12" r="1.1" />
      <circle cx="14.2" cy="12.6" r="1.1" />
      <circle cx="12" cy="16" r="1.1" />
    </>
  ),
  ev: (
    <>
      <path d="M4 10.5h16v5.5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z" />
      <path d="M2.5 10.5h19" />
      <path d="M9 7.5c0-1.2 1-1.6 1-3M13.5 7.5c0-1.2 1-1.6 1-3" />
    </>
  ),
  tavuk: (
    <>
      <path d="M13.6 4.3a5.2 5.2 0 0 1 6 6c-.6 3-3.7 4.6-6.7 4l-2.4 2.4" />
      <path d="M13.6 4.3c-3 .6-4.6 3.7-4 6.7l-2.4 2.4" />
      <path d="M7.2 13.4l3.3 3.3M7.2 13.4a2 2 0 1 0-2.6 2.6 2 2 0 1 0 2.6 2.6" />
    </>
  ),
  cigkofte: (
    <>
      <path d="M3.5 17.5c0-6.5 5-11.5 14-12-.4 8.6-5.4 13.6-12 13.6" />
      <ellipse cx="9.2" cy="13.6" rx="1.6" ry="3" transform="rotate(35 9.2 13.6)" />
      <ellipse cx="13.6" cy="10.4" rx="1.6" ry="3" transform="rotate(35 13.6 10.4)" />
    </>
  ),
  tatli: (
    <>
      <path d="M4 20h16v-6.5H4Z" />
      <path d="M4 13.5c1.6-3.5 4.9-5.5 8-5.5s6.4 2 8 5.5" />
      <path d="M4 16.6h16" />
      <circle cx="12" cy="5.6" r="1.6" />
    </>
  ),
  kahve: (
    <>
      <path d="M4.5 9.5h12v4.5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5Z" />
      <path d="M16.5 11h1.3a2.4 2.4 0 0 1 0 4.8h-1.6" />
      <path d="M8.5 3.5c-.7 1 .7 2 0 3M12.5 3.5c-.7 1 .7 2 0 3" />
    </>
  ),
};

export function KindIcon({ id, size = 26 }: { id: FoodKindId | 'all'; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
      {P[id]}
    </svg>
  );
}
