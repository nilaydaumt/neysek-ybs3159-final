#!/usr/bin/env node
/**
 * NEYSEK paylaşımını kapatır (M54) — NEYSEK_PAYLASIMI_KAPAT.bat bunu çalıştırır.
 * Yalnız paylas.mjs'in durum dosyasına yazdığı ve hâlâ bu paylaşıma ait olan süreçler kapatılır (bkz. surec.mjs).
 * Kapı numarasına ya da süreç adına göre toplu kapatma YAPILMAZ. Kullanıcı verisi, server/.env ve derleme silinmez.
 */
import { rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { commandLine, isOurs, killTree, readState, STATE_FILE } from './surec.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const st = readState();
if (!st) {
  console.log('[NEYSEK] Çalışan bir paylaşım kaydı yok; kapatılacak bir şey bulunamadı.');
  process.exit(0);
}
let closed = 0;
let skipped = 0;
// Önce başlatma penceresi (kendi çocuklarını düzgünce kapatır), sonra tünel (internet erişimi kesilsin), sonra kalanlar
const rank = (p) => (p.main ? 0 : p.kind === 'tunel' ? 1 : 2);
for (const p of [...st.procs].sort((a, b) => rank(a) - rank(b))) {
  if (!commandLine(p.pid)) continue; // zaten kapanmış
  if (!isOurs(p, st)) {
    skipped += 1; // PID artık başka bir programa ait: dokunma
    continue;
  }
  killTree(p.pid);
  closed += 1;
}
rmSync(STATE_FILE, { force: true });
try {
  writeFileSync(join(ROOT, 'NEYSEK_LINK.txt'), `Paylaşım kapatıldı (${new Date().toLocaleString('tr-TR')}).\r\nÖnceki bağlantı artık çalışmaz. Yeniden paylaşmak için NEYSEK_PAYLAS.bat dosyasını çalıştır; yeni bir bağlantı ve QR kodu oluşur.\r\n`);
} catch {
  /* dosya yazılamazsa kapatma yine tamamdır */
}
console.log(`[NEYSEK] ${closed} paylaşım süreci kapatıldı${skipped ? `; ${skipped} kayıt başka bir programa ait olduğu için atlandı` : ''}.`);

// Bağlantı gerçekten kapandı mı? (Tünel kapanınca Cloudflare hata sayfası döner ya da ad çözülemez.)
let reachable = null;
for (let i = 0; i < 6 && reachable !== false; i++) {
  await new Promise((r) => setTimeout(r, 1500));
  reachable = await fetch(`${st.url}/api/health`, { signal: AbortSignal.timeout(6000), cache: 'no-store' }).then(
    async (r) => r.status === 200 && (await r.text()).includes('"ok":true'),
    () => false,
  );
}
console.log(reachable === false ? `[NEYSEK] Doğrulandı: ${st.url} artık erişilemiyor.` : `[NEYSEK] UYARI: ${st.url} hâlâ yanıt veriyor görünüyor. Görev Yöneticisi'nde "cloudflared" sürecini kontrol et.`);
console.log('[NEYSEK] Diğer projelerin süreçlerine, kullanıcı verilerine ve server/.env dosyasına dokunulmadı.');
