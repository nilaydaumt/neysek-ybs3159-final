/* ───────── M28 + M29 · Ürün profili: mutfak etiketleri ve alerjen analizi ─────────
 * Saf (yan etkisiz) modül; hem arayüz (katalog, öneri sıralaması) hem sunucu (asistan) kullanır.
 *
 * GÜVENLİK İLKELERİ
 *  - Ürün ADINDAN yapılan her çıkarım "olası"dır; ASLA "doğrulanmış" sayılmaz.
 *  - Bir alerjenin adı geçmiyorsa durum "bilinmiyor"dur; "içermez" diye bir durum YOKTUR.
 *  - "Doğrulanmış" yalnız işletmenin yayımladığı alerjen bilgisinden gelir (veri katmanındaki allergens.status = 'listed').
 *  - Vejetaryen uygunluğu da addan çıkarıldığında yalnız "olası etsiz"dir; kesin uygun diye işaretlenmez.
 *  - Bu modül hiçbir ürünü "güvenli" yapmaz: alerjeni olan kullanıcıya, içeriği doğrulanmamış ürün önerilmez (bkz. recommend.ts).
 */
import type { AvoidId, CuisineId } from '../domain/types';

/** AB 1169/2011 Ek II'deki 14 alerjen grubu */
export const ALLERGENS = [
  { id: 'gluten', label: 'Gluten içeren tahıllar' },
  { id: 'milk', label: 'Süt' },
  { id: 'egg', label: 'Yumurta' },
  { id: 'soy', label: 'Soya' },
  { id: 'sesame', label: 'Susam' },
  { id: 'peanut', label: 'Yer fıstığı' },
  { id: 'treenuts', label: 'Sert kabuklu yemişler' },
  { id: 'fish', label: 'Balık' },
  { id: 'crustaceans', label: 'Kabuklular' },
  { id: 'molluscs', label: 'Yumuşakçalar' },
  { id: 'celery', label: 'Kereviz' },
  { id: 'mustard', label: 'Hardal' },
  { id: 'lupin', label: 'Acı bakla' },
  { id: 'sulphites', label: 'Sülfitler' },
] as const;
export type AllergenId = (typeof ALLERGENS)[number]['id'];
export type AllergenStatus = 'verified' | 'possible' | 'unknown';
export const allergenLabel = (id: AllergenId) => ALLERGENS.find((a) => a.id === id)?.label ?? id;

/** Kullanıcının seçebildiği "kaçındığım" seçenekleri → alerjen grupları ('spicy' alerjen değildir, tercih) */
export const AVOID_TO_ALLERGENS: Record<AvoidId, AllergenId[]> = {
  gluten: ['gluten'],
  dairy: ['milk'],
  egg: ['egg'],
  nuts: ['peanut', 'treenuts'],
  seafood: ['fish', 'crustaceans', 'molluscs'],
  spicy: [],
  soy: ['soy'],
  sesame: ['sesame'],
  celery: ['celery'],
  mustard: ['mustard'],
  lupin: ['lupin'],
  sulphites: ['sulphites'],
  onion: [],
  garlic: [],
};

