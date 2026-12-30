// Aşama 7.2.6 · Favoriler, geri navigasyon, pencereler ve filtreler.
// Canlı veritabanı yok: normal mod sahte yerel API'ye (misafir kullanıcı), sunum modu yerel veriye bağlıdır.
// Gerçek hesapla (Supabase) favori eşitlemesi burada sınanmaz; bkz. docs/PROJE_DURUMU.md "doğrulanamayanlar".
import { expect, test, type Page } from '@playwright/test';
import { isSunum, onboardAsGuest, open } from './support/app';

const scrollTop = (page: Page) => page.evaluate(() => Math.max(document.getElementById('app-scroll')?.scrollTop ?? 0, window.scrollY));
const favKey = (page: Page) => page.evaluate(() => Object.keys(localStorage).filter((k) => /^neysek\.(prototype|sunum)\.v1$/.test(k)));
const stored = (page: Page) =>
  page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => /^neysek\.(prototype|sunum)\.v1$/.test(x))!;
    return JSON.parse(localStorage.getItem(k)!).favorites as { restaurants: string[]; dishes: string[] };
  });

test('menüsü olmayan gerçek restoran favoriye eklenir, Favorilerim’de görünür, yeniden açılınca korunur, çıkarınca her yerden kalkar', async ({ page }, info) => {
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-kurtulus-pide');
  const heart = page.locator('.detail__hero-bar .fav-btn');
  await expect(heart).toHaveAttribute('aria-pressed', 'false');
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.toast')).toContainText('Favorilere eklendi');
  expect((await stored(page)).restaurants).toEqual(['bnd-kurtulus-pide']);
  // Normal ve sunum verisi ayrı anahtarlarda
  expect(await favKey(page)).toEqual([isSunum(info) ? 'neysek.sunum.v1' : 'neysek.prototype.v1']);

  await open(page, '#/library?tab=fav');
  await expect(page.getByRole('heading', { name: 'Favorilerim' })).toBeVisible();
  const card = page.locator('.fav-venues [data-venue="bnd-kurtulus-pide"]');
  await expect(card).toBeVisible();
  await expect(page.getByRole('tab', { name: /Restoranlar 1/ })).toHaveAttribute('aria-selected', 'true');

  // Uygulama kapatılıp açılır (sayfa yenilenir): favori korunur; Keşfet kartında da dolu kalp
  await page.reload();
  await expect(card).toBeVisible();
  await open(page, '#/discover');
  await page.getByRole('textbox', { name: 'Ara' }).fill('Kurtuluş');
  await expect(page.locator('[data-venue="bnd-kurtulus-pide"] .fav-btn').first()).toHaveAttribute('aria-pressed', 'true');

  // Favorilerim'den çıkar: bildirim + Geri al; geri alınca geri gelir, tekrar çıkarınca boş durum
  await open(page, '#/library?tab=fav');
  await card.locator('.fav-btn').click();
  await expect(page.locator('.toast--rich')).toContainText('Favorilerden çıkarıldı');
  await expect(card).toHaveCount(0);
  await page.locator('.toast--rich').getByRole('button', { name: 'Geri al' }).click();
  await expect(card).toBeVisible();
  await card.locator('.fav-btn').click();
  await expect(page.getByText('Henüz favori restoranın yok')).toBeVisible();
  expect((await stored(page)).restaurants).toEqual([]);
  await page.getByRole('button', { name: /Keşfet'e git/ }).click();
  await expect(page).toHaveURL(/#\/discover/);
  await page.getByRole('textbox', { name: 'Ara' }).fill('Kurtuluş');
  await expect(page.locator('[data-venue="bnd-kurtulus-pide"] .fav-btn').first()).toHaveAttribute('aria-pressed', 'false');
});

test('menü ürünü favoriye eklenir; Yemekler sekmesinde görünür; ürüne gidip geri dönünce aynı sekme açılır', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-palas-kahve');
  const item = page.locator('.mi2').first();
  const name = (await item.locator('h3').textContent())!.trim();
  await item.locator('.fav-btn').click();
  await expect(item.locator('.fav-btn')).toHaveAttribute('aria-pressed', 'true');
  // Çıkar → kayıt kalkar; yeniden ekle → tek kayıt (aynı ürün iki kez kaydedilmez)
  await item.locator('.fav-btn').click();
  await expect(item.locator('.fav-btn')).toHaveAttribute('aria-pressed', 'false');
  expect((await stored(page)).dishes).toHaveLength(0);
  await item.locator('.fav-btn').click();
  await expect(item.locator('.fav-btn')).toHaveAttribute('aria-pressed', 'true');
  expect((await stored(page)).dishes).toHaveLength(1);

  await open(page, '#/profile');
  await expect(page.locator('.settings-row', { hasText: 'Favorilerim' })).toContainText('0 restoran · 1 yemek');
  await page.locator('.settings-row', { hasText: 'Favorilerim' }).click();
  await page.getByRole('tab', { name: /Yemekler 1/ }).click();
  await expect(page).toHaveURL(/sec=dishes/);
  const row = page.locator('.fav-dish');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(name);
  await expect(row).toContainText('Palas Kahve');
  await row.locator('.fav-dish__main').click();
  await expect(page).toHaveURL(/#\/venue\/bnd-palas-kahve\?item=/);
  await expect(page.locator('.mi2.is-highlight')).toContainText(name);
  await page.goBack();
  await expect(page.getByRole('tab', { name: /Yemekler 1/ })).toHaveAttribute('aria-selected', 'true');
  // Geri oku Profil'e döner (ana sayfaya değil)
  await page.getByRole('button', { name: 'Geri' }).click();
  await expect(page).toHaveURL(/#\/profile/);
});

test('arşivlenen işletme ve çift kayıtlar: favorilerde gösterilmez / tek kez gösterilir', async ({ page }) => {
  await onboardAsGuest(page);
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => /^neysek\.(prototype|sunum)\.v1$/.test(x))!;
    const s = JSON.parse(localStorage.getItem(k)!);
    s.favorites = { restaurants: ['bnd-kent-lokantasi-hal', 'bnd-callia-coffee', 'bnd-callia-coffee'], dishes: ['bnd-kent-lokantasi-hal__gunun-menusu'] };
    localStorage.setItem(k, JSON.stringify(s));
  });
  await page.goto('./#/library?tab=fav');
  await page.reload();
  await expect(page.locator('.fav-venues [data-venue]')).toHaveCount(1);
  await expect(page.locator('.fav-venues [data-venue="bnd-callia-coffee"]')).toBeVisible();
  await expect(page.getByText(/Kent Lokantas/)).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /Yemekler 0/ })).toBeVisible();
});

