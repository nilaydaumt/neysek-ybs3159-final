// M55 · Bütçe ve öğün öneri algoritması: 480 ₺ senaryosu, gerçek boş-sonuç nedeni, ekranlar arası tutarlılık.
// (Havuz sayıları, öğle/akşam eşitliği, kahvaltı kuralı ve ürün türü sınıflandırması tests/m55.test.ts içindedir.)
import { expect, test, type Page } from '@playwright/test';
import { isSunum, onboardAsGuest, open } from './support/app';

/** Her öğüne aynı tutarı ayırır (test günün saatinden bağımsız olsun) ve isteğe bağlı kaçınılan içerik / sevilen mutfak yazar */
async function setup(page: Page, perMealKurus: number, prefs?: { avoid?: string[]; cuisines?: string[] }) {
  await page.evaluate(
    ({ b, prefs }) => {
      const k = Object.keys(localStorage).find((x) => /^neysek\.(prototype|sunum)\.v1$/.test(x))!;
      const st = JSON.parse(localStorage.getItem(k)!);
      const fix = (meals: { kind: string; planned: number }[]) => {
        for (const m of meals) m.planned = m.kind === 'reserve' ? 0 : b;
        return b * meals.filter((m) => m.kind !== 'reserve').length;
      };
      st.defaultBudget = fix(st.template ?? []) || st.defaultBudget;
      for (const d of Object.keys(st.plans ?? {})) st.plans[d].budget = fix(st.plans[d].meals);
      if (prefs) st.prefs = { ...st.prefs, avoid: prefs.avoid ?? [], cuisines: prefs.cuisines ?? st.prefs.cuisines ?? [] };
      localStorage.setItem(k, JSON.stringify(st));
    },
    { b: perMealKurus, prefs },
  );
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('afisler')).toBeVisible();
}
const section = (page: Page) => page.locator('.hm-sec', { hasText: 'Bütçene uygun öneriler' });
const cards = (page: Page) => page.locator('.hm-rail--dishes [role="listitem"]');
const tl = (s: string) => Number(s.replace(/[^\d,]/g, '').replace(',', '.'));

