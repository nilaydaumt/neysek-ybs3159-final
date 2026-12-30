// Aşama 7.2.4.2 · Kent Lokantası arşivde: Keşfet, arama, detay ve Yemek Asistanı'nda görünmez (normal + sunum).
// Arşiv öncesi plana eklenmiş Kent kalemi bozulmaz: Planım'da görünür, bütçe hesabı aynı kalır.
import { expect, test } from '@playwright/test';
import { onboardAsGuest, open } from './support/app';

const KENT = /Kent Lokantas/i;

test('Keşfet ve arama Kent Lokantası göstermez; diğer işletmeler listelenir', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/discover');
  await expect(page.locator('[data-venue]').first()).toBeVisible();
  await expect(page.locator('[data-venue^="bnd-kent"]')).toHaveCount(0);
  await expect(page.getByText(KENT)).toHaveCount(0);
  await open(page, '#/search?q=kent');
  await page.waitForTimeout(600);
  await expect(page.getByText(KENT)).toHaveCount(0);
  await open(page, '#/search?q=palas');
  await page.reload(); // aynı belgede yalnız hash değişti; arama ekranı yeni sorguyla yüklensin
  await expect(page.getByText(/Palas Kahve/).first()).toBeVisible();
});

test('arşivlenen şubenin detay bağlantısı çökmez: "İşletme bulunamadı"', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-kent-lokantasi-hal');
  await expect(page.getByText('İşletme bulunamadı')).toBeVisible();
});

test('Yemek Asistanı lokanta isteğinde Kent önermez', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/assistant');
  await page.locator('.composer__bar input').fill('Ev yemeği, günün menüsü, lokanta istiyorum');
  await page.keyboard.press('Enter');
  await expect(page.locator('.bubble--user')).toHaveCount(1);
  await page.waitForTimeout(1500);
  await expect(page.getByText(KENT)).toHaveCount(0);
});

test('arşiv öncesi plana eklenmiş Kent kalemi Planım’da kalır; bütçe ana sayfayla tutarlı', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-palas-kahve');
  const btn = page.locator('.mi2').getByRole('button', { name: /planıma ekle/i }).first();
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  const dlg = page.getByRole('dialog', { name: 'Öğün planına ekle' });
  await dlg.getByRole('radio', { name: /Öğle/ }).first().click();
  await dlg.getByRole('button', { name: 'Planıma ekle' }).click();
  await expect(dlg).toBeHidden();
  // Kalemi, arşivden önce eklenmiş bir Kent kaydına dönüştür (anlık görüntü: ad + fiyat kalemde saklı)
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => /^neysek\.(prototype|sunum)\.v1$/.test(x))!;
    const s = JSON.parse(localStorage.getItem(k)!);
    const it = s.mealItems[0];
    Object.assign(it, { venueId: 'bnd-kent-lokantasi-hal', venueName: 'Kent Lokantası (Eski Hal Binası)', dishName: 'Günün Menüsü', dishId: 'bnd-kent-lokantasi-hal__gunun-menusu', price: 9000, addOn: null, fee: null });
    localStorage.setItem(k, JSON.stringify(s));
  });
  await page.goto('./#/plan');
  await page.reload(); // bellekteki durum yerine kayıtlı (arşiv öncesi) durum yüklensin
  const lunch = page.locator('.pl-meal', { hasText: 'Öğle' }).first();
  await expect(lunch).toContainText('Günün Menüsü');
  await expect(lunch).toContainText('Kent Lokantası');
  const tl = (s: string | null) => Number((s ?? '').replace(/[^\d,]/g, '').replace(',', '.'));
  const planned = tl(await page.locator('.pl-budget__stats div', { hasText: 'Planlanan' }).locator('dd').textContent());
  expect(planned).toBe(90);
  await open(page, '#/home');
  const homePlanned = tl(await page.locator('.hm-budget__stats div', { hasText: 'Plandaki yemekler' }).locator('dd').textContent());
  expect(homePlanned).toBe(planned);
});
