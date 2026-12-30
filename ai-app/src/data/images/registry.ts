/**
 * NEYSEK? · Merkezi yemek görseli kaydı
 *
 * Bütün bileşenler yemek görsellerini YALNIZCA buradan çözer. Her görsel bir kez içe aktarılır;
 * tek dosyalık paylaşım derlemesinde de yalnızca bir kez gömülür.
 *
 * Seçim önceliği (resolveDishImage):
 *   1) İzinli gerçek ürün fotoğrafı   — registerLicensedPhoto() ile; kaynağı ve izni kayıtlı olmalı
 *   2) Yemek kimliğiyle eşleşen yerel WebP (food-image-map.json)
 *   3) Yemek ADI ile eşleşen yerel görsel (KW)
 *   4) Menü KATEGORİSİ ile eşleşen yerel görsel (CATKW) — ileride ücretsiz/izinli alternatifler ve final aşamada
 *      üretilecek temsili görseller de LIB'e eklenerek bu basamaklardan otomatik eşleşir (kod değişmeden)
 *   5) Yemek etiketiyle kategori yedeği (CAT) — yalnız görsel gerçekten temsil edebiliyorsa
 *   6) Uygun görsel yoksa marka ikonu: yanlış yemeğin fotoğrafı GÖSTERİLMEZ (ör. çay için latte fotoğrafı yok)
 *   Bozuk bağlantıda FoodImage bir sonraki görsele, o da yoksa ikona düşer.
 *
 * Yerel kütüphane TEMSİLİ görsellerden oluşur; arayüzde "Temsili görsel" olarak işaretlenir:
 *   - assets/food/library/*.webp          → yapay zekâ ile üretilmiş (önceki aşamalar)
 *   - assets/food/library/temsili/*.webp  → Pexels Lisansı ile ücretsiz fotoğraflar (Aşama 7). Kaynak, fotoğrafçı ve lisans:
 *     data-review/gorsel-kaynaklari.json. Hiçbiri işletmenin kendi fotoğrafı DEĞİLDİR.
 * Ürün türü kuralları (TYPE_RULES) yemek adından ürünün TÜRÜNÜ bulur: Türk kahvesi ≠ filtre kahve, kruvasan ≠ tost,
 * tatlılar türlerine göre ayrı görseller. Emin olunamayan ürün için yanlış fotoğraf yerine ikon gösterilir (NO_IMAGE).
 */
import type { MealKind } from '../../domain/types';
import { ASSIGNED } from './assignments';

