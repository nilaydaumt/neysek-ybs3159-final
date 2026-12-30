/**
 * M48 · İçerik, alerjen ve kalori bilgisi.
 *
 * İKİ KAYNAK vardır ve ekranda birbirine karıştırılmaz:
 *  1) RESMÎ: markanın kendi sitesinde yayımladığı değerler (src/data/nutrition/official.ts) — "≈" işareti almaz.
 *  2) TAHMİNİ: ürün adına ve kategorisine göre TİPİK içerik, OLASI alerjen ve YAKLAŞIK kalori aralığı — hepsi "≈" ile gösterilir.
 *
 * Güvenlik kuralı: tahmin HİÇBİR ZAMAN "alerjen içermez" demez. Listede olmayan bir alerjen "yok" anlamına gelmez;
 * tarif işletmeden işletmeye değişir. Bu yüzden tahmini liste her zaman "olası" diye sunulur.
 * Kalori aralıkları tipik porsiyonlar içindir (genel besin tablolarındaki 100 g değerleri × olağan porsiyon); ölçüm değildir.
 */
import { OFFICIAL } from '../data/nutrition/official';
import { analyzeFood, foldTr, type AllergenId } from './foodProfile';

export interface NutritionInfo {
  /** Tek değer (resmî) ya da aralık (tahmini) */
  kcal: { value?: number; range?: [number, number]; official: boolean; note?: string } | null;
  ingredients: { list: string[]; official: boolean } | null;
  allergens: { list: AllergenId[]; official: boolean } | null;
  /** Resmî verinin kaynağı (yalnız official alanlar için) */
  source?: { title: string; url: string; readAt?: string; sourceDate?: string };
  /** Kaynağın "içerebilir / eser miktar" dediği alerjenler (çapraz temas) */
  traces?: AllergenId[];
}

type Rule = [re: RegExp, lo: number, hi: number, ing: string, alg?: AllergenId[]];
const G: AllergenId[] = ['gluten'];
const M: AllergenId[] = ['milk'];
const GM: AllergenId[] = ['gluten', 'milk'];
const GME: AllergenId[] = ['gluten', 'milk', 'egg'];
const BURGER: AllergenId[] = ['gluten', 'milk', 'egg', 'sesame', 'mustard', 'soy'];

