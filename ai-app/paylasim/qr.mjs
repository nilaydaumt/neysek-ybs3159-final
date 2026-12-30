/**
 * NEYSEK paylaşım — bağımsız QR kod üreticisi (dış paket yok; M54).
 * Bayt kipi, hata düzeltme düzeyi M, sürüm 1–9 (en çok 180 bayt; paylaşım adresi ~60 bayttır).
 * ISO/IEC 18004'e göre: veri kodlama → Reed–Solomon → yerleşim → 8 maskeden en düşük cezalı olan → biçim/sürüm bilgisi.
 * Çıktılar: modül matrisi, PNG (node:zlib) ve SVG.
 */
import { deflateSync } from 'node:zlib';

// Düzey M: [blok başına EC kod sözcüğü, [blok sayısı, blok veri kod sözcüğü]...]
const M = {
  1: [10, [1, 16]],
  2: [16, [1, 28]],
  3: [26, [1, 44]],
  4: [18, [2, 32]],
  5: [24, [2, 43]],
  6: [16, [4, 27]],
  7: [18, [4, 31]],
  8: [22, [2, 38], [2, 39]],
  9: [22, [3, 36], [2, 37]],
};
const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46] };

// GF(256), ilkel polinom 0x11d
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
function rsGenerator(n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) {
      next[j] ^= g[j];
      next[j + 1] ^= mul(g[j], EXP[i]);
    }
    g = next;
  }
  return g;
}
function rsRemainder(data, n) {
  const g = rsGenerator(n);
  const r = new Array(n).fill(0);
  for (const d of data) {
    const f = d ^ r.shift();
    r.push(0);
    for (let i = 0; i < n; i++) r[i] ^= mul(g[i + 1], f);
  }
  return r;
}

const dataCapacity = (v) => M[v].slice(1).reduce((a, [n, k]) => a + n * k, 0);

/** BCH: değeri (polyBits-1) bit sola kaydırıp üreteç polinomuna böler; değer + kalan döner */
function bch(value, poly, polyBits, totalBits) {
  let v = value << (polyBits - 1);
  for (let i = totalBits - 1; i >= polyBits - 1; i--) if ((v >> i) & 1) v ^= poly << (i - (polyBits - 1));
  return (value << (polyBits - 1)) | v;
}

