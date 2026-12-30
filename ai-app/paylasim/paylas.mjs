#!/usr/bin/env node
/**
 * NEYSEK — Expo gerektirmeyen paylaşım (M54). NEYSEK_PAYLAS.bat bunu çalıştırır.
 *
 * Yaptıkları (hepsi bu pencere kapanınca ya da NEYSEK_PAYLASIMI_KAPAT.bat ile durur):
 *   1) Ön koşullar (Node, paketler, tünel istemcisi)
 *   2) NORMAL sürümün üretim derlemesi → paylasim/.derleme   (sunum modu ve yönetim paneli bu çıktıda yok)
 *   3) Geçici HTTPS adresi (Cloudflare Quick Tunnel; hesap ve ücret yok) → yalnız 5. adımdaki kapıya bakar
 *   4) NEYSEK sunucusu → 127.0.0.1 (ağa AÇILMAZ; server/.env değiştirilmez, yalnız PORT ve ALLOWED_ORIGINS satırlarına bakılır)
 *   5) Paylaşım kapısı → 127.0.0.1 (yalnız derlenmiş uygulama + /api; yönetim uçları kapalı)
 *   6) Güvenlik ve erişim denetimleri; geçmezse paylaşım BAŞLAMAZ
 *   7) QR kodu (NEYSEK_QR.png), bağlantı (NEYSEK_LINK.txt) ve bu bilgisayarda açılan QR ekranı
 *
 * Gizli bilgi okumaz/yazdırmaz. Seçenekler:  --erisim=atla (internet erişim denetimini atlar; yalnız deneme için)
 */
import { spawn, spawnSync } from 'node:child_process';
import { createServer as createNetServer } from 'node:net';
import { createServer } from 'node:http';
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { TUNNEL_RE, isTunnelUrl } from './kurallar.mjs';
import { qrPng, qrSvg } from './qr.mjs';
import { STATE_FILE, isOurs, killTree, readState } from './surec.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const WIN = process.platform === 'win32';
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? '1']));
const say = (s = '') => console.log(s);
const step = (n, s) => say(`\n[${n}/7] ${s}`);
const LOG_DIR = join(HERE, '.gunluk');
const DIST = join(HERE, '.derleme');
mkdirSync(LOG_DIR, { recursive: true });

const children = []; // { c, kind }
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  rmSync(STATE_FILE, { force: true });
  // Önce tünel: internet erişimi hemen kesilir
  for (const { c } of [...children].sort((a, b) => Number(a.kind !== 'tunel') - Number(b.kind !== 'tunel'))) if (c.exitCode === null && c.pid) killTree(c.pid);
  process.exit(code);
}
const fail = (s) => {
  console.error(`\n[NEYSEK paylaşım] DURDU: ${s}\n`);
  stop(1);
};
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
process.on('SIGHUP', () => stop(0));

const ask = (q) =>
  new Promise((res) => {
    if (!process.stdin.isTTY) return res('');
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    rl.question(q, (a) => {
      rl.close();
      res(a.trim());
    });
  });
const openInBrowser = (url) => {
  if (args.tarayici === 'acma') return;
  if (WIN) spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', detached: true, windowsHide: true }).unref();
  else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
};

// ── 1) Ön koşullar ──────────────────────────────────────────────────────────
step(1, 'Ön koşullar denetleniyor…');
const [maj, min] = process.versions.node.split('.').map(Number);
if (maj < 22 || (maj === 22 && min < 18)) fail(`Node.js 22.18 veya üstü gerekli (bulunan: ${process.versions.node}).`);
const viteBin = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
if (!existsSync(viteBin)) fail('Proje paketleri kurulu değil. NEYSEK_PAYLAS.bat dosyasını yeniden çalıştır (paketleri kendisi kurar).');

