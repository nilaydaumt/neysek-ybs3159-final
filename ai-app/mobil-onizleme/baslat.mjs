#!/usr/bin/env node
/**
 * NEYSEK — telefon önizlemesini tek komutla başlatır (Aşama 7.2.6.1).
 *
 *   NEYSEK_BASLAT.bat             (çift tıkla; proje kök klasöründe)  ·  durdurmak için NEYSEK_DURDUR.bat
 *   npm run mobil                 (aynı işi komut satırından yapar)
 *   npm run mobil -- --canli      (geliştirme: değişiklikler anında yansır, açılış yavaş)
 *   npm run mobil -- --sdk=57     (telefondaki Expo Go eski sürümse)
 *   npm run mobil -- --ip=192.168.1.20   (birden çok ağ bağdaştırıcısı varsa)
 *
 * Başlattıkları (hepsi bu pencere kapanınca durur):
 *   1) NEYSEK sunucusu      → 127.0.0.1 (ağa AÇILMAZ; server/.env değiştirilmez)
 *   2) Vite (normal sürüm)  → yalnız yerel ağ adresi, /api isteklerini 1'e aktarır
 *   3) Expo geliştirme sunucusu → QR kodu bu pencerede görünür
 *
 * Gizli bilgi okumaz/yazdırmaz: server/.env'den yalnız PORT ve ALLOWED_ORIGINS satırlarına bakar.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, mkdirSync, readFileSync, writeFileSync, createWriteStream, rmSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { isOurProcess, readState, STATE_FILE } from './surec.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const WIN = process.platform === 'win32';
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? '1']));

const PRIVATE_V4 = /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/;
const say = (s = '') => console.log(s);
const fail = (s) => {
  console.error(`\n[NEYSEK mobil] DURDU: ${s}\n`);
  process.exit(1);
};

// ── 0) Ön koşullar ──────────────────────────────────────────────────────────
const [maj, min] = process.versions.node.split('.').map(Number);
if (maj < 22 || (maj === 22 && min < 18)) fail(`Node.js 22.18 veya üstü gerekli (bulunan: ${process.versions.node}).`);
if (!existsSync(join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'))) fail('Ana projede bağımlılıklar kurulu değil. Önce proje klasöründe "npm install" çalıştır.');

// ── 1) Yerel ağ adresi ──────────────────────────────────────────────────────
function lanCandidates() {
  const out = [];
  for (const [name, list] of Object.entries(networkInterfaces())) {
    for (const i of list ?? []) {
      if (i.family !== 'IPv4' || i.internal || !PRIVATE_V4.test(i.address)) continue;
      const virtual = /vEthernet|VirtualBox|VMware|WSL|Hyper-V|Docker|Loopback|TAP|Tailscale|ZeroTier|vpn/i.test(name);
      out.push({ name, address: i.address, virtual });
    }
  }
  return out.sort((a, b) => Number(a.virtual) - Number(b.virtual) || Number(!/wi-?fi|wlan|wireless/i.test(a.name)) - Number(!/wi-?fi|wlan|wireless/i.test(b.name)));
}
const cands = lanCandidates();
let ip = args.ip;
if (ip) {
  if (!PRIVATE_V4.test(ip)) fail('--ip yalnız özel ağ adresi olabilir (10.x, 172.16–31.x, 192.168.x).');
  if (!cands.some((c) => c.address === ip)) fail(`--ip=${ip} bu bilgisayarın adreslerinden biri değil.`);
} else {
  if (!cands.length) fail('Yerel ağ (Wi-Fi) adresi bulunamadı. Bilgisayar telefonla aynı Wi-Fi ağına bağlı olmalı.');
  ip = cands[0].address;
}

// ── 1b) Zaten çalışıyor mu? (M13: ikinci kez başlatma) ────────────────────────
function showQr(url) {
  try {
    const qr = createRequire(join(HERE, 'package.json'))('qrcode-terminal');
    qr.generate(url, { small: true }, (code) => say(code));
  } catch {
    /* QR çizilemezse adres yeterli */
  }
}
{
  const st = readState();
  const alive = st ? st.pids.filter((p) => isOurProcess(p, ROOT)) : [];
  if (st && alive.length) {
    const ok = await fetch(`${st.webUrl}/`, { signal: AbortSignal.timeout(2500) }).then((r) => r.status === 200, () => false);
    const ipStill = cands.some((c) => st.webUrl.startsWith(`http://${c.address}:`));
    if (ok && ipStill && alive.length === st.pids.length) {
      say(`
[NEYSEK mobil] Önizleme ZATEN ÇALIŞIYOR; ikinci kez başlatılmadı.
   Telefonun açacağı adres : ${st.webUrl}
   Expo Go adresi          : ${st.expoUrl}
 QR kod diğer (ilk açılan) pencerededir; aynı kod aşağıda da gösterilir.
 Kapatmak için NEYSEK_DURDUR.bat dosyasını çalıştır.
`);
      showQr(st.expoUrl);
      process.exit(0);
    }
    fail('Önceki NEYSEK önizlemesi yarım kalmış ya da ağ adresi değişmiş görünüyor.\n  Önce NEYSEK_DURDUR.bat dosyasını çalıştır, sonra yeniden başlat.');
  }
}

