// M53 · Mini sepet kuralları, "P" harfinin merkezi olarak kaldırılması, veri bütünlüğü
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { miniCartRoute } from '../src/features/cart/MiniCart';

const ROOT = new URL('../', import.meta.url);
const src = (p: string) => readFileSync(new URL(p, ROOT), 'utf8');
const walk = (dir: string): string[] =>
  readdirSync(new URL(dir, ROOT)).flatMap((n) => {
    const p = `${dir}/${n}`;
    return statSync(new URL(p, ROOT)).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(n) ? [p] : [];
  });

test('M53: mini sepetin gösterildiği ve gösterilmediği ekranlar', () => {
  for (const p of ['/home', '/discover', '/library', '/search', '/assistant', '/venue/bnd-x', '/restaurant/r1', '/dish/d1']) assert.equal(miniCartRoute(p), true, p);
  for (const p of ['/welcome', '/auth', '/auth/forgot', '/onboarding/privacy', '/onboarding/location', '/onboarding/budget', '/onboarding/prefs', '/profile', '/plan', '/settings/budget', '/settings/prefs', '/settings/privacy', '/settings/delete', '/legal/kvkk', '/reviews/mine', '/restaurant/r1/review', '/weekly'])
    assert.equal(miniCartRoute(p), false, p);
});

test('M53: mini sepet M49 verisini kullanır; ikinci bir sepet kaydı ya da veri kopyası yok', () => {
  const m = src('src/features/cart/MiniCart.tsx');
  assert.match(m, /buildCart\(state\.mealItems, today\)/);
  assert.match(m, /onClick=\{openCart\}/);
  assert.doesNotMatch(m, /localStorage|sessionStorage|dispatch\(/);
  // Çubuğun tamamı tek düğme; M56 ile yanına yalnız küçük "gizle" düğmesi eklendi (kullanıcı isteği)
  assert.equal((m.match(/<button/g) ?? []).length, 2);
  assert.match(m, /data-testid="mini-sepet-kapat"/);
  // Gizleme tercihi sepet verisi değildir: ayrı dosyada tek bir sayı, kalıcı kayıt (localStorage) yok
  const view = src('src/features/cart/miniCartView.ts');
  assert.doesNotMatch(view, /localStorage|mealItems|dispatch\(/);
  const app = src('src/App.tsx');
  assert.match(app, /\{mini \? <MiniCart withNav=\{nav\} routeKey=\{path\} \/> : null\}/);
  assert.match(app, /mini && cartCount > 0 \? ' has-mini' : ''/, 'içerik alt boşluğu yalnız çubuk varken');
});

test('M53: çakışma kuralları — pencere, bildirim ve odaklı yazı alanında çubuk gizli; hareketi azaltmada animasyon yok', () => {
  const css = src('src/styles/m53.css');
  assert.match(css, /\.app:has\(\.sheet-layer\) \.mini-cart,\s*\.app:has\(\.toast\) \.mini-cart,\s*\.app:has\(input:focus, textarea:focus, select:focus\) \.mini-cart \{\s*display: none;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.mini-cart,/);
  assert.match(css, /\.mini-cart \{[^}]*bottom: calc\(var\(--nav-h\) \+ var\(--safe-b\) \+ 10px\);/, 'güvenli alan gözetilir');
  assert.match(css, /z-index: 45;/);
});

test('M53: bildirim — bugüne eklenen üründe "Sepeti gör" sepeti açar; başka günde "Planı gör"; "Geri al" korunur', () => {
  const m = src('src/features/mealplan/MealPlan.tsx');
  assert.match(m, /forToday \? \{ label: 'Sepeti gör', onClick: openCart \} : \{ label: 'Planı gör'/);
  assert.match(m, /label: 'Geri al', onClick: \(\) => dispatch\(\{ type: 'REMOVE_MEAL_ITEM', id: itemId \}\)/);
  assert.match(m, /title: dish,/);
  assert.doesNotMatch(m, /Planına eklendi!/);
});

test('M53: "P" işareti merkezi bileşenden ve bütün kaynak koddan kaldırıldı; ≈ korunur', () => {
  const common = src('src/components/common.tsx');
  assert.match(common, /export function PriceMark\(\{ est \}[^)]*\) \{\s*return est \? <EstMark \/> : null;/);
  assert.doesNotMatch(common, /DelMark|del-mark|paket-not/);
  assert.match(common, /<span aria-hidden="true">≈<\/span>/);
  for (const f of walk('src').filter((f) => f.endsWith('.tsx'))) {
    const s = src(f);
    assert.doesNotMatch(s, /del-mark|cart-mark--p|data-del|P işareti/, f);
    assert.doesNotMatch(s, />\s*P\s*<\/span>/, f);
    assert.doesNotMatch(s, /['"`](P paket servis|paket servis fiyatı; restoran içi|Paket servis fiyatları|Paket servis fiyatı · restoran içi)/, f);
  }
});

test('M53: veri katmanı korunur — fiyat türü, kaynak ve kontrol tarihi alanları yerinde; bütçe ve fiyat hesapları değişmedi', () => {
  const types = src('src/domain/types.ts');
  assert.match(types, /priceKind\?: 'dine_in' \| 'delivery';/);
  assert.match(types, /source\?: \{ url: string; title: string; priceDate: string \| null; checkedAt: string \};/);
  // Plan kalemi türüyle kaydedilmeye devam eder
  assert.match(src('src/features/mealplan/MealPlan.tsx'), /pick\.priceKind && !pick\.estimated \? \{ priceKind: pick\.priceKind \} : \{\}/);
  // Sepet satırları türü taşır (yalnız gösterilmez)
  assert.match(src('src/features/cart/cart.ts'), /delivery: i\.priceKind === 'delivery' && !i\.estimated/);
  // Yemek detayındaki bilgi penceresi yalnız mevcut veriyi gösterir
  const dd = src('src/features/dishes/DishDetail.tsx');
  assert.match(dd, /data-testid="fiyat-bilgi-dugme"/);
  assert.match(dd, /\{d\.source\?\.title \? \(/);
  assert.match(dd, /\{d\.source\?\.checkedAt \? \(/);
  assert.match(src('src/features/cart/CartHost.tsx'), /Fiyatlar platforma göre değişebilir\./);
});
