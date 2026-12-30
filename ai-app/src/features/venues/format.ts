import { registerLicensedPhoto } from '../../data/images/registry';
import { apiBase } from '../../data/providers/api';
/**
 * Gerçek mekân (OSM) verisini mevcut kartlara uygun metne çevirir. Veri UYDURULMAZ:
 * bilinmeyen alan "bilinmiyor" olarak gösterilir; çalışma saatinden açık/kapalı çıkarımı yapılmaz.
 */
import type { Venue, VenueCategory } from '../../data/providers/types';

export const CATEGORY_LABEL: Record<VenueCategory, string> = {
  restaurant: 'Restoran',
  cafe: 'Kafe',
  fast_food: 'Fast food',
  food_court: 'Yemek alanı',
};

const CUISINE_TR: Record<string, string> = {
  turkish: 'Türk mutfağı', kebab: 'Kebap', pizza: 'Pizza', coffee_shop: 'Kahve', seafood: 'Deniz ürünleri', fish: 'Balık',
  burger: 'Burger', sandwich: 'Sandviç', steak_house: 'Et lokantası', chicken: 'Tavuk', sushi: 'Suşi', breakfast: 'Kahvaltı',
  cake: 'Pasta', ice_cream: 'Dondurma', italian: 'İtalyan', pasta: 'Makarna', tea: 'Çay', toast: 'Tost', tost: 'Tost',
  bosnian: 'Boşnak', georgian: 'Gürcü', cheburek: 'Çiğ börek', popcorn: 'Patlamış mısır', regional: 'Yöresel', doner: 'Döner',
  pide: 'Pide', lahmacun: 'Lahmacun', meatball: 'Köfte', dessert: 'Tatlı', bakery: 'Fırın', asian: 'Asya', chinese: 'Çin',
  international: 'Uluslararası', soup: 'Çorba', friture: 'Kızartma', bagel: 'Simit', waffle: 'Waffle', tantuni: 'Tantuni',
  homestyle: 'Ev yemekleri', vegan: 'Vegan', vegetarian: 'Vejetaryen', cig_kofte: 'Çiğ köfte', manti: 'Mantı', kumpir: 'Kumpir', rice: 'Pilav',
};
export const cuisineLabel = (c: string) => CUISINE_TR[c] ?? c.replace(/_/g, ' ');

export function venueSubtitle(v: Venue): string {
  const cat = v.category ? CATEGORY_LABEL[v.category] : 'İşletme';
  return v.cuisines.length ? `${cat} · ${v.cuisines.slice(0, 3).map(cuisineLabel).join(', ')}` : `${cat} · mutfak türü bilinmiyor`;
}

/**
 * Kuş uçuşu mesafe metni — YALNIZ gerçek (GPS) konum varsa. Yaklaşık konum (~100 m) olduğundan 50 m'ye
 * yuvarlanır ve "≈" ile gösterilir; 100 m altı "100 m'den yakın". Yürüme mesafesi/süresi DEĞİLDİR.
 */
