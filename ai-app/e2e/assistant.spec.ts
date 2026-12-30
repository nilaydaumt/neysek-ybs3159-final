// Yemek Asistanı yerleşimi: yazma alanı alt menünün hemen üstünde, sohbet kendi içinde kayar, gönderme çalışır.
import { expect, test } from '@playwright/test';
import { onboardAsGuest, open } from './support/app';

test('yazma alanı yerinde, mesaj gönderilir ve sohbet son mesaja kayar', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/assistant');
  const geo = () =>
    page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const sc = document.querySelector('.assistant__scroll')!;
      return { composerBottom: r('.composer').bottom, navTop: r('.bottom-nav').top, promptTop: r('.prompt-row').top, scrollBottom: r('.assistant__scroll').bottom, st: sc.scrollTop, sh: sc.scrollHeight, ch: sc.clientHeight };
    });
  let g = await geo();
  expect(Math.abs(g.composerBottom - g.navTop)).toBeLessThanOrEqual(2);
  expect(g.promptTop).toBeGreaterThanOrEqual(g.scrollBottom - 1);
  await page.locator('.composer__bar input').fill('120 TL ile akşam ne yiyebilirim?');
  await page.keyboard.press('Enter');
  await expect(page.locator('.bubble--user')).toHaveCount(1);
  await page.waitForTimeout(1500);
  g = await geo();
  if (g.sh > g.ch) expect(Math.abs(g.st + g.ch - g.sh)).toBeLessThan(8);
  const pageScroll = await page.evaluate(() => {
    const s = document.getElementById('app-scroll');
    return s ? s.scrollHeight - s.clientHeight : document.documentElement.scrollHeight - document.documentElement.clientHeight;
  });
  expect(pageScroll, 'çift kaydırma').toBeLessThanOrEqual(1);
});
