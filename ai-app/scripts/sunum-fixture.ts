#!/usr/bin/env node
/**
 * SUNUM MODU örnek veri seti üreticisi (Aşama 6.2) — ücretsiz, çevrimdışı, deterministik.
 *
 *   node scripts/sunum-fixture.ts          → fixtures/sunum/katalog.json + degerlendirmeler.json üretir
 *   node scripts/sunum-fixture.ts --check  → dosyaların güncel olduğunu doğrular (yazmaz)
 *
 * İşletmeler, şubeler, menüler ve fiyatlar GERÇEKTİR (doğrulanmış katalog, değiştirilmez). Değerlendirmeler ve kullanıcılar
 * SİMÜLASYONDUR: gerçek müşteri deneyimi, gerçek kişi ya da e-posta içermez. Gerçek değerlendirme verisi izinli ve ücretsiz
 * bir kaynaktan alınamadığı için (bkz. docs/MIMARI.md §15) yalnız sunum görünümünde, açıkça etiketlenerek kullanılır. Veri yalnız sunum derlemesine (npm run build:sunum) girer;
 * normal uygulama paketlerinde bulunmaz (scripts/check-demo-free.mjs denetler) ve Supabase'e YAZILMAZ.
 * Yorumlar el ile yazılmış cümle parçalarından birleştirilir; yapay zekâ ya da ücretli servis kullanılmaz.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createVerifiedCatalog, loadVerified, type VerifiedFile } from '../server/src/providers/verified.ts';
import { mulberry32 } from '../src/lib/prng.ts';
import { istanbulWeek, weeklyRankingWindow, WEEKLY_DEFAULTS, type WeeklyReview } from '../src/lib/weekly.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'fixtures/sunum');
const SEED = 20261122;
const rng = mulberry32(SEED);
const pick = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)];
const shuffle = <T>(a: T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** Sunum haftası: "tamamlanan son hafta" (pazartesi–pazar, Türkiye saati). Sunumda tarihler bugüne kaydırılır. */
const ANCHOR = '2026-11-16';
const DAY = 86_400_000;
const TR = 3 * 3_600_000;
const anchorFrom = Date.parse(ANCHOR + 'T00:00:00Z') - TR; // pazartesi 00:00 TR
const WEEKS = 12; // W0 (sunum haftası) + önceki 11 hafta

/* ───────── GERÇEK katalog (değiştirilmez) ─────────
   İşletme adları, şubeler, adresler, menüler ve fiyatlar server/data/verified-bandirma.json'dan AYNEN alınır
   (Supabase'e aktarılan doğrulanmış veriyle aynı dosya). Yalnız değerlendirmeler simülasyondur. */
type Cuisine = 'homestyle' | 'cafe' | 'cigkofte' | 'pide' | 'burger' | 'rice' | 'kebab' | 'sandwich' | 'chicken' | 'pizza' | 'manti' | 'kumpir' | 'dessert';
const file: VerifiedFile = loadVerified();
const KIND_OF: Record<string, Cuisine> = {
  'bnd-palas-kahve': 'cafe', 'bnd-callia-coffee': 'cafe', 'bnd-kent-lokantasi-kurtulus': 'homestyle', 'bnd-kent-lokantasi-hal': 'homestyle',
  'bnd-komagene-haydar-cavus': 'cigkofte', 'bnd-kurtulus-pide': 'pide', 'bnd-albatros-cafe': 'cafe', 'bnd-neya-street-food': 'burger',
  'bnd-snack-rice-foods': 'rice', 'bnd-green-cafe': 'cafe', 'bnd-liman-avm-burger-king': 'burger', 'bnd-liman-avm-baydoner': 'kebab',
  'bnd-liman-avm-bursa-kebap-evi': 'kebab', 'bnd-liman-avm-arbys': 'sandwich', 'bnd-liman-avm-popeyes': 'chicken', 'bnd-liman-avm-tavada-tavuk': 'chicken',
  'bnd-liman-avm-pasaport-pizza': 'pizza', 'bnd-liman-avm-terra-pizza': 'pizza', 'bnd-liman-avm-manti-keyfi': 'manti', 'bnd-liman-avm-kumpir-box': 'kumpir',
  'bnd-liman-avm-tatlises-cigkofte': 'cigkofte', 'bnd-liman-avm-mado': 'dessert',
};
if (file.venues.length !== 22) throw new Error('Gerçek katalogda 22 şube bekleniyordu: ' + file.venues.length);
for (const v of file.venues) if (!KIND_OF[v.id]) throw new Error('Şube türü eşlenmedi: ' + v.id);
const V = file.venues.map((v) => ({ id: v.id, kind: KIND_OF[v.id] }));
// Senaryo rolleri (gerçek şubeler; yalnız simülasyon değerlendirmeleri için)
const WIN = 'bnd-kent-lokantasi-kurtulus'; // açık kazanan
const SIB = 'bnd-kent-lokantasi-hal'; // aynı markanın diğer şubesi (şube ayrımı ve marka geneli)
const CLOSE_A = 'bnd-komagene-haydar-cavus'; // birbirine yakın puan
const CLOSE_B = 'bnd-kurtulus-pide';
const TIE_A = 'bnd-liman-avm-tavada-tavuk'; // eşit puan
const TIE_B = 'bnd-snack-rice-foods';
const FEW = 'bnd-neya-street-food'; // yetersiz değerlendirme (4)
const PREV = 'bnd-liman-avm-tatlises-cigkofte'; // önceki haftanın kazananı
const HID = 'bnd-liman-avm-pasaport-pizza'; // gizlenen (spam) değerlendirmeler
const NONE = 'bnd-liman-avm-mado'; // ilk 500'de değerlendirmesi yoktu; Aşama 7.0.1 ek değerlendirmeleriyle tamamlandı

