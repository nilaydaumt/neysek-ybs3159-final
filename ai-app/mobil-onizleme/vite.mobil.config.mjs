/**
 * NEYSEK — telefon önizlemesi için Vite geliştirme sunucusu (Aşama 7.2.6.1).
 *
 * Kök vite.config.ts dosyasını DEĞİŞTİRMEZ; onu geliştirme (NORMAL sürüm) kipinde devralır ve yalnız şunları ekler:
 *   - Sunucu yalnız seçilen yerel ağ adresine bağlanır (0.0.0.0 değil), sabit kapı.
 *   - /api istekleri aynı kökenden alınır ve bilgisayardaki 127.0.0.1 sunucusuna aktarılır;
 *     NEYSEK sunucusu ağa hiç açılmaz, anahtarlar sunucuda kalır.
 *   - Yönetim paneli (admin.html, /api/admin), sunum sayfası, .env ve kaynak dışı klasörler ağa KAPALIDIR.
 *   - Yalnız özel ağ (10.x / 172.16–31.x / 192.168.x) ve bu bilgisayardan gelen istekler kabul edilir.
 * Yalnız "node mobil-onizleme/baslat.mjs" tarafından çalıştırılır.
 */
import { fileURLToPath } from 'node:url';
import { mergeConfig } from 'vite';
import rootConfig from '../vite.config';

const HOST = process.env.NEYSEK_MOBIL_HOST ?? '';
const PORT = Number(process.env.NEYSEK_MOBIL_VITE_PORT);
const API_PORT = Number(process.env.NEYSEK_MOBIL_API_PORT);

const PRIVATE_V4 = /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/;
if (!PRIVATE_V4.test(HOST) || !Number.isInteger(PORT) || !Number.isInteger(API_PORT)) {
  throw new Error('Bu yapılandırma yalnız "npm run mobil" (mobil-onizleme/baslat.mjs) ile kullanılır.');
}

const isAllowedClient = (addr) => {
  const a = (addr ?? '').replace(/^::ffff:/, '');
  return a === '127.0.0.1' || a === '::1' || PRIVATE_V4.test(a);
};

// Telefona yalnız uygulamanın kendisi sunulur
const ALLOWED_PREFIXES = ['/src/', '/node_modules/', '/@vite/', '/@id/', '/@react-refresh', '/api/', '/assets/'];
const isAllowedPath = (p) => {
  if (p === '/' || p === '/index.html') return true;
  // Arayüzün içe aktardığı tek sunucu-tarafı dosya: saf, gizli bilgi içermeyen arşiv listesi
  if (p === '/server/src/catalogArchive.ts') return true;
  if (/\.env|\\|\.\./i.test(p)) return false;
  if (/\/\./.test(p.replace('/node_modules/.vite-mobil/', '/'))) return false;
  if (p === '/api/admin' || p.startsWith('/api/admin/')) return false;
  if (p.startsWith('/src/admin/') || p.startsWith('/src/presentation/')) return false;
  return ALLOWED_PREFIXES.some((x) => p.startsWith(x));
};

const check = (req, res, next) => {
  const deny = (code, msg) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end(msg);
  };
  if (!isAllowedClient(req.socket.remoteAddress)) return deny(403, 'yalnız yerel ağ');
  if (req.headers.host !== `${HOST}:${PORT}`) return deny(403, 'geçersiz adres');
  let path;
  try {
    path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  } catch {
    return deny(400, 'geçersiz istek');
  }
  if (!isAllowedPath(path)) return deny(403, 'bu yol telefon önizlemesine kapalı');
  next();
};
// Aynı koruma hem canlı geliştirme sunucusunda hem de hızlı kipte (derlenmiş çıktıyı sunan önizleme sunucusu) çalışır
const guard = () => ({
  name: 'neysek-mobil-guard',
  configureServer(server) {
    server.middlewares.use(check);
  },
  configurePreviewServer(server) {
    server.middlewares.use(check);
  },
});

const base = (typeof rootConfig === 'function' ? rootConfig({ mode: 'development', command: 'serve' }) : rootConfig);

export default mergeConfig(base, {
  root: fileURLToPath(new URL('..', import.meta.url)),
  plugins: [guard()],
  // Ayrı önbellek: normal "npm run dev" ile çakışmaz
  cacheDir: 'node_modules/.vite-mobil',
  // Hızlı kip (M10): "vite build" çıktısı ayrı klasöre yazılır; ana projenin dist/ klasörüne dokunulmaz
  build: { outDir: fileURLToPath(new URL('./.derleme', import.meta.url)), emptyOutDir: true },
  preview: {
    host: HOST,
    port: PORT,
    strictPort: true,
    open: false,
    proxy: {
      '/api': { target: `http://127.0.0.1:${API_PORT}`, changeOrigin: false },
    },
  },
  server: {
    host: HOST,
    port: PORT,
    strictPort: true,
    open: false,
    proxy: {
      '/api': { target: `http://127.0.0.1:${API_PORT}`, changeOrigin: false },
    },
  },
});
