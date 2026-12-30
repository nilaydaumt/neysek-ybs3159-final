/**
 * Maliyet hesapları — kesin ve belirsiz tutarlar AYRI tutulur.
 *
 * - `dishCost`: menüde yazan, kesin tutar (+ yalnız "ürün başına" olduğu kaynakta açıkça yazan ek ücret).
 * - `possibleFee`: uygulanma şekli belirsiz ek ücret (ör. Callia "Servis Ücreti 60 TL" — kişi/masa/sipariş belirtilmemiş).
 *   Kesin toplam ya da garantili en kötü durum olarak gösterilmez; ürün başına otomatik eklenmez. Bütçeye UYGUNLUK
 *   kararında temkinli bir varsayım (fiyat + bir kez ek ücret) kullanılır; arayüz bunun kesin olmadığını belirtir.
 * - Aynı işletmeden birden çok ürün seçildiğinde belirsiz ücret YALNIZ BİR KEZ sayılır (`orderTotal`).
 */
import type { Dish } from '../domain/types';
import type { Kurus } from './money';

type CostDish = Pick<Dish, 'price' | 'possibleFee'>;

/** Kesin tutar: menü fiyatı (+ kaynakta açıkça "ürün başına" yazan ücret) */
export const dishCost = (d: CostDish): Kurus => d.price + (d.possibleFee?.per === 'item' ? d.possibleFee.amount : 0);

/** Belirsiz ek ücret (ürün başına olduğu kesin olanlar hariç); yoksa 0 */
export const uncertainFee = (d: CostDish): Kurus => (d.possibleFee && d.possibleFee.per !== 'item' ? d.possibleFee.amount : 0);

/** Temkinli varsayım: kesin tutar + belirsiz ücret bir kez (garantili üst sınır DEĞİLDİR) */
export const worstCaseCost = (d: CostDish): Kurus => dishCost(d) + uncertainFee(d);

export type Fit = 'fits' | 'maybe' | 'over';
/** fits: en kötü durumda bile sığar · maybe: ek ücret alınırsa aşabilir · over: kesin tutar bile aşar */
export function fitStatus(d: CostDish, limit: Kurus): Fit {
  if (worstCaseCost(d) <= limit) return 'fits';
  return dishCost(d) <= limit ? 'maybe' : 'over';
}

export interface OrderLine {
  dish: Pick<Dish, 'price' | 'possibleFee' | 'restaurantId'>;
  qty?: number;
}
/** Sepet toplamı: kesin kısım + işletme başına BİR KEZ belirsiz ücret (tekrarlanmaz). */
export function orderTotal(lines: OrderLine[]): { certain: Kurus; uncertain: Kurus; max: Kurus } {
  let certain = 0;
  const fees = new Map<string, Kurus>();
  for (const { dish, qty = 1 } of lines) {
    certain += dishCost(dish) * qty;
    const f = uncertainFee(dish);
    if (f > 0) fees.set(dish.restaurantId, Math.max(fees.get(dish.restaurantId) ?? 0, f));
  }
  const uncertain = [...fees.values()].reduce((a, b) => a + b, 0);
  return { certain, uncertain, max: certain + uncertain };
}