/** Metni QR modül matrisine çevirir. Dönüş: { size, modules: boolean[][], version } */
export function qrMatrix(text) {
  const bytes = [...Buffer.from(String(text), 'utf8')];
  let version = 0;
  for (let v = 1; v <= 9; v++) {
    if (bytes.length + 2 <= dataCapacity(v)) {
      version = v;
      break;
    }
  }
  if (!version) throw new Error('QR için metin çok uzun (en çok 180 bayt).');
  const cap = dataCapacity(version);

  // 1) Veri bit dizisi: kip (0100) + uzunluk (8 bit) + baytlar + sonlandırıcı + dolgu
  const bits = [];
  const push = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, 8);
  for (const b of bytes) push(b, 8);
  push(0, Math.min(4, cap * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let i = 0; data.length < cap; i++) data.push(i % 2 ? 0x11 : 0xec);

  // 2) Bloklar ve hata düzeltme; serpiştirme
  const [ecLen, ...groups] = M[version];
  const blocks = [];
  let p = 0;
  for (const [n, k] of groups) {
    for (let i = 0; i < n; i++) {
      const d = data.slice(p, p + k);
      p += k;
      blocks.push({ d, e: rsRemainder(d, ecLen) });
    }
  }
  const stream = [];
  const maxK = Math.max(...blocks.map((b) => b.d.length));
  for (let i = 0; i < maxK; i++) for (const b of blocks) if (i < b.d.length) stream.push(b.d[i]);
  for (let i = 0; i < ecLen; i++) for (const b of blocks) stream.push(b.e[i]);

  // 3) Sabit desenler
  const size = 17 + 4 * version;
  const mod = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (r, c, v, isFn = true) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    mod[r][c] = !!v;
    if (isFn) fn[r][c] = true;
  };
  const finder = (r0, c0) => {
    for (let r = -1; r <= 7; r++)
      for (let c = -1; c <= 7; c++) {
        const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark = inside && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        set(r0 + r, c0 + c, dark);
      }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);
  for (let i = 8; i < size - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const al = ALIGN[version];
  for (const r of al)
    for (const c of al) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }
  set(size - 8, 8, true); // koyu modül
  // Biçim bilgisi alanlarını ayır
  for (let i = 0; i < 9; i++) {
    if (!fn[8][i]) set(8, i, false);
    if (!fn[i][8]) set(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    set(8, size - 1 - i, false);
    if (i < 7) set(size - 1 - i, 8, mod[size - 1 - i][8]);
  }
  // Sürüm bilgisi (7 ve üstü)
  if (version >= 7) {
    const info = bch(version, 0x1f25, 13, 18);
    for (let i = 0; i < 18; i++) {
      const bit = (info >> i) & 1;
      const a = Math.floor(i / 3);
      const b = (i % 3) + size - 11;
      set(a, b, bit);
      set(b, a, bit);
    }
  }

  // 4) Veri yerleşimi (zikzak, sağ alttan)
  const all = [];
  for (const cw of stream) for (let i = 7; i >= 0; i--) all.push((cw >> i) & 1);
  let k = 0;
  let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < size; i++) {
      const r = up ? size - 1 - i : i;
      for (const c of [col, col - 1]) {
        if (fn[r][c]) continue;
        mod[r][c] = k < all.length ? all[k] === 1 : false;
        k++;
      }
    }
    up = !up;
  }

  // 5) Maske seçimi
  const MASKS = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];
  const withFormat = (grid, mask) => {
    const info = bch((0b00 << 3) | mask, 0x537, 11, 15) ^ 0x5412; // düzey M = 00
    const bit = (i) => ((info >> i) & 1) === 1;
    // Sol üst çevresi
    for (let i = 0; i <= 5; i++) grid[8][i] = bit(14 - i);
    grid[8][7] = bit(8);
    grid[8][8] = bit(7);
    grid[7][8] = bit(6);
    for (let i = 0; i <= 5; i++) grid[5 - i][8] = bit(5 - i);
    // Sağ üst ve sol alt
    for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = bit(i);
    for (let i = 0; i < 7; i++) grid[size - 7 + i][8] = bit(8 + i);
    return grid;
  };
  const penalty = (g) => {
    let score = 0;
    const lines = [];
    for (let r = 0; r < size; r++) lines.push(g[r]);
    for (let c = 0; c < size; c++) lines.push(g.map((row) => row[c]));
    for (const line of lines) {
      let run = 1;
      for (let i = 1; i <= size; i++) {
        if (i < size && line[i] === line[i - 1]) run++;
        else {
          if (run >= 5) score += run - 2;
          run = 1;
        }
      }
      const s = line.map((x) => (x ? '1' : '0')).join('');
      for (let i = 0; i + 11 <= size; i++) {
        const w = s.slice(i, i + 11);
        if (w === '10111010000' || w === '00001011101') score += 40;
      }
    }
    for (let r = 0; r < size - 1; r++) for (let c = 0; c < size - 1; c++) if (g[r][c] === g[r][c + 1] && g[r][c] === g[r + 1][c] && g[r][c] === g[r + 1][c + 1]) score += 3;
    const dark = g.flat().filter(Boolean).length;
    score += Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
    return score;
  };
  let best = null;
  for (let m = 0; m < 8; m++) {
    const g = mod.map((row) => row.slice());
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (!fn[r][c] && MASKS[m](r, c)) g[r][c] = !g[r][c];
    withFormat(g, m);
    const s = penalty(g);
    if (!best || s < best.s) best = { s, g, m };
  }
  return { size, modules: best.g, version, mask: best.m };
}

// ── PNG ──
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** Siyah-beyaz PNG. scale: modül başına piksel · margin: sessiz bölge (modül) */
export function qrPng(text, { scale = 16, margin = 4 } = {}) {
  const { size, modules } = qrMatrix(text);
  const dim = (size + margin * 2) * scale;
  const rowLen = Math.ceil(dim / 8);
  const raw = Buffer.alloc((rowLen + 1) * dim, 0);
  for (let y = 0; y < dim; y++) {
    const off = y * (rowLen + 1);
    raw[off] = 0; // süzgeç yok
    const r = Math.floor(y / scale) - margin;
    for (let x = 0; x < dim; x++) {
      const c = Math.floor(x / scale) - margin;
      const dark = r >= 0 && c >= 0 && r < size && c < size && modules[r][c];
      if (!dark) raw[off + 1 + (x >> 3)] |= 0x80 >> (x & 7); // 1 = beyaz
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(dim, 0);
  ihdr.writeUInt32BE(dim, 4);
  ihdr[8] = 1; // bit derinliği
  ihdr[9] = 0; // gri tonlama
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** Ekranda keskin görünen SVG (QR ekranı için) */
export function qrSvg(text, { margin = 4, dark = '#10312a', light = '#ffffff' } = {}) {
  const { size, modules } = qrMatrix(text);
  const dim = size + margin * 2;
  let d = '';
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (modules[r][c]) d += `M${c + margin} ${r + margin}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges" role="img" aria-label="QR kod"><rect width="${dim}" height="${dim}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
}