export function formatDistance(m: number | null | undefined): string | null {
  if (m == null) return null;
  if (m < 100) return "≈ 100 m'den yakın";
  if (m < 1000) return `≈ ${Math.round(m / 50) * 50} m`;
  return `≈ ${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

const DAYS: [RegExp, string][] = [
  [/\bMo\b/g, 'Pzt'], [/\bTu\b/g, 'Sal'], [/\bWe\b/g, 'Çar'], [/\bTh\b/g, 'Per'], [/\bFr\b/g, 'Cum'], [/\bSa\b/g, 'Cmt'], [/\bSu\b/g, 'Paz'],
  [/\bPH\b/g, 'Resmî tatil'], [/\boff\b/g, 'kapalı'], [/\bclosed\b/g, 'kapalı'],
];
/**
 * M44 · Restoran kartındaki kısa saat: yalnız kaynakta yazan TEK ve net aralık ("10:00–01:00") gösterilir.
 * Gün gün değişen, belirsiz ("AVM saatlerine tabidir") ya da bilinmeyen saatlerde null döner → kartta saat satırı hiç çıkmaz
 * ("Saat bilinmiyor" yazılmaz, tahmin yürütülmez). Tam metin restoran detayındadır.
 */
export function cardHours(oh: string | null | undefined): string | null {
  if (!oh) return null;
  if (oh.trim() === '24/7') return '24 saat açık';
  const m = oh.match(/\b\d{1,2}:\d{2}\s*[–-]\s*\d{1,2}:\d{2}\b/g);
  if (!m) return null;
  const uniq = [...new Set(m.map((x) => x.replace(/\s/g, '').replace('-', '–')))];
  return uniq.length === 1 ? uniq[0] : null;
}

/** OSM opening_hours → okunur Türkçe (yorum/çıkarım yok; yalnız gün kısaltmaları çevrilir). */
export function openingHoursText(oh: string | null): string | null {
  if (!oh) return null;
  if (oh.trim() === '24/7') return 'Her gün 24 saat';
  let s = oh;
  for (const [re, tr] of DAYS) s = s.replace(re, tr);
  return s.replace(/;\s*/g, ' · ');
}

/**
 * Temsili görsel: yalnız mutfak/kategori açıkça eşleşirse kütüphaneden; aksi hâlde görsel yok (ikon).
 * Her zaman "Temsili görsel" etiketiyle gösterilir; işletmenin kendi fotoğrafı değildir.
 */
const pick = (id: string, pool: string[]) => {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
};
/** Aynı türdeki işletmeler farklı kapak alsın diye, kimliğe göre sabit seçilen havuzlar (hepsi TEMSİLİ). */
const POOLS = {
  cafe: ['kose-kahve__latte', 'kose-kahve__filtre', 'kampus-bistro__kahve-kurabiye', 'kose-kahve__brownie', 'kose-kahve__sandvic'],
  burger: ['liman-burger__klasik', 'liman-burger__menu', 'liman-burger__tavuk-burger'],
  pasta: ['makarna-atolyesi__domatesli', 'makarna-atolyesi__arrabbiata', 'makarna-atolyesi__tavuklu-kremali'],
  rice: ['pilavci-usta__tavuklu-pilav', 'pilavci-usta__nohutlu'],
  homestyle: ['kampus-bistro__corba-kofte', 'kampus-bistro__gunun-corbasi'],
};
/**
 * Temsili kapak: yalnız mutfak/kategori açıkça eşleşirse kütüphaneden, kimliğe göre havuzdan seçilir; aksi hâlde
 * görsel yok (ikon). Her zaman "Temsili görsel" etiketiyle gösterilir; işletmenin kendi fotoğrafı DEĞİLDİR.
 */
export function representativeImage(v: Venue): string | undefined {
  // 1) Sunucudaki KALICI kapak eşlemesi (işletme kimliğine bağlı; aynı kategoride tekrar etmez)
  if (v.cover) {
    if (v.cover.kind === 'library') return v.cover.key;
    if (v.cover.kind === 'licensed_photo') {
      // Panelden yüklenen görsel NEYSEK sunucusu üzerinden gelir (/api/media/…); Supabase adresi istemciye verilmez
      registerLicensedPhoto(`cover:${v.id}`, v.cover.url.startsWith('/api/') ? apiBase() + v.cover.url : v.cover.url, v.cover.representative);
      return `cover:${v.id}`;
    }
    return undefined; // uygun görsel yok → marka ikonu (yanıltıcı fotoğraf gösterilmez)
  }
  // 2) Eski istemci yedeği: mutfak türüne göre kimlikten sabit seçim
  const c = new Set(v.cuisines);
  if (c.has('burger')) return pick(v.id, POOLS.burger);
  if (c.has('pasta') || c.has('italian')) return pick(v.id, POOLS.pasta);
  if (c.has('rice')) return pick(v.id, POOLS.rice);
  if (c.has('homestyle')) return pick(v.id, POOLS.homestyle);
  if (c.has('sandwich') || c.has('toast') || c.has('tost')) return 'kose-kahve__sandvic';
  if (c.has('coffee_shop') || v.category === 'cafe') return pick(v.id, POOLS.cafe);
  return undefined;
}

/** Mahalle: koordinatlı kayıtta OSM mahallesi, yoksa adres içindeki "Mahallesi/Mah." parçası; bilinmiyorsa null. */
export function venueArea(v: Venue): string | null {
  return v.location?.area ?? v.address?.split(',').map((p) => p.trim()).find((p) => /mah/i.test(p)) ?? null;
}
