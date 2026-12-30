/**
 * TEMSİLİ ÖRNEK VERİ
 * Bu restoranlar, menüler ve fiyatlar prototip için uydurulmuştur.
 * Gerçek Bandırma işletmelerinin doğrulanmış bilgileri DEĞİLDİR.
 */
import '../config/mode';
import type { CuisineId, Dish, DishTag, AvoidId, ImageKey, Restaurant } from '../domain/types';
import { TL } from '../lib/money';
import { resolveDishImage } from './images/registry';

type DishInput = [
  id: string,
  name: string,
  desc: string,
  priceTL: number,
  tags: DishTag[],
  contains: AvoidId[],
  filling: 1 | 2 | 3,
  image?: ImageKey,
  isMain?: boolean,
];

function dishes(restaurantId: string, list: DishInput[]): Dish[] {
  return list.map(([id, name, desc, priceTL, tags, contains, filling, image, isMain = true]) => ({
    id: `${restaurantId}__${id}`,
    restaurantId,
    name,
    desc,
    price: TL(priceTL),
    tags,
    contains,
    filling,
    image: resolveDishImage({ id: `${restaurantId}__${id}`, name, tags }, image),
    isMain,
  }));
}

/** Geliştirici test modu verisi — hayalî işletmeler. Gerçek modda YÜKLENMEZ (config/mode.ts). */
/** Yalnız demo modunda çağrılır; üretim derlemesinde ölü kod olarak atılır. */
function demoRestaurants(): Restaurant[] {
  return [
  {
    id: 'pilavci-usta',
    name: 'Pilavcı Usta',
    tagline: 'Tavuklu pilav · ev yemeği',
    description:
      'Kampüse yakın, hızlı servis yapan küçük bir pilav dükkânı. Günlük pişen tavuklu ve nohutlu pilav, öğrenci menüsüyle birlikte.',
    cuisines: ['chicken', 'turkish', 'homestyle', 'economic'],
    images: ['pilavci-usta__tavuklu-pilav'],
    sampleWalkMin: 4,
    area: 'Kampüs çevresi',
    hours: '10:30 – 21:00',
    seed: { count: 64, overall: 4.5, taste: 4.4, value: 4.8, service: 4.3, recentShare: 0.38 },
    dishes: dishes('pilavci-usta', [
      ['tavuklu-pilav', 'Tavuklu pilav', 'Tereyağlı pirinç pilavı, didiklenmiş tavuk', 90, ['chicken', 'turkish', 'economic'], ['dairy'], 2, 'chicken-rice'],
      ['buyuk-tavuklu', 'Büyük tavuklu pilav + ayran', 'Bol porsiyon, yanında ayran', 120, ['chicken', 'turkish'], ['dairy'], 3, 'chicken-pilaf'],
      ['nohutlu', 'Nohutlu pilav', 'Sade pilav, nohut, turşu', 65, ['vegetarian', 'turkish', 'economic'], ['dairy'], 2],
      ['ayran', 'Ayran', '300 ml', 20, ['turkish'], ['dairy'], 1, undefined, false],
    ]),
  },
  {
    id: 'kampus-bistro',
    name: 'Kampüs Bistro',
    tagline: 'Bowl · çorba · ev yemekleri',
    description:
      'Öğle arasında hızlıca doyurucu bir kase isteyenler için. Günün çorbası, bowl seçenekleri ve kahve köşesi aynı yerde.',
    cuisines: ['homestyle', 'turkish', 'chicken', 'soup', 'cafe', 'economic'],
    images: ['kampus-bistro__karisik-kase'],
    sampleWalkMin: 5,
    area: 'Kampüs çevresi',
    hours: '08:00 – 20:00',
    seed: { count: 46, overall: 4.4, taste: 4.3, value: 4.6, service: 4.2, recentShare: 0.32 },
    dishes: dishes('kampus-bistro', [
      ['tavuk-bowl', 'Tavuk bowl', 'Izgara tavuk, bulgur, mevsim yeşillikleri', 95, ['chicken', 'homestyle'], ['gluten'], 3, 'tavuk-bowl'],
      ['corba-kofte', 'Mercimek çorbası + ızgara köfte', 'Köfte, pilav ve günün çorbası', 120, ['meat', 'soup', 'turkish'], ['gluten'], 3, 'lentil-kofte'],
      ['gunun-corbasi', 'Günün çorbası + ekmek', 'Mercimek ya da ezogelin', 55, ['soup', 'vegetarian', 'economic', 'light'], ['gluten'], 1],
      ['karisik-kase', 'Kampüs kasesi', 'Kızarmış tavuk, sebze, soslu pirinç', 105, ['chicken', 'homestyle'], ['gluten', 'egg'], 3, 'campus-bowl'],
      ['kahve-kurabiye', 'Filtre kahve + kurabiye', 'Günün kurabiyesiyle', 60, ['cafe'], ['gluten', 'dairy', 'egg'], 1, undefined, false],
    ]),
  },
  {
    id: 'yesil-tabak',
    name: 'Yeşil Tabak',
    tagline: 'Vejetaryen · zeytinyağlı',
    description:
      'Sebze ağırlıklı, etsiz bir mutfak. Zeytinyağlılar, mevsim salataları ve vegan seçenekler; tabaklar günlük hazırlanır.',
    cuisines: ['vegetarian', 'turkish', 'economic'],
    images: ['yesil-tabak__zeytinyagli'],
    sampleWalkMin: 8,
    area: 'Çarşı yolu',
    hours: '11:00 – 20:30',
    seed: { count: 31, overall: 4.3, taste: 4.4, value: 4.4, service: 4.1, recentShare: 0.35 },
    dishes: dishes('yesil-tabak', [
      ['zeytinyagli', 'Zeytinyağlı tabak', 'Günün üç zeytinyağlısı, bulgur pilavı', 85, ['vegetarian', 'vegan', 'turkish'], [], 2, 'fresh-table'],
      ['sebze-sote', 'Sebze sote + pilav', 'Mevsim sebzeleri, domates sos', 95, ['vegetarian', 'vegan'], [], 3, 'veggie-bowl'],
      ['mercimek-koftesi', 'Mercimek köftesi tabağı', 'Marul, limon, nar ekşisi', 70, ['vegetarian', 'vegan', 'turkish', 'economic'], ['gluten'], 2],
      ['falafel', 'Falafel dürüm', 'Humus, yeşillik, turşu', 90, ['vegetarian', 'vegan', 'world'], ['gluten', 'nuts'], 2],
    ]),
  },
  {
    id: 'liman-burger',
    name: 'Liman Burger',
    tagline: 'Burger · fast food',
    description:
      'Izgarada pişen burgerler ve çıtır patates. Menüler doyurucu; öğle saatlerinde sıra olabilir.',
    cuisines: ['fastfood', 'meat', 'chicken'],
    images: ['liman-burger__menu'],
    sampleWalkMin: 6,
    area: 'Sahil yolu',
    hours: '11:00 – 23:00',
    seed: { count: 58, overall: 4.2, taste: 4.5, value: 3.6, service: 4.0, recentShare: 0.3 },
    dishes: dishes('liman-burger', [
      ['klasik', 'Klasik burger', '120 g köfte, cheddar, domates, marul', 165, ['fastfood', 'meat'], ['gluten', 'dairy', 'egg'], 2, 'burger-plate'],
      ['menu', 'Burger menü', 'Klasik burger, patates, içecek', 210, ['fastfood', 'meat'], ['gluten', 'dairy', 'egg'], 3, 'burger-fries'],
      ['tavuk-burger', 'Tavuk burger', 'Çıtır tavuk, coleslaw', 140, ['fastfood', 'chicken'], ['gluten', 'egg'], 2, 'burger'],
      ['patates', 'Patates kızartması', 'Orta boy', 60, ['fastfood', 'vegetarian'], [], 1, undefined, false],
    ]),
  },
  {
    id: 'izgara-bowl',
    name: 'Izgara & Bowl',
    tagline: 'Izgara tavuk · salata',
    description:
      'Izgara tavuk ve tahıl kaseleri. Porsiyonlar dengeli; hafif bir öğün ya da antrenman sonrası için tercih ediliyor.',
    cuisines: ['chicken', 'world'],
    images: ['izgara-bowl__tavuk-salata'],
    sampleWalkMin: 10,
    area: 'Çarşı yolu',
    hours: '11:30 – 22:00',
    seed: { count: 27, overall: 4.3, taste: 4.3, value: 4.0, service: 4.4, recentShare: 0.4 },
    dishes: dishes('izgara-bowl', [
      ['tavuk-salata', 'Izgara tavuk salata', 'Tavuk göğsü, kinoa, mısır, mor lahana', 135, ['chicken', 'light'], [], 2, 'chicken-salad'],
      ['kinoa-bowl', 'Tavuklu kinoa kase', 'Izgara tavuk, kinoa, nar, yeşillik', 150, ['chicken', 'world'], [], 3, 'garden-salad'],
      ['sis-bulgur', 'Tavuk şiş + bulgur', 'Közlenmiş domates, bulgur pilavı', 160, ['chicken', 'turkish'], ['gluten'], 3, 'chicken-pilaf'],
    ]),
  },
  {
    id: 'makarna-atolyesi',
    name: 'Makarna Atölyesi',
    tagline: 'Makarna · İtalyan',
    description:
      'Taze sosları ve hızlı servisiyle küçük bir makarna dükkânı. Porsiyon boyu seçilebiliyor.',
    cuisines: ['world', 'vegetarian'],
    images: ['makarna-atolyesi__arrabbiata'],
    sampleWalkMin: 9,
    area: 'Merkez',
    hours: '12:00 – 22:00',
    seed: { count: 35, overall: 4.2, taste: 4.4, value: 4.1, service: 4.0, recentShare: 0.29 },
    dishes: dishes('makarna-atolyesi', [
      ['arrabbiata', 'Arrabbiata penne', 'Acılı domates sos, parmesan', 120, ['world', 'vegetarian', 'spicy'], ['gluten', 'dairy', 'spicy'], 2, 'penne'],
      ['tavuklu-kremali', 'Kremalı tavuklu makarna', 'Mantar, krema, tavuk', 145, ['world', 'chicken'], ['gluten', 'dairy'], 3, 'pasta-bowl'],
      ['domatesli', 'Domatesli spagetti', 'Fesleğenli domates sos', 105, ['world', 'vegetarian', 'vegan', 'economic'], ['gluten'], 2],
    ]),
  },
  {
    id: 'wok-sokagi',
    name: 'Wok Sokağı',
    tagline: 'Noodle · Uzak Doğu',
    description: 'Yüksek ateşte pişen noodle ve pilav kaseleri. Sebzeli seçenekler etsiz hazırlanabiliyor.',
    cuisines: ['world', 'chicken', 'vegetarian'],
    images: ['wok-sokagi__tavuklu-noodle'],
    sampleWalkMin: 12,
    area: 'Merkez',
    hours: '12:00 – 22:30',
    seed: { count: 22, overall: 4.1, taste: 4.3, value: 3.8, service: 3.9, recentShare: 0.27 },
    dishes: dishes('wok-sokagi', [
      ['tavuklu-noodle', 'Tavuklu noodle', 'Soya soslu yumurtalı noodle, sebze', 145, ['world', 'chicken'], ['gluten', 'egg'], 3, 'wok-bowl'],
      ['sebzeli-noodle', 'Sebzeli noodle', 'Brokoli, havuç, mantar', 125, ['world', 'vegetarian'], ['gluten', 'egg'], 2],
      ['karides', 'Karidesli wok pilav', 'Jasmin pirinç, karides, bezelye', 190, ['world'], ['seafood', 'egg'], 3],
    ]),
  },
  {
    id: 'kose-kahve',
    name: 'Köşe Kahve',
    tagline: 'Kahve · tatlı · sandviç',
    description:
      'Yeni açılan küçük bir kahve dükkânı. Ders arası kahve, tatlı ve hafif sandviçler.',
    cuisines: ['cafe'],
    images: ['kose-kahve__latte'],
    sampleWalkMin: 3,
    area: 'Kampüs çevresi',
    hours: '07:30 – 19:00',
    // Yeni işletme: az sayıda değerlendirme → asgari eşik nedeniyle haftanın seçimine katılmaz
    seed: { count: 4, overall: 4.9, taste: 4.9, value: 4.8, service: 5, recentShare: 1 },
    dishes: dishes('kose-kahve', [
      ['latte', 'Latte', 'Çift shot espresso, süt', 75, ['cafe'], ['dairy'], 1, 'latte', false],
      ['filtre', 'Filtre kahve', 'Günün çekirdeği', 55, ['cafe', 'economic'], [], 1, undefined, false],
      ['brownie', 'Brownie', 'Ev yapımı', 70, ['cafe'], ['gluten', 'dairy', 'egg', 'nuts'], 1, undefined, false],
      ['sandvic', 'Peynirli sandviç + çay', 'Tost ekmeği, kaşar, domates', 85, ['cafe', 'vegetarian', 'economic'], ['gluten', 'dairy'], 2],
    ]),
  },
  ];
}

