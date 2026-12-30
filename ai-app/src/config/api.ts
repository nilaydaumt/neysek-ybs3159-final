/**
 * NEYSEK sunucu adresinin belirlenmesi (Aşama 6.1).
 *
 * Öncelik sırası:
 *  1. Çalışma anı ayarı: globalThis.__NEYSEK_RUNTIME__.apiUrl. İleride EXE (Electron ön yükleme betiği) ya da PWA
 *     yapılandırma betiği bunu ayarlayabilir. Paketlemede adresin yeniden derleme gerekmeden verilmesi içindir.
 *  2. Derleme anı ayarı: VITE_NEYSEK_API_URL (kök dizindeki .env ya da komut satırı).
 *  3. Yerel geliştirme (npm run dev, import.meta.env.DEV): http://127.0.0.1:8787. Elle "set" gerekmez.
 *  4. Hiçbiri yoksa boş: uygulama sunucusuz MİSAFİR modunda çalışır. Paylaşım HTML'i (build:share) DEV olmadığı için
 *     adres verilmezse bu moddadır.
 *
 * Buraya yalnız KENDİ sunucumuzun adresi girer (gizli değildir). Supabase/Gemini adresi ya da anahtarı ASLA girmez.
 * Kabul edilen adres biçimi: http(s)://alan[:port], yol/sorgu/kimlik bilgisi içermez.
 */
export const DEV_API_DEFAULT = 'http://127.0.0.1:8787';

declare global {
  // eslint-disable-next-line no-var
  var __NEYSEK_RUNTIME__: { apiUrl?: string } | undefined;
}

const URL_RE = /^https?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?\/?$/;
const clean = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t && URL_RE.test(t) ? t.replace(/\/+$/, '') : null;
};

export function resolveApiBase(env: { VITE_NEYSEK_API_URL?: string; DEV?: boolean } | undefined, runtime = globalThis.__NEYSEK_RUNTIME__): string {
  return clean(runtime?.apiUrl) ?? clean(env?.VITE_NEYSEK_API_URL) ?? (env?.DEV === true ? DEV_API_DEFAULT : '');
}
