/**
 * Kural tabanlı Yemek Asistanı — konuşma katmanı (Aşama 7.3).
 *
 * Yapay zekâ YOKTUR: bütün yanıtlar uygulamanın kendi verilerinden (bütçe, harcamalar, öğün planı, katalog) kurallarla üretilir.
 * Bu modül üç iş yapar:
 *   1) Mesajın KONUSUNU anlar: selam / yardım / teşekkür / bütçe durumu / harcamalar / plan / öneri.
 *   2) Bilgi sorularını (bütçe, harcama, plan) kullanıcının gönderdiği gerçek rakamlarla yanıtlar; ürün uydurmaz.
 *   3) Öneri yanıtlarını bağlama göre (saat, sıradaki öğün, isim geçen işletme, tahmini fiyat) ve ÇEŞİTLİ ifadelerle yazar.
 * Çeşitlilik rastgele değildir: ifade, mesaj + konuşma uzunluğundan türetilen bir sayıyla seçilir. Aynı konuşmada aynı soru
 * farklı sırada farklı cümleyle yanıtlanır; aynı girdi her zaman aynı çıktıyı verir (test edilebilir).
 * Tutarlar yalnız girdideki ve katalogdaki rakamlardır; alerjen güvenliği, açık/kapalı bilgisi ve öğün atlama tavsiyesi verilmez.
 */
import { formatTL } from '../../../ai-app/src/lib/money.ts';
import type { AssistantInput, Card, CatalogEntry, Pool } from './engine.ts';

export type Topic = 'greeting' | 'help' | 'thanks' | 'budget' | 'spent' | 'plan' | 'recommend';

const fold = (s: string) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');

