// Aşama 7.2.4.1 · Planım: plana ekleme, bildirim, harcamaya dönüştürme, yeniden planlama, tutarlılık.
// Canlı veritabanı yok: normal mod sahte yerel API'ye, sunum modu yerel veriye bağlıdır.
import { expect, test, type Page } from '@playwright/test';
import { isMobile, layoutMetrics, onboardAsGuest, open } from './support/app';

const VENUE = '#/venue/bnd-palas-kahve';

/** Menüden n. ürünü verilen öğüne ekler; bildirimi döndürür */
async function addFromMenu(page: Page, nth: number, meal: string) {
  if (!page.url().includes('bnd-palas-kahve')) await open(page, VENUE);
  const btn = page.locator('.mi2').getByRole('button', { name: /planıma ekle/i }).nth(nth);
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  const dlg = page.getByRole('dialog', { name: 'Öğün planına ekle' });
  await dlg.getByRole('radio', { name: new RegExp(meal) }).first().click();
  await dlg.getByRole('button', { name: 'Planıma ekle' }).click();
  await expect(dlg).toBeHidden();
  return page.locator('.toast--rich');
}
const tl = (s: string | null) => Number((s ?? '').replace(/[^\d,−-]/g, '').replace(',', '.').replace('−', '-'));
const stat = (page: Page, label: string) => page.locator('.pl-budget__stats div', { hasText: label }).locator('dd');

test('menüden kahvaltıya ekleme: başarı bildirimi, "Sepeti gör" sepeti açar (M53), ürün doğru öğünde, gerçek harcama değişmez', async ({ page }) => {
  await onboardAsGuest(page);
  const toast = await addFromMenu(page, 0, 'Kahvaltı');
  // M53: kompakt bildirim — ürün adı + kısa mesaj; bugüne eklenen üründe "Sepeti gör" M49 sepetini açar
  await expect(toast.locator('.toast__body b')).toHaveText('Türk Kahvesi');
  await expect(toast).toContainText('Kahvaltı planına eklendi');
  await expect(toast.getByRole('button', { name: 'Planı gör' })).toHaveCount(0);
  await toast.getByRole('button', { name: 'Sepeti gör' }).click();
  const cart = page.getByRole('dialog', { name: 'Sepetim' });
  await expect(cart).toBeVisible();
  await expect(cart).toContainText('Türk Kahvesi');
  await page.keyboard.press('Escape');
  await expect(cart).toBeHidden();
  await open(page, '#/plan');
  const card = page.locator('.pl-meal', { hasText: 'Kahvaltı' }).first();
  await expect(card).toContainText('Kahvaltı');
  await expect(card).toContainText('Türk Kahvesi');
  await expect(card).toContainText('Planlandı');
  await expect(stat(page, 'Gerçek harcama')).toHaveText(/^0\s?₺$/);
  expect(tl(await stat(page, 'Planlanan').textContent())).toBeGreaterThan(0);
});

test('öğle ve akşama birden fazla ürün; çift dokunmada tek kayıt; ana sayfa ile Planım rakamları aynı', async ({ page }) => {
  await onboardAsGuest(page);
  await addFromMenu(page, 0, 'Öğle');
  await addFromMenu(page, 1, 'Öğle');
  await addFromMenu(page, 2, 'Akşam');
  // Çift dokunma: aynı pencerede iki hızlı tıklama tek kayıt oluşturur
  const btn = page.locator('.mi2').getByRole('button', { name: /planıma ekle/i }).nth(3);
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  const dlg = page.getByRole('dialog', { name: 'Öğün planına ekle' });
  await dlg.getByRole('radio', { name: /Akşam/ }).first().click();
  await dlg.getByRole('button', { name: 'Planıma ekle' }).dblclick();
  await open(page, '#/plan');
  const lunch = page.locator('.pl-meal', { hasText: 'Öğle' }).first();
  await expect(lunch).toContainText('2 yemek planlandı');
  await expect(page.locator('.pl-meal', { hasText: 'Akşam' }).first()).toContainText('2 yemek planlandı');
  const planned = tl(await stat(page, 'Planlanan').textContent());
  const remainingPlan = tl(await page.locator('.pl-budget__value').textContent());
  await open(page, '#/home');
  const homePlanned = tl(await page.locator('.hm-budget__stats div', { hasText: 'Plandaki yemekler' }).locator('dd').textContent());
  const homeRemaining = tl(await page.locator('.hm-budget__value').textContent());
  expect(homePlanned).toBe(planned);
  expect(homeRemaining).toBe(remainingPlan);
});

