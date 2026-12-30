/**
 * Öğün görseli seçimi (Ana sayfa "Sıradaki öğünün" ve Planım öğün kartları için ortak):
 *   1) Kullanıcı o öğün için belirli bir yemek seçtiyse (harcamada dishId) → o yemeğin görseli
 *   2) Yoksa öğün türüne uygun temsili görsel (registry.mealImageKey)
 *   3) Uygun görsel yoksa null → marka ikonu (rezerv, "Diğer")
 * Önerilerin ilk kartının görseli KULLANILMAZ.
 */
import type { Expense, Meal } from '../domain/types';
import { hasImage, mealImageKey } from '../data/images/registry';

export function mealPhotoKey(meal: Pick<Meal, 'id' | 'kind'> | undefined, dayExpenses: readonly Expense[]): string | null {
  if (!meal) return null;
  let pick: Expense | undefined;
  for (const x of dayExpenses) {
    if (x.mealId === meal.id && x.dishId && hasImage(x.dishId) && (!pick || (x.createdAt || 0) >= (pick.createdAt || 0))) pick = x;
  }
  const k = pick?.dishId ?? mealImageKey(meal.kind);
  return k && hasImage(k) ? k : null;
}
