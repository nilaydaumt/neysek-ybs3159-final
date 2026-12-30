/**
 * NEYSEK? paylaşım derlemesi (esbuild; Vite gerektirmez)
 *
 *   npm run build:share
 *
 * Çıktılar:
 *   dist-share/NEYSEK.html   → tek dosya: HTML + CSS + JS + fontlar + görseller gömülü.
 *                              İnternet ve sunucu olmadan açılır (WhatsApp ile paylaşım, file://, Electron).
 *   dist-share/web/          → statik hosting için (index.html + assets/). Hiçbir yere otomatik yüklenmez.
 *
 *   npm run build:admin      → dist-admin/NEYSEK_yonetim.html (+ web/): YÖNETİM PANELİ (ayrı giriş noktası; normal
 *                              paketlere girmez). Sunucu adresi gerekir: VITE_NEYSEK_API_URL; panel o sunucunun izinli
 *                              kökeninden (ALLOWED_ORIGINS) açılmalıdır.
 *   npm run build:sunum      → dist-sunum/NEYSEK_sunum.html (+ web/): SUNUM MODU. Kurgusal örnek işletme ve
 *                              değerlendirmelerle (fixtures/sunum) sunucusuz çalışır; normal paketlerden AYRI klasöre yazılır.
 *
 * Güvenlik (docs/GUVENLIK.md): Pakete Supabase/Gemini bilgisi GİRMEZ. Yalnız kendi backend adresimiz
 * (VITE_NEYSEK_API_URL, gizli değil) okunur. Derlemeden sonra çıktılar gizli bilgi taramasından geçer;
 * bulgu varsa dosyalar silinir ve derleme hata verir.
 */
import { build } from 'esbuild';
import { mkdir, readFile, rm, writeFile, copyFile, readdir } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { scanFiles, report } from './check-secrets.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEMO = process.argv.includes('--demo');
// Sunum derlemesi: ayrı giriş noktası (örnek veri katmanı) ve ayrı çıktı klasörü; sunucu adresi pakete GİRMEZ
const SUNUM = process.argv.includes('--sunum');
const ADMIN = process.argv.includes('--admin');
if ([DEMO, SUNUM, ADMIN].filter(Boolean).length > 1) throw new Error('--demo, --sunum ve --admin birlikte kullanılamaz');
if (ADMIN && !process.env.VITE_NEYSEK_API_URL) console.warn('⚠ VITE_NEYSEK_API_URL verilmedi: panel sunucuya bağlanamaz (yalnız giriş ekranı açılır).');
const outDir = join(root, SUNUM ? 'dist-sunum' : ADMIN ? 'dist-admin' : 'dist-share');
const webDir = join(outDir, 'web');
const entry = join(root, SUNUM ? 'src/presentation/main.tsx' : ADMIN ? 'src/admin/main.tsx' : 'src/main.tsx');
const outName = process.env.NEYSEK_OUT || (SUNUM ? 'NEYSEK_sunum.html' : ADMIN ? 'NEYSEK_yonetim.html' : DEMO ? 'NEYSEK_gelistirici_test.html' : 'NEYSEK.html');

const env = {
  // Bilerek tek alan: başka hiçbir ortam değişkeni pakete taşınmaz.
  // --demo: geliştirici test modu (örnek veri). Dağıtılan sürüm gerçek moddadır.
  'import.meta.env': JSON.stringify({ VITE_NEYSEK_API_URL: SUNUM ? '' : (process.env.VITE_NEYSEK_API_URL ?? ''), VITE_DEMO_MODE: DEMO ? '1' : '' }),
  // Derleme sabiti: false iken demo verisi ölü kod olarak pakete girmez (bkz. src/config/mode.ts)
  'globalThis.__NEYSEK_DEMO__': DEMO ? 'true' : 'false',
  // Sunum modu yalnız --sunum derlemesinde açıktır (örnek veri yalnız src/presentation girişinden gelir)
  'globalThis.__NEYSEK_PRESENTATION__': SUNUM ? 'true' : 'false',
};

const common = {
  entryPoints: [entry],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020', 'safari15', 'chrome87', 'firefox78'],
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', ...env },
  legalComments: 'none',
  logLevel: 'warning',
  write: false,
  charset: 'utf8',
};
const ASSET_EXT = ['.jpg', '.webp', '.woff', '.woff2', '.png'];