/**
 * Çalışma zamanı kataloğu. Demo modunda örnek veri; gerçek modda başlangıçta BOŞ, backend'den doğrulanmış
 * menüler geldiğinde setCatalog ile doldurulur (features/catalog/loadCatalog.ts). ES modül canlı bağlaması
 * sayesinde içe aktaran her modül güncel listeyi görür; arayüz useCatalogVersion ile yeniden çizilir.
 */
// Derleme sabiti doğrudan kullanılır (bkz. config/mode.ts) ki üretim paketinde demo verisi kalmasın
export let RESTAURANTS: Restaurant[] = globalThis.__NEYSEK_DEMO__ === true ? demoRestaurants() : [];
export let ALL_DISHES: Dish[] = RESTAURANTS.flatMap((r) => r.dishes);
let catalogVer = 0;
const catalogSubs = new Set<() => void>();
export function setCatalog(list: Restaurant[]): void {
  RESTAURANTS = list;
  ALL_DISHES = list.flatMap((r) => r.dishes);
  catalogVer++;
  catalogSubs.forEach((f) => f());
}
export const subscribeCatalog = (f: () => void) => {
  catalogSubs.add(f);
  return () => {
    catalogSubs.delete(f);
  };
};
export const catalogVersion = () => catalogVer;

export const restaurantById = (id: string) => RESTAURANTS.find((r) => r.id === id);
export const dishById = (id: string) => ALL_DISHES.find((d) => d.id === id);

