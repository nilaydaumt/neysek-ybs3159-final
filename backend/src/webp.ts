/**
 * WebP doğrulama (Aşama 6.3): dosya imzası, RIFF boyutu ve gerçek görsel boyutları baytlardan okunur.
 * Uzantıya ya da istemcinin bildirdiği türe güvenilmez.
 */
export interface WebpInfo {
  width: number;
  height: number;
  bytes: number;
}
const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));
const u24 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

export function webpInfo(b: Uint8Array): WebpInfo | null {
  if (b.length < 30 || ascii(b, 0, 4) !== 'RIFF' || ascii(b, 8, 4) !== 'WEBP') return null;
  if (u32(b, 4) + 8 !== b.length) return null; // eksik/fazla veri
  const chunk = ascii(b, 12, 4);
  let width = 0;
  let height = 0;
  if (chunk === 'VP8X') {
    width = 1 + u24(b, 24);
    height = 1 + u24(b, 27);
  } else if (chunk === 'VP8 ') {
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    width = (b[26] | (b[27] << 8)) & 0x3fff;
    height = (b[28] | (b[29] << 8)) & 0x3fff;
  } else if (chunk === 'VP8L') {
    if (b[20] !== 0x2f) return null;
    const bits = u32(b, 21);
    width = (bits & 0x3fff) + 1;
    height = ((bits >> 14) & 0x3fff) + 1;
  } else return null;
  if (!width || !height) return null;
  return { width, height, bytes: b.length };
}