/** Deterministik seçim: aynı tohum → aynı seçenek */
export function seedOf(inp: Pick<AssistantInput, 'message' | 'history'>): number {
  let h = 2166136261;
  for (const ch of `${inp.history.length}|${fold(inp.message)}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
export const vary = <T,>(seed: number, options: readonly T[], salt = 0): T => options[(seed + salt * 7919) % options.length];

const FOOD_WORDS = /ye(s|y|m|d)|yiye|ac(im|iktim|ikiyorum)?\b|oner|tavsiye|ne var|secenek|menu|kahvalti|ogle|aksam|atistir|icecek|kahve|cay|tatli|pizza|burger|doner|tavuk|pide|lahmacun|kofte|makarna|salata|corba|tost|sandvic|durum|kumpir|manti|ucuz|ekonomik|doyurucu|hafif/;

export function topicOf(inp: Pick<AssistantInput, 'message'>): Topic {
  const n = fold(inp.message).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const food = FOOD_WORDS.test(n);
  if (/^(merhaba|selam|selamlar|hey|iyi (gunler|aksamlar|geceler)|gunaydin|naber|nasilsin)\b/.test(n) && !food && n.split(' ').length <= 4) return 'greeting';
  if (/^(tesekkur|tesekkurler|sag ?ol|eyvallah|super|harika|tamam(dir)?)\b/.test(n) && !food && n.split(' ').length <= 5) return 'thanks';
  if (/ne yapabilirsin|neler yapabilirsin|nasil (calisir|kullan)|yardim|ne sorabilirim|ornek soru/.test(n)) return 'help';
  if (/(ne|neler|nelere|ne kadar|kac (lira|tl)) harca(dim|mis|mam)|harcamalarim|harcama(larimi)? (goster|listele|ozet)|bugun ne yedim|nereye harcadim/.test(n)) return 'spent';
  if (/planim|plan(im)?da ne|ogunlerim|siradaki ogun|hangi ogun|ogun (butce|plan)|butce dagilim/.test(n)) return 'plan';
  if (/(butcem|param|bakiyem|butce durum)|ne kadar (param|butcem|kaldi)|kalan (butce|para)|(butce|para)m? (yeter|kaldi|bitti|ne durumda|nasil)|kac (lira|tl|para)m? kaldi|haftalik butce/.test(n) && !/ne ye|yiye|oner|yeter mi .* (icin|alirsam)/.test(n))
    return 'budget';
  return 'recommend';
}

const mealWord = (hour: number): string => (hour < 11 ? 'kahvaltı' : hour < 16 ? 'öğle' : hour < 22 ? 'akşam' : 'gece');

export const INFO_FOLLOWUPS: Record<Exclude<Topic, 'recommend'>, string[]> = {
  greeting: ['Bugün ne yesem?', 'Bütçem ne durumda?', 'En uygun fiyatlı seçenekler'],
  help: ['Bugün ne yesem?', 'Bugün ne harcadım?', 'Planımda ne var?'],
  thanks: ['Başka bir öneri ver', 'Bütçem ne durumda?', 'Tatlı bir şey öner'],
  budget: ['Kalan bütçeme göre ne yesem?', 'Bugün ne harcadım?', 'Planımda ne var?'],
  spent: ['Bütçem ne durumda?', 'Kalan bütçeme göre ne yesem?', 'Planımda ne var?'],
  plan: ['Sıradaki öğün için öner', 'Bütçem ne durumda?', 'En uygun fiyatlı seçenekler'],
};

/** Bilgi soruları: yalnız kullanıcının kendi rakamlarıyla yanıt (ürün kartı yok) */
export function infoReply(inp: AssistantInput, topic: Exclude<Topic, 'recommend'>): string {
  const b = inp.budget;
  const s = seedOf(inp);
  const open = b.meals.filter((m) => !m.closed && m.kind !== 'reserve');
  const next = b.meal && !b.meal.closed ? b.meal : open[0];
  if (topic === 'greeting')
    return vary(s, [
      `Merhaba! Bugün için ${formatTL(Math.max(0, b.dayRemaining))} bütçen duruyor. ${next ? `Sıradaki öğün ${next.name.toLocaleLowerCase('tr')}; ` : ''}istersen ona göre bir şeyler önereyim.`,
      `Selam! ${b.dayRemaining > 0 ? `Günün kalanı için ${formatTL(b.dayRemaining)} ayırabilirsin.` : 'Bugünkü bütçen dolmuş görünüyor.'} Ne yemek istediğini yaz, bütçene uyanları bulayım.`,
      `Merhaba, buradayım. ${mealWord(inp.hour)[0].toLocaleUpperCase('tr')}${mealWord(inp.hour).slice(1)} için ne düşünüyorsun? Kalan bütçen ${formatTL(Math.max(0, b.dayRemaining))}.`,
    ]);
  if (topic === 'thanks') return vary(s, ['Rica ederim! Başka bir şey bakmamı istersen yaz.', 'Ne demek, afiyet olsun! İstersen başka seçenekler de çıkarabilirim.', 'Memnun oldum. Bütçeni ya da planını sormak istersen buradayım.']);
  if (topic === 'help')
    return 'Bütçene ve planına göre menülerden öneri çıkarırım. Şunları sorabilirsin: “150 TL’ye ne yiyebilirim?”, “Burger King’de ne var?”, “İçecek dahil doyurucu bir şey”, “Bütçem ne durumda?”, “Bugün ne harcadım?”, “Planımda ne var?”. Fiyatı tahmini olan ürünleri “tahmini” diye belirtirim; alerjen ve açık/kapalı bilgisi için işletmeye sormanı öneririm.';
  if (topic === 'spent') {
    if (!inp.spent.length) return `Bugün henüz harcama kaydetmedin. Günlük bütçen ${formatTL(b.dayBudget)}, tamamı duruyor.`;
    const list = inp.spent.slice(0, 5).map((x) => `${x.label} ${formatTL(x.amount)}${x.meal ? ` (${x.meal.toLocaleLowerCase('tr')})` : ''}`);
    const more = inp.spent.length > 5 ? ` ve ${inp.spent.length - 5} kayıt daha` : '';
    return `Bugün ${inp.spent.length} harcama kaydettin, toplam ${formatTL(b.daySpent)}: ${list.join(', ')}${more}. ${b.dayRemaining >= 0 ? `Kalan bütçen ${formatTL(b.dayRemaining)}.` : `Günlük bütçeni ${formatTL(-b.dayRemaining)} aştın.`}`;
  }
  if (topic === 'plan') {
    if (!b.meals.length) return 'Bugün için öğün planın görünmüyor. Planım ekranından öğün ekleyebilirsin.';
    const list = b.meals.map((m) => `${m.name} ${formatTL(m.planned)}${m.closed ? ' (tamamlandı)' : m.left !== m.planned ? ` (kalan ${formatTL(Math.max(0, m.left))})` : ''}`);
    const planned = inp.planned.length ? ` Planlanan yemekler: ${inp.planned.slice(0, 5).map((x) => `${x.name} (${x.venue}, ${formatTL(x.price)}${x.estimated ? ' tahmini' : ''})`).join(', ')}.` : ' Henüz plana eklenmiş yemek yok.';
    return `Bugünkü planın: ${list.join(' · ')}.${planned} ${next ? `Sıradaki öğün ${next.name.toLocaleLowerCase('tr')}; bu öğün için ${formatTL(Math.max(0, next.left))} ayırabilirsin.` : 'Bugünkü yemek öğünlerin tamamlanmış görünüyor.'}`;
  }
  // budget
  const week = b.weekBudget != null && b.weekSpent != null ? ` Bu hafta ${formatTL(b.weekBudget)} bütçenin ${formatTL(b.weekSpent)} kadarını harcadın.` : '';
  if (b.dayRemaining < 0) return `Bugünkü ${formatTL(b.dayBudget)} bütçeni ${formatTL(-b.dayRemaining)} aştın (harcanan ${formatTL(b.daySpent)}).${week} Planını Planım ekranında yeniden dağıtabilirsin.`;
  const head = vary(s, [
    `Bugünkü bütçen ${formatTL(b.dayBudget)}; ${formatTL(b.daySpent)} harcadın, ${formatTL(b.dayRemaining)} kaldı.`,
    `${formatTL(b.dayBudget)} günlük bütçenden ${formatTL(b.dayRemaining)} duruyor (harcanan ${formatTL(b.daySpent)}).`,
    `Kalan bütçen ${formatTL(b.dayRemaining)}. Bugün şimdiye kadar ${formatTL(b.daySpent)} harcadın; günlük bütçen ${formatTL(b.dayBudget)}.`,
  ]);
  return `${head}${next ? ` Sıradaki öğün ${next.name.toLocaleLowerCase('tr')} için ${formatTL(Math.max(0, next.left))} ayrılmış.` : ''}${week}`;
}

const GENERIC = new Set(['liman', 'cafe', 'kafe', 'coffee', 'kahve', 'pide', 'lahmacun', 'kebap', 'kebab', 'pizza', 'food', 'foods', 'street', 'bandirma', 'evi', 'restoran', 'restaurant', 'lokantasi', 'tavuk', 'tavada', 'manti', 'kumpir', 'burger', 'cigkofte', 'kofte', 'snack', 'rice', 'green', 'keyfi']);

/** Mesajda adı geçen işletmeler (ayırt edici ad parçasına göre). Hiçbiri geçmiyorsa boş dizi. */
export function venuesMentioned(message: string, entries: readonly CatalogEntry[]): string[] {
  const n = ` ${fold(message).replace(/[^a-z0-9]+/g, ' ')} `;
  const out: string[] = [];
  for (const e of entries) {
    const words = fold(e.venue.brandName ?? e.venue.name).replace(/\([^)]*\)/g, ' ').split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !GENERIC.has(w));
    const full = fold(e.venue.brandName ?? e.venue.name).replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
    if ((full.length >= 5 && n.includes(` ${full} `)) || words.some((w) => n.includes(` ${w}`))) out.push(e.venue.id);
  }
  return out;
}

/** Öneri yanıtının metni: bağlam (öğün, işletme, tahmini fiyat) + çeşitli ifade */
export function recommendText(inp: AssistantInput, pool: Pool, cards: Card[], ctx: { venueName: string | null; venueEmpty: boolean }): string {
  const b = inp.budget;
  const s = seedOf(inp);
  if (b.dayRemaining <= 0)
    return b.dayRemaining < 0
      ? `Bugünkü bütçeni ${formatTL(-b.dayRemaining)} aştın; bütçene uygun bir seçenek gösteremiyorum. İstersen Planım ekranında günün kalanını yeniden dağıtabilirsin — öğün atlamanı önermem.`
      : 'Bugünkü bütçen tam olarak doldu; bütçene uygun bir seçenek gösteremiyorum. Planım ekranından bütçeni güncelleyebilirsin.';
  if (pool.allergenBlocked && !cards.length) return 'Belirttiğin alerjen ya da kaçınma için doğrulanmış alerjen bilgisi olan bir ürün yok, bu yüzden güvenli bir öneri yapamıyorum. İşletmeye doğrudan sormanı öneririm.';
  if (!cards.length)
    return ctx.venueName
      ? `${ctx.venueName} menüsünde ${formatTL(b.limit)} üst sınırına uyan bir seçenek bulamadım. İstersen diğer işletmelere bakayım ya da üst sınırı yükselt.`
      : `Menülerde ${formatTL(b.limit)} üst sınırına uyan bir seçenek bulamadım. Daha yüksek bir tutar ya da farklı bir tür deneyebilirsin.`;
  const first = cards[0];
  const n = cards.length;
  const count = n > 1 ? `${n} seçenek` : 'bir seçenek';
  const meal = b.meal && !b.meal.closed ? b.meal.name.toLocaleLowerCase('tr') : null;
  const where = ctx.venueName ? `${ctx.venueName} menüsünden ` : '';
  const head = vary(s, [
    `${formatTL(b.limit)} üst sınırla ${where}${count} buldum.`,
    `${where ? where[0].toLocaleUpperCase('tr') + where.slice(1) : ''}${where ? '' : 'Bütçene uyan '}${count} çıkardım; üst sınırın ${formatTL(b.limit)}.`,
    `${meal ? `${meal[0].toLocaleUpperCase('tr')}${meal.slice(1)} için ` : ''}${where}${formatTL(b.limit)} sınırına uyan ${count} var.`,
    `İşte ${where}${formatTL(b.limit)} içinde kalan ${count}.`,
  ]);
  const after = first.fee ? ` (servis ücreti alınırsa ${formatTL(first.dayRemainingAfterWorst)})` : '';
  const tail = vary(
    s,
    [
      `İlkini seçersen günün kalanı ${formatTL(first.dayRemainingAfter)} olur${after}.`,
      `${first.dishName} seçersen bugün için ${formatTL(first.dayRemainingAfter)} kalır${after}.`,
      meal && first.mealLeftAfter != null ? `İlk seçenekle ${meal} bütçenden ${formatTL(Math.max(0, first.mealLeftAfter))} artar; günün kalanı ${formatTL(first.dayRemainingAfter)} olur${after}.` : `İlk seçenekten sonra kalan bütçen ${formatTL(first.dayRemainingAfter)} olur${after}.`,
    ],
    1,
  );
  const mealPlanned = meal ? inp.planned.filter((x) => x.meal.toLocaleLowerCase('tr') === meal) : [];
  const already = mealPlanned.length ? ` ${meal![0].toLocaleUpperCase('tr')}${meal!.slice(1)} planında zaten ${mealPlanned[0].name} var; istersen onun yerine bunlara bakabilirsin.` : '';
  const est = cards.some((c) => c.sample) ? ' “Örnek menü” ürünleri işletmenin gerçek menüsünden değildir; fiyatlar tahminidir.' : cards.some((c) => c.estimated) ? (cards.every((c) => c.estimated) ? ' Fiyatlar tahminidir.' : ' “Tahmini” işaretli fiyatlar yaklaşık değerlerdir.') : '';
  const del = cards.some((c) => c.delivery) ? ' Paket servis fiyatı işaretli tutarlar restoran içi fiyattan farklı olabilir.' : '';
  return `${head} ${tail}${already}${est}${del}`;
}

/** Bağlama göre devam önerileri (aynı soruyu geri önermez) */
export function recommendFollowups(inp: AssistantInput, pool: Pool, cards: Card[], ctx: { venueName: string | null }): string[] {
  const out: string[] = [];
  if (cards.length) out.push('Başka seçenek göster');
  if (!pool.intent.economic && cards.length) out.push('Daha ucuzu var mı?');
  if (!pool.intent.combo && pool.intent.kinds.includes('food')) out.push('İçecek dahil olsun');
  if (!pool.intent.kinds.includes('dessert')) out.push('Tatlı bir şey öner');
  if (ctx.venueName) out.push('Diğer işletmelere de bak');
  out.push('Bütçem ne durumda?');
  const asked = fold(inp.message);
  return out.filter((f) => fold(f) !== asked).slice(0, 3);
}

const FOLLOWUP = /^(daha (ucuz|ekonomik|uygun|hafif|doyurucu)|baska|farkli|icecek dahil|icecekli|tatlili|bunlar olmasin|baska (secenek|oneri)|digerleri|aksama da|aksam icin de)/;

/**
 * Önceki sohbet mesajları (Kapanış 1 · M08): "Daha ekonomik seçenek göster", "Başka seçenek göster", "İçecek dahil olsun" gibi
 * kısa devam istekleri tek başına ne istendiğini söylemez. Bu durumda, konuşmadaki son kullanıcı isteğinin konusu (ör. "pizza",
 * "Burger King") yeni mesaja eklenir; böylece yanıt aynı bağlamda kalır. Yeni bir yemek türü ya da işletme yazıldıysa eklenmez.
 */
export function withContext(inp: AssistantInput): AssistantInput {
  const n = fold(inp.message).replace(/[^a-z0-9 ]+/g, ' ').trim();
  if (!FOLLOWUP.test(n) || n.split(' ').length > 6) return inp;
  const prev = [...inp.history].reverse().find((h) => h.role === 'user' && !FOLLOWUP.test(fold(h.text).replace(/[^a-z0-9 ]+/g, ' ').trim()));
  if (!prev) return inp;
  return { ...inp, message: `${inp.message} (${prev.text.slice(0, 200)})`.slice(0, 500) };
}
