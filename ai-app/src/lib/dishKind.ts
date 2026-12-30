/**
 * M55 · Ürün türü (MERKEZİ): bir menü kalemi ana yemek mi, yoksa içecek / tatlı / yan ürün mü?
 *
 * Eski kural bir "izin listesi"ydi (adında ya da kategorisinde burger, pizza, menü… geçenler ana yemek sayılırdı);
 * listede olmayan mantı, kumpir, ızgara, çiğ köfte, sandviç, salata, çorba gibi yemekler "ana yemek değil" diye
 * önerilerden düşüyordu. Yeni kural tersidir: içecek, tatlı ve yan ürün OLDUĞU ANLAŞILANLAR dışındaki her yiyecek
 * ana yemektir. Böylece yeni bir kategori eklendiğinde yemek sessizce elenmez.
 *
 * Ayrıca kahvaltıya uygunluk burada belirlenir (yalnız kahvaltı önerilerinde kullanılır; öğle ve akşam aynı havuzdur).
 */
import { foldTr } from './foodProfile';

export type DishKind = 'main' | 'side' | 'drink' | 'dessert';

// Kategori adına göre (en güvenilir işaret). foldTr: küçük harf, Türkçe harfler sadeleşmiş, başta ve sonda boşluk.
const CAT_DRINK = /icecek|kahve|coffee|espresso|cay|tea |drink|mesrubat|smoothie|milkshake|frappe|frozen|limonata|moctail|mocktail|matcha|mate |meyve su|brew|bar |soda|chocolate/;
const CAT_DESSERT = /tatli|pastalar|dondurma|waffle|kek|cheesecake|kurabiye|cookie/;
const CAT_SIDE = /yan urun|ekstra|sos|atistirmalik|aperatif|citir lezzet|yanlar /;
const CAT_FOOD = /menu|burger|pizza|doner|kebap|izgara|pide|lahmacun|makarna|manti|kumpir|salata|corba|sandvic|tost|kahvalti|yemek|porsiyon|durum|tavuk|kofte|pilav|wrap|bowl|ana /;

// Ada göre: kategorisi belirsiz ya da karışık ("Çorba ve Yanlar", "Yan Ürünler ve Salatalar") kalemler için.
// Yemek adları KÖK olarak aranır (çorba → çorbası, mantı → mantısı, börek → böreği).
const NAME_DRINK = / (ayran|kola|cola|coca|fanta|sprite|soda|salgam|limonata|cay|cayi|kahve|kahvesi|latte|espresso|americano|cappuccino|mocha|macchiato|frappe|milkshake|smoothie|frozen|ice tea|icetea|meyve suyu|kutu icecek|sise icecek|icecek|nescafe|sahlep|salep|sicak cikolata|red bull|gazoz|maden suyu|churchill|mojito) /;
const NAME_WATER = /^ su( \d| buyuk| kucuk| $)/;
const NAME_DESSERT = / (sutlac|baklava|baklavasi|kunefe|kazandibi|profiterol|tiramisu|cheesecake|brownie|browni|sufle|suffle|dondurma|magnolia|magnolya|waffle|kek|kurabiye|cookie|tatli|san sebastian|tart|trilece|revani|lokma|dome|cup) /;
const NAME_SIDE = / (ketcap|mayonez|sos|ranch|ekmek|lavas|yogurt|cacik|tursu|patates kizartmasi|kajunlu patates|tirtikli patates|citir patates|curly fries|sogan halkasi|cheese sticks|mozzarella sticks|citir peynir|nuggets?|tenders|citir tavuk|tavuk toplari|pirinc pilavi|bulgur pilavi|ezme|haydari|ekstra|ilave) /;
const NAME_FOOD = / (menu|[a-z]*burger|whopper|pizza|doner|durum|kebap|kebab|iskender|kofte|pide|lahmacun|makarna|mant|kumpir|salata|corba|sandvic|tost|wrap|bowl|tavuklu|tavuk sis|tavuk sote|tavada|kanat|sote|izgara|kahvalti|menemen|omlet|yumurta|borek|boreg|gozleme|simit|pogaca|kruvasan|tabak|tabag|porsiyon|noodle|ravioli)/;