/** Sıra önemlidir: özel olan önce gelir. Desenler foldTr (küçük harf, Türkçe karaktersiz, boşlukla çevrili) metne uygulanır. */
const RULES: Rule[] = [
  // ── paketli içecekler ──
  [/^ su /, 0, 0, 'su'],
  [/ cola zero| zero /, 0, 5, 'gazlı içecek, tatlandırıcı'],
  [/ red bull/, 100, 120, 'enerji içeceği, şeker, kafein'],
  [/ churchill/, 5, 20, 'soda, limon, tuz'],
  [/ meyveli soda| soda .* (cilek|limon|kivi|nar)|(karpuz|limonlu|kivili|narli) .*soda/, 40, 110, 'soda, meyve aroması, şeker'],
  [/ soda/, 0, 5, 'maden suyu'],
  [/ cola| coca| sprite| schweppes| gazoz| kutu icecek| pepsi| fanta/, 120, 160, 'gazlı içecek, şeker'],
  [/ ice tea| lipton/, 90, 130, 'soğuk çay, şeker'],
  [/ salgam/, 10, 30, 'şalgam suyu, tuz'],
  [/ ayran/, 60, 130, 'yoğurt, su, tuz', M],
  [/ sikma | nar suyu| portakal suyu| havuc suyu| elma suyu| meyve suyu/, 90, 170, 'meyve suyu'],
  // ── kahve / sıcak içecek ──
  [/ affogato/, 150, 250, 'espresso, dondurma', M],
  [/ espresso milkshake/, 300, 450, 'süt, dondurma, espresso', M],
  [/ con panna| compana| viennese/, 60, 140, 'espresso, krema', M],
  [/^ (espresso |aromali )?macchiato /, 15, 60, 'espresso, süt köpüğü', M],
  [/ espresso| red eye| black eye| death eye/, 2, 15, 'kahve'],
  [/ sutlu americano| sutlu filtre| sutlu kahve| sutlu nescafe/, 30, 90, 'kahve, süt', M],
  [/ americano| filtre| v60| chemex| cold brew| brew | ethiopia| kenya| guatemala| colombia| brazilian| french vanilla| chocolate raspberry| hazelnut| irish cream| nescafe/, 2, 20, 'kahve'],
  [/ frappe/, 220, 400, 'süt, buz, kahve ya da meyve şurubu, şeker', M],
  [/ white mocha| zebra mocha| mocha| iced chocolate| iced white chocolate/, 220, 380, 'espresso, süt, çikolata sosu', M],
  [/ lotus latte/, 220, 340, 'espresso, süt, karamelli bisküvi kreması', ['milk', 'gluten', 'soy']],
  [/ bademli latte| cafe miel| salted caramel| caramel macchiato| pumpkin| tiramisu latte| aromali .*latte| aromali ice latte| aromali cappuccino/, 160, 300, 'espresso, süt, aroma şurubu', M],
  [/ matcha| matea/, 120, 240, 'matcha (yeşil çay tozu), süt', M],
  [/ chai/, 150, 250, 'baharatlı çay, süt, şeker', M],
  [/ latte| flat white| cappuccino| cortado/, 90, 200, 'espresso, süt', M],
  [/ turk kahvesi| dibek| menengic/, 5, 60, 'kahve (şekerli istenirse şeker)'],
  [/ salep/, 180, 280, 'süt, salep, şeker, tarçın', M],
  [/ sicak cikolata| beyaz cikolata| beyaz sicak/, 220, 360, 'süt, çikolata', ['milk', 'soy']],
  [/ sicak sut| balli sut/, 150, 220, 'süt, bal', M],
  [/^ bal /, 40, 70, 'bal'],
  [/ sutlu cay/, 30, 70, 'çay, süt', M],
  [/ oralet/, 40, 80, 'aromalı içecek tozu, şeker'],
  [/ cay| ihlamur| papatya| hibiscus| rooibos| oolong| grey | ginseng| kusburnu| melisa| nane limon| kuzu kulagi| herakles/, 0, 15, 'demleme çay ya da bitki çayı'],
  // ── soğuk içecek ──
  [/ milkshake/, 320, 520, 'süt, dondurma, aroma', M],
  [/ smoothie/, 160, 300, 'meyve, buz (bazı tariflerde yoğurt ya da süt)'],
  [/ frozen/, 140, 260, 'meyve püresi, buz, şeker'],
  [/ limonata| cool lime| mojito| bubble gum/, 100, 200, 'limon ya da meyve, şeker, su, nane'],
  // ── kahvaltı ──
  [/ serpme kahvalti/, 800, 1300, 'peynir çeşitleri, zeytin, yumurta, reçel, bal, tereyağı, ekmek, domates, salatalık', ['gluten', 'milk', 'egg', 'sesame']],
  [/ kahvalti/, 550, 850, 'peynir, zeytin, yumurta, reçel, ekmek, domates, salatalık', ['gluten', 'milk', 'egg', 'sesame']],
  [/ balli sabah/, 450, 700, 'kaymak, bal, ekmek', GM],
  [/ menemen/, 280, 420, 'yumurta, domates, biber, yağ', ['egg']],
  [/ sucuklu yumurta/, 380, 520, 'yumurta, sucuk, yağ', ['egg']],
  [/ omlet| yagda yumurta/, 220, 380, 'yumurta, yağ', ['egg', 'milk']],
  [/ simit/, 300, 480, 'simit (un, susam), peynir', ['gluten', 'sesame', 'milk']],
  [/ pogaca/, 250, 350, 'un, yağ, yoğurt, peynir', GME],
  [/ kruvasan/, 280, 480, 'un, tereyağı', GME],
  [/ su boregi| borek| boregi/, 320, 480, 'yufka, peynir ya da ıspanak, yağ', GME],
  [/ gozleme/, 380, 560, 'yufka, iç harç (peynir, patates ya da kıyma), yağ', GM],
  [/ avokadolu tost| avokadolu sandvic/, 350, 500, 'ekmek, avokado', G],
  [/ tost/, 350, 520, 'ekmek, kaşar peyniri (çeşidine göre sucuk)', GM],
  [/ ton balikli/, 380, 520, 'ekmek, ton balığı, mayonez, yeşillik', ['gluten', 'fish', 'egg']],
  [/ sandvic/, 380, 560, 'ekmek, tavuk ya da et, yeşillik, sos', ['gluten', 'egg', 'mustard']],
  // ── burger / fast food ──
  [/ nugget| tenders| citir tavuk| popcorn| citir kup| tavuk toplari| chicken finger/, 300, 520, 'paneli tavuk, kızartma yağı', ['gluten', 'egg', 'soy']],
  [/ kanat/, 350, 600, 'tavuk kanadı, baharat, kızartma yağı', G],
  [/ parca tavuk/, 650, 950, 'paneli kemikli tavuk, kızartma yağı', ['gluten', 'egg', 'soy']],
  [/ sogan halkasi/, 250, 430, 'paneli soğan, kızartma yağı', G],
  [/ cheese stick| citir peynir| peynir cubu/, 280, 420, 'paneli peynir, kızartma yağı', GME],
  [/ kizartma tabagi/, 600, 900, 'patates, paneli tavuk, soğan halkası, kızartma yağı', ['gluten', 'egg']],
  [/ patates| fries/, 280, 420, 'patates, kızartma yağı, tuz'],
  [/ chicken burger|tavukburger| tavuk burger| chicken royale| king chicken| mini burger/, 450, 650, 'burger ekmeği, paneli tavuk, marul, mayonez', BURGER],
  [/burger| whopper| big king/, 500, 800, 'burger ekmeği, dana köfte, marul, domates, sos (çeşidine göre peynir)', BURGER],
  [/ roast beef| beef n cheddar| biftek/, 420, 600, 'sandviç ekmeği, dana eti, sos', BURGER],
  [/ roast chicken/, 400, 560, 'sandviç ekmeği, tavuk, marul, sos', BURGER],
  // ── pizza / pide / hamur ──
  [/ parca pizza| dilim pizza/, 250, 380, 'pizza hamuru, domates sosu, mozzarella', GM],
  [/ pizza| margarita| sucuklu orta| efsane| partiterra| vejetaryen orta| bol bol| ege buyuk| fume kaburga/, 800, 1400, 'pizza hamuru, domates sosu, mozzarella, üst malzeme', GM],
  [/ lahmacun/, 250, 350, 'ince hamur, kıyma, domates, biber, soğan', G],
  [/ tirnak pide/, 200, 320, 'un, maya, susam', ['gluten', 'sesame']],
  [/ pide/, 600, 900, 'pide hamuru, iç harç (kıyma, kuşbaşı ya da kaşar)', GM],
  [/ sarimsakli ekmek/, 250, 400, 'ekmek, tereyağı, sarımsak', GM],
  // ── döner / kebap / ızgara ──
  [/ iskender/, 750, 1000, 'döner eti, pide, domates sosu, tereyağı, yoğurt', GM],
  [/ pilav ustu doner/, 650, 850, 'pirinç pilavı, döner eti', []],
  [/ doner durum| durum .*doner/, 500, 750, 'lavaş, döner eti, yeşillik', G],
  [/ adana| urfa/, 500, 750, 'kıyma kebap, lavaş, közlenmiş sebze', G],
  [/ tavuk sis/, 400, 600, 'ızgara tavuk, pilav ya da bulgur, salata', []],
  [/ kofte porsiyon| kasap kofte| izgara kofte/, 500, 750, 'dana köfte, pilav ya da patates, salata', ['gluten', 'egg']],
  // ── çiğ köfte ──
  [/ doritoslu| tako/, 450, 700, 'çiğ köfte, mısır cipsi, yeşillik, sos', G],
  [/ cig kofte.* durum| durum menu| mega durum/, 350, 520, 'lavaş, çiğ köfte (bulgur, salça, baharat), yeşillik, nar ekşisi', G],
  [/ cig kofte| joker/, 350, 550, 'bulgur, salça, baharat, yeşillik, nar ekşisi', G],
  // ── mantı / makarna ──
  [/ ravioli/, 500, 700, 'makarna hamuru, peynir, sos', GME],
  [/ manti/, 500, 750, 'hamur, kıyma, yoğurt, tereyağlı sos', GME],
  [/ makarna| penne/, 600, 850, 'makarna, tavuk, sos (kremalı çeşitlerde krema)', GM],
  // ── ana yemek / yan ──
  [/ tavada tavuk| tavuk sote| soslu tavuk/, 500, 750, 'tavuk, sos, biber, mantar; yanında pilav ya da makarna', GM],
  [/ tavuklu pilav/, 500, 700, 'pirinç pilavı, tavuk', []],
  [/ pirinc pilavi| bulgur pilavi/, 250, 380, 'pirinç ya da bulgur, yağ', []],
  [/ kumpir/, 600, 950, 'fırın patates, tereyağı, kaşar, karışık garnitür', ['milk', 'egg']],
  [/ mercimek corbasi/, 150, 250, 'kırmızı mercimek, soğan, havuç, yağ', []],
  [/ yayla corbasi/, 130, 220, 'yoğurt, pirinç, nane', ['milk', 'egg', 'gluten']],
  [/ corba/, 120, 250, 'sebze ya da bakliyat, su, yağ', []],
  [/ sezar/, 350, 550, 'marul, tavuk, kruton, parmesan, sos', ['gluten', 'milk', 'egg', 'fish']],
  [/ salata/, 100, 300, 'mevsim yeşillikleri, domates, salatalık, sos', []],
  [/ yogurt/, 80, 140, 'yoğurt', M],
  // ── tatlı ──
  [/ kunefe/, 450, 650, 'kadayıf, peynir, tereyağı, şerbet', ['gluten', 'milk', 'treenuts']],
  [/ baklava/, 350, 550, 'yufka, tereyağı, ceviz ya da fıstık, şerbet', ['gluten', 'milk', 'treenuts']],
  [/ sutlac/, 250, 350, 'süt, pirinç, şeker', M],
  [/ sufle| suffle/, 350, 500, 'çikolata, tereyağı, yumurta, un', ['gluten', 'milk', 'egg', 'soy']],
  [/ waffle/, 550, 850, 'waffle hamuru, çikolata ya da meyve, sos', ['gluten', 'milk', 'egg', 'treenuts', 'soy']],
  [/ san sebastian| cheesecake/, 350, 520, 'krem peynir, krema, yumurta, şeker', GME],
  [/ tiramisu/, 300, 450, 'mascarpone, kedi dili bisküvi, kahve, kakao', GME],
  [/ brownie| browni/, 350, 500, 'çikolata, tereyağı, yumurta, un', ['gluten', 'milk', 'egg', 'soy', 'treenuts']],
  [/ magnol/, 300, 450, 'süt, krema, bisküvi, meyve', GME],
  [/ dondurma/, 150, 300, 'süt, şeker, aroma', M],
  [/ pasta| kek| dome| cup| dreams| ruyasi| triade/, 300, 520, 'un, yumurta, şeker, krema ya da çikolata', ['gluten', 'milk', 'egg', 'soy']],
];

