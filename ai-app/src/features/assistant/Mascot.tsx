/* ───────── M31 · Yemek Asistanı maskotu ─────────
 * Aşçı şapkalı, yeşil önlüklü, elinde kontrol listesi olan krem renkli "not defteri" karakteri.
 * Elle yazılmış SVG'dir (görsel dosyası, üretilmiş görsel ya da ek bağımlılık yok); NEYSEK logosundan bağımsızdır
 * ve yalnız Yemek Asistanı ekranında kullanılır.
 *
 * Durumlar GERÇEK uygulama durumundan türetilir (Assistant.tsx → mascotState); sahte bekleme süresi yoktur.
 * Hareket: CSS animasyonu. Ekran dışındayken ve sekme gizliyken duraklar; "hareketi azalt" tercihinde kapalıdır. */
import { useEffect, useRef, useState } from 'react';

export type MascotState =
  | 'wave' // karşılama: el sallar
  | 'idle' // bekleme: göz kırpar, hafif salınır
  | 'curious' // kullanıcı yazarken: meraklı, dikkatli
  | 'think' // öneriler hazırlanırken (istek sürerken)
  | 'happy' // uygun öneri bulundu
  | 'thoughtful' // bütçeye uygun seçenek bulunamadı (yargılamayan)
  | 'careful' // alerjen bilgisi belirsiz
  | 'confirm' // yemek plana eklendi (kısa onay)
  | 'error'; // bağlantı hatası (sakin)

const LABEL: Record<MascotState, string> = {
  wave: 'Asistan seni selamlıyor',
  idle: 'Asistan hazır',
  curious: 'Asistan yazdıklarını dinliyor',
  think: 'Asistan önerileri hazırlıyor',
  happy: 'Asistan uygun öneriler buldu',
  thoughtful: 'Asistan bütçene uygun seçenek bulamadı',
  careful: 'Asistan alerjen bilgisinin belirsiz olduğunu belirtiyor',
  confirm: 'Yemek planına eklendi',
  error: 'Asistan şu anda bağlanamıyor',
};

/**
 * @param decorative Süsleme olarak kullanım (ör. ana sayfa afişi / asistan kartı): ekran okuyucuya okunmaz, test kimliği taşımaz
 *                   ve ölçüsünü bulunduğu yerin CSS'inden alır (satır içi genişlik/yükseklik yazılmaz). Çizim ve renkler aynıdır.
 */
