// NEYSEK uçtan uca testleri: normal ve sunum modunu esbuild ile e2e/.build/ altına derler.
// Gerçek derleme çıktılarına (dist*, dist-share, dist-sunum) dokunmaz. Normal mod sahte yerel API'ye bağlanır
// (e2e/support/mock-api.ts) — canlı Supabase'e hiçbir istek gitmez.
import { build } from 'esbuild';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'e2e', '.build');
export const API_PORT = 8799;
export const WEB_PORT = 5199;

const MODES = {
  normal: { entry: 'src/main.tsx', api: `http://127.0.0.1:${API_PORT}`, presentation: false },
  sunum: { entry: 'src/presentation/main.tsx', api: '', presentation: true },
};

export async function buildAll() {
  await rm(out, { recursive: true, force: true });
  const template = await readFile(join(root, 'index.html'), 'utf8');
  for (const [mode, m] of Object.entries(MODES)) {
    const dir = join(out, mode);
    await mkdir(dir, { recursive: true });
    await build({
      entryPoints: [join(root, m.entry)],
      bundle: true,
      outdir: join(dir, 'assets'),
      entryNames: 'app',
      publicPath: './assets',
      format: 'esm',
      jsx: 'automatic',
      loader: { '.webp': 'file', '.png': 'file', '.svg': 'file', '.jpg': 'file', '.woff2': 'file', '.woff': 'file' },
      define: {
        'process.env.NODE_ENV': '"production"',
        'import.meta.env': JSON.stringify({ DEV: false, VITE_NEYSEK_API_URL: m.api, VITE_DEMO_MODE: '' }),
        'globalThis.__NEYSEK_DEMO__': 'false',
        'globalThis.__NEYSEK_PRESENTATION__': String(m.presentation),
      },
      logLevel: 'warning',
    });
    const html = template
      .replace(/<link rel="(icon|apple-touch-icon)"[^>]*>/g, '')
      .replace('<!--NOSCRIPT_LOGO-->', '')
      .replace(/\s*<script type="module" src="\/src\/main.tsx"><\/script>/, '')
      .replace('</body>', '<link rel="stylesheet" href="./assets/app.css"><script type="module" src="./assets/app.js"></script>\n</body>');
    await writeFile(join(dir, 'index.html'), html);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await buildAll();
  console.log('e2e derlemesi hazır:', out);
}
