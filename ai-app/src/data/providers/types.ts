/**
 * NEYSEK? · Veri sağlayıcı sözleşmesi
 *
 * Her kaynak (demo, OpenStreetMap, Supabase, Gustu) bu arayüzü uygulayan BAĞIMSIZ bir sağlayıcıdır.
 * Kurallar:
 *  - Her kayıt kaynağını (SourceRef) taşır; demo ve gerçek veri asla karışmaz (isDemo).
 *  - Gerçek menü/fiyat için son doğrulama tarihi (verifiedAt) tutulur; bilinmiyorsa null — uydurulmaz.
 *  - Fiyat bilinmiyorsa price = null. Alerjen bilgisi yoksa status = 'unknown' ("Bilinmiyor").
 *    "İçermez / güvenli" durumu YOKTUR: etiket yokluğu alerjen yokluğu demek değildir.
 *  - API anahtarları istemci koduna ve paylaşılan HTML'e konmaz (bkz. docs/MIMARI.md).
 */
import type { Kurus } from '../../lib/money';

export type ProviderId = 'demo' | 'api' | 'verified' | 'osm' | 'supabase' | 'gustu' | 'presentation' | 'estimated';

export interface SourceRef {
  provider: ProviderId;
  /** Kaynaktaki kimlik (ör. OSM "node/123", Gustu ürün UUID'si) */
  sourceId: string;
  /** Kaynaktaki sayfa (atıf ve kullanıcının doğrulaması için) */
  url?: string;
  /** Veri lisansı / kullanım koşulu (ör. "ODbL-1.0") */
  license?: string;
  /** Arayüzde gösterilmesi gereken atıf metni */
  attribution?: string;
  /** Verinin kaynaktan alındığı an (ISO 8601) */
  retrievedAt: string;
  /** Son doğrulama tarihi (ISO 8601). Doğrulanmamışsa null. */
  verifiedAt: string | null;
  /** Kim doğruladı (restoran, ekip, topluluk); bilinmiyorsa undefined */
  verifiedBy?: 'restaurant' | 'team' | 'community';
  /** Örnek/temsili veri mi? Demo kayıtlar gerçek kayıtlarla aynı listede gösterilmez. */
  isDemo: boolean;
}

export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface Venue {
  /** Sağlayıcıya göre ad alanlı kimlik: "demo:pilavci-usta", "osm:node/123", "sb:uuid", "gustu:slug@branch" */
  id: string;
  name: string;
  location: (GeoPoint & { address?: string; area?: string }) | null;
  cuisines: string[];
  /** OSM opening_hours biçimi ya da serbest metin; bilinmiyorsa null (açık/kapalı iddiası yapılmaz) */
  openingHours: string | null;
  /** İşletme kategorisi (OSM amenity). Bilinmiyorsa null. */
  category?: VenueCategory | null;
  /** Zincir/marka adı (OSM brand), varsa */
  brand?: string | null;
  /** Kullanıcının konumuna kuş uçuşu mesafe (metre). Konum yoksa null. */
  distanceM?: number | null;
  /** Doğrulanmış (yayındaki) menüsü var mı? Bilinmiyorsa false — menü varmış gibi gösterilmez. */
  hasMenu?: boolean;
  /** Konumu (koordinatı) bilinmeyen doğrulanmış işletmeler için açık adres / mahalle */
  address?: string | null;
  /** NEYSEK doğrulaması: dayanak, son kontrol tarihi ve kaynaklar */
  verification?: VenueVerification;
  /** Marka/şube: aynı markanın şubeleri listede TEK kartta toplanır; menü, fiyat ve değerlendirme ŞUBE kimliğine bağlıdır */
  brandId?: string;
  brandName?: string;
  /** Şubeyi ayırt eden kısa ad (ör. "Eski Hal Binası"); tek şubeli işletmede null */
  branchLabel?: string | null;
  /** Bu markanın listede gösterilen toplam şube sayısı (1 = tek şube) */
  branchCount?: number;
  /** Yalnız tekil işletme yanıtında: aynı markanın tüm şubeleri (şube seçici için) */
  branches?: BranchRef[];
  /** Kapak görseli: kütüphaneden TEMSİLİ görsel ya da izni belgelenmiş gerçek fotoğraf; yoksa kind 'none' */
  cover?: CoverRef;
  /** Ücretsiz Google Haritalar arama bağlantısı (API değil; Places API kullanılmaz) */
  mapsUrl?: string;
  source: SourceRef;
}

export interface BranchRef {
  id: string;
  name: string;
  branchLabel: string | null;
  address: string | null;
  distanceM: number | null;
  hasMenu: boolean;
}

export type CoverRef =
  | { kind: 'library'; key: string; representative: true }
  | { kind: 'licensed_photo'; url: string; license: string; representative: boolean }
  | { kind: 'none'; needed: string };

/** Alerjen bilgisi. 'unknown' = kaynak bilgi vermiyor ya da liste boş → arayüzde "Bilinmiyor". */
export interface AllergenInfo {
  status: 'listed' | 'unknown';
  /** Kaynağın bildirdiği alerjenler (status 'listed' ise) */
  items: string[];
  /** Kaynağın uyarı metni (ör. Gustu disclaimer); her zaman gösterilir */
  disclaimer?: string;
}

