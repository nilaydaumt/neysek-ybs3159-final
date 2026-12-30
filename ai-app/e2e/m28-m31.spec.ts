// M30 (Keşfet sadeleştirme) ve M31 (asistan maskotu, sohbet düzeni) tarayıcı denetimleri.
import { expect, test } from '@playwright/test';
import { layoutMetrics, onboardAsGuest, open } from './support/app';

test('M30 · Keşfet: uzun açıklama satırları yok, kartlar yukarıda, işletmelere erişilir', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/discover');
  await expect(page.locator('.rcard').first()).toBeVisible();
  await expect(page.getByText(/Fotoğraflar temsilidir; işletmelerin kendi fotoğrafları değildir/)).toHaveCount(0);
  await expect(page.getByText(/doğrulanmış işletme ·/)).toHaveCount(0);
  await expect(page.getByText(/yakından uzağa · mesafeler kuş uçuşu/)).toHaveCount(0);
  // Ekran okuyucu özeti korunur; filtreler yerinde
  await expect(page.getByTestId('kesfet-siralama-ozeti')).toHaveCount(1);
  await expect(page.locator('.dx-chip')).toHaveCount(4);
  expect(await page.locator('.rcard').count()).toBeGreaterThanOrEqual(10);
  // İlk kart, filtre şeridinin hemen altında başlar (aradaki açıklama boşluğu kalktı)
  const gap = await page.evaluate(() => document.querySelector('.rcard')!.getBoundingClientRect().top - document.querySelector('.dx-chips')!.getBoundingClientRect().bottom);
  expect(gap).toBeLessThan(60);
  expect((await layoutMetrics(page)).pageOverflow).toBeLessThanOrEqual(0);
  // Temsili fotoğraf bilgisi restoran detayında görünür kalır
  await page.locator('.rcard').first().click();
  await expect(page.getByTestId('temsili-not')).toBeVisible();
});

test('M31 · asistan maskotu gerçek durumlara bağlı; karşılama kartı sohbet başlayınca küçülür', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/assistant');
  const m = page.getByTestId('asistan-maskot');
  await expect(m).toBeVisible();
  expect(['wave', 'idle']).toContain(await m.getAttribute('data-state'));
  await expect(page.locator('.as-intro--mini')).toHaveCount(0);
  // Kullanıcı yazarken: meraklı
  await page.locator('.composer__bar input').fill('150 TL ile ne yiyebilirim?');
  await expect(m).toHaveAttribute('data-state', 'curious');
  await page.keyboard.press('Enter');
  await expect(page.locator('.bubble--user')).toHaveCount(1);
  // Yanıt gelince: bulunduysa mutlu, bulunamadıysa düşünceli/dikkatli; "düşünüyor" durumunda takılı kalmaz
  await expect.poll(async () => m.getAttribute('data-state'), { timeout: 8000 }).toMatch(/^(happy|thoughtful|careful|error)$/);
  await expect(page.locator('.as-intro--mini')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Yeni sohbet başlat' })).toBeVisible();
  expect((await layoutMetrics(page)).pageOverflow).toBeLessThanOrEqual(0);
  // Yeni sohbet: kart yeniden büyür
  await page.getByRole('button', { name: 'Yeni sohbet başlat' }).click();
  await expect(page.locator('.as-intro--mini')).toHaveCount(0);
  await expect(m).toHaveAttribute('aria-label', /Asistan/);
});
