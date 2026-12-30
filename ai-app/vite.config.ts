import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Yerel geliştirme (npm run dev) ve statik çıktı (npm run build → dist/).
// base: './' ve hash yönlendirme → aynı çıktı file:// ile ve ileride Electron içinde de çalışır.
// Tek dosyalık paylaşım HTML'i için: npm run build:share  (scripts/build-share.mjs)
//
// SUNUM MODU geliştirme sunucusu (Aşama 7.1): npm run dev:sunum  →  vite --mode sunum
//   - Yalnız sunum.html (src/presentation/main.tsx) açılır; normal uygulama sayfaları bu sunucuda sunum.html'e
//     yönlendirilir, böylece gerçek API ile simülasyon etiketleri hiçbir zaman karışmaz.
//   - Sunum derlemesi yalnız npm run build:sunum ile yapılır; "vite build --mode sunum" bilerek engellenir.
const sunumOnly = (): Plugin => ({
  name: 'neysek-sunum-only',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const u = req.url ?? '/';
      if (u === '/' || u.startsWith('/index.html') || u.startsWith('/admin.html') || u.startsWith('/?')) {
        res.statusCode = 302;
        res.setHeader('Location', '/sunum.html');
        res.end();
        return;
      }
      next();
    });
  },
});

export default defineConfig(({ mode, command }) => {
  const sunum = mode === 'sunum';
  if (sunum && command === 'build') throw new Error('Sunum derlemesi için "npm run build:sunum" kullan (dist-sunum/).');
  return {
    plugins: sunum ? [react(), sunumOnly()] : [react()],
    // Demo (örnek veri) yalnız VITE_DEMO_MODE=1 ile açılır; aksi hâlde demo verisi pakete girmez (src/config/mode.ts)
    // Sunum modu yalnız "npm run dev:sunum" geliştirme sunucusunda ve "npm run build:sunum" derlemesinde açıktır
    define: {
      'globalThis.__NEYSEK_DEMO__': process.env.VITE_DEMO_MODE === '1' && !sunum ? 'true' : 'false',
      'globalThis.__NEYSEK_PRESENTATION__': sunum ? 'true' : 'false',
    },
    server: sunum ? { open: '/sunum.html' } : undefined,
    base: './',
    build: {
      outDir: 'dist',
      assetsInlineLimit: 0,
      target: ['es2020', 'safari15'],
    },
  };
});