test('planlanan yemek harcamaya dönüşür (farklı gerçek fiyat), iki kez kaydedilmez, düzenlenir ve silinir', async ({ page }) => {
  await onboardAsGuest(page);
  await addFromMenu(page, 0, 'Öğle');
  await open(page, '#/plan');
  await page.getByRole('button', { name: 'Harcamayı kaydet' }).first().click();
  const sheet = page.getByRole('dialog', { name: 'Harcamayı kaydet' });
  await expect(sheet).toContainText('Planlanan fiyat');
  await expect(sheet).toContainText('Türk Kahvesi');
  await page.locator('#exp-amount').fill('155');
  await sheet.getByRole('button', { name: 'Harcamayı kaydet' }).dblclick();
  // Harcama sonrası yeniden planlama önerisi açılabilir; mevcut plan korunur
  const keep = page.getByRole('button', { name: /Mevcut planımı koru|Tamam/ });
  if (await keep.isVisible().catch(() => false)) await keep.click();
  await open(page, '#/plan');
  await expect(stat(page, 'Gerçek harcama')).toHaveText(/^155\s?₺$/);
  await expect(stat(page, 'Planlanan')).toHaveText(/^0\s?₺$/);
  await expect(page.locator('.pl-meal', { hasText: 'Öğle' }).first()).toContainText('Harcama kaydedildi');
  await expect(page.getByRole('button', { name: 'Harcamayı kaydet' })).toHaveCount(0);
  await expect(page.locator('.list-card .exp-row')).toHaveCount(1);
  // Düzenle: tutar değişir
  await page.getByRole('button', { name: 'Harcamayı düzenle' }).first().click();
  await page.locator('#exp-amount').fill('160');
  await page.getByRole('dialog', { name: 'Harcamayı düzenle' }).getByRole('button', { name: 'Güncelle' }).click();
  const keep2 = page.getByRole('button', { name: /Mevcut planımı koru|Tamam/ });
  if (await keep2.isVisible().catch(() => false)) await keep2.click();
  await expect(stat(page, 'Gerçek harcama')).toHaveText(/^160\s?₺$/);
  // Harcama geçmişinde ürün, restoran ve öğün görünür
  await open(page, '#/library?tab=history');
  await expect(page.locator('.history-day')).toContainText('Türk Kahvesi');
  await expect(page.locator('.history-day')).toContainText('Palas Kahve');
  await expect(page.locator('.history-day')).toContainText('Öğle');
  // Sil: kalem tekrar planlandı olur, bütçe geri gelir
  await page.getByRole('button', { name: 'Harcamayı sil' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sil' }).click();
  await open(page, '#/plan');
  await expect(stat(page, 'Gerçek harcama')).toHaveText(/^0\s?₺$/);
  await expect(page.locator('.pl-meal', { hasText: 'Öğle' }).first()).toContainText('1 yemek planlandı');
});

test('başka öğüne taşıma, kaldırma ve geri al; kayıtlar yeniden açılışta korunur', async ({ page }) => {
  await onboardAsGuest(page);
  const toast = await addFromMenu(page, 0, 'Öğle');
  await toast.getByRole('button', { name: 'Geri al' }).click();
  await addFromMenu(page, 1, 'Öğle');
  await open(page, '#/plan');
  await expect(page.locator('.pl-item')).toHaveCount(1);
  await page.locator('.pl-item__more').first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Akşam/ }).click();
  await expect(page.locator('.pl-meal', { hasText: 'Akşam' }).first()).toContainText('1 yemek planlandı');
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.pl-meal', { hasText: 'Akşam' }).first()).toContainText('Duble Türk Kahvesi');
  await page.locator('.pl-item__more').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Plandan kaldır' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Kaldır' }).click();
  await expect(page.locator('.pl-item')).toHaveCount(0);
  await expect(stat(page, 'Planlanan')).toHaveText(/^0\s?₺$/);
});

