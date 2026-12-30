// M50 · Animasyonlu ana sayfa afişleri: dinamik bütçe metni, hareketin bir kez oynaması, sepet bütünleşmesi, erişilebilirlik.
// (Beş afişin ölçü/taşma/yönlendirme/otomatik geçiş denetimleri m34-m37 ve m43-m45 dosyalarındaki M50'ye uyarlanmış testlerdedir.)
import { expect, test, type Page } from '@playwright/test';
import { isMobile, onboardAsGuest, open } from './support/app';

const idx = (page: Page) => page.locator('.hm-car__dot.is-on').evaluate((el) => [...el.parentElement!.children].indexOf(el));
/**
 * Kayıtlı misafir verisinde GÜNLÜK bütçeyi (kuruş) ayarlar (öğünlere eşit böler) ve sayfayı yeniden açar.
 * M57.1: afişteki iki tutar da günlük bütçedir; öğün bütçesi afişte kullanılmaz.
 */
async function setBudget(page: Page, kurus: number) {
  await page.evaluate((b) => {
    const k = Object.keys(localStorage).find((x) => /^neysek\.(prototype|sunum)\.v1$/.test(x))!;
    const st = JSON.parse(localStorage.getItem(k)!);
    const fix = (meals: { kind: string; planned: number }[]) => {
      const eaters = meals.filter((m) => m.kind !== 'reserve');
      for (const m of meals) m.planned = m.kind === 'reserve' ? 0 : Math.floor(b / eaters.length / 100) * 100;
      return b;
    };
    st.defaultBudget = fix(st.template ?? []) || st.defaultBudget;
    for (const d of Object.keys(st.plans ?? {})) st.plans[d].budget = fix(st.plans[d].meals);
    localStorage.setItem(k, JSON.stringify(st));
  }, kurus);
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('afisler')).toBeVisible();
}
const first = (page: Page) => page.locator('.hm-car__slide').first();
/** Test makinesi 2 çekirdeklidir ve uygulama bunu "düşük donanım" sayıp hareketi kapatır; sıradan bir telefonu taklit eder */
const ordinaryDevice = (page: Page, cores = 8) => page.addInitScript((n) => Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => n }), cores);

test('M50 · bütçe afişi tutarı bütçe sisteminden alır; harcama girilince kalan tutar yazılır', async ({ page }) => {
  await onboardAsGuest(page);
  // M57.1: günlük bütçe 300 ₺ (öğün payı 100 ₺) → afişin İKİ tutarı da 300₺; öğün bütçesi afişte yok
  await setBudget(page, 30000);
  await expect(page.getByTestId('afis-tutar')).toHaveText('300₺');
  await expect(first(page).getByRole('heading', { level: 1 })).toHaveAccessibleName('300 ₺ ile ne yesek?');
  await expect(first(page).locator('.pb-tag')).toHaveText(/Günlük bütçen\s*300₺/);
  await expect(first(page)).not.toContainText(/100\s?₺|kahvaltı|öğle|akşam/i);
  await setBudget(page, 18750);
  await expect(page.getByTestId('afis-tutar')).toHaveText('187₺');
  await expect(first(page).locator('.pb-tag')).toContainText('187₺');
  await first(page).click({ position: { x: 40, y: 60 } });
  await expect(page).toHaveURL(/#\/discover\?tab=dishes&f=daily/);
  await expect(page.getByRole('tab', { name: /Yemekler/ })).toHaveAttribute('aria-selected', 'true');
  // Açılan liste günlük bütçe sınırını kullanır
  await expect(page.getByTestId('gunluk-not')).toContainText('187,50 ₺');
});

test('M50 · bütçe tükendiğinde yemek önerisi yapılmaz; afiş bütçe ekranına götürür', async ({ page }) => {
  await onboardAsGuest(page);
  // Bütçeden büyük bir harcama: kalan ≤ 0
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => /^neysek\.(prototype|sunum)\.v1$/.test(x))!;
    const st = JSON.parse(localStorage.getItem(k)!);
    const date = Object.keys(st.plans)[0];
    st.expenses = [{ id: 'm50-test', date, amount: 99900, note: 'test', createdAt: Date.now(), mealId: st.plans[date].meals[0]?.id ?? null }];
    localStorage.setItem(k, JSON.stringify(st));
  });
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('afis-tutar')).toHaveCount(0);
  await expect(first(page).locator('.pb__title')).toHaveText(/Bugünkü bütçen\s*doldu/);
  await expect(first(page).locator('.pb__cta')).toContainText('Bütçemi gör');
  await expect(first(page)).not.toContainText('ne yesek');
  await expect(first(page).locator('.pb-tag')).toHaveCount(0);
  await first(page).click({ position: { x: 40, y: 60 } });
  await expect(page).toHaveURL(/#\/plan/);
});

