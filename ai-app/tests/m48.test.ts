/** M48: içerik, alerjen ve kalori — resmî değerler ile tahminler karıştırılmaz; tahmin "alerjen yok" demez. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OFFICIAL } from '../src/data/nutrition/official';
import { ALLERGENS } from '../src/lib/foodProfile';
import { allergenLine, estimateNutrition, kcalText, nutritionFor } from '../src/lib/nutrition';

const BK = 'bnd-liman-avm-burger-king';
const json = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));

test('M48: resmî kalori işaretsiz ve kaynaklı; resmî olmayan alanlar tahmin olarak işaretli kalır', () => {
  const n = nutritionFor({ name: 'Whopper®', category: 'Burgerler', restaurantId: BK })!;
  assert.equal(n.kcal?.official, true);
  assert.equal(kcalText(n.kcal), '765 kcal');
  assert.match(n.source!.url, /^https:\/\/www\.burgerking\.com\.tr\//);
  // Marka alerjen tablosu yayımlamıyor → alerjen listesi resmî DEĞİL, "olası" diye sunulur
  assert.equal(n.allergens?.official, false);
  assert.match(allergenLine(n.allergens)!, /^Olası alerjen: /);
});

test('M48: resmî kayıt yalnız kendi işletmesinde geçerlidir (aynı adlı ürün başka yerde tahmindir)', () => {
  const n = nutritionFor({ name: 'Whopper®', category: 'Burgerler', restaurantId: 'bnd-baska-yer' })!;
  assert.equal(n.kcal?.official, false);
  assert.equal(n.source, undefined);
  assert.match(kcalText(n.kcal)!, /^≈ \d+–\d+ kcal$/);
});

test('M48: tahmini kalori her zaman "≈" ile ve aralık olarak yazılır', () => {
  for (const name of ['Tek İskender', 'Latte', 'Karışık Pizza', 'Mercimek Çorbası', 'Kumpir', 'Çiğ Köfte Dürüm']) {
    const e = estimateNutrition(name)!;
    assert.ok(e.kcal?.range, name);
    assert.ok(e.kcal!.range![0] < e.kcal!.range![1], name);
    assert.match(kcalText(e.kcal)!, /^≈ /, name);
  }
});

test('M48: boy ve menü düzeltmeleri — büyük porsiyon daha yüksek, menü yan ürünle birlikte', () => {
  const tek = estimateNutrition('Tek İskender')!.kcal!.range!;
  const bir5 = estimateNutrition('1,5 İskender')!.kcal!.range!;
  assert.ok(bir5[0] > tek[0] && bir5[1] > tek[1]);
  const burger = estimateNutrition('Cheeseburger')!.kcal!.range!;
  const menu = estimateNutrition('Cheeseburger Menü')!;
  assert.ok(menu.kcal!.range![0] > burger[0]);
  assert.ok(menu.ingredients!.list.includes('patates kızartması'));
  const g = estimateNutrition('Parti Boy Çiğ Köfte (1000 g)')!.kcal!.range!;
  assert.ok(g[0] >= 1500, 'gramaj yazan üründe kalori gramaja göre');
});

test('M48: "+" ile birleşik ürün parçaların toplamıdır; içecek kuralı ana ürünü ezmez', () => {
  const e = estimateNutrition('Tenders + Patates + Ayran Menü', 'Menüler')!;
  assert.ok(e.kcal!.range![0] >= 600, String(e.kcal!.range));
  assert.ok(e.allergens!.list.includes('gluten') && e.allergens!.list.includes('milk'));
});

test('M48: tanınmayan üründe kalori ve içerik UYDURULMAZ', () => {
  assert.equal(estimateNutrition('Fırsat Menü', 'Menüler'), null);
  assert.equal(estimateNutrition('Günün menüsü (3 çeşit yemek)', 'Günün Menüsü'), null);
  assert.equal(nutritionFor({ name: 'Maxi Ekonomix Menü', category: 'Menüler', restaurantId: 'bnd-liman-avm-popeyes' })?.kcal ?? null, null);
});

test('M48: alerjen listesi boşsa satır yazılmaz — hiçbir metin "alerjen yok / içermez" demez', () => {
  const e = estimateNutrition('Çay')!;
  assert.equal(e.allergens, null);
  assert.equal(allergenLine(e.allergens), null);
  const code = readFileSync(new URL('../src/lib/nutrition.ts', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.doesNotMatch(code, /alerjen (yok|içermez)|içermez/i);
});

test('M48: resmî tablo — her kayıt gerçek bir menü ürününe karşılık gelir, kaynak adresi markanın kendi alanıdır', () => {
  const est = json('../server/data/estimated-menus.json').menus as Record<string, { items: { name: string }[] }>;
  const ids = new Set(ALLERGENS.map((a) => a.id as string));
  for (const [venue, src] of Object.entries(OFFICIAL)) {
    assert.match(src.url, /^https:\/\/www\.(burgerking\.com\.tr|popeyes\.com\.tr|arbys\.com\.tr|migros\.com\.tr|baydoner\.com)\b/, venue);
    assert.match(src.readAt, /^\d{4}-\d{2}-\d{2}$/);
    const names = new Set((est[venue]?.items ?? []).map((i) => i.name));
    for (const [name, it] of Object.entries(src.items)) {
      assert.ok(names.has(name), `${venue}: "${name}" menüde yok`);
      if (it.kcal != null) assert.ok(it.kcal > 50 && it.kcal < 2500, `${name}: ${it.kcal}`);
      for (const a of it.allergens ?? []) assert.ok(ids.has(a), `${name}: ${a}`);
    }
  }
});

test('M48: resmî toplamlar bileşenlerinden hesaplanır ve not taşır', () => {
  const m = OFFICIAL[BK].items['Double Whopper® Menü'];
  assert.equal(Math.round(m.kcal!), Math.round(1100.27 + 334.81 + 180));
  assert.ok(m.note);
});

test('M48: katalogdaki ürünlerin büyük çoğunluğunda kalori bilgisi üretilebiliyor', () => {
  const est = json('../server/data/estimated-menus.json').menus as Record<string, { items: { name: string; category?: string }[] }>;
  const ver = json('../server/data/verified-bandirma.json').venues as { id: string; menu?: { items: { name: string; category?: string }[] } }[];
  const all = [...Object.entries(est).flatMap(([v, m]) => m.items.map((i) => ({ ...i, v }))), ...ver.flatMap((x) => (x.menu?.items ?? []).map((i) => ({ ...i, v: x.id })))];
  const withKcal = all.filter((i) => nutritionFor({ name: i.name, category: i.category, restaurantId: i.v })?.kcal).length;
  assert.ok(all.length > 400);
  assert.ok(withKcal / all.length > 0.95, `${withKcal}/${all.length}`);
});

test('M48: patates + içecek yalnız fast-food menülerine eklenir (iskender menüsüne eklenmez)', () => {
  const tek = estimateNutrition('Tek İskender')!.kcal!.range!;
  const menu = estimateNutrition('Tek İskender & Turşu Menü')!;
  assert.deepEqual(menu.kcal!.range, tek);
  assert.ok(!menu.ingredients!.list.includes('patates kızartması'));
});
