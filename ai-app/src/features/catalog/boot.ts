/**
 * Açılış hazırlığı (Aşama 7.2.7 · M10 + M12).
 *
 * Açılış ekranı sabit bir süre beklemez; bu işlevin sözü yerine gelince kapanır. Beklenenler YALNIZ ilk ekranın
 * gerçekten ihtiyaç duyduklarıdır:
 *   - yazı tipleri (yoksa metin önce yedek yazı tipiyle çizilip sonra değişir),
 *   - ilk ekranın büyük görseli (karşılama fotoğrafı ya da ana sayfa afişi),
 *   - oturum varsa: ana sayfanın kullandığı katalog ve işletme listesi (yanıtlar önbelleğe girer; Keşfet, arama ve
 *     restoran ekranları aynı veriyi yeniden indirmez).
 * Görünmeyen görseller beklenmez. Tek bir görselin ya da isteğin hatası açılışı engellemez (her adım hatayı yutar);
 * çağıran ayrıca 6 sn üst sınır uygular.
 */
import { IS_DEMO } from '../../config/mode';
import { api, apiConfigured } from '../../data/providers/api';

const decode = (src: string): Promise<void> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => resolve();
    img.src = src;
    if (img.decode) img.decode().then(resolve, resolve);
  });

export async function bootReady(hasSession: boolean, firstImages: string[] = []): Promise<void> {
  const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready.catch(() => undefined);
  const data =
    hasSession && !IS_DEMO && apiConfigured()
      ? [api.catalog().catch(() => undefined), api.venues({ page: 1, pageSize: 30, group: 0 }).catch(() => undefined)]
      : [];
  await Promise.all([fonts, ...firstImages.map(decode), ...data]);
}

/** Kullanıcı karşılama/giriş ekranındayken arka planda katalog ısıtılır: ana sayfaya geçiş beklemeden açılır. */
export function warmCatalog(): void {
  if (IS_DEMO || !apiConfigured()) return;
  void api.catalog().catch(() => undefined);
  void api.venues({ page: 1, pageSize: 30, group: 0 }).catch(() => undefined);
}
