/**
 * Sunum modu kurulumu: örnek veriyi yükler ve uygulamanın API çağrılarını yerel veri katmanına yönlendirir.
 * YALNIZ src/presentation/main.tsx içe aktarır (sunum derlemesi). Normal derlemelerde bu dosya pakete girmez.
 */
import katalog from '../../fixtures/sunum/katalog.json';
import degerlendirmeler from '../../fixtures/sunum/degerlendirmeler.json';
import menulerEk from '../../fixtures/sunum/menuler-ek.json';
import { buildExtraMenus, type ExtraMenuDoc } from './menuExtra';
import type { LocalApi } from '../config/localApi';
import { createPresentationApi, type SunumCatalog, type SunumReviews } from './localApi';
import { registerImageAssignments } from '../data/images/registry';
import { SUNUM_ASSIGNED } from './gorselAtamalari';

// Aşama 7.2.5: örnek/marka menülerindeki ürünlerin sabit temsili görselleri (yalnız sunum paketinde)
registerImageAssignments(SUNUM_ASSIGNED);

// Aşama 7.0.1: menüsü olmayan şubelere marka/örnek menüler (tahmini fiyatlı, "Örnek menü"/"Marka menüsü" etiketli)
const api = createPresentationApi(katalog as unknown as SunumCatalog, degerlendirmeler as unknown as SunumReviews, Date.now, buildExtraMenus(menulerEk as unknown as ExtraMenuDoc));

const handler: LocalApi = async (path, init) => {
  const { status, body } = api.handle((init.method ?? 'GET').toUpperCase(), path);
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
};
globalThis.__NEYSEK_LOCAL_API__ = handler;
// Üst güvenli alana "Sunum Modu — Örnek Veriler" ibaresi için yer açılır (styles/base.css)
if (typeof document !== 'undefined') document.documentElement.classList.add('is-sunum');