export function Mascot({ state, size = 104, className = '', decorative = false }: { state: MascotState; size?: number; className?: string; decorative?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  // Ekran dışında ya da sekme gizliyken animasyonlar durur (pil/işlemci)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let visible = true;
    const sync = () => setPaused(!visible || document.hidden);
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => ((visible = es.some((e) => e.isIntersecting)), sync()), { threshold: 0.05 }) : null;
    io?.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={'mascot' + (paused ? ' is-paused' : '') + (className ? ' ' + className : '')}
      data-state={state}
      {...(decorative ? { 'aria-hidden': true } : { 'data-testid': 'asistan-maskot', role: 'img', 'aria-label': LABEL[state], style: { width: size, height: size * 1.12 } })}
    >
      <svg viewBox="0 0 200 224" width="100%" height="100%" aria-hidden focusable="false">
        <defs>
          <linearGradient id="mcBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFBF1" />
            <stop offset="1" stopColor="#F1E4C8" />
          </linearGradient>
          <linearGradient id="mcHat" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="1" stopColor="#EFE8D8" />
          </linearGradient>
          <linearGradient id="mcApron" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2F8A6F" />
            <stop offset="1" stopColor="#1B5E4C" />
          </linearGradient>
          <linearGradient id="mcOrange" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F7B55A" />
            <stop offset="1" stopColor="#E48A28" />
          </linearGradient>
          <linearGradient id="mcLeaf" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8FD06A" />
            <stop offset="1" stopColor="#2E8A45" />
          </linearGradient>
          <radialGradient id="mcEye" cx=".4" cy=".35" r=".8">
            <stop offset="0" stopColor="#2F7D63" />
            <stop offset="1" stopColor="#0C3B2E" />
          </radialGradient>
        </defs>

        <ellipse className="mc-shadow" cx="100" cy="214" rx="52" ry="7" fill="#073D30" fillOpacity=".22" />

        <g className="mc-all">
          {/* Sol kol + kontrol listesi */}
          <g className="mc-clip">
            <rect x="14" y="118" width="46" height="60" rx="7" fill="#C98A3E" />
            <rect x="19" y="124" width="36" height="49" rx="4" fill="#FFFBF1" />
            <rect x="28" y="113" width="18" height="10" rx="4" fill="#8A5A22" />
            <g className="mc-ticks" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.2">
              <path d="M24 134l3 3 5-6" stroke="#2F8A6F" />
              <path d="M24 148l3 3 5-6" stroke="#2F8A6F" />
              <path className="mc-tick3" d="M24 162l3 3 5-6" stroke="#2F8A6F" />
              <path d="M37 135h13M37 149h13M37 163h10" stroke="#E7C592" />
            </g>
            <ellipse cx="56" cy="150" rx="11" ry="10" fill="url(#mcBody)" stroke="#D9C59B" strokeWidth="1.5" />
          </g>

          {/* Gövde: spiralli not defteri */}
          <g className="mc-body">
            <rect x="46" y="84" width="112" height="118" rx="26" fill="url(#mcBody)" stroke="#DCC9A0" strokeWidth="2" />
            {/* Önlük */}
            <path d="M62 150h80v34c0 10-8 18-18 18H80c-10 0-18-8-18-18Z" fill="url(#mcApron)" />
            <path d="M62 150c10 6 70 6 80 0" fill="none" stroke="#3FA283" strokeWidth="2" strokeOpacity=".7" />
            <rect x="84" y="164" width="36" height="28" rx="8" fill="url(#mcOrange)" />
            <g fill="none" stroke="#FFF6E2" strokeWidth="2.6" strokeLinecap="round">
              <path d="M95 170v6c0 2.5 3 2.5 3 0v-6M96.5 178v9" />
              <path d="M108 170c-3 1-3 7 0 8v9" />
            </g>
            {/* Yüz */}
            <g className="mc-face">
              <ellipse className="mc-cheek" cx="70" cy="132" rx="9" ry="6" fill="#F6A98C" fillOpacity=".7" />
              <ellipse className="mc-cheek" cx="134" cy="132" rx="9" ry="6" fill="#F6A98C" fillOpacity=".7" />
              <g className="mc-brows" fill="none" stroke="#5B4A2A" strokeWidth="3.4" strokeLinecap="round">
                <path className="mc-brow mc-brow--l" d="M70 100c5-4 11-4 16-1" />
                <path className="mc-brow mc-brow--r" d="M118 99c5-3 11-3 16 1" />
              </g>
              <g className="mc-eyes">
                <g className="mc-eye mc-eye--l">
                  <ellipse cx="80" cy="117" rx="10.5" ry="12.5" fill="url(#mcEye)" />
                  <circle className="mc-glint" cx="76.5" cy="112" r="3.6" fill="#fff" />
                  <circle cx="83.5" cy="121.5" r="1.7" fill="#fff" fillOpacity=".8" />
                </g>
                <g className="mc-eye mc-eye--r">
                  <ellipse cx="124" cy="117" rx="10.5" ry="12.5" fill="url(#mcEye)" />
                  <circle className="mc-glint" cx="120.5" cy="112" r="3.6" fill="#fff" />
                  <circle cx="127.5" cy="121.5" r="1.7" fill="#fff" fillOpacity=".8" />
                </g>
                {/* Mutlu gözler (yay) — yalnız happy/confirm durumunda görünür */}
                <g className="mc-eyes-smile" fill="none" stroke="#0C3B2E" strokeWidth="4.2" strokeLinecap="round">
                  <path d="M70 119c5-8 15-8 20 0" />
                  <path d="M114 119c5-8 15-8 20 0" />
                </g>
              </g>
              {/* Ağız çeşitleri: duruma göre biri görünür */}
              <g className="mc-mouths">
                <path className="mc-mouth mc-mouth--smile" d="M91 136c5 7 17 7 22 0" fill="none" stroke="#7A2E1E" strokeWidth="3.4" strokeLinecap="round" />
                <path className="mc-mouth mc-mouth--open" d="M90 134c2 12 22 12 24 0Z" fill="#8E2F22" />
                <path className="mc-mouth mc-mouth--open" d="M96 141c3 3 9 3 12 0" fill="none" stroke="#F58A7A" strokeWidth="3" strokeLinecap="round" />
                <ellipse className="mc-mouth mc-mouth--o" cx="102" cy="139" rx="5" ry="6" fill="#8E2F22" />
                <path className="mc-mouth mc-mouth--flat" d="M93 139c5-2 13-2 18 0" fill="none" stroke="#7A2E1E" strokeWidth="3.4" strokeLinecap="round" />
                <path className="mc-mouth mc-mouth--side" d="M94 139c5 3 11 2 15-3" fill="none" stroke="#7A2E1E" strokeWidth="3.4" strokeLinecap="round" />
              </g>
            </g>
            {/* Spiral halkalar */}
            <g fill="none" stroke="#1F6B55" strokeWidth="4" strokeLinecap="round">
              <path d="M70 90v-12M86 90v-12M102 90v-12M118 90v-12M134 90v-12" />
            </g>
          </g>

          {/* Şapka + yaprak */}
          <g className="mc-hat">
            <path className="mc-leaf" d="M52 74C30 70 20 52 22 38c18 0 32 10 34 30Z" fill="url(#mcLeaf)" />
            <path d="M26 42c10 8 18 18 26 30" fill="none" stroke="#E4F6D4" strokeOpacity=".6" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M62 62c-16-4-22-24-8-34 2-16 24-22 36-10 12-12 36-6 38 10 14 10 8 30-8 34Z" fill="url(#mcHat)" stroke="#DCD2BC" strokeWidth="2" />
            <rect x="60" y="58" width="84" height="20" rx="8" fill="url(#mcOrange)" />
            <path d="M78 30c2 8 2 16 0 24M102 24c0 10 0 20 0 30M126 30c-2 8-2 16 0 24" fill="none" stroke="#E4DAC4" strokeWidth="2" strokeLinecap="round" />
          </g>

          {/* Sağ kol: çenede (düşünme) ya da havada (selam/onay) */}
          <g className="mc-arm">
            <path d="M150 150c14 2 22-8 20-22" fill="none" stroke="url(#mcBody)" strokeWidth="15" strokeLinecap="round" />
            <path d="M150 150c14 2 22-8 20-22" fill="none" stroke="#DCC9A0" strokeWidth="1.5" strokeLinecap="round" strokeOpacity=".0" />
            <circle className="mc-hand" cx="170" cy="126" r="11" fill="url(#mcBody)" stroke="#DCC9A0" strokeWidth="1.5" />
            <path className="mc-thumb" d="M170 116v-9" stroke="url(#mcBody)" strokeWidth="8" strokeLinecap="round" />
          </g>

          {/* Durum işaretleri */}
          <g className="mc-fx mc-fx--spark" fill="none" stroke="#F0962E" strokeWidth="4" strokeLinecap="round">
            <path d="M168 62l8-10M180 76l12-4M158 52l2-12" />
          </g>
          <g className="mc-fx mc-fx--dots" fill="#F0962E">
            <circle className="mc-dot mc-dot--1" cx="160" cy="70" r="4" />
            <circle className="mc-dot mc-dot--2" cx="174" cy="58" r="5" />
            <circle className="mc-dot mc-dot--3" cx="190" cy="44" r="6" />
          </g>
          <g className="mc-fx mc-fx--warn">
            <path d="M176 36l16 28h-32Z" fill="url(#mcOrange)" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M176 46v9" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
            <circle cx="176" cy="60" r="1.9" fill="#fff" />
          </g>
          <g className="mc-fx mc-fx--check">
            <circle cx="176" cy="50" r="15" fill="#2F8A6F" stroke="#fff" strokeWidth="2.4" />
            <path d="M169 50l5 5 9-10" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <g className="mc-fx mc-fx--offline" fill="none" stroke="#7C8B99" strokeWidth="3.6" strokeLinecap="round">
            <path d="M162 56c8-8 20-8 28 0M168 64c5-5 11-5 16 0M176 72h.1M160 40l32 36" />
          </g>
        </g>
      </svg>
    </div>
  );
}