{
  const st = readState();
  const alive = st ? st.procs.filter((p) => isOurs(p, st)) : [];
  if (st && alive.length) {
    const ok = await fetch(`http://127.0.0.1:${st.qrPort}/durum`, { signal: AbortSignal.timeout(2500) }).then((r) => r.status === 200, () => false);
    if (ok) {
      say(`\n[NEYSEK paylaşım] Paylaşım ZATEN AÇIK; ikinci kez başlatılmadı.\n   Bağlantı  : ${st.url}\n   QR ekranı : http://127.0.0.1:${st.qrPort}/\n Kapatmak için NEYSEK_PAYLASIMI_KAPAT.bat dosyasını çalıştır.`);
      openInBrowser(`http://127.0.0.1:${st.qrPort}/`);
      process.exit(0);
    }
    fail('Önceki paylaşım yarım kalmış görünüyor. Önce NEYSEK_PAYLASIMI_KAPAT.bat dosyasını çalıştır, sonra yeniden başlat.');
  }
}

/** Tünel istemcisi (cloudflared): proje içindeki kopya → sistemde kurulu olan → kullanıcı onayıyla indirme */
async function findCloudflared() {
  const override = process.env.NEYSEK_CLOUDFLARED;
  if (override && existsSync(override)) return override;
  const local = join(HERE, 'arac', WIN ? 'cloudflared.exe' : 'cloudflared');
  if (existsSync(local)) return local;
  const w = spawnSync(WIN ? 'where' : 'which', ['cloudflared'], { encoding: 'utf8', windowsHide: true });
  const onPath = (w.stdout || '').split(/\r?\n/).map((s) => s.trim()).find(Boolean);
  if (w.status === 0 && onPath) return onPath;
  if (!WIN || process.arch !== 'x64') fail('Tünel istemcisi (cloudflared) bulunamadı. https://developers.cloudflare.com/tunnel/downloads/ adresinden kurup yeniden dene.');
  const src = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe';
  say(`
 Geçici internet adresi için Cloudflare'in resmî tünel istemcisi (cloudflared) gerekiyor; bu bilgisayarda bulunamadı.
   Kaynak : ${src}
   Hedef  : paylasim\\arac\\cloudflared.exe   (yalnız bu proje klasörüne; sisteme kurulum yapılmaz, ücret yok)`);
  const a = (await ask(' İndirilsin mi? (E/H): ')).toLowerCase();
  if (a !== 'e' && a !== 'evet') fail('İndirme onaylanmadı. İstersen "winget install Cloudflare.cloudflared" ile kendin kurup yeniden deneyebilirsin.');
  say(' İndiriliyor (yaklaşık 60–70 MB)…');
  const r = await fetch(src, { redirect: 'follow', signal: AbortSignal.timeout(180_000) }).catch(() => null);
  if (!r || r.status !== 200 || !/(^|\.)github(usercontent)?\.com$|(^|\.)githubusercontent\.com$/.test(new URL(r.url).hostname)) fail('İndirilemedi (internet bağlantısını kontrol et).');
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 10 * 1024 * 1024 || buf[0] !== 0x4d || buf[1] !== 0x5a) fail('İndirilen dosya beklenen biçimde değil; kullanılmadı.');
  mkdirSync(dirname(local), { recursive: true });
  writeFileSync(local, buf);
  return local;
}
const cfBin = await findCloudflared();
const cfIsScript = /\.m?js$/i.test(cfBin); // yalnız otomatik testte (NEYSEK_CLOUDFLARED) kullanılır
{
  const v = cfIsScript ? { status: 0, stdout: 'cloudflared version test' } : spawnSync(cfBin, ['--version'], { encoding: 'utf8', windowsHide: true });
  if (v.status !== 0 || !/cloudflared version/i.test(`${v.stdout}${v.stderr}`)) fail('Tünel istemcisi çalıştırılamadı (dosya bozuk ya da engellenmiş olabilir).');
  say(`   Tünel istemcisi : ${(v.stdout || '').trim().split(/\r?\n/)[0]}`);
}
for (const f of ['config.yaml', 'config.yml']) {
  if (existsSync(join(homedir(), '.cloudflared', f))) fail(`Kullanıcı klasöründe .cloudflared\\${f} bulundu. Cloudflare, bu dosya varken geçici tünel açmıyor.\n  Dosyayı geçici olarak yeniden adlandırıp tekrar dene (bu betik o dosyaya dokunmaz).`);
}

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
// (Otomatik testte tünel istemcisi yerine bir betik kullanılır; yalnız o durumda server/.env'siz devam edilir.)
if (!envPub.exists && !cfIsScript) fail('server\\.env bulunamadı. Normal mod (kayıt, giriş, kişisel veriler) sunucu ayarları olmadan çalışmaz; paylaşım başlatılmadı.\n  Sunum moduna geçilmedi.');

