/**
 * M34–M37 · Marka kimliği ve ana sayfa revizyonu.
 *  M34 hazır "parıltı" ikonu yok; asistan maskot simgesiyle temsil edilir
 *  M35 büyük bilgi kutuları kaldırıldı; içerik Gizlilik ve güvenlik altında; taslak durumu gizlenmedi
 *  M36 dört afiş: hedefler, 6 sn otomatik geçiş, etkileşimde durma, hareketi azaltma
 *  M37 haftanın ilk 5'i: yalnız eşiği geçenler, tutarlı sıra, gerçek/örnek ayrımı
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { weeklyRanking, weeklyTop, WEEKLY_TOP_N, type WeeklyReview } from '../src/lib/weekly';
import { weeklyList, type WeeklyResult } from '../src/features/reviews/data';

const ROOT = new URL('../', import.meta.url);
const src = (p: string) => fs.readFileSync(new URL(p, ROOT), 'utf8');
const walk = (dir: string): string[] => fs.readdirSync(new URL(dir, ROOT), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}${e.name}/`) : /\.(tsx?|css)$/.test(e.name) ? [`${dir}${e.name}`] : []));
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const NOW = Date.parse('2026-12-20T12:00:00Z');
const r = (branchId: string, v: number, over: Partial<WeeklyReview> = {}): WeeklyReview => ({ branchId, at: NOW - 3_600_000, isDemo: false, priceValue: v, studentFriendly: v, taste: v, service: v, ...over });
const many = (id: string, n: number, v: number) => [...Array(n)].map(() => r(id, v));

test('M34 · kaynakta hazır "parıltı" (sparkle) ikonu kalmadı; işlevsel simgeler duruyor', () => {
  for (const f of walk('src/')) assert.doesNotMatch(code(src(f)), /sparkle/i, f);
  const icon = src('src/components/Icon.tsx');
  for (const keep of ['star', 'trophy', 'heart', 'wallet', 'send']) assert.match(icon, new RegExp(`\\b${keep}:`), keep);
});

test('M34 · alt menü ve asistan balonu ortak MascotIcon bileşenini kullanır; pasif tek renk, etkin renkli', () => {
  const nav = src('src/components/BottomNav.tsx');
  assert.match(nav, /icon: 'mascot', match: \['\/assistant'\]/);
  assert.match(nav, /<MascotIcon size=\{26\} tone=\{active \? 'color' : 'mono'\} \/>/);
  assert.match(src('src/screens/Assistant.tsx'), /<MascotIcon size=\{20\} \/>/);
  const mi = src('src/components/MascotIcon.tsx');
  assert.match(mi, /viewBox="0 0 32 32"/);
  assert.match(mi, /currentColor/, 'tek renkli hâl bulunduğu yerin rengini alır');
  assert.doesNotMatch(mi, /<linearGradient|id="/, 'id/gradyan yok: aynı ekranda birden çok kez çizilebilir');
  assert.doesNotMatch(mi, /animat/i, 'küçük simge durağandır');
});

test('M34 · ana sayfa asistan kartı mevcut maskotu kullanır; maskotun çizimi ve renkleri değişmedi', () => {
  const home = src('src/screens/Home.tsx');
  assert.match(home, /<Mascot state="idle" className="hm-assist__mc" decorative \/>/);
  const m = src('src/features/assistant/Mascot.tsx');
  for (const c of ['#FFFBF1', '#2F8A6F', '#1B5E4C', '#F7B55A', '#E48A28', '#8FD06A']) assert.ok(m.includes(c), c);
  assert.match(m, /viewBox="0 0 200 224"/);
  // Süsleme kullanımında test kimliği ve erişilebilir ad taşımaz (asistan ekranındaki asıl maskotla karışmaz)
  assert.match(m, /decorative \? \{ 'aria-hidden': true \}/);
  // Esnetilmez: süsleme ölçüleri aynı orandadır (200:224 = 1:1,12)
  const css = src('src/styles/anasayfa.css');
  const box = (sel: string) => {
    const b = new RegExp(sel.replace(/[.]/g, '\\.') + '\\s*\\{([^}]*)\\}').exec(css)![1];
    return [Number(/width:\s*([\d.]+)/.exec(b)![1]), Number(/height:\s*([\d.]+)/.exec(b)![1])];
  };
  for (const sel of ['.hm-assist__mc', '.hm-hero__mc']) {
    const [w, h] = box(sel);
    assert.ok(Math.abs(h / w - 1.12) < 0.01, `${sel} oranı ${h / w}`);
  }
});

test('M35 · ana sayfada ve Keşfet/Profil’de büyük bilgi kutusu yok; içerik Gizlilik ve güvenlik altında', () => {
  const home = src('src/screens/Home.tsx');
  assert.doesNotMatch(code(home), /hm-info|<details/);
  assert.doesNotMatch(code(home), /Veriler hakkında/);
  assert.match(home, /data-testid="veri-notu"/);
  assert.match(home, /navigate\('\/settings\/privacy\?b=veriler'\)/);
  // Normal ve sunum modunda DemoNote kutusu çizilmez (yalnız geliştirici test modunda kısa not)
  for (const f of ['src/screens/Discover.tsx', 'src/screens/Profile.tsx']) {
    const notes = code(src(f)).match(/<DemoNote[\s\S]*?(\/>|<\/DemoNote>)/g) ?? [];
    for (const n of notes) assert.ok(code(src(f)).includes(`{IS_DEMO ? ${n} : null}`), `${f}: ${n}`);
  }
  const acc = src('src/screens/Account.tsx');
  assert.match(acc, /data-testid="veriler-hakkinda"/);
  for (const must of ['tahmini fiyatlarla', '“Örnek” etiketlidir', 'Alerjenler', 'temsilidir']) assert.ok(acc.includes(must), must);
  // Kullanıcıya dönük ekranlarda "prototip" sözcüğü kalmadı (hukuki metinler ve geliştirici test modu ekranları hariç)
  for (const f of ['src/screens/Home.tsx', 'src/screens/Profile.tsx', 'src/screens/Discover.tsx', 'src/App.tsx', 'src/lib/assistant.ts']) assert.doesNotMatch(code(src(f)).replace(/'[^']*prototip[^']*'\s*:\s*'Bütçene/g, ''), /Bu prototipte|Etkileşimli prototip|hazırlanmış prototiptir/, f);
});

test('M35 · belgelerde sürüm numarası sayfanın altında; taslak durumu ve eksik bilgi işaretleri gizlenmedi', () => {
  const acc = src('src/screens/Account.tsx');
  assert.doesNotMatch(acc, /subtitle=\{`Sürüm/);
  assert.match(acc, /data-testid="belge-durum">Taslak metin</);
  const i = acc.indexOf('doc.sections.map');
  assert.ok(acc.indexOf('data-testid="belge-surum"') > i, 'sürüm satırı bölümlerden sonra');
  assert.ok(acc.indexOf('data-testid="belge-durum"') < i, 'taslak durumu bölümlerden önce');
  const sheet = src('src/features/account/AuthShell.tsx');
  assert.ok(sheet.indexOf('legal__status') < sheet.indexOf('doc.sections.map') && sheet.indexOf('legal__version') > sheet.indexOf('doc.sections.map'));
  const texts = src('src/features/legal/texts.ts');
  assert.match(texts, /TASLAKTIR\./);
  assert.ok((texts.match(/\[EKSİK/g) ?? []).length >= 3, 'eksik bilgiler uydurulmadı, işaretli duruyor');
  assert.match(acc, /taslaklardır; hukuki inceleme gerektirir/);
});

test('M36 → M50 · beş afiş, doğru hedefler; 6 sn otomatik geçiş; etkileşimde 12 sn bekler; hareketi azaltmada başlamaz', () => {
  const c = src('src/screens/home/HeroCarousel.tsx');
  const b = src('src/screens/home/banners/banners.ts');
  assert.deepEqual([...b.matchAll(/^    id: '(\w+)',/gm)].map((m) => m[1]), ['butce', 'asistan', 'plan', 'harcama', 'sepet']);
  for (const t of ["to: '/discover?tab=dishes&f=daily'", "to: '/assistant'", "to: '/plan'", "action: { kind: 'cart' }"]) assert.ok(b.includes(t), t);
  for (const t of ['ne yesek?', 'ben bulayım!', 'Öğünlerini', 'Harcamalarını', 'siparişe geç']) assert.ok(b.includes(t), t);
  assert.match(c, /export const AUTO_MS = 6000;/);
  assert.match(c, /export const HOLD_MS = 12000;/);
  assert.match(c, /useState\(\(\) => !reducedMotion\(\) && !lowPower\(\)\)/, 'hareketi azaltmada ve düşük donanımda otomatik geçiş başlamaz');
  assert.match(c, /behavior: smooth && !reducedMotion\(\) \? 'smooth' : 'auto'/);
  assert.match(c, /const onPointerDown[\s\S]{0,80}hold\(\);/, 'dokunma/fare etkileşimi otomatik geçişi bekletir');
  assert.match(c, /onWheel=\{hold\}/);
  assert.match(c, /onTouchStart=\{hold\}/);
  assert.match(c, /return \(\) => window\.clearTimeout\(t\);/, 'ekrandan çıkınca zamanlayıcı temizlenir');
  assert.match(c, /io\?\.disconnect\(\);/);
  assert.match(c, /document\.hidden/);
  assert.match(c, /pointerType !== 'mouse'/, 'dokunmatikte tarayıcının doğal kaydırması');
  assert.match(c, /DRAG_THRESHOLD = 6/);
  assert.match(c, /onClickCapture/, 'sürüklemeden sonra tıklama yutulur');
  assert.match(c, /ArrowRight[\s\S]*ArrowLeft[\s\S]*Home[\s\S]*End/);
  // M50: ilk afişin görseli öncelikli yüklenir; diğer görseller ortak ön yükleme kaydıyla boşta hazırlanır
  const home = src('src/screens/Home.tsx');
  const art = src('src/screens/home/banners/BannerArt.tsx');
  assert.match(home, /<HeroCarousel \/>/);
  assert.match(art, /fetchpriority: 'high'/);
  assert.match(c, /eager=\{first\}/);
  assert.match(c, /preloadImage\(u, 8000\)/);
  const groups = [...art.matchAll(/^  (budget|assistant|plan|wallet|basket): \[([^\]]+)\],/gm)];
  assert.equal(groups.length, 5, 'her afişin kendi görsel listesi');
  assert.match(c, /BANNERS\.slice\(1\)\.flatMap/, 'ilk afiş dışındakiler boşta hazırlanır');
  assert.deepEqual(JSON.parse(src('package.json')).dependencies, { react: '^19.2.0', 'react-dom': '^19.2.0' }, 'yeni bağımlılık yok');
});

test('M36 · afişler eşit ölçüde: yeni afişler 1. afişin kabuğunu (.hm-hero) kullanır, oran ayrıca değiştirilmez', () => {
  const css = src('src/styles/anasayfa.css');
  assert.doesNotMatch(css, /aspect-ratio:\s*698/);
  assert.doesNotMatch(css, /\.hm-hero--(alt|budget|assistant|discover)\s*\{[^}]*(height|aspect-ratio)/);
  assert.match(css, /\.hm-car__slide\s*\{[^}]*flex: 0 0 100%/);
  assert.match(css, /scroll-snap-type: x mandatory/);
});

test('M37 · weeklyTop: yalnız eşiği geçenler, en fazla 5; eşit puanda tutarlı sıra (sayı ↓, kimlik ↑)', () => {
  assert.equal(WEEKLY_TOP_N, 5);
  const list = [...many('g', 5, 4), ...many('b', 5, 4), ...many('a', 7, 4), ...many('c', 6, 3), ...many('d', 5, 2.5), ...many('e', 5, 2), ...many('f', 5, 1.5), ...many('az', 4, 5)];
  const { rows } = weeklyRanking(list, NOW);
  const top = weeklyTop(rows);
  assert.equal(top.length, 5);
  assert.ok(top.every((x) => x.eligible));
  assert.equal(top.some((x) => x.branchId === 'az'), false, '4 değerlendirmeli şube en yüksek puanla bile giremez');
  // a (7 değerlendirme) > b, g (5'er; kimlik sırası)
  assert.deepEqual(top.slice(0, 3).map((x) => x.branchId), ['a', 'b', 'g']);
  assert.ok(top.every((x, i) => i === 0 || top[i - 1].score >= x.score));
  // Girdi sırası değişse de sonuç aynı
  assert.deepEqual(weeklyTop(weeklyRanking([...list].reverse(), NOW).rows).map((x) => x.branchId), top.map((x) => x.branchId));
  assert.deepEqual(weeklyTop([]), []);
  assert.equal(weeklyTop(rows, 2).length, 2);
  // Sentetik değerlendirme gerçek listeye girmez
  assert.deepEqual(weeklyTop(weeklyRanking(many('s', 9, 5).map((x) => ({ ...x, isDemo: true })), NOW).rows), []);
});

const W = (name: string, score = 4.2) => ({ branchId: 'bnd-' + name, name, brandName: null, branchLabel: null, score, count: 6, avg: { priceValue: 4, studentFriendly: 4, taste: 4, service: 4 }, cover: null });
const base: WeeklyResult = { week: { start: '2026-12-14', end: '2026-12-20' }, rule: { weights: { priceValue: 0.4, studentFriendly: 0.3, taste: 0.2, service: 0.1 }, minReviews: 5, priorWeight: 5 }, winner: null, candidates: 0, eligible: 0 };

test('M37 · weeklyList: gerçek liste varsa yalnız o; yoksa örnek liste ayrı; ikisi birleşmez; hiçbiri yoksa boş', () => {
  const S = (n: string) => ({ ...W(n), sample: true as const });
  const real = weeklyList({ ...base, winner: W('a'), top: [W('a'), W('b')], sampleTop: [S('x'), S('y')] });
  assert.deepEqual([real.rows.map((x) => x.name), real.sample], [['a', 'b'], false]);
  const sample = weeklyList({ ...base, top: [], sampleTop: [S('x'), S('y')] });
  assert.deepEqual([sample.rows.map((x) => x.name), sample.sample], [['x', 'y'], true]);
  assert.deepEqual(weeklyList({ ...base, top: [], sampleTop: [] }), { rows: [], sample: false });
  assert.deepEqual(weeklyList(null), { rows: [], sample: false });
  // En fazla 5
  assert.equal(weeklyList({ ...base, top: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((n) => W(n)) }).rows.length, 5);
  // Eski sunucu (alanlar yok): tek kazanan / tek örnek kazanan
  assert.deepEqual(weeklyList({ ...base, winner: W('a') }).rows.map((x) => x.name), ['a']);
  assert.deepEqual(weeklyList({ ...base, sampleWinner: S('x') }), { rows: [S('x')], sample: true });
});

test('M37 · ana sayfa bölümü: sıra/ad/puan, bölüm düzeyinde ibare, "örnek kazanan" kutucuğu yok, yalnız elle kaydırma', () => {
  const home = src('src/screens/Home.tsx');
  assert.doesNotMatch(code(home), /örnek kazanan<|<em>/);
  assert.match(home, /data-testid="haftalik-demo"/);
  assert.match(home, /\{IS_PRESENTATION \? 'Örnek veriler' : 'Örnek puanlar'\}/);
  assert.match(home, /<HScroll className=\{'hm-wk__rail'/);
  assert.match(home, /hm-weekly__rank tnum">\{i \+ 1\}</);
  assert.match(home, /navigate\('\/venue\/' \+ encodeURIComponent\(w\.branchId\)\)/);
  assert.match(home, /data-testid="haftalik-bos"/);
  const rail = home.slice(home.indexOf('function WeeklyRail'), home.indexOf('function WeeklyArt'));
  assert.doesNotMatch(rail, /setInterval|setTimeout/, 'bu bölümde otomatik geçiş yok');
});

// ── M38 · sohbet kipi (istemci) ──
import { buildRequest } from '../src/features/assistant/remote';
import { suggestedMeals } from '../src/lib/budget';
import { TL as TLk } from '../src/lib/money';

test('M38 · izin varken selam/teşekkür/kapsam dışı mesajlar sunucuya gider (aiConsent ile); izin yokken cihazda yanıtlanır', () => {
  const now = new Date('2026-12-25T12:00:00');
  const plan = { date: '2026-12-25', budget: TLk(300), meals: suggestedMeals(TLk(300)) };
  const ctx = { restaurants: [], stats: new Map(), prefs: { cuisines: [], avoid: [] }, plan, dayExpenses: [], now, plans: {}, expenses: [], defaultBudget: TLk(300), area: null };
  for (const msg of ['Selam, nasılsın?', 'Teşekkürler!', 'Sipariş verebilir miyim?']) {
    assert.equal(buildRequest(msg, ctx as never, [], []).kind, 'local', `izin yok: "${msg}" cihazda`);
    const r = buildRequest(msg, { ...ctx, aiConsent: true } as never, [], []);
    assert.equal(r.kind, 'body', `izin var: "${msg}" sunucuya`);
    if (r.kind === 'body') assert.equal((r.body as { aiConsent?: boolean }).aiConsent, true);
  }
  // İzin yokken gövdede aiConsent alanı hiç yok
  const plain = buildRequest('Öğle için 100 TL’ye ne yiyebilirim?', ctx as never, [], []);
  assert.equal(plain.kind, 'body');
  if (plain.kind === 'body') assert.equal('aiConsent' in plain.body, false);
});

// ───────── M39–M42 ─────────
test('M42 · şifre kuralları tek kaynaktan: kayıt ekranı (Account) lib/password işlevini kullanır', async () => {
  const lib = await import('../src/lib/password');
  assert.equal(lib.passwordProblem('abcdefgh'), 'Şifre harf, rakam ve simgeden en az ikisini içermeli.');
  assert.equal(lib.passwordProblem('abc'), 'Şifre en az 8 karakter olmalı.');
  assert.equal(lib.passwordProblem('a1'.repeat(37)), 'Şifre en fazla 72 karakter olabilir.');
  assert.equal(lib.passwordProblem('abcdef12'), null);
  assert.equal(lib.passwordChecks('', '').match, false, 'boş şifreler eşleşmiş sayılmaz');
  assert.equal(lib.passwordFormValid('abcdef12', 'abcdef12'), true);
  assert.equal(lib.passwordFormValid('abcdef12', ''), false);
});

// ───────── M43–M45 ─────────
test('M44 · kart saati: yalnız tek ve net aralık gösterilir; belirsiz, değişken ya da bilinmeyen saat gösterilmez', async () => {
  const { cardHours } = await import('../src/features/venues/format');
  assert.equal(cardHours(null), null);
  assert.equal(cardHours(''), null);
  assert.equal(cardHours('AVM çalışma saatlerine tabidir (ayrı saat yayımlanmamış)'), null);
  assert.equal(cardHours('Per 16:00–23:45 · Cum 12:30–00:45 · Cmt 12:45–23:45'), null, 'gün gün değişen saat kısaltılmaz');
  assert.equal(cardHours('10:00–01:00 (işletme sitesi)'), '10:00–01:00');
  assert.equal(cardHours('Her gün 09:00–02:00 (platform)'), '09:00–02:00');
  assert.equal(cardHours('Pazartesi 09:00–01:00 · Pazar 09:00–01:00 (işletme sitesinde yazdığı gibi)'), '09:00–01:00');
  assert.equal(cardHours('Mo-Su 10:00-22:00'), '10:00–22:00');
  assert.equal(cardHours('24/7'), '24 saat açık');
});

test('M44 · etkin şubelerde uydurma saat yok: saatler ya kaynak notuyla yazılı ya da boş', () => {
  const d = JSON.parse(src('server/data/verified-bandirma.json')) as { venues: Array<{ id: string; openingHours: string | null }> };
  const byId = new Map(d.venues.map((v) => [v.id, v.openingHours]));
  assert.equal(byId.get('bnd-komagene-haydar-cavus'), 'Her gün 09:00–02:00 (platform)');
  for (const id of ['bnd-palas-kahve', 'bnd-kurtulus-pide', 'bnd-green-cafe']) assert.equal(byId.get(id), null, id + ': doğrulanamadı, boş kalmalı');
  for (const [id, oh] of byId) if (id.startsWith('bnd-liman-avm-')) assert.match(oh ?? '', /AVM çalışma saatlerine tabidir/, id);
});

test('M45 → M50 · asistan afişi: kısa başlık, "Asistana sor" ve aynı yönlendirme; konuşma balonu yok', () => {
  const b = src('src/screens/home/banners/banners.ts');
  for (const t of ["lead: 'Sen söyle,'", "accent: 'ben bulayım!'", "cta: 'Asistana sor'"]) assert.ok(b.includes(t), t);
  assert.ok(!src('src/screens/home/banners/BannerArt.tsx').includes('hm-hero__bubble'), 'konuşma balonu yok');
  assert.ok(b.includes("to: '/assistant'"), 'yönlendirme aynı');
});
