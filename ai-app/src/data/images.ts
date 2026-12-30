import m50_burger from '../assets/banner/m50/burger.webp';
import m50_feslegen from '../assets/banner/m50/feslegen.webp';
import m50_patates1 from '../assets/banner/m50/patates1.webp';
import m50_patates2 from '../assets/banner/m50/patates2.webp';
import m50_patates3 from '../assets/banner/m50/patates3.webp';
import m50_pizza from '../assets/banner/m50/pizza.webp';
import m50_susi from '../assets/banner/m50/susi.webp';
import m50_takvim from '../assets/banner/m50/takvim.webp';
import m50_sayfa from '../assets/banner/m50/sayfa.webp';
import m50_cuzdan from '../assets/banner/m50/cuzdan.webp';
import m50_kahve from '../assets/banner/m50/kahve.webp';
import m50_kruvasan from '../assets/banner/m50/kruvasan.webp';
import m50_lira from '../assets/banner/m50/lira.webp';
import m50_sepet from '../assets/banner/m50/sepet.webp';
import m50_kulp from '../assets/banner/m50/kulp.webp';
import m50_kumas from '../assets/banner/m50/kumas.webp';
import m50_paket from '../assets/banner/m50/paket.webp';
/**
 * Marka ve karşılama görselleri. Yemek görselleri için: ./images/registry.ts (merkezi kayıt).
 */
export { default as logoFull } from '../assets/brand/logo-full.webp';
/** Aynı orijinal tam logo, yüksek çözünürlük (marka/NEYSEK_logo_tam_seffaf.png → WebP; yeniden çizilmedi) — giriş ekranı */
export { default as logoFullHd } from '../assets/brand/logo-full-hd.webp';
export { default as logoSymbol } from '../assets/brand/logo-symbol.webp';
export { default as logoWord } from '../assets/brand/logo-word.webp';
/** Eski karşılama sahnesindeki kase (Aşama 7.2.1'den beri kullanılmıyor; dosya kütüphanede kalır). */
export { default as heroBowl } from '../assets/food/hero-bowl.webp';
/** Aşama 7.2.1 · Giriş ekranı fotoğrafı (NEYSEK için hazırlanmış görsel; kullanıcı sağladı — kayıt: data-review/gorsel-kaynaklari.json › ozel) */
export { default as welcomeBurger1200 } from '../assets/welcome/giris-burger-1200.webp';
export { default as welcomeBurger800 } from '../assets/welcome/giris-burger-800.webp';
/** Aşama 7.2.5 · "Bugün ne yesek?" afişi: kullanıcının sağladığı tasarım referansından ayrılan kâse kompozisyonu (kayıt: data-review/gorsel-kaynaklari.json › ozel) */
export { default as heroBannerBowl } from '../assets/banner/afis-kase.webp';
/** M50 afiş katmanları: kullanıcının sağladığı şeffaf görseller (yapay zekâyla üretilmiş; docs/M50_AFISLER.md) */
export const M50_ART = { burger: m50_burger, feslegen: m50_feslegen, patates1: m50_patates1, patates2: m50_patates2, patates3: m50_patates3, pizza: m50_pizza, susi: m50_susi, takvim: m50_takvim, sayfa: m50_sayfa, cuzdan: m50_cuzdan, kahve: m50_kahve, kruvasan: m50_kruvasan, lira: m50_lira, sepet: m50_sepet, kulp: m50_kulp, kumas: m50_kumas, paket: m50_paket } as const;