// ── 2) Derleme ──────────────────────────────────────────────────────────────
step(2, 'Normal sürüm derleniyor (20–60 sn)…');
{
  const b = spawnSync(process.execPath, [viteBin, 'build', '--config', join(HERE, 'vite.paylasim.config.mjs')], {
    cwd: ROOT,
    encoding: 'utf8',
    // Sunucu adresi derlemeye gömülmez (kapı çalışma anında verir); demo/sunum kapalı
    env: { ...process.env, VITE_NEYSEK_API_URL: '', VITE_DEMO_MODE: '' },
  });
  writeFileSync(join(LOG_DIR, 'derleme.log'), `${b.stdout ?? ''}\n${b.stderr ?? ''}`);
  if (b.status !== 0 || !existsSync(join(DIST, 'index.html'))) fail('Derleme başarısız. Ayrıntı: paylasim\\.gunluk\\derleme.log');
  const top = readdirSync(DIST);
  if (top.some((f) => /^(admin|sunum)\.html$/i.test(f))) fail('Derleme çıktısında yönetim/sunum sayfası bulundu; paylaşım başlatılmadı.');
  const js = readdirSync(join(DIST, 'assets')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(DIST, 'assets', f), 'utf8')).join('\n');
  if (/Sunum Modu — Örnek Veriler/.test(js)) fail('Derleme sunum modunu içeriyor; paylaşım başlatılmadı.');
  const sec = spawnSync(process.execPath, [join(ROOT, 'scripts', 'check-secrets.mjs'), '--dist', DIST], { cwd: ROOT, encoding: 'utf8' });
  writeFileSync(join(LOG_DIR, 'gizli-bilgi.log'), `${sec.stdout ?? ''}\n${sec.stderr ?? ''}`);
  if (sec.status !== 0) fail('Derleme çıktısında gizli bilgi taraması geçmedi; paylaşım başlatılmadı. Ayrıntı: paylasim\\.gunluk\\gizli-bilgi.log');
  const size = readdirSync(join(DIST, 'assets')).reduce((a, f) => a + statSync(join(DIST, 'assets', f)).size, 0);
  say(`   Derleme hazır (${(size / 1024 / 1024).toFixed(1)} MB) · gizli bilgi taraması temiz · yönetim paneli ve sunum sayfası çıktıda yok`);
}

// ── Kapılar ─────────────────────────────────────────────────────────────────
const isFree = (port, host = '127.0.0.1') =>
  new Promise((res) => {
    const s = createNetServer();
    s.once('error', () => res(false));
    s.listen(port, host, () => s.close(() => res(true)));
  });
async function firstFree(start) {
  for (let p = start; p < start + 30; p++) if (await isFree(p)) return p;
  fail(`${start}–${start + 29} aralığında boş kapı yok.`);
}
const apiPort = await firstFree(8797); // Expo önizlemesinin sunucusuyla (8787) çakışmaz
const gatewayPort = await firstFree(8870);
const qrPort = await firstFree(8890);