test('M50 · çok uzun tutar: 320–430 px’te tek satır, afişin içinde, görsele girmiyor', async ({ page }, info) => {
  test.skip(!isMobile(info), 'dar ekran');
  await onboardAsGuest(page);
  for (const kurus of [1234500, 12345600, 123456700]) {
    await setBudget(page, kurus);
    for (const w of [320, 360, 390, 430]) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.waitForTimeout(200);
      const g = await first(page).evaluate((el) => {
        const r = (s: string) => el.querySelector(s)!.getBoundingClientRect();
        const lead = el.querySelector<HTMLElement>('.pb__lead')!;
        const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
        const layers = [...el.querySelectorAll('.pb-l, .pb-tag')].map((e) => e.getBoundingClientRect());
        return { hero: r('.pb'), lead: r('.pb__lead'), photo: r('.pb-l--burger'), tag: r('.pb-tag'), fs: parseFloat(getComputedStyle(lead).fontSize), text: lead.textContent, overlap: layers.some((l) => hit(l, r('.pb__lead'))) };
      });
      const tag = `${kurus / 100} ₺ · ${w}px`;
      expect(g.lead.height, `${tag}: tek satır (${g.text})`).toBeLessThan(g.fs * 1.6);
      expect(g.lead.left, tag).toBeGreaterThanOrEqual(g.hero.left);
      expect(g.lead.right, `${tag}: görsele girmiyor`).toBeLessThanOrEqual(g.photo.left);
      expect(g.overlap, `${tag}: hiçbir görsel katmanı tutarın üzerine gelmiyor`).toBe(false);
      expect(g.tag.right, `${tag}: etiket afişin içinde`).toBeLessThanOrEqual(g.hero.right + 0.5);
      expect(g.tag.left, `${tag}: etiket yazıya girmiyor`).toBeGreaterThanOrEqual(g.lead.right);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), tag).toBeLessThanOrEqual(0);
    }
  }
});

