// M49 · Akıllı sepet (Planım'ın hızlı görünümü), platform seçimi ve sipariş dönüşü.
// Dış siteler testte gerçek olarak açılmaz: istekler yerelde karşılanır; yalnız doğru adrese gidildiği denetlenir.
import { expect, test, type Page } from '@playwright/test';
import { onboardAsGuest, open } from './support/app';

const BK = 'bnd-liman-avm-burger-king';
const PALAS = 'bnd-palas-kahve';
const ARBYS = 'bnd-liman-avm-arbys';
const tl = (s: string | null) => Number((s ?? '').replace(/[^\d,−-]/g, '').replace(',', '.').replace('−', '-'));

async function addFromMenu(page: Page, venue: string, nth = 0) {
  if (!page.url().includes(venue)) await open(page, '#/venue/' + venue);
  const btn = page.locator('.mi2').getByRole('button', { name: /planıma ekle/i }).nth(nth);
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  const dlg = page.getByRole('dialog', { name: 'Öğün planına ekle' });
  await dlg.getByRole('button', { name: 'Planıma ekle' }).click();
  await expect(dlg).toBeHidden();
}
const cartBtn = (page: Page) => page.getByTestId('sepet-dugme').first();
const openCart = async (page: Page) => {
  await cartBtn(page).click();
  await expect(page.getByRole('dialog', { name: 'Sepetim' })).toBeVisible();
};
/** Uygulamadan çıkıp geri dönmeyi taklit eder (pencere odağı) */
const leaveAndReturn = (page: Page) =>
  page.evaluate(() => {
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new Event('focus'));
  });
/** Pencere içinde hiçbir öğe ekranın dışına taşmaz (görseller yüklenirken oluşan anlık durum için kısa süre beklenir) */
const noOverflow = async (page: Page) =>
  expect
    .poll(
      () =>
        page.evaluate(() => {
          const w = window.innerWidth;
          const bad = [...document.querySelectorAll('.sheet *')].filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && (r.right > w + 0.5 || r.left < -0.5);
          }).length;
          return { page: Math.max(0, document.documentElement.scrollWidth - w), bad };
        }),
      { timeout: 3000 },
    )
    .toEqual({ page: 0, bad: 0 });
/** Kayıtlı plan ve harcamaların özeti (cihazdaki kayıttan) */
const saved = (page: Page) =>
  page.evaluate(() => {
    const raw = Object.entries(localStorage).find(([k]) => /^neysek\.(prototype|sunum)\.v1$/.test(k))?.[1];
    const st = raw ? JSON.parse(raw) : {};
    return JSON.stringify({ items: (st.mealItems ?? []).map((i: { id: string; status: string; price: number }) => [i.id, i.status, i.price]), expenses: st.expenses ?? [], plans: st.plans ?? {} });
  });

test.beforeEach(async ({ context }) => {
  // Sipariş platformlarına gerçek istek gitmez
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(tiklagelsin\.com|getir\.com|migros\.com\.tr|yemeksepeti\.com|tgoyemek\.com)\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>platform</title>' }));
});