function run(name, kind, cmd, cmdArgs, opts = {}) {
  const log = createWriteStream(join(LOG_DIR, `${name}.log`), { flags: 'w' });
  const c = spawn(cmd, cmdArgs, { cwd: ROOT, windowsHide: true, ...opts, stdio: ['ignore', 'pipe', 'pipe'] });
  c.stdout.pipe(log);
  c.stderr.pipe(log);
  c.on('error', () => fail(`"${name}" başlatılamadı.`));
  c.on('exit', (code) => {
    if (!stopping) {
      console.error(`\n[NEYSEK paylaşım] "${name}" beklenmedik biçimde kapandı (kod ${code}). Paylaşım durduruluyor. Ayrıntı: paylasim\\.gunluk\\${name}.log`);
      stop(1);
    }
  });
  children.push({ c, kind });
  return c;
}

// ── 3) Geçici HTTPS adresi ──────────────────────────────────────────────────
step(3, 'Geçici HTTPS adresi alınıyor (Cloudflare Quick Tunnel)…');
const tunnelArgs = ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${gatewayPort}`];
const tunnel = cfIsScript ? run('tunel', 'tunel', process.execPath, [cfBin, ...tunnelArgs]) : run('tunel', 'tunel', cfBin, tunnelArgs);
const url = await new Promise((res) => {
  let buf = '';
  const onData = (d) => {
    buf += d.toString();
    const m = TUNNEL_RE.exec(buf);
    if (m) res(m[0]);
  };
  tunnel.stdout.on('data', onData);
  tunnel.stderr.on('data', onData);
  setTimeout(() => res(null), 60_000);
});
if (!url || !isTunnelUrl(url)) fail('Geçici adres alınamadı (internet bağlantısı ya da güvenlik duvarı). Ayrıntı: paylasim\\.gunluk\\tunel.log');
const host = new URL(url).host;
say(`   Adres : ${url}`);

// ── 4–5) Sunucu ve kapı ─────────────────────────────────────────────────────
step(4, 'NEYSEK sunucusu ve paylaşım kapısı başlatılıyor (ikisi de yalnız bu bilgisayara açık)…');
const allowed = [...new Set([...(envPub.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean), url])].join(',');
run('sunucu', 'node', process.execPath, [join(ROOT, 'server', 'src', 'index.ts')], {
  // TRUST_PROXY: sunucuya yalnız kapı bağlanır ve kapı, ziyaretçinin gerçek adresini (Cloudflare başlığı) tek başlıkla iletir.
  // Böylece sunucunun mevcut kişi başı istek sınırları ve asistan kotası paylaşımda da kişi başına işler.
  env: { ...process.env, HOST: '127.0.0.1', PORT: String(apiPort), ALLOWED_ORIGINS: allowed, ALLOW_NULL_ORIGIN: 'false', TRUST_PROXY: 'true' },
});
run('kapi', 'node', process.execPath, [join(HERE, 'kapi.mjs')], {
  env: { ...process.env, NEYSEK_PAYLASIM_KAPI_PORT: String(gatewayPort), NEYSEK_PAYLASIM_API_PORT: String(apiPort), NEYSEK_PAYLASIM_URL: url, NEYSEK_PAYLASIM_DIST: DIST },
});
async function waitFor(u, label, init) {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(u, { ...init, signal: AbortSignal.timeout(2000) });
      if (r.status === 200) return r;
    } catch {
      /* henüz hazır değil */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  fail(`${label} 40 saniyede hazır olmadı. Ayrıntı: paylasim\\.gunluk\\`);
}
const health = await waitFor(`http://127.0.0.1:${apiPort}/api/health`, 'NEYSEK sunucusu');
const healthBody = await health.json().catch(() => ({}));
const GW = `http://127.0.0.1:${gatewayPort}`;
await waitFor(`${GW}/`, 'Paylaşım kapısı');