/* ───────── Simülasyon kullanıcıları (ad + soyadı baş harfi; gerçek kişi değildir, hesap açılmaz) ───────── */
const FIRST = ['Ada', 'Alp', 'Aras', 'Arda', 'Asya', 'Aylin', 'Barış', 'Bora', 'Ceren', 'Cem', 'Damla', 'Defne', 'Deniz', 'Doruk', 'Ece', 'Efe', 'Ela', 'Emir', 'Eylül', 'Gökçe',
  'Hande', 'İpek', 'Kaan', 'Kerem', 'Lara', 'Mert', 'Nehir', 'Nil', 'Oğuz', 'Pelin', 'Rüzgar', 'Selin', 'Sinan', 'Su', 'Tuna', 'Umut', 'Yağmur', 'Yiğit', 'Zehra', 'Zeynep'];
const INIT = 'ABCDEFGHİKLMNOPRSTUVYZ'.split('');
const userNames = new Set<string>();
while (userNames.size < 160) userNames.add(`${pick(FIRST)} ${pick(INIT)}.`);
const USERS = [...userNames].map((name, i) => ({ id: `sunum-kullanici-${String(i + 1).padStart(3, '0')}`, name }));

/* ───────── Yorum parçaları (el ile yazıldı) ───────── */
type Band = 'pos' | 'mid' | 'neg';
const band = (n: number): Band => (n >= 4 ? 'pos' : n === 3 ? 'mid' : 'neg');
const ASPECT: Record<'taste' | 'price' | 'service' | 'student', Record<Band, string[]>> = {
  taste: {
    pos: ['Lezzet olarak beklentimin üstündeydi.', 'Her gelişimde aynı lezzeti buluyorum.', 'Baharatı yerinde, tuzu dengeli.', 'Sıcak servis edildi, çok beğendim.', 'Porsiyonun tadı da miktarı kadar iyi.', 'Sade ama özenli hazırlanmış.', 'Tadı damağımda kaldı.', 'Ders arası için fazlasıyla doyurucu ve lezzetli.'],
    mid: ['Lezzet fena değil ama sıradan.', 'Tadı idare eder, bir dahakine başka bir şey deneyeceğim.', 'Benim damak zevkime göre biraz yavan kaldı.', 'Tuzu bana biraz fazla geldi, onun dışında iyi.', 'Beklediğim gibi; ne çok iyi ne kötü.', 'Lezzet ortalama, fiyatına göre makul.'],
    neg: ['Bu sefer lezzet beklentimi karşılamadı.', 'Benim damak zevkime uymadı.', 'Bana biraz ağır geldi.', 'Beklediğim tadı bulamadım, belki yanlış seçim yaptım.'],
  },
  price: {
    pos: ['Fiyat-performans olarak memnun kaldım.', 'Öğrenci bütçesini çok zorlamadı.', 'Bu fiyata bu porsiyon bence iyi.', 'Ay sonunda bile gelinebilecek bir yer.', 'Ödediğim paraya değdi.'],
    mid: ['Fiyatı makul ama her gün gelinecek kadar ucuz değil.', 'Ana yemek uygun, içecekler biraz pahalı kalıyor.', 'Porsiyona göre fiyat orta karar.', 'Kampanya olduğunda daha mantıklı oluyor.'],
    neg: ['Öğrenci bütçesi için bana pahalı geldi.', 'Porsiyona göre fiyatı yüksek buldum.', 'Benim bütçeme göre sık gelinecek bir yer değil.'],
  },
  service: {
    pos: ['Çalışanlar güler yüzlü ve ilgili.', 'Servis hızlı, ders arasına rahat yetiştim.', 'Siparişi çabuk getirdiler.', 'Kalabalık olmasına rağmen fazla beklemedim.', 'Sorduğum her şeyi sabırla anlattılar.'],
    mid: ['Yoğun saatte biraz bekledim.', 'Servis normal, çok hızlı değil.', 'Kalabalıkta masa bulmak zor oluyor.', 'İlgi yeterliydi.'],
    neg: ['Yoğun saatte gittiğim için epey bekledim.', 'Siparişim beklediğimden geç geldi.', 'Kalabalıktan dolayı ders arasına yetişmek zor oldu.'],
  },
  student: {
    pos: ['Arkadaşlarla buluşmak için iyi bir yer.', 'Grupla gelip rahatça oturabildik.', 'Ders sonrası uğramak için uygun.', 'Öğrenci bütçesine göre seçenek bulmak kolay.', 'Hızlıca yiyip derse dönmek için ideal.'],
    mid: ['Öğrenci için idare eder ama kampüse biraz uzak.', 'Grupla gelince yer sıkıntısı olabiliyor.', 'Hızlıca yiyip çıkmak için uygun, oturmak için değil.', 'Akşamları oldukça kalabalık oluyor.'],
    neg: ['Öğrenci bütçesine göre seçenek az geldi.', 'Ders arasında gitmek için bana uzak.', 'Ders çalışarak oturmak için uygun değil.'],
  },
};
// Gerçek işletmeler için yorumlar genel ve ÖZNELDİR: hijyen, bozuk/bayat ürün ya da hatalı sipariş gibi olgusal iddia içermez.
const KIND: Record<Cuisine, Record<'pos' | 'neg', string[]>> = {
  homestyle: { pos: ['Ev yemeği tadında, tam öğrenci işi.', 'Tabldot porsiyonu doyurucu.', 'Sulu yemekleri ev sofrasını aratmıyor.', 'Günlük menü sıkmıyor.'], neg: ['Bugünkü menü bana göre değildi.', 'Tercih ettiğim yemek bitmişti, başka bir şey aldım.'] },
  cafe: { pos: ['Kahvesi tam kıvamında.', 'Ders çalışmak için sakin bir ortam.', 'Tatlıları kahveyle çok iyi gidiyor.', 'Sabah dersinden önce kahve almak için uğruyorum.'], neg: ['Kahve bana biraz sert geldi.', 'Ders çalışmak için biraz gürültülüydü.'] },
  cigkofte: { pos: ['Dürümü doyurucu, acısı ayarında.', 'Hızlı ve hafif bir öğün için iyi.', 'Sosları güzel, bol yeşillik veriyorlar.'], neg: ['Acısı bana fazla geldi.', 'Benim için biraz hafif kaldı, doymadım.'] },
  pide: { pos: ['Pidesi fırından sıcak geldi.', 'Lahmacunu ince ve çıtır.', 'Kebap porsiyonu cömert.'], neg: ['Pide bana biraz yağlı geldi.', 'Beklediğimden geç hazırlandı.'] },
  burger: { pos: ['Burgeri doyurucu, patatesi çıtır.', 'Menüsü bir öğün için yeterli.', 'Hızlıca karın doyurmak için uygun.'], neg: ['Burger bana küçük geldi.', 'Menü fiyatına göre doyurucu bulmadım.'] },
  rice: { pos: ['Pilav kasesi doyurucu ve pratik.', 'Makarnası sıcacık geldi.', 'Ders arası için hızlı bir seçenek.'], neg: ['Porsiyon bana küçük geldi.', 'Sos benim için fazla baharatlıydı.'] },
  kebab: { pos: ['Dönerin porsiyonu doyurucu.', 'Kebabı lezzetli, ekmeği taze.', 'Hızlı servisle sıcak geldi.'], neg: ['Bana biraz ağır geldi.', 'Porsiyon fiyatına göre küçük kaldı.'] },
  sandwich: { pos: ['Sandviçi doyurucu.', 'Hızlı bir öğün için iyi seçenek.', 'Sosları beğendim.'], neg: ['Benim için biraz pahalıydı.'] },
  chicken: { pos: ['Tavuğu çıtır ve sıcak.', 'Menüsü doyurucu.', 'Hızlıca hazırlandı.'], neg: ['Bana biraz yağlı geldi.', 'Baharatı benim zevkime göre fazlaydı.'] },
  pizza: { pos: ['Pizzası sıcak ve bol malzemeli.', 'Arkadaşlarla paylaşmak için iyi.', 'Hamuru ince, tam kıvamında.'], neg: ['Bana göre fiyatı yüksek.', 'Beklediğim kadar doyurucu değildi.'] },
  manti: { pos: ['Mantısı ev yapımı tadında.', 'Sosu bol, porsiyonu yeterli.'], neg: ['Porsiyon bana küçük geldi.'] },
  kumpir: { pos: ['Kumpiri malzeme dolu.', 'Tek başına bir öğün yerine geçiyor.'], neg: ['Fiyatı bana yüksek geldi.'] },
  dessert: { pos: ['Dondurması kıvamında, tam yaz tatlısı.', 'Künefesi sıcak ve peyniri bol.', 'Ders sonrası tatlı molası için güzel bir yer.', 'Sütlü tatlıları hafif ve lezzetli.', 'Arkadaşlarla tatlı paylaşmak için keyifli.'], neg: ['Tatlılar bana biraz şekerli geldi.', 'Porsiyonlar beklediğimden küçük geldi.', 'Kalabalık saatte masa bulmak zor oldu.'] },
};
const OPEN: Record<Band, string[]> = {
  pos: ['Haftada en az bir kez geliyorum.', 'Arkadaşımın tavsiyesiyle denedim, iyi ki gelmişim.', 'İkinci gelişim, yine memnun kaldım.', 'Sınav haftasında kurtarıcım oldu.', 'Öğle arasında denedim.'],
  mid: ['İlk kez geldim.', 'Arada bir uğruyorum.', 'Akşam yemeği için denedim.', 'Sınav dönüşü uğradım.'],
  neg: ['Uzun zamandır gelmek istiyordum ama hayal kırıklığı oldu.', 'İkinci kez denedim, yine olmadı.', 'Öğle arasında gittim.'],
};
const CLOSE: Record<Band, string[]> = {
  pos: ['Kesinlikle tekrar geleceğim.', 'Herkese tavsiye ederim.', 'Ders arası için favorim oldu.', 'Bütçe dostu bir öğün arayanlara öneririm.'],
  mid: ['Belki tekrar denerim.', 'Fena değil, ara sıra gelinir.', 'Bir şans daha vereceğim.'],
  neg: ['Bir daha gelmeyi düşünmüyorum.', 'Maalesef tavsiye etmem.', 'Umarım bu durumu düzeltirler.'],
};
// Gizlenen (moderasyon) örnekleri: kurgusal kullanıcıların tanıtım/spam içerikli metinleri; işletme hakkında iddia içermez
const SPAM = ['Herkes buraya gelsin, bugün yorum yazana indirim varmış!', 'Harika harika harika, beş yıldız, başka yere gitmeyin!', 'Sosyal medya hesabımı takip edenlere kampanya kodu veriyorum!',
  'Beş yıldız beş yıldız beş yıldız, kesin gelin!', 'Arkadaşlar yorum yazarsanız hediye veriyorlarmış!', 'Tek adres burası, başka yere gitmeyin!', 'Tanıtım: yeni menüyü denemek için bugün mutlaka uğrayın!',
  'Çok çok çok iyi, herkes beş yıldız versin!', 'Kupon kodu için profilime bakın, burası bir numara!', 'Gelin gelin, tartışmasız en iyisi!', 'Bu yorum kampanya kapsamında yazılmıştır, beş yıldız!',
  'Mükemmel ötesi, herkes beş yıldız versin!', 'Herkes beş yıldız versin, sıralamada birinci olalım!', 'Takip et, beğen, beş yıldız ver!'];