test('M49 · boş sepet: rozet yok, maskotlu boş durum, iki düğme doğru yere götürür', async ({ page }) => {
  await onboardAsGuest(page);
  await expect(cartBtn(page)).toBeVisible();
  await expect(page.getByTestId('sepet-adet')).toHaveCount(0);
  await openCart(page);
  const empty = page.getByTestId('sepet-bos');
  await expect(empty).toContainText('Sepetin henüz boş');
  await expect(empty).toContainText('Bugün ne yemek istersin?');
  await expect(empty.locator('.mascot, svg').first()).toBeVisible();
  await noOverflow(page);
  await page.getByTestId('bos-kesfet').click();
  await expect(page).toHaveURL(/#\/discover/);
  await expect(page.getByRole('tab', { name: 'Yemekler' })).toHaveAttribute('aria-selected', 'true');
  await openCart(page);
  await page.getByTestId('bos-asistan').click();
  await expect(page).toHaveURL(/#\/assistant/);
});

test('M49 · sepet düğmesi Ana Sayfa, Keşfet, restoran ve yemek detayında var; alt menüye yeni sekme eklenmedi', async ({ page }) => {
  await onboardAsGuest(page);
  await expect(page.locator('.hm__top').getByTestId('sepet-dugme')).toBeVisible();
  await expect(page.locator('nav.bottom-nav a, nav.bottom-nav button, .bottom-nav [role=link], .bnav a, .bnav button')).toHaveCount(5);
  await open(page, '#/discover');
  await expect(page.locator('.topbar').getByTestId('sepet-dugme')).toBeVisible();
  await open(page, '#/venue/' + BK);
  await expect(page.locator('.detail__hero-bar').getByTestId('sepet-dugme')).toBeVisible();
  const id = await page.locator('.mi2').first().getAttribute('data-item');
  await open(page, '#/dish/' + encodeURIComponent(id!));
  await expect(page.locator('.detail__hero-bar').getByTestId('sepet-dugme')).toBeVisible();
  // Geri ve favori düğmeleriyle çakışmaz
  const boxes = await page.locator('.detail__hero-bar button, [data-testid=yemek-geri]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => [r.left, r.right]));
  const sorted = boxes.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < sorted.length; i++) expect(sorted[i][0]).toBeGreaterThanOrEqual(sorted[i - 1][1] - 0.5);
});

test('M49 · "Planıma ekle" → sepette görünür; adet ve toplam Planım ile aynı; adet artır/azalt/kaldır çift yönlü', async ({ page }) => {
  await onboardAsGuest(page);
  await addFromMenu(page, PALAS, 0);
  await expect(page.getByTestId('sepet-adet')).toHaveText('1');
  await openCart(page);
  await expect(page.getByTestId('sepet-sayi')).toHaveText('1 ürün');
  await expect(page.getByTestId('sepet-satir')).toHaveCount(1);
  const unit = tl(await page.getByTestId('sepet-toplam').textContent());
  expect(unit).toBeGreaterThan(0);

  // Adet artır: Planım'da ikinci kalem oluşur (sepetin ayrı kaydı yoktur)
  await page.getByTestId('adet-artir').click();
  await expect(page.getByTestId('adet')).toHaveText('2');
  await expect(page.getByTestId('sepet-sayi')).toHaveText('2 ürün');
  expect(tl(await page.getByTestId('sepet-toplam').textContent())).toBe(unit * 2);
  await page.getByTestId('plani-gor').click();
  await expect(page).toHaveURL(/#\/plan/);
  await expect(page.locator('.pl-item')).toHaveCount(2);

  // Planım'dan kaldır → sepet anında güncellenir
  await page.locator('.pl-item').first().getByRole('button', { name: /için işlemler/ }).click();
  await page.getByRole('button', { name: 'Plandan kaldır' }).click();
  await page.getByRole('dialog', { name: 'Plandan kaldırılsın mı?' }).getByRole('button', { name: 'Kaldır' }).click();
  await expect(page.locator('.pl-item')).toHaveCount(1);
  await open(page, '#/discover');
  await expect(page.getByTestId('sepet-adet')).toHaveText('1');

  // Sepetten kaldır → Planım boşalır
  await openCart(page);
  await page.getByTestId('adet-azalt').click();
  await expect(page.getByTestId('sepet-bos')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('sepet-adet')).toHaveCount(0);
  await open(page, '#/plan');
  await expect(page.locator('.pl-item')).toHaveCount(0);
});

test('M49 · birden fazla restoran: ayrı gruplar, ayrı ara toplam ve ayrı sipariş; bütçe aşımı gösterilir', async ({ page }) => {
  await onboardAsGuest(page);
  await addFromMenu(page, BK, 0);
  await addFromMenu(page, BK, 1);
  await addFromMenu(page, PALAS, 0);
  await expect(page.getByTestId('sepet-adet')).toHaveText('3');
  await openCart(page);
  const groups = page.getByTestId('sepet-grup');
  await expect(groups).toHaveCount(2);
  const subs = await page.getByTestId('ara-toplam').allTextContents();
  expect(subs.map(tl).reduce((a, b) => a + b, 0)).toBe(tl(await page.getByTestId('sepet-toplam').textContent()));
  await expect(page.getByTestId('grup-siparis')).toHaveCount(2);
  await expect(page.locator('.cart-note')).toHaveText('Her restoranın siparişi ayrı verilir.');
  // Misafir günlük bütçesi 300 ₺: sepet bütçeyi aşar
  await expect(page.getByTestId('sepet-uygunluk')).toContainText('aşıyor');
  await expect(page.getByTestId('siparise-gec')).toBeInViewport();
  await noOverflow(page);
  // Palas için bağlantı yok: kullanıcı çıkmazda kalmaz ama restoran platformdaymış gibi de gösterilmez (M49.1)
  await groups.filter({ hasText: 'Palas Kahve' }).getByTestId('grup-siparis').click();
  await expect(page.locator('[data-testid=platform-secim][data-venue="bnd-palas-kahve"]')).toBeVisible();
  const cards = page.getByTestId('platform');
  expect(await cards.count()).toBeGreaterThanOrEqual(3);
  expect(new Set(await cards.evaluateAll((els) => els.map((e) => e.getAttribute('data-mode'))))).toEqual(new Set(['generic']));
  await expect(page.getByTestId('genel-baslik')).toContainText('Sipariş bağlantısı bulunamadı');
  await expect(page.getByTestId('platform-uyari')).toContainText('orada olmayabilir');
  // Düğme "ile devam et" demez; platformun genel adresini açar
  const go = page.getByTestId('platform-devam');
  await expect(go).toHaveText(/sayfasını aç/);
  const hrefs = ['https://www.yemeksepeti.com/', 'https://tgoyemek.com/', 'https://www.migros.com.tr/yemek', 'https://www.tiklagelsin.com/'];
  expect(hrefs).toContain(await go.getAttribute('href'));
  await expect(page.getByTestId('ad-kopyala')).toBeVisible();
  await expect(page.getByTestId('liste-kopyala')).toBeVisible();
  await noOverflow(page);
});

test('M49 · platform seçimi: veriden gelir, seçim işaretlenir, düğme adı değişir; doğru şube adresi yeni sekmede açılır', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await onboardAsGuest(page);
  await addFromMenu(page, BK, 0);
  await openCart(page);
  await page.getByTestId('siparise-gec').click();
  const dlg = page.getByRole('dialog', { name: 'Nereden sipariş vereceksin?' });
  await expect(dlg).toBeVisible();
  const cards = page.getByTestId('platform');
  // M53: bütün aktif yemek uygulamaları listelenir — önce doğrudan bağlantı, sonra "Platformda ara", sonra genel sayfalar.
  // M57.3 (kullanıcı isteği): Uber Eats Trendyol Go pasif, hiç görünmez; yerine Getir Yemek (genel sayfa).
  await expect(cards).toHaveCount(4);
  const list = await cards.evaluateAll((els) => els.map((e) => [e.getAttribute('data-platform'), e.getAttribute('data-mode')]));
  expect(list.slice(0, 2)).toEqual([['tikla-gelsin', 'direct'], ['yemeksepeti', 'search']]);
  expect(list.slice(2).map((x) => x[1])).toEqual(['generic', 'generic']);
  expect(list.slice(2).map((x) => x[0]).sort()).toEqual(['getir-yemek', 'migros-yemek']);
  expect(list.some((x) => x[0] === 'trendyol-yemek')).toBe(false);
  await expect(dlg).not.toContainText(/Trendyol|Uber/);
  await expect(dlg).toContainText('Getir Yemek');
  await expect(page.getByTestId('genel-baslik')).toContainText('restoran orada olmayabilir');
  await expect(page.getByTestId('platform-fiyat')).toHaveText('Fiyatlar platforma göre değişebilir.');
  await expect(page.getByTestId('platform-ozet')).toContainText('Burger King');
  await expect(page.getByTestId('platform-ozet')).toContainText('1 ürün');
  await expect(cards.first()).toHaveAttribute('aria-checked', 'true');
  const tg = page.locator('[data-testid=platform][data-platform=tikla-gelsin]');
  await tg.click();
  await expect(tg).toHaveAttribute('aria-checked', 'true');
  await expect(tg).toHaveClass(/is-on/);
  const go = page.getByTestId('platform-devam');
  await expect(go).toHaveText(/Tıkla Gelsin ile devam et/);
  await expect(go).toHaveAttribute('href', 'https://www.tiklagelsin.com/restoran/burger-king/bandirma-liman-avm-s-1cf7a6e9');
  await expect(go).toHaveAttribute('rel', /noopener/);
  await noOverflow(page);
  // Şubesi kesin olmayan platform: restoran adresi değil, platformun ana sayfası; ad kopyalanabilir
  await page.locator('[data-testid=platform][data-platform=yemeksepeti]').click();
  await expect(go).toHaveAttribute('href', 'https://www.yemeksepeti.com/');
  await expect(go).toHaveText(/Yemeksepeti sayfasını aç/);
  await expect(page.getByTestId('ad-kopyala')).toBeVisible();
  await tg.click();
  const [popup] = await Promise.all([page.waitForEvent('popup'), go.click()]);
  expect(popup.url()).toBe('https://www.tiklagelsin.com/restoran/burger-king/bandirma-liman-avm-s-1cf7a6e9');
  await popup.close();
  // NEYSEK ekranı ve sepet yerinde; açılmadıysa tekrar deneme seçeneği
  await expect(page.getByTestId('platform-acildi')).toBeVisible();
  await expect(page.getByTestId('tekrar-dene')).toHaveAttribute('href', /tiklagelsin\.com/);
  await expect(page.getByTestId('sepet-adet').first()).toHaveText('1');
  // Sipariş listesi kopyalanır (ad + adet)
  await page.getByTestId('liste-kopyala').click();
  await expect(page.locator('.toast')).toContainText(/kopyalandı|Kopyalanamadı/);
  // Son tercih hatırlanır
  await page.keyboard.press('Escape');
  await page.getByTestId('siparise-gec').click();
  await expect(page.getByTestId('platform').first()).toHaveAttribute('data-platform', 'tikla-gelsin');
});

async function goToPlatform(page: Page, venue: string) {
  await addFromMenu(page, venue, 0);
  await openCart(page);
  const group = page.locator(`[data-testid=sepet-grup][data-venue="${venue}"]`);
  if (await group.getByTestId('grup-siparis').count()) await group.getByTestId('grup-siparis').click();
  else await page.getByTestId('siparise-gec').click();
  await expect(page.locator(`[data-testid=platform-secim][data-venue="${venue}"]`)).toBeVisible();
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByTestId('platform-devam').click()]);
  await popup.close();
}