// ── 2) Kapılar ──────────────────────────────────────────────────────────────
const isFree = (port, host) =>
  new Promise((res) => {
    const s = createServer();
    s.once('error', () => res(false));
    s.listen(port, host, () => s.close(() => res(true)));
  });
async function firstFree(start, host) {
  for (let p = start; p < start + 20; p++) if (await isFree(p, host)) return p;
  fail(`${start}–${start + 19} aralığında boş kapı yok.`);
}

// server/.env'den YALNIZ iki açık ayar okunur; başka hiçbir satıra bakılmaz
function readEnvPublic() {
  const out = {};
  try {
    for (const line of readFileSync(join(ROOT, 'server', '.env'), 'utf8').split(/\r?\n/)) {
      const m = /^\s*(PORT|ALLOWED_ORIGINS)\s*=\s*(.*)$/.exec(line);
      if (m) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
    out.exists = true;
  } catch {
    out.exists = false;
  }
  return out;
}
const envPub = readEnvPublic();
const apiPort = /^\d{2,5}$/.test(envPub.PORT ?? '') ? Number(envPub.PORT) : 8787;
if (!(await isFree(apiPort, '127.0.0.1'))) {
  fail(`${apiPort} kapısı dolu. Büyük olasılıkla NEYSEK sunucusu ("npm run server") başka bir pencerede açık.\n  O pencereyi kapatıp komutu yeniden çalıştır (bu betik sunucuyu kendisi başlatır).`);
}
const vitePort = await firstFree(5190, ip);
const metroPort = await firstFree(8090, '0.0.0.0');
const webUrl = `http://${ip}:${vitePort}`;

// ── 3) Expo projesi bağımlılıkları (ilk çalıştırmada kurulur) ────────────────
const sdkTable = JSON.parse(readFileSync(join(HERE, 'sdk-surumleri.json'), 'utf8'));
const pkgPath = join(HERE, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
// Paketler kuruluysa yeniden kurulmaz; yalnız eksik bir bağımlılık varsa (ör. sonradan eklenen paket) kurulum yapılır
let needInstall = !existsSync(join(HERE, 'node_modules', 'expo', 'bin', 'cli')) || Object.keys(pkg.dependencies).some((d) => !existsSync(join(HERE, 'node_modules', ...d.split('/'), 'package.json')));
if (args.sdk) {
  if (!sdkTable[args.sdk]) fail(`--sdk yalnız şunlardan biri olabilir: ${Object.keys(sdkTable).join(', ')}`);
  if (JSON.stringify(pkg.dependencies) !== JSON.stringify(sdkTable[args.sdk])) {
    pkg.dependencies = sdkTable[args.sdk];
    writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    // Sürüm değişiminde yalnız BU klasörün kurulu paketleri ve kilit dosyası temizlenir (ana projeye dokunulmaz)
    say(`[NEYSEK mobil] Expo SDK ${args.sdk} sürümüne geçiliyor; önizleme paketleri yeniden kurulacak…`);
    rmSync(join(HERE, 'node_modules'), { recursive: true, force: true });
    rmSync(join(HERE, 'package-lock.json'), { force: true });
    rmSync(join(HERE, '.expo'), { recursive: true, force: true });
    needInstall = true;
  }
}
const sdk = Object.keys(sdkTable).find((k) => sdkTable[k].expo === pkg.dependencies.expo) ?? '?';
if (needInstall) {
  say(`[NEYSEK mobil] Expo önizleme paketleri kuruluyor (SDK ${sdk}; yalnız ilk seferde, birkaç dakika sürebilir)…`);
  const r = spawnSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: HERE, stdio: 'inherit', shell: WIN });
  if (r.status !== 0) fail('Expo paketleri kurulamadı (internet bağlantısını kontrol et).');
}