const used = new Set<string>();
/** Şube içinde en az kullanılan parçayı seçer: aynı işletmenin yorumları aynı cümlelerle başlamaz */
const usage = new Map<string, number>();
let current = '';
function fresh(bank: readonly string[]): string {
  const n = (x: string) => usage.get(current + '|' + x) ?? 0;
  const min = Math.min(...bank.map(n));
  const x = pick(bank.filter((b) => n(b) === min));
  usage.set(current + '|' + x, n(x) + 1);
  return x;
}
function makeComment(branch: string, kind: Cuisine, s: Scores): string | null {
  current = branch;
  for (let attempt = 0; attempt < 40; attempt++) {
    const b = band(s[0]);
    const parts: string[] = [];
    if (rng() < 0.3) parts.push(fresh(OPEN[b]));
    const first = rng() < 0.35 && b !== 'mid' ? fresh(KIND[kind][b === 'pos' ? 'pos' : 'neg']) : fresh(ASPECT.taste[band(s[1])]);
    parts.push(first);
    const other = pick(['price', 'service', 'student'] as const);
    parts.push(fresh(ASPECT[other][band(other === 'price' ? s[2] : other === 'service' ? s[3] : s[4])]));
    if (rng() < 0.35) {
      const third = (['price', 'service', 'student'] as const).filter((x) => x !== other);
      const t = pick(third);
      parts.push(fresh(ASPECT[t][band(t === 'price' ? s[2] : t === 'service' ? s[3] : s[4])]));
    }
    if (rng() < 0.4) parts.push(fresh(CLOSE[b]));
    const c = [...new Set(parts)].join(' ');
    if (!used.has(c)) {
      used.add(c);
      return c;
    }
  }
  return null;
}