test('bütçe aşımı ve kullanıcı onayıyla kalan bütçeyi planlama; plan yemekleri silinmez', async ({ page }) => {
  await onboardAsGuest(page);
  await addFromMenu(page, 1, 'Akşam');
  await open(page, '#/plan');
  // 300 ₺ bütçede kahvaltıya 250 ₺ harcama
  await page.locator('.list-card, .pl-empty-note').first().waitFor();
  await page.getByRole('button', { name: 'Harcama ekle' }).last().click();
  await page.locator('#exp-amount').fill('250');
  await page.getByRole('dialog').getByRole('radio', { name: /Kahvaltı/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Kaydet' }).click();
  const keep = page.getByRole('button', { name: 'Mevcut planımı koru' });
  await expect(keep).toBeVisible();
  await keep.click();
  await expect(page.locator('.pl-budget__value')).toHaveText(/^50\s?₺$/);
  await expect(page.locator('.pl-alert')).toContainText('50 ₺ kaldı');
  await page.getByRole('button', { name: 'Kalan bütçemi planla' }).click();
  const dlg = page.getByRole('dialog', { name: 'Kalan bütçemi planla' });
  await expect(dlg).toContainText('Öneri yalnız onaylarsan uygulanır');
  await dlg.getByRole('button', { name: 'Öneriyi uygula' }).click();
  await expect(page.getByRole('button', { name: 'Kalan bütçemi planla' })).toHaveCount(0);
  // Planlanan yemek yerinde; plan kalan bütçeyi aşıyorsa açıkça söylenir
  await expect(page.locator('.pl-meal', { hasText: 'Akşam' }).first()).toContainText('Duble Türk Kahvesi');
  await expect(page.locator('.pl-budget__after')).toContainText('Plan kalan bütçeyi aşıyor');
  // Gerçek harcama bütçeyi aşarsa
  await page.getByRole('button', { name: 'Harcama ekle' }).last().click();
  await page.locator('#exp-amount').fill('80');
  await page.getByRole('dialog').getByRole('button', { name: 'Kaydet' }).click();
  const k2 = page.getByRole('button', { name: /Mevcut planımı koru|Tamam/ });
  if (await k2.isVisible().catch(() => false)) await k2.click();
  await expect(page.locator('.pl-budget__label')).toHaveText('Bütçeni aştın');
  await expect(page.locator('.pl-budget__value')).toHaveText(/^−30\s?₺$/);
});

test('ağ bağlantısı kesilse de misafirin planı cihazda kaydedilir; bildirim yalnız kayıttan sonra', async ({ page, context }) => {
  await onboardAsGuest(page);
  await open(page, VENUE);
  await page.locator('.mi2').getByRole('button', { name: /planıma ekle/i }).first().waitFor();
  await context.route('**/api/**', (r) => r.abort());
  const toast = await addFromMenu(page, 0, 'Kahvaltı');
  await expect(toast).toContainText('planına eklendi');
  await context.unroute('**/api/**');
  await open(page, '#/plan');
  await expect(page.locator('.pl-meal', { hasText: 'Kahvaltı' }).first()).toContainText('Türk Kahvesi');
});

test('Planım uzun içerikle 320–430 px ve masaüstünde taşmıyor', async ({ page }, info) => {
  await onboardAsGuest(page);
  await addFromMenu(page, 2, 'Öğle');
  await addFromMenu(page, 3, 'Öğle');
  const widths = isMobile(info) ? [320, 360, 375, 390, 414, 430] : [0];
  for (const w of widths) {
    if (w) await page.setViewportSize({ width: w, height: 800 });
    await open(page, '#/plan');
    const m = await layoutMetrics(page);
    expect(m.pageOverflow, `${w} px yatay taşma`).toBeLessThanOrEqual(0);
    expect(m.overflowing, `${w} px taşan öğe`).toEqual([]);
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.pl-item__name, .pl-item__venue, .pl-meal__title b')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
    );
    expect(clipped, `${w} px kesilen ad`).toEqual([]);
  }
});

test('Yemek Asistanı önerisinden plana ekleme aynı pencere ve bildirimle çalışır', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/assistant');
  await page.locator('.composer__bar input').fill('250 TL bütçem var, ne yiyebilirim?');
  await page.keyboard.press('Enter');
  const add = page.locator('.assistant').getByRole('button', { name: /Planıma ekle/ }).first();
  await expect(add).toBeVisible({ timeout: 10_000 });
  await add.click();
  const dlg = page.getByRole('dialog', { name: 'Öğün planına ekle' });
  await expect(dlg).toBeVisible();
  await dlg.getByRole('button', { name: 'Planıma ekle' }).click();
  await expect(page.locator('.toast--rich')).toContainText('planına eklendi');
  await open(page, '#/plan');
  await expect(page.locator('.pl-tag--plan')).toHaveCount(1);
  await expect(stat(page, 'Gerçek harcama')).toHaveText(/^0\s?₺$/);
});