test('M50 · hareket: etkin afiş bir kez oynar ve sabitlenir; gizli afişlerde hareket yok; tutar sayarak gelir; metin hareket etmez', async ({ page }) => {
  test.setTimeout(60_000);
  await ordinaryDevice(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await onboardAsGuest(page);
  await page.reload();
  await page.waitForLoadState('networkidle');
  const car = page.getByTestId('afisler');
  await expect(car).toHaveAttribute('data-motion', 'on');
  await setBudget(page, 30000);
  // Duraklat: otomatik geçiş karışmasın
  await page.getByTestId('afis-duraklat').click();
  // İlk afiş oynuyor (ya da az önce bitti); yalnız bir afiş oynar
  expect(await page.locator('.pb.is-play').count()).toBeLessThanOrEqual(1);
  // Sayma hareketi gerçek değerde biter
  await expect(page.getByTestId('afis-tutar')).toHaveText('300₺', { timeout: 4000 });
  await expect(page.locator('.pb.is-play')).toHaveCount(0, { timeout: 5000 });
  // Sabit durumda çalışan afiş animasyonu yok (maskotun kendi bekleme animasyonu hariç)
  const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && (a as CSSAnimation).animationName?.startsWith('pb')).length);
  expect(await running()).toBe(0);
  // Henüz gösterilmemiş afişler ilk karede bekler (duraklatılmış); hiçbirinde çalışan hareket yok
  await expect(page.locator('.pb.is-pre')).toHaveCount(4);
  // 3. afişe geç: yalnız o oynar; metin ve düğmede animasyon yok
  await page.locator('.hm-car__dot').nth(2).click();
  await expect(page.locator('.pb--plan.is-play')).toHaveCount(1);
  expect(await page.locator('.pb.is-play').count()).toBe(1);
  const where = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.playState === 'running' && (a as CSSAnimation).animationName?.startsWith('pb'))
      .map((a) => {
        const t = (a.effect as KeyframeEffect).target as Element;
        return { inPlay: !!t.closest('.pb.is-play'), inText: !!t.closest('.pb__text'), iter: a.effect!.getComputedTiming().iterations };
      }),
  );
  expect(where.length).toBeGreaterThan(0);
  expect(where.every((x) => x.inPlay && !x.inText && x.iter === 1), JSON.stringify(where)).toBe(true);
  await expect(page.locator('.pb.is-play')).toHaveCount(0, { timeout: 5000 });
  expect(await running()).toBe(0);
  // Aynı afişe dönünce yeniden oynamaz (bir kez)
  await page.locator('.hm-car__dot').nth(0).click();
  await page.waitForTimeout(600);
  await page.locator('.hm-car__dot').nth(2).click();
  await page.waitForTimeout(600);
  expect(await page.locator('.pb.is-play').count()).toBe(0);
  expect(await idx(page)).toBe(2);
  // Duraklat düğmesi göstergelerin dokunma alanını kapatmaz: her göstergeye basılabilir; göstergeler ortalı kalır
  for (const i of [4, 3, 0]) {
    await page.locator('.hm-car__dot').nth(i).click({ timeout: 3000 });
    await expect.poll(() => idx(page)).toBe(i);
  }
  const mid = await page.evaluate(() => {
    const d = document.querySelector('.hm-car__dots')!.getBoundingClientRect();
    const c = document.querySelector('[data-testid=afisler]')!.getBoundingClientRect();
    return Math.abs(d.left + d.width / 2 - (c.left + c.width / 2));
  });
  expect(mid).toBeLessThan(2);
});