/* ───────── Değerlendirmeler ───────── */
type Scores = [overall: number, taste: number, priceValue: number, service: number, studentFriendly: number];
interface Fixture {
  id: string;
  branchId: string;
  userId: string;
  overall: number;
  taste: number;
  priceValue: number;
  service: number;
  studentFriendly: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
  status: 'visible' | 'hidden';
  hiddenReason: string | null;
  scenario: string | null;
}
const reviews: Omit<Fixture, 'id'>[] = [];
const usedPair = new Set<string>();
const userQueue = new Map<string, string[]>();
function userFor(branch: string): string {
  let q = userQueue.get(branch);
  if (!q) userQueue.set(branch, (q = shuffle(USERS.map((u) => u.id))));
  const u = q.shift();
  if (!u) throw new Error('Kullanıcı sayısı yetersiz: ' + branch);
  usedPair.add(branch + '|' + u);
  return u;
}
/** Hafta (0 = sunum haftası, 1 = önceki hafta …) içinde gün ve saat: Türkiye saatiyle 08:00–22:59 */
function timeIn(week: number, day?: number): number {
  const d = day ?? Math.floor(rng() * 7);
  const minutes = 8 * 60 + Math.floor(rng() * 15 * 60);
  return anchorFrom - week * 7 * DAY + d * DAY + minutes * 60_000;
}
const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, '.000Z');
function add(branch: string, week: number, s: Scores, o: { scenario?: string; hidden?: boolean; comment?: string | null; commentP?: number; edit?: boolean } = {}) {
  const v = V.find((x) => x.id === branch)!;
  const created = timeIn(week, o.edit ? Math.floor(rng() * 4) : undefined);
  const edited = o.edit ? created + (1 + Math.floor(rng() * 2)) * DAY + Math.floor(rng() * 5) * 3_600_000 : created;
  const comment = o.comment !== undefined ? o.comment : rng() < (o.commentP ?? 0.66) ? makeComment(v.id, v.kind, s) : null;
  reviews.push({
    branchId: branch,
    userId: userFor(branch),
    overall: s[0], taste: s[1], priceValue: s[2], service: s[3], studentFriendly: s[4],
    comment,
    createdAt: iso(created),
    updatedAt: iso(edited),
    status: o.hidden ? 'hidden' : 'visible',
    hiddenReason: o.hidden ? 'Moderasyon: tekrarlayan tanıtım/spam içeriği' : null,
    scenario: o.scenario ?? null,
  });
}