/** Katalog ürünü → sabit görsel (Aşama 7.2.5). Sunum modu kendi örnek menülerinin atamalarını registerImageAssignments ile ekler. */
const FIXED: Record<string, string> = { ...ASSIGNED };
export function registerImageAssignments(map: Readonly<Record<string, string>>): void {
  Object.assign(FIXED, map);
}
import img0 from '../../assets/food/library/tavuklu-kinoa-kase.webp';
import img1 from '../../assets/food/library/tavuk-sis-bulgur.webp';
import img2 from '../../assets/food/library/izgara-tavuk-salata.webp';
import img3 from '../../assets/food/library/mercimek-corba-kofte.webp';
import img4 from '../../assets/food/library/gunun-corbasi.webp';
import img5 from '../../assets/food/library/filtre-kahve-kurabiye.webp';
import img6 from '../../assets/food/library/kampus-kasesi.webp';
import img7 from '../../assets/food/library/tavuk-bowl.webp';
import img8 from '../../assets/food/library/brownie.webp';
import img9 from '../../assets/food/library/filtre-kahve.webp';
import img10 from '../../assets/food/library/latte.webp';
import img11 from '../../assets/food/library/peynirli-sandvic-cay.webp';
import img12 from '../../assets/food/library/klasik-burger.webp';
import img13 from '../../assets/food/library/burger-menu.webp';
import img14 from '../../assets/food/library/patates-kizartmasi.webp';
import img15 from '../../assets/food/library/tavuk-burger.webp';
import img16 from '../../assets/food/library/arrabbiata-penne.webp';
import img17 from '../../assets/food/library/domatesli-spagetti.webp';
import img18 from '../../assets/food/library/kremali-tavuklu-makarna.webp';
import img19 from '../../assets/food/library/ayran.webp';
import img20 from '../../assets/food/library/buyuk-tavuklu-pilav-ayran.webp';
import img21 from '../../assets/food/library/nohutlu-pilav.webp';
import img22 from '../../assets/food/library/tavuklu-pilav.webp';
import img23 from '../../assets/food/library/karidesli-wok-pilav.webp';
import img24 from '../../assets/food/library/sebzeli-noodle.webp';
import img25 from '../../assets/food/library/tavuklu-noodle.webp';
import img26 from '../../assets/food/library/falafel-durum.webp';
import img27 from '../../assets/food/library/mercimek-koftesi.webp';
import img28 from '../../assets/food/library/sebze-sote-pilav.webp';
import img29 from '../../assets/food/library/zeytinyagli-tabak.webp';
import t0 from '../../assets/food/library/temsili/turk-kahvesi.webp';
import t1 from '../../assets/food/library/temsili/espresso.webp';
import t2 from '../../assets/food/library/temsili/cappuccino.webp';
import t3 from '../../assets/food/library/temsili/kremali-kahve.webp';
import t4 from '../../assets/food/library/temsili/buzlu-latte.webp';
import t5 from '../../assets/food/library/temsili/buzlu-siyah-kahve.webp';
import t6 from '../../assets/food/library/temsili/frappe.webp';
import t7 from '../../assets/food/library/temsili/matcha-latte.webp';
import t8 from '../../assets/food/library/temsili/buzlu-matcha.webp';
import t9 from '../../assets/food/library/temsili/demleme-kahve.webp';
import t10 from '../../assets/food/library/temsili/cay.webp';
import t11 from '../../assets/food/library/temsili/bitki-cayi.webp';
import t12 from '../../assets/food/library/temsili/yesil-cay.webp';
import t13 from '../../assets/food/library/temsili/meyve-cayi.webp';
import t14 from '../../assets/food/library/temsili/sicak-cikolata.webp';
import t15 from '../../assets/food/library/temsili/salep.webp';
import t16 from '../../assets/food/library/temsili/chai-latte.webp';
import t17 from '../../assets/food/library/temsili/limonata.webp';
import t18 from '../../assets/food/library/temsili/mojito.webp';
import t19 from '../../assets/food/library/temsili/mocktail.webp';
import t20 from '../../assets/food/library/temsili/frozen.webp';
import t21 from '../../assets/food/library/temsili/smoothie.webp';
import t22 from '../../assets/food/library/temsili/milkshake.webp';
import t23 from '../../assets/food/library/temsili/portakal-suyu.webp';
import t24 from '../../assets/food/library/temsili/nar-suyu.webp';
import t25 from '../../assets/food/library/temsili/meyve-suyu.webp';
import t26 from '../../assets/food/library/temsili/su.webp';
import t27 from '../../assets/food/library/temsili/soda.webp';
import t28 from '../../assets/food/library/temsili/kola.webp';
import t29 from '../../assets/food/library/temsili/gazli-icecek.webp';
import t30 from '../../assets/food/library/temsili/ice-tea.webp';
import t31 from '../../assets/food/library/temsili/pogaca.webp';
import t32 from '../../assets/food/library/temsili/simit.webp';
import t33 from '../../assets/food/library/temsili/pizza.webp';
import t34 from '../../assets/food/library/temsili/kapak-pizza-1.webp';
import t35 from '../../assets/food/library/temsili/kapak-pizza-2.webp';
import t36 from '../../assets/food/library/temsili/sigara-boregi.webp';
import t37 from '../../assets/food/library/temsili/borek.webp';
import t38 from '../../assets/food/library/temsili/kizartma-tabagi.webp';
import t39 from '../../assets/food/library/temsili/citir-tavuk.webp';
import t40 from '../../assets/food/library/temsili/kapak-citir-tavuk.webp';
import t41 from '../../assets/food/library/temsili/kruvasan.webp';
import t42 from '../../assets/food/library/temsili/kruvasan-tabagi.webp';
import t43 from '../../assets/food/library/temsili/sahanda-yumurta.webp';
import t44 from '../../assets/food/library/temsili/sucuklu-yumurta.webp';
import t45 from '../../assets/food/library/temsili/menemen.webp';
import t46 from '../../assets/food/library/temsili/omlet.webp';
import t47 from '../../assets/food/library/temsili/kahvalti-tabagi.webp';
import t48 from '../../assets/food/library/temsili/serpme-kahvalti.webp';
import t49 from '../../assets/food/library/temsili/tabldot.webp';
import t50 from '../../assets/food/library/temsili/pasta-dilim.webp';
import t51 from '../../assets/food/library/temsili/mozaik-pasta.webp';
import t52 from '../../assets/food/library/temsili/kek.webp';
import t53 from '../../assets/food/library/temsili/tiramisu.webp';
import t54 from '../../assets/food/library/temsili/cheesecake.webp';
import t55 from '../../assets/food/library/temsili/san-sebastian.webp';
import t56 from '../../assets/food/library/temsili/magnolia.webp';
import t57 from '../../assets/food/library/temsili/sufle.webp';
import t58 from '../../assets/food/library/temsili/mus-dome.webp';
import t59 from '../../assets/food/library/temsili/dondurma.webp';
import t61 from '../../assets/food/library/temsili/yaban-mersinli-tart.webp';
import t62 from '../../assets/food/library/temsili/kapak-dondurma.webp';
import t63 from '../../assets/food/library/temsili/kapak-pide.webp';
import t64 from '../../assets/food/library/temsili/kapak-doner.webp';
import t65 from '../../assets/food/library/temsili/kapak-iskender.webp';
import t66 from '../../assets/food/library/temsili/kapak-roast-beef.webp';
import t67 from '../../assets/food/library/temsili/kapak-manti.webp';
import t68 from '../../assets/food/library/temsili/kapak-kumpir.webp';
import t69 from '../../assets/food/library/temsili/kapak-cig-kofte.webp';
import t71 from '../../assets/food/library/temsili/kapak-tavuk-sote.webp';
// Aşama 7.0.1: yeni ürün türleri ve aynı türde alternatif görseller (çeşitlilik)
import u0 from '../../assets/food/library/temsili/burger-menu-2.webp';
import u1 from '../../assets/food/library/temsili/burger-menu-3.webp';
import u2 from '../../assets/food/library/temsili/burger-2.webp';
import u3 from '../../assets/food/library/temsili/burger-3.webp';
import u4 from '../../assets/food/library/temsili/cheeseburger.webp';
import u5 from '../../assets/food/library/temsili/tavuk-sandvic.webp';
import u6 from '../../assets/food/library/temsili/tavuk-sandvic-2.webp';
import u7 from '../../assets/food/library/temsili/tavuk-kanat.webp';
import u8 from '../../assets/food/library/temsili/sogan-halkasi.webp';
import u9 from '../../assets/food/library/temsili/peynir-cubuk.webp';
import u10 from '../../assets/food/library/temsili/salgam.webp';
import u11 from '../../assets/food/library/temsili/pizza-dilim.webp';
import u12 from '../../assets/food/library/temsili/kunefe.webp';
import u13 from '../../assets/food/library/temsili/baklava.webp';
import u14 from '../../assets/food/library/temsili/sutlac.webp';
import u15 from '../../assets/food/library/temsili/profiterol.webp';
import u16 from '../../assets/food/library/temsili/adana-kebap.webp';
import u17 from '../../assets/food/library/temsili/gozleme.webp';
import u18 from '../../assets/food/library/temsili/waffle.webp';
import u19 from '../../assets/food/library/temsili/lahmacun.webp';
import u20 from '../../assets/food/library/temsili/tavuk-durum.webp';
import u21 from '../../assets/food/library/temsili/mercimek-corbasi.webp';
import u22 from '../../assets/food/library/temsili/coban-salata.webp';
import u23 from '../../assets/food/library/temsili/mevsim-salata.webp';
import u24 from '../../assets/food/library/temsili/mevsim-salata-2.webp';
import u25 from '../../assets/food/library/temsili/kasarli-tost.webp';
import u26 from '../../assets/food/library/temsili/kasarli-tost-2.webp';
import u27 from '../../assets/food/library/temsili/sandvic.webp';
import u28 from '../../assets/food/library/temsili/izgara-kofte.webp';
import u29 from '../../assets/food/library/temsili/turk-kahvesi-2.webp';
import u30 from '../../assets/food/library/temsili/turk-kahvesi-3.webp';
import u31 from '../../assets/food/library/temsili/turk-kahvesi-4.webp';
import u32 from '../../assets/food/library/temsili/latte-2.webp';
import u33 from '../../assets/food/library/temsili/latte-3.webp';
import u34 from '../../assets/food/library/temsili/filtre-2.webp';
import u35 from '../../assets/food/library/temsili/espresso-2.webp';
import u36 from '../../assets/food/library/temsili/espresso-3.webp';
import u37 from '../../assets/food/library/temsili/cappuccino-2.webp';
import u38 from '../../assets/food/library/temsili/milkshake-2.webp';
import u39 from '../../assets/food/library/temsili/milkshake-3.webp';
import u40 from '../../assets/food/library/temsili/frozen-2.webp';
import u41 from '../../assets/food/library/temsili/smoothie-2.webp';
import u42 from '../../assets/food/library/temsili/smoothie-3.webp';
import u43 from '../../assets/food/library/temsili/mocktail-2.webp';
import u44 from '../../assets/food/library/temsili/mocktail-3.webp';
import u45 from '../../assets/food/library/temsili/limonata-2.webp';
import u46 from '../../assets/food/library/temsili/bitki-cayi-2.webp';
import u47 from '../../assets/food/library/temsili/bitki-cayi-3.webp';
import u48 from '../../assets/food/library/temsili/cay-2.webp';
import u49 from '../../assets/food/library/temsili/cay-3.webp';
import u50 from '../../assets/food/library/temsili/meyve-cayi-2.webp';
import u51 from '../../assets/food/library/temsili/sicak-cikolata-2.webp';
import u52 from '../../assets/food/library/temsili/cheesecake-2.webp';
import u53 from '../../assets/food/library/temsili/pasta-dilim-2.webp';
import u54 from '../../assets/food/library/temsili/pasta-dilim-3.webp';
import u55 from '../../assets/food/library/temsili/tiramisu-2.webp';
import u56 from '../../assets/food/library/temsili/buzlu-latte-3.webp';
import u57 from '../../assets/food/library/temsili/matcha-latte-2.webp';
import u58 from '../../assets/food/library/temsili/buzlu-matcha-2.webp';
// M16.1 (8 Ara 2026): eksik ürünler için yeni temsili fotoğraflar (Pexels Lisansı; data-review/gorsel-kaynaklari.json)
import w1 from '../../assets/food/library/temsili/affogato.webp';
import w2 from '../../assets/food/library/temsili/bulgur-pilavi.webp';
import w3 from '../../assets/food/library/temsili/pirinc-pilavi.webp';
import w4 from '../../assets/food/library/temsili/dilim-pizza-tabak.webp';
import w5 from '../../assets/food/library/temsili/sarimsakli-ekmek.webp';
import w6 from '../../assets/food/library/temsili/tirnak-pide.webp';
import w7 from '../../assets/food/library/temsili/yogurt.webp';
// M16.1 (2. tur): kullanıcının sağladığı, yapay zekâ ile üretilmiş temsili görseller (Pexels DEĞİL; kayıt: gorsel-kaynaklari.json › kaynak: yapay-zeka)
import x1 from '../../assets/food/library/temsili/pilav-ustu-doner.webp';
import x2 from '../../assets/food/library/temsili/yayla-corbasi.webp';
import x3 from '../../assets/food/library/temsili/beyaz-cikolata.webp';
import x4 from '../../assets/food/library/temsili/beyaz-sicak-cikolata.webp';
import x5 from '../../assets/food/library/temsili/kazandibi.webp';
// M23 (7.3.3): kullanıcının sağladığı, yapay zekâ ile üretilmiş temsili çiğ köfte görselleri (kayıt: gorsel-kaynaklari.json › kaynak: yapay-zeka)
import y1 from '../../assets/food/library/temsili/cig-kofte-durum.webp';
import y2 from '../../assets/food/library/temsili/cig-kofte-sis.webp';
import y3 from '../../assets/food/library/temsili/cig-kofte-aile-tabagi.webp';
import y4 from '../../assets/food/library/temsili/doritoslu-tako.webp';
import v0 from '../../assets/food/library/temsili/soda-2.webp';
import v1 from '../../assets/food/library/temsili/kapak-iskender-2.webp';
import v2 from '../../assets/food/library/temsili/kremali-kahve-2.webp';
import v3 from '../../assets/food/library/temsili/kapak-kumpir-2.webp';
import v4 from '../../assets/food/library/temsili/magnolia-2.webp';
import v5 from '../../assets/food/library/temsili/kapak-pide-2.webp';
import v6 from '../../assets/food/library/temsili/kapak-pide-3.webp';
import v7 from '../../assets/food/library/temsili/buzlu-siyah-kahve-2.webp';
import v8 from '../../assets/food/library/temsili/kapak-roast-beef-2.webp';
import v9 from '../../assets/food/library/temsili/kapak-manti-2.webp';
import v10 from '../../assets/food/library/temsili/citir-tavuk-2.webp';
// M46: Tavada Tavuk'un gerçek menü tarzı (soslu tavuk + makarna + salata, çıtır küp, tavuklu penne) — Pexels, temsili
import tt0 from '../../assets/food/library/temsili/soslu-tavuk-makarna.webp';
import tt1 from '../../assets/food/library/temsili/soslu-tavuk-patates.webp';
import tt2 from '../../assets/food/library/temsili/kremali-tavuk.webp';
import tt3 from '../../assets/food/library/temsili/soslu-bonfile.webp';
import tt4 from '../../assets/food/library/temsili/tavuklu-penne.webp';
import tt5 from '../../assets/food/library/temsili/tavuklu-makarna-kase.webp';
import tt6 from '../../assets/food/library/temsili/citir-kup.webp';
import tt7 from '../../assets/food/library/temsili/citir-kup-2.webp';
import tt8 from '../../assets/food/library/temsili/citir-tavuk-serit.webp';

