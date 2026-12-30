// M55.1 + M56 · Alerji/damak zevki ayrımı, uyarılı inceleme alanı, kişisel alerjen etiketleri (kart = detay), yeni yemek kartı,
// dinamik mini sepet (geniş / küçük / gizli) ve bütçe kartındaki plan satırı.
import { expect, test, type Page } from '@playwright/test';
import { isMobile, isSunum, onboardAsGuest, open } from './support/app';

const BK = 'bnd-liman-avm-burger-king';
const mini = (page: Page) => page.getByTestId('mini-sepet');
const toastGone = (page: Page) => expect(page.locator('.toast')).toHaveCount(0, { timeout: 9000 });
const scrollTop = (page: Page) => page.evaluate(() => Math.max(document.getElementById('app-scroll')?.scrollTop ?? 0, window.scrollY));
const scrollBy = async (page: Page, dy: number) => {
  await page.evaluate((d) => {
    document.getElementById('app-scroll')?.scrollBy(0, d);
    window.scrollBy(0, d);
  }, dy);
  await page.waitForTimeout(120);
};

async function setup(page: Page, o: { perMeal?: number; prefs?: { avoid?: string[]; dislike?: string[]; cuisines?: string[] } }) {
  await page.evaluate(({ b, prefs }) => {
    const k = Object.keys(localStorage).find((x) => /^neysek\.(prototype|sunum)\.v1$/.test(x))!;
    const st = JSON.parse(localStorage.getItem(k)!);
    if (b) {
      const fix = (meals: { kind: string; planned: number }[]) => {
        for (const m of meals) m.planned = m.kind === 'reserve' ? 0 : b;
        return b * meals.filter((m) => m.kind !== 'reserve').length;
      };
      st.defaultBudget = fix(st.template ?? []) || st.defaultBudget;
      for (const d of Object.keys(st.plans ?? {})) st.plans[d].budget = fix(st.plans[d].meals);
    }
    if (prefs) st.prefs = { cuisines: [], avoid: [], ...prefs };
    localStorage.setItem(k, JSON.stringify(st));
  }, { b: o.perMeal, prefs: o.prefs });
  await page.reload();
  await page.waitForLoadState('networkidle');
}
async function addFromMenu(page: Page, venue: string, nth = 0) {
  if (!page.url().includes(venue)) await open(page, '#/venue/' + venue);
  const btn = page.locator('.mi2').getByRole('button', { name: /planıma ekle/i }).nth(nth);
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  const dlg = page.getByRole('dialog', { name: 'Öğün planına ekle' });
  await dlg.getByRole('button', { name: 'Planıma ekle' }).click();
  await expect(dlg).toBeHidden();
}
const cards = (page: Page) => page.locator('.hm-rail--dishes').first().locator('[role="listitem"]');

test('M55.1 → M57 · damak zevki havuzu boşaltmaz; alerjide içeriği doğrulanmamış yemekler ek işlem gerekmeden ayrı alanda görünür', async ({ page }, info) => {
  test.skip(isSunum(info), 'gerçek katalog içerikleri normal modda');
  await onboardAsGuest(page);
  // Acı ve soğan yalnız SEVİLMİYOR: öneriler dolu, uyarı etiketi yok
  await setup(page, { perMeal: 48000, prefs: { dislike: ['spicy', 'onion'] } });
  await expect(cards(page)).toHaveCount(6);
  await expect(page.getByTestId('oneri-bos')).toHaveCount(0);
  await expect(page.getByTestId('alerjen-durum')).toHaveCount(0);
  await expect(page.getByTestId('inceleme-alani')).toHaveCount(0);
  // Süt ALERJİSİ (M57): büyük kutu ve ayrı düğme yok; yemekler doğrudan görünür
  await setup(page, { perMeal: 48000, prefs: { avoid: ['dairy'] } });
  const area = page.getByTestId('inceleme-alani');
  await expect(area).toBeVisible();
  await expect(page.getByTestId('oneri-bos')).toHaveCount(0);
  const flags = area.getByTestId('alerjen-durum');
  const n = await area.locator('[role="listitem"]').count();
  expect(n).toBeGreaterThan(3);
  // M57.3 (kullanıcı isteği): kartta "İçeriği doğrula" yazmaz; bu alanda bilinen eşleşme de olmadığından hiç etiket yok.
  // Hiçbir kart "güvenli/uygun" diye de sunulmaz.
  await expect(flags).toHaveCount(0);
  await expect(area).not.toContainText('İçeriği doğrula');
  await expect(area).not.toContainText(/güvenli|alerjine uygun|içermez/i);
});