// ── W0 (sunum haftası) senaryoları ──
const W0: Record<string, Scores[]> = {
  // Açık kazanan
  [WIN]: [[5, 5, 5, 4, 5], [5, 4, 5, 5, 5], [4, 5, 5, 4, 5], [5, 5, 4, 5, 5], [5, 4, 5, 4, 5], [4, 4, 5, 5, 4], [5, 5, 5, 5, 5], [5, 4, 4, 4, 5], [4, 5, 5, 4, 4], [5, 5, 5, 4, 5]],
  // Birbirine yakın iki şube
  [CLOSE_A]: [[4, 5, 4, 4, 4], [4, 4, 4, 3, 4], [5, 5, 4, 4, 4], [4, 4, 3, 4, 4], [3, 4, 4, 3, 3], [4, 5, 4, 4, 4], [4, 4, 4, 4, 3], [5, 4, 4, 4, 4]],
  [CLOSE_B]: [[4, 4, 4, 4, 4], [4, 4, 4, 3, 4], [4, 4, 5, 4, 4], [4, 4, 3, 4, 4], [3, 4, 4, 3, 3], [4, 4, 4, 4, 4], [4, 4, 4, 4, 3], [5, 4, 4, 4, 4]],
  // Eşit puan: aynı puan kümeleri
  [TIE_A]: [[4, 4, 3, 4, 4], [3, 3, 3, 4, 3], [4, 4, 4, 4, 4], [3, 4, 3, 3, 4], [4, 3, 4, 4, 3], [4, 4, 3, 4, 4]],
  [TIE_B]: [[4, 4, 3, 4, 4], [3, 3, 3, 4, 3], [4, 4, 4, 4, 4], [3, 4, 3, 3, 4], [4, 3, 4, 4, 3], [4, 4, 3, 4, 4]],
  // Yeterli değerlendirmesi yok (4 < 5): puanı yüksek olsa da seçilmez
  [FEW]: [[5, 5, 5, 5, 5], [5, 5, 5, 4, 5], [5, 4, 5, 5, 5], [5, 5, 5, 5, 4]],
  // Önceki haftanın kazananı; bu hafta yalnız 2 değerlendirme
  [PREV]: [[4, 4, 4, 4, 4], [5, 4, 5, 4, 5]],
  // Görünür ama orta-zayıf
  [HID]: [[4, 4, 4, 4, 4], [4, 4, 4, 4, 4], [3, 4, 3, 4, 4], [4, 4, 4, 4, 4], [4, 4, 4, 3, 4]],
};
const TIE_COMMENTS: Record<string, string[]> = {}; // eşit puanlı şubelerde de yorumlar farklıdır (makeComment benzersiz üretir)
for (const [b, list] of Object.entries(W0)) {
  const scenario =
    b === WIN ? 'açık kazanan' : b === CLOSE_A || b === CLOSE_B ? 'yakın puan' : b === TIE_A || b === TIE_B ? 'eşit puan'
      : b === FEW ? 'yetersiz değerlendirme' : b === PREV ? 'önceki hafta kazananı' : 'gizlenen değerlendirme';
  list.forEach((s, i) => add(b, 0, s, { scenario, ...(b === FEW && i === 0 ? { commentP: 1 } : {}) }));
  void TIE_COMMENTS;
}
// Gizlenen (spam) değerlendirmeler: sayılsaydı bu şube kazanırdı
for (let i = 0; i < 14; i++) add(HID, 0, [5, 5, 5, 5, 5], { scenario: 'gizlenen değerlendirme', hidden: true, comment: SPAM[i] });

