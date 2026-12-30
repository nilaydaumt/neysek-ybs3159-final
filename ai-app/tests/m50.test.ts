// M50 · Ana sayfa afişleri: merkezi veri, dinamik bütçe metni, yönlendirmeler ve hareket kuralları
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { BANNERS, bannerAmount, type BannerContext } from '../src/screens/home/banners/banners';
import { ART_BY_BANNER } from '../src/screens/home/banners/BannerArt';
import { M50_ART } from '../src/data/images';

const src = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const ctx = (o: Partial<BannerContext> = {}): BannerContext => ({ budget: 30000, remaining: 25000, cartCount: 0, ...o });
const by = (id: string) => BANNERS.find((b) => b.id === id)!;

test('M50: beş afiş tek merkezi listeden gelir; sıra ve temalar', () => {
  assert.deepEqual(BANNERS.map((b) => b.id), ['butce', 'asistan', 'plan', 'harcama', 'sepet']);
  assert.deepEqual(BANNERS.map((b) => b.theme), ['green', 'orange', 'cream', 'green', 'orange']);
  assert.equal(new Set(BANNERS.map((b) => b.art)).size, 5);
  for (const b of BANNERS) {
    const c = b.copy(ctx());
    assert.ok(c.lead && c.accent && c.cta && c.label, b.id);
    assert.doesNotMatch(c.cta, /→/, 'ok işareti bileşende eklenir');
  }
});

test('M50: bütçe afişi tutarı bütçe sisteminden alır (sabit 250 değil)', () => {
  const b = by('butce');
  // M57.1: tutar GÜNLÜK bütçedir; gün içinde kalan ya da öğün payı afişte yazmaz
  const c = b.copy(ctx({ budget: 40000, remaining: 18750 }));
  assert.equal(c.amount, 40000);
  assert.equal(`${bannerAmount(c.amount!)} ₺ ${c.lead} ${c.accent}`, '400 ₺ ile ne yesek?');
  assert.deepEqual(c.action, { kind: 'route', to: '/discover?tab=dishes&f=daily' });
  assert.equal(c.cta, 'Yemekleri gör');
  assert.doesNotMatch(src('src/screens/home/banners/banners.ts'), /\b250\b/);
});

test('M50: bütçe tanımlı değilse "Bugün ne yesek?"; filtre uygulanmaz', () => {
  const c = by('butce').copy(ctx({ budget: 0, remaining: 0 }));
  assert.equal(`${c.lead} ${c.accent}`, 'Bugün ne yesek?');
  assert.equal(c.amount, undefined);
  assert.deepEqual(c.action, { kind: 'route', to: '/discover?tab=dishes' });
});

test('M50: bütçe tükendiyse yemek önerisi yapılmaz; bütçe ekranına götürür', () => {
  for (const remaining of [0, -4500]) {
    const c = by('butce').copy(ctx({ remaining }));
    assert.equal(c.amount, undefined);
    assert.doesNotMatch(`${c.lead} ${c.accent} ${c.cta}`, /ne yesek|Yemekleri/);
    assert.deepEqual(c.action, { kind: 'route', to: '/plan' });
  }
});

test('M50: çok uzun tutarlar binlik ayraçla, kuruşsuz yazılır', () => {
  assert.equal(bannerAmount(12345678), '123.456');
  assert.equal(bannerAmount(99), '0');
  assert.equal(bannerAmount(-500), '0');
});

test('M50: diğer afişlerin hedefleri — asistan, plan, bütçe ve sepet (M49)', () => {
  assert.deepEqual(by('asistan').copy(ctx()).action, { kind: 'route', to: '/assistant' });
  assert.deepEqual(by('plan').copy(ctx()).action, { kind: 'route', to: '/plan' });
  assert.deepEqual(by('harcama').copy(ctx()).action, { kind: 'route', to: '/plan' });
  assert.deepEqual(by('sepet').copy(ctx()).action, { kind: 'cart' });
  const c = src('src/screens/home/HeroCarousel.tsx');
  assert.match(c, /if \(action\.kind === 'cart'\) openCart\(\);/);
  assert.match(c, /cartItems\(state\.mealItems, today\)\.length/, 'sepet sayısı gerçek plandan');
});

