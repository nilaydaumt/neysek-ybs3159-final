/**
 * NEYSEK? çizgi ikon ailesi — marka kitine göre 1,8 px çizgi, yuvarlak uç, yalın geometri.
 * Tüm ikonlar 24×24 ızgarada özgün olarak çizilmiştir.
 */
import type { CSSProperties, ReactElement } from 'react';

export type IconName =
  | 'home' | 'compass' | 'calendar' | 'user' | 'plus' | 'minus' | 'back' | 'chevron-right'
  | 'chevron-down' | 'heart' | 'heart-fill' | 'star' | 'star-fill' | 'search' | 'sliders' | 'wallet' | 'clock'
  | 'pin' | 'walk' | 'refresh' | 'message' | 'leaf' | 'shield' | 'coffee' | 'meal' | 'sun' | 'moon' | 'sunrise'
  | 'trophy' | 'info' | 'check' | 'close' | 'edit' | 'trash' | 'send' | 'bell' | 'logout' | 'lock' | 'mail'
  | 'eye' | 'eye-off' | 'receipt' | 'history' | 'arrow-right' | 'globe' | 'burger' | 'drumstick' | 'flame'
  | 'pot' | 'bowl' | 'tag' | 'badge' | 'reset' | 'list' | 'sprout' | 'cloche' | 'coins' | 'more' | 'bag' | 'copy' | 'external';

const P = (d: string) => <path d={d} />;