// ── 4) Süreçler ─────────────────────────────────────────────────────────────
const logDir = join(HERE, '.gunluk');
mkdirSync(logDir, { recursive: true });
const children = [];
function run(name, cmdArgs, opts) {
  const log = createWriteStream(join(logDir, `${name}.log`), { flags: 'w' });
  const c = spawn(process.execPath, cmdArgs, { ...opts, stdio: ['ignore', 'pipe', 'pipe'] });
  c.stdout.pipe(log);
  c.stderr.pipe(log);
  c.on('exit', (code) => {
    if (!stopping) {
      console.error(`\n[NEYSEK mobil] "${name}" beklenmedik biçimde kapandı (kod ${code}). Ayrıntı: mobil-onizleme/.gunluk/${name}.log`);
      stop(1);
    }
  });
  children.push(c);
  return c;
}
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  rmSync(STATE_FILE, { force: true });
  for (const c of children) {
    if (c.exitCode !== null || !c.pid) continue;
    if (WIN) spawnSync('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' });
    else c.kill('SIGTERM');
  }
  process.exit(code);
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

const allowed = [...new Set([...(envPub.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean), webUrl])].join(',');

// Sunucu: HOST her zaman 127.0.0.1. İzinli köken listesine yalnız bu oturumun telefon adresi eklenir
// (ortam değişkeni server/.env'in önüne geçer; dosya değişmez, oturum bitince etkisi kalmaz).
run('sunucu', [join(ROOT, 'server', 'src', 'index.ts')], {
  cwd: ROOT,
  env: { ...process.env, HOST: '127.0.0.1', PORT: String(apiPort), ALLOWED_ORIGINS: allowed, ALLOW_NULL_ORIGIN: 'false' },
});
const viteBin = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const viteCfg = join(HERE, 'vite.mobil.config.mjs');
const viteEnv = {
  ...process.env,
  NEYSEK_MOBIL_HOST: ip,
  NEYSEK_MOBIL_VITE_PORT: String(vitePort),
  NEYSEK_MOBIL_API_PORT: String(apiPort),
  VITE_NEYSEK_API_URL: webUrl,
  VITE_DEMO_MODE: '',
};
// Kipler (M10):
//   hızlı (varsayılan, NEYSEK_BASLAT.bat)  → uygulama bir kez derlenir, telefona tek paket hâlinde gider: açılış çok daha hızlıdır.
//                                             Kaynak kod değişince yeniden başlatmak gerekir.
//   canlı (--canli, "npm run mobil -- --canli") → Vite geliştirme sunucusu; değişiklikler anında yansır ama telefon yüzlerce
//                                             ayrı dosya indirdiği için açılış yavaştır.
const LIVE = !!args.canli;
if (!LIVE) {
  say('[NEYSEK mobil] Uygulama derleniyor (hızlı kip; 10–30 sn)…');
  const b = spawnSync(process.execPath, [viteBin, 'build', '--config', viteCfg], { cwd: ROOT, env: viteEnv, encoding: 'utf8' });
  writeFileSync(join(logDir, 'derleme.log'), `${b.stdout ?? ''}\n${b.stderr ?? ''}`);
  if (b.status !== 0) fail('Derleme başarısız. Ayrıntı: mobil-onizleme/.gunluk/derleme.log\n  Canlı kipte denemek için: npm run mobil -- --canli');
}
run('vite', LIVE ? [viteBin, '--config', viteCfg] : [viteBin, 'preview', '--config', viteCfg], { cwd: ROOT, env: viteEnv });

async function waitFor(url, label, okStatus = (s) => s === 200) {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (okStatus(r.status)) return r;
    } catch {
      /* henüz hazır değil */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  console.error(`\n[NEYSEK mobil] ${label} 40 saniyede hazır olmadı. Ayrıntı: mobil-onizleme/.gunluk/`);
  stop(1);
}

say('[NEYSEK mobil] Sunucu ve Vite başlatılıyor…');
const health = await waitFor(`http://127.0.0.1:${apiPort}/api/health`, 'NEYSEK sunucusu');
const healthBody = await health.json().catch(() => ({}));
await waitFor(`${webUrl}/`, 'Vite');