/** 2) food-image-map.json → paketlenmiş WebP (anahtar = yemek kimliği: restoran__yemek) */
const LIB: Record<string, string> = {
  'izgara-bowl__kinoa-bowl': img0,
  'izgara-bowl__sis-bulgur': img1,
  'izgara-bowl__tavuk-salata': img2,
  'kampus-bistro__corba-kofte': img3,
  'kampus-bistro__gunun-corbasi': img4,
  'kampus-bistro__kahve-kurabiye': img5,
  'kampus-bistro__karisik-kase': img6,
  'kampus-bistro__tavuk-bowl': img7,
  'kose-kahve__brownie': img8,
  'kose-kahve__filtre': img9,
  'kose-kahve__latte': img10,
  'kose-kahve__sandvic': img11,
  'liman-burger__klasik': img12,
  'liman-burger__menu': img13,
  'liman-burger__patates': img14,
  'liman-burger__tavuk-burger': img15,
  'makarna-atolyesi__arrabbiata': img16,
  'makarna-atolyesi__domatesli': img17,
  'makarna-atolyesi__tavuklu-kremali': img18,
  'pilavci-usta__ayran': img19,
  'pilavci-usta__buyuk-tavuklu': img20,
  'pilavci-usta__nohutlu': img21,
  'pilavci-usta__tavuklu-pilav': img22,
  'wok-sokagi__karides': img23,
  'wok-sokagi__sebzeli-noodle': img24,
  'wok-sokagi__tavuklu-noodle': img25,
  'yesil-tabak__falafel': img26,
  'yesil-tabak__mercimek-koftesi': img27,
  'yesil-tabak__sebze-sote': img28,
  'yesil-tabak__zeytinyagli': img29,
  'temsili__turk-kahvesi': t0,
  'temsili__espresso': t1,
  'temsili__cappuccino': t2,
  'temsili__kremali-kahve': t3,
  'temsili__buzlu-latte': t4,
  'temsili__buzlu-siyah-kahve': t5,
  'temsili__frappe': t6,
  'temsili__matcha-latte': t7,
  'temsili__buzlu-matcha': t8,
  'temsili__demleme-kahve': t9,
  'temsili__cay': t10,
  'temsili__bitki-cayi': t11,
  'temsili__yesil-cay': t12,
  'temsili__meyve-cayi': t13,
  'temsili__sicak-cikolata': t14,
  'temsili__salep': t15,
  'temsili__chai-latte': t16,
  'temsili__limonata': t17,
  'temsili__mojito': t18,
  'temsili__mocktail': t19,
  'temsili__frozen': t20,
  'temsili__smoothie': t21,
  'temsili__milkshake': t22,
  'temsili__portakal-suyu': t23,
  'temsili__nar-suyu': t24,
  'temsili__meyve-suyu': t25,
  'temsili__su': t26,
  'temsili__soda': t27,
  'temsili__kola': t28,
  'temsili__gazli-icecek': t29,
  'temsili__ice-tea': t30,
  'temsili__pogaca': t31,
  'temsili__simit': t32,
  'temsili__pizza': t33,
  'temsili__kapak-pizza-1': t34,
  'temsili__kapak-pizza-2': t35,
  'temsili__sigara-boregi': t36,
  'temsili__borek': t37,
  'temsili__kizartma-tabagi': t38,
  'temsili__citir-tavuk': t39,
  'temsili__kapak-citir-tavuk': t40,
  'temsili__kruvasan': t41,
  'temsili__kruvasan-tabagi': t42,
  'temsili__sahanda-yumurta': t43,
  'temsili__sucuklu-yumurta': t44,
  'temsili__menemen': t45,
  'temsili__omlet': t46,
  'temsili__kahvalti-tabagi': t47,
  'temsili__serpme-kahvalti': t48,
  'temsili__tabldot': t49,
  'temsili__pasta-dilim': t50,
  'temsili__mozaik-pasta': t51,
  'temsili__kek': t52,
  'temsili__tiramisu': t53,
  'temsili__cheesecake': t54,
  'temsili__san-sebastian': t55,
  'temsili__magnolia': t56,
  'temsili__sufle': t57,
  'temsili__mus-dome': t58,
  'temsili__dondurma': t59,
  'temsili__yaban-mersinli-tart': t61,
  'temsili__kapak-dondurma': t62,
  'temsili__kapak-pide': t63,
  'temsili__kapak-doner': t64,
  'temsili__kapak-iskender': t65,
  'temsili__kapak-roast-beef': t66,
  'temsili__kapak-manti': t67,
  'temsili__kapak-kumpir': t68,
  'temsili__kapak-cig-kofte': t69,
  // M23 (7.3.3): bu anahtarın eski fotoğrafı (Pexels #30028943) çiğ et izlenimi verdiği için KULLANIM DIŞI. Anahtar korunur
  // (katalogdaki ve canlı veritabanındaki Tatlıses kapak kaydı bu anahtarı kullanır; veri değişmez) ve büyük çiğ köfte tabağı
  // görseline yönlenir: Tatlıses'in kapağı Komagene'ninkinden (kapak-cig-kofte) farklıdır.
  'temsili__kapak-cig-kofte-2': y3,
  'temsili__kapak-tavuk-sote': t71,
  'temsili__burger-menu-2': u0,
  'temsili__burger-menu-3': u1,
  'temsili__burger-2': u2,
  'temsili__burger-3': u3,
  'temsili__cheeseburger': u4,
  'temsili__tavuk-sandvic': u5,
  'temsili__tavuk-sandvic-2': u6,
  'temsili__tavuk-kanat': u7,
  'temsili__sogan-halkasi': u8,
  'temsili__peynir-cubuk': u9,
  'temsili__salgam': u10,
  'temsili__pizza-dilim': u11,
  'temsili__affogato': w1,
  'temsili__bulgur-pilavi': w2,
  'temsili__pirinc-pilavi': w3,
  'temsili__dilim-pizza-tabak': w4,
  'temsili__sarimsakli-ekmek': w5,
  'temsili__tirnak-pide': w6,
  'temsili__yogurt': w7,
  'temsili__pilav-ustu-doner': x1,
  'temsili__yayla-corbasi': x2,
  'temsili__beyaz-cikolata': x3,
  'temsili__beyaz-sicak-cikolata': x4,
  'temsili__kazandibi': x5,
  'temsili__cig-kofte-durum': y1,
  'temsili__cig-kofte-sis': y2,
  'temsili__cig-kofte-aile-tabagi': y3,
  'temsili__doritoslu-tako': y4,
  'temsili__kunefe': u12,
  'temsili__baklava': u13,
  'temsili__sutlac': u14,
  'temsili__profiterol': u15,
  'temsili__adana-kebap': u16,
  'temsili__gozleme': u17,
  'temsili__waffle': u18,
  'temsili__lahmacun': u19,
  'temsili__tavuk-durum': u20,
  'temsili__mercimek-corbasi': u21,
  'temsili__coban-salata': u22,
  'temsili__mevsim-salata': u23,
  'temsili__mevsim-salata-2': u24,
  'temsili__kasarli-tost': u25,
  'temsili__kasarli-tost-2': u26,
  'temsili__sandvic': u27,
  'temsili__izgara-kofte': u28,
  'temsili__turk-kahvesi-2': u29,
  'temsili__turk-kahvesi-3': u30,
  'temsili__turk-kahvesi-4': u31,
  'temsili__latte-2': u32,
  'temsili__latte-3': u33,
  'temsili__filtre-2': u34,
  'temsili__espresso-2': u35,
  'temsili__espresso-3': u36,
  'temsili__cappuccino-2': u37,
  'temsili__milkshake-2': u38,
  'temsili__milkshake-3': u39,
  'temsili__frozen-2': u40,
  'temsili__smoothie-2': u41,
  'temsili__smoothie-3': u42,
  'temsili__mocktail-2': u43,
  'temsili__mocktail-3': u44,
  'temsili__limonata-2': u45,
  'temsili__bitki-cayi-2': u46,
  'temsili__bitki-cayi-3': u47,
  'temsili__cay-2': u48,
  'temsili__cay-3': u49,
  'temsili__meyve-cayi-2': u50,
  'temsili__sicak-cikolata-2': u51,
  'temsili__cheesecake-2': u52,
  'temsili__pasta-dilim-2': u53,
  'temsili__pasta-dilim-3': u54,
  'temsili__tiramisu-2': u55,
  'temsili__buzlu-latte-3': u56,
  'temsili__matcha-latte-2': u57,
  'temsili__buzlu-matcha-2': u58,
  'temsili__soda-2': v0,
  'temsili__kapak-iskender-2': v1,
  'temsili__kremali-kahve-2': v2,
  'temsili__kapak-kumpir-2': v3,
  'temsili__magnolia-2': v4,
  'temsili__kapak-pide-2': v5,
  'temsili__kapak-pide-3': v6,
  'temsili__buzlu-siyah-kahve-2': v7,
  'temsili__kapak-roast-beef-2': v8,
  'temsili__kapak-manti-2': v9,
  'temsili__citir-tavuk-2': v10,
  'temsili__soslu-tavuk-makarna': tt0,
  'temsili__soslu-tavuk-patates': tt1,
  'temsili__kremali-tavuk': tt2,
  'temsili__soslu-bonfile': tt3,
  'temsili__tavuklu-penne': tt4,
  'temsili__tavuklu-makarna-kase': tt5,
  'temsili__citir-kup': tt6,
  'temsili__citir-kup-2': tt7,
  'temsili__citir-tavuk-serit': tt8,
};

