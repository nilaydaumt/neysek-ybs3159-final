import { allergenExclusion } from './recommend';
import { IS_DEMO } from '../config/mode';
/**
 * NEYSEK? DEMO ASİSTAN — kurallara dayalı öneri motoru.
 *
 * Gerçek bir dil modeli DEĞİLDİR. Türkçe talepteki tutar, yemek türü, açlık durumu ve
 * "akşama para kalsın" gibi kalıpları anahtar kelimelerle yakalar; öneriyi yalnızca yerel
 * demo verisinden, bütçe motorunun hesapladığı üst sınıra göre seçer.
 */
import type { AvoidId, DayPlan, Dish, DishTag, Expense, MealKind, Preferences, Restaurant } from '../domain/types';
import { currentMeal, mealPhrase, summarize, type DaySummary, type MealStatus } from './budget';
import { formatTL, type Kurus, TL } from './money';
import type { RestaurantStats } from './ranking';
import { dishCost, uncertainFee, worstCaseCost } from './cost';

export interface AssistantContext {
  restaurants: Restaurant[];
  stats: Map<string, RestaurantStats>;
  prefs: Preferences;
  plan: DayPlan;
  dayExpenses: Expense[];
  now: Date;
  /** Yapay zekâ modunda serbest sorular da (ör. "bu yemeği yersem ne kalır?") bütçe planına gider */
  allowOpenQuestions?: boolean;
  /** M38: gerçek yapay zekâ sohbeti açık (kullanıcı izin verdi). Selam, teşekkür, kapsam dışı ve "bütçe bitti" mesajları da cihazda
   *  hazır yanıtla kesilmez; sunucuya gider ve yapay zekâ doğal biçimde yanıtlar. Yapay zekâ kullanılamazsa sunucu kural tabanlı yanıt verir. */
  chat?: boolean;
}

export interface Suggestion {
  dishId: string;
  restaurantId: string;
  dishName: string;
  restaurantName: string;
  price: Kurus;
  fits: boolean;
  reason: string;
  mealId?: string;
}

export interface AssistantReply {
  text: string;
  detail?: string;
  suggestions?: Suggestion[];
  alternativesTitle?: string;
  alternatives?: Suggestion[];
  actions?: { label: string; to: string }[];
  limited?: boolean;
}

export interface ParsedRequest {
  amount?: Kurus;
  categories: DishTag[];
  vegan: boolean;
  hungry: boolean;
  light: boolean;
  economic: boolean;
  targetMeal?: MealKind;
  protectMeal?: MealKind;
  avoid: AvoidId[];
  wantsRecommendation: boolean;
  greeting: boolean;
  thanks: boolean;
  unsupported?: string;
}

/* ───────── Metin çözümleme ───────── */

