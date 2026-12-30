/**
 * M48 · Markaların KENDİ sitelerinde yayımladığı besin değerleri (26.12.2026'da okundu).
 * Yalnız kaynakta açıkça yazan değerler buradadır; yazmayan alan boş bırakılır ve ekranda tahminle (≈) tamamlanır.
 * "note" olan satırlar resmî bileşen değerlerinin TOPLAMIDIR (ör. sandviç + orta patates + orta Coca-Cola);
 * içecek ya da yan ürün seçimi değişirse toplam da değişir.
 * TAB Gıda markaları (Burger King, Popeyes, Arby's) sitelerinde alerjen tablosu yayımlamıyor: alerjen alanı bu yüzden boştur.
 */
import type { AllergenId } from '../../lib/foodProfile';

export interface OfficialItem {
  kcal?: number;
  ingredients?: string[];
  /** Kaynağın bu ürün için AÇIKÇA yazdığı alerjenler (doğrulanmış). Yoksa alan boş bırakılır; benzer üründen kopyalanmaz. */
  allergens?: AllergenId[];
  /** Kaynağın "içerebilir / eser miktarda" dediği alerjenler (çapraz temas) */
  traces?: AllergenId[];
  note?: string;
  url?: string;
}
export interface OfficialSource {
  title: string;
  url: string;
  /** Bizim okuduğumuz (kontrol) tarih */
  readAt: string;
  /** Kaynağın kendi üzerinde yazan güncelleme tarihi (varsa) */
  sourceDate?: string;
  /**
   * M57.2 · Kaynak, listede YAZMAYAN alerjenlerin çapraz temasla da bulunmadığını açıkça beyan ediyorsa true.
   * Beyan yoksa (varsayılan) listede bulunmayan alerjen "yok" sayılmaz: sonuç "İçeriği doğrula"dır.
   */
  crossContactCovered?: boolean;
  items: Record<string, OfficialItem>;
}

const SUM = 'Resmî bileşen değerlerinin toplamı; içecek seçimine göre değişir.';
const PIECES = 'Resmî parça başı değerden hesaplandı.';

