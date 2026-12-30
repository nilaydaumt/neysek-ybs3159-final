// Ana sayfa etkileşimleri: aynı sayfada anlık arama, temizleme, detaydan geri dönüş, kategori sürükleme.
import { expect, test } from '@playwright/test';
import { isMobile, onboardAsGuest, open } from './support/app';

test.beforeEach(async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/home');
});

test('arama ana sayfada yazılır, sonuç gösterir ve X ile temizlenir', async ({ page }) => {
  const input = page.locator('.hm-search input');
  await input.click();
  await expect(input).toBeFocused();
  await input.pressSequentially('menemen', { delay: 30 });
  await expect(page).toHaveURL(/#\/home\?.*q=menemen/);
  await expect(page.getByText('Ürünler').first()).toBeVisible();
  await expect(page.locator('.hm-budget')).toHaveCount(0);
  await page.locator('.search__clear').click();
  await expect(input).toHaveValue('');
  await expect(page.locator('.hm-budget')).toBeVisible();
});

test('detaydan geri dönünce arama korunur', async ({ page }) => {
  await page.locator('.hm-search input').fill('menemen');
  const first = page.locator('.search-item').first();
  await expect(first).toBeVisible();
  await first.click();
  await expect(page).toHaveURL(/#\/venue\//);
  await page.goBack();
  await expect(page.locator('.hm-search input')).toHaveValue('menemen');
});

test('kategori fareyle sürüklenince seçilmez, tıklanınca seçilir', async ({ page }, info) => {
  test.skip(isMobile(info), 'Fareyle sürükleme yalnız masaüstü projesinde');
  const rail = page.locator('.hm-kinds');
  await expect(rail).toHaveCSS('cursor', 'grab');
  const tile = await page.locator('.hm-kind').nth(2).boundingBox();
  if (!tile) throw new Error('kategori kutusu bulunamadı');
  await page.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2);
  await page.mouse.down();
  await page.mouse.move(tile.x + tile.width / 2 - 160, tile.y + tile.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => rail.evaluate((e) => e.scrollLeft)).toBeGreaterThan(40);
  await expect(page.locator('.hm-kind.is-on span')).toHaveText('Tümü');
  const target = page.locator('.hm-kind').nth(1);
  const label = await target.locator('span').innerText();
  await target.click();
  await expect(page.locator('.hm-kind.is-on span')).toHaveText(label);
});
