/**
 * M55 · Öneri havuzu analizi: `npx tsx --import ./tests/register-assets.mjs scripts/oneri-analiz.ts`
 * Yerel doğrulanmış katalogla (sunucunun kullandığı dosyalar) farklı bütçe ve öğünlerde kaç ürünün hangi aşamada
 * elendiğini yazar. Salt okunur: hiçbir veri değiştirmez, ağa çıkmaz.
 */
import { toRestaurant } from '../src/features/catalog/loadCatalog';
import { recommend } from '../src/lib/recommend';
import type { Menu, Venue } from '../src/data/providers/types';
import type { MealKind, Preferences, Restaurant } from '../src/domain/types';

/** Sunucunun yerel doğrulanmış kataloğu → uygulamanın kullandığı restoran/ürün biçimi (sunucu modülleri çalışma anında yüklenir) */
export async function realRestaurants(): Promise<Restaurant[]> {
  const dir = '../server/src/providers/';
  const { loadEstimatedMenus } = await import(dir + 'estimated.ts');
  const { createVerifiedCatalog } = await import(dir + 'verified.ts');
  const entries: { venue: Venue; menu: Menu }[] = createVerifiedCatalog(undefined, { estimated: loadEstimatedMenus() }).catalog({ includeEstimated: true });
  return entries.map((e) => toRestaurant(e.venue, e.menu)).filter((r) => r.dishes.length > 0);
}
export const BUDGETS_TL = [100, 150, 200, 250, 300, 400, 465, 480, 500, 1000];
export const MEALS: MealKind[] = ['breakfast', 'lunch', 'dinner'];

async function main() {
  const rs = await realRestaurants();
  const none = { cuisines: [], avoid: [] } as unknown as Preferences;
  const all = rs.flatMap((r) => r.dishes);
  console.log(`Katalog: ${rs.length} işletme, ${all.length} ürün, ${all.filter((d) => d.isMain).length} ana yemek\n`);
  console.log('| Bütçe | Kahvaltı | Öğle | Akşam | (bütçeye sığan ana yemek) |');
  console.log('|---|---|---|---|---|');
  for (const tl of BUDGETS_TL) {
    const row = MEALS.map((m) => recommend(rs, new Map(), none, tl * 100, { mealKind: m, max: 6 }));
    console.log(`| ${tl} ₺ | ${row[0].funnel.eligible} | ${row[1].funnel.eligible} | ${row[2].funnel.eligible} | ${row[2].funnel.inBudget} |`);
  }
  const r480 = recommend(rs, new Map(), none, 48000, { mealKind: 'dinner', max: 6 });
  console.log('\n480 ₺ akşam hunisi:', JSON.stringify(r480.funnel));
  console.log('Whopper® Menü havuzda mı:', r480.pool.some((d) => d.name === 'Whopper® Menü'));
  console.log('Öneriler:', r480.picks.map((d) => `${d.name} (${d.price / 100} ₺ · ${rs.find((r) => r.id === d.restaurantId)!.name})`).join(' | '));
  for (const [label, p] of [['hamburger+tavuk seven', { cuisines: ['fastfood', 'chicken'], avoid: [] }], ['ev yemeği+çorba+etsiz seven', { cuisines: ['homestyle', 'soup', 'vegetarian'], avoid: [] }]] as const) {
    const r = recommend(rs, new Map(), p as unknown as Preferences, 48000, { mealKind: 'dinner', max: 6 });
    console.log(`\nProfil — ${label}: ${r.picks.map((d) => `${d.name} (${d.price / 100} ₺)`).join(' | ')}  [havuz ${r.funnel.eligible}]`);
  }
  for (const avoid of [['gluten'], ['spicy'], ['dairy', 'nuts']]) {
    const r = recommend(rs, new Map(), { cuisines: [], avoid } as unknown as Preferences, 48000, { mealKind: 'dinner' });
    console.log(`Kaçınılan ${avoid.join('+')}: huni ${JSON.stringify(r.funnel)} → engel: ${r.blockedBy}`);
  }
  const b = recommend(rs, new Map(), none, 48000, { mealKind: 'breakfast', max: 6 });
  console.log('\nKahvaltı 480 ₺ önerileri:', b.picks.map((d) => d.name).join(' | '));
}
if (process.argv[1]?.endsWith('oneri-analiz.ts')) void main();
