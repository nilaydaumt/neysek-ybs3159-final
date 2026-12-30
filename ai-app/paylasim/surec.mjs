/**
 * NEYSEK paylaşım — süreç kaydı (M54). paylas.mjs ve kapat.mjs ortak kullanır.
 * Güvenlik kuralı: bir süreç YALNIZ (1) durum dosyasında kayıtlıysa VE (2) komut satırı hâlâ bu paylaşıma aitse kapatılır:
 *   - Node süreçleri: komut satırı bu proje klasörünü göstermeli (başlatma penceresi: paylasim/paylas.mjs betiği olmalı).
 *   - Tünel istemcisi: komut satırı "cloudflared" içermeli ve kayıtlı kapı adresine (--url http://127.0.0.1:<kapı>) bakmalı.
 * Böylece başka projelerin Node süreçlerine, başka tünellere ve Windows'un başka programa verdiği PID'lere dokunulmaz.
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
    return s && Array.isArray(s.procs) && typeof s.url === 'string' ? s : null;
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

/** Kayıtlı süreç yaşıyor mu ve hâlâ bu paylaşıma mı ait? proc: { pid, kind: 'node' | 'tunel' } */
export function isOurs(proc, state) {
  const cmd = commandLine(proc.pid);
  if (!cmd) return false;
  if (proc.kind === 'tunel') return /cloudflared/i.test(cmd) && cmd.includes(`127.0.0.1:${state.gatewayPort}`);
  if (!/node/i.test(cmd)) return false;
  // Başlatma penceresi BAT'tan göreli yolla çalışır (node paylasim\\paylas.mjs); onu betik adından tanırız
  if (proc.main) return /paylasim[\\/]paylas\.mjs/i.test(cmd);
  return norm(cmd).includes(norm(state.root));
}

export function killTree(pid) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  else {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      /* kapanmış */
    }
  }
}
