// Bütçe/sıralama/asistan testleri geliştirici test modu verisiyle çalışır (gerçek modda katalog boştur).
process.env.NEYSEK_DEMO = '1';
globalThis.__NEYSEK_DEMO__ = true;
import { register } from 'node:module';
register('./asset-hooks.mjs', import.meta.url);