/** Görsele özel kadraj (yalnız gerektiğinde; varsayılan center) */
const POS: Record<string, string> = {
  'kampus-bistro__kahve-kurabiye': '50% 62%',
  'pilavci-usta__ayran': '50% 40%',
  // Aşama 7.2.5: kare kırpımda (Planım, öneri kartları) ürünü kadraj dışında kalan fotoğraflar
  temsili__cay: '6% 50%',
  temsili__kruvasan: '90% 50%',
  temsili__mojito: '84% 50%',
  'temsili__soda-2': '10% 50%',
};

/** Eski prototip görsel anahtarları → kütüphanedeki karşılığı */
const ALIAS: Record<string, string> = {"chicken-rice":"pilavci-usta__tavuklu-pilav","chicken-pilaf":"pilavci-usta__buyuk-tavuklu","campus-bowl":"kampus-bistro__karisik-kase","tavuk-bowl":"kampus-bistro__tavuk-bowl","lentil-kofte":"kampus-bistro__corba-kofte","fresh-table":"yesil-tabak__zeytinyagli","veggie-bowl":"yesil-tabak__sebze-sote","burger":"liman-burger__tavuk-burger","burger-plate":"liman-burger__klasik","burger-fries":"liman-burger__menu","chicken-salad":"izgara-bowl__tavuk-salata","garden-salad":"izgara-bowl__kinoa-bowl","penne":"makarna-atolyesi__arrabbiata","pasta-bowl":"makarna-atolyesi__tavuklu-kremali","wok-bowl":"wok-sokagi__tavuklu-noodle","latte":"kose-kahve__latte"};

/**
 * 3a) Ürün TÜRÜ kuralları (Aşama 7). Ad (ve gerekirse menü kategorisi) küçük harfe çevrilip sırayla denenir; ilk eşleşen
 * kazanır. Sıra önemlidir: birleşik ürünler ("Kahvaltı Tabağı + Çay + Türk Kahvesi") ve aromalı varyasyonlar
 * ("Tiramisu Latte" bir lattedir, tatlı değil) önce yakalanır. Değer null → bilerek görsel yok (ikon).
 */
