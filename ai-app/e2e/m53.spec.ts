// M53 · Hızlı sepet erişimi (kompakt bildirim + sabit mini sepet) ve fiyat gösterimi ("P" harfi ve tekrar eden açıklamalar kaldırıldı).
import { expect, test, type Page } from '@playwright/test';
import { isMobile, isSunum, onboardAsGuest, open } from './support/app';

const BK = 'bnd-liman-avm-burger-king';
const PALAS = 'bnd-palas-kahve';
const tl = (s: string | null) => Number((s ?? '').replace(/[^\d,]/g, '').replace(',', '.'));
const mini = (page: Page) => page.getByTestId('mini-sepet');
const scrollTop = (page: Page) => page.evaluate(() => Math.max(document.getElementById('app-scroll')?.scrollTop ?? 0, window.scrollY));
const toBottom = (page: Page) =>
  page.evaluate(() => {
    const s = document.getElementById('app-scroll');
    s?.scrollTo(0, s.scrollHeight);
    window.scrollTo(0, document.documentElement.scrollHeight);
  });

/** Menüden ürün ekler; bildirimi döndürür */
async function addFromMenu(page: Page, venue: string, nth = 0) {
  if (!page.url().includes(venue)) await open(page, '#/venue/' + venue);
  const btn = page.locator('.mi2').getByRole('button', { name: /planıma ekle/i }).nth(nth);
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  const dlg = page.getByRole('dialog', { name: 'Öğün planına ekle' });
  await dlg.getByRole('button', { name: 'Planıma ekle' }).click();
  await expect(dlg).toBeHidden();
  return page.locator('.toast--rich');
}
/** Favorilere eklenmiş ilk yemeğin detay ekranını açar (gerçek modda favori satırı menüye götürür; kimlik oradan alınır) */
async function openFavDishDetail(page: Page) {
  await open(page, '#/library?tab=fav');
  await page.getByRole('tab', { name: /Yemekler|Ürünler/ }).or(page.getByRole('button', { name: /Yemekler|Ürünler/ })).first().click();
  await page.locator('.fav-dish__main').first().click();
  await expect(page).toHaveURL(/#\/(dish\/|venue\/.*item=)/);
  const m = /[?&]item=([^&]+)/.exec(page.url());
  if (m) await open(page, '#/dish/' + m[1]);
  await expect(page).toHaveURL(/#\/dish\//);
  await expect(page.getByTestId('yemek-fiyat')).toBeVisible();
}
const toastGone = (page: Page) => expect(page.locator('.toast')).toHaveCount(0, { timeout: 9000 });

test('M53 · ilk ürün: kompakt bildirim (ürün adı, "Sepeti gör", "Geri al"); bildirim sürerken mini sepet görünmez, sonra yerine gelir', async ({ page }) => {
  await onboardAsGuest(page);
  await expect(mini(page)).toHaveCount(0);
  const toast = await addFromMenu(page, BK, 0);
  await expect(toast).toBeVisible();
  await expect(toast.locator('.toast__body b')).toHaveText(/Whopper/);
  await expect(toast).toContainText('planına eklendi');
  await expect(toast.getByRole('button')).toHaveText(['Sepeti gör', 'Geri al']);
  // Kompakt: kutu içeriği kadar; uzun açıklama yok
  const tb = (await toast.boundingBox())!;
  expect(tb.height).toBeLessThanOrEqual(60);
  expect(((await toast.locator('.toast__body').innerText()) ?? '').length).toBeLessThan(70);
  // Bildirim ile mini sepet üst üste binmez: bildirim sürerken çubuk gizli (tek "Sepeti gör")
  await expect(mini(page)).toBeHidden();
  await expect(page.getByText('Sepeti gör', { exact: true }).locator('visible=true')).toHaveCount(1);
  await toastGone(page);
  await expect(mini(page)).toBeVisible();
  await expect(page.getByTestId('mini-sepet-adet')).toHaveText('1 ürün');
});

test('M53 · bildirimdeki "Sepeti gör" M49 sepetini açar; "Geri al" ürünü kaldırır ve mini sepet hiç belirmez', async ({ page }) => {
  await onboardAsGuest(page);
  let toast = await addFromMenu(page, BK, 0);
  await toast.getByRole('button', { name: 'Sepeti gör' }).click();
  const cart = page.getByRole('dialog', { name: 'Sepetim' });
  await expect(cart).toBeVisible();
  await expect(page.getByTestId('sepet-grup')).toContainText('Burger King');
  await expect(page).toHaveURL(new RegExp('#/venue/' + BK));
  // Sepet açıkken mini sepet görünmez
  await expect(mini(page)).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(cart).toBeHidden();
  await expect(mini(page)).toBeVisible();
  // Geri al
  toast = await addFromMenu(page, BK, 1);
  await toast.getByRole('button', { name: 'Geri al' }).click();
  await expect(page.getByTestId('mini-sepet-adet')).toHaveText('1 ürün');
  expect(await page.evaluate(() => JSON.parse(Object.entries(localStorage).find(([k]) => /^neysek\.(prototype|sunum)\.v1$/.test(k))![1]).mealItems.length)).toBe(1);
});

test('M53 · mini sepet: alt menünün üstünde, iki yandan eşit boşluk, 60–68 px, 16–20 px köşe; 320–430 px taşma yok', async ({ page }, info) => {
  await onboardAsGuest(page);
  await addFromMenu(page, BK, 0);
  await toastGone(page);
  for (const w of isMobile(info) ? [320, 360, 390, 430] : [1280]) {
    if (w < 1000) await page.setViewportSize({ width: w, height: 800 });
    await page.waitForTimeout(150);
    const g = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const btn = document.querySelector('.mini-cart__btn')!;
      const cs = getComputedStyle(btn);
      const fits = (s: string) => {
        const e = document.querySelector<HTMLElement>(s)!;
        return e.scrollWidth <= e.clientWidth + 1;
      };
      return { bar: r('.mini-cart__btn'), nav: r('.bottom-nav'), app: r('.app'), icon: r('.mini-cart__icon'), go: r('.mini-cart__go'), info: r('.mini-cart__info'), radius: parseFloat(cs.borderTopLeftRadius), bg: cs.backgroundImage + cs.backgroundColor, iconBg: getComputedStyle(document.querySelector('.mini-cart__icon')!).backgroundColor, fits: fits('.mini-cart__info b'), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    const tag = `${w}px`;
    expect(g.bar.height, tag).toBeGreaterThanOrEqual(60);
    expect(g.bar.height, tag).toBeLessThanOrEqual(68);
    expect(g.radius, tag).toBeGreaterThanOrEqual(16);
    expect(g.radius, tag).toBeLessThanOrEqual(20);
    // İki yandan eşit boşluk
    expect(Math.abs(g.bar.left - g.app.left - (g.app.right - g.bar.right)), tag).toBeLessThan(1.5);
    expect(g.bar.left - g.app.left, tag).toBeGreaterThanOrEqual(12);
    // Alt menünün hemen üstünde; menüyü kapatmaz
    expect(g.bar.bottom, tag).toBeLessThanOrEqual(g.nav.top);
    expect(g.nav.top - g.bar.bottom, tag).toBeLessThanOrEqual(20);
    // Sol turuncu ikon · ortada adet ve tutar · sağda "Sepeti gör"; çakışma yok
    expect(g.icon.right, tag).toBeLessThanOrEqual(g.info.left);
    expect(g.info.right, tag).toBeLessThanOrEqual(g.go.left + 1);
    expect(g.go.right, tag).toBeLessThanOrEqual(g.bar.right);
    expect(g.fits, `${tag}: tutar kesilmiyor`).toBe(true);
    // Turuncu zemin
    const [r, gg, b] = g.iconBg.match(/\d+/g)!.map(Number);
    expect(r > 200 && gg > 110 && gg < 190 && b < 110, `${tag}: ikon zemini turuncu (${g.iconBg})`).toBe(true);
    expect(g.overflow, tag).toBeLessThanOrEqual(0);
  }
  // Küçük puntoda adet, altında daha belirgin tutar
  const sizes = await page.evaluate(() => [parseFloat(getComputedStyle(document.querySelector('.mini-cart__info small')!).fontSize), parseFloat(getComputedStyle(document.querySelector('.mini-cart__info b')!).fontSize)]);
  expect(sizes[1]).toBeGreaterThan(sizes[0] + 3);
});

test('M53 · adet ve tutar anlık güncellenir (iki restoran); çubuğun her yerine basmak sepeti açar; kapatınca kaydırma konumu korunur', async ({ page }) => {
  await onboardAsGuest(page);
  await addFromMenu(page, BK, 0);
  await toastGone(page);
  const first = tl(await page.getByTestId('mini-sepet-tutar').textContent());
  expect(first).toBeGreaterThan(0);
  await addFromMenu(page, PALAS, 0);
  await toastGone(page);
  await expect(page.getByTestId('mini-sepet-adet')).toHaveText('2 ürün');
  const both = tl(await page.getByTestId('mini-sepet-tutar').textContent());
  expect(both).toBeGreaterThan(first);
  // Uzun menünün en altı: çubuk sabit, son içerik çubuğun altında kalmıyor
  await open(page, '#/venue/' + BK);
  await toBottom(page);
  await page.waitForTimeout(300);
  const y = await scrollTop(page);
  expect(y).toBeGreaterThan(400);
  await expect(mini(page)).toBeInViewport();
  const g = await page.evaluate(() => {
    const bar = document.querySelector('.mini-cart')!.getBoundingClientRect();
    const main = document.querySelector('.app-main')!;
    const kids = [...main.querySelectorAll<HTMLElement>('.screen > *, .vd > *, .app-main > * > *')].filter((e) => e.getBoundingClientRect().height > 0);
    const last = Math.max(...kids.map((e) => e.getBoundingClientRect().bottom));
    return { barTop: bar.top, last };
  });
  expect(g.last, 'son içerik çubuğun üstünde biter').toBeLessThanOrEqual(g.barTop + 1);
  // Çubuğun sol kenarına (yazı dışına) basmak da sepeti açar
  const b = (await page.locator('.mini-cart__btn').boundingBox())!;
  await page.mouse.click(b.x + b.width * 0.42, b.y + b.height / 2);
  const cart = page.getByRole('dialog', { name: 'Sepetim' });
  await expect(cart).toBeVisible();
  // Mini sepet ile sepet toplamı aynı kaynaktan
  expect(tl(await page.getByTestId('sepet-toplam').textContent())).toBe(both);
  await page.keyboard.press('Escape');
  await expect(cart).toBeHidden();
  await page.waitForTimeout(250);
  expect(Math.abs((await scrollTop(page)) - y), 'kaydırma konumu korunur').toBeLessThanOrEqual(2);
});

test('M53 · son ürün kaldırılınca çubuk kaybolur ve yer kaplamaz; ikinci bir sepet kaydı oluşmaz', async ({ page }) => {
  await onboardAsGuest(page);
  await addFromMenu(page, BK, 0);
  await toastGone(page);
  await expect(page.locator('.app-main.has-mini')).toHaveCount(1);
  await page.locator('.mini-cart__btn').click();
  // Tek adetlik satırda eksi düğmesi "Kaldır" olur
  await page.getByTestId('adet-azalt').first().click();
  await expect(page.getByTestId('sepet-bos')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(mini(page)).toHaveCount(0);
  await expect(page.locator('.app-main.has-mini')).toHaveCount(0);
  // Mini sepetin kendi verisi yok: yalnız M49'un kullandığı plan kalemleri ve sepet arayüz anahtarı
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => /sepet|cart|mini/i.test(k)));
  expect(keys.filter((k) => k !== 'neysek.sepet.v1')).toEqual([]);
});

test('M53 · gösterildiği ve gösterilmediği ekranlar; yazı alanı odaklanınca (klavye) gizlenir', async ({ page }) => {
  await onboardAsGuest(page);
  await addFromMenu(page, BK, 0);
  await toastGone(page);
  await page.locator('.mi2').first().getByRole('button', { name: /favori/i }).click();
  await toastGone(page);
  for (const h of ['#/home', '#/discover', '#/discover?tab=dishes', '#/venue/' + BK, '#/library?tab=fav', '#/search?q=whopper', '#/assistant']) {
    await open(page, h);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await expect(mini(page), h).toBeVisible();
  }
  // Yemek detayı
  await openFavDishDetail(page);
  await expect(mini(page)).toBeVisible();
  for (const h of ['#/plan', '#/profile', '#/settings/budget', '#/settings/prefs']) {
    await open(page, h);
    await expect(mini(page), h).toHaveCount(0);
  }
  // Arama: yazı alanı odaktayken çubuk gizli, odak kalkınca geri gelir
  await open(page, '#/search?q=whopper');
  const input = page.locator('input[type="search"], .search input, input').first();
  await input.focus();
  await expect(mini(page)).toBeHidden();
  await input.evaluate((e) => (e as HTMLElement).blur());
  await expect(mini(page)).toBeVisible();
  // Asistan: çubuk yazma alanının üstüne binmez
  await open(page, '#/assistant');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const g = await page.evaluate(() => ({ bar: document.querySelector('.mini-cart')!.getBoundingClientRect(), comp: document.querySelector('.composer')!.getBoundingClientRect() }));
  expect(g.comp.bottom).toBeLessThanOrEqual(g.bar.top + 1);
});

test('M53 · "P" harfi hiçbir ekranda yok; tahmini fiyatın ≈ işareti korunur; fiyat etiketinde boşluk kalmaz', async ({ page }, info) => {
  test.setTimeout(90_000);
  await onboardAsGuest(page);
  await addFromMenu(page, BK, 0);
  await toastGone(page);
  await page.locator('.mi2').first().getByRole('button', { name: /favori/i }).click();
  await toastGone(page);
  const scan = async (where: string) => {
    const r = await page.evaluate(() => {
      const marks = document.querySelectorAll('.del-mark, [data-del], .cart-mark--p, [data-testid="paket-not"]').length;
      // Fiyat metinleri: "P 360 ₺" biçimi kalmamalı
      const bad = [...document.querySelectorAll('body *')]
        .filter((e) => e.children.length === 0 || e.matches('.price-tag, .money, b, strong, span'))
        .map((e) => (e as HTMLElement).innerText ?? '')
        .filter((t) => /(^|\s)P\s?\d[\d.]*\s?₺/.test(t));
      const text = document.body.innerText;
      return { marks, bad: bad.slice(0, 3), notes: /P paket servis|Paket servis fiyatları|paket servis fiyatı; restoran içi/.test(text) };
    });
    expect(r.marks, `${where}: P işareti öğesi`).toBe(0);
    expect(r.bad, `${where}: "P 360 ₺" biçimi`).toEqual([]);
    expect(r.notes, `${where}: tekrarlayan paket servis açıklaması`).toBe(false);
  };
  for (const h of ['#/home', '#/discover', '#/discover?tab=dishes', '#/venue/' + BK, '#/venue/bnd-neya-street-food', '#/library?tab=fav', '#/plan', '#/search?q=whopper', '#/search?q=burger', '#/weekly', '#/assistant', '#/profile']) {
    await open(page, h);
    await page.waitForTimeout(250);
    await scan(h);
  }
  // Favori yemekler sekmesi
  await open(page, '#/library?tab=fav');
  await page.getByRole('tab', { name: /Yemekler|Ürünler/ }).or(page.getByRole('button', { name: /Yemekler|Ürünler/ })).first().click();
  await scan('favori yemekler');
  // Yemek detayı
  await openFavDishDetail(page);
  await scan('yemek detayı');
  // Fiyat yalnız tutar; etikette boşluk kalmaz (ilk karakter rakam ya da ≈)
  const priceText = ((await page.getByTestId('yemek-fiyat').innerText()) ?? '').trim();
  expect(priceText).toMatch(isSunum(info) ? /^(≈\s?)?[\d.]+\s?₺$/ : /^[\d.]+\s?₺$/);
  // Sepet ve platform pencereleri
  await page.locator('.mini-cart__btn').click();
  await scan('sepet');
  await page.getByTestId('siparise-gec').click();
  await expect(page.getByRole('dialog', { name: 'Nereden sipariş vereceksin?' })).toBeVisible();
  await scan('platform seçimi');
  await expect(page.getByTestId('platform-fiyat')).toHaveText('Fiyatlar platforma göre değişebilir.');
  // Tahmini fiyatın ≈ işareti duruyor (sunum modunda menüler tahmini; normal modda marka/temsili menülü işletmeler)
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await open(page, '#/discover?tab=dishes');
  await expect(page.locator('[data-est]').first()).toBeVisible();
  await expect(page.locator('[data-est]').first()).toContainText('≈');
});

test('M53 · yemek detayı: fiyatın yanındaki bilgi düğmesi fiyat türünü, kaynağı ve son kontrol tarihini gösterir; alt satırda açıklama yok', async ({ page }, info) => {
  test.skip(isSunum(info), 'doğrulanmış paket servis fiyatı normal modda');
  await onboardAsGuest(page);
  await open(page, '#/venue/' + BK);
  await page.locator('.mi2').first().getByRole('button', { name: /favori/i }).click();
  await openFavDishDetail(page);
  // Fiyatın altında tür açıklaması yok (boş satır da kalmaz)
  await expect(page.getByTestId('yemek-fiyat-notu')).toHaveCount(0);
  await expect(page.locator('.dd')).not.toContainText('Paket servis fiyatı');
  const btn = page.getByTestId('fiyat-bilgi-dugme');
  // Düğme fiyatın yanında ve küçük
  const g = await page.evaluate(() => ({ p: document.querySelector('[data-testid=yemek-fiyat]')!.getBoundingClientRect(), b: document.querySelector('[data-testid=fiyat-bilgi-dugme]')!.getBoundingClientRect() }));
  expect(g.b.left).toBeGreaterThanOrEqual(g.p.right - 6);
  expect(g.b.left - g.p.right).toBeLessThan(24);
  expect(g.b.width).toBeLessThanOrEqual(30);
  await btn.click();
  const dlg = page.getByRole('dialog', { name: 'Fiyat bilgisi' });
  await expect(dlg).toBeVisible();
  const rows = await page.getByTestId('fiyat-bilgi').locator('dt').allInnerTexts();
  expect(rows).toEqual(['Fiyat türü', 'Kaynak', 'Son kontrol']);
  await expect(page.getByTestId('fiyat-bilgi')).toContainText('Paket servis fiyatı');
  await expect(page.getByTestId('fiyat-bilgi').locator('dd').nth(2)).toHaveText(/^\d{1,2}[./ ]\S+[./ ]\d{4}$|\d{4}/);
  await expect(dlg).toContainText('Restoran içi fiyat farklı olabilir.');
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
});

test('M53 · tahmini ürün sepetteyse mini sepet tutarı ≈ ile gösterir', async ({ page }, info) => {
  test.skip(!isSunum(info), 'sunum modunda menüler tahmini fiyatlıdır');
  await onboardAsGuest(page);
  await open(page, '#/venue/' + BK);
  const est = page.locator('.mi2', { has: page.locator('[data-est]') }).first();
  test.skip((await est.count()) === 0, 'bu işletmede tahmini ürün yok');
  await est.getByRole('button', { name: /planıma ekle/i }).click();
  const dlg = page.getByRole('dialog', { name: 'Öğün planına ekle' });
  await dlg.getByRole('button', { name: 'Planıma ekle' }).click();
  await toastGone(page);
  await expect(page.getByTestId('mini-sepet-tutar')).toHaveText(/^≈\s?[\d.]+\s?₺$/);
});
