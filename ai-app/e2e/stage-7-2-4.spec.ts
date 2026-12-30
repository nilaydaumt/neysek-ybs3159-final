// Aşama 7.2.4: kategori kartları, hesap ekranlarına erişim, öğün planına ekleme penceresi.
import { expect, test } from '@playwright/test';
import { isMobile, isSunum, onboardAsGuest, open } from './support/app';

test('kategori kartları eşit boyutta ve adlar kesilmiyor', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/home');
  await page.waitForSelector('.hm-kind span');
  const m = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.hm-kind')].map((k) => {
      const s = k.querySelector('span')!;
      const icon = k.querySelector('svg')!.getBoundingClientRect();
      const r = k.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), iconTop: Math.round(icon.top - r.top), clipped: s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1, text: s.textContent };
    }),
  );
  expect(m.length).toBeGreaterThan(3);
  expect(new Set(m.map((x) => `${x.w}x${x.h}`)).size, 'tüm kartlar aynı boyutta').toBe(1);
  expect(new Set(m.map((x) => x.iconTop)).size, 'ikonlar aynı hizada').toBe(1);
  expect(m.filter((x) => x.clipped).map((x) => x.text), 'kesilen kategori adı').toEqual([]);
});

test('misafir profilden giriş ve kayıt ekranlarına ulaşır; sunumda hesap işlemi kapalı', async ({ page }, info) => {
  await onboardAsGuest(page);
  await open(page, '#/profile');
  if (isSunum(info)) {
    await expect(page.locator('.profile-head__actions')).toHaveCount(0);
    return;
  }
  await page.locator('.profile-head__actions').getByRole('button', { name: 'Kayıt ol' }).click();
  await expect(page).toHaveURL(/#\/auth\?mode=register/);
  await expect(page.getByRole('tab', { name: 'Kayıt ol' })).toHaveAttribute('aria-selected', 'true');
  // Kullanım Koşulları önceden işaretli değil; KVKK aydınlatması onay kutusu değil
  await expect(page.locator('.auth__check input[type=checkbox]')).not.toBeChecked();
  await expect(page.locator('.auth__kvkk input')).toHaveCount(0);
  // Belge pencerede açılır, form kaybolmaz
  await page.getByLabel('Adın').fill('Elif');
  await page.getByRole('button', { name: 'KVKK Aydınlatma Metni' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByTestId('sheet-back').click(); // M14: yasal metin penceresinde Kapat yerine sol üstte Geri tuşu
  await expect(page.getByLabel('Adın')).toHaveValue('Elif');
  // Şifre göster/gizle ve kompakt kurallar
  await page.getByLabel('Şifre', { exact: true }).fill('abc12345');
  await expect(page.locator('.pw-rules li.is-ok')).toHaveCount(2);
  await page.getByRole('button', { name: 'Şifreyi göster' }).first().click();
  await expect(page.getByLabel('Şifre', { exact: true })).toHaveAttribute('type', 'text');
  // Giriş yap ↔ Kayıt ol geçişi ve şifre sıfırlamaya erişim
  await page.getByRole('tab', { name: 'Giriş yap' }).click();
  await page.getByRole('button', { name: 'Şifremi unuttum' }).click();
  await expect(page).toHaveURL(/#\/auth\/forgot/);
  await expect(page.getByRole('heading', { name: 'Şifremi unuttum' })).toBeVisible();
});

test('öğün planına ekleme: ikonlu kartlar, bütçe güncellemesi varsayılan kapalı, harcama oluşmaz', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-palas-kahve');
  const add = page.locator('.mi2').getByRole('button', { name: /planıma ekle/i }).first();
  await add.scrollIntoViewIfNeeded();
  await add.click();
  const dlg = page.getByRole('dialog', { name: 'Öğün planına ekle' });
  await expect(dlg).toBeVisible();
  const cards = dlg.locator('.meal-cards').first().getByRole('radio');
  await expect(cards).toHaveCount(3);
  // Kahvaltı, Öğle ve Akşam aynı satırda, eşit genişlikte
  const boxes = await cards.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ top: Math.round(r.top), w: Math.round(r.width) })));
  // seçili kart 1 px yukarı kalkar (dokunma geri bildirimi); aynı satır sayılır
  expect(Math.max(...boxes.map((b) => b.top)) - Math.min(...boxes.map((b) => b.top))).toBeLessThanOrEqual(2);
  expect(Math.max(...boxes.map((b) => b.w)) - Math.min(...boxes.map((b) => b.w))).toBeLessThanOrEqual(1);
  await cards.nth(1).click();
  await expect(cards.nth(1)).toHaveAttribute('aria-checked', 'true');
  const sw = dlg.getByRole('switch');
  await expect(sw).not.toBeChecked();
  await dlg.getByRole('button', { name: 'Planıma ekle' }).click();
  await expect(dlg).toBeHidden();
  // Plandaki yemek harcama sayılmaz
  await open(page, '#/profile');
  await expect(page.getByText('0 kayıt')).toBeVisible();
  await expect(page.getByText(/1 planlanan yemek/)).toBeVisible();
});

test('pencere açıkken ekran değişirse kapanır', async ({ page }, info) => {
  test.skip(!isMobile(info), 'mobilde yeterli');
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-palas-kahve');
  const add = page.locator('.mi2').getByRole('button', { name: /planıma ekle/i }).first();
  await add.scrollIntoViewIfNeeded();
  await add.click();
  await expect(page.getByRole('dialog', { name: 'Öğün planına ekle' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog', { name: 'Öğün planına ekle' })).toHaveCount(0);
});