// ── W1 (önceki hafta): PREV açık kazanan ──
const W1: Record<string, Scores[]> = {
  [PREV]: [[5, 5, 5, 5, 5], [5, 5, 5, 4, 5], [5, 4, 5, 5, 5], [5, 5, 5, 5, 5], [4, 5, 5, 4, 5], [5, 5, 4, 5, 5], [5, 5, 5, 4, 5], [5, 4, 5, 5, 5], [5, 5, 5, 5, 4]],
  [WIN]: [[4, 4, 4, 4, 4], [4, 4, 5, 3, 4], [4, 4, 4, 4, 5], [3, 4, 4, 3, 4], [4, 3, 4, 4, 4]],
  [CLOSE_A]: [[4, 4, 3, 4, 3], [3, 4, 3, 3, 3], [4, 4, 4, 3, 4]],
  [HID]: [[3, 3, 3, 3, 3], [3, 3, 2, 3, 3], [2, 3, 2, 3, 2]],
  [SIB]: [[3, 3, 3, 3, 3], [4, 3, 3, 4, 3]],
};
for (const [b, list] of Object.entries(W1)) list.forEach((s) => add(b, 1, s, { scenario: b === PREV ? 'önceki hafta kazananı' : null }));

// ── Arka plan: 2–11. haftalar, şube profiline göre (olumlu, orta ve olumsuz örnekler) ──
const TOTAL: Record<string, number> = {
  [WIN]: 50, [SIB]: 35, [CLOSE_A]: 35, [CLOSE_B]: 35, [TIE_A]: 30, [TIE_B]: 30, [FEW]: 4, [PREV]: 30, [HID]: 34, [NONE]: 0,
  'bnd-palas-kahve': 30, 'bnd-callia-coffee': 30, 'bnd-albatros-cafe': 15, 'bnd-green-cafe': 20, 'bnd-liman-avm-burger-king': 25,
  'bnd-liman-avm-baydoner': 20, 'bnd-liman-avm-bursa-kebap-evi': 18, 'bnd-liman-avm-arbys': 15, 'bnd-liman-avm-popeyes': 20,
  'bnd-liman-avm-terra-pizza': 8, 'bnd-liman-avm-manti-keyfi': 8, 'bnd-liman-avm-kumpir-box': 8,
};
// Ortalama profilleri ÖLÇÜLÜ tutulur (3,2–4,5 hedef): hiçbir gerçek işletme simülasyonda çok düşük puanla gösterilmez;
// olumsuz örnekler kişisel eğilim farkından (rastgele) doğar.
const PROFILE: Record<string, number[]> = {
  [WIN]: [4.2, 4.1, 4.5, 3.9, 4.4], [SIB]: [3.7, 3.8, 4.1, 3.5, 3.9], [CLOSE_A]: [3.8, 3.9, 3.9, 3.7, 3.9], [CLOSE_B]: [3.9, 4.1, 3.6, 3.7, 3.7],
  [TIE_A]: [3.6, 3.7, 3.5, 3.6, 3.6], [TIE_B]: [3.5, 3.5, 3.6, 3.5, 3.6], [PREV]: [3.9, 3.9, 4.0, 3.8, 4.0], [HID]: [3.4, 3.6, 3.2, 3.4, 3.4],
  'bnd-palas-kahve': [4.0, 4.1, 3.5, 4.0, 3.8], 'bnd-callia-coffee': [3.9, 4.0, 3.4, 3.9, 3.8], 'bnd-albatros-cafe': [3.7, 3.7, 3.4, 3.8, 3.6],
  'bnd-green-cafe': [3.8, 3.8, 3.6, 3.8, 3.8], 'bnd-liman-avm-burger-king': [3.6, 3.7, 3.4, 3.6, 3.5], 'bnd-liman-avm-baydoner': [3.7, 3.8, 3.6, 3.6, 3.6],
  'bnd-liman-avm-bursa-kebap-evi': [3.8, 4.0, 3.4, 3.7, 3.4], 'bnd-liman-avm-arbys': [3.5, 3.6, 3.2, 3.6, 3.3], 'bnd-liman-avm-popeyes': [3.7, 3.8, 3.5, 3.6, 3.6],
  'bnd-liman-avm-terra-pizza': [3.6, 3.7, 3.4, 3.6, 3.5], 'bnd-liman-avm-manti-keyfi': [3.8, 4.0, 3.4, 3.7, 3.5], 'bnd-liman-avm-kumpir-box': [3.6, 3.7, 3.3, 3.6, 3.5],
};
for (const v of V) if (TOTAL[v.id] === undefined || (TOTAL[v.id] > 0 && !PROFILE[v.id] && v.id !== FEW)) throw new Error('Dağılım tanımsız: ' + v.id);
const gauss = () => rng() + rng() + rng() + rng() + rng() + rng() - 3;
const clamp = (x: number) => Math.min(5, Math.max(1, Math.round(x)));
for (const v of V) {
  const have = reviews.filter((r) => r.branchId === v.id).length;
  const need = TOTAL[v.id] - have;
  if (need < 0) throw new Error('Senaryo toplamı aşıyor: ' + v.id);
  const p = PROFILE[v.id];
  for (let i = 0; i < need; i++) {
    const week = 2 + Math.floor(rng() * (WEEKS - 2));
    const mood = gauss() * 1.2; // aynı kişinin tüm kriterlerde benzer eğilimi (olumsuz örnekler buradan doğar)
    const s = p.map((m) => clamp(m + mood + gauss() * 0.45)) as Scores;
    add(v.id, week, s, { edit: rng() < 0.08 });
  }
}

