import { fileURLToPath } from 'node:url';
/**
 * Sunucuyu başlatır: `npm run server` (Node 22.18+; TypeScript tipleri Node tarafından ayıklanır).
 * Gizli değerler server/.env dosyasından (git'e girmez) veya barındırma panelinin gizli değişkenlerinden gelir.
 */
import { createServer } from 'node:http';
import { loadConfig } from './config.ts';
import { createApp } from './app.ts';

try {
  process.loadEnvFile(new URL('../.env', import.meta.url));
} catch {
  /* .env yoksa ortam değişkenleri kullanılır */
}

const cfg = loadConfig();
// M49.1: son başarılı sipariş bağlantıları yanıtı diskte de tutulur (yeniden başlatma + kesinti durumunda pasif kayıtlar geri gelmez)
const server = createServer(createApp(cfg, { deliveryCacheFile: fileURLToPath(new URL('../.cache/delivery.json', import.meta.url)) }));
server.requestTimeout = 15_000;
server.headersTimeout = 10_000;
server.listen(cfg.port, cfg.host, () => {
  // Yapılandırma DEĞERLERİ yazılmaz; yalnız hangi özelliklerin açık olduğu.
  console.log(
    `NEYSEK API http://${cfg.host}:${cfg.port} · supabase=${cfg.supabase ? 'açık' : 'kapalı'} · osm=${cfg.osm ? 'açık' : 'kapalı'} · gustu=${cfg.gustuEnabled ? 'açık' : 'kapalı'} · izinli köken=${cfg.allowedOrigins.length}`,
  );
});
