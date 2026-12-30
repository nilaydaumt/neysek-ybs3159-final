/**
 * Kimlik üretimi. Sunucuya giden kayıtlar (harcama, öğün planı) UUID kullanır: istemci kimliği üretir,
 * aynı kayıt iki kez gönderilirse sunucuda çoğalmaz.
 */
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const fmt = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Rastgele UUID v4 (crypto.getRandomValues; güvenli bağlam gerektirmez) */
export function newUuid(): string {
  const b = new Uint8Array(16);
  globalThis.crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return fmt(hex(b));
}

/**
 * Eski yerel kimliği (ör. "e_lx3…") DETERMİNİSTİK bir UUID'ye çevirir (sürüm 8 = özel biçim).
 * Aynı kayıt tekrar aktarılırsa aynı UUID üretilir → sunucuda çoğalmaz. Zaten UUID ise aynen döner.
 */
export function toUuid(id: string): string {
  if (UUID_RE.test(id)) return id;
  // 4 farklı tohumla FNV-1a (32 bit) → 128 bit. Güvenlik amaçlı değil; yalnız kararlı eşleme.
  let out = '';
  for (const seed of [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b]) {
    let h = seed >>> 0;
    for (let i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    out += h.toString(16).padStart(8, '0');
  }
  const b = out.split('');
  b[12] = '8';
  b[16] = ['8', '9', 'a', 'b'][parseInt(b[16], 16) & 3];
  return fmt(b.join(''));
}