const template = await readFile(join(root, ADMIN ? 'admin.html' : 'index.html'), 'utf8');
const toDataUri = (buf, mime) => `data:${mime};base64,${buf.toString('base64')}`;
const favicon = await readFile(join(root, 'src/assets/brand/favicon.png'));
const word = await readFile(join(root, 'src/assets/brand/logo-word.webp'));

function prepareHtml(html, { faviconHref, noscriptLogo }) {
  return html
    .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="image/png" href="${faviconHref}" />`)
    .replace(/<link rel="apple-touch-icon"[^>]*>/, `<link rel="apple-touch-icon" href="${faviconHref}" />`)
    .replace('<!--NOSCRIPT_LOGO-->', () => noscriptLogo)
    .replace(/\s*<script type="module" src="\/src\/(admin\/)?main.tsx"><\/script>/, '');
}
const escapeScript = (js) => js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

await rm(outDir, { recursive: true, force: true });
await mkdir(webDir, { recursive: true });

/* ── 1) Tek dosya ── */
const single = await build({ ...common, outdir: 'out', loader: Object.fromEntries(ASSET_EXT.map((e) => [e, 'dataurl'])) });
const js = single.outputFiles.find((f) => f.path.endsWith('.js')).text;
const css = single.outputFiles.find((f) => f.path.endsWith('.css'))?.text ?? '';
let html = prepareHtml(template, {
  faviconHref: toDataUri(favicon, 'image/png'),
  noscriptLogo: `<img src="${toDataUri(word, 'image/webp')}" alt="NEYSEK?" />`,
});
html = html
  .replace('</head>', () => `    <style>${css}</style>\n  </head>`)
  .replace('</body>', () => `    <script>${escapeScript(js)}</script>\n  </body>`);
const singlePath = join(outDir, outName);
await writeFile(singlePath, html, 'utf8');

/* ── 2) Statik hosting ── */
const web = await build({
  ...common,
  outdir: join(webDir, 'assets'),
  entryNames: 'app-[hash]',
  assetNames: '[name]-[hash]',
  publicPath: './assets',
  loader: Object.fromEntries(ASSET_EXT.map((e) => [e, 'file'])),
});
let jsName = '';
let cssName = '';
for (const f of web.outputFiles) {
  await mkdir(dirname(f.path), { recursive: true });
  await writeFile(f.path, f.contents);
  // basename: Windows'ta esbuild yolları ters eğik çizgiyle döner; split('/') tüm mutlak yolu verip
  // join(webDir, 'assets', 'C:\\…') ile yolu iki kez birleştiriyordu (ENOENT).
  if (f.path.endsWith('.js')) jsName = basename(f.path);
  if (f.path.endsWith('.css')) cssName = basename(f.path);
}
const cssPath = join(webDir, 'assets', cssName);
await writeFile(cssPath, (await readFile(cssPath, 'utf8')).replaceAll('url("./assets/', 'url("./').replaceAll('url(./assets/', 'url(./'));
const favName = `favicon-${createHash('sha1').update(favicon).digest('hex').slice(0, 8)}.png`;
await copyFile(join(root, 'src/assets/brand/favicon.png'), join(webDir, 'assets', favName));
let webHtml = prepareHtml(template, { faviconHref: `./assets/${favName}`, noscriptLogo: '' });
webHtml = webHtml
  .replace('</head>', `    <link rel="stylesheet" href="./assets/${cssName}" />\n  </head>`)
  .replace('</body>', `    <script defer src="./assets/${jsName}"></script>\n  </body>`);
await writeFile(join(webDir, 'index.html'), webHtml, 'utf8');

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
const assets = await readdir(join(webDir, 'assets'));
console.log(`✔ ${singlePath}  (${kb(Buffer.byteLength(html))})`);
console.log(`✔ ${webDir}/index.html + ${assets.length} dosya (statik hosting için; yüklenmedi)`);

/* ── 3) Yayın öncesi gizli bilgi taraması (zorunlu) ── */
if (!report(scanFiles([outDir], { dist: true }), basename(outDir))) {
  await rm(outDir, { recursive: true, force: true });
  process.exit(1);
}