test('Keşfet: filtre ve kaydırma konumu detaydan geri dönünce korunur', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/discover');
  const chip = page.locator('.dx-chip', { hasText: 'Fast food' });
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  const cards = page.locator('.rcard[data-venue]');
  await expect(cards.first()).toBeVisible();
  const target = cards.nth(4);
  await target.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const before = await scrollTop(page);
  expect(before).toBeGreaterThan(200);
  const id = await target.getAttribute('data-venue');
  await target.locator('.rcard__name').click();
  await expect(page).toHaveURL(new RegExp('#/venue/' + id));
  expect(await scrollTop(page)).toBeLessThan(5); // ileri gidişte yeni ekran en üstten başlar
  await page.getByRole('button', { name: 'Geri' }).first().click();
  await expect(page).toHaveURL(/#\/discover/);
  await expect(page.locator('.dx-chip', { hasText: 'Fast food' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => scrollTop(page), { timeout: 4000 }).toBeGreaterThan(before - 40);
  expect(Math.abs((await scrollTop(page)) - before)).toBeLessThan(40);
});

test('pencereler: Escape ve kapat düğmesi kapatır; başka ekrana geçince açık pencere kalmaz', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/home');
  const openSheet = async () => {
    await page.getByRole('button', { name: /Harcama ekle/ }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
  };
  await openSheet();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await openSheet();
  await page.getByRole('dialog').getByRole('button', { name: 'Kapat' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Kaydedilmemiş tutar: dışarıya dokunmak kapatmaz; Kapat düğmesi kapatır
  await openSheet();
  await page.getByRole('dialog').locator('input').first().fill('45');
  await page.locator('.sheet-backdrop').click({ position: { x: 20, y: 20 }, force: true });
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Kapat' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await openSheet();
  await page.evaluate(() => { window.location.hash = '#/plan'; });
  await expect(page).toHaveURL(/#\/plan/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('body')).not.toHaveClass(/no-scroll/);
});

test('arama filtreleri yeni çip tasarımında; sonuç yoksa açıklama ve filtre sıfırlama; taşma yok', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/search?q=kahve');
  await page.reload();
  const chips = page.locator('.sx-chips-wrap .dx-chip');
  await expect(chips.first()).toBeVisible();
  expect(await page.locator('.chips-row .chip').count()).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  const input = page.getByRole('searchbox');
  await input.fill('zzzqqqxyz');
  await expect(page.getByText('Sonuç bulunamadı')).toBeVisible();
  await page.getByRole('button', { name: 'Aramayı temizle' }).click();
  await expect(input).toHaveValue('');
  await expect(page.getByText('Sonuç bulunamadı')).toHaveCount(0);
});

test('ağ hatası: favoriler yüklenemezse başarı gibi gösterilmez, "Tekrar dene" sunulur', async ({ page }, info) => {
  test.skip(isSunum(info), 'Sunum modunda ağ isteği yok (yerel veri)');
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-green-cafe');
  await page.locator('.detail__hero-bar .fav-btn').click();
  await page.route('**/api/venues/bnd-green-cafe*', (r) => r.abort());
  await page.goto('./#/library?tab=fav');
  await page.reload();
  await expect(page.getByText('Bazı favoriler şu an yüklenemedi.')).toBeVisible();
  await expect(page.locator('.fav-venues [data-venue]')).toHaveCount(0);
  await page.unroute('**/api/venues/bnd-green-cafe*');
  await page.getByRole('button', { name: 'Tekrar dene' }).click();
  await expect(page.locator('.fav-venues [data-venue="bnd-green-cafe"]')).toBeVisible();
});

test('arama filtre çipleri fareyle sürüklenince seçilmez, tıklanınca seçilir', async ({ page }, info) => {
  test.skip(info.project.name.endsWith('-mobil'), 'Fareyle sürükleme yalnız masaüstü projesinde');
  await onboardAsGuest(page);
  await open(page, '#/search?q=kahve');
  await page.reload();
  const chip = page.locator('.sx-chips-wrap .dx-chip').first();
  const box = (await chip.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
});