const ICONS: Record<IconName, ReactElement> = {
  home: (<>{P('M4 10.5 12 4l8 6.5')}{P('M6 9v10a1 1 0 0 0 1 1h3.5v-5.5h3V20H17a1 1 0 0 0 1-1V9')}</>),
  compass: (<><circle cx="12" cy="12" r="8.5" />{P('m15.5 8.5-2 5-5 2 2-5 5-2Z')}</>),
  calendar: (<><rect x="4" y="5.5" width="16" height="14.5" rx="3" />{P('M8 3.5v4M16 3.5v4M4 10h16')}{P('M8.5 14h3')}</>),
  user: (<><circle cx="12" cy="8.5" r="3.8" />{P('M4.8 20c.9-3.6 3.7-5.5 7.2-5.5s6.3 1.9 7.2 5.5')}</>),
  plus: P('M12 5v14M5 12h14'),
  minus: P('M5 12h14'),
  back: P('M15 5.5 8.5 12l6.5 6.5'),
  'chevron-right': P('m9.5 6 6 6-6 6'),
  'chevron-down': P('m6 9.5 6 6 6-6'),
  heart: P('M12 19.5S4.5 15 4.5 9.6A4.1 4.1 0 0 1 12 7.4a4.1 4.1 0 0 1 7.5 2.2C19.5 15 12 19.5 12 19.5Z'),
  'heart-fill': <path d="M12 19.5S4.5 15 4.5 9.6A4.1 4.1 0 0 1 12 7.4a4.1 4.1 0 0 1 7.5 2.2C19.5 15 12 19.5 12 19.5Z" fill="currentColor" />,
  star: P('m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8L12 4Z'),
  'star-fill': <path d="m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8L12 4Z" fill="currentColor" />,
  search: (<><circle cx="11" cy="11" r="6.5" />{P('m16 16 4 4')}</>),
  sliders: (<>{P('M5 7h9M18 7h1M5 17h3M12 17h7')}<circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>),
  wallet: (<>{P('M5 7.5V17a2.5 2.5 0 0 0 2.5 2.5H19v-10H7.5A2.5 2.5 0 0 1 5 7.5Zm0 0A2.5 2.5 0 0 1 7.5 5H17v4.5')}<circle cx="15.5" cy="14.5" r="1" fill="currentColor" stroke="none" /></>),
  clock: (<><circle cx="12" cy="12" r="8.5" />{P('M12 7.5V12l3 2')}</>),
  pin: (<>{P('M12 20.5s-6-5.3-6-10.2a6 6 0 0 1 12 0c0 4.9-6 10.2-6 10.2Z')}<circle cx="12" cy="10.3" r="2.2" /></>),
  walk: (<><circle cx="13" cy="4.8" r="1.6" />{P('m10 20 2-6 2.5 2.5V20M9 11.5l1.5-3.5h3l2 3.5 2.5 1M10.5 8 7 10v3')}</>),
  refresh: (<>{P('M19 12a7 7 0 1 1-2.1-5')}{P('M19 4.5V8h-3.5')}</>),
  message: (<>{P('M5 17.5V7a2.5 2.5 0 0 1 2.5-2.5h9A2.5 2.5 0 0 1 19 7v6.5a2.5 2.5 0 0 1-2.5 2.5H9l-4 3.5v-2Z')}{P('M9 9.5h6M9 12.5h3.5')}</>),
  leaf: (<>{P('M5.5 18.5C5 11 9.5 5.5 19 5c.2 9.5-5.3 14-12.5 13.5Z')}{P('M5.5 18.5 13 11')}</>),
  shield: (<>{P('M12 3.8 18.5 6v5.3c0 4.2-2.7 7.4-6.5 8.9-3.8-1.5-6.5-4.7-6.5-8.9V6L12 3.8Z')}{P('m9.2 12 2 2 3.6-3.8')}</>),
  coffee: (<>{P('M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9Z')}{P('M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3.5c-.6 1 .6 1.6 0 2.6M12 3.5c-.6 1 .6 1.6 0 2.6')}</>),
  meal: (<>{P('M7 3.5v6.5a2 2 0 0 0 2 2v8.5M5 3.5v5M9 3.5v5')}{P('M17 20.5V3.5c-2 1-3.2 3.5-3.2 6.5 0 1.8 1.4 2.5 3.2 2.5')}</>),
  sun: (<><circle cx="12" cy="12" r="3.8" />{P('M12 3v1.8M12 19.2V21M3 12h1.8M19.2 12H21M5.6 5.6l1.3 1.3M17.1 17.1l1.3 1.3M5.6 18.4l1.3-1.3M17.1 6.9l1.3-1.3')}</>),
  sunrise: (<>{P('M7.5 16a4.5 4.5 0 0 1 9 0M3.5 16h17M5.8 10.8l1.2 1.2M18.2 10.8 17 12M12 6.5V9M5 19.5h14')}</>),
  moon: P('M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z'),
  trophy: (<>{P('M8 4.5h8v5a4 4 0 0 1-8 0v-5Z')}{P('M8 6.5H5.5v1A3 3 0 0 0 8 10.4M16 6.5h2.5v1a3 3 0 0 1-2.5 2.9M12 13.5v3M8.5 20h7M9.5 20c0-1.8 1-3.5 2.5-3.5s2.5 1.7 2.5 3.5')}</>),
  info: (<><circle cx="12" cy="12" r="8.5" />{P('M12 11v5')}<circle cx="12" cy="8" r=".9" fill="currentColor" stroke="none" /></>),
  check: P('m5.5 12.5 4 4 9-9'),
  close: P('M6.5 6.5l11 11M17.5 6.5l-11 11'),
  edit: (<>{P('M14.5 5.5l4 4L9 19H5v-4l9.5-9.5Z')}{P('M12.5 7.5l4 4')}</>),
  trash: (<>{P('M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12')}{P('M10 11v5.5M14 11v5.5')}</>),
  send: (<>{P('M4.5 12 19.5 5l-4.5 14.5-3.2-6.3L4.5 12Z')}{P('m11.8 13.2 3.6-3.6')}</>),
  bell: (<>{P('M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14l1.5-2Z')}{P('M10 20.5h4')}</>),
  logout: (<>{P('M14 4.5H7A1.5 1.5 0 0 0 5.5 6v12A1.5 1.5 0 0 0 7 19.5h7')}{P('M11 12h9M17 8.5l3.5 3.5-3.5 3.5')}</>),
  lock: (<><rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5" />{P('M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5')}</>),
  mail: (<><rect x="4" y="6" width="16" height="12.5" rx="2.5" />{P('m4.5 7.5 7.5 6 7.5-6')}</>),
  eye: (<>{P('M2.8 12S6 6 12 6s9.2 6 9.2 6-3.2 6-9.2 6-9.2-6-9.2-6Z')}<circle cx="12" cy="12" r="2.8" /></>),
  more: (<><circle cx="12" cy="5.5" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /><circle cx="12" cy="18.5" r="1.3" fill="currentColor" /></>),
  'eye-off': (<>{P('M4 4l16 16M10 6.2A8.8 8.8 0 0 1 12 6c6 0 9.2 6 9.2 6a15 15 0 0 1-2.6 3.4M6.6 7.7A15.3 15.3 0 0 0 2.8 12s3.2 6 9.2 6a8.6 8.6 0 0 0 4.3-1.1')}{P('M10 10a2.8 2.8 0 0 0 4 4')}</>),
  receipt: (<>{P('M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3v-17Z')}{P('M9 8h6M9 11.5h6M9 15h3.5')}</>),
  history: (<>{P('M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9')}{P('M4.5 4.5V9H9M12 8v4.5l3 1.8')}</>),
  'arrow-right': P('M5 12h14M13.5 6.5 19 12l-5.5 5.5'),
  globe: (<><circle cx="12" cy="12" r="8.5" />{P('M3.5 12h17M12 3.5c2.3 2.3 3.4 5.2 3.4 8.5s-1.1 6.2-3.4 8.5c-2.3-2.3-3.4-5.2-3.4-8.5S9.7 5.8 12 3.5Z')}</>),
  burger: (<>{P('M5 10.5C5 7 8.1 5 12 5s7 2 7 5.5H5Z')}{P('M4.5 13.5h15M5.5 16.5h13a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2Z')}</>),
  drumstick: (<>{P('M14.8 13.8c3 0 5.2-2.3 5.2-5.1A4.7 4.7 0 0 0 15.3 4c-2.9 0-5.1 2.2-5.1 5.2 0 .9.2 1.6.5 2.3L6.4 15.8a2 2 0 1 0-1.7 2.9 2 2 0 1 0 2.9-1.7l4.3-4.3c.7.3 1.6.5 2.4.5Z')}</>),
  flame: P('M12 20.5c-3.6 0-6-2.5-6-5.8 0-3.6 3-5.4 3.6-9.2 2.1 1.4 3.4 3.4 3.6 5.6.9-.6 1.5-1.6 1.6-2.8 2 1.6 3.2 3.9 3.2 6.4 0 3.3-2.4 5.8-6 5.8Z'),
  pot: (<>{P('M4.5 10h15v5.5a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4V10Z')}{P('M3 10h18M9.5 7c0-1.4 1.1-2.5 2.5-2.5s2.5 1.1 2.5 2.5')}</>),
  bowl: (<>{P('M4 11h16a8 8 0 0 1-16 0Z')}{P('M9 19.5h6M9.5 8c-.6-1 .6-1.6 0-2.8M13.5 8c-.6-1 .6-1.6 0-2.8')}</>),
  tag: (<>{P('M4 12.3V5.5A1.5 1.5 0 0 1 5.5 4h6.8l7.7 7.7a1.5 1.5 0 0 1 0 2.1l-6.2 6.2a1.5 1.5 0 0 1-2.1 0L4 12.3Z')}<circle cx="8.5" cy="8.5" r="1.3" /></>),
  badge: (<><circle cx="12" cy="9.5" r="5.5" />{P('m9 14.3-1.5 6.2 4.5-2.2 4.5 2.2-1.5-6.2')}{P('m10 9.5 1.5 1.5 2.7-2.8')}</>),
  reset: (<>{P('M5 12a7 7 0 1 0 2.1-5')}{P('M5 4.5V8h3.5')}</>),
  bag: (<>{P('M5.5 8.5h13l-.9 10.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8L5.5 8.5Z')}{P('M9 11V7.5a3 3 0 0 1 6 0V11')}</>),
  copy: (<><rect x="8.5" y="8.5" width="11" height="11.5" rx="2.5" />{P('M15.5 8.5V6.5A2.5 2.5 0 0 0 13 4H7A2.5 2.5 0 0 0 4.5 6.5v7A2.5 2.5 0 0 0 7 16h1.5')}</>),
  external: (<>{P('M13.5 5H19v5.5M19 5l-8 8')}{P('M17.5 14v3.5A2.5 2.5 0 0 1 15 20H6.5A2.5 2.5 0 0 1 4 17.5V9A2.5 2.5 0 0 1 6.5 6.5H10')}</>),
  list: P('M9 7h10.5M9 12h10.5M9 17h10.5M5 7h.01M5 12h.01M5 17h.01'),
  sprout: (<>{P('M12 20.5V11')}{P('M12 11c0-3.4-2.4-5.6-6.5-5.6 0 3.6 2.6 5.6 6.5 5.6ZM12 13.5c0-3 2.2-5 6-5 0 3.1-2.4 5-6 5Z')}</>),
  cloche: (<>{P('M4.5 16.5a7.5 7.5 0 0 1 15 0Z')}{P('M3 19h18M12 7.5V6M10.5 6h3')}{P('M16.8 4.6c.5-.6.3-1.2.8-1.8M19 6.2c.5-.6.3-1.2.8-1.8')}</>),
  coins: (<><ellipse cx="9" cy="7.5" rx="5" ry="2.5" />{P('M4 7.5v3c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-3')}{P('M10 15.5c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-3c0-1.4-2.2-2.5-5-2.5')}{P('M10 15.5v3c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-3')}{P('M4 10.5v3c0 1.2 1.6 2.2 3.9 2.4')}</>),
};

interface Props {
  name: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
  strokeWidth?: number;
  title?: string;
}

export function Icon({ name, size = 22, className, style, strokeWidth = 1.8, title }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
    >
      {title ? <title>{title}</title> : null}
      {ICONS[name]}
    </svg>
  );
}