/** Ürün türü. Kategori açıksa kategori, karışıksa ad belirler; hiçbir işaret yoksa yiyecek ana yemek sayılır. */
export function dishKind(name: string, category = ''): DishKind {
  const n = foldTr(name);
  const c = foldTr(category);
  const menu = / menu /.test(n);
  const side = NAME_SIDE.test(n);
  // Adı "menü" olan kalem (içecekli menü dahil) her zaman ana yemektir
  if (menu) return 'main';
  const catFood = CAT_FOOD.test(c);
  const catSide = CAT_SIDE.test(c);
  // Yalnız yemek kategorisi (Pizzalar, Burgerler, Kebaplar…): adına bakılmaksızın ana yemek
  if (catFood && !catSide) return 'main';
  // Yalnız içecek / tatlı kategorisi
  if (!catFood && !catSide) {
    if (CAT_DRINK.test(c)) return NAME_FOOD.test(n) && !NAME_DRINK.test(n) ? 'main' : 'drink';
    if (CAT_DESSERT.test(c)) return 'dessert';
  }
  // Karışık ya da belirsiz kategori: ad belirler
  if (side) return 'side';
  if (NAME_FOOD.test(n)) return 'main';
  if (NAME_WATER.test(n) || NAME_DRINK.test(n)) return 'drink';
  if (NAME_DESSERT.test(n)) return 'dessert';
  if (catSide) return 'side';
  return 'main';
}

// Kahvaltıya uygun seçenekler (öncelikli) ve kahvaltıda varsayılan olarak önerilmeyen yemekler
const BREAKFAST = / (kahvalti|kahvaltilik|serpme|menemen|omlet|yumurta|tost|simit|borek|boreg|pogaca|acma|gozleme|kruvasan|croissant|sandvic|bagel|pancake|krep|granola|yulaf|bazlama|pisi|balli sabah)/;
const HEAVY = /(burger|whopper|pizza|doner|durum|kebap|kebab|iskender|lahmacun| pide|kofte|kanat|nugget|tenders|izgara| sis |mant|kumpir|makarna|pilav|noodle|ravioli|sote|bonfile|biftek|steak|wrap| menu |tavuk|chicken| king |beef|joker|kizartma|tako)/;

/** Kahvaltıya uygunluk: 'yes' öncelikli · 'neutral' (çorba, salata gibi hafifler) yedek · 'no' varsayılan kahvaltı önerilerinde yok */
export function breakfastFit(name: string, category = ''): 'yes' | 'neutral' | 'no' {
  const n = foldTr(name);
  const c = foldTr(category);
  if (/ kahvalti/.test(n) || / kahvalti/.test(c)) return 'yes';
  // Ağır yemek adı önceliklidir: "Smoky XL Sandviç Menü", "Tavukburger" kahvaltılık sayılmaz
  if (HEAVY.test(n)) return BREAKFAST.test(n) && !/(burger| menu |beef|king|pizza|doner|kebap)/.test(n) ? 'yes' : 'no';
  if (BREAKFAST.test(n)) return 'yes';
  return HEAVY.test(c) ? 'no' : 'neutral';
}

// "Acı" bir alerjen değil, tercihtir: yalnız adında acı olduğu anlaşılan ürünler elenir
const SPICY = / (aci|acili|hot|spicy|jalapeno|arrabbiata|atom|cayenne|sriracha|bol acili) /;
export const looksSpicy = (name: string) => SPICY.test(foldTr(name));

/** Çeşitlilik için kaba yemek grubu (aynı gruptan en çok iki öneri gösterilir) */
export function foodGroup(name: string, category = ''): string {
  const a = foldTr(`${name} ${category}`);
  const G: [string, RegExp][] = [
    ['kahvalti', / (kahvalti|menemen|omlet|yumurta|simit|pogaca|kruvasan)/],
    ['burger', /(burger|whopper| king )/],
    ['pizza', /pizza/],
    ['doner', /(doner|iskender)/],
    ['cigkofte', / cig kofte/],
    ['pide', /( pide|lahmacun)/],
    ['kebap', /(kebap|kebab|izgara| sis |kofte)/],
    ['makarna', /(makarna|mant|noodle|ravioli)/],
    ['kumpir', /kumpir/],
    ['corba', / corba/],
    ['salata', / salata/],
    ['tost', /( tost|sandvic|gozleme|borek|boreg)/],
    ['tavuk', /(tavuk|chicken|kanat|nugget|tenders)/],
    ['pilav', / pilav/],
  ];
  return G.find(([, re]) => re.test(a))?.[0] ?? 'diger';
}