export function normalize(input: string): string {
  return input
    .toLocaleLowerCase('tr')
    .replace(/[’'`´]/g, '')
    .replace(/[!?.,;:()"“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ONES: Record<string, number> = { bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9 };
const TENS: Record<string, number> = { on: 10, yirmi: 20, otuz: 30, kırk: 40, elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90 };

/** "iki yüz elli" → 250, "yüz" → 100. Rakam yoksa yazıyla sayıyı yakalar. */
export function parseTurkishNumberWords(text: string): number | undefined {
  const words = text.split(' ');
  let best: number | undefined;
  let i = 0;
  while (i < words.length) {
    let total = 0;
    let current = 0;
    let used = false;
    let j = i;
    for (; j < words.length; j++) {
      const w = words[j].replace(/(lik|lık|luk|lük|tl|liralık)$/u, '');
      if (w in ONES) current += ONES[w];
      else if (w in TENS) current += TENS[w];
      else if (w === 'yüz') current = (current || 1) * 100;
      else if (w === 'bin') {
        total += (current || 1) * 1000;
        current = 0;
      } else break;
      used = true;
    }
    if (used) {
      const v = total + current;
      // "bir" tek başına sayı değil ("bir şey"); en az 10 olmalı
      if (v >= 10 && (best === undefined || v > best)) best = v;
      i = j;
    } else i++;
  }
  return best;
}

const NON_MONEY_UNIT = /^(dk|dakika|dakikalık|km|metre|kişi|kişilik|saat|gün|adet|tane|porsiyon)/u;

export function parseAmount(norm: string): Kurus | undefined {
  const re = /(\d{1,5}(?:[.,]\d{1,2})?)\s*([a-zçğıöşü₺]*)/gu;
  let m: RegExpExecArray | null;
  let fallback: number | undefined;
  while ((m = re.exec(norm))) {
    const value = Number(m[1].replace(',', '.'));
    const unit = m[2] ?? '';
    if (NON_MONEY_UNIT.test(unit)) continue;
    if (/^(tl|₺|lira|liralık|tllik)/u.test(unit) || norm.includes('₺')) return TL(value);
    if (fallback === undefined && value >= 20) fallback = value;
  }
  if (fallback !== undefined && /(bütçe|param|var|kadar|altı|fazla|en çok|ile)/u.test(norm)) return TL(fallback);
  const words = parseTurkishNumberWords(norm);
  if (words !== undefined && /(tl|lira|bütçe|param|var)/u.test(norm)) return TL(words);
  return undefined;
}

const CATEGORY_PATTERNS: [RegExp, DishTag[]][] = [
  [/tavuk|piliç|chicken/u, ['chicken']],
  [/\bet\b|etli|köfte|kebap|döner|biftek|kırmızı et/u, ['meat']],
  [/vejetaryen|vejeteryan|etsiz|sebze|zeytinyağlı/u, ['vegetarian']],
  [/burger|hamburger|fast ?food|patates/u, ['fastfood']],
  [/makarna|noodle|wok|italyan|dünya mutfağı|uzak ?doğu|asya/u, ['world']],
  [/çorba|mercimek/u, ['soup']],
  [/pilav|ev yemeği|lokanta|türk mutfağı/u, ['turkish', 'homestyle']],
  [/kahve|tatlı|kurabiye|brownie|latte|kafe/u, ['cafe']],
  [/salata/u, ['light']],
];

const AVOID_PATTERNS: [RegExp, AvoidId][] = [
  [/glutensiz|gluten içermeyen|çölyak/u, 'gluten'],
  [/sütsüz|laktozsuz|süt ürünü olmayan/u, 'dairy'],
  [/yumurtasız/u, 'egg'],
  [/acısız|acı olmasın/u, 'spicy'],
];

export function parseRequest(input: string, now: Date = new Date()): ParsedRequest {
  const n = normalize(input);
  const categories = new Set<DishTag>();
  for (const [re, tags] of CATEGORY_PATTERNS) if (re.test(n)) tags.forEach((t) => categories.add(t));
  const vegan = /vegan/u.test(n);
  if (vegan) categories.add('vegetarian');

  const protect = n.match(/(akşam|akşama|akşamı|akşamki|kahvaltı|öğle)\w*\s(?:için\s|yemeği için\s|yemeğine\s)?(?:de\s)?(?:biraz\s)?(?:param|para|bütçe|bütçem|yer)?\s?(?:kalsın|kalması|bırak|ayır|dursun)/u);
  let protectMeal: MealKind | undefined;
  if (protect) protectMeal = protect[1].startsWith('akşam') ? 'dinner' : protect[1].startsWith('kahvaltı') ? 'breakfast' : 'lunch';

  let targetMeal: MealKind | undefined;
  if (/kahvaltı/u.test(n) && protectMeal !== 'breakfast') targetMeal = 'breakfast';
  else if (/öğle|öğlen/u.test(n) && protectMeal !== 'lunch') targetMeal = 'lunch';
  else if (/akşam/u.test(n) && protectMeal !== 'dinner') targetMeal = 'dinner';
  if (protectMeal && !targetMeal) {
    // "akşama para kalsın" → şimdiki öğün hedeflenir
    const h = now.getHours();
    targetMeal = h < 11 ? 'breakfast' : 'lunch';
  }

  let unsupported: string | undefined;
  if (/kalori|protein|karbonhidrat|diyet|kilo ver|makro/u.test(n))
    unsupported = 'Besin değeri ve kalori verisi tutmuyorum. NEYSEK? bir diyet ya da kalori takip uygulaması değil; bütçene ve tercihine uyan yemekleri bulmana yardım ediyorum.';
  else if (/sipariş|rezervasyon|kurye|eve gelsin|teslimat/u.test(n))
    unsupported = 'NEYSEK’te sipariş, rezervasyon veya ödeme yok. Seçtiğin yemeği harcama olarak kaydedip bütçeni güncelleyebilirim.';
  else if (/hava durumu|maç|haber|döviz|borsa|ödev/u.test(n))
    unsupported = IS_DEMO ? 'Bu konuda yardımcı olamıyorum. Yalnızca bütçene ve tercihlerine göre örnek yemek önerebiliyorum.' : 'Bu konuda yardımcı olamıyorum. Yalnızca bütçene ve tercihlerine göre doğrulanmış menülerden öneri yapabiliyorum.';
  else if (/adres|yol tarifi|nerede|konumum|harita/u.test(n))
    unsupported = IS_DEMO ? 'Doğrulanmış konum verisi kullanmıyorum; restoranlardaki yürüme süreleri örnek veridir. Bütçene uyan seçenekleri listeleyebilirim.' : 'Yol tarifi vermiyorum. İşletme adreslerini Keşfet ekranında görebilirsin; bütçene uyan seçenekleri listeleyebilirim.';

  const avoid: AvoidId[] = [];
  for (const [re, id] of AVOID_PATTERNS) if (re.test(n)) avoid.push(id);

  return {
    amount: parseAmount(n),
    categories: [...categories],
    vegan,
    hungry: /çok aç|acıktım|açım|aç kurt|doyurucu|doyayım|karnım|bol porsiyon|açlıktan/u.test(n),
    light: /hafif|az ye|salata/u.test(n),
    economic: /ekonomik|ucuz|uygun fiyat|hesaplı|en uygun|bütçe dostu|öğrenci dostu|tasarruf/u.test(n),
    targetMeal,
    protectMeal,
    avoid,
    wantsRecommendation: /ne yesem|ne yesek|ne yiyeyim|öner|öneri|tavsiye|bir şey|bişey|istiyorum|yemek|acıktım|aç/u.test(n),
    greeting: /^(merhaba|selam|selamlar|hey|günaydın|iyi akşamlar|iyi günler|naber)\b/u.test(n),
    thanks: /teşekkür|sağ ol|sağol|eyvallah|süper|harika/u.test(n),
    unsupported,
  };
}

/* ───────── Öneri ───────── */

const tagLabel: Partial<Record<DishTag, string>> = {
  chicken: 'tavuklu',
  meat: 'etli',
  vegetarian: 'vejetaryen',
  vegan: 'vegan',
  fastfood: 'fast food',
  world: 'dünya mutfağı',
  soup: 'çorba',
  turkish: 'Türk mutfağı',
  homestyle: 'ev yemeği',
  cafe: 'kahve & tatlı',
  light: 'hafif',
};

const fmt = (k: Kurus) => formatTL(k);

interface Scored {
  dish: Dish;
  rest: Restaurant;
  score: number;
}

function matchesCategories(d: Dish, req: ParsedRequest): boolean {
  if (req.vegan && !d.tags.includes('vegan')) return false;
  const cats = req.categories.filter((c) => c !== 'light');
  if (cats.length === 0) return true;
  return cats.some((c) => d.tags.includes(c));
}

function buildReason(s: Scored, limit: Kurus, req: ParsedRequest, stats?: RestaurantStats): string {
  const parts: string[] = [];
  const under = limit - worstCaseCost(s.dish);
  if (under >= 0) parts.push(under === 0 ? 'Bütçene tam uyuyor' : `Bütçenin ${fmt(under)} altında`);
  if (uncertainFee(s.dish)) parts.push(`+ olası ${(s.dish.possibleFee?.label ?? 'ek ücret').toLocaleLowerCase('tr')} ${fmt(uncertainFee(s.dish))} (nasıl uygulandığı belirsiz; uygunluk için bir kez alınacağı varsayıldı, kesin değil)`);
  const matched = req.categories.filter((c) => s.dish.tags.includes(c)).map((c) => tagLabel[c]).filter(Boolean);
  if (req.vegan && s.dish.tags.includes('vegan')) matched.push('vegan');
  if (matched.length) parts.push([...new Set(matched)].join(', '));
  if (req.hungry && s.dish.filling === 3) parts.push('doyurucu porsiyon');
  if (req.light && s.dish.filling === 1) parts.push('hafif');
  if (stats && stats.count > 0) parts.push(`F/P ${stats.avg.value.toFixed(1).replace('.', ',')} (örnek veri)`);
  return parts.join(' · ');
}

function toSuggestion(s: Scored, reason: string, fits: boolean, mealId?: string): Suggestion {
  return {
    dishId: s.dish.id,
    restaurantId: s.rest.id,
    dishName: s.dish.name,
    restaurantName: s.rest.name,
    price: dishCost(s.dish),
    fits,
    reason,
    mealId,
  };
}

function pickDiverse(list: Scored[], n: number): Scored[] {
  const out: Scored[] = [];
  const seen = new Set<string>();
  for (const s of list) {
    if (seen.has(s.rest.id)) continue;
    out.push(s);
    seen.add(s.rest.id);
    if (out.length === n) break;
  }
  if (out.length < n) for (const s of list) if (!out.includes(s) && out.length < n) out.push(s);
  return out;
}

/** Deterministik bütçe planı: istek çözümlemesi + bu öneri için üst sınır ve hesap açıklaması.
 *  Hem yerel kural motoru hem de yapay zekâ asistanı (sunucuya gönderilen bağlam) BUNU kullanır; tutarlar burada hesaplanır. */
export type BudgetPlan =
  | { kind: 'reply'; reply: AssistantReply }
  | { kind: 'plan'; req: ParsedRequest; limit: Kurus; calc: string[]; target: MealStatus | undefined; dayRemaining: Kurus; summary: DaySummary };

export function planBudget(input: string, ctx: AssistantContext): BudgetPlan {
  const trimmed = input.trim();
  if (!trimmed) return { kind: 'reply', reply: { text: 'Bir şey yazarsan bütçene göre öneri hazırlayayım.' } };
  const req = parseRequest(trimmed, ctx.now);

  if (req.unsupported && !ctx.chat) {
    return { kind: 'reply', reply: { text: req.unsupported, limited: true, actions: [{ label: 'Restoranları keşfet', to: '/discover' }] } };
  }
  const hasFoodSignal =
    req.amount !== undefined || req.categories.length > 0 || req.hungry || req.economic || req.light || req.protectMeal || req.targetMeal || req.vegan;
  if (!hasFoodSignal && req.thanks && !ctx.chat) return { kind: 'reply', reply: { text: 'Rica ederim! Afiyet olsun. Harcamanı kaydedersen planını güncel tutarım.' } };
  if (!hasFoodSignal && req.greeting && !ctx.chat)
    return { kind: 'reply', reply: {
      text: IS_DEMO
        ? 'Merhaba! Ben NEYSEK? Demo Asistan. Bütçeni ve canının ne çektiğini yaz, örnek verilerden sana uygun seçenekleri bulayım.'
        : 'Merhaba! Bütçeni ve canının ne çektiğini yaz; menülerden sana uygun seçenekleri bulayım.',
      detail: 'Örneğin: "150 TL bütçem var, tavuklu bir şey istiyorum."',
    } };
  if (!hasFoodSignal && !req.wantsRecommendation && !ctx.allowOpenQuestions) {
    return { kind: 'reply', reply: {
      text: 'Bunu tam anlayamadım. Kurallara dayalı bir demo asistan olduğum için tutar, yemek türü ve öğün gibi bilgileri yakalayabiliyorum.',
      detail: 'Şöyle deneyebilirsin: "Bugün ekonomik bir yemek öner" ya da "Çok açım ama akşam için param kalsın."',
      limited: true,
    } };
  }

  /* — Bütçe üst sınırını hesapla — */
  const s = summarize(ctx.plan, ctx.dayExpenses);
  const meals = s.meals;
  const byKind = (k: MealKind) => meals.find((m) => m.kind === k);
  const cm = currentMeal(ctx.plan, ctx.dayExpenses, ctx.now);
  const target = (req.targetMeal && byKind(req.targetMeal)) || meals.find((m) => m.id === cm?.id);
  const dayRemaining = s.remaining;
  const calc: string[] = [];
  let limit: Kurus;

  // M38: sohbet açıkken bütçe bitse de mesaj sunucuya gider (üst sınır 0: hiçbir ürün "uygun" gösterilmez; sohbet sürer)
  if (dayRemaining <= 0 && ctx.chat) return { kind: 'plan', req, limit: 0, calc: ['Bugünkü bütçenin tamamı kullanıldı.'], target, dayRemaining, summary: s };
  if (dayRemaining <= 0) {
    return { kind: 'reply', reply: {
      text:
        dayRemaining < 0
          ? `Bugünkü bütçeni ${fmt(-dayRemaining)} aştın, bu yüzden bütçene uygun bir seçenek gösteremiyorum.`
          : 'Bugünkü bütçenin tamamını kullandın, bu yüzden bütçene uygun bir seçenek gösteremiyorum.',
      detail: 'İstersen günlük bütçeni güncelleyebilir ya da planını yeniden düzenleyebilirsin.',
      actions: [
        { label: 'Planımı aç', to: '/plan' },
        { label: 'Bütçeyi güncelle', to: '/settings/budget' },
      ],
    } };
  }

  if (req.amount !== undefined) {
    limit = Math.min(req.amount, dayRemaining);
    calc.push(`Belirttiğin tutar: ${fmt(req.amount)}.`);
    if (req.amount > dayRemaining) calc.push(`Günün kalan bütçesi ${fmt(dayRemaining)} olduğu için üst sınırı ${fmt(dayRemaining)} aldım.`);
    if (req.protectMeal) {
      const p = byKind(req.protectMeal);
      if (p && !p.closed && p.id !== target?.id) {
        const maxNow = dayRemaining - Math.max(0, p.left);
        if (maxNow < limit) {
          limit = Math.max(0, maxNow);
          calc.push(`${p.name} için ayırdığın ${fmt(p.left)} korunuyor; şimdi en fazla ${fmt(limit)}.`);
        }
      }
    }
  } else if (req.protectMeal) {
    const p = byKind(req.protectMeal);
    const protectedAmt = p && !p.closed ? Math.max(0, p.left) : 0;
    // Korunan öğün ve sonraki açık öğünlerin (rezerv hariç) payı ayrılır
    const pIdx = p ? meals.indexOf(p) : -1;
    const laterOpen = meals.filter((m, i) => i > pIdx && !m.closed && m.kind !== 'reserve' && m.id !== target?.id);
    const laterAmt = laterOpen.reduce((a, m) => a + Math.max(0, m.left), 0);
    limit = Math.max(0, dayRemaining - protectedAmt - laterAmt);
    calc.push(
      `Günün kalanı ${fmt(dayRemaining)} − ${p ? mealPhrase(p) : 'akşam'} için ayırdığın ${fmt(protectedAmt)}${laterAmt ? ` − sonraki öğünler ${fmt(laterAmt)}` : ''} = şimdi en fazla ${fmt(limit)}.`,
    );
  } else if (target && target.kind !== 'reserve' && target.left > 0) {
    limit = Math.min(target.left, dayRemaining);
    calc.push(`${target.name} için planladığın tutardan kalan: ${fmt(target.left)}.`);
  } else {
    const otherOpen = meals.filter((m) => !m.closed && m.id !== target?.id && m.kind !== 'reserve');
    const reserved = otherOpen.reduce((a, m) => a + Math.max(0, m.left), 0);
    limit = Math.max(0, dayRemaining - reserved);
    calc.push(`Günün kalanı ${fmt(dayRemaining)}; diğer öğünlere ayrılan ${fmt(reserved)} çıkarıldı.`);
  }
  return { kind: 'plan', req, limit, calc, target, dayRemaining, summary: s };
}

export function respond(input: string, ctx: AssistantContext): AssistantReply {
  const p = planBudget(input, ctx);
  if (p.kind === 'reply') return p.reply;
  const { req, limit, calc, target, dayRemaining } = p;
  const avoid = new Set<AvoidId>([...ctx.prefs.avoid, ...req.avoid]);
  const all: Scored[] = [];
  const avoidList = [...avoid];
  let unknownSkipped = 0;
  for (const rest of ctx.restaurants) {
    const st = ctx.stats.get(rest.id);
    for (const dish of rest.dishes) {
      if (!dish.isMain && !req.categories.includes('cafe')) continue;
      // M55: kaçınılan içerik denetimi ana sayfa önerileriyle AYNI merkezi kuraldır (lib/recommend.ts)
      const blocked = allergenExclusion(dish, avoidList);
      if (blocked) {
        if (blocked === 'allergen_unknown') unknownSkipped++;
        continue;
      }
      let score = (st?.bayes.value ?? 3.5) * 1.0 + (st?.bayes.overall ?? 3.5) * 0.5;
      if (ctx.prefs.cuisines.some((c) => dish.tags.includes(c) || rest.cuisines.includes(c))) score += 0.6;
      if (req.hungry) score += dish.filling * 0.5;
      if (req.light) score += dish.filling === 1 ? 0.8 : dish.filling === 2 ? 0.3 : -0.4;
      all.push({ dish, rest, score });
    }
  }

  const categoryOk = all.filter((x) => matchesCategories(x.dish, req));
  const sortFn = (a: Scored, b: Scored) => {
    if (req.economic) return dishCost(a.dish) - dishCost(b.dish) || b.score - a.score;
    return b.score - a.score || dishCost(a.dish) - dishCost(b.dish);
  };
  const fitting = categoryOk.filter((x) => worstCaseCost(x.dish) <= limit).sort((a, b) => {
    if (req.hungry && !req.economic) {
      // Çok açken: bütçeyi iyi kullanan, doyurucu seçenekleri öne al
      const ua = dishCost(a.dish) / limit;
      const ub = dishCost(b.dish) / limit;
      return b.score + ub * 0.8 - (a.score + ua * 0.8);
    }
    return sortFn(a, b);
  });

  const reqLabel = [
    req.vegan ? 'vegan' : '',
    ...req.categories.filter((c) => c !== 'light' && !(req.vegan && c === 'vegetarian')).map((c) => tagLabel[c] ?? c),
  ].filter(Boolean);
  const what = reqLabel.length ? `${[...new Set(reqLabel)].join(', ')} ` : '';
  const avoidNote = avoid.size
    ? IS_DEMO
      ? 'Kaçındığın malzemeleri içerdiği bilinen yemekleri çıkardım; içerik bilgisi örnek veridir, tıbbi güvenlik garantisi vermez.'
      : `Kaçındığın malzemeler olduğu için alerjen bilgisi yayımlanmamış ${unknownSkipped} ürünü önermedim. Önerdiğim hiçbir ürün için alerjen güvenliği garantisi veremem; işletmeye mutlaka sor.`
    : undefined;
  const mealId = target?.id;

  if (fitting.length > 0) {
    const top = pickDiverse(fitting, 3);
    const first = top[0];
    const after = dayRemaining - dishCost(first.dish);
    const fee = uncertainFee(first.dish);
    const text = `${fmt(limit)} üst sınırla ${what}${top.length > 1 ? `${top.length} seçenek` : 'bir seçenek'} buldum. ${
      req.hungry ? 'Doyurucu porsiyonları öne aldım. ' : req.economic ? 'En uygun fiyatlıları öne aldım. ' : ''
    }İlkini seçersen günün kalanı ${fmt(after)} olur${fee ? ` (servis ücreti alınırsa ${fmt(after - fee)})` : ''}.`;
    return {
      text,
      detail: [...calc, avoidNote].filter(Boolean).join(' '),
      suggestions: top.map((x) => toSuggestion(x, buildReason(x, limit, req, ctx.stats.get(x.rest.id)), true, mealId)),
    };
  }

  // Bütçeye uyan, istenen türde seçenek yok → dürüstçe söyle, alternatif sun
  const overBudget = categoryOk.sort((a, b) => dishCost(a.dish) - dishCost(b.dish)).slice(0, 2);
  const relaxed = all
    .filter((x) => worstCaseCost(x.dish) <= limit)
    .sort(sortFn);
  const reply: AssistantReply = {
    text: `${IS_DEMO ? 'Örnek verilerde' : 'Menülerde'} ${fmt(limit)} üst sınırına uyan ${what}bir seçenek bulamadım.`,
    detail: [...calc, avoidNote].filter(Boolean).join(' '),
    actions: [{ label: 'Planımı düzenle', to: '/plan' }],
  };
  if (relaxed.length > 0 && what) {
    reply.alternativesTitle = 'Bütçene uyan diğer seçenekler';
    reply.alternatives = pickDiverse(relaxed, 2).map((x) => toSuggestion(x, buildReason(x, limit, { ...req, categories: [] }, ctx.stats.get(x.rest.id)), true, mealId));
  } else if (overBudget.length > 0) {
    reply.alternativesTitle = 'Bilgi için: bütçeni aşan en yakın seçenekler';
    reply.alternatives = overBudget.map((x) =>
      toSuggestion(x, `Bütçeni ${fmt(worstCaseCost(x.dish) - limit)} aşabilir — uygun seçenek olarak önerilmiyor`, false, mealId),
    );
  }
  return reply;
}

export const EXAMPLE_PROMPTS = [
  '150 TL bütçem var, tavuklu bir şey yemek istiyorum.',
  'Çok açım ama akşam için param kalsın.',
  'Bugün ekonomik bir yemek öner.',
  'Vejetaryen ve uygun fiyatlı bir şey istiyorum.',
];
