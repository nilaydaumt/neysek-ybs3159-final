// M34–M37 · Marka kimliği ve ana sayfa revizyonu (maskot simgesi, bilgi kutuları, afişler, haftanın ilk 5'i)
import { expect, test, type Page } from '@playwright/test';
import { isMobile, isSunum, onboardAsGuest, open } from './support/app';

const idx = (page: Page) => page.locator('.hm-car__dot.is-on').evaluate((el) => [...el.parentElement!.children].indexOf(el));
const settle = (page: Page) => page.waitForTimeout(450);

test('M34 · alt menüde maskot yüzü: pasifte tek renk, etkinken renkli; ana sayfa asistan kartında maskot; parıltı ikonu yok', async ({ page }) => {
  await onboardAsGuest(page);
  const tab = page.locator('.bottom-nav__item').nth(3);
  await expect(tab).toHaveText('Yemek AI');
  // Sekme adı tek satır (dar ekranda bölünmez)
  expect(await tab.locator('.bottom-nav__label').evaluate((e) => e.getClientRects().length)).toBe(1);
  await expect(tab.locator('svg.mascot-icon--mono')).toHaveCount(1);
  // Pasif sekme diğer pasif sekmelerle aynı tonda
  const colors = await page.locator('.bottom-nav__item:not(.is-active)').evaluateAll((els) => els.map((e) => getComputedStyle(e.querySelector('svg')!).color));
  expect(new Set(colors).size).toBe(1);
  // Küçük boyutta okunur: en az 24 px, esnetilmemiş (kare)
  const box = (await tab.locator('svg').boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(24);
  expect(Math.abs(box.width - box.height)).toBeLessThan(0.6);
  // Ana sayfadaki asistan kartı: maskot (süsleme), oranı korunmuş
  const mc = page.locator('.hm-assist .mascot');
  await expect(mc).toHaveCount(1);
  const mb = (await mc.boundingBox())!;
  expect(Math.abs(mb.height / mb.width - 1.12)).toBeLessThan(0.03);
  await tab.click();
  await expect(page).toHaveURL(/#\/assistant/);
  await expect(page.locator('.bottom-nav__item').nth(3).locator('svg.mascot-icon--color')).toHaveCount(1);
  await expect(page.locator('.bubble__avatar svg.mascot-icon').first()).toBeVisible();
  // Asistan ekranındaki asıl maskot tek ve erişilebilir adıyla duruyor
  await expect(page.getByTestId('asistan-maskot')).toHaveCount(1);
});

test('M35 · ana sayfada bilgi kutusu yok; küçük not Gizlilik ve güvenlik → "Veriler hakkında" bölümüne götürür', async ({ page }, info) => {
  await onboardAsGuest(page);
  await expect(page.locator('.hm-info, .demo-note')).toHaveCount(0);
  const note = page.getByTestId('veri-notu');
  await expect(note).toHaveText(isSunum(info) ? 'Sunum sürümü · puan ve yorumlar örnektir' : 'Fiyatlar ve puanlar hakkında');
  expect((await note.boundingBox())!.height).toBeLessThanOrEqual(44);
  await note.click();
  await expect(page).toHaveURL(/#\/settings\/privacy/);
  const about = page.getByTestId('veriler-hakkinda');
  await expect(about).toBeInViewport();
  await expect(about).toContainText('tahmini fiyatlarla');
  await expect(about).toContainText(isSunum(info) ? 'örnek değerlendirmelerdir' : '“Örnek” etiketlidir');
  await expect(about).toContainText('Yemek görselleri temsilidir');
  for (const h of ['#/profile', '#/discover']) {
    await open(page, h);
    await expect(page.locator('.demo-note')).toHaveCount(0);
  }
});

test('M35 · KVKK metni: taslak durumu üstte görünür, sürüm numarası sayfanın altında', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/legal/aydinlatma');
  await expect(page.locator('.topbar, header').first()).not.toContainText('Sürüm');
  const status = page.getByTestId('belge-durum');
  await expect(status).toHaveText('Taslak metin');
  await expect(status).toBeInViewport();
  await expect(page.locator('.legal__draft').first()).toContainText('TASLAKTIR');
  const ver = page.getByTestId('belge-surum');
  await expect(ver).toContainText(/Sürüm \d{4}-\d{2}-\d{2}/);
  const order = await page.evaluate(() => {
    const v = document.querySelector('[data-testid="belge-surum"]')!;
    const last = [...document.querySelectorAll('.legal section')].pop()!;
    return !!(last.compareDocumentPosition(v) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(order, 'sürüm satırı son bölümden sonra').toBe(true);
});

test('M36 → M50 · beş afiş: eşit ölçü (2,3:1), 320–430 px taşma ve çakışma yok, göstergeler konumu izler', async ({ page }, info) => {
  await onboardAsGuest(page);
  const car = page.getByTestId('afisler');
  await expect(car.locator('.hm-car__slide')).toHaveCount(5);
  await expect(car.locator('.hm-car__dot')).toHaveCount(5);
  await expect(car.locator('.hm-car__slide').first().getByRole('heading', { level: 1 })).toBeVisible();
  for (const w of isMobile(info) ? [320, 360, 390, 430] : [1280]) {
    if (w < 1000) await page.setViewportSize({ width: w, height: 800 });
    await car.locator('.hm-car__dot').first().click();
    await settle(page);
    const sizes = await car.locator('.pb').evaluateAll((els) => els.map((e) => [Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)].join('x')));
    expect(new Set(sizes).size, `${w}px: afiş ölçüleri eşit (${sizes})`).toBe(1);
    const [bw, bh] = sizes[0].split('x').map(Number);
    expect(Math.abs(bw / bh - 2.3), `${w}px: oran 2,3:1 (${sizes[0]})`).toBeLessThan(0.03);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${w}px: sayfa yatay kaymaz`).toBeLessThanOrEqual(0);
    for (let i = 0; i < 5; i++) {
      await car.locator('.hm-car__dot').nth(i).click();
      await settle(page);
      expect(await idx(page), `${w}px: gösterge ${i + 1}`).toBe(i);
      const m = await car.locator('.hm-car__slide').nth(i).evaluate((sl) => {
        const hero = sl.querySelector('.pb')!.getBoundingClientRect();
        const app = document.querySelector('.app')!.getBoundingClientRect();
        const rangeOf = (e: Element) => {
          const range = document.createRange();
          range.selectNodeContents(e);
          return range.getBoundingClientRect();
        };
        const texts = [...sl.querySelectorAll('.pb__lead, .pb__accent > span, .pb__cta')].map(rangeOf);
        const cta = sl.querySelector('.pb__cta')!.getBoundingClientRect();
        // Görsel alanındaki nesneler (kısa süre görünüp kaybolan vurgu çizgileri hariç)
        const visuals = [...sl.querySelectorAll('.pb__art > :not(.pb-sparks)')].map((e) => e.getBoundingClientRect());
        const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
        return {
          centered: Math.abs(hero.left + hero.width / 2 - (app.left + app.width / 2)) < 2,
          textInside: [...texts, cta].every((t) => t.left >= hero.left && t.right <= hero.right && t.top >= hero.top - 1 && t.bottom <= hero.bottom + 1),
          overlap: [...texts, cta].some((t) => visuals.some((v) => hit(t, v))),
          wrapped: [...sl.querySelectorAll<HTMLElement>('.pb__lead, .pb__accent, .pb__cta')].some((e) => e.offsetHeight > parseFloat(getComputedStyle(e).fontSize) * 2.2),
          ready: sl.querySelector('.pb')!.classList.contains('is-ready'),
        };
      });
      expect(m.centered, `${w}px afiş ${i + 1}: görünür alanda ortalı`).toBe(true);
      expect(m.textInside, `${w}px afiş ${i + 1}: yazı ve düğme afişin içinde`).toBe(true);
      expect(m.overlap, `${w}px afiş ${i + 1}: yazı ile görsel çakışmaz`).toBe(false);
      expect(m.wrapped, `${w}px afiş ${i + 1}: başlık ve düğme satırı bölünmez`).toBe(false);
      expect(m.ready, `${w}px afiş ${i + 1}: görsel alanı hazır`).toBe(true);
    }
  }
});

test('M36 → M50 · afişe dokunmak doğru ekrana götürür (bütçeye uygun yemekler, asistan, Planım, bütçe, sepet)', async ({ page }) => {
  await onboardAsGuest(page);
  const targets: RegExp[] = [/#\/discover\?tab=dishes&f=daily/, /#\/assistant/, /#\/plan/, /#\/plan/];
  for (const [i, url] of targets.entries()) {
    await open(page, '#/home');
    await page.locator('.hm-car__dot').nth(i).click();
    await settle(page);
    await page.locator('.hm-car__slide').nth(i).click({ position: { x: 40, y: 60 } });
    await expect(page, `afiş ${i + 1}`).toHaveURL(url);
    // 1. afiş: Keşfet → Yemekler sekmesi, "bütçeme uygun" süzgeci açık
    if (i === 0) await expect(page.getByRole('tab', { name: /Yemekler/ })).toHaveAttribute('aria-selected', 'true');
  }
  // 5. afiş sayfa değiştirmez: M49 sepet penceresini açar (sepet boşken boş durum)
  await open(page, '#/home');
  await page.locator('.hm-car__dot').nth(4).click();
  await settle(page);
  await page.locator('.hm-car__slide').nth(4).click({ position: { x: 40, y: 60 } });
  await expect(page).toHaveURL(/#\/home/);
  await expect(page.getByTestId('sepet-bos')).toBeVisible();
});

test('M36 → M50 · masaüstü: fareyle sürükleme afişi değiştirir ve tıklama sayılmaz; klavye ile gezilir', async ({ page }, info) => {
  test.skip(isMobile(info), 'fare ve klavye');
  await onboardAsGuest(page);
  // Sürüklemeden önce ekran tam açılmış olsun (yükleme örtüsü kalkmış, yerleşim oturmuş)
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.app-main.is-gated')).toHaveCount(1);
  await page.waitForTimeout(300);
  const track = page.locator('.hm-car__track');
  const b = (await track.boundingBox())!;
  const y = b.y + b.height / 2;
  await page.mouse.move(b.x + b.width * 0.7, y);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.45, y, { steps: 6 });
  await page.mouse.move(b.x + b.width * 0.25, y, { steps: 6 });
  await page.mouse.up();
  await settle(page);
  await expect(page, 'sürükleme tıklama sayılmaz').toHaveURL(/#\/home/);
  expect(await idx(page)).toBe(1);
  // Ters yöne sürükleme de çalışır
  await page.mouse.move(b.x + b.width * 0.3, y);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.55, y, { steps: 6 });
  await page.mouse.move(b.x + b.width * 0.75, y, { steps: 6 });
  await page.mouse.up();
  await settle(page);
  await expect(page).toHaveURL(/#\/home/);
  expect(await idx(page)).toBe(0);
  // Klavye: ← → Home End; Enter afişi açar
  await page.locator('.hm-car__slide').nth(0).focus();
  await page.keyboard.press('ArrowRight');
  await settle(page);
  expect(await idx(page)).toBe(1);
  await page.keyboard.press('ArrowRight');
  await settle(page);
  expect(await idx(page)).toBe(2);
  await page.keyboard.press('End');
  await settle(page);
  expect(await idx(page)).toBe(4);
  await page.keyboard.press('Home');
  await settle(page);
  expect(await idx(page)).toBe(0);
  await page.keyboard.press('ArrowRight');
  await settle(page);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/assistant/);
});

test('M36 → M50 · otomatik geçiş: 6 sn’de bir; etkileşimde 12 sn bekleyip sürer; duraklatılabilir; hareketi azaltmada hiç başlamaz', async ({ page }) => {
  test.setTimeout(120_000);
  // Test makinesi 2 çekirdeklidir; uygulama bunu düşük donanım sayıp hareketi kapatır (M50). Sıradan bir cihaz taklit edilir.
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 8 }));
  // Varsayılan test ortamı "hareketi azalt" → otomatik geçiş ve nesne hareketi kapalı, duraklat düğmesi gereksiz
  await onboardAsGuest(page);
  const car = page.getByTestId('afisler');
  await expect(car).toHaveAttribute('data-auto', 'off');
  await expect(car).toHaveAttribute('data-motion', 'off');
  await expect(page.getByTestId('afis-duraklat')).toHaveCount(0);
  await page.waitForTimeout(6800);
  expect(await idx(page), 'hareketi azaltmada afiş kendiliğinden değişmez').toBe(0);
  expect(await page.locator('.pb.is-play').count(), 'hareketi azaltmada nesne hareketi yok').toBe(0);
  // Hareket serbest: 6 sn sonra sıradaki afiş
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(car).toHaveAttribute('data-auto', 'on');
  expect(await idx(page)).toBe(0);
  await page.waitForTimeout(4000);
  expect(await idx(page), '6 sn dolmadan değişmez').toBe(0);
  await expect.poll(() => idx(page), { timeout: 5000 }).toBe(1);
  await expect.poll(() => idx(page), { timeout: 8000 }).toBe(2);
  // Etkileşim: göstergeye dokunmak otomatik geçişi 12 sn bekletir, sonra kendiliğinden sürer
  await page.locator('.hm-car__dot').nth(3).click();
  await expect(car).toHaveAttribute('data-auto', 'hold');
  await expect.poll(() => idx(page)).toBe(3);
  await page.waitForTimeout(9000);
  expect(await idx(page), 'bekleme süresinde (12 sn) değişmez').toBe(3);
  await expect(car).toHaveAttribute('data-auto', 'on', { timeout: 5000 });
  // Son afişten ilkine döner
  await expect.poll(() => idx(page), { timeout: 8000 }).toBe(4);
  await expect.poll(() => idx(page), { timeout: 8000 }).toBe(0);
  // Duraklat: tamamen durur; sürdür: yeniden başlar
  const pause = page.getByTestId('afis-duraklat');
  await pause.click();
  await expect(pause).toHaveAttribute('aria-pressed', 'true');
  await expect(car).toHaveAttribute('data-auto', 'off');
  const at = await idx(page);
  await page.waitForTimeout(7000);
  expect(await idx(page), 'duraklatılınca kendiliğinden değişmez').toBe(at);
  await pause.click();
  await expect(car).not.toHaveAttribute('data-auto', 'off');
  // Ekrandan ayrılıp dönünce hata yok (zamanlayıcı temizlenir), afişler yerinde
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, '#/plan');
  await page.waitForTimeout(6500);
  await open(page, '#/home');
  await expect(page.locator('.hm-car__slide')).toHaveCount(5);
  expect(errors).toEqual([]);
});

test('M36/M33 → M50 · ilk afiş öncelikli; ekran kapısı diğer afişleri beklemez; görseller ikinci kez indirilmez', async ({ page }) => {
  const hits = new Map<string, number>();
  page.on('request', (r) => {
    if (r.resourceType() === 'image') hits.set(r.url(), (hits.get(r.url()) ?? 0) + 1);
  });
  await onboardAsGuest(page);
  await expect(page.locator('.app-main.is-gated')).toHaveCount(1);
  const first = page.locator('.hm-car__slide').first().locator('.pb-l--burger img');
  await expect(first).toHaveAttribute('fetchpriority', 'high');
  expect(await first.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  // Diğer afişlerin görselleri arka planda hazırlanır: geçişte bekleme/boş alan yok
  const imgs = page.locator('.pb__art img');
  await expect.poll(() => imgs.evaluateAll((is) => (is as HTMLImageElement[]).every((i) => i.complete && i.naturalWidth > 0)), { timeout: 8000 }).toBe(true);
  for (let i = 1; i < 5; i++) {
    await page.locator('.hm-car__dot').nth(i).click();
    await settle(page);
    await expect(page.locator('.pb').nth(i)).toHaveClass(/is-ready/);
  }
  const urls = await imgs.evaluateAll((is) => (is as HTMLImageElement[]).map((i) => i.currentSrc));
  expect(new Set(urls).size, 'afişlerde farklı görseller').toBeGreaterThanOrEqual(5);
  for (const u of new Set(urls)) expect(hits.get(u) ?? 0, u).toBeLessThanOrEqual(1);
});

test('M37 · sunum sürümü: ilk 5, bölüm düzeyinde "Örnek veriler" ibaresi, kartta kutucuk yok', async ({ page }, info) => {
  test.skip(!isSunum(info), 'sunum modu');
  await onboardAsGuest(page);
  const sec = page.getByTestId('haftalik');
  await expect(sec.getByTestId('haftalik-demo')).toHaveText('Örnek veriler');
  const n = await sec.locator('.hm-weekly').count();
  expect(n).toBeGreaterThanOrEqual(1);
  expect(n).toBeLessThanOrEqual(5);
  await expect(sec.locator('em')).toHaveCount(0);
  const scores = await sec.locator('.hm-weekly__score').evaluateAll((els) => els.map((e) => Number(e.textContent!.replace('★', '').trim().replace(',', '.'))));
  expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  await sec.locator('.hm-weekly').first().click();
  await expect(page).toHaveURL(/#\/venue\//);
});
