/**
 * Aşama 7.2.6 · Favoriler — saf yardımcılar (arayüzden bağımsız; testleri tests/favoriler.test.ts).
 *
 * Favoriler yalnız KİMLİK olarak saklanır (state.favorites: { restaurants: şube kimlikleri, dishes: ürün kimlikleri });
 * misafirde cihazda, hesapta mevcut eşitlemeyle sunucuda. Ad, fiyat ve görsel kaydedilmez: gösterilirken katalogdan
 * okunur, böylece fiyat değişince ya da işletme arşivlenince eski bilgi gösterilmez.
 */
import { isArchivedDishId, isArchivedVenue } from '../../../server/src/catalogArchive';

/** Ürün kimliği "<şube>__<ürün>" biçimindedir; şube kimliği buradan çıkar */
export const venueIdOfDish = (dishId: string): string => dishId.split('__')[0];

/** Tekrarsız ve boş olmayan kimlik listesi (bozuk/çift kayıt temizliği) */
export function uniqueIds(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  for (const x of list) if (typeof x === 'string' && x && !out.includes(x)) out.push(x);
  return out;
}

/** Arşivlenen şubeler (ve onların ürünleri) favori olarak GÖSTERİLMEZ; kayıt silinmez (arşiv geri alınırsa geri gelir) */
export const activeVenueFavs = (ids: readonly string[]): string[] => ids.filter((id) => !isArchivedVenue(id));
// M25: pasif ürünler de favori olarak gösterilmez ve sayılmaz; kayıt silinmez (ürün yeniden etkinleşirse geri gelir)
export const activeDishFavs = (ids: readonly string[]): string[] => ids.filter((id) => !isArchivedVenue(venueIdOfDish(id)) && !isArchivedDishId(id));

export function favoriteCounts(f: { restaurants: readonly string[]; dishes: readonly string[] }): { venues: number; dishes: number } {
  return { venues: activeVenueFavs(f.restaurants).length, dishes: activeDishFavs(f.dishes).length };
}