// ── 6) Güvenlik ve erişim denetimleri ───────────────────────────────────────
step(5, 'Güvenlik denetimleri…');
const probe = async (path, init = {}) => {
  try {
    // Ziyaretçinin göreceği gibi: tünel adresiyle (Host) kapıya
    const r = await fetch(`${GW}${path}`, { ...init, headers: { ...(init.headers ?? {}) }, signal: AbortSignal.timeout(8000) });
    return { status: r.status, text: await r.text() };
  } catch {
    return { status: 0, text: '' };
  }
};
const lanIps = Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
const closedOnLan = async (port) => {
  for (const ip of lanIps) {
    const open = await fetch(`http://${ip}:${port}/`, { signal: AbortSignal.timeout(1200) }).then(() => true, () => false);
    if (open) return false;
  }
  return true;
};
const home = await probe('/');
const st = await probe('/api/assistant/status');
const checks = [
  ['Uygulama sayfası açılıyor (normal sürüm)', home.status === 200 && home.text.includes('neysek-calisma.js') && home.text.includes('id="root"')],
  ['Sunucu adresi telefonda bu bağlantıya sabitleniyor (localhost yok)', (await probe('/neysek-calisma.js')).text.includes('location.origin')],
  ['Katalog bu bağlantıdan geliyor', (await probe('/api/venues')).status === 200],
  ['Yönetim uçları kapalı', (await probe('/api/admin/status')).status === 403 && (await probe('/api/admin')).status === 403],
  ['Yönetim paneli ve sunum sayfası yok', (await probe('/admin.html')).status === 404 && (await probe('/sunum.html')).status === 404],
  ['.env dosyaları erişilemez', (await probe('/server/.env')).status === 404 && (await probe('/.env')).status === 404 && (await probe('/assets/../server/.env')).status !== 200],
  ['Kaynak kod ve proje dosyaları erişilemez', (await probe('/src/main.tsx')).status === 404 && (await probe('/package.json')).status === 404 && (await probe('/server/src/index.ts')).status === 404 && (await probe('/supabase/seed/delivery-links.sql')).status === 404],
  ['Tanınmayan köken reddediliyor', (await probe('/api/auth/login', { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: '{}' })).status === 403],
  ['Kimliksiz kişisel veri isteği reddediliyor', (await probe('/api/me')).status === 401],
  ['Sunucu yerel ağa/internete doğrudan açık değil', await closedOnLan(apiPort)],
  ['Paylaşım kapısı yerel ağa doğrudan açık değil', await closedOnLan(gatewayPort)],
];
for (const [label, ok] of checks) say(`   ${ok ? 'TAMAM ' : 'HATA  '} ${label}`);
if (checks.some(([l, ok]) => !ok && !/Katalog/.test(l))) fail('Güvenlik denetimi geçmedi; paylaşım başlatılmadı (internet erişimi kapatıldı).');

step(6, 'Bağlantının internetten erişilebilir olduğu denetleniyor…');
if (args.erisim === 'atla') say('   UYARI: internet erişim denetimi atlandı (--erisim=atla).');
else {
  let ok = false;
  for (let i = 0; i < 40 && !ok; i++) {
    ok = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(6000), cache: 'no-store' }).then(async (r) => r.status === 200 && (await r.text()).includes('"ok":true'), () => false);
    if (!ok) await new Promise((r) => setTimeout(r, 2000));
  }
  if (!ok) fail(`${url} 80 saniyede yanıt vermedi. İnternet bağlantısını kontrol edip yeniden dene. Ayrıntı: paylasim\\.gunluk\\tunel.log`);
  say('   TAMAM  Bağlantı internetten yanıt veriyor.');
}

// ── 7) QR, bağlantı dosyası ve QR ekranı ────────────────────────────────────
step(7, 'QR kodu ve QR ekranı hazırlanıyor…');
const png = qrPng(url, { scale: 20, margin: 4 });
const svg = qrSvg(url);
const startedAt = new Date();
writeFileSync(join(ROOT, 'NEYSEK_QR.png'), png);
writeFileSync(join(ROOT, 'NEYSEK_LINK.txt'), `${url}\r\n\r\nNEYSEK — geçici paylaşım bağlantısı (${startedAt.toLocaleString('tr-TR')}).\r\nBu bağlantı yalnız NEYSEK_PAYLAS.bat penceresi açıkken çalışır; her başlatmada yeni bir bağlantı oluşur.\r\nKapatmak için: NEYSEK_PAYLASIMI_KAPAT.bat\r\n`);

