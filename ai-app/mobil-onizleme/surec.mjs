/**
 * NEYSEK telefon önizlemesi — süreç kaydı (M13). baslat.mjs ve durdur.mjs ortak kullanır.
 * Güvenlik kuralı: bir süreç YALNIZ (1) durum dosyasında kayıtlıysa VE (2) komut satırı hâlâ bu proje klasörünü
 * gösteriyorsa NEYSEK'e ait sayılır. Böylece başka projelerin Node/Vite/Expo süreçlerine asla dokunulmaz;
 * Windows bir PID'yi başka programa yeniden vermişse o da kapatılmaz.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const STATE_FILE = join(HERE, '.gunluk', 'calisan.json');

export function readState() {
  try {
    const s = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
    return s && Array.isArray(s.pids) && typeof s.webUrl === 'string' ? s : null;
  } catch {
    return null;
  }
}

/** Sürecin komut satırı (bulunamazsa null). Windows: PowerShell CIM; diğerleri: /proc ya da ps. */
export function commandLine(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return null;
  if (process.platform === 'win32') {
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`], { encoding: 'utf8', windowsHide: true });
    const out = (r.stdout || '').trim();
    return r.status === 0 && out ? out : null;
  }
  try {
    return readFileSync(`/proc/${pid}/cmdline`, 'utf8').replace(/\0/g, ' ').trim() || null;
  } catch {
    const r = spawnSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' });
    return (r.stdout || '').trim() || null;
  }
}

const norm = (s) => s.replace(/\\/g, '/').toLowerCase();

/** Süreç yaşıyor mu ve bu proje klasöründen mi başlatılmış? */
export function isOurProcess(pid, root) {
  const cmd = commandLine(pid);
  return !!cmd && /node/i.test(cmd) && norm(cmd).includes(norm(root));
}