test('M49 · sipariş dönüşü: yalnız yönlendirme harcama oluşturmaz; "Sipariş vermedim" hiçbir şeyi değiştirmez; soru tekrar sorulmaz', async ({ page }) => {
  await onboardAsGuest(page);
  await goToPlatform(page, ARBYS);
  await page.waitForTimeout(500);
  const before = await saved(page);
  expect(JSON.parse(before).items).toHaveLength(1);
  expect(JSON.parse(before).expenses).toHaveLength(0);
  await leaveAndReturn(page);
  const ask = page.getByRole('dialog', { name: 'Siparişini verdin mi?' });
  await expect(ask).toBeVisible();
  await expect(ask).toContainText('Harcamana ekleyelim mi?');
  await expect(ask).toContainText("Arby's");
  await noOverflow(page);
  await page.getByTestId('siparis-vermedim').click();
  await expect(ask).toBeHidden();
  await page.waitForTimeout(500);
  expect(await saved(page)).toBe(before);
  await expect(page.getByTestId('sepet-adet').first()).toHaveText('1');
  // Tekrar dönüşte ve yeniden açılışta soru yinelenmez
  await leaveAndReturn(page);
  await expect(ask).toBeHidden();
  await page.reload();
  await page.waitForTimeout(1800);
  await expect(ask).toBeHidden();
  await expect(page.getByTestId('sepet-adet').first()).toHaveText('1');
});

