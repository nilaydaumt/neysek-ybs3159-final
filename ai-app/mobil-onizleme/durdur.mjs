#!/usr/bin/env node
/**
 * NEYSEK telefon önizlemesini durdurur (M13) — NEYSEK_DURDUR.bat bunu çalıştırır.
 * Yalnız baslat.mjs'in durum dosyasına yazdığı ve komut satırı hâlâ bu proje klasörünü gösteren süreçler kapatılır.
 * Kapı numarasına ya da süreç adına göre toplu kapatma YAPILMAZ: diğer projelerin sunucuları etkilenmez.
 */
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { commandLine, isOurProcess, readState, STATE_FILE } from './surec.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const st = readState();
if (!st) {
  console.log('[NEYSEK] Çalışan bir NEYSEK önizlemesi kaydı yok; kapatılacak bir şey bulunamadı.');
  process.exit(0);
}
let closed = 0;
let skipped = 0;
// Kayıtlı süreçler: sunucu, Vite, Expo. Başlatma penceresi, Expo kapanınca kendiliğinden sonlanır.
for (const pid of st.pids) {
  if (!commandLine(pid)) continue; // zaten kapanmış
  if (!isOurProcess(pid, ROOT)) {
    skipped += 1; // PID artık başka bir programa ait: dokunma
    continue;
  }
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  else {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      /* kapanmış */
    }
  }
  closed += 1;
}
rmSync(STATE_FILE, { force: true });
console.log(`[NEYSEK] ${closed} NEYSEK süreci kapatıldı${skipped ? `; ${skipped} kayıt başka bir programa ait olduğu için atlandı` : ''}.`);
console.log('[NEYSEK] Diğer projelerin sunucularına dokunulmadı.');
