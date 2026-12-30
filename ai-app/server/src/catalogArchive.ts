/**
 * Aşama 7.2.4.2 · Katalog arşivi (geri alınabilir yayından kaldırma).
 *
 * Buradaki şubeler AKTİF katalogdan çıkarılır: liste, arama, öneriler, Keşfet, Yemek Asistanı, haftalık seçim ve detay
 * (404) bunları göstermez. Veri SİLİNMEZ: `server/data/verified-bandirma.json`, sunum fikstürleri ve canlı veritabanı
 * kayıtları yerinde kalır. Geri almak için kaydı bu listeden çıkarmak yeterlidir.
 *
 * Kullanıcıların geçmiş harcamaları ve plan kalemleri işletme adını kendi kaydında tuttuğu için etkilenmez.
 * Canlı veritabanında karşılığı: `data-review/asama-7-2-4-2/canli-onay-bekleyen.sql` (8.12.2026'da onayla uygulandı; geri alma aynı dosyada).
 */
export interface ArchivedVenue {
  id: string;
  name: string;
  since: string; // YYYY-MM-DD
  reason: string;
}

export const ARCHIVED_VENUES: readonly ArchivedVenue[] = [
  {
    id: 'bnd-kent-lokantasi-kurtulus',
    name: 'Kent Lokantası (Kurtuluş Caddesi)',
    since: '2026-12-08',
    reason: 'Kullanıcı kararı (Aşama 7.2.4.2): yalnız tek menü ürünü var ve fiyatı işletmeden teyit edilmedi.',
  },
  {
    id: 'bnd-kent-lokantasi-hal',
    name: 'Kent Lokantası (Eski Hal Binası)',
    since: '2026-12-08',
    reason: 'Kullanıcı kararı (Aşama 7.2.4.2): yalnız tek menü ürünü var ve fiyatı işletmeden teyit edilmedi.',
  },
];

const IDS = new Set(ARCHIVED_VENUES.map((v) => v.id));
export const isArchivedVenue = (id: string): boolean => IDS.has(id);

/**
 * M25 (7.3.3) · Pasif ürünler (geri alınabilir).
 *
 * İçeriği doğrulanamayan ve görseli bulunmayan ürünler AKTİF katalogdan çıkarılır: işletme menüsü, arama, ana sayfa önerileri,
 * Yemek Asistanı, bütçe kataloğu ve favoriler bunları göstermez; yeni öğün planına eklenemezler (katalogda olmadıkları için).
 * Veri SİLİNMEZ: JSON dosyaları, sunum fikstürleri ve canlı veritabanı kayıtları (fiyat geçmişi dâhil) yerinde kalır.
 * Geçmiş harcamalar ve mevcut plan kalemleri ürün adını ve fiyatını kendi kaydında tuttuğu için etkilenmez.
 *
 * Eşleşme YALNIZ aynı şubede, bilinen ürün kimliği ya da BİREBİR ürün adıyla yapılır; başka işletmedeki aynı adlı ürün ya da
 * adı yalnız benzeyen ürün (ör. "Süper Fırsat Menü") etkilenmez. Süzme kod düzeyindedir: canlı veri yeniden okunduğunda da geçerlidir.
 * Canlı veritabanında karşılığı (yalnız doğrulanmış iki ürün): `data-review/m25/canli-onay-bekleyen.sql` — ONAY BEKLİYOR, uygulanmadı.
 */
export interface ArchivedItem {
  venueId: string;
  venueName: string;
  name: string;
  /** Ürünün bilinen kimlikleri (doğrulanmış katalog, normal mod tahmini katmanı, sunum örnek katmanı) */
  ids: readonly string[];
  since: string; // YYYY-MM-DD
  reason: string;
}

const M25 = 'Kullanıcı kararı (M25): ürünün içeriği doğrulanamadı ve görseli yok.';
export const ARCHIVED_ITEMS: readonly ArchivedItem[] = [
  { venueId: 'bnd-callia-coffee', venueName: 'Callia Coffee', name: 'Matea', ids: ['bnd-callia-coffee__matcha-mate-matea'], since: '2026-12-14', reason: M25 },
  { venueId: 'bnd-palas-kahve', venueName: 'Palas Kahve', name: 'Compana', ids: ['bnd-palas-kahve__espresso-baz-compana'], since: '2026-12-14', reason: M25 },
  {
    venueId: 'bnd-liman-avm-arbys',
    venueName: "Arby's (Liman AVM)",
    name: 'Fırsat Menü',
    ids: ['bnd-liman-avm-arbys__tahmini-menuler-firsat-menu', 'bnd-liman-avm-arbys__ornek-menuler-firsat-menu'],
    since: '2026-12-14',
    reason: M25,
  },
  {
    venueId: 'bnd-komagene-haydar-cavus',
    venueName: 'Komagene (Haydar Çavuş)',
    name: "Bi' Çift Tatlı Menü",
    ids: ['bnd-komagene-haydar-cavus__tahmini-tatlilar-bi-cift-tatli-menu', 'bnd-komagene-haydar-cavus__ornek-tatlilar-bi-cift-tatli-menu'],
    since: '2026-12-14',
    reason: M25,
  },
];

/** Ad karşılaştırması: Türkçe küçük harf, kesme işareti türleri tek biçim, fazla boşluk yok (BİREBİR ad; parça eşleşmesi yok) */
const foldItemName = (s: string): string => s.toLocaleLowerCase('tr').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim();
const ITEM_IDS = new Set(ARCHIVED_ITEMS.flatMap((i) => i.ids));
const ITEM_NAMES = new Set(ARCHIVED_ITEMS.map((i) => `${i.venueId}|${foldItemName(i.name)}`));

/** Ürün kimliği pasif listede mi (favoriler ve plan gibi yalnız kimlik tutan yerler için) */
export const isArchivedDishId = (id: string | null | undefined): boolean => !!id && ITEM_IDS.has(id);
/** Şube + (kimlik ya da birebir ad) ile pasif ürün denetimi */
export const isArchivedItem = (venueId: string, item: { id?: string | null; name?: string | null }): boolean =>
  isArchivedDishId(item.id) || (!!item.name && ITEM_NAMES.has(`${venueId}|${foldItemName(item.name)}`));
/** Bir şubenin ürün listesinden pasif ürünleri çıkarır (liste değişmediyse aynı diziyi döndürür) */
export function withoutArchivedItems<T extends { id?: string | null; name?: string | null }>(venueId: string, items: readonly T[]): T[] {
  const out = items.filter((it) => !isArchivedItem(venueId, it));
  return out.length === items.length ? (items as T[]) : out;
}
