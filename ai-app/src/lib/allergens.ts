/**
 * Alerjen güvenliği kuralları (bütün sağlayıcılar ve ileride yapay zekâ asistanı için ortak).
 *  - Bilgi yoksa ya da liste boşsa "Bilinmiyor" gösterilir.
 *  - Hiçbir yemek "alerjen içermez / güvenli" olarak işaretlenmez; çapraz bulaşma her zaman mümkündür.
 *  - Kaynağın uyarı metni (disclaimer) her zaman gösterilir.
 */
import type { AvoidId } from '../domain/types';
import type { AllergenInfo } from '../data/providers/types';

/** Kaynak sözlüğü (Gustu/OSM/Supabase) → uygulamanın kaçınma kategorileri. Eşleşmeyenler kaynaktaki adıyla gösterilir. */
export const ALLERGEN_TO_AVOID: Record<string, AvoidId> = {
  gluten: 'gluten',
  milk: 'dairy',
  dairy: 'dairy',
  lactose: 'dairy',
  eggs: 'egg',
  egg: 'egg',
  peanuts: 'nuts',
  tree_nuts: 'nuts',
  nuts: 'nuts',
  fish: 'seafood',
  shellfish: 'seafood',
  crustaceans: 'seafood',
  molluscs: 'seafood',
};

export const UNKNOWN_ALLERGENS: AllergenInfo = { status: 'unknown', items: [] };

export function allergensFromList(list: readonly string[] | null | undefined, disclaimer?: string): AllergenInfo {
  return list && list.length > 0 ? { status: 'listed', items: [...list], disclaimer } : { ...UNKNOWN_ALLERGENS, disclaimer };
}

/** Arayüz metni. "Yok" ya da "güvenli" hiçbir zaman üretilmez. */
export function allergenText(info: AllergenInfo): string {
  return info.status === 'unknown' ? 'Alerjen bilgisi: Bilinmiyor' : `Bildirilen alerjenler: ${info.items.join(', ')}`;
}

/**
 * Bir kaçınma tercihine göre yemek gösterilebilir mi?
 *  'contains'  → kaynak bu alerjeni bildiriyor (öneriden çıkar)
 *  'unknown'   → bilgi yok (gösterilebilir ama "Bilinmiyor" uyarısıyla; asla "uygun" denmez)
 *  'not-listed'→ kaynak listelemiyor; yine de "içermez" anlamına gelmez
 */
export function avoidStatus(info: AllergenInfo, avoid: AvoidId): 'contains' | 'unknown' | 'not-listed' {
  if (info.status === 'unknown') return 'unknown';
  return info.items.some((a) => ALLERGEN_TO_AVOID[a] === avoid || a === avoid) ? 'contains' : 'not-listed';
}

/** İleride yapay zekâ asistanına (Gemini) verilecek değişmez kural. Asistan alerjen güvenliği garantisi veremez. */
export const AI_ALLERGEN_POLICY =
  'Alerjen bilgisi restoranın beyanıdır ve eksik olabilir. Bir yemeğin herhangi bir alerjeni içermediğini, ' +
  'alerjiye uygun ya da güvenli olduğunu ASLA söyleme. Bilgi yoksa "Bilinmiyor" de ve kullanıcıyı sipariş ' +
  'öncesinde personele danışmaya yönlendir. Çapraz bulaşma her zaman mümkündür.';