export const CUISINES: { id: CuisineId; label: string; hint: string }[] = [
  { id: 'turkish', label: 'Türk mutfağı', hint: 'Pilav, köfte, zeytinyağlı' },
  { id: 'world', label: 'Dünya mutfağı', hint: 'Makarna, noodle, bowl' },
  { id: 'fastfood', label: 'Fast food', hint: 'Burger, patates' },
  { id: 'vegetarian', label: 'Vejetaryen', hint: 'Etsiz tabaklar' },
  { id: 'chicken', label: 'Tavuklu yemekler', hint: 'Izgara, pilav, bowl' },
  { id: 'meat', label: 'Et yemekleri', hint: 'Köfte, burger' },
  { id: 'economic', label: 'Ekonomik seçenekler', hint: 'Bütçe dostu tabaklar' },
  { id: 'homestyle', label: 'Ev yemekleri', hint: 'Günün tencere yemeği' },
  { id: 'soup', label: 'Çorbalar', hint: 'Hafif ve sıcak' },
  { id: 'cafe', label: 'Kahve & tatlı', hint: 'Ders arası mola' },
];

export const AVOIDS: { id: AvoidId; label: string }[] = [
  { id: 'gluten', label: 'Gluten' },
  { id: 'dairy', label: 'Süt ürünleri' },
  { id: 'egg', label: 'Yumurta' },
  { id: 'nuts', label: 'Kuruyemiş' },
  { id: 'seafood', label: 'Deniz ürünleri' },
  { id: 'spicy', label: 'Acı' },
  // M29: isteğe bağlı ek alerjenler
  { id: 'soy', label: 'Soya' },
  { id: 'sesame', label: 'Susam' },
  { id: 'celery', label: 'Kereviz' },
  { id: 'mustard', label: 'Hardal' },
  { id: 'lupin', label: 'Acı bakla' },
  { id: 'sulphites', label: 'Sülfit' },
  // M55.1: damak zevki için sık istenenler (alerjen grubu değildir; alerji olarak da işaretlenebilir)
  { id: 'onion', label: 'Soğan' },
  { id: 'garlic', label: 'Sarımsak' },
];

export const cuisineLabel = (id: CuisineId) => CUISINES.find((c) => c.id === id)?.label ?? id;
