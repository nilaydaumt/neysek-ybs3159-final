// M57 + M57.1 · İçeriği doğrulanmamış yemekler ek işlem gerekmeden ayrı alanda; resmî Baydöner verisi; afişte günlük bütçe
import { expect, test, type Page } from '@playwright/test';
import { isMobile, isSunum, onboardAsGuest, open } from './support/app';

async function setup(page: Page, o: { perMeal?: number; daily?: number; prefs?: { avoid?: string[]; dislike?: string[] }; spent?: number }) {
  await page.evaluate(({ o }) => {
    const k = Object.keys(localStorage).find((x) => /^neysek\.(prototype|sunum)\.v1$/.test(x))!;
    const st = JSON.parse(localStorage.getItem(k)!);
    const fix = (meals: { kind: string; planned: number }[]) => {
      const eaters = meals.filter((m) => m.kind !== 'reserve');
      const each = o.perMeal ?? Math.floor(o.daily! / eaters.length / 100) * 100;
      for (const m of meals) m.planned = m.kind === 'reserve' ? 0 : each;
      return o.daily ?? each * eaters.length;
    };
    if (o.perMeal || o.daily) {
      st.defaultBudget = fix(st.template ?? []) || st.defaultBudget;
      for (const d of Object.keys(st.plans ?? {})) st.plans[d].budget = fix(st.plans[d].meals);
    }
    if (o.prefs) st.prefs = { cuisines: [], avoid: [], ...o.prefs };
    if (o.spent) {
      const date = Object.keys(st.plans)[0];
      st.expenses = [{ id: 'm57-test', date, amount: o.spent, note: 'test', createdAt: Date.now(), mealId: st.plans[date].meals[0]?.id ?? null }];
    }
    localStorage.setItem(k, JSON.stringify(st));
  }, { o });
  await page.reload();
  await page.waitForLoadState('networkidle');
}
const main = (page: Page) => page.locator('.hm-sec', { hasText: 'Bütçene uygun öneriler' });
const area = (page: Page) => page.getByTestId('inceleme-alani');

