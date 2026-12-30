/**
 * Aşama 7.2.6 · Favoriler — arayüz kancaları.
 *
 * Kök neden (7.2.4 bulgusu): Favorilerim ekranı favori kimliklerini yalnız BÜTÇE KATALOĞUNDA (fiyatlı menüsü olan
 * işletmeler) arıyordu; menüsü olmayan gerçek işletmeler ve katalog yüklenmeden önceki her kayıt listede görünmüyordu.
 * Burada her favori kendi kimliğiyle işletme/menü ucundan çözülür; bulunamayan (kaldırılmış) kayıt ayrıca bildirilir.
 */
import { useEffect, useState } from 'react';
import { api, ApiError } from '../../data/providers/api';
import type { Menu, MenuItem, Venue } from '../../data/providers/types';
import { useUI } from '../../components/ui';
import { useApp } from '../../state/store';
import { activeDishFavs, activeVenueFavs, venueIdOfDish } from './favorites';

export type FavVenue = { id: string; s: 'ok'; venue: Venue } | { id: string; s: 'loading' | 'missing' | 'error' };
export type FavDish = { id: string; s: 'ok'; item: MenuItem; venue: Venue | null; menu: Menu } | { id: string; s: 'loading' | 'missing' | 'error' };

// Oturum içi önbellek: aynı işletme/menü her açılışta yeniden istenmez. null = sunucuda yok (404).
const venueCache = new Map<string, Venue | null>();
const menuCache = new Map<string, Menu | null>();
const pending = new Map<string, Promise<void>>();
const once = (key: string, run: () => Promise<void>): Promise<void> => {
  let p = pending.get(key);
  if (!p) {
    p = run().finally(() => pending.delete(key));
    pending.set(key, p);
  }
  return p;
};
/** Testler ve hesap değişimi için */
export function clearFavoriteCache(): void {
  venueCache.clear();
  menuCache.clear();
}

const loadVenue = (id: string) =>
  once('v:' + id, async () => {
    try {
      venueCache.set(id, (await api.venue(id)).venue);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) venueCache.set(id, null);
      else throw e;
    }
  });
const loadMenu = (id: string) =>
  once('m:' + id, async () => {
    try {
      menuCache.set(id, (await api.menu(id)).menu);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) menuCache.set(id, null);
      else throw e;
    }
  });

/** Favori işletmeler ve yemekler, gösterime hazır (arşivlenenler hariç). `retry()` hata sonrası yeniden dener. */
export function useFavoriteItems(): { venues: FavVenue[]; dishes: FavDish[]; retry: () => void } {
  const { state } = useApp();
  const vIds = activeVenueFavs(state.favorites.restaurants);
  const dIds = activeDishFavs(state.favorites.dishes);
  const [, bump] = useState(0);
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const [attempt, setAttempt] = useState(0);
  const key = vIds.join('|') + '#' + dIds.join('|');

  useEffect(() => {
    let alive = true;
    const need = new Set<string>([...vIds, ...dIds.map(venueIdOfDish)]);
    const jobs: Promise<void>[] = [];
    const fail = new Set<string>();
    for (const id of need) {
      if (!venueCache.has(id)) jobs.push(loadVenue(id).catch(() => void fail.add(id)));
    }
    for (const id of new Set(dIds.map(venueIdOfDish))) {
      if (!menuCache.has(id)) jobs.push(loadMenu(id).catch(() => void fail.add(id)));
    }
    if (!jobs.length) return;
    void Promise.all(jobs).then(() => {
      if (!alive) return;
      setFailed(fail);
      bump((n) => n + 1);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const venues: FavVenue[] = vIds.map((id) => {
    const v = venueCache.get(id);
    if (v) return { id, s: 'ok', venue: v };
    return { id, s: v === null ? 'missing' : failed.has(id) ? 'error' : 'loading' };
  });
  const dishes: FavDish[] = dIds.map((id) => {
    const vid = venueIdOfDish(id);
    const menu = menuCache.get(vid);
    if (menu === undefined) return { id, s: failed.has(vid) ? 'error' : 'loading' };
    const item = menu?.items.find((x) => x.id === id);
    if (!menu || !item) return { id, s: 'missing' };
    return { id, s: 'ok', item, venue: venueCache.get(vid) ?? null, menu };
  });
  return { venues, dishes, retry: () => (setFailed(new Set()), setAttempt((n) => n + 1)) };
}

/**
 * Favori ekle/çıkar + geri bildirim. Kayıt yereldir ve anında tamamlanır; bildirim yalnız durum gerçekten değiştikten
 * sonra gösterilir. Çıkarma işleminde "Geri al" sunulur (yanlış dokunuşa karşı).
 */
export function useFavoriteToggle(): {
  isVenueFav: (id: string) => boolean;
  isDishFav: (id: string) => boolean;
  toggleVenue: (id: string, name: string) => void;
  toggleDish: (id: string, name: string) => void;
} {
  const { state, dispatch } = useApp();
  const { notify, toast } = useUI();
  const run = (kind: 'venue' | 'dish', id: string, name: string) => {
    const list = kind === 'venue' ? state.favorites.restaurants : state.favorites.dishes;
    const was = list.includes(id);
    const flip = () => dispatch(kind === 'venue' ? { type: 'TOGGLE_FAV_RESTAURANT', id } : { type: 'TOGGLE_FAV_DISH', id });
    flip();
    if (was) notify({ title: 'Favorilerden çıkarıldı', text: name, actions: [{ label: 'Geri al', onClick: flip }] });
    else toast(`Favorilere eklendi: ${name}`);
  };
  return {
    isVenueFav: (id) => state.favorites.restaurants.includes(id),
    isDishFav: (id) => state.favorites.dishes.includes(id),
    toggleVenue: (id, name) => run('venue', id, name),
    toggleDish: (id, name) => run('dish', id, name),
  };
}
