// Ekran görüntüsü karşılaştırması (görsel regresyon). Temel görüntüler e2e/visual.spec.ts-snapshots/ altındadır.
// Onaylı giriş ekranı birebir korunmalı; ana sayfa ve asistanın üst kısmı izlenir. Tarih gibi değişen alanlar maskelenir.
import { expect, test } from '@playwright/test';
import { onboardAsGuest, open } from './support/app';

test('giriş ekranı (onaylı tasarım)', async ({ page }) => {
  await page.goto('./#/welcome');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);
  await expect(page).toHaveScreenshot('giris.png');
});

test('ana sayfa üst bölüm', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/home');
  await page.waitForTimeout(800);
  // M33: karşılaştırmadan önce görünür alandaki görsellerin gerçekten tamamlandığı beklenir (zamana bağlı sapmayı önler)
  await page.waitForFunction(() => !!document.querySelector('.app-main.is-gated') && [...document.querySelectorAll<HTMLImageElement>('.app-main img')].every((i) => i.complete || i.getBoundingClientRect().top > innerHeight));
  await expect(page).toHaveScreenshot('ana-sayfa.png', { mask: [page.locator('.hm-greet__date')] });
});

test('yemek asistanı', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/assistant');
  // M31: maskot zamana bağlı durum değiştirir (ilk 2,6 sn selam, sonra bekleme); karşılaştırma kararlı olsun diye maskelenir
  await expect(page).toHaveScreenshot('asistan.png', { mask: [page.getByTestId('asistan-maskot')] });
});