// ── 5) Öz denetim: telefonun göreceği adres üzerinden ───────────────────────
const probe = async (path, init) => {
  try {
    return (await fetch(`${webUrl}${path}`, { ...init, signal: AbortSignal.timeout(8000) })).status;
  } catch {
    return 0;
  }
};
const checks = [
  ['Uygulama sayfası açılıyor', (await probe('/')) === 200],
  ['Katalog telefon adresinden geliyor', (await probe('/api/venues')) === 200],
  ['Yönetim uçları ağa kapalı', (await probe('/api/admin/status')) === 403],
  ['Yönetim paneli sayfası ağa kapalı', (await probe('/admin.html')) === 403],
  ['Sunum sayfası bu önizlemede yok', (await probe('/sunum.html')) === 403],
  ['.env dosyaları ağa kapalı', (await probe('/server/.env')) === 403 && (await probe('/.env')) === 403],
  ['Sunucu ağa doğrudan açık değil', !(await isFree(apiPort, '127.0.0.1')) && (await fetch(`http://${ip}:${apiPort}/api/health`, { signal: AbortSignal.timeout(1500) }).then(() => false, () => true))],
  ['Tanınmayan köken reddediliyor', (await probe('/api/auth/login', { method: 'POST', headers: { Origin: 'http://evil.example', 'Content-Type': 'application/json' }, body: '{}' })) === 403],
];
say('');
for (const [label, ok] of checks) say(`  ${ok ? 'TAMAM ' : 'HATA  '} ${label}`);
const critical = checks.filter(([l, ok]) => !ok && !/Katalog/.test(l));
if (critical.length) {
  console.error('\n[NEYSEK mobil] Güvenlik/bağlantı denetimi geçmedi; Expo başlatılmadı.');
  stop(1);
}

say(`
────────────────────────────────────────────────────────────
 NEYSEK telefon önizlemesi (NORMAL sürüm — sunum modu değil) · ${LIVE ? 'CANLI kip: değişiklikler anında yansır' : 'HIZLI kip: kod değişince yeniden başlat'}
   Telefonun açacağı adres : ${webUrl}
   Hesap sunucusu          : ${envPub.exists ? `server/.env ile çalışıyor (veri kaynağı: ${healthBody.dataSource ?? '?'})` : 'server/.env YOK — giriş/kayıt çalışmaz'}
   Yemek Asistanı          : kural tabanlı (yapay zekâ servisi kullanılmaz)
   Expo SDK                : ${sdk}   (Expo Go "uyumsuz sürüm" derse: npm run mobil -- --sdk=${sdk === '58' ? '57' : '58'})
   Ağ                      : ${ip}${cands.length > 1 ? `   (diğer adresler: ${cands.filter((c) => c.address !== ip).map((c) => c.address).join(', ')} → --ip=...)` : ''}

 1) Telefon bu bilgisayarla AYNI Wi-Fi ağında olsun.
 2) Aşağıda QR kod çıkınca: Android → Expo Go içinden "Scan QR code";
    iPhone → Kamera uygulamasıyla okut, "Expo Go'da aç"a dokun.
 3) Windows güvenlik duvarı Node.js için sorarsa yalnız "Özel ağlar"ı işaretleyip izin ver.
 Kapatmak için bu pencerede Ctrl+C ya da NEYSEK_DURDUR.bat.
────────────────────────────────────────────────────────────
`);

// ── 6) Expo (QR bu pencerede) ───────────────────────────────────────────────
const expoUrl = `exp://${ip}:${metroPort}`;
const expo = spawn(process.execPath, [join(HERE, 'node_modules', 'expo', 'bin', 'cli'), 'start', '--go', '--lan', '--port', String(metroPort)], {
  cwd: HERE,
  stdio: 'inherit',
  env: {
    ...process.env,
    EXPO_PUBLIC_NEYSEK_WEB_URL: webUrl,
    EXPO_PUBLIC_NEYSEK_WEB_PORT: String(vitePort),
    REACT_NATIVE_PACKAGER_HOSTNAME: ip,
    EXPO_NO_TELEMETRY: '1',
  },
});
children.push(expo);
// Durum dosyası: NEYSEK_DURDUR.bat yalnız burada yazılı (ve hâlâ NEYSEK'e ait olan) süreçleri kapatır
writeFileSync(STATE_FILE, JSON.stringify({ startedAt: new Date().toISOString(), root: ROOT, webUrl, expoUrl, apiPort, vitePort, metroPort, pids: children.map((c) => c.pid).filter(Boolean) }, null, 2));
expo.on('exit', (code) => stop(code ?? 0));