/** Türkçe harfleri sadeleştirir, küçültür; sözcük sınırı aramaları için boşlukla çevreler */
export const foldTr = (s: string) =>
  ` ${s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/î/g, 'i')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;

const has = (hay: string, words: string[]) => words.some((w) => hay.includes(w));

// Sözcük kökleri (sadeleştirilmiş). Baştaki boşluk sözcük başını sabitler: " et " yalnız "et" sözcüğüdür.
const W = {
  chicken: [' tavuk', ' chicken', ' kanat', ' nugget', ' tender', ' pilic', ' schnitzel', ' snitzel', ' crispy', ' but '],
  meat: [' kofte', ' et ', ' etli', ' dana', ' kuzu', ' kebap', ' kebab', ' adana', ' urfa', ' iskender', ' beef', ' steak', ' bonfile', ' antrikot', ' kavurma', ' pirzola', ' sucuk', ' pastirma', ' sosis', ' salam', ' jambon', ' bacon', ' kiyma', ' ciger', ' roast', ' whopper', ' big king', ' king beef', ' hamburger', ' cheeseburger', ' burger', ' lahmacun', ' tantuni', ' kokorec', ' kavurmali', ' kusbasi', ' kiymali', ' doner'],
  fish: [' balik', ' somon', ' ton ', ' tonbalik', ' levrek', ' cupra', ' hamsi', ' mezgit', ' fish'],
  crust: [' karides', ' yengec', ' istakoz', ' shrimp'],
  moll: [' kalamar', ' midye', ' ahtapot'],
  burger: [' burger', ' whopper', ' big king', ' hamburger', ' cheeseburger', ' king beef', ' royale', ' hot dog', ' sosisli'],
  fast: [' burger', ' whopper', ' big king', ' royale', ' nugget', ' tender', ' patates kizart', ' cips', ' sogan halka', ' hot dog', ' sandvic', ' sandwich', ' wrap', ' pizza', ' tost', ' durum', ' doner', ' tantuni', ' kumpir', ' citir', ' menu', ' bucket', ' kova'],
  soup: [' corba', ' corbasi'],
  sweet: [' tatli', ' cheesecake', ' kek', ' pasta ', ' kurabiye', ' brownie', ' waffle', ' dondurma', ' baklava', ' kunefe', ' sutlac', ' kazandibi', ' profiterol', ' tiramisu', ' magnolia', ' muffin', ' donut', ' sufle', ' krep', ' pankek', ' pancake', ' kruvasan', ' sundae', ' trilece', ' lokma', ' kadayif', ' revani'],
  coffee: [' kahve', ' latte', ' espresso', ' cappuccino', ' americano', ' mocha', ' macchiato', ' flat white', ' filtre', ' cortado', ' frappe', ' affogato', ' chai', ' matcha', ' cay', ' sicak cikolata', ' salep', ' milkshake', ' smoothie', ' limonata', ' frozen', ' ice tea', ' kola', ' ayran', ' su ', ' soda', ' gazoz', ' meyve suyu', ' icecek', ' fanta', ' sprite'],
  world: [' pizza', ' makarna', ' spagetti', ' spaghetti', ' penne', ' fettuccine', ' noodle', ' sushi', ' wok', ' bowl', ' taco', ' tako', ' burrito', ' quesadilla', ' risotto', ' ravioli', ' lazanya', ' fajita', ' nachos', ' kase', ' kinoa', ' falafel', ' humus'],
  turkish: [' kebap', ' kebab', ' pide', ' lahmacun', ' doner', ' iskender', ' manti', ' kofte', ' gozleme', ' borek', ' pilav', ' kuru fasulye', ' kumpir', ' baklava', ' kunefe', ' menemen', ' tantuni', ' adana', ' urfa', ' beyti', ' cig kofte', ' simit', ' pogaca', ' ayran', ' sutlac', ' kazandibi', ' zeytinyagli', ' corba', ' bulgur', ' cacik', ' sarma', ' dolma'],
  home: [' kuru fasulye', ' pilav', ' tencere', ' guvec', ' turlu', ' karniyarik', ' mercimek', ' nohut', ' dolma', ' sarma', ' sulu', ' zeytinyagli', ' musakka', ' gunun yemegi', ' ev yemegi', ' sote', ' haslama', ' yahni', ' taze fasulye', ' bulgur', ' manti'],
  vegSignal: [' sebze', ' vejetaryen', ' vegan', ' falafel', ' mercimek koftesi', ' cig kofte', ' peynirli', ' margarita', ' margherita', ' mantar', ' ispanak', ' zeytinyagli', ' patates', ' salata', ' nohut', ' kuru fasulye', ' humus', ' pilav', ' makarna', ' penne', ' spagetti', ' gozleme', ' simit', ' pogaca', ' tost', ' corba', ' menemen', ' omlet'],
  spicy: [' aci ', ' acili', ' spicy', ' hot ', ' jalapeno', ' arrabbiata', ' atom', ' adana'],
};

const ALLERGEN_WORDS: Record<AllergenId, string[]> = {
  gluten: [' ekmek', ' burger', ' whopper', ' big king', ' royale', ' sandvic', ' sandwich', ' tost', ' durum', ' wrap', ' lavas', ' pide', ' lahmacun', ' pizza', ' makarna', ' spagetti', ' spaghetti', ' penne', ' fettuccine', ' noodle', ' manti', ' borek', ' gozleme', ' simit', ' pogaca', ' kruvasan', ' kek', ' kurabiye', ' brownie', ' waffle', ' baklava', ' kunefe', ' cheesecake', ' bulgur', ' citir', ' pane', ' nugget', ' tender', ' schnitzel', ' snitzel', ' crispy', ' cig kofte', ' iskender', ' tantuni', ' kofte', ' lazanya', ' ravioli', ' krep', ' pankek', ' pancake', ' muffin', ' donut', ' hot dog', ' sosisli', ' sogan halka', ' profiterol', ' tiramisu', ' kadayif', ' revani', ' lokma', ' taco', ' tako', ' burrito', ' quesadilla', ' beyti', ' galeta', ' kruton', ' eriste', ' sehriye', ' trilece', ' pasta '],
  milk: [' peynir', ' kasar', ' cheddar', ' mozzarella', ' parmesan', ' labne', ' sut', ' latte', ' cappuccino', ' mocha', ' macchiato', ' flat white', ' cortado', ' krema', ' tereyag', ' yogurt', ' ayran', ' cacik', ' dondurma', ' milkshake', ' cheesecake', ' kazandibi', ' pizza', ' kunefe', ' frappe', ' iskender', ' manti', ' sicak cikolata', ' cikolata', ' cheeseburger', ' salep', ' tiramisu', ' profiterol', ' magnolia', ' trilece', ' sundae', ' affogato', ' chai', ' alfredo', ' kremali', ' besamel', ' lazanya', ' quesadilla', ' kumpir', ' smoothie', ' brownie', ' waffle', ' kek', ' borek', ' pogaca', ' kruvasan', ' beyti'],
  egg: [' yumurta', ' omlet', ' menemen', ' mayonez', ' kek', ' brownie', ' waffle', ' cheesecake', ' kurabiye', ' krep', ' pankek', ' pancake', ' burger', ' whopper', ' big king', ' royale', ' nugget', ' tender', ' pane', ' schnitzel', ' snitzel', ' muffin', ' donut', ' tiramisu', ' profiterol', ' sezar', ' caesar', ' coleslaw', ' rus salata', ' eriste', ' trilece', ' revani', ' kruvasan', ' pogaca', ' borek'],
  soy: [' soya', ' noodle', ' wok', ' sushi', ' teriyaki', ' edamame', ' tofu'],
  sesame: [' susam', ' simit', ' tahin', ' humus', ' burger', ' whopper', ' big king', ' royale', ' falafel', ' sushi', ' helva'],
  peanut: [' yer fistig', ' fistik ezme', ' snickers', ' satay'],
  treenuts: [' findik', ' ceviz', ' badem', ' antep fistig', ' fistikli', ' baklava', ' kunefe', ' pesto', ' nutella', ' kadayif', ' kestane', ' kaju', ' praline'],
  fish: W.fish.concat([' sushi', ' sezar', ' caesar']),
  crustaceans: W.crust,
  molluscs: W.moll,
  celery: [' kereviz', ' sebze corba'],
  mustard: [' hardal', ' burger', ' whopper', ' big king', ' royale', ' hot dog', ' sosisli'],
  lupin: [' aci bakla', ' lupin'],
  sulphites: [' sarap', ' sirke', ' tursu', ' kuru kayisi', ' kuru uzum', ' balsamik'],
};

export interface FoodProfile {
  /** Addan çıkarılan mutfak etiketleri (öneri sıralaması için; sağlık iddiası değildir) */
  cuisines: CuisineId[];
  /** 'likely' = adına göre etsiz görünüyor (DOĞRULANMADI) · 'no' = et/tavuk/balık adı geçiyor · 'unknown' = çıkarılamıyor */
  vegetarian: 'likely' | 'no' | 'unknown';
  /** Adına göre içermesi OLASI alerjen grupları (doğrulanmış değildir) */
  possible: AllergenId[];
  /** Acı olabileceğine dair ad işareti (alerjen değil, tercih) */
  spicy: boolean;
  /** İçecek mi (yemek önerilerinde ana öğe sayılmaz) */
  drink: boolean;
}

export function analyzeFood(name: string, category = '', venueCategory = ''): FoodProfile {
  const n = foldTr(name);
  const all = foldTr(`${name} ${category}`);
  const cigKofte = n.includes(' cig kofte');
  const mercimekKofte = n.includes(' mercimek kofte');
  const chicken = has(n, W.chicken);
  // "çiğ köfte" ve "mercimek köftesi" zincir menülerinde etsizdir; yine de yalnız "olası etsiz" sayılır
  const meat = !cigKofte && !mercimekKofte && has(n.replace(' tavuk doner', ' ').replace(' tavuk burger', ' '), W.meat) && !(chicken && !has(n, [' et ', ' etli', ' dana', ' kuzu', ' beef', ' kofte', ' kiyma']));
  const fish = has(n, W.fish) || has(n, W.crust) || has(n, W.moll);
  const sweet = has(all, W.sweet);
  const drink = has(all, W.coffee) && !has(n, W.burger) && !n.includes(' menu');
  const cuisines = new Set<CuisineId>();
  if (chicken) cuisines.add('chicken');
  if (meat) cuisines.add('meat');
  if (has(n, W.fast) || venueCategory === 'fast_food') cuisines.add('fastfood');
  if (has(n, W.soup)) cuisines.add('soup');
  if (sweet || drink || venueCategory === 'cafe') cuisines.add('cafe');
  if (has(n, W.world)) cuisines.add('world');
  if (has(n, W.turkish)) cuisines.add('turkish');
  if (has(n, W.home)) cuisines.add('homestyle');
  const vegetarian: FoodProfile['vegetarian'] = meat || chicken || fish ? 'no' : cigKofte || mercimekKofte || has(n, W.vegSignal) ? 'likely' : 'unknown';
  if (vegetarian === 'likely' && !drink && !sweet) cuisines.add('vegetarian');
  const possible = ALLERGENS.map((a) => a.id).filter((id) => has(all, ALLERGEN_WORDS[id]));
  return { cuisines: [...cuisines], vegetarian, possible, spicy: has(n, W.spicy), drink };
}

/** Kullanıcının kaçındıklarıyla çakışan OLASI alerjen grupları (boşsa: adından çakışma çıkmadı — yine de DOĞRULANMIŞ değildir) */
export function avoidConflicts(possible: readonly AllergenId[], avoid: readonly AvoidId[]): AllergenId[] {
  const wanted = new Set(avoid.flatMap((a) => AVOID_TO_ALLERGENS[a] ?? []));
  return possible.filter((p) => wanted.has(p));
}
