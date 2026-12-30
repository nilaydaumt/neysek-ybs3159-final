/**
 * Veri modu. Varsayılan GERÇEK mod: yalnız doğrulanmış işletme/menü verisi.
 * Demo (örnek/uydurma) veri yalnız açıkça seçilen geliştirici test/sunum modunda kullanılır.
 *
 * `globalThis.__NEYSEK_DEMO__` bir DERLEME SABİTİDİR: build-share.mjs ve vite.config.ts bu ifadeyi true/false ile
 * değiştirir. Üretim derlemesinde false olduğu için demo restoranları, menüleri ve örnek yorumlar pakete HİÇ girmez
 * (ölü kod olarak atılır). Testlerde tests/register-assets.mjs true yapar.
 */
declare global {
  // eslint-disable-next-line no-var
  var __NEYSEK_DEMO__: boolean | undefined;
  // eslint-disable-next-line no-var
  var __NEYSEK_PRESENTATION__: boolean | undefined;
}
export const IS_DEMO: boolean = globalThis.__NEYSEK_DEMO__ === true;

/**
 * SUNUM MODU (Aşama 6.2): üniversite sunumu için AYRI derleme (npm run build:sunum → dist-sunum/).
 * Gerçek moddaki arayüz aynen kullanılır. İşletmeler, menüler ve fiyatlar GERÇEKTİR (doğrulanmış katalog); puan ve yorumlar
 * SİMÜLASYON verisidir (fixtures/sunum) ve arayüzde öyle etiketlenir.
 * Sunucuya bağlanmaz, hesap ve yazma işlemleri kapalıdır, ekranda "Sunum Modu — Örnek Veriler" ibaresi görünür.
 * Normal derlemelerde false: örnek veri pakete girmez (scripts/check-demo-free.mjs denetler).
 */
export const IS_PRESENTATION: boolean = globalThis.__NEYSEK_PRESENTATION__ === true;