test('M50 · sepet afişi M49 sepetini açar; sepetteki ürün sayısı afişte görünür', async ({ page }) => {
  await onboardAsGuest(page);
  // Sepet boşken sayı rozeti yok (yanıltıcı sayı gösterilmez)
  const bag = page.locator('.pb--sepet .pb-count b');
  await expect(bag).toHaveCount(0);
  await open(page, '#/venue/bnd-palas-kahve');
  const btn = page.locator('.mi2').getByRole('button', { name: /planıma ekle/i }).first();
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  const dlg = page.getByRole('dialog', { name: 'Öğün planına ekle' });
  await dlg.getByRole('button', { name: 'Planıma ekle' }).click();
  await expect(dlg).toBeHidden();
  await open(page, '#/home');
  await expect(bag).toHaveText('1');
  await page.locator('.hm-car__dot').nth(4).click();
  await page.waitForTimeout(450);
  await page.locator('.hm-car__slide').nth(4).click({ position: { x: 40, y: 60 } });
  const cart = page.getByRole('dialog', { name: 'Sepetim' });
  await expect(cart).toBeVisible();
  await expect(page.getByTestId('sepet-grup')).toContainText('Palas Kahve');
  await expect(page).toHaveURL(/#\/home/);
});

test('M50 · erişilebilirlik ve yerleşim: afişler bağlantı, başlıklar gerçek metin, göstergeler küçük, büyük ok yok, Türkçe karakterler tam', async ({ page }) => {
  await onboardAsGuest(page);
  await setBudget(page, 30000);
  const car = page.getByTestId('afisler');
  await expect(car).toHaveAttribute('aria-roledescription', 'afiş alanı');
  const labels = await car.locator('.hm-car__slide').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  expect(labels).toEqual([
    'Günlük bütçenle ne yesek? Günlük bütçene uygun yemekleri gör (1 / 5)',
    'Sen söyle, ben bulayım! Yemek Asistanı’nı aç (2 / 5)',
    'Öğünlerini planla. Planım’ı aç (3 / 5)',
    'Harcamalarını takip et. Bütçemi gör (4 / 5)',
    'Yemeğini seç, siparişe geç. Sepetimi aç (5 / 5)',
  ]);
  // Başlık ve düğme metinleri DOM'da gerçek metin (görsele gömülü değil)
  const texts = await car.locator('.pb__text').evaluateAll((els) => els.map((e) => (e as HTMLElement).innerText.replace(/\s+/g, ' ').trim()));
  expect(texts).toEqual(['300₺ ile ne yesek? Yemekleri gör →', 'Sen söyle, ben bulayım! Asistana sor →', 'Öğünlerini planla Planımı aç →', 'Harcamalarını takip et Bütçemi gör →', 'Yemeğini seç, siparişe geç Sepetime git →']);
  // Görsel alanı ekran okuyucudan gizli; görsellerin alt metni boş
  await expect(car.locator('.pb__art[aria-hidden="true"]')).toHaveCount(5);
  // Göstergeler: etkin olan uzun çizgi, diğerleri küçük nokta; büyük ok düğmesi yok
  const dots = await car.locator('.hm-car__dot').evaluateAll((els) => els.map((e) => [Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]));
  expect(dots[0][0]).toBeGreaterThan(dots[1][0] * 2);
  for (const d of dots) expect(d[1]).toBeLessThanOrEqual(8);
  await expect(car.getByRole('button', { name: /önceki|sonraki/i })).toHaveCount(0);
  // Köşe yuvarlaklığı 18–22 px
  const radius = await car.locator('.pb').first().evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius));
  expect(radius).toBeGreaterThanOrEqual(18);
  expect(radius).toBeLessThanOrEqual(22);
  // Afişin altındaki bölümler yerinde (Haftanın Öğrenci Dostu ayrı kart olarak durur)
  await expect(page.getByTestId('haftalik')).toBeVisible();
  const order = await page.evaluate(() => document.querySelector('[data-testid=afisler]')!.compareDocumentPosition(document.querySelector('[data-testid=haftalik]')!) & Node.DOCUMENT_POSITION_FOLLOWING);
  expect(order).toBeTruthy();
});

test('M50 · dikey kaydırma afiş üzerinde başlayınca sayfa kayar (yatay kaydırmayla çakışmaz)', async ({ page }, info) => {
  test.skip(!isMobile(info), 'dokunmatik');
  await onboardAsGuest(page);
  const touch = await page.locator('.hm-car__track').evaluate((e) => getComputedStyle(e).touchAction);
  // Tarayıcının doğal kaydırması: yatay hareket afişi, dikey hareket sayfayı kaydırır (dikey kaydırma kilitlenmez)
  expect(touch === 'auto' || touch.includes('pan-y')).toBe(true);
  expect(await page.locator('.hm-car__track').evaluate((e) => getComputedStyle(e).overflowY)).not.toBe('scroll');
});

test('M50 · düşük donanımlı cihaz: hareket ve otomatik geçiş kapalı, afişler sabit kompozisyonla tam görünür', async ({ page }) => {
  await ordinaryDevice(page, 2);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await onboardAsGuest(page);
  await setBudget(page, 30000);
  const car = page.getByTestId('afisler');
  await expect(car).toHaveAttribute('data-motion', 'off');
  await expect(car).toHaveAttribute('data-auto', 'off');
  await expect(page.getByTestId('afis-tutar')).toHaveText('300₺');
  await page.waitForTimeout(1200);
  expect(await page.locator('.pb.is-play').count()).toBe(0);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => (a as CSSAnimation).animationName?.startsWith('pb')).length)).toBe(0);
  // Sabit kompozisyon eksiksiz: her afişin görsel alanı görünür
  for (let i = 0; i < 5; i++) await expect(page.locator('.pb').nth(i)).toHaveClass(/is-ready/);
  expect(await page.locator('.pb__art').evaluateAll((els) => els.every((e) => getComputedStyle(e).opacity === '1'))).toBe(true);
});