test('M50: metinler görsele gömülü değil; emoji yok; her afiş kendi şeffaf katmanlarını kullanır ve hepsi kayıtlıdır', () => {
  const b = src('src/screens/home/banners/banners.ts');
  const art = src('src/screens/home/banners/BannerArt.tsx');
  assert.doesNotMatch(b + art, /\p{Extended_Pictographic}/u);
  const keys = Object.keys(M50_ART);
  assert.equal(keys.length, 17);
  for (const d of BANNERS) assert.ok(ART_BY_BANNER[d.art].length >= 2, d.id);
  const used = new Set(Object.values(ART_BY_BANNER).flat());
  for (const k of keys) {
    assert.ok(used.has(k as keyof typeof M50_ART), `kullanılmayan katman: ${k}`);
    assert.ok(existsSync(new URL(`../src/assets/banner/m50/${k}.webp`, import.meta.url)), k);
  }
  // Maskot ve tavuklu kâse projenin kendi varlıkları olarak korunur
  assert.match(art, /<Mascot state=\{active \? 'wave' : 'idle'\}/);
  assert.match(art, /src=\{heroBannerBowl\}/);
  // Kaynak kaydı: kullanıcı sağladı, yapay zekâyla üretildi
  const reg = JSON.parse(src('data-review/gorsel-kaynaklari.json'));
  const rec = JSON.stringify(reg.ozel);
  for (const k of keys) assert.ok(rec.includes(`src/assets/banner/m50/${k}.webp`), `kaynak kaydı yok: ${k}`);
  // Ekranda gösterilen boyuta göre sıkıştırılmış: toplam 500 KB'ın altında
  const total = keys.reduce((a, k) => a + statSync(new URL(`../src/assets/banner/m50/${k}.webp`, import.meta.url)).size, 0);
  assert.ok(total < 500 * 1024, `toplam ${Math.round(total / 1024)} KB`);
});

test('M50: hareket yalnız oynatılan afişte ve hareket açıkken; arka planda bekler; oran 2,3:1', () => {
  const css = src('src/styles/m50.css');
  const anim = [...css.matchAll(/^([^{}@\n]+)\{[^}]*animation:/gm)].map((m) => m[1].trim());
  assert.ok(anim.length >= 12);
  for (const sel of anim) assert.match(sel, /^\.hm-car\[data-motion='on'\] \.pb:is\(\.is-pre, \.is-play\) /, sel);
  // Oynamadan önce ilk karede bekler; arka planda durur
  assert.match(css, /\.hm-car \.pb\.is-pre \*,\s*\.hm-car\.is-bg \.pb \* \{\s*animation-play-state: paused !important;/);
  // Hareketler yalnız bileşik özelliklerle: konum/ölçü (left/top/width/height) canlandırılmaz
  const frames = css.slice(css.indexOf('@keyframes'));
  assert.doesNotMatch(frames, /\b(left|top|right|bottom|width|height|margin|padding):/);
  assert.match(css, /\.pb \{[^}]*aspect-ratio: 2\.3 \/ 1;/);
  assert.match(css, /\.pb \{[^}]*border-radius: 20px;/);
  assert.doesNotMatch(css, /infinite/, 'sürekli dönen hareket yok');
  const c = src('src/screens/home/HeroCarousel.tsx');
  assert.match(c, /if \(!motion \|\| !live \|\| !activeId \|\| played\.has\(activeId\)\) return;/, 'her afiş bir kez oynar');
  assert.match(c, /hardwareConcurrency <= 2/);
  assert.match(src('src/main.tsx'), /import '\.\/styles\/m50\.css';/);
});
