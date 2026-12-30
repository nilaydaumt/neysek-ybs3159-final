/**
 * NEYSEK — paylaşım (M54) için NORMAL sürümün üretim derlemesi.
 * Kök vite.config.ts'i DEĞİŞTİRMEZ; onu üretim kipinde devralır. Çıktı ayrı klasöre yazılır (paylasim/.derleme):
 * ana projenin dist/ klasörüne, sunum derlemesine ve Expo önizlemesinin derlemesine dokunulmaz.
 * Yalnız index.html (uygulamanın kendisi) derlenir: yönetim paneli ve sunum sayfası bu çıktıda YOKTUR.
 */
import { fileURLToPath } from 'node:url';
import { mergeConfig } from 'vite';
import rootConfig from '../vite.config';

const base = typeof rootConfig === 'function' ? rootConfig({ mode: 'production', command: 'build' }) : rootConfig;

export default mergeConfig(base, {
  root: fileURLToPath(new URL('..', import.meta.url)),
  cacheDir: 'node_modules/.vite-paylasim',
  build: { outDir: fileURLToPath(new URL('./.derleme', import.meta.url)), emptyOutDir: true, sourcemap: false },
});