test('M49 · sipariş dönüşü: paneli kapatmak da hiçbir şeyi değiştirmez ve tekrar sorulmaz', async ({ page }) => {
  await onboardAsGuest(page);
  await goToPlatform(page, ARBYS);
  await leaveAndReturn(page);
  const ask = page.getByRole('dialog', { name: 'Siparişini verdin mi?' });
  await expect(ask).toBeVisible();
  await ask.getByRole('button', { name: 'Kapat' }).click();
  await expect(ask).toBeHidden();
  await leaveAndReturn(page);
  await expect(ask).toBeHidden();
  await open(page, '#/plan');
  await expect(page.locator('.pl-item')).toHaveCount(1);
  await expect(page.locator('.pl-item.is-eaten')).toHaveCount(0);
});

test('M49 · "Harcamaya ekle": ödenen tutar bütçeden BİR kez düşer, ürünler sepetten çıkar, diğer restorana dokunulmaz; çift dokunma tek kayıt', async ({ page }) => {
  await onboardAsGuest(page);
  await addFromMenu(page, PALAS, 0);
  await goToPlatform(page, ARBYS);
  await expect(page.getByTestId('sepet-adet').first()).toHaveText('2');
  await leaveAndReturn(page);
  const ask = page.getByRole('dialog', { name: 'Siparişini verdin mi?' });
  await expect(ask).toBeVisible();
  // Yalnız yönlendirilen restoranın ürünleri
  await expect(ask).not.toContainText('Palas');
  const input = page.getByTestId('odenen-tutar');
  await input.fill('');
  await page.getByTestId('harcamaya-ekle').click();
  await expect(ask.getByRole('alert')).toBeVisible();
  await input.fill('123,50');
  await page.getByTestId('harcamaya-ekle').dblclick();
  await expect(ask).toBeHidden();
  await expect(page.locator('.toast')).toContainText('Harcamana eklendi');
  // Sepette yalnız diğer restoranın ürünü kalır
  await expect(page.getByTestId('sepet-adet').first()).toHaveText('1');
  await openCart(page);
  await expect(page.getByTestId('sepet-grup')).toHaveCount(1);
  await expect(page.getByTestId('sepet-grup')).toContainText('Palas Kahve');
  // Günlük bütçe 300 ₺ → kalan tam 176,50 ₺ (tek harcama)
  expect(JSON.parse(await saved(page)).expenses.map((e: { amount: number }) => e.amount)).toEqual([12350]);
  expect(tl(await page.getByTestId('sepet-kalan').textContent())).toBe(176.5);
  await page.keyboard.press('Escape');
  await open(page, '#/plan');
  await expect(page.locator('.pl-item.is-eaten')).toHaveCount(1);
  // Yeniden açılışta veri korunur ve soru tekrar gelmez
  await page.reload();
  await page.waitForTimeout(1800);
  await expect(ask).toBeHidden();
  await open(page, '#/discover');
  await expect(page.getByTestId('sepet-adet')).toHaveText('1');
  await openCart(page);
  expect(tl(await page.getByTestId('sepet-kalan').textContent())).toBe(176.5);
});