test('M55 · 480 ₺ öğün bütçesinde öneriler dolu; "ürün bulamadık" yok; farklı restoranlardan, hepsi 480 ₺ ve altı', async ({ page }) => {
  await onboardAsGuest(page);
  await setup(page, 48000);
  await expect(section(page).locator('p')).toContainText('480 ₺');
  await expect(page.getByTestId('oneri-bos')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('ürün bulamadık');
  await expect(cards(page)).toHaveCount(6);
  const info = await cards(page).evaluateAll((els) => els.map((e) => (e as HTMLElement).innerText.replace(/\s+/g, ' ')));
  for (const t of info) {
    const price = tl(/(≈\s?)?[\d.]+(,\d+)?\s?₺/.exec(t)![0]);
    expect(price, t).toBeLessThanOrEqual(480);
    expect(price, t).toBeGreaterThan(0);
  }
  // Tek restorandan ya da tek türden oluşmaz; yan ürün/içecek ana öğün gibi sunulmaz
  const venues = await cards(page).evaluateAll((els) => els.map((e) => e.querySelector('.dcard__venue span')?.textContent ?? ''));
  expect(new Set(venues).size).toBeGreaterThanOrEqual(4);
  for (const t of info) expect(t).not.toMatch(/^(Ayran|Su |Coca-Cola|Ketçap|Patates Kızartması|Türk Kahvesi|Çay)\b/);
});

test('M55 · tutarlılık: öneri başlığı = Keşfet "Bütçeme uygun" sınırı; Whopper® Menü (465 ₺) listede', async ({ page }, info) => {
  test.skip(isSunum(info), 'doğrulanmış 465 ₺ fiyatı normal modda');
  await onboardAsGuest(page);
  await setup(page, 48000);
  // M57.1: afiş günlük bütçeyi gösterir (3 öğün × 480 = 1.440)
  await expect(page.getByTestId('afis-tutar')).toHaveText('1.440₺');
  await expect(section(page).locator('p')).toContainText('480 ₺');
  await section(page).getByRole('button', { name: 'Tümü' }).click();
  await expect(page).toHaveURL(/#\/discover\?tab=dishes&f=budget/);
  await expect(page.locator('.filter-note').first()).toContainText('480 ₺');
  // Bütçeye uygun listede Whopper® Menü var ve "uygun" olarak işaretli; 481 ₺ ve üstü ürün yok
  const whopper = page.locator('.dish-card, [role="listitem"], article', { hasText: 'Whopper® Menü' }).first();
  await whopper.scrollIntoViewIfNeeded();
  await expect(whopper).toContainText('465 ₺');
  const prices = await page.locator('.app-main').evaluate((el) => [...el.innerText.matchAll(/(?:≈\s?)?([\d.]+)(?:,\d+)?\s?₺/g)].map((m) => Number(m[1].replace(/\./g, ''))));
  expect(prices.length).toBeGreaterThan(30);
  // Sayfadaki süzgeç notu (480) dışındaki bütün ürün fiyatları 480 ve altıdır
  expect(Math.max(...prices)).toBeLessThanOrEqual(480);
  expect(Math.min(...prices)).toBeLessThanOrEqual(120); // ucuz yemekler de listede (gizli alt sınır yok)
  // Yemek detayı ve restoran menüsü aynı sınırı kullanır
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  const row = page.locator('.mi2', { hasText: 'Whopper® Menü' }).first();
  await expect(row).toBeVisible();
  await expect(page.locator('.mi2', { hasText: 'Double Whopper® Menü' }).first()).toContainText('655 ₺');
});

test('M55 → M57 · kaçınılan içerik seçiliyken sonuç BÜTÇE sorunu gibi gösterilmez; doğrulanmamış yemekler ayrı alanda görünür', async ({ page }, info) => {
  test.skip(isSunum(info), 'gerçek katalog içerikleri normal modda');
  await onboardAsGuest(page);
  await setup(page, 48000, { avoid: ['gluten'] });
  await expect(page.getByTestId('inceleme-alani')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('ürün bulamadık');
  await expect(page.locator('body')).not.toContainText(/480 ₺ ve altında yemek yok/);
  await expect(page.getByTestId('oneri-bos')).toHaveCount(0);
});

test('M55 · bütçe gerçekten yetmiyorsa bütçe mesajı; menülere ulaşılamıyorsa "Yeniden dene" (bütçe mesajı değil)', async ({ page, context }, info) => {
  await onboardAsGuest(page);
  await setup(page, 1000); // 10 ₺: hiçbir ana yemek sığmaz
  const empty = page.getByTestId('oneri-bos');
  await expect(empty).toHaveAttribute('data-neden', 'budget');
  await expect(empty).toContainText('10 ₺ ve altında yemek yok');
  test.skip(isSunum(info), 'sunum derlemesi sunucusuzdur: katalog cihazdadır');
  // Katalog isteği başarısız: veri sorunu bütçe yetersizliği gibi gösterilmez
  await context.route('**/api/catalog', (r) => r.abort());
  await setup(page, 48000);
  await expect(empty).toBeVisible();
  await expect(empty).toHaveAttribute('data-neden', 'veri');
  await expect(empty).toContainText('ulaşılamıyor');
  await expect(empty).not.toContainText('₺');
  await context.unroute('**/api/catalog');
  await page.getByTestId('oneri-yeniden').click();
  await expect(cards(page).first()).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('oneri-bos')).toHaveCount(0);
});

test('M55 · kişisel tercihler sıralamayı değiştirir: iki farklı profil aynı bütçede farklı öneriler görür', async ({ page }) => {
  await onboardAsGuest(page);
  await setup(page, 48000, { cuisines: ['fastfood', 'chicken'] });
  await expect(cards(page)).toHaveCount(6);
  const a = await cards(page).evaluateAll((els) => els.map((e) => e.querySelector('h3, b, strong')?.textContent ?? ''));
  await setup(page, 48000, { cuisines: ['homestyle', 'soup', 'vegetarian'] });
  await expect(cards(page)).toHaveCount(6);
  const b = await cards(page).evaluateAll((els) => els.map((e) => e.querySelector('h3, b, strong')?.textContent ?? ''));
  expect(a).not.toEqual(b);
  expect(a.filter((n) => /tavuk|chicken|burger|king/i.test(n)).length, a.join(' | ')).toBeGreaterThanOrEqual(3);
  expect(b.filter((n) => /tavuk|chicken|whopper|kebap|döner/i.test(n)).length, b.join(' | ')).toBe(0);
});