let active = true;
let lastCheck = Date.now();
setInterval(async () => {
  if (args.erisim === 'atla') return;
  active = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(8000), cache: 'no-store' }).then((r) => r.status === 200, () => false);
  lastCheck = Date.now();
}, 30_000).unref();

const PAGE = readFileSync(join(HERE, 'qr-ekrani.html'), 'utf8').replaceAll('{{URL}}', url).replaceAll('{{HOST}}', host).replace('{{QR_SVG}}', svg);
const LOGO = readFileSync(join(ROOT, 'src', 'assets', 'brand', 'logo-horizontal.png'));
const qrServer = createServer((req, res) => {
  const h = String(req.headers.host ?? '');
  const a = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
  if ((a !== '127.0.0.1' && a !== '::1') || (h !== `127.0.0.1:${qrPort}` && h !== `localhost:${qrPort}`) || req.method !== 'GET') {
    res.writeHead(403).end();
    return;
  }
  const p = (req.url ?? '/').split('?')[0];
  const send = (type, body, extra = {}) => {
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra });
    res.end(body);
  };
  if (p === '/') return send('text/html; charset=utf-8', PAGE);
  if (p === '/qr.png') return send('image/png', png, { 'Content-Disposition': 'attachment; filename="NEYSEK_QR.png"' });
  if (p === '/logo.png') return send('image/png', LOGO);
  if (p === '/durum') return send('application/json; charset=utf-8', JSON.stringify({ aktif: active && !stopping, url, baslangic: startedAt.toISOString(), denetim: new Date(lastCheck).toISOString() }));
  res.writeHead(404).end();
});
qrServer.listen(qrPort, '127.0.0.1');

writeFileSync(
  STATE_FILE,
  JSON.stringify(
    {
      startedAt: startedAt.toISOString(),
      root: ROOT,
      url,
      apiPort,
      gatewayPort,
      qrPort,
      procs: [...children.map(({ c, kind }) => ({ pid: c.pid, kind })).filter((p) => p.pid), { pid: process.pid, kind: 'node', main: true }],
    },
    null,
    2,
  ),
);

const ai = (() => {
  try {
    const j = JSON.parse(st.text);
    return j.enabled || j.ai || j.active ? 'yapay zekâ AÇIK (mevcut kişi başı ve toplam kota sınırları geçerli)' : 'kural tabanlı';
  } catch {
    return 'durum okunamadı (mevcut ayar değiştirilmedi)';
  }
})();
say(`
────────────────────────────────────────────────────────────────────────
 NEYSEK PAYLAŞIMI AÇIK — NORMAL sürüm (sunum modu değil)

   Bağlantı        : ${url}
   QR ekranı       : http://127.0.0.1:${qrPort}/      (yalnız bu bilgisayarda açılır)
   QR görseli      : NEYSEK_QR.png      ·  Bağlantı dosyası: NEYSEK_LINK.txt
   Veri kaynağı    : ${healthBody.dataSource ?? '?'}   ·  Yemek Asistanı: ${ai}

 • Arkadaşların QR'ı telefon kamerasıyla okutur ya da bağlantıyı WhatsApp'tan açar. Uygulama kurmak gerekmez.
 • Bağlantıyı bilen HERKES açabilir. Yalnız güvendiğin kişilerle paylaş; işin bitince kapat.
 • Bu pencere açık kaldıkça çalışır. Bilgisayar uyursa ya da internet kesilirse bağlantı da kesilir.
 • Her başlatmada YENİ bir bağlantı ve QR oluşur; eski QR çalışmaz.
 Kapatmak için: bu pencerede Ctrl+C ya da NEYSEK_PAYLASIMI_KAPAT.bat
────────────────────────────────────────────────────────────────────────
`);
openInBrowser(`http://127.0.0.1:${qrPort}/`);