export interface MenuItem {
  id: string;
  venueId: string;
  name: string;
  description: string | null;
  /** Kuruş. Bilinmiyorsa null — tahmin edilmez. */
  price: Kurus | null;
  currency: 'TRY';
  category: string | null;
  dietTags: string[];
  allergens: AllergenInfo;
  /** Kaynağın fotoğrafı; yalnız kullanım izni doğrulandıysa licensed = true (aksi hâlde yerel temsili görsel) */
  photo: { url: string; licensed: boolean } | null;
  /** Görsel eşleştirmesi: uygulama kütüphanesindeki TEMSİLİ görsel anahtarı (arayüzde "Temsili görsel" etiketi) */
  imageKey?: string | null;
  source: SourceRef;
  /** Fiyat doğrulanmadı ya da kaynağı teyitsiz: menüde gösterilir, bütçe önerilerine GİRMEZ */
  priceUnverified?: boolean;
  /** Tahmini fiyat (7.0.1 sunum; 7.2.7'den beri normal modda da tahmini katman) — arayüzde "Tahmini" etiketi; doğrulanmış ürünlerde hiç bulunmaz */
  priceEstimated?: boolean;
  /**
   * M26.1 · Doğrulanmış fiyatın TÜRÜ (teknik ayrım; restoran içi ile paket servis birbirine karıştırılmaz):
   * 'dine_in' = işletmenin kendi menüsündeki restoran içi fiyat · 'delivery' = şubenin çevrim içi sipariş / paket servis fiyatı.
   * Tanımsız + priceEstimated = tahmini fiyat · tanımsız + priceEstimated yok = doğrulanmış katalog (restoran içi).
   * Kaynak ve kontrol tarihi `source.url` / `source.verifiedAt` alanlarındadır.
   */
  priceKind?: 'dine_in' | 'delivery';
  /** M26.1 · Bu ürünün fiyat kaynağının adı (menünün genel kaynağından farklıysa) */
  priceSourceTitle?: string;
}

export interface Menu {
  venueId: string;
  items: MenuItem[];
  source: SourceRef;
  disclaimer: string | null;
  /** Kaynağın kendi fiyat tarihi (ör. "2026-11-15" ya da "2026-03"); yoksa null */
  priceDate?: string | null;
  sourceTitle?: string;
  /** 'current' = işletmenin kendi yayınladığı menüde erişim tarihinde görülen fiyat.
   *  'unconfirmed' = işletmeden teyit edilmemiş (ör. haberden) → bütçe önerilerinde KULLANILMAZ. */
  priceStatus?: 'current' | 'unconfirmed';
  /** İşletmenin yayınladığı ek ücretler (servis ücreti vb.) — bütçe hesabına eklenir */
  fees?: MenuFee[];
  /**
   * Veri durumu. Gerçek katalogda yoktur (= doğrulanmış). YALNIZ SUNUM MODU (Aşama 7.0.1):
   * 'brand' = markanın genel menüsü (şubede mevcudiyet ve fiyat doğrulanmadı) · 'sample' = örnek menü.
   */
  dataStatus?: 'verified' | 'brand' | 'sample' | 'branch';
  /** M26.1 · Menüdeki fiyat türlerinin dökümü (yalnız tahmini katmandan gelen menülerde): restoran içi / paket servis / tahmini ürün sayısı */
  priceMix?: { dineIn: number; delivery: number; estimated: number };
  /** M26.1 · Doğrulanmış (restoran içi ya da paket servis) fiyatların kaynağı ve kontrol tarihi */
  realSource?: { title: string; url: string; checkedAt: string };
  /** M26.2 · Tahmini fiyatların dayandığı kaynak ve belirsizliği anlatan kısa not (ör. şube resmen teyit edilemedi) */
  estimateNote?: string;
}

export interface MenuFee {
  label: string;
  /** kuruş */
  amount: number;
  /** 'unspecified' = kişi/masa başına olduğu belirtilmemiş → temkinli olarak her ürüne eklenir */
  per: 'item' | 'person' | 'order' | 'unspecified';
  note?: string;
}

export interface VenueVerification {
  basis: string;
  checkedAt: string;
  sources: { kind: string; url: string; title: string; accessedAt: string; note?: string; publishedAt?: string }[];
}

export type VenueCategory = 'restaurant' | 'cafe' | 'fast_food' | 'food_court';

/** Sayfalı mekân listesi (backend → istemci) */
export interface VenuePage {
  venues: Venue[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
  /** Veri OSM'den geldiyse zorunlu atıf */
  attribution: { text: string; url: string; license: string } | null;
  /** Kaynaktan son çekilme zamanı (ISO) */
  retrievedAt: string | null;
  /** Kaynağa ulaşılamadı, önbellekteki eski veri gösteriliyor */
  stale: boolean;
}

export interface VenueQuery {
  near?: GeoPoint & { radiusM: number };
  area?: string;
  cuisine?: string;
  limit?: number;
}

export interface ProviderCapabilities {
  discovery: boolean;
  menus: boolean;
  prices: boolean;
  allergens: boolean;
}

export interface DataProvider {
  id: ProviderId;
  label: string;
  /** Demo sağlayıcı yalnız örnek veri döndürür */
  isDemo: boolean;
  capabilities: ProviderCapabilities;
  /** Yapılandırılmış ve kullanılabilir mi (ör. Supabase adresi tanımlı mı)? */
  isConfigured(): boolean;
  findVenues(q: VenueQuery): Promise<Venue[]>;
  getMenu(venueId: string): Promise<Menu | null>;
}

export class ProviderNotConfiguredError extends Error {
  constructor(provider: ProviderId) {
    super(`${provider} sağlayıcısı yapılandırılmadı`);
  }
}

export const nowIso = () => new Date().toISOString();
