// M48 · İçerik, alerjen ve kalori: zincirlerde markanın yayımladığı kalori (işaretsiz), diğerlerinde "≈" ile yaklaşık bilgi.
// Tahmin hiçbir yerde "alerjen yok" demez; resmî olmayan alerjen listesi "Olası alerjen" diye yazılır.
import { expect, test } from '@playwright/test';
import { onboardAsGuest, open } from './support/app';

const row = (page: import('@playwright/test').Page, name: string | RegExp) => page.locator('.mi2').filter({ has: page.getByRole('heading', { name, exact: typeof name === 'string' }) }).first();

test('M48 · Burger King menüsünde resmî kalori işaretsiz, alerjen "olası" olarak görünür', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  const r = row(page, 'Whopper®');
  await expect(r).toBeVisible();
  const kcal = r.getByTestId('menu-kalori');
  await expect(kcal).toHaveText('765 kcal');
  await expect(kcal).toHaveAttribute('data-official', '1');
  await expect(r.locator('.mi2__allergen')).toContainText('Olası alerjen: ');
  await expect(page.locator('.mi2__allergen', { hasText: /alerjen (içermez|yok$)/i })).toHaveCount(0);
});

test('M48 · yerel işletmede kalori "≈" ile aralık olarak yazılır', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-palas-kahve');
  const r = row(page, 'Latte');
  await expect(r).toBeVisible();
  await expect(r.getByTestId('menu-kalori')).toHaveText(/^≈ \d+–\d+ kcal$/);
  await expect(r.getByTestId('menu-kalori')).toHaveAttribute('data-official', '0');
  await expect(r.locator('.mi2__allergen')).toHaveText(/Olası alerjen: süt/);
});

test('M48 · yemek detayında kalori, içerik ve alerjen satırları; taşma yok', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  const id = await row(page, 'Whopper® Menü').getAttribute('data-item');
  await open(page, '#/dish/' + encodeURIComponent(id!));
  await expect(page.getByTestId('yemek-detay')).toBeVisible();
  await expect(page.getByTestId('yemek-kalori')).toContainText('1279 kcal');
  await expect(page.getByTestId('yemek-kalori')).toHaveAttribute('data-official', '1');
  await expect(page.getByTestId('yemek-icerik')).toContainText('Tipik içerik');
  await expect(page.getByTestId('yemek-alerjen-liste')).toContainText('Olası alerjen');
  await expect(page.getByTestId('yemek-besin-notu')).toContainText('≈ yaklaşık bilgidir');
  await expect(page.getByTestId('yemek-alerjen')).not.toContainText(/alerjen (yok|içermez)|güvenli/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('M48 · tanınmayan üründe kalori uydurulmaz', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-liman-avm-pasaport-pizza');
  const r = row(page, 'Fenomen Menü');
  await expect(r).toBeVisible();
  await expect(r.getByTestId('menu-kalori')).toHaveCount(0);
});