/** Kategoriye göre son çare (ad tanınmadıysa). Burada içerik ancak çok genel yazılabilir. */
const BY_CATEGORY: Rule[] = [
  [/ tatli| pasta/, 300, 520, 'un, yumurta, şeker, krema ya da çikolata', ['gluten', 'milk', 'egg', 'soy']],
  [/ moctail| mocktail| handmade/, 100, 220, 'meyve şurubu, soda ya da meyve suyu, buz'],
  [/ duo/, 300, 520, 'un, yumurta, şeker, krema ya da çikolata', ['gluten', 'milk', 'egg', 'soy']],
];

const MENU_EXTRA: [number, number] = [430, 560]; // orta patates + kutu içecek

function match(rules: Rule[], text: string): Rule | undefined {
  return rules.find(([re]) => re.test(text));
}

const round10 = (n: number) => Math.round(n / 10) * 10;

/** Ürün adına ve kategorisine göre TAHMİNİ bilgi; tanınmayan üründe null (uydurulmaz) */
export function estimateNutrition(name: string, category = ''): Omit<NutritionInfo, 'source'> | null {
  // "Tenders + Patates + Ayran" gibi birleşik adlar: her parça ayrı tahmin edilir ve toplanır; bir parça tanınmazsa kalori verilmez
  const parts = name.split('+').map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    const each = parts.map((p) => estimateOne(p.replace(/\bmen[üu]\b/gi, ''), category));
    const ok = each.every((e) => e?.kcal);
    const lo = each.reduce((a, e) => a + (e?.kcal?.range?.[0] ?? e?.kcal?.value ?? 0), 0);
    const hi = each.reduce((a, e) => a + (e?.kcal?.range?.[1] ?? e?.kcal?.value ?? 0), 0);
    const ing = [...new Set(each.flatMap((e) => e?.ingredients?.list ?? []))];
    const alg = [...new Set<AllergenId>([...each.flatMap((e) => e?.allergens?.list ?? []), ...analyzeFood(name, category).possible])];
    if (!ok && !ing.length && !alg.length) return null;
    return {
      kcal: ok ? { range: [round10(lo), round10(hi)], official: false } : null,
      ingredients: ok && ing.length ? { list: ing, official: false } : null,
      allergens: alg.length ? { list: alg, official: false } : null,
    };
  }
  return estimateOne(name, category);
}