const T = (k: string) => `temsili__${k}`;
const TYPE_RULES: [RegExp, string | null][] = [
  // M16.1 — içeriği doğrulanan ürünler (kaynak: işletme/marka menüleri; ayrıntı docs/GORSEL_M16_1.md)
  [/^affogato$/, T('affogato')], // Callia: "Dondurma Espresso"
  [/tırnak pide/, T('tirnak-pide')], // sade ekmek (kıymalı pide fotoğrafı DEĞİL)
  [/^yoğurt/, T('yogurt')],
  [/^pirinç pilavı/, T('pirinc-pilavi')],
  [/^bulgur pilavı/, T('bulgur-pilavi')],
  [/sarımsaklı ekmek/, T('sarimsakli-ekmek')],
  // Pizza zinciri menüleri: Combo / Şampiyon / Çocuk = PARÇA pizza + patates + içecek → parça pizza fotoğrafı;
  // Fenomen = 2 orta pizza + içecek → bütün pizzalar. (Arby's "Fırsat Menü"nün içeriği kaynakta yok → aşağıda ikon.)
  [/^(combo|şampiyon|çocuk) menü$/, T('dilim-pizza-tabak')],
  [/^fenomen menü$/, T('kapak-pizza-1')],
  // Komagene "Doritoslu Tako Menü": 2 Doritoslu çiğ köfte tako + ayran
  [/tako menü/, T('doritoslu-tako')], // M23: katlanmış tako lavaşı, çiğ köfte, tako peyniri, fasulye, sos, cips (rulo dürüm DEĞİL; tek tako = ana ürün)
  // Emin olunamayan ürünler: yanlış fotoğraf yerine ikon. Matea: Callia'da "MATE" kategorisinde, açıklaması yok (sıcak mı soğuk mu
  // belli değil). Compana: Palas'ta açıklaması yok ("Espresso Con Panna" ayrı bir ürün olarak listede).
  [/^matea$|^compana$/, null],
  // İçeriği kaynakta bulunmayan kampanya menüleri ve kütüphanede karşılığı olmayan ürünler: ikon
  [/^fırsat menü|bi' çift tatlı/, null],
  // M16.1 (2. tur) — kullanıcının sağladığı temsili görseller (yapay zekâ üretimi), ürün içeriğiyle karşılaştırılarak eşlendi:
  [/kazandibi/, T('kazandibi')],
  [/yayla çorba/, T('yayla-corbasi')], // beyaz, yoğurtlu, pirinçli çorba + nane (mercimek fotoğrafı DEĞİL)
  //   Bursa Kebap Evi: menüde "Et Döner" ve "Tavuk Döner" ayrı; adsız "Döner" et dönerdir → pilav üstünde et döner
  [/pilav üstü döner/, T('pilav-ustu-doner')],
  //   Callia "Beyaz Çikolata" (Hot Drinks) ve Palas "Beyaz Sıcak Çikolata": beyaz çikolatalı sıcak içecek (koyu sıcak çikolata DEĞİL)
  [/^beyaz çikolata$/, T('beyaz-cikolata')],
  [/^beyaz sıcak çikolata$/, T('beyaz-sicak-cikolata')],
  // Popeyes yalnız tavuk ürünü satar: mini burger menüsü dana burger fotoğrafıyla gösterilmez
  [/kalp mini burger/, 'liman-burger__tavuk-burger'],
  // Sade (meyvesiz) cheesecake görseli: kırmızı meyveli dilim değil
  [/lotus cheesecake/, T('san-sebastian')],
  // Aşama 7.2.5 — salata, "roast beef" sandviç kuralından ÖNCE yakalanır; tavuklu salata fotoğrafı kullanılmaz (kırmızı et ≠ tavuk)
  [/roast beef salata/, T('mevsim-salata-2')],
  // İçeriği açıklamada yazan tavuk burger menüsü (tavukburger + nugget + soğan halkası + patates + içecek)
  [/maxi ekonomix/, 'liman-burger__tavuk-burger'],
  // Burger zincirleri: menüler (burger + patates + içecek), tavuk sandviçleri, tekli burgerler
  [/popchicken/, T('citir-tavuk')], // lokmalık çıtır tavuk (burger değil)
  [/(chicken royale|king chicken|chicken big king|smoky|roast chicken|tavuk ?burger|tavukburger|çıtır tavuk burger)/, 'liman-burger__tavuk-burger'],
  [/(whopper|big king|beef burger|cheeseburger|hamburger|köfteburger|burger).*menü|^burger menü/, 'liman-burger__menu'],
  [/cheeseburger/, T('cheeseburger')],
  [/whopper|big king|köfteburger|king beef|double burger|klasik burger|burger/, 'liman-burger__klasik'],
  [/parça tavuk|kova/, T('kapak-citir-tavuk')],
  [/kanat/, T('tavuk-kanat')],
  [/tenders/, T('citir-tavuk')],
  [/soğan halka/, T('sogan-halkasi')],
  [/çıtır peynir|cheese stick|mozzarella/, T('peynir-cubuk')],
  [/curly|fries|tırtıklı patates|parmak çıtır patates|patates kızartma/, 'liman-burger__patates'],
  [/beef'?n|roast ?beef|biftek/, T('kapak-roast-beef')],
  [/iskender|coss buçuk|dolu dolu/, T('kapak-iskender')],
  [/et döner dürüm|pilav üstü döner/, T('kapak-doner')],
  // M23: çiğ köfte ürünleri sunum biçimine göre ayrılır (dürüm ≠ porsiyon ≠ şiş ≠ büyük tabak). Aynı ürünün gramaj seçenekleri
  // AYNI görseli kullanır (porsiyon büyüklüğü ima edilmez). Ayrıntı: docs/GORSEL_M23.md
  [/çiğ köfte şiş/, T('cig-kofte-sis')],
  [/parti boy|çiğ köfte tabağı/, T('cig-kofte-aile-tabagi')],
  [/çiğ köfte dürüm/, T('cig-kofte-durum')],
  [/çiğ köfte|cig kofte|joker porsiyon/, T('kapak-cig-kofte')],
  [/tavuk (döner )?dürüm|tavuklu dürüm/, T('tavuk-durum')],
  // Yalnız çiğ köftecilerde geçen "Dürüm Menü"/"Mega Dürüm" adları; diğer dürümler ikon kalır
  [/^(mega )?dürüm menü/, T('cig-kofte-durum')], // M23: menünün ana ürünü dürüm (üç dürümlü görsel adet uyuşmadığı için kullanılmadı)
  [/lahmacun/, T('lahmacun')],
  [/pide/, T('kapak-pide')],
  [/gözleme/, T('gozleme')],
  [/adana|urfa kebap/, T('adana-kebap')],
  [/köfte porsiyon|ızgara köfte/, T('izgara-kofte')],
  // M46 · Tavada Tavuk zinciri: sosla tavada pişmiş tavuk bonfile, pesto soslu makarna ve salata ile aynı tabakta servis edilir
  // (kaynak: markanın başka şubelerinin platform menüleri; docs/GORSEL_M46.md). Sade "tavuk sote" ayrı bir yemektir.
  [/soslu bonfile/, T('soslu-bonfile')],
  [/tavada tavuk|soslu tavuk(?!lu)|mantar tarlası|kekik tarlası|köri köri/, T('soslu-tavuk-makarna')],
  [/çıtır küp|popcorn tavuk/, T('citir-kup')],
  [/tavuklu penne/, T('tavuklu-penne')],
  [/tavuk sote/, T('kapak-tavuk-sote')],
  [/parça pizza|dilim pizza/, T('pizza-dilim')],
  [/margarita|ege \(|füme kaburga/, T('pizza')],
  [/künefe/, T('kunefe')],
  [/baklava/, T('baklava')],
  [/sütlaç/, T('sutlac')],
  [/profiterol/, T('profiterol')],
  [/waffle/, T('waffle')],
  [/şalgam/, T('salgam')],
  [/sahlep/, T('salep')],
  [/kutu içecek/, T('kola')],
  [/çoban salata/, T('coban-salata')],
  [/mevsim salata|akdeniz salata|yeşil salata/, T('mevsim-salata')],
  [/sezar/, 'izgara-bowl__tavuk-salata'],
  [/tost/, 'kose-kahve__sandvic'],
  [/tavuklu sandviç/, T('tavuk-sandvic')],
  [/sandviç/, T('sandvic')],
  [/mercimek çorba/, T('mercimek-corbasi')], // gerçek mercimek çorbası fotoğrafı (genel çorba görseli yerine)
  [/çorba/, 'kampus-bistro__gunun-corbasi'],
  // Birleşik ürünler ve kahvaltılar
  [/serpme kahvaltı/, T('serpme-kahvalti')],
  [/kahvaltı/, T('kahvalti-tabagi')],
  [/kruvasan tabağı|\+ ?kruvasan/, T('kruvasan-tabagi')],
  [/kruvasan|croissant/, T('kruvasan')],
  [/günün menüsü|tabldot/, T('tabldot')],
  // Soğuk karışık içecekler (kahveli olanlar dahil) — "Espresso Milkshake" bir milkshake'tir
  // Aşama 7.2.5 — renk/aroma uyumu: soğuk çikolata koyu, beyaz çikolata krem renkli görselle (çok renkli kavanoz fotoğrafı değil)
  [/iced white chocolate/, T('milkshake-3')],
  [/iced chocolate/, T('milkshake-2')],
  [/milkshake/, T('milkshake')],
  [/smoothie/, T('smoothie')],
  // Sarı/yeşil meyveli frozen: kırmızı frozen fotoğrafı yerine çok renkli buzlu içecek görseli
  [/(kavun|mango|elma|limon|şeftali|blueberry|böğürtlen).*frozen/, T('mocktail-2')],
  [/frozen/, T('frozen')],
  [/kahveli frappe|ice frappe/, T('frappe')],
  [/frappe/, T('smoothie')], // meyveli frappe: kahvesiz, buzlu meyve karışımı
  [/ice ?tea/, T('ice-tea')],
  // Buzlu kahveler: sütlü → buzlu latte, sütsüz → buzlu siyah kahve
  [/(^| )(iced?|ıced?|buzlu|soğuk) .*(latte|flat white|mocha)/, T('buzlu-latte')],
  [/(^| )(iced?|ıced?|buzlu) |cold brew/, T('buzlu-siyah-kahve')],
  // Sıcak süt bazlı içecekler
  [/chai|sütlü çay/, T('chai-latte')],
  [/salep|ballı süt|sıcak süt/, T('salep')],
  [/sıcak çikolata|^beyaz çikolata$/, T('sicak-cikolata')],
  // Türk kahvesi ailesi (filtre kahve görseli KULLANILMAZ)
  [/türk kahve|dibek|menengiç/, T('turk-kahvesi')],
  // Espresso ailesi
  [/con panna|viennese|mocha/, T('kremali-kahve')],
  [/cappuccino/, T('cappuccino')],
  [/latte|flat white|cafe miel|salted caramel|caramel macchiato|sütlü (nescafe|americano|filtre)/, 'kose-kahve__latte'],
  [/macchiato|cortado|espresso/, T('espresso')],
  [/v60|chemex/, T('demleme-kahve')],
  [/americano|nescafe|filtre|black eye|red eye|death eye/, 'kose-kahve__filtre'],
  // Çaylar
  [/yeşil çay|oolong|yasemin/, T('yesil-cay')],
  [/kuşburnu|hibiscus çay|^hibiscus$|orman meyveli çay|rooibos/, T('meyve-cayi')],
  [/ada çayı|papatya|ıhlamur|nane - limon|nane-limon|melisa|kış çayı|ginseng|blend|sonbahar|elma çayı/, T('bitki-cayi')], // elma çayı açık renklidir (kırmızı meyve çayı değil)
  [/oralet/, T('meyve-cayi')], // meyve aromalı sıcak içecek; demli siyah çay fotoğrafı değil
  [/(^| )çay($| )|lord grey|lady grey/, T('cay')],
  // Soğuk içecekler
  [/mojito/, T('mojito')],
  [/limonata|cool lime/, T('limonata')],
  [/berry hibiscus|herakles|kuzu kulağı|bubble gum|hermosa|aurora|asian breeze|island serenity|chili cloud|sour sorrel/, T('mocktail')],
  [/portakal|karışık duble sıkma/, T('portakal-suyu')],
  [/nar suyu/, T('nar-suyu')],
  [/havuç|elma suyu|meyve suyu/, T('meyve-suyu')], // havuç suyu: portakal dilimli fotoğraf değil, genel meyve suyu
  [/soda|churchill|sprite|gazoz/, T('soda')], // renksiz gazlı içecekler: sarı içecek fotoğrafı değil
  [/^su$|^su \d|^su \(\d/, T('su')], // M26.2: "Su (50 cl)" yazımı da su görselini alır
  [/(^| )(coca[- ]?)?cola( |$)|(^| )kola( |$)/, T('kola')], // "chocolate"/"çikolatalı" içindeki cola/kola eşleşmez
  [/schweppes|red bull/, T('gazli-icecek')],
  // Yiyecekler
  [/poğaça|pogaca/, T('pogaca')],
  [/simit/, T('simit')],
  [/pizza/, T('pizza')],
  [/sigara böre|kalem.*böre/, T('sigara-boregi')],
  [/böre/, T('borek')],
  [/kızartma tabağı/, T('kizartma-tabagi')],
  [/çıtır tavuk|tavuk (tender|strips)|nugget/, T('citir-tavuk')],
  [/sucuklu yumurta/, T('sucuklu-yumurta')],
  [/yumurta/, T('sahanda-yumurta')],
  [/menemen/, T('menemen')],
  [/omlet/, T('omlet')],
  [/döner|doner/, T('kapak-doner')],
  [/iskender/, T('kapak-iskender')],
  [/mantı|manti/, T('kapak-manti')],
  [/kumpir/, T('kapak-kumpir')],
  [/pide/, T('kapak-pide')],
  [/çiğ ?köfte|cig ?kofte/, T('kapak-cig-kofte')],
  [/roast ?beef/, T('kapak-roast-beef')],
  // Tatlılar (her tür kendi görseliyle; hepsine brownie GÖSTERİLMEZ)
  [/tiramisu/, T('tiramisu')],
  [/san sebastian/, T('san-sebastian')],
  [/cheesecake/, T('cheesecake')],
  [/magnol|lotus cup|dubai cup/, T('magnolia')],
  [/dolce triade|belçika rüyası|^redy$|^callia$|lotus dreams/, T('magnolia')], // meyve + krema + çikolatalı kup tatlılar
  [/suf+le/, T('sufle')],
  [/dome/, T('mus-dome')],
  [/mozaik/, T('mozaik-pasta')],
  [/yaban mersinli|tart/, T('yaban-mersinli-tart')],
  [/(^| )kek($| )/, T('kek')],
  [/pasta/, T('pasta-dilim')],
  [/browni/, 'kose-kahve__brownie'],
  [/dondurma/, T('dondurma')],
];
/**
 * Aşama 7.0.1 · Görsel çeşitliliği: aynı türdeki ürünler için ALTERNATİF görseller (hepsi aynı ürün türünü gösterir).
 * resolveDishImage taban anahtarı ürün kimliğine göre sabit biçimde bir alternatifle değiştirir; listelerde
 * diversify() art arda gelen kartlarda aynı fotoğrafı göstermez. İlgisiz ürüne görsel atanmaz.
 */
const ALTS: Record<string, string[]> = {
  [T('turk-kahvesi')]: [T('turk-kahvesi-2'), T('turk-kahvesi-3'), T('turk-kahvesi-4')],
  'kose-kahve__latte': [T('latte-2'), T('latte-3')],
  'kose-kahve__filtre': [T('filtre-2')],
  // Aşama 7.2.5: espresso-3 (uzakta küçücük fincan) ve citir-tavuk-2 (ne olduğu seçilemeyen koyu parçalar) havuzdan çıkarıldı; dosyalar duruyor
  [T('espresso')]: [T('espresso-2')],
  [T('cappuccino')]: [T('cappuccino-2')],
  [T('milkshake')]: [T('milkshake-2'), T('milkshake-3')],
  [T('frozen')]: [T('frozen-2')],
  [T('smoothie')]: [T('smoothie-2'), T('smoothie-3')],
  [T('mocktail')]: [T('mocktail-2'), T('mocktail-3')],
  [T('limonata')]: [T('limonata-2')],
  [T('bitki-cayi')]: [T('bitki-cayi-2'), T('bitki-cayi-3')],
  [T('cay')]: [T('cay-2'), T('cay-3')],
  [T('meyve-cayi')]: [T('meyve-cayi-2')],
  [T('sicak-cikolata')]: [T('sicak-cikolata-2')],
  [T('cheesecake')]: [T('cheesecake-2')],
  [T('pasta-dilim')]: [T('pasta-dilim-2'), T('pasta-dilim-3')],
  [T('tiramisu')]: [T('tiramisu-2')],
  [T('buzlu-latte')]: [T('buzlu-latte-3')],
  [T('matcha-latte')]: [T('matcha-latte-2')],
  [T('buzlu-matcha')]: [T('buzlu-matcha-2')],
  'liman-burger__klasik': [T('burger-2'), T('burger-3'), T('cheeseburger')],
  'liman-burger__menu': [T('burger-menu-2'), T('burger-menu-3')],
  'liman-burger__tavuk-burger': [T('tavuk-sandvic'), T('tavuk-sandvic-2')],
  [T('pizza')]: [T('kapak-pizza-1'), T('kapak-pizza-2'), T('pizza-dilim')],
  // Aşama 7.2.2: kapak-cig-kofte-2 (çiğ et görünümlü) ürün kartlarında alternatif olarak KULLANILMAZ. M23: şube kapağı olarak da kullanılmaz (LIB'de yönlendirildi)
  'kampus-bistro__gunun-corbasi': [T('mercimek-corbasi')],
  'kose-kahve__sandvic': [T('kasarli-tost'), T('kasarli-tost-2')],
  [T('mevsim-salata')]: [T('mevsim-salata-2')],
  [T('soda')]: [T('soda-2')],
  [T('kapak-iskender')]: [T('kapak-iskender-2')],
  [T('kremali-kahve')]: [T('kremali-kahve-2')],
  [T('kapak-kumpir')]: [T('kapak-kumpir-2')],
  [T('magnolia')]: [T('magnolia-2')],
  [T('kapak-pide')]: [T('kapak-pide-2'), T('kapak-pide-3')],
  [T('buzlu-siyah-kahve')]: [T('buzlu-siyah-kahve-2')],
  [T('kapak-roast-beef')]: [T('kapak-roast-beef-2')],
  [T('kapak-manti')]: [T('kapak-manti-2')],
  [T('citir-tavuk')]: [T('kapak-citir-tavuk')],
  // M46: aynı türün alternatifleri (soslu tavuk tabakları; çıtır tavuk parçaları; tavuklu makarna)
  [T('soslu-tavuk-makarna')]: [T('soslu-tavuk-patates'), T('kremali-tavuk'), T('soslu-bonfile')],
  [T('citir-kup')]: [T('citir-kup-2'), T('citir-tavuk-serit')],
  [T('tavuklu-penne')]: [T('tavuklu-makarna-kase')],
  // Aşama 7.2.5: kütüphanede bulunup havuza bağlı olmayan aynı tür görseller
  'pilavci-usta__tavuklu-pilav': ['pilavci-usta__buyuk-tavuklu'],
};

/**
 * Aşama 7.2.5 · Aroma/renk uyumu. Aynı türün alternatifleri arasında ürün adındaki aromaya uyan fotoğraflar seçilir
 * (çikolatalı milkshake'e koyu, muzluya açık renkli; margarita pizzaya etsiz, sucukluya etli fotoğraf).
 * 'any' = karışık/çok renkli fotoğraf: uyumlu fotoğraf yoksa bunlar kullanılır.
 */
type Tone = 'red' | 'yellow' | 'brown' | 'purple' | 'mint' | 'plain' | 'veg' | 'meat' | 'cheese' | 'mix' | 'chamomile' | 'herbal' | 'any';
const TONE: Record<string, Tone> = {
  [T('milkshake')]: 'any', [T('milkshake-2')]: 'brown', [T('milkshake-3')]: 'yellow',
  [T('smoothie')]: 'red', [T('smoothie-2')]: 'red', [T('smoothie-3')]: 'any',
  [T('limonata')]: 'plain', [T('limonata-2')]: 'mint',
  [T('pizza')]: 'meat', [T('pizza-dilim')]: 'meat', [T('kapak-pizza-1')]: 'veg', [T('kapak-pizza-2')]: 'veg',
  // pide: ince kıymalı · sarı kaşarlı · etli-kaşarlı dilimler
  [T('kapak-pide')]: 'meat', [T('kapak-pide-2')]: 'cheese', [T('kapak-pide-3')]: 'mix',
  // bitki çayı: taban fotoğrafta papatya çiçekleri görünür → yalnız papatya çayında
  [T('bitki-cayi')]: 'chamomile', [T('bitki-cayi-2')]: 'herbal', [T('bitki-cayi-3')]: 'herbal',
};
function toneOf(name: string, base: string): Tone | undefined {
  const n = lower(name);
  if (base === T('milkshake') || base === T('smoothie')) {
    if (/çikolata|chocolate|oreo|lotus|espresso|kahve/.test(n)) return 'brown';
    if (/muz|vanilya|kavun|bal |badem|mango|ananas|şeftali|karamel|caramel/.test(n)) return 'yellow';
    if (/blueberry|yaban mersin|böğürtlen|karadut/.test(n)) return 'purple'; // mor fotoğraf yok → çok renkli olan
    if (/çilek|vişne|orman|frambuaz|karpuz|nar/.test(n)) return 'red';
    return undefined;
  }
  if (base === T('limonata')) return /nane|cool lime/.test(n) ? 'mint' : 'plain'; // naneli şeffaf fotoğraf yalnız naneli ürünlerde
  if (base === T('bitki-cayi')) return /papatya/.test(n) ? 'chamomile' : 'herbal';
  if (base === T('kapak-pide')) return /karışık|kuşbaşı/.test(n) ? 'mix' : /kıyma/.test(n) ? 'meat' : /kaşar|peynir/.test(n) ? 'cheese' : undefined;
  if (base === T('pizza')) {
    if (/margarita|margherita|vejetaryen|ege/.test(n)) return 'veg';
    if (/sucuk|karışık|füme|kaburga|tavuk|barbekü|pepperoni|etli|kavurma|sosis|salam|jambon/.test(n)) return 'meat';
  }
  return undefined;
}
/** Bir ürün için kullanılabilir fotoğraflar: türün havuzu, varsa aromaya uyanlarla daraltılmış */
export function poolFor(k: string, name = ''): string[] {
  // Kural doğrudan bir alternatifi gösteriyorsa (ör. cheeseburger, kemikli tavuk, koyu çikolatalı içecek) o fotoğraf sabittir
  if (BASE_OF.has(k)) return [k];
  const pool = imagePool(k);
  if (pool.length < 2) return pool;
  const base = BASE_OF.get(k) ?? k;
  const tone = toneOf(name, base);
  if (!tone) return pool;
  // Aromaya uyan fotoğraflar + çok renkli/karışık olanlar ('any' her aromayı dürüstçe temsil eder); hiçbiri yoksa havuzun tamamı
  const ok = pool.filter((x) => TONE[x] === tone || TONE[x] === 'any');
  return ok.length ? ok : pool;
}
const BASE_OF = new Map<string, string>(Object.entries(ALTS).flatMap(([b, l]) => l.map((a) => [a, b] as [string, string])));
/** Bir görselin ait olduğu türün havuzu (taban + alternatifler; yalnız kütüphanede olanlar) */
export function imagePool(k: string): string[] {
  const base = BASE_OF.get(k) ?? k;
  return [base, ...(ALTS[base] ?? [])].filter((x) => !!LIB[x]);
}
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** Taban anahtar → ürün kimliğine göre SABİT alternatif (aynı ürün her ekranda aynı görseli alır) */
export function variantFor(k: string | undefined, seed: string | undefined, name = ''): string | undefined {
  if (!k || !seed) return k;
  const pool = poolFor(k, name);
  if (pool.length === 1) return pool[0];
  return pool.length > 1 ? pool[hash(seed) % pool.length] : k;
}
/**
 * Liste için çeşitlendirme: her ürün kendi sabit görselini korur; yalnız bir önceki kartla AYNI görsel denk gelirse
 * aynı türün havuzundaki bir sonraki fotoğrafa geçilir. Tür değişmez (burgere burger, çaya çay); havuzu tek
 * fotoğraf olan türlerde (ör. kumpir) tekrar kaçınılmazdır.
 */
export function diversify(keys: (string | undefined)[], ids?: (string | undefined)[]): (string | undefined)[] {
  const out: (string | undefined)[] = [];
  keys.forEach((k, i) => {
    const prev = out[i - 1];
    // Aşama 7.2.5: katalogdaki ürünlerin görseli sabittir (assignments.ts) → her ekranda aynı; burada değiştirilmez
    const id = ids?.[i];
    if (!k || k !== prev || (id && FIXED[id] === k)) return void out.push(k);
    const pool = imagePool(k);
    const next = pool.find((x) => x !== prev && x !== keys[i + 1]) ?? pool.find((x) => x !== prev);
    out.push(next ?? k);
  });
  return out;
}

/** Matcha: sıcak/soğuk ayrımı (TYPE_RULES'tan önce denenir) */
const matchaRule = (n: string) => (/(^| )(iced?|ıced?|buzlu) /.test(n) ? T('buzlu-matcha') : T('matcha-latte'));
const lower = (s: string) => s.toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();

/** Ürün türü kuralı: anahtar, null (bilerek görsel yok) ya da undefined (kural yok → eski basamaklar) */
export function typeImage(name: string, category = ''): string | null | undefined {
  // Türkçe küçük harf ("Ihlamur" → "ıhlamur") ve İngilizce küçük harf ("Ice Tea" → "ice tea") birlikte denenir
  const n = lower(name);
  const en = name.toLowerCase().replace(/\s+/g, ' ').trim();
  const hit = (re: RegExp) => re.test(n) || re.test(en);
  if (hit(/matcha/)) return matchaRule(en);
  const c = lower(category);
  // M16: adı "pizza" içermeyen pizzalar (ör. Terra Pizza › Pizzalar › "Sucuklu (Orta)") kategoriden tanınır; etli/etsiz ayrımını
  // toneOf yapar; ad kurallarından ÖNCE denenir ki "Çıtır Tavuklu" pizzaya kızarmış tavuk fotoğrafı düşmesin (vejetaryene etsiz, sucukluya etli fotoğraf). Menü/yan ürün adları bu kurala girmez.
  if (/^pizzalar?$/.test(c) && !/pizza|menü|ekmek|sos|içecek|tatlı/.test(n)) return T('pizza');
  for (const [re, k] of TYPE_RULES) if (hit(re)) return k;
  // M16: Mado kahvaltı tabağı (adı "kahvaltı" içermiyor)
  if (/kahvaltı/.test(c) && /^ballı sabah$/.test(n)) return T('kahvalti-tabagi');
  if (/türk kahve/.test(c)) return T('turk-kahvesi');
  if (/filtre kahve|brew bar/.test(c)) return 'kose-kahve__filtre';
  if (/moctail|mocktail|handmade/.test(c)) return T('mocktail');
  if (/bitki çay/.test(c)) return T('bitki-cayi');
  return undefined;
}

/** 3) Ad / kategori eşleşmesi (kimliği kütüphanede olmayan yemekler; ör. ileride API'den gelenler) */
const KW: [RegExp, string][] = [
    [/latte|kapuçino|cappuccino|espresso|mocha/i, "kose-kahve__latte"], [/kurabiye/i, "kampus-bistro__kahve-kurabiye"],
    [/filtre|kahve|americano/i, "kose-kahve__filtre"], [/brownie|kek|pasta|tatlı/i, "kose-kahve__brownie"],
    [/sandviç|sandvic|tost/i, "kose-kahve__sandvic"], [/ayran/i, "pilavci-usta__ayran"], [/patates/i, "liman-burger__patates"],
    [/tavuk ?burger|chicken burger/i, "liman-burger__tavuk-burger"], [/burger/i, "liman-burger__klasik"],
    [/falafel|dürüm|durum|wrap/i, "yesil-tabak__falafel"], [/karides|deniz/i, "wok-sokagi__karides"],
    [/tavuklu noodle/i, "wok-sokagi__tavuklu-noodle"], [/noodle|wok/i, "wok-sokagi__sebzeli-noodle"],
    [/kremalı|kremali|fettuccine/i, "makarna-atolyesi__tavuklu-kremali"], [/penne|arrabbiata/i, "makarna-atolyesi__arrabbiata"],
    [/spagetti|makarna|spaghetti/i, "makarna-atolyesi__domatesli"], [/mercimek köfte/i, "yesil-tabak__mercimek-koftesi"],
    [/çorba|corba/i, "kampus-bistro__gunun-corbasi"], [/şiş|sis|bulgur/i, "izgara-bowl__sis-bulgur"], [/kinoa/i, "izgara-bowl__kinoa-bowl"],
    [/salata/i, "izgara-bowl__tavuk-salata"], [/nohut/i, "pilavci-usta__nohutlu"], [/tavuklu pilav|tavuk pilav/i, "pilavci-usta__tavuklu-pilav"],
    [/sote|sebze/i, "yesil-tabak__sebze-sote"], [/zeytinyağ|zeytinyag/i, "yesil-tabak__zeytinyagli"], [/köfte|kofte/i, "kampus-bistro__corba-kofte"],
    [/bowl|kase/i, "kampus-bistro__tavuk-bowl"], [/pilav/i, "pilavci-usta__tavuklu-pilav"]
  ];
/** Bu adlar için kütüphanede uygun görsel yok → final aşamada üretilecek; o zamana dek ikon gösterilir */
const NO_LIBRARY_MATCH = /pizza|lahmacun|pide|döner|doner|kebap|iskender|mantı|manti|kumpir|poğaça|pogaca|simit|börek|böreğ|borek|boreg|açma|gözleme|menemen|omlet|çay\b|cay\b|limonata|smoothie|milkshake|dondurma/i;

/** 4) Menü kategorisi → görsel (yalnız görsel o kategoriyi dürüstçe temsil ediyorsa) */
const CATKW: [RegExp, string][] = [
  [/espresso|latte|kahve|coffee|frappe|brew|demleme|filtre/i, "kose-kahve__latte"],
  // Not (Aşama 7): "tatlı" ve "kahvaltı/atıştırmalık" kategori yedekleri kaldırıldı — bilinmeyen bir tatlıya brownie,
  // bir kahvaltı ürününe tost fotoğrafı atanıyordu. Bu ürünler artık türlerine göre TYPE_RULES ile eşleşir.
  [/tost|sandviç|sandvic/i, "kose-kahve__sandvic"],
  [/çorba|corba/i, "kampus-bistro__gunun-corbasi"], [/salata/i, "izgara-bowl__tavuk-salata"],
  [/burger/i, "liman-burger__klasik"], [/pilav/i, "pilavci-usta__tavuklu-pilav"], [/makarna/i, "makarna-atolyesi__domatesli"],
];
/** 5) Etiket yedeği. "cafe" BİLEREK yok: kafe menüsündeki çay, limonata, tatlı gibi ürünlere latte fotoğrafı atanmaz. */
const CAT: Record<string, string> = { soup:"kampus-bistro__gunun-corbasi", fastfood:"liman-burger__klasik", seafood:"wok-sokagi__karides", vegetarian:"yesil-tabak__zeytinyagli", chicken:"kampus-bistro__tavuk-bowl", homestyle:"pilavci-usta__tavuklu-pilav", turkish:"pilavci-usta__tavuklu-pilav", world:"makarna-atolyesi__domatesli" };

/** Öğün türü → temsili görsel (kullanıcı henüz yemek seçmediyse). null = marka ikonu. */
const MEAL: Record<MealKind, string | null> = { breakfast:"temsili__kahvalti-tabagi", lunch:"pilavci-usta__tavuklu-pilav", dinner:"izgara-bowl__sis-bulgur", snack:"kose-kahve__brownie", coffee:"kose-kahve__latte", custom:null, reserve:null };

/** 1) İzinli gerçek ürün fotoğrafları: { id: url } — yalnız kullanım izni doğrulanmış kaynaklar */
const LICENSED: Record<string, string> = {};
/** Yönetim panelinden yüklenen TEMSİLİ görseller (işletmeye ait değil): "Temsili görsel" etiketi korunur */
const UPLOADED_REP = new Set<string>();

const key = (k?: string | null): string | undefined =>
  !k ? undefined : LICENSED[k] || LIB[k] ? k : ALIAS[k] ?? k;

export function hasImage(k?: string | null): boolean {
  const r = key(k);
  return !!(r && (LICENSED[r] || LIB[r]));
}
export function imageSrc(k?: string | null): string {
  const r = key(k);
  return (r && (LICENSED[r] || LIB[r])) || '';
}
export function imagePosition(k?: string | null): string {
  const r = key(k);
  return (r && POS[r]) || '50% 50%';
}
/** Yerel kütüphane görseli mi (yapay zekâ ile üretilmiş temsili görsel)? */
export function isRepresentative(k?: string | null): boolean {
  const r = key(k);
  return !!(r && ((LIB[r] && !LICENSED[r]) || UPLOADED_REP.has(r)));
}
/** Kaynağı ve kullanım izni doğrulanmış gerçek ürün fotoğrafı (ya da panelden yüklenen temsili görsel) kaydet. */
export function registerLicensedPhoto(id: string, url: string, representative = false): void {
  if (!id || !url) return;
  LICENSED[id] = url;
  if (representative) UPLOADED_REP.add(id);
  else UPLOADED_REP.delete(id);
}

export interface DishImageInput {
  id?: string;
  name?: string;
  tags?: readonly string[];
  /** Menü kategorisi (ör. "Soğuk Kahveler") — 4. basamak için */
  category?: string;
  /** Kaynağın verdiği fotoğraf; yalnız `photoLicensed` true ise kullanılır */
  photoUrl?: string;
  photoLicensed?: boolean;
}

/** Bir yemek için görsel anahtarı: izinli fotoğraf → kimlik → ad/kategori → (eski anahtar) → yok (marka ikonu) */
export function resolveDishImage(d: DishImageInput | undefined, legacy?: string): string | undefined {
  if (!d) return legacy;
  if (d.photoUrl && d.photoLicensed && d.id) {
    LICENSED[d.id] = d.photoUrl;
    return d.id;
  }
  if (d.id && LIB[d.id]) return d.id;
  // Aşama 7.2.5: katalog ürünlerinin SABİT görseli (scripts/gorsel-ata.ts üretir). Aynı ürün ana sayfa, Keşfet, detay,
  // Planım ve Yemek Asistanı'nda aynı görseli alır; menü içinde tekrarlar dengelenmiştir. '' = bilerek yer tutucu.
  if (d.id && Object.prototype.hasOwnProperty.call(FIXED, d.id)) {
    const a = FIXED[d.id];
    if (!a) return undefined;
    if (LIB[a]) return a;
  }
  return resolveUnassigned(d, legacy);
}
/** Sabit atama olmadan çözüm (yeni/dinamik ürünler ve atama betiği için) */
export function resolveUnassigned(d: DishImageInput, legacy?: string): string | undefined {
  const name = String(d.name ?? '');
  const typed = typeImage(name, String(d.category ?? ''));
  if (typed !== undefined) return typed ? variantFor(typed, d.id, name) : undefined;
  for (const [re, k] of KW) if (re.test(name)) return k;
  // Kütüphanede karşılığı OLMAYAN yemekler: kategori yedeğine düşüp yanlış fotoğraf (ör. pizzaya tost) almasın
  if (NO_LIBRARY_MATCH.test(name)) return undefined;
  const category = String(d.category ?? '');
  for (const [re, k] of CATKW) if (re.test(category)) return k;
  for (const t of d.tags ?? []) if (CAT[t]) return CAT[t];
  return legacy && hasImage(legacy) ? legacy : undefined;
}

export function mealImageKey(kind: MealKind): string | null {
  return Object.prototype.hasOwnProperty.call(MEAL, kind) ? MEAL[kind] : null;
}

export const libraryIds = (): string[] => Object.keys(LIB);