test('M55.1 · tercihler: alerji ve damak zevki ayrı seçilir; "acı" kendiliğinden damak zevkine taşınmaz, kullanıcıya sorulur', async ({ page }) => {
  await onboardAsGuest(page);
  await setup(page, { prefs: { avoid: ['spicy'] } });
  await open(page, '#/settings/prefs');
  await expect(page.getByTestId('alerji-spicy')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('sevmedigim-spicy')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('tercih-sor')).toContainText('alerji gibi değerlendiriliyor');
  // Kullanıcı kendisi taşır: bir içerik yalnız bir grupta olabilir
  await page.getByTestId('sevmedigim-spicy').click();
  await expect(page.getByTestId('alerji-spicy')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('tercih-sor')).toHaveCount(0);
  await page.getByTestId('sevmedigim-onion').click();
  await page.getByTestId('alerji-dairy').click();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  const prefs = await page.evaluate(() => JSON.parse(Object.entries(localStorage).find(([k]) => /^neysek\.(prototype|sunum)\.v1$/.test(k))![1]).prefs);
  expect(prefs.avoid).toEqual(['dairy']);
  expect(prefs.dislike).toEqual(['spicy', 'onion']);
  // 320 px'te taşma yok
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page, '#/settings/prefs');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test('M56 · küçük kart ile yemek detayı aynı uyarıyı verir; alerji yoksa etiket yok; "bilinmiyor" yazısı kalmadı', async ({ page }, info) => {
  test.skip(isSunum(info), 'gerçek katalog içerikleri normal modda');
  await onboardAsGuest(page);
  await setup(page, { perMeal: 48000 });
  await open(page, '#/discover?tab=dishes');
  await expect(page.locator('.dcard').first()).toBeVisible();
  await expect(page.getByTestId('alerjen-durum')).toHaveCount(0);
  for (const [avoid, re] of [[['dairy'], /^(Süt içerebilir|Süt içerir)$/], [['gluten'], /^(Gluten içerebilir|Gluten içerir)$/], [['dairy', 'gluten'], /içerebilir|içerir/]] as const) {
    await setup(page, { perMeal: 48000, prefs: { avoid: [...avoid] } });
    await open(page, '#/discover?tab=dishes');
    const first = page.locator('.dcard').first();
    await expect(first).toBeVisible();
    const texts = (await page.getByTestId('alerjen-durum').allInnerTexts()).map((t) => t.trim());
    expect(texts.length).toBeGreaterThan(5);
    for (const t of texts) expect(t, avoid.join()).toMatch(re);
    await expect(page.locator('.app-main')).not.toContainText('Alerjen bilgisi bilinmiyor');
    // Bir kartın uyarısı = detay ekranındaki uyarı (aynı düzey, aynı metin)
    const card = page.locator('.dcard', { has: page.locator('[data-testid="alerjen-durum"][data-level="possible"]') }).first();
    const label = (await card.getByTestId('alerjen-durum').innerText()).trim();
    await card.click();
    await expect(page).toHaveURL(/#\/dish\//);
    const warn = page.getByTestId('yemek-alerjen').getByTestId('alerjen-durum');
    await expect(warn).toHaveAttribute('data-level', 'possible');
    await expect(warn.locator('b')).toHaveText(label);
    await expect(page.getByTestId('yemek-alerjen-liste')).toContainText('Olası alerjen');
  }
});

test('M56 · yemek kartı: sıra (görsel, fiyat, favori, ad, restoran, bütçe satırı), 4:3 görsel, 16–20 px köşe, sıkı boşluklar, aynı satırda eşit yükseklik', async ({ page }, info) => {
  await onboardAsGuest(page);
  await setup(page, { perMeal: 20000 });
  for (const w of isMobile(info) ? [320, 360, 390, 430] : [1280]) {
    if (w < 1000) await page.setViewportSize({ width: w, height: 800 });
    await open(page, '#/discover?tab=dishes');
    await expect(page.locator('.dish-grid .dcard').first()).toBeVisible();
    const g = await page.evaluate(() => {
      const out: { name: string; ratio: number; radius: number; gap: number; padL: number; h: number; top: number; left: number; right: number; order: boolean; clipped: boolean; fitH: number; price: string }[] = [];
      for (const c of [...document.querySelectorAll<HTMLElement>('.dish-grid .dcard')].slice(0, 12)) {
        const r = (s: string) => c.querySelector<HTMLElement>(s)?.getBoundingClientRect();
        const media = r('.dcard__media')!, h3 = r('h3')!, venue = r('.dcard__venue')!, fit = r('.dfit'), box = c.getBoundingClientRect(), tag = r('.price-tag')!, fav = r('.fav-btn')!;
        const h3el = c.querySelector<HTMLElement>('h3')!;
        out.push({
          name: h3el.innerText,
          ratio: media.width / media.height,
          radius: parseFloat(getComputedStyle(c).borderTopLeftRadius),
          gap: venue.top - h3.bottom,
          padL: h3.left - box.left,
          h: box.height, top: box.top, left: box.left, right: box.right,
          order: media.bottom <= h3.top + 1 && h3.bottom <= venue.top + 1 && (!fit || venue.bottom <= fit.top + 1) && tag.left < media.left + media.width / 2 && tag.bottom <= media.bottom && fav.right > media.left + media.width / 2 && fav.top < media.top + media.height / 2,
          clipped: h3el.scrollWidth > h3el.clientWidth + 1,
          fitH: fit?.height ?? 0,
          price: c.querySelector<HTMLElement>('.price-tag')!.innerText.replace(/\s+/g, ' ').trim(),
        });
      }
      return { out, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    const tag = `${w}px`;
    expect(g.overflow, tag).toBeLessThanOrEqual(0);
    expect(g.out.length, tag).toBeGreaterThanOrEqual(6);
    for (const c of g.out) {
      expect(Math.abs(c.ratio - 4 / 3), `${tag} ${c.name}: görsel oranı`).toBeLessThan(0.03);
      expect(c.radius, tag).toBeGreaterThanOrEqual(16);
      expect(c.radius, tag).toBeLessThanOrEqual(20);
      expect(c.gap, `${tag} ${c.name}: ad–restoran boşluğu`).toBeGreaterThanOrEqual(3.5);
      expect(c.gap, `${tag} ${c.name}: ad–restoran boşluğu`).toBeLessThanOrEqual(6.5);
      expect(c.padL, tag).toBeGreaterThanOrEqual(10);
      expect(c.padL, tag).toBeLessThanOrEqual(12.5);
      expect(c.order, `${tag} ${c.name}: sıra`).toBe(true);
      expect(c.clipped, `${tag} ${c.name}`).toBe(false);
      // Fiyat: "140 ₺" ya da "≈ 150 ₺"; P harfi yok
      expect(c.price, tag).toMatch(/^(≈\s?(tahmini\s)?)?[\d.]+(,\d+)?\s?₺$/);
    }
    // Aynı satırdaki iki kart: aynı üst kenar ve aynı yükseklik
    for (let i = 0; i + 1 < g.out.length; i += 2) {
      if (Math.abs(g.out[i].top - g.out[i + 1].top) > 1) continue;
      expect(Math.abs(g.out[i].h - g.out[i + 1].h), `${tag}: satır ${i / 2}`).toBeLessThanOrEqual(1);
    }
  }
  // Bütçe satırı kutucuk değil; "(tahmini)" tekrarı yok; aşımda "Planını … aşar"
  const body = await page.locator('.dish-grid').innerText();
  expect(body).not.toContain('(tahmini)');
  expect(body).toMatch(/Bütçene uygun/);
  expect(body).toMatch(/Planını\s[\d.]+(,\d+)?\s₺\saşar/);
  const ok = page.locator('.dish-grid .dfit--ok').first();
  expect(await ok.evaluate((e) => getComputedStyle(e).backgroundColor)).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
});

test('M56 · mini sepet: aşağı kaydırınca küçülür, yukarı kaydırınca genişler; küçük oynamalarda değişmez; kaydırma konumu zıplamaz', async ({ page }, info) => {
  await onboardAsGuest(page);
  await addFromMenu(page, BK, 0);
  await toastGone(page);
  await open(page, '#/home');
  await page.waitForTimeout(450);
  await expect(mini(page)).toHaveAttribute('data-view', 'wide');
  const wide = (await page.locator('.mini-cart__btn').boundingBox())!;
  expect(wide.height).toBeGreaterThanOrEqual(56);
  expect(wide.height).toBeLessThanOrEqual(64);
  await expect(page.getByTestId('mini-sepet-kapat')).toBeVisible();
  // Küçük oynama (eşiğin altında): değişmez
  for (const d of [40, -20, 35, -30, 40, -25]) await scrollBy(page, d);
  await expect(mini(page)).toHaveAttribute('data-view', 'wide');
  // Anlamlı aşağı kaydırma → küçük yuvarlak düğme, sağ altta
  await scrollBy(page, 200);
  const before = await scrollTop(page);
  await expect(mini(page)).toHaveAttribute('data-view', 'compact');
  await page.waitForTimeout(380);
  expect(Math.abs((await scrollTop(page)) - before), 'dönüşüm kaydırma konumunu değiştirmez').toBeLessThanOrEqual(1);
  const g = await page.evaluate(() => {
    const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    return { fab: r('.mini-cart__btn'), nav: r('.bottom-nav'), app: r('.app'), badge: r('.mini-cart__badge'), badgeOp: getComputedStyle(document.querySelector('.mini-cart__badge')!).opacity, closeOp: getComputedStyle(document.querySelector('.mini-cart__close')!).opacity, radius: parseFloat(getComputedStyle(document.querySelector('.mini-cart__btn')!).borderTopLeftRadius) };
  });
  expect(g.fab.width).toBeGreaterThanOrEqual(48);
  expect(g.fab.width).toBeLessThanOrEqual(52.5);
  expect(Math.abs(g.fab.width - g.fab.height)).toBeLessThan(1);
  expect(g.radius).toBeGreaterThanOrEqual(24);
  expect(g.fab.bottom).toBeLessThanOrEqual(g.nav.top);
  expect(g.app.right - g.fab.right).toBeGreaterThanOrEqual(12);
  expect(g.app.right - g.fab.right).toBeLessThanOrEqual(22);
  expect(g.badgeOp).toBe('1');
  expect(g.closeOp).toBe('0');
  await expect(page.getByTestId('mini-sepet-rozet')).toHaveText('1');
  // Küçük yukarı oynama: değişmez; anlamlı yukarı kaydırma: genişler
  await scrollBy(page, -25);
  await expect(mini(page)).toHaveAttribute('data-view', 'compact');
  await scrollBy(page, -120);
  await expect(mini(page)).toHaveAttribute('data-view', 'wide');
  // Hızlı aşağı–yukarı: son yön kazanır, takılmaz
  for (const d of [300, -300, 300, 300]) await scrollBy(page, d);
  await expect(mini(page)).toHaveAttribute('data-view', 'compact');
  // Küçük düğme doğrudan sepeti açar; pencere açıkken gizlenir, kapanınca AYNI görünümle döner
  await page.locator('.mini-cart__btn').click();
  const cart = page.getByRole('dialog', { name: 'Sepetim' });
  await expect(cart).toBeVisible();
  await expect(mini(page)).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(cart).toBeHidden();
  await expect(mini(page)).toBeVisible();
  await expect(mini(page)).toHaveAttribute('data-view', 'compact');
  if (isMobile(info)) {
    // Küçük ekran: 320 px'te de taşma yok, düğme ekranın içinde
    await page.setViewportSize({ width: 320, height: 640 });
    await page.waitForTimeout(450);
    const b = (await page.locator('.mini-cart__btn').boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(320);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
});

test('M56 · mini sepet kapatılınca gizlenir: ürünler silinmez, üstteki sepet çalışır, yeni ürün eklenene kadar geri gelmez; sepet boşalınca kaybolur', async ({ page }) => {
  await onboardAsGuest(page);
  await addFromMenu(page, BK, 0);
  await toastGone(page);
  await open(page, '#/home');
  const items = () => page.evaluate(() => JSON.parse(Object.entries(localStorage).find(([k]) => /^neysek\.(prototype|sunum)\.v1$/.test(k))![1]).mealItems.length);
  expect(await items()).toBe(1);
  await page.getByTestId('mini-sepet-kapat').click();
  await expect(mini(page)).toHaveCount(0);
  await expect(page.locator('.app-main.has-mini'), 'gizliyken alt boşluk kalmaz').toHaveCount(0);
  expect(await items(), 'kapatmak ürünü silmez').toBe(1);
  // Kaydırma, ekran değiştirme ve yeniden yükleme geri getirmez
  await scrollBy(page, 300);
  await scrollBy(page, -300);
  await open(page, '#/discover');
  await expect(mini(page)).toHaveCount(0);
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(mini(page)).toHaveCount(0);
  // Üstteki sepet düğmesi çalışır
  await open(page, '#/home');
  await page.getByRole('button', { name: /sepet/i }).first().click();
  const cart = page.getByRole('dialog', { name: 'Sepetim' });
  await expect(cart).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(mini(page)).toHaveCount(0);
  // Yeni ürün eklenince geniş görünümle geri gelir
  await addFromMenu(page, BK, 1);
  await toastGone(page);
  await expect(mini(page)).toBeVisible();
  await expect(mini(page)).toHaveAttribute('data-view', 'wide');
  await expect(page.getByTestId('mini-sepet-adet')).toHaveText('2 ürün');
  // Yazı alanı odaklanınca (klavye) geçici gizlenir, sonra önceki hâliyle döner
  await open(page, '#/search?q=whopper');
  const input = page.locator('input').first();
  await input.focus();
  await expect(mini(page)).toBeHidden();
  await input.evaluate((e) => (e as HTMLElement).blur());
  await expect(mini(page)).toBeVisible();
  // Sepet boşaltılınca tamamen kaybolur
  await page.locator('.mini-cart__btn').click();
  await page.getByTestId('adet-azalt').first().click();
  await page.getByTestId('adet-azalt').first().click();
  await expect(page.getByTestId('sepet-bos')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(mini(page)).toHaveCount(0);
});

test('M56 · bütçe kartı: plan gerçek kalanı değiştirmez; bütçe altında "Plan sonrası kalan", üstünde "Planın bütçeni … aşıyor"; kaldırınca satır gider', async ({ page }) => {
  await onboardAsGuest(page);
  // Her öğüne 400 ₺ (günlük 1.200 ₺): tek ürün bütçenin altında
  await setup(page, { perMeal: 40000 });
  await expect(page.getByTestId('butce-plan')).toHaveCount(0);
  const remainText = async () => (await page.locator('.hm-budget__value').innerText()).replace(/\s+/g, ' ').trim();
  const before = await remainText();
  await addFromMenu(page, BK, 0);
  await toastGone(page);
  await open(page, '#/home');
  const line = page.getByTestId('butce-plan');
  await expect(line).toHaveAttribute('data-durum', 'uygun');
  await expect(line).toContainText(/Plan sonrası kalan\s(≈\s)?[\d.]+(,\d+)?\s₺/);
  expect(await remainText(), 'gerçek kalan bütçe değişmez').toBe(before);
  // Plan sonrası kalan = kalan − sepet toplamı (aynı kaynak; iki kez sayılmaz)
  const tl = (s: string) => Math.round(Number(s.replace(/[^\d,]/g, '').replace(',', '.')) * 100);
  const cartTotal = tl((await page.getByTestId('mini-sepet-tutar').textContent())!);
  expect(tl((await line.innerText()).replace(/^.*kalan/, ''))).toBe(tl(before) - cartTotal);
  // Bütçeyi düşür: günlük 3 × 50 = 150 ₺ → plan aşar; kalan yine gerçek bütçedir
  await setup(page, { perMeal: 5000 });
  await expect(line).toHaveAttribute('data-durum', 'asim');
  await expect(line).toContainText(/Planın bütçeni\s(≈\s)?[\d.]+(,\d+)?\s₺\saşıyor\./);
  expect(tl(await remainText())).toBe(15000);
  expect(tl((await line.innerText()).replace(/aşıyor.*/, ''))).toBe(cartTotal - 15000);
  // Saydam kırmızı zemin, okunaklı açık yazı
  const css = await line.evaluate((e) => ({ bg: getComputedStyle(e).backgroundColor, color: getComputedStyle(e).color }));
  const [r, g, b, a] = css.bg.match(/[\d.]+/g)!.map(Number);
  expect(r > 180 && g < 120 && b < 120 && a > 0.1 && a < 0.6, css.bg).toBe(true);
  // 320 px'te satır kartın içinde
  await page.setViewportSize({ width: 320, height: 800 });
  await page.waitForTimeout(200);
  const box = await page.evaluate(() => ({ l: document.querySelector('[data-testid="butce-plan"]')!.getBoundingClientRect(), c: document.querySelector('.hm-budget')!.getBoundingClientRect() }));
  expect(box.l.left).toBeGreaterThanOrEqual(box.c.left);
  expect(box.l.right).toBeLessThanOrEqual(box.c.right);
  // Ürün sepetten kaldırılınca satır anında kalkar
  await page.locator('.mini-cart__btn').click();
  await page.getByTestId('adet-azalt').first().click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('butce-plan')).toHaveCount(0);
});