test('M57 · alerji varken ekran boş kalmaz: büyük kutu ve "Diğer yemekleri incele" yok; "Bütçene uygun diğer yemekler" doğrudan görünür', async ({ page }, info) => {
  test.skip(isSunum(info), 'gerçek katalog içerikleri normal modda');
  await onboardAsGuest(page);
  for (const avoid of [['gluten'], ['dairy'], ['dairy', 'egg', 'nuts']]) {
    await setup(page, { perMeal: 48000, prefs: { avoid } });
    await expect(area(page)).toBeVisible();
    await expect(area(page).getByRole('heading', { name: 'Bütçene uygun diğer yemekler' })).toBeVisible();
    // M57.2 (kullanıcı isteği): ayrı açıklama satırı yok; uyarı her kartın üzerinde
    await expect(page.getByTestId('inceleme-not')).toHaveCount(0);
    await expect(area(page)).not.toContainText('Alerjen bilgileri eksik');
    const n = await area(page).locator('[role="listitem"]').count();
    expect(n, avoid.join()).toBeGreaterThanOrEqual(6);
    // Bilinen ya da olası eşleşme bu alanda yok; M57.3 ile "İçeriği doğrula" da kartta yazmaz
    await expect(area(page).getByTestId('alerjen-durum')).toHaveCount(0);
    await expect(area(page)).not.toContainText('İçeriği doğrula');
    // Kaldırılanlar
    await expect(page.getByTestId('oneri-bos')).toHaveCount(0);
    await expect(page.locator('.home, body').first()).not.toContainText('İçeriği doğrulanmış uygun bir yemek bulamadık');
    await expect(page.getByRole('button', { name: 'Diğer yemekleri incele' })).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(/tanesi belirttiğin içeriklerle|güvenli|alerjine uygun/i);
    // Kişisel öneri başlığı boş bir alanla birlikte gösterilmez
    await expect(main(page)).toHaveCount(0);
  }
  if (isMobile(info)) {
    for (const w of [320, 360, 430]) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.waitForTimeout(150);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${w}px`).toBeLessThanOrEqual(0);
    }
  }
});

test('M57.2 · resmî listede yazmayan alerjen "yok" sayılmaz: yumurta alerjisinde resmî listeli yemekler de ayrı alanda "İçeriği doğrula" ile', async ({ page }, info) => {
  test.skip(isSunum(info), 'gerçek katalog içerikleri normal modda');
  await onboardAsGuest(page);
  await setup(page, { perMeal: 48000, prefs: { avoid: ['egg'] } });
  await expect(area(page)).toBeVisible();
  await expect(main(page), 'kişisel öneri başlığı yok').toHaveCount(0);
  await expect(area(page).getByTestId('alerjen-durum')).toHaveCount(0);
  // Baydöner Tek İskender: resmî listede yumurta yok → değerlendirme "check" (eşleşme yok sayılmaz).
  // M57.3: bu düzey kartta/satırda yazmaz; yemek detayında gösterilir.
  await open(page, '#/venue/bnd-liman-avm-baydoner');
  const row = page.locator('.mi2', { hasText: 'Tek İskender' }).first();
  await expect(row).toBeVisible();
  await expect(row.getByTestId('alerjen-durum')).toHaveCount(0);
  await open(page, '#/discover?tab=dishes');
  await page.locator('.dcard', { has: page.locator('h3', { hasText: /^Tek İskender$/ }) }).first().click();
  const warn = page.getByTestId('yemek-alerjen').getByTestId('alerjen-durum');
  await expect(warn).toHaveAttribute('data-level', 'check');
  await expect(warn.locator('b')).toHaveText('İçeriği doğrula');
});

test('M57.2 · Favoriler, Planım ve Akıllı Sepet: aynı kişisel uyarı; alerji yoksa uyarı yok; tercih değişince yeniden değerlendirilir, ürün silinmez', async ({ page }, info) => {
  test.skip(isSunum(info), 'gerçek katalog içerikleri normal modda');
  await onboardAsGuest(page);
  await setup(page, { perMeal: 90000, prefs: {} });
  // Tek İskender: favorilere ve plana ekle
  await open(page, '#/venue/bnd-liman-avm-baydoner');
  const row = page.locator('.mi2', { hasText: 'Tek İskender' }).first();
  await row.locator('.fav-btn, [aria-label*="avori"]').first().click();
  await row.getByRole('button', { name: /planıma ekle/i }).click();
  const dlg = page.getByRole('dialog', { name: 'Öğün planına ekle' });
  await dlg.getByRole('button', { name: 'Planıma ekle' }).click();
  await expect(dlg).toBeHidden();
  await expect(page.locator('.toast')).toHaveCount(0, { timeout: 9000 });
  const items = () => page.evaluate(() => {
    const st = JSON.parse(Object.entries(localStorage).find(([k]) => /^neysek\.(prototype|sunum)\.v1$/.test(k))![1]);
    return { plan: st.mealItems.length, fav: JSON.stringify(st.favorites).length };
  });
  const before = await items();
  expect(before.plan).toBe(1);
  const check = async (expected: string | null, level?: string) => {
    // Akıllı Sepet
    await open(page, '#/home');
    await page.locator('.mini-cart__btn').click();
    const cart = page.getByRole('dialog', { name: 'Sepetim' });
    await expect(cart.getByTestId('sepet-satir')).toHaveCount(1);
    const inCart = cart.getByTestId('sepet-satir').getByTestId('alerjen-durum');
    if (expected) {
      await expect(inCart).toHaveText(expected);
      await expect(inCart).toHaveAttribute('data-level', level!);
    } else await expect(inCart).toHaveCount(0);
    // Satır düzeni bozulmaz: uyarı satırın içinde, adet düğmeleri görünür
    const g = await cart.getByTestId('sepet-satir').evaluate((el) => ({ line: el.getBoundingClientRect(), flag: el.querySelector('[data-testid="alerjen-durum"]')?.getBoundingClientRect() ?? null, over: el.scrollWidth - el.clientWidth }));
    expect(g.over).toBeLessThanOrEqual(0);
    if (g.flag) expect(g.flag.right).toBeLessThanOrEqual(g.line.right + 0.5);
    await page.keyboard.press('Escape');
    await expect(cart).toBeHidden();
    // Planım
    await open(page, '#/plan');
    const item = page.locator('.pl-item', { hasText: 'Tek İskender' }).first();
    await expect(item).toBeVisible();
    if (expected) await expect(item.getByTestId('alerjen-durum')).toHaveText(expected);
    else await expect(item.getByTestId('alerjen-durum')).toHaveCount(0);
    // Favoriler
    await open(page, '#/library?tab=fav');
    await page.getByRole('tab', { name: /Yemekler|Ürünler/ }).or(page.getByRole('button', { name: /Yemekler|Ürünler/ })).first().click();
    const fav = page.locator('.fav-dish', { hasText: 'Tek İskender' }).first();
    await expect(fav).toBeVisible();
    if (expected) await expect(fav.getByTestId('alerjen-durum')).toHaveText(expected);
    else await expect(fav.getByTestId('alerjen-durum')).toHaveCount(0);
  };
  // Alerji yok → hiçbir ekranda uyarı yok
  await check(null);
  // Tercih ekranından süt alerjisi seçilir → mevcut sepet, plan ve favoriler yeniden değerlendirilir
  await open(page, '#/settings/prefs');
  await page.getByTestId('alerji-dairy').click();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await check('Süt içerir', 'verified');
  expect(await items(), 'hiçbir ürün silinmedi').toEqual(before);
  // Süt yerine yumurta: resmî listede yok → bilinen eşleşme yok; M57.3 ile satırda etiket yazmaz
  await open(page, '#/settings/prefs');
  await page.getByTestId('alerji-dairy').click();
  await page.getByTestId('alerji-egg').click();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await check(null);
  // Alerji kaldırılır → uyarılar kalkar; ürünler yerinde
  await open(page, '#/settings/prefs');
  await page.getByTestId('alerji-egg').click();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await check(null);
  expect(await items()).toEqual(before);
  if (isMobile(info)) {
    await page.setViewportSize({ width: 320, height: 720 });
    await open(page, '#/library?tab=fav');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
});

test('M57 · alerjisi olmayan ve yalnız acı/soğan sevmeyen kullanıcıda ayrı alan ve alerjen etiketi yok; gerçekten bütçe yoksa bütçe uyarısı', async ({ page }) => {
  await onboardAsGuest(page);
  for (const prefs of [{}, { dislike: ['spicy'] }, { dislike: ['onion'] }]) {
    await setup(page, { perMeal: 48000, prefs });
    await expect(page.locator('.hm-rail--dishes').first().locator('[role="listitem"]')).toHaveCount(6);
    await expect(area(page)).toHaveCount(0);
    await expect(page.getByTestId('alerjen-durum')).toHaveCount(0);
  }
  await setup(page, { perMeal: 1000, prefs: { avoid: ['dairy'] } });
  await expect(page.getByTestId('oneri-bos')).toHaveAttribute('data-neden', 'budget');
  await expect(area(page)).toHaveCount(0);
});

test('M57 · resmî Baydöner verisi: menü satırı, yemek kartı ve yemek detayı aynı doğrulanmış uyarıyı verir', async ({ page }, info) => {
  test.skip(isSunum(info), 'gerçek katalog içerikleri normal modda');
  await onboardAsGuest(page);
  await setup(page, { perMeal: 90000, prefs: { avoid: ['dairy'] } });
  await open(page, '#/venue/bnd-liman-avm-baydoner');
  const row = page.locator('.mi2', { hasText: 'Tek İskender' }).first();
  await expect(row.getByTestId('alerjen-durum')).toHaveText('Süt içerir');
  await expect(row.getByTestId('alerjen-durum')).toHaveAttribute('data-level', 'verified');
  // Sayfada adıyla geçmeyen ürün doğrulanmış sayılmaz
  await expect(page.locator('.mi2', { hasText: 'Acılı Atom Tek İskender' }).getByTestId('alerjen-durum')).toHaveAttribute('data-level', 'possible');
  await open(page, '#/discover?tab=dishes');
  const card = page.locator('.dcard', { has: page.locator('h3', { hasText: /^Tek İskender$/ }) }).first();
  await expect(card.getByTestId('alerjen-durum')).toHaveText('Süt içerir');
  await card.click();
  const warn = page.getByTestId('yemek-alerjen').getByTestId('alerjen-durum');
  await expect(warn).toHaveAttribute('data-level', 'verified');
  await expect(warn.locator('b')).toHaveText('Süt içerir');
  await expect(page.getByTestId('yemek-alerjen-liste')).toContainText('Doğrulanmış alerjen');
  // Alerji belirtmeyen kullanıcıya kişisel etiket gösterilmez
  await setup(page, { prefs: {} });
  await open(page, '#/venue/bnd-liman-avm-baydoner');
  await expect(page.locator('.mi2').first()).toBeVisible();
  await expect(page.getByTestId('alerjen-durum')).toHaveCount(0);
});

test('M57.1 · hamburgerli afiş: iki tutar da günlük bütçe (400₺); öğün payı yok; rakam–₺ arası dar; sayarken metin kaymaz', async ({ page }, info) => {
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 8 }));
  await onboardAsGuest(page);
  const first = page.locator('.pb').first();
  for (const [w, daily, text] of (isMobile(info) ? [[320, 40000, '400₺'], [390, 40000, '400₺'], [430, 125000, '1.250₺'], [360, 15000, '150₺']] : [[1280, 40000, '400₺']]) as [number, number, string][]) {
    if (w < 1000) await page.setViewportSize({ width: w, height: 760 });
    await setup(page, { daily });
    // Sayma sırasında "ile" sözcüğünün ve ₺ simgelerinin konumu değişmez (genişlik son değere göre ayrılmıştır)
    await expect(first.locator('.pb-tag .pb__cur')).toBeAttached();
    const samples: number[][] = [];
    for (let i = 0; i < 6; i++) {
      samples.push(await first.evaluate((el) => ['.pb__lead .pb__cur', '.pb-tag .pb__cur', '.pb__accent', '.pb__cta'].map((s) => Math.round(el.querySelector(s)!.getBoundingClientRect().left * 10) / 10)));
      await page.waitForTimeout(90);
    }
    await expect(page.getByTestId('afis-tutar')).toHaveText(text, { timeout: 4000 });
    samples.push(await first.evaluate((el) => ['.pb__lead .pb__cur', '.pb-tag .pb__cur', '.pb__accent', '.pb__cta'].map((s) => Math.round(el.querySelector(s)!.getBoundingClientRect().left * 10) / 10)));
    for (let c = 0; c < 4; c++) expect(Math.max(...samples.map((r) => r[c])) - Math.min(...samples.map((r) => r[c])), `${w}px sütun ${c}`).toBeLessThanOrEqual(0.6);
    await expect(first.locator('.pb-tag')).toHaveText(new RegExp('^Günlük bütçen\\s*' + text.replace('.', '\\.') + '$'));
    await expect(first).not.toContainText(/kahvaltı|öğle|akşam/i);
    const g = await first.evaluate((el) => {
      const r = (s: string) => el.querySelector(s)!.getBoundingClientRect();
      const ink = (s: string) => {
        const range = document.createRange();
        range.selectNodeContents(el.querySelector(s)!);
        return range.getBoundingClientRect();
      };
      return { gap: r('.pb__lead .pb__cur').left - ink('.pb__lead .pb__num').right, tagGap: r('.pb-tag .pb__cur').left - ink('.pb-tag .pb__num').right, tag: r('.pb-tag__in'), tagText: r('.pb-tag b'), hero: el.getBoundingClientRect(), lead: r('.pb__lead'), burger: r('.pb-l--burger') };
    });
    expect(g.gap, `${w}px rakam–₺`).toBeGreaterThanOrEqual(0.5);
    expect(g.gap, `${w}px rakam–₺`).toBeLessThanOrEqual(3.2);
    // Rozet 7° döndürülmüştür: sınır kutuları birbirine biner, ölçüm yaklaşık
    expect(g.tagGap).toBeGreaterThanOrEqual(-2);
    expect(g.tagGap).toBeLessThanOrEqual(3.2);
    expect(g.tag.right, `${w}px rozet afişin içinde`).toBeLessThanOrEqual(g.hero.right + 1);
    expect(g.tagText.left).toBeGreaterThanOrEqual(g.tag.left);
    expect(g.tagText.right).toBeLessThanOrEqual(g.tag.right + 0.5);
    expect(g.lead.right, `${w}px başlık hamburgere taşmaz`).toBeLessThanOrEqual(g.burger.left + g.burger.width * 0.22);
  }
});

test('M57.1 · "Yemekleri gör" günlük bütçe sınırıyla listeler; kullanılabilir bakiye aşılacaksa kartta belirtilir', async ({ page }) => {
  await onboardAsGuest(page);
  await setup(page, { daily: 40000 });
  await page.locator('.pb').first().click({ position: { x: 40, y: 60 } });
  await expect(page).toHaveURL(/#\/discover\?tab=dishes&f=daily/);
  const note = page.getByTestId('gunluk-not');
  await expect(note).toContainText(/Günlük bütçene uygun yemekler: 400\s₺/);
  await expect(note).not.toContainText('bakiyen');
  const prices = async () => page.locator('.dish-grid .price-tag').evaluateAll((els) => els.map((e) => Number((e as HTMLElement).innerText.replace(/[^\d,]/g, '').replace(',', '.'))));
  const p1 = await prices();
  expect(p1.length).toBeGreaterThan(10);
  expect(Math.max(...p1)).toBeLessThanOrEqual(400);
  // Öğün payının (133 ₺) üstündeki yemekler de listede: sınır günlük bütçedir
  expect(p1.some((p) => p > 140)).toBe(true);
  await expect(page.locator('.dish-grid .dfit--over')).toHaveCount(0);
  // 250 ₺ harcama girildi: günlük sınır yine 400; bakiye 150 → bunu aşanlar kartta belirtilir
  await setup(page, { daily: 40000, spent: 25000 });
  await open(page, '#/home');
  await expect(page.getByTestId('afis-tutar')).toHaveText('400₺');
  await page.locator('.pb').first().click({ position: { x: 40, y: 60 } });
  await expect(page.getByTestId('gunluk-not')).toContainText(/Kullanılabilir bakiyen 150\s₺/);
  expect(Math.max(...(await prices()))).toBeLessThanOrEqual(400);
  await expect(page.locator('.dish-grid .dfit--over').first()).toHaveText(/Kalan bakiyeni\s[\d.]+(,\d+)?\s₺\saşar/);
  await expect(page.locator('.dish-grid .dfit--ok').first()).toContainText('Günlük bütçene uygun');
});
