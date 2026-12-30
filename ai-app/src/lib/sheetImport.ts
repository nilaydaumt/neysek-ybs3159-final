/**
 * Toplu aktarım dosyası okuyucu (Aşama 6.3): CSV ve Excel (.xlsx) → satır nesneleri.
 * Yeni bağımlılık yoktur: .xlsx bir ZIP arşividir; tarayıcının (ve Node 18+'ın) yerleşik DecompressionStream'i ile açılır,
 * ilk çalışma sayfası ve paylaşılan metinler basit XML okumasıyla alınır. Formül sonucu (önbellekteki değer) kullanılır.
 *
 * Beklenen başlıklar (Türkçe ya da İngilizce, büyük/küçük harf fark etmez):
 *   kategori | ürün (ürün adı, ad) | açıklama | fiyat | aktif
 */
import type { RawRow } from './menuImport';

export const TEMPLATE_CSV = 'kategori;ürün;açıklama;fiyat;aktif\nÇorbalar;Mercimek Çorbası;;45,00;evet\n';
const MAX_BYTES = 2_000_000;

const HEADER: Record<string, keyof RawRow> = {
  kategori: 'category', category: 'category',
  ürün: 'name', 'ürün adı': 'name', urun: 'name', 'urun adi': 'name', ad: 'name', name: 'name', yemek: 'name',
  açıklama: 'description', aciklama: 'description', description: 'description',
  fiyat: 'price', 'fiyat (tl)': 'price', 'fiyat tl': 'price', price: 'price',
  aktif: 'active', durum: 'active', active: 'active',
};
const norm = (s: string) => s.replace(/^﻿/, '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();

/** Başlık satırı + veri satırları → RawRow[]; zorunlu sütun yoksa hata */
export function rowsFromTable(table: string[][]): RawRow[] {
  const nonEmpty = table.filter((r) => r.some((c) => c.trim() !== ''));
  if (!nonEmpty.length) throw new Error('Dosya boş.');
  const map = nonEmpty[0].map((h) => HEADER[norm(h)]);
  for (const need of ['category', 'name', 'price'] as const)
    if (!map.includes(need)) throw new Error('Başlık satırında "kategori", "ürün" ve "fiyat" sütunları olmalı.');
  return nonEmpty.slice(1).map((r) => {
    const o: RawRow = {};
    map.forEach((k, i) => {
      if (k && o[k] === undefined) o[k] = (r[i] ?? '').trim();
    });
    return o;
  });
}

/** CSV: ayırıcı ; , ya da sekme (ilk satırdan sezilir); tırnaklı alanlar ve "" kaçışı desteklenir */
export function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? '';
  const sep = [';', '\t', ','].map((s) => [s, first.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const out: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === sep) row.push(cell), (cell = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell), out.push(row), (row = []), (cell = '');
    } else cell += c;
  }
  if (cell !== '' || row.length) row.push(cell), out.push(row);
  return out;
}

/* ───────── XLSX (ZIP + XML) ───────── */
async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const buf = await new Response(new Blob([data as BlobPart]).stream().pipeThrough(ds)).arrayBuffer();
  return new Uint8Array(buf);
}
/** ZIP merkezi dizininden dosyaları okur (yalnız saklı ve deflate) */
async function unzip(b: Uint8Array, want: (name: string) => boolean): Promise<Map<string, string>> {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65_557); i--) if (dv.getUint32(i, true) === 0x06054b50) (eocd = i), (i = -1);
  if (eocd < 0) throw new Error('Excel dosyası okunamadı (bozuk ya da .xlsx değil).');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const files = new Map<string, string>();
  const dec = new TextDecoder();
  for (let n = 0; n < count && p + 46 <= b.length; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Excel dosyası okunamadı.');
    const method = dv.getUint16(p + 10, true);
    const size = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extra = dv.getUint16(p + 30, true);
    const comment = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nameLen));
    if (want(name)) {
      const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
      const raw = b.subarray(start, start + size);
      if (method === 0) files.set(name, dec.decode(raw));
      else if (method === 8) files.set(name, dec.decode(await inflate(raw)));
      else throw new Error('Excel dosyası desteklenmeyen biçimde sıkıştırılmış.');
    }
    p += 46 + nameLen + extra + comment;
  }
  return files;
}
const xmlText = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&amp;/g, '&');
const colIndex = (ref: string) => [...(/^[A-Z]+/.exec(ref)?.[0] ?? 'A')].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;

export async function parseXlsx(bytes: Uint8Array): Promise<string[][]> {
  const files = await unzip(bytes, (n) => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(n) || n === 'xl/workbook.xml');
  const sheetName = [...files.keys()].filter((n) => n.startsWith('xl/worksheets/')).sort()[0];
  if (!sheetName) throw new Error('Excel dosyasında çalışma sayfası bulunamadı.');
  const shared = [...(files.get('xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    xmlText([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')),
  );
  const rows: string[][] = [];
  for (const r of (files.get(sheetName) ?? '').matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const c of r[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1];
      const ref = /r="([A-Z]+\d+)"/.exec(attrs)?.[1] ?? '';
      const type = /t="([a-zA-Z]+)"/.exec(attrs)?.[1];
      const body = c[2] ?? '';
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let val = '';
      if (type === 's' && v !== undefined) val = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') val = xmlText([...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join(''));
      else if (type === 'b') val = v === '1' ? 'evet' : 'hayır';
      else if (v !== undefined) val = xmlText(v);
      row[ref ? colIndex(ref) : row.length] = val;
    }
    rows.push(Array.from(row, (x) => x ?? ''));
  }
  return rows;
}

/** Dosya adı ve baytlara göre okur; boyut ve tür denetimi yapar */
export async function readSheet(name: string, bytes: Uint8Array): Promise<RawRow[]> {
  if (bytes.length > MAX_BYTES) throw new Error('Dosya en fazla 2 MB olabilir.');
  const lower = name.toLowerCase();
  if (lower.endsWith('.xlsx')) return rowsFromTable(await parseXlsx(bytes));
  if (lower.endsWith('.csv') || lower.endsWith('.txt')) return rowsFromTable(parseCsv(new TextDecoder().decode(bytes)));
  if (lower.endsWith('.xls')) throw new Error('Eski .xls biçimi desteklenmiyor; dosyayı Excel\'de .xlsx ya da CSV olarak kaydet.');
  throw new Error('Yalnız .csv ve .xlsx dosyaları kabul edilir.');
}