function estimateOne(name: string, category: string): Omit<NutritionInfo, 'source'> | null {
  const n = foldTr(name);
  const rule = match(RULES, n) ?? match(BY_CATEGORY, foldTr(category));
  const possible = analyzeFood(name, category).possible;
  if (!rule) return possible.length ? { kcal: null, ingredients: null, allergens: { list: possible, official: false } } : null;
  let [, lo, hi] = rule;
  const [, , , ing, alg = []] = rule;
  // Boy ve adet düzeltmeleri (yaklaşık)
  const grams = n.match(/ (\d{3,4}) g /);
  if (grams && / cig kofte/.test(n)) {
    const g = Number(grams[1]);
    lo = g * 1.8;
    hi = g * 2.3;
  } else {
    if (/ 1 5 | duble | double | xl | mega | buyuk | iki kisilik/.test(n) && !/ espresso| turk kahvesi| sikma/.test(n)) {
      lo *= 1.35;
      hi *= 1.5;
    } else if (/ mini | kucuk | kids | cocuk /.test(n)) {
      lo *= 0.6;
      hi *= 0.75;
    }
    const litre = n.match(/ 1 l /);
    if (litre && hi > 0) {
      lo *= 3;
      hi *= 3;
    }
  }
  const isMenu = / menu/.test(n) && !/ kahvalti/.test(n);
  // Patates + içecek yalnız fast-food menülerine eklenir (burger, sandviç, paneli tavuk); iskender ya da dürüm menüsüne eklenmez
  const side = isMenu && / burger ekmegi| sandvic ekmegi| paneli | tavuk kanadi/.test(foldTr(ing)) && !/ patates| fries/.test(foldTr(ing));
  if (side) {
    const small = / mini | kucuk | kids | cocuk /.test(n) ? 0.6 : 1; // küçük boy yan ürün ve içecek
    lo += MENU_EXTRA[0] * small;
    hi += MENU_EXTRA[1] * small;
  }
  const list = [...new Set<AllergenId>([...alg, ...possible])];
  return {
    kcal: hi > 0 ? { range: [round10(lo), round10(hi)], official: false } : { value: 0, official: false },
    ingredients: { list: (side ? `${ing}, patates kızartması, içecek` : ing).split(', '), official: false },
    allergens: list.length ? { list, official: false } : null,
  };
}