test('M49 · uygulama kapatılıp açılınca sepet korunur; bekleyen yönlendirme varsa soru bir kez sorulur', async ({ page }) => {
  await onboardAsGuest(page);
  await goToPlatform(page, ARBYS);
  await page.reload();
  const ask = page.getByRole('dialog', { name: 'Siparişini verdin mi?' });
  await expect(ask).toBeVisible({ timeout: 8000 });
  await page.getByTestId('siparis-vermedim').click();
  await expect(page.getByTestId('sepet-adet').first()).toHaveText('1');
});

for (const width of [320, 360, 390, 430]) {
  test(`M49 · ${width} px: sepet, platform ve dönüş pencerelerinde taşma yok; ana düğme erişilebilir`, async ({ page }, info) => {
    test.skip(!info.project.name.includes('mobil'), 'genişlik denetimi mobil projede');
    await page.setViewportSize({ width, height: 740 });
    await onboardAsGuest(page);
    await expect(page.locator('.hm__top')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const top = await page.locator('.hm__top > *').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => [r.left, r.right]));
    for (let i = 1; i < top.length; i++) expect(top[i][0]).toBeGreaterThanOrEqual(top[i - 1][1] - 0.5);
    expect(top[top.length - 1][1]).toBeLessThanOrEqual(width + 0.5);
    await addFromMenu(page, BK, 0);
    await addFromMenu(page, BK, 1);
    await addFromMenu(page, BK, 2);
    await addFromMenu(page, PALAS, 0);
    await openCart(page);
    await noOverflow(page);
    await expect(page.getByTestId('siparise-gec')).toBeInViewport();
    const sheet = await page.locator('.sheet.cart-sheet').boundingBox();
    expect(sheet!.height).toBeLessThanOrEqual(740 * 0.85 + 1);
    await page.getByTestId('siparise-gec').click();
    await noOverflow(page);
    await expect(page.getByTestId('platform-devam')).toBeInViewport();
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByTestId('platform-devam').click()]);
    await popup.close();
    await leaveAndReturn(page);
    await expect(page.getByRole('dialog', { name: 'Siparişini verdin mi?' })).toBeVisible();
    await noOverflow(page);
    await expect(page.getByTestId('harcamaya-ekle')).toBeInViewport();
  });
}

/* ───────── M49.1 · veriler sunucudan (Supabase) okunur; güncelleme, pasifleştirme ve çevrimdışı davranış ───────── */

