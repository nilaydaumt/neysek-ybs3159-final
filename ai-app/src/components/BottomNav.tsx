import { navigate } from '../state/router';
import { Icon, type IconName } from './Icon';
import { MascotIcon } from './MascotIcon';

/* M34: Yemek Asistanı sekmesi hazır "parıltı" ikonu yerine maskotun sadeleştirilmiş yüzünü kullanır
 * (pasif: tek renk çizgisel, diğer sekmelerle aynı ton · etkin: marka renkleriyle dolu). */
const TABS: { to: string; label: string; icon: IconName | 'mascot'; match: string[] }[] = [
  { to: '/home', label: 'Ana Sayfa', icon: 'home', match: ['/home', '/weekly'] },
  { to: '/discover', label: 'Keşfet', icon: 'compass', match: ['/discover', '/restaurant'] },
  { to: '/plan', label: 'Planım', icon: 'calendar', match: ['/plan'] },
  // 25.12.2026 (kullanıcı kararı): sekme adı "Yemek Asistanı" → "Yemek AI" — kısa ad dar ekranda tek satırda, dengeli durur
  { to: '/assistant', label: 'Yemek AI', icon: 'mascot', match: ['/assistant'] },
  { to: '/profile', label: 'Profil', icon: 'user', match: ['/profile', '/library', '/settings'] },
];

export function BottomNav({ path }: { path: string }) {
  return (
    <nav className="bottom-nav" aria-label="Ana gezinme">
      {TABS.map((t) => {
        const active = t.match.some((m) => path === m || path.startsWith(m + '/'));
        return (
          <button
            key={t.to}
            className={'bottom-nav__item' + (active ? ' is-active' : '')}
            aria-current={active ? 'page' : undefined}
            onClick={() => navigate(t.to, { replace: active })}
          >
            <span className="bottom-nav__icon">
              {t.icon === 'mascot' ? <MascotIcon size={26} tone={active ? 'color' : 'mono'} /> : <Icon name={t.icon} size={22} strokeWidth={active ? 2 : 1.8} />}
            </span>
            <span className="bottom-nav__label">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