/** Bir ürün için gösterilecek bilgi: resmî kayıt varsa o alanlar resmîdir, kalanlar tahminle tamamlanır */
export function nutritionFor(dish: { name: string; category?: string | null; restaurantId: string }): NutritionInfo | null {
  const est = estimateNutrition(dish.name, dish.category ?? '');
  const off = OFFICIAL[dish.restaurantId]?.items[dish.name];
  if (!off) return est;
  const src = OFFICIAL[dish.restaurantId];
  return {
    kcal: off.kcal != null ? { value: Math.round(off.kcal), official: true, ...(off.note ? { note: off.note } : {}) } : (est?.kcal ?? null),
    ingredients: off.ingredients ? { list: off.ingredients, official: true } : (est?.ingredients ?? null),
    allergens: off.allergens ? { list: off.allergens, official: true } : (est?.allergens ?? null),
    source: { title: src.title, url: off.url ?? src.url, readAt: src.readAt, ...(src.sourceDate ? { sourceDate: src.sourceDate } : {}) },
    ...(off.traces?.length ? { traces: off.traces } : {}),
  };
}

/** Kısa kalori metni: resmî "765 kcal", tahmini "≈ 500–800 kcal" */
export function kcalText(k: NutritionInfo['kcal']): string | null {
  if (!k) return null;
  if (k.value != null) return `${k.official ? '' : '≈ '}${k.value} kcal`;
  return k.range ? `≈ ${k.range[0]}–${k.range[1]} kcal` : null;
}

const SHORT: Record<AllergenId, string> = {
  gluten: 'gluten', milk: 'süt', egg: 'yumurta', soy: 'soya', sesame: 'susam', peanut: 'yer fıstığı', treenuts: 'kuruyemiş',
  fish: 'balık', crustaceans: 'kabuklu deniz ürünü', molluscs: 'yumuşakça', celery: 'kereviz', mustard: 'hardal', lupin: 'acı bakla', sulphites: 'sülfit',
};
/** Kısa alerjen adları: "süt, gluten" */
export const allergenShort = (ids: AllergenId[]) => ids.map((a) => SHORT[a] ?? a).join(', ');

/** Tek satırlık alerjen metni: tahminde "Olası alerjen: …", resmî kaynakta "Alerjen: …". Liste yoksa null ("yok" DENMEZ). */
export function allergenLine(a: NutritionInfo['allergens']): string | null {
  if (!a?.list.length) return null;
  return `${a.official ? 'Alerjen' : 'Olası alerjen'}: ${allergenShort(a.list)}`;
}
