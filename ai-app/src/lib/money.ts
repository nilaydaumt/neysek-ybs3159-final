/**
 * Para birimi yardımcıları.
 * Tüm tutarlar uygulama içinde KURUŞ cinsinden tam sayı olarak tutulur.
 * Böylece 87,50 ₺ gibi tutarlarda kayan nokta hatası oluşmaz.
 */
export type Kurus = number;

export const TL = (lira: number): Kurus => Math.round(lira * 100);
export const toLira = (k: Kurus): number => k / 100;

const NNBSP = '\u00A0'; // rakam ile ₺ arasında bölünmez boşluk (prototiple aynı)

function groupThousands(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 123450 → "1.234,50 ₺", 30000 → "300 ₺" */
export function formatTL(k: Kurus, opts: { sign?: boolean; symbol?: boolean } = {}): string {
  const { sign = false, symbol = true } = opts;
  const neg = k < 0;
  const abs = Math.abs(Math.round(k));
  const lira = Math.floor(abs / 100);
  const kurus = abs % 100;
  let s = groupThousands(String(lira));
  if (kurus !== 0) s += ',' + String(kurus).padStart(2, '0');
  const prefix = neg ? '−' : sign && k > 0 ? '+' : '';
  return prefix + s + (symbol ? NNBSP + '₺' : '');
}

/**
 * Kullanıcı girişini kuruşa çevirir. "87,50", "87.50", "1.250", "1.250,75", "150 TL" desteklenir.
 * Geçersiz girişte null döner. Negatif değerler null döner (reddedilir).
 */
export function parseTL(input: string): Kurus | null {
  if (typeof input !== 'string') return null;
  let s = input.trim().replace(/\s+/g, '').replace(/₺|tl|TL|Tl/g, '');
  if (s === '' || s.startsWith('-') || s.startsWith('−')) return null;
  if (!/^[\d.,]+$/.test(s)) return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    // Hangisi sonda ise ondalık ayırıcıdır
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (lastComma >= 0) {
    const parts = s.split(',');
    if (parts.length > 2) return null;
    s = parts[0] + '.' + parts[1];
  } else if (lastDot >= 0) {
    const parts = s.split('.');
    // "1.250" → binlik ayırıcı; "87.5" / "87.50" → ondalık
    const last = parts[parts.length - 1];
    if (parts.length > 2 || (last.length === 3 && parts.length === 2 && parts[0].length <= 3 && parts[0] !== '0')) {
      if (!parts.slice(1).every((p) => p.length === 3)) return null;
      s = parts.join('');
    }
  }
  const [intPart, decPart = ''] = s.split('.');
  if (intPart === '' && decPart === '') return null;
  if (decPart.length > 2) return null;
  const value = Number(intPart || '0') * 100 + Number((decPart + '00').slice(0, 2));
  if (!Number.isFinite(value)) return null;
  return value;
}

/** En yakın 5 ₺'ye yuvarlar (kuruş cinsinden). */
export const round5 = (k: Kurus): Kurus => Math.round(k / 500) * 500;
export const floorLira = (k: Kurus): Kurus => Math.floor(k / 100) * 100;

/** Tek bir harcama ya da günlük bütçe için üst sınır (yazım hatalarını yakalar): 100.000 ₺ */
export const MAX_AMOUNT: Kurus = TL(100_000);

/** Büyük rakamlar için hane sayısı kademesi (CSS data-len; hiçbir hane kırpılmaz). */
export function digitLen(text: string, max = 6): string {
  const n = text.replace(/\D/g, '').length;
  return n > max ? 'x' : String(n);
}
