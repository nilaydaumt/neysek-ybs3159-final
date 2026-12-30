/**
 * Gerçek modda doğrulanmış menüleri backend'den (/api/catalog) yükler ve uygulama kataloğuna çevirir.
 * Fiyat yalnız kaynakta yazan fiyattır; alerjen bilgisi yayımlanmadıysa allergensKnown = false ("Bilinmiyor").
 * Puan/yorum yoktur (seed sıfır); hiçbir alan tahmin edilmez.
 */
import { dishKind } from '../../lib/dishKind';
import { analyzeFood } from '../../lib/foodProfile';
import { useSyncExternalStore } from 'react';
import { IS_DEMO } from '../../config/mode';
import { hasImage, registerLicensedPhoto, resolveDishImage } from '../../data/images/registry';
import { api, ApiError, apiBase, apiConfigured } from '../../data/providers/api';
import type { Menu, Venue } from '../../data/providers/types';
import { setCatalog } from '../../data/restaurants';
import type { CuisineId, Dish, DishTag, Restaurant } from '../../domain/types';
import { CATEGORY_LABEL, venueArea } from '../venues/format';

/** 'unavailable' = sunucu çalışıyor ama restoran veritabanına (Supabase) ulaşılamıyor */
export type CatalogStatus = 'demo' | 'offline' | 'loading' | 'ready' | 'error' | 'unavailable';
let status: CatalogStatus = IS_DEMO ? 'demo' : apiConfigured() ? 'loading' : 'offline';
const subs = new Set<() => void>();
const set = (s: CatalogStatus) => {
  status = s;
  subs.forEach((f) => f());
};
export const useCatalogStatus = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => status,
    () => status,
  );


/** Panelden yüklenen ürün görseli: NEYSEK sunucusu üzerinden; gerçek fotoğraf değilse "Temsili görsel" etiketi korunur */
function photoKey(id: string, photo: { url: string; licensed: boolean }): string {
  const k = `photo:${id}`;
  registerLicensedPhoto(k, photo.url.startsWith('/api/') ? apiBase() + photo.url : photo.url, !photo.licensed);
  return k;
}

export function toRestaurant(venue: Venue, menu: Menu): Restaurant {
  const cafe = venue.category === 'cafe';
  const cuisines: CuisineId[] = cafe ? ['cafe'] : venue.cuisines.includes('homestyle') ? ['homestyle'] : [];
  const priceDate = menu.priceDate ?? null;
  // Teyit edilmemiş fiyatlar bütçe kataloğuna hiç girmez (sunucu da süzer; burada ikinci kez güvenceye alınır)
  const priceOk = menu.priceStatus !== 'unconfirmed';
  // Ek ücret ayrı alanda tutulur; birden fazla ücret yayımlanmışsa en temkinli (en yüksek) olan tek kalem olarak gösterilir
  const fee = [...(menu.fees ?? [])].sort((a, b) => b.amount - a.amount)[0];
  // Fiyatı doğrulanmamış ürün (priceUnverified) bütçe kataloğuna girmez; mekân detayında uyarıyla görünür
  const dishes: Dish[] = (priceOk ? menu.items : [])
    .filter((it) => it.price != null && !it.priceUnverified)
    .map((it) => {
      // M55: ana yemek = içecek, tatlı ya da yan ürün OLMAYAN her yiyecek (eski izin listesi mantı, kumpir, ızgara,
      // çiğ köfte, sandviç, salata, çorba gibi yemekleri eliyordu; bkz. lib/dishKind.ts)
      const isMain = dishKind(it.name, it.category ?? '') === 'main';
      // M28: etiketler artık yalnız işletmeden değil ürünün kendi adından da gelir (tavuk, fast food, çorba, etsiz…)
      const prof = analyzeFood(it.name, it.category ?? '', venue.category ?? '');
      const tags: DishTag[] = [...new Set<DishTag>([...(cafe && !isMain ? (['cafe'] as DishTag[]) : cuisines), ...prof.cuisines])];
      return {
        id: it.id,
        restaurantId: venue.id,
        name: it.name,
        category: it.category ?? undefined,
        desc: it.description ?? it.category ?? '',
        price: it.price!,
        tags,
        contains: [],
        allergensKnown: false,
        possibleAllergens: prof.possible,
        vegetarian: prof.vegetarian,
        filling: isMain ? 2 : 1,
        // M26.1: tahmini katmandaki ürün veride açık görsel anahtarı taşıyorsa (içeriğe uygun seçilmiş) o kullanılır
        image: it.photo ? photoKey(it.id, it.photo) : (it.source.provider === 'estimated' || it.source.provider === 'presentation') && it.imageKey && hasImage(it.imageKey) ? it.imageKey : resolveDishImage({ id: it.id, name: it.name, tags, category: it.category ?? undefined }),
        isMain,
        // Sunum modunda örnek/marka menülerinin fiyatları tahminidir (gerçek katalogda bu alan hiç yoktur)
        ...(it.priceEstimated ? { estimated: true } : {}),
        // M26.1: fiyat türü ve ürünün kendi fiyat kaynağı/kontrol tarihi (karışık menülerde menü kaynağından farklı olabilir)
        ...(it.priceKind ? { priceKind: it.priceKind } : {}),
        source: it.priceKind
          ? { url: it.source.url ?? '', title: it.priceSourceTitle ?? menu.sourceTitle ?? '', priceDate: null, checkedAt: it.source.verifiedAt ?? '' }
          : { url: menu.source.url ?? '', title: menu.sourceTitle ?? '', priceDate, checkedAt: menu.source.verifiedAt ?? '' },
        ...(fee ? { possibleFee: { amount: fee.amount, label: fee.label, per: fee.per } } : {}),
      };
    });
  const area = venueArea(venue) ?? '';
  return {
    id: venue.id,
    name: venue.name,
    tagline: [venue.category ? CATEGORY_LABEL[venue.category] : 'İşletme', area].filter(Boolean).join(' · '),
    description: `Doğrulanmış işletme · menü kaynağı: ${menu.sourceTitle ?? menu.source.url ?? ''}`,
    cuisines,
    images: dishes.map((d) => d.image).filter((k): k is string => !!k).slice(0, 1),
    sampleWalkMin: 0,
    area,
    hours: venue.openingHours ?? '',
    dishes,
    seed: { count: 0, overall: 0, taste: 0, value: 0, service: 0, recentShare: 0 },
    real: {
      category: venue.category ?? '',
      location: venue.location ? { lat: venue.location.lat, lon: venue.location.lon } : null,
      address: venue.address ?? venue.location?.address ?? null,
      checkedAt: venue.verification?.checkedAt ?? '',
    },
  };
}

let started = false;
export function loadCatalog(): void {
  if (started || IS_DEMO || !apiConfigured()) return;
  started = true;
  set('loading');
  api
    .catalog()
    .then((r) => {
      setCatalog(r.entries.map((e) => toRestaurant(e.venue, e.menu)).filter((x) => x.dishes.length > 0));
      set('ready');
    })
    .catch((e) => {
      started = false; // yeniden denenebilir
      set(e instanceof ApiError && e.code === 'catalog_unavailable' ? 'unavailable' : 'error');
    });
}