export const OFFICIAL: Record<string, OfficialSource> = {
  'bnd-liman-avm-burger-king': {
    title: 'Burger King Türkiye — Besin Değerleri',
    url: 'https://www.burgerking.com.tr/besin-degerleri',
    readAt: '2026-12-26',
    items: {
      'Whopper®': { kcal: 764.66 },
      'Big King®': { kcal: 600.69 },
      'Köfteburger®': { kcal: 357.7, ingredients: ['köfteburger eti', 'susamlı sandviç ekmeği', 'salatalık turşusu', 'ketçap', 'mayonez', 'marul'] },
      'King Chicken®': { kcal: 490.53 },
      "BK King Nuggets® 6'lı": { kcal: 206.23 },
      "BK King Nuggets® 9'lu": { kcal: 309.34 },
      "Çıtır Peynir 6'lı": { kcal: 413.52 },
      'Patates Kızartması (Orta)': { kcal: 334.81 },
      'Whopper® Menü': { kcal: 1279.47, note: 'Whopper® + orta patates + orta Coca-Cola (resmî toplam).' },
      'Big King® Menü': { kcal: 1115.5, note: 'Big King® + orta patates + orta Coca-Cola (resmî toplam).' },
      'King Chicken® Menü': { kcal: 1005.34, note: 'King Chicken® + orta patates + orta Coca-Cola (resmî toplam).' },
      'Chicken Royale® Menü': { kcal: 1110.01, note: 'Chicken Royale® + orta patates + orta Coca-Cola (resmî toplam).', ingredients: ['Chicken Royale® eti', 'susamlı sandviç ekmeği', 'mayonez', 'marul', 'patates kızartması', 'içecek'] },
      'Double Whopper® Menü': { kcal: 1100.27 + 334.81 + 180, note: SUM },
      'King Beef Burger Menü': { kcal: 1283.35 + 334.81 + 180, note: SUM },
      'Chicken Big King® Menü': { kcal: 671.35 + 334.81 + 180, note: SUM },
    },
  },
  'bnd-liman-avm-popeyes': {
    title: 'Popeyes Türkiye — ürün sayfaları (Kalori ve Besin Değerleri)',
    url: 'https://www.popeyes.com.tr',
    readAt: '2026-12-26',
    items: {
      Popchicken: { kcal: 692.5, url: 'https://www.popeyes.com.tr/urunler/sandvicler-ve-salatalar/popchicken' },
      'Popchicken Menü': { kcal: 1209.6, note: 'Popchicken + ek lezzet + içecek (resmî toplam).', url: 'https://www.popeyes.com.tr/urunler/menuler/sandvic-ve-salata-menuleri/popchicken-menu' },
      'Smoky XL Sandviç Menü': { kcal: 1397.9, note: 'Smoky XL Sandviç + orta patates + orta Coca-Cola (resmî toplam).', url: 'https://www.popeyes.com.tr/urunler/menuler/sandvic-ve-salata-menuleri/smoky-xl-sandvic-menu' },
      "Soğan Halkası (12'li)": { kcal: 426.57, url: 'https://www.popeyes.com.tr/urunler/ek-lezzetler-ve-yan-urunler/yan-urunler/sogan-halkasi' },
      'Patates Kızartması (Orta)': { kcal: 312 },
      "3'lü Tenders Menü": { kcal: 3 * 116.48 + 312 + 180, note: `${PIECES} ${SUM}` },
      '4 Parça Acılı Kanat Menü': { kcal: 4 * 121.2 + 312 + 180, note: `${PIECES} ${SUM}` },
      '7 Parça Acılı Kanat Menü': { kcal: 7 * 121.2 + 312 + 180, note: `${PIECES} ${SUM}` },
      "10'lu Nuggets Menü": { kcal: (92.2 / 4) * 10 + 312 + 180, note: `${PIECES} ${SUM}` },
      "15'li Nuggets Menü": { kcal: (92.2 / 4) * 15 + 312 + 180, note: `${PIECES} ${SUM}` },
    },
  },
  'bnd-liman-avm-arbys': {
    title: "Arby's Türkiye — ürün sayfaları (Kalori ve Besin Değerleri)",
    url: 'https://www.arbys.com.tr',
    readAt: '2026-12-26',
    items: {
      "Beef'n Cheddar": { kcal: 471.72, ingredients: ['roast beef', 'eritilmiş cheddar peyniri', 'red ranch sos', 'soğanlı ekmek'], url: 'https://www.arbys.com.tr/urunler/kirmizi-et-urunleri/roast-beef/beef-n-cheddar-sandvic' },
      "Beef'n Cheddar XL": { kcal: 593.08, ingredients: ['roast beef', 'eritilmiş cheddar peyniri', 'red ranch sos', 'soğanlı ekmek'], url: 'https://www.arbys.com.tr/urunler/kirmizi-et-urunleri/roast-beef/beef-n-cheddar-xl' },
      'Roast Beef Deluxe': { kcal: 451.1, ingredients: ['roast beef', 'susamlı ekmek', 'domates', 'marul', 'soğan', 'ketçap', 'mayonez', 'hardal', 'turşu'], url: 'https://www.arbys.com.tr/urunler/kirmizi-et-urunleri/roast-beef/roast-beef-deluxe-sandvic' },
      'Curly Fries (Orta)': { kcal: 231.68, url: 'https://www.arbys.com.tr/urunler/yan-urunler-ve-patatesler/patatesler/curly-fries' },
      'Tırtıklı Patates (Orta)': { kcal: 161.6, url: 'https://www.arbys.com.tr/urunler/yan-urunler-ve-patatesler/patatesler/tirtikli-patates' },
      "Cheese Sticks (4'lü)": { kcal: (540.54 / 6) * 4, note: PIECES, url: 'https://www.arbys.com.tr/urunler/yan-urunler-ve-patatesler/yan-urunler/cheese-sticks' },
      "Beef'n Cheddar Menü": { kcal: 471.72 + 161.6 + 180, note: SUM },
      'Roast Beef Deluxe Menü': { kcal: 451.1 + 161.6 + 180, note: SUM },
    },
  },
  // M57 · Baydöner'in kendi sitesindeki alerjen sayfası (sayfadaki güncelleme tarihi 20.11.2026; 27.12.2026'da okundu).
  // Yalnız sayfada ADIYLA geçen ürünler işlendi. Sayfada geçmeyenler (Acılı Atom İskender, Tırnak Pide, menüler, içecekler) boş bırakıldı:
  // menü = birden çok bileşen; tek bileşenin doğrulanmış olması menüyü doğrulamaz. Sayfada çapraz temas uyarısı yoktur.
  'bnd-liman-avm-baydoner': {
    title: 'Baydöner — Alerjen Bilgileri',
    url: 'https://www.baydoner.com/alerjen-bilgileri',
    readAt: '2026-12-27',
    sourceDate: '2026-11-20',
    items: {
      'Tek İskender': { allergens: ['gluten', 'milk'] },
      '1,5 İskender': { allergens: ['gluten', 'milk'] },
      'Yoğurt (150 g)': { allergens: ['milk'] },
      Sufle: { allergens: ['egg', 'milk', 'gluten', 'soy', 'treenuts'] },
      "2'li Sufle": { allergens: ['egg', 'milk', 'gluten', 'soy', 'treenuts'] },
    },
  },
  'bnd-liman-avm-terra-pizza': {
    title: 'Terra Pizza — ürün açıklamaları (Migros Yemek marka sayfaları)',
    url: 'https://www.migros.com.tr/yemek/terra-pizza-pizza-pizza-alanya-saray-mah-st-337db',
    readAt: '2026-12-26',
    items: {
      'Margarita (Orta)': { ingredients: ['pizza sosu', 'mozzarella peyniri'], allergens: ['gluten', 'milk'] },
      'Vejetaryen (Orta)': { ingredients: ['pizza sosu', 'mozzarella peyniri', 'beyaz peynir', 'patlıcan', 'mantar', 'mısır', 'yeşil biber', 'kırmızı köz biber', 'siyah zeytin', 'soğan'], allergens: ['gluten', 'milk'] },
      'Combo Menü': { ingredients: ['büyük dilim pizza (pizza sosu, mozzarella, sosis, mantar)', 'patates kızartması'], allergens: ['gluten', 'milk', 'soy'] },
    },
  },
};