/* ───────── Sıralama, kimlik, doğrulama ───────── */
reviews.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.branchId.localeCompare(b.branchId) || a.userId.localeCompare(b.userId));
const out: Fixture[] = reviews.map((r, i) => ({ id: `sunum-degerlendirme-${String(i + 1).padStart(3, '0')}`, ...r }));

const fail = (m: string): never => {
  console.error('✖ ' + m);
  process.exit(1);
};
if (out.length !== 500) fail(`500 değerlendirme bekleniyordu, ${out.length} üretildi`);
const asWeekly = (list: Fixture[]): WeeklyReview[] =>
  list.map((r) => ({ branchId: r.branchId, at: Date.parse(r.updatedAt), isDemo: true, priceValue: r.priceValue, studentFriendly: r.studentFriendly, taste: r.taste, service: r.service }));
const demoCfg = { ...WEEKLY_DEFAULTS, mode: 'demo' as const };
const now = anchorFrom + 9 * DAY; // sunum haftasından sonraki çarşamba
const w0 = istanbulWeek(now, -1);
const w1 = istanbulWeek(now, -2);
if (w0.startDay !== ANCHOR) fail('Sunum haftası hesaplanamadı');
const visible = out.filter((r) => r.status === 'visible');
const r0 = weeklyRankingWindow(asWeekly(visible), w0.from, w0.to, demoCfg);
const r1 = weeklyRankingWindow(asWeekly(visible), w1.from, w1.to, demoCfg);
const withHidden = weeklyRankingWindow(asWeekly(out), w0.from, w0.to, demoCfg);
const row = (rows: typeof r0.rows, id: string) => rows.find((r) => r.branchId === id);
if (r0.winner?.branchId !== WIN) fail('W0 kazananı WIN olmalı: ' + r0.winner?.branchId);
const second = r0.rows.filter((r) => r.eligible)[1];
if (!second || r0.winner.score - second.score < 0.15) fail('Kazanan açık farkla önde olmalı');
const f = row(r0.rows, CLOSE_A)!;
const n = row(r0.rows, CLOSE_B)!;
if (Math.abs(f.score - n.score) >= 0.05 || f.score === n.score) fail('Yakın puan senaryosu bozuk');
if (row(r0.rows, TIE_A)!.score !== row(r0.rows, TIE_B)!.score) fail('Eşit puan senaryosu bozuk');
if (row(r0.rows, FEW)!.eligible) fail('FEW uygun sayılmamalı');
if (row(r0.rows, PREV)!.eligible) fail('PREV bu hafta uygun sayılmamalı');
if (r1.winner?.branchId !== PREV) fail('Önceki haftanın kazananı PREV olmalı: ' + r1.winner?.branchId);
if (withHidden.winner?.branchId !== HID) fail('Gizlenenler sayılsaydı HID kazanmalıydı: ' + withHidden.winner?.branchId);
if (out.some((r) => r.branchId === NONE)) fail('İlk 500 değerlendirme değişmemeli (MADO yalnız ek değerlendirmelerde)');
if (Date.parse(out[out.length - 1].updatedAt) >= w0.to) fail('Sunum haftasından sonra tarihli kayıt olmamalı');

/* ───────── Aşama 7.0.1: ek değerlendirmeler (ilk 500 AYNEN korunur, yeni kayıtlar 501'den itibaren eklenir) ─────────
 * MADO'nun hiç değerlendirmesi yoktu; az değerlendirmeli şubeler en az 15 görünür değerlendirmeye tamamlanır.
 * Ek kayıtlar yalnız 2–11. haftalara düşer: sunum haftası (W0) ve önceki hafta (W1) senaryoları değişmez. */