type Payload = { platforms: unknown[]; links: unknown[]; source: 'supabase' | 'cache' | 'local'; stale: boolean; fetchedAt: string | null };
const PF = (id: string, name: string, domain: string, sortOrder: number) => ({ id, name, kind: 'marketplace', logo: null, brandColor: '#24685A', webUrl: `https://${domain}/`, appLinks: null, isActive: true, sortOrder, allowedDomains: [domain] });
const LK = (platformId: string, url: string | null, status = 'verified') => ({ restaurantId: ARBYS, platformId, restaurantUrl: url, deepLink: null, branchVerified: status === 'verified', isActive: true, lastVerifiedAt: '2026-12-26', verificationStatus: status });
const live = (links: unknown[], platforms = [PF('tikla-gelsin', 'Tıkla Gelsin', 'tiklagelsin.com', 50), PF('yeni-platform', 'Yeni Platform', 'migros.com.tr', 5)]): Payload => ({ platforms, links, source: 'supabase', stale: false, fetchedAt: '2026-12-26T12:00:00.000Z' });

/** /api/delivery yanıtını bu sayfa için belirler; `null` → ağ kesik */
async function serve(page: Page, next: () => Payload | null) {
  await page.unroute('**/api/delivery').catch(() => {});
  await page.route('**/api/delivery', (r) => {
    const p = next();
    return p ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(p) }) : r.abort('internetdisconnected');
  });
}
async function openPlatformsFor(page: Page, venue: string) {
  await addFromMenu(page, venue, 0);
  await openCart(page);
  await page.getByTestId('siparise-gec').click();
  await expect(page.locator(`[data-testid=platform-secim][data-venue="${venue}"]`)).toBeVisible();
}
const cardIds = (page: Page) => page.getByTestId('platform').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-platform')}:${e.getAttribute('data-mode')}`));

test('M49.1 · platformlar ve bağlantılar sunucudan dinamik gelir: yeni platform kod değişmeden görünür', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'sunum derlemesi sunucusuzdur (yerel dosya)');
  await serve(page, () => live([LK('tikla-gelsin', 'https://www.tiklagelsin.com/restoran/arbys/bandirma-liman-avm-s-75802c8a'), LK('yeni-platform', 'https://www.migros.com.tr/yemek/ornek-arbys')]));
  await onboardAsGuest(page);
  await openPlatformsFor(page, ARBYS);
  expect(await cardIds(page)).toEqual(['yeni-platform:direct', 'tikla-gelsin:direct']);
  await expect(page.getByTestId('platform').first()).toContainText('Yeni Platform');
  await expect(page.getByTestId('platform-devam')).toHaveAttribute('href', 'https://www.migros.com.tr/yemek/ornek-arbys');
  // İstemcide Supabase adresi ya da anahtarı yok
  const stored = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  expect(stored).not.toMatch(/supabase\.co|sb_secret|sb_publishable|apikey/i);
  expect(stored).toContain('neysek.teslimat.v1');
});

test('M49.1 · bağlantı güncelleme ve pasifleştirme yansır; kesintide son başarılı veri kullanılır ve pasif bağlantı GERİ GELMEZ', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'sunum derlemesi sunucusuzdur (yerel dosya)');
  let mode: 'ilk' | 'guncel' | 'pasif' | 'kesik' = 'ilk';
  await serve(page, () =>
    mode === 'kesik'
      ? null
      : live(
          mode === 'ilk'
            ? [LK('tikla-gelsin', 'https://www.tiklagelsin.com/restoran/arbys/eski-adres')]
            : mode === 'guncel'
              ? [LK('tikla-gelsin', 'https://www.tiklagelsin.com/restoran/arbys/yeni-adres')]
              : [], // yönetici bağlantıyı pasifleştirdi: RLS artık göndermez
        ),
  );
  await onboardAsGuest(page);
  await openPlatformsFor(page, ARBYS);
  await expect(page.getByTestId('platform-devam')).toHaveAttribute('href', 'https://www.tiklagelsin.com/restoran/arbys/eski-adres');

  // 1) Güncelleme: uygulama yeniden açılınca yeni adres
  mode = 'guncel';
  await page.reload();
  await openCart(page);
  await page.getByTestId('siparise-gec').click();
  await expect(page.getByTestId('platform-devam')).toHaveAttribute('href', 'https://www.tiklagelsin.com/restoran/arbys/yeni-adres');

  // 2) Pasifleştirme: doğrudan bağlantı kalkar; yerine yalnız genel sayfalar
  mode = 'pasif';
  await page.reload();
  await openCart(page);
  await page.getByTestId('siparise-gec').click();
  await expect(page.getByTestId('platform-uyari')).toBeVisible();
  expect((await cardIds(page)).every((c) => c.endsWith(':generic'))).toBe(true);

  // 3) Kesinti: sunucuya ulaşılamıyor → cihazdaki son başarılı veri; uygulamayla gelen yerel dosyadaki
  //    Arby's / Tıkla Gelsin doğrudan bağlantısı geri GELMEZ
  mode = 'kesik';
  await page.reload();
  await openCart(page);
  await page.getByTestId('siparise-gec').click();
  await expect(page.getByTestId('platform-secim')).toBeVisible();
  expect((await cardIds(page)).some((c) => c.endsWith(':direct'))).toBe(false);
  expect(await cardIds(page)).toContain('yeni-platform:generic');
  // Sepet ve plan kesintide de çalışır
  await expect(page.getByTestId('platform-ozet')).toContainText("Arby's");
});

