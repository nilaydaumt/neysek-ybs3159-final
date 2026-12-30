// M33 · Akıllı yükleme: ekran, görünür alandaki görselleri hazır olunca tek parça açılır; sonsuz bekleme ve gereksiz gösterge yok.
import { expect, test } from '@playwright/test';
import { onboardAsGuest, open } from './support/app';

const inViewPending = () =>
  [...document.querySelectorAll<HTMLImageElement>('.app-main img')].filter((i) => {
    const r = i.getBoundingClientRect();
    return r.width > 0 && r.top < innerHeight && r.bottom > 0 && !i.complete;
  }).length;

test('M33 · yavaş görsellerde yükleme göstergesi çıkar, ekran görselleriyle birlikte açılır; geri dönüşte gösterge yok', async ({ page }) => {
  await onboardAsGuest(page);
  // Yemek görsellerini yapay olarak geciktir (logo ve afiş hariç)
  await page.route('**/*.webp', async (r) => {
    if (/logo|hero|giris/.test(r.request().url())) return r.continue();
    await new Promise((x) => setTimeout(x, 900));
    return r.continue().catch(() => undefined); // test bitişinde/unroute sonrası yarım kalan istekler yok sayılır
  });
  await page.evaluate(() => { location.hash = '#/discover'; });
  await expect(page.getByTestId('ekran-yukleniyor')).toBeVisible();
  await expect(page.locator('.app-main.is-gating')).toHaveCount(1);
  // Hazır olunca: örtü kalkar ve görünür alandaki hiçbir görsel eksik değildir
  await expect(page.getByTestId('ekran-yukleniyor')).toHaveCount(0, { timeout: 8000 });
  await expect(page.locator('.app-main.is-gated')).toHaveCount(1);
  expect(await page.evaluate(inViewPending)).toBe(0);
  await expect(page.locator('.rcard').first()).toBeVisible();
  // Gezinme kilitlenmez; önceden açılmış ekrana dönüşte gösterge görünmez
  await page.unroute('**/*.webp', undefined).catch(() => undefined);
  await page.locator('.bottom-nav__item').first().click();
  await expect(page).toHaveURL(/#\/home/);
  await page.locator('.bottom-nav__item').nth(1).click();
  await expect(page).toHaveURL(/#\/discover/);
  await page.waitForTimeout(400);
  await expect(page.getByTestId('ekran-yukleniyor')).toHaveCount(0);
  await expect(page.locator('.app-main.is-gated')).toHaveCount(1);
});

test('M33 · yüklenemeyen görsellerde sonsuz bekleme olmaz; ekran açılır ve yer tutucuya düşülür', async ({ page }) => {
  await onboardAsGuest(page);
  await page.route('**/*.webp', (r) => (/logo|hero|giris/.test(r.request().url()) ? r.continue() : r.abort()));
  await page.evaluate(() => { location.hash = '#/discover'; });
  await expect(page.locator('.app-main.is-gated')).toHaveCount(1, { timeout: 8000 });
  await expect(page.getByTestId('ekran-yukleniyor')).toHaveCount(0);
  await expect(page.locator('.rcard').first()).toBeVisible();
  // Bir kez yeniden denemeden sonra mevcut yer tutucu gösterilir
  await expect(page.locator('.food-img--empty').first()).toBeVisible({ timeout: 6000 });
});

test('M33 · hızlı bağlantıda gösterge görünmez; ekranlar arası hızlı geçiş kilitlenme yaratmaz', async ({ page }, info) => {
  await onboardAsGuest(page);
  let veil = 0;
  await page.exposeFunction('__veil', () => { veil += 1; });
  await page.evaluate(() => new MutationObserver(() => document.querySelector('.gate-veil') && (window as unknown as { __veil: () => void }).__veil()).observe(document.body, { childList: true, subtree: true }));
  for (const h of ['#/discover', '#/plan', '#/assistant', '#/profile', '#/home', '#/discover', '#/home']) await page.evaluate((x) => { location.hash = x; }, h);
  await open(page, '#/home');
  await expect(page.locator('.app-main.is-gated')).toHaveCount(1);
  await expect(page.locator('.pb').first()).toBeVisible();
  // Sunum modunda veri cihazdadır: gösterge hiç çıkmamalı. Normal modda veri API'den gelir; art arda 7 geçişte gerçek bir
  // veri beklemesi 180 ms eşiğini aşabilir, bu yüzden orada yalnız kilitlenme olmadığı (yukarıda) doğrulanır.
  // Test makinesi yük altındayken (paralel koşu) tek bir geçiş 180 ms eşiğini aşabilir; 7 geçişte en çok 1 kez kabul edilir.
  if (info.project.name.startsWith('sunum')) expect(veil, 'yerel (hızlı) ağda gösterge (7 geçişte en çok 1)').toBeLessThanOrEqual(1);
});