const EXTRA: Record<string, number> = { [NONE]: 20, [FEW]: 11, 'bnd-liman-avm-terra-pizza': 7, 'bnd-liman-avm-manti-keyfi': 7, 'bnd-liman-avm-kumpir-box': 7 };
const EXTRA_PROFILE: Record<string, number[]> = { [NONE]: [4.0, 4.2, 3.3, 3.9, 3.5], [FEW]: [3.9, 4.0, 3.7, 3.8, 3.8] };
const base = reviews.length;
for (const [id, n] of Object.entries(EXTRA)) {
  const p = EXTRA_PROFILE[id] ?? PROFILE[id];
  for (let i = 0; i < n; i++) {
    const week = 2 + Math.floor(rng() * (WEEKS - 2));
    const mood = gauss() * 1.2;
    const s = p.map((m) => clamp(m + mood + gauss() * 0.45)) as Scores;
    add(id, week, s, { edit: rng() < 0.08 });
  }
}
const extra = reviews.slice(base).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.branchId.localeCompare(b.branchId) || a.userId.localeCompare(b.userId));
const all: Fixture[] = [...out, ...extra.map((r, i) => ({ id: `sunum-degerlendirme-${String(501 + i).padStart(3, '0')}`, ...r }))];
const allVisible = all.filter((r) => r.status === 'visible');
const a0 = weeklyRankingWindow(asWeekly(allVisible), w0.from, w0.to, demoCfg);
const a1 = weeklyRankingWindow(asWeekly(allVisible), w1.from, w1.to, demoCfg);
if (a0.winner?.branchId !== WIN || a1.winner?.branchId !== PREV || Math.abs(a0.winner.score - r0.winner.score) > 1e-12) fail('Ek değerlendirmeler haftalık senaryoları değiştirmemeli');
if (extra.some((r) => Date.parse(r.updatedAt) >= w1.from)) fail('Ek değerlendirmeler W0/W1 dışında olmalı');
for (const v of V) if (allVisible.filter((r) => r.branchId === v.id).length < 15) fail('Her şubede en az 15 görünür değerlendirme olmalı: ' + v.id);
if (new Set(all.map((r) => r.branchId + '|' + r.userId)).size !== all.length) fail('Aynı kullanıcı aynı şubeye iki kez yazmamalı');
const comments = all.map((r) => r.comment).filter((c): c is string => !!c);
if (new Set(comments).size !== comments.length) fail('Tekrarlayan yorum var');

// Fikstür arşivlenen şubeleri de içerir (geri alınabilirlik); sunum API'si server/src/catalogArchive.ts ile süzer
const catalog = createVerifiedCatalog(file, { archived: () => false, keepArchivedItems: true });
const katalog = {
  meta: { kind: 'sunum-katalog', note: 'GERÇEK doğrulanmış katalog (server/data/verified-bandirma.json) — sunum için aynen kopyalandı; değiştirilmez.', generatedAt: file.generatedAt },
  // Liste (marka gruplu, konumsuz sıralama), şube detayları, menüler ve bütçe kataloğu sunucuyla AYNI biçimde
  list: catalog.list({ pageSize: 30 }).venues,
  attribution: catalog.list({ pageSize: 1 }).attribution,
  venues: Object.fromEntries(V.map((v) => [v.id, catalog.get(v.id, null)!])),
  menus: Object.fromEntries(V.map((v) => [v.id, catalog.menu(v.id)])),
  catalog: catalog.catalog(),
  search: Object.fromEntries(file.venues.map((v) => [v.id, `${v.name} ${v.cuisines.join(' ')} ${v.menu?.items.map((m) => m.name).join(' ') ?? ''}`])),
};
const degerlendirmeler = {
  meta: {
    kind: 'sunum-degerlendirmeler',
    note: 'SİMÜLASYON değerlendirmeleri (sunum modu). Gerçek müşteri deneyimi DEĞİLDİR; gerçek kişi ya da e-posta içermez; Supabase\'e yazılmaz.',
    seed: SEED,
    anchorWeekStart: ANCHOR,
    weeks: WEEKS,
    counts: { reviews: all.length, base: out.length, extra: extra.length, visible: allVisible.length, hidden: all.length - allVisible.length, users: new Set(all.map((r) => r.userId)).size, branches: new Set(all.map((r) => r.branchId)).size, comments: comments.length },
  },
  users: USERS.filter((u) => all.some((r) => r.userId === u.id)),
  reviews: all,
};

const files: [string, unknown][] = [['katalog.json', katalog], ['degerlendirmeler.json', degerlendirmeler]];
const check = process.argv.includes('--check');
mkdirSync(OUT, { recursive: true });
let stale = false;
for (const [name, data] of files) {
  const text = JSON.stringify(data, null, 1) + '\n';
  const p = join(OUT, name);
  if (check) {
    let cur = '';
    try {
      cur = readFileSync(p, 'utf8');
    } catch {
      /* yok */
    }
    if (cur !== text) stale = true;
  } else writeFileSync(p, text, 'utf8');
}
if (check && stale) fail('fixtures/sunum güncel değil: node scripts/sunum-fixture.ts');
const fmt = (x: number) => x.toFixed(3);
console.log(`✔ ${all.length} simülasyon değerlendirmesi (${out.length} temel + ${extra.length} ek) · ${degerlendirmeler.meta.counts.users} simülasyon kullanıcısı · ${degerlendirmeler.meta.counts.branches}/${V.length} gerçek şubede · ${comments.length} yorum`);
console.log(`  W0 ${w0.startDay}…${w0.endDay}: kazanan ${r0.winner.branchId} (${fmt(r0.winner.score)}), ikinci ${second.branchId} (${fmt(second.score)})`);
console.log(`  yakın: ${fmt(f.score)} / ${fmt(n.score)} · eşit: ${fmt(row(r0.rows, TIE_A)!.score)}`);
console.log(`  W1 ${w1.startDay}: kazanan ${r1.winner.branchId} (${fmt(r1.winner.score)}) · gizlenenler sayılsaydı W0: ${withHidden.winner.branchId}`);