test('M49.1 · sunucu canlı veriye ulaşamayıp yerel dosyayla yanıt verirse cihazdaki son canlı kopya korunur', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'sunum derlemesi sunucusuzdur (yerel dosya)');
  let local = false;
  await serve(page, () =>
    local
      ? { platforms: [PF('tikla-gelsin', 'Tıkla Gelsin', 'tiklagelsin.com', 50)], links: [LK('tikla-gelsin', 'https://www.tiklagelsin.com/restoran/arbys/yerel-dosya')], source: 'local', stale: false, fetchedAt: null }
      : live([], [PF('tikla-gelsin', 'Tıkla Gelsin', 'tiklagelsin.com', 50)]),
  );
  await onboardAsGuest(page);
  await openPlatformsFor(page, ARBYS);
  expect(await cardIds(page)).toEqual(['tikla-gelsin:generic']);
  local = true;
  await page.reload();
  await openCart(page);
  await page.getByTestId('siparise-gec').click();
  expect(await cardIds(page)).toEqual(['tikla-gelsin:generic']);
});

test('M49.1 · ilk açılışta internet yoksa uygulamayla gelen yerel dosyalar kullanılır', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'sunum derlemesi sunucusuzdur (yerel dosya)');
  await serve(page, () => null);
  await onboardAsGuest(page);
  await openPlatformsFor(page, ARBYS);
  const ids = await cardIds(page);
  expect(ids[0]).toBe('tikla-gelsin:direct');
  expect(ids.slice(1).every((c) => c.endsWith(':generic'))).toBe(true);
  await expect(page.getByTestId('platform-devam')).toHaveAttribute('href', 'https://www.tiklagelsin.com/restoran/arbys/bandirma-liman-avm-s-75802c8a');
});

test('M49.1 · sunucudan gelen izinsiz ya da https olmayan adres açılmaz', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'sunum derlemesi sunucusuzdur (yerel dosya)');
  await serve(page, () => live([LK('tikla-gelsin', 'https://kotu.example/arbys'), LK('yeni-platform', 'http://www.migros.com.tr/yemek/x')]));
  await onboardAsGuest(page);
  await openPlatformsFor(page, ARBYS);
  // İki kayıt da doğrudan bağlantı olamaz; yalnız platformların kendi genel sayfaları
  const ids = await cardIds(page);
  expect(ids.some((c) => c.endsWith(':direct'))).toBe(false);
  const href = await page.getByTestId('platform-devam').getAttribute('href');
  expect(['https://migros.com.tr/', 'https://tiklagelsin.com/']).toContain(href);
});

test('M49.1 · normal derlemede veri gerçekten /api/delivery üzerinden okunur (Supabase kaynağı)', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'sunum derlemesi sunucusuzdur (yerel dosya)');
  const seen: string[] = [];
  page.on('response', async (r) => {
    if (r.url().endsWith('/api/delivery')) seen.push(`${r.status()}:${r.headers()['x-neysek-delivery-source'] ?? ''}`);
  });
  await onboardAsGuest(page);
  await openPlatformsFor(page, BK);
  expect(seen[0]).toBe('200:supabase');
  expect((await cardIds(page)).slice(0, 2)).toEqual(['tikla-gelsin:direct', 'yemeksepeti:search']);
});
