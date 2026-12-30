/**
 * M49 · Sepet = Planım'ın hızlı görünümü. Sepetin KENDİ verisi yoktur: bugünün "planlandı" durumundaki
 * plan kalemlerinden türetilir. Böylece Planım ↔ sepet her zaman aynıdır ve aynı tutar iki kez sayılamaz.
 * Adet = aynı üründen plandaki kalem sayısı (artır → yeni plan kalemi, azalt → son eklenen kalem silinir).
 */
import type { MealItem } from '../../domain/types';
import type { Kurus } from '../../lib/money';

export const itemTotalOf = (i: Pick<MealItem, 'price' | 'addOn'>): Kurus => i.price + (i.addOn?.price ?? 0);

export interface CartLine {
  key: string;
  /** Bu satırı oluşturan plan kalemleri (eklenme sırasıyla) */
  items: MealItem[];
  name: string;
  qty: number;
  unit: Kurus;
  total: Kurus;
  estimated: boolean;
  delivery: boolean;
}
export interface CartGroup {
  /** Restoran kimliği; kimliği olmayan (elle/asistan) kalemlerde ad kullanılır */
  key: string;
  venueId: string | null;
  venueName: string;
  lines: CartLine[];
  count: number;
  subtotal: Kurus;
  estimated: boolean;
  delivery: boolean;
}
export interface Cart {
  groups: CartGroup[];
  count: number;
  total: Kurus;
  estimated: boolean;
  delivery: boolean;
}

/** Bugün için planlanmış ve henüz harcamaya dönüşmemiş kalemler */
export const cartItems = (items: readonly MealItem[] | undefined, today: string): MealItem[] =>
  (items ?? []).filter((i) => i.date === today && i.status === 'planned').sort((a, b) => a.createdAt - b.createdAt);

const lineKey = (i: MealItem) => [i.venueId ?? i.venueName, i.dishId ?? i.dishName, i.price, i.addOn ? `${i.addOn.name}:${i.addOn.price}` : '', i.estimated ? 'e' : '', i.priceKind ?? ''].join('|');

export function buildCart(items: readonly MealItem[] | undefined, today: string): Cart {
  const groups = new Map<string, CartGroup>();
  for (const i of cartItems(items, today)) {
    const gk = i.venueId ?? `ad:${i.venueName}`;
    let g = groups.get(gk);
    if (!g) groups.set(gk, (g = { key: gk, venueId: i.venueId, venueName: i.venueName, lines: [], count: 0, subtotal: 0, estimated: false, delivery: false }));
    const k = lineKey(i);
    let l = g.lines.find((x) => x.key === k);
    const unit = itemTotalOf(i);
    if (!l) g.lines.push((l = { key: k, items: [], name: i.addOn ? `${i.dishName} + ${i.addOn.name}` : i.dishName, qty: 0, unit, total: 0, estimated: !!i.estimated, delivery: i.priceKind === 'delivery' && !i.estimated }));
    l.items.push(i);
    l.qty += 1;
    l.total += unit;
    g.count += 1;
    g.subtotal += unit;
    g.estimated ||= l.estimated;
    g.delivery ||= l.delivery;
  }
  const list = [...groups.values()];
  return {
    groups: list,
    count: list.reduce((a, g) => a + g.count, 0),
    total: list.reduce((a, g) => a + g.subtotal, 0),
    estimated: list.some((g) => g.estimated),
    delivery: list.some((g) => g.delivery),
  };
}

/** "Sipariş listesini kopyala" metni: yalnız ürün adı ve adet (fiyat yok: platform fiyatı farklı olabilir) */
export function orderText(group: CartGroup): string {
  return [group.venueName, ...group.lines.map((l) => `${l.qty} × ${l.name}`)].join('\n');
}

/**
 * Gerçekte ödenen tutarı kalemlere paylaştırır (kalem tutarıyla orantılı; kuruş farkı son kaleme).
 * Toplam her zaman tam olarak `paid` eder; her kalem en az 1 kuruş alır (harcama 0 olamaz).
 */
export function splitPaid(items: readonly Pick<MealItem, 'id' | 'price' | 'addOn'>[], paid: Kurus): Map<string, Kurus> {
  const out = new Map<string, Kurus>();
  const n = items.length;
  if (!n || !(paid >= n)) return out;
  const base = items.reduce((a, i) => a + itemTotalOf(i), 0);
  let left = paid;
  items.forEach((i, idx) => {
    const rest = n - idx - 1;
    let share = idx === n - 1 ? left : base > 0 ? Math.round((paid * itemTotalOf(i)) / base) : Math.floor(paid / n);
    share = Math.max(1, Math.min(share, left - rest));
    out.set(i.id, share);
    left -= share;
  });
  return out;
}

/* ───────── Sipariş yönlendirmesi kaydı (cihazda) ───────── */

export interface PendingOrder {
  /** Yönlendirilen restoran grubunun anahtarı */
  groupKey: string;
  venueName: string;
  platformId: string;
  platformName: string;
  /** Yönlendirme anında sepetteki plan kalemleri */
  itemIds: string[];
  /** Harcama kimlikleri önceden üretilir: aynı kalem için ikinci harcama oluşamaz */
  expenseIds: Record<string, string>;
  date: string;
  at: number;
  /** Soru bir kez gösterildi mi? (her girişte tekrar sorulmaz) */
  asked: boolean;
}

/** Sorunun gösterilebileceği süre: aynı gün ve en çok 6 saat */
export const PENDING_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export function pendingAskable(p: PendingOrder | null, today: string, now: number): p is PendingOrder {
  return !!p && !p.asked && p.date === today && now - p.at >= 0 && now - p.at <= PENDING_MAX_AGE_MS;
}
