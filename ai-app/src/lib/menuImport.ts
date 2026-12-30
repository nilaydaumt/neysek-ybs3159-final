/**
 * Toplu menü aktarımı — SAF doğrulama ve karşılaştırma (Aşama 6.3). İçe aktarma yoktur: sunucu da aynı dosyayı kullanır.
 * Dosya (CSV/XLSX) tarayıcıda satırlara çevrilir; sunucu satırları YENİDEN doğrular, önizleme ve uygulama aynı kuralla yapılır.
 */
export interface RawRow {
  category?: unknown;
  name?: unknown;
  description?: unknown;
  price?: unknown;
  active?: unknown;
}
export interface CleanRow {
  line: number;
  category: string;
  name: string;
  description: string | null;
  priceKurus: number;
  active: boolean;
}
export interface RowIssue {
  line: number;
  errors: string[];
}
export interface ExistingDish {
  name: string;
  category: string | null;
  description: string | null;
  priceKurus: number | null;
  active: boolean;
}
export type RowAction = 'new' | 'price' | 'update' | 'same';
export interface PreviewRow extends CleanRow {
  action: RowAction;
  oldPriceKurus: number | null;
}

export const MAX_IMPORT_ROWS = 1000;
const CTRL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/;
const MARKUP = /<\s*[A-Za-z/!?]/;

/** Karşılaştırma anahtarı: büyük/küçük harf, Türkçe İ/ı ve fazla boşluk farkı yok sayılır */
export const nameKey = (s: string) => s.toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();

const text = (v: unknown) => (typeof v === 'number' ? String(v) : typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim();

/** "125", "125,50", "125.50", "1.250,00 ₺", "₺89" → kuruş. Geçersizse null. */
export function parsePriceTL(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? Math.round(v * 100) : null;
  let s = text(v).replace(/₺|tl|try/gi, '').replace(/\s/g, '');
  if (!s) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); // 1.250,00
  else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.'); // 125,50
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, ''); // 1,250.00
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const k = Math.round(Number(s) * 100);
  return k > 0 ? k : null;
}

function parseActive(v: unknown): boolean | null {
  const s = text(v).toLocaleLowerCase('tr');
  if (!s) return true;
  if (['1', 'evet', 'aktif', 'true', 'var', 'e'].includes(s)) return true;
  if (['0', 'hayır', 'hayir', 'pasif', 'false', 'yok', 'h'].includes(s)) return false;
  return null;
}

/** Satırları doğrular. Dosya içinde aynı ürün iki kez geçerse ikincisi hata olur (hangisinin geçerli olduğu belirsiz). */
export function validateRows(raw: RawRow[]): { rows: CleanRow[]; issues: RowIssue[] } {
  const rows: CleanRow[] = [];
  const issues: RowIssue[] = [];
  const seen = new Map<string, number>();
  if (raw.length > MAX_IMPORT_ROWS) return { rows: [], issues: [{ line: 0, errors: [`En fazla ${MAX_IMPORT_ROWS} satır aktarılabilir.`] }] };
  raw.forEach((r, i) => {
    const line = i + 2; // 1. satır başlık
    const errors: string[] = [];
    const category = text(r.category);
    const name = text(r.name);
    const descRaw = text(r.description);
    const price = parsePriceTL(r.price);
    const active = parseActive(r.active);
    if (!category || category.length > 80) errors.push('Kategori 1–80 karakter olmalı.');
    if (!name || name.length > 120) errors.push('Ürün adı 1–120 karakter olmalı.');
    if (descRaw.length > 500) errors.push('Açıklama en fazla 500 karakter olabilir.');
    for (const [label, v] of [['Kategori', category], ['Ürün adı', name], ['Açıklama', descRaw]] as const)
      if (MARKUP.test(v) || CTRL.test(v)) errors.push(`${label} HTML, kod ya da görünmez karakter içeremez.`);
    if (price === null) errors.push('Fiyat geçersiz (örnek: 125 ya da 125,50).');
    else if (price > 10_000_000) errors.push('Fiyat 100.000 ₺ üstünde olamaz.');
    if (active === null) errors.push('"Aktif" sütunu evet/hayır olmalı.');
    const key = nameKey(name);
    if (name && seen.has(key)) errors.push(`Aynı ürün dosyada tekrar ediyor (${seen.get(key)}. satır).`);
    if (name && !seen.has(key)) seen.set(key, line);
    if (errors.length) issues.push({ line, errors });
    else rows.push({ line, category, name, description: descRaw || null, priceKurus: price!, active: active! });
  });
  return { rows, issues };
}

/** Mevcut menüyle karşılaştırma: yeni ürün, fiyat değişikliği, bilgi güncellemesi ya da değişiklik yok */
export function previewRows(rows: CleanRow[], existing: ExistingDish[]): PreviewRow[] {
  const byName = new Map(existing.map((d) => [nameKey(d.name), d]));
  return rows.map((r) => {
    const old = byName.get(nameKey(r.name));
    if (!old) return { ...r, action: 'new', oldPriceKurus: null };
    if (old.priceKurus !== r.priceKurus) return { ...r, action: 'price', oldPriceKurus: old.priceKurus };
    const changed = old.category !== r.category || old.active !== r.active || (r.description !== null && r.description !== old.description);
    return { ...r, action: changed ? 'update' : 'same', oldPriceKurus: old.priceKurus };
  });
}

/** Önizleme ile uygulama arasında veri değişmediğini doğrulamak için kararlı özet (kriptografik değil; bütünlük kontrolü) */
export function rowsDigest(rows: CleanRow[]): string {
  const s = JSON.stringify(rows.map((r) => [r.category, r.name, r.description, r.priceKurus, r.active]));
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0') + s.length.toString(16);
}
