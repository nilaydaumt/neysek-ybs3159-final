// M26.2 + M27 · Sunum modunda güncel fiyatlar; Google Maps bağlantısı ve (varsayılan kapalı) Google puanı.
// Chromium simülasyonudur; gerçek Google servisine bağlanılmaz (etkin durum, ağ isteği taklit edilerek denenir).
import { expect, test } from '@playwright/test';
import { isSunum, layoutMetrics, onboardAsGuest, open } from './support/app';

const price = (name: string) => `.mi2:has(h3:text-is("${name}")) .mi2__price`;
const BK_PLACE = 'ChIJ4013C8vTtRQR9UnQcY9y7Hw';

test('M26.2 · sunum modu güncel fiyatları ve fiyat türünü gösterir; sunum etiketleri ve örnek veriler ayrı kalır', async ({ page }, info) => {
  test.skip(!isSunum(info), 'sunum modu');
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  await expect(page.locator('.mi2').first()).toBeVisible();
  await expect(page.getByTestId('menu-durum')).toHaveText('') /* M53: paket servis ifadesi başlıkta yok; fiyat yalnız tutar */;
  await expect(page.locator('.mi2 [data-del], .mi2 .del-mark')).toHaveCount(0);
  await expect(page.locator(price('Whopper® Menü'))).toHaveText(/^465\s*₺$/);
  await expect(page.locator('.mi2 [data-est]')).toHaveCount(0);
  await open(page, '#/venue/bnd-albatros-cafe');
  await expect(page.getByTestId('menu-durum')).toHaveText('≈ tahmini fiyat') /* M47: tarih ve "kontrol" ifadesi başlıkta yok */;
  await expect(page.locator(price('Menemen'))).toHaveText(/^120\s*₺$/);
  await open(page, '#/venue/bnd-neya-street-food');
  await expect(page.locator('.mi2')).toHaveCount(14);
  await expect(page.locator('.mi2 h3', { hasText: 'Neya Burger' }).first()).toBeVisible();
  await expect(page.locator('.mi2 h3:text-is("Klasik Burger")')).toHaveCount(0);
  const imgs = await page.locator('.mi2 .mi2__media img').evaluateAll((els) => els.filter((e) => (e as HTMLImageElement).currentSrc || (e as HTMLImageElement).src).length);
  expect(imgs).toBe(14);
  // Tahmini kalan menü: kaynak ve belirsizlik "Kaynak ve doğrulama bilgileri"nde açıkça yazar
  await open(page, '#/venue/bnd-liman-avm-pasaport-pizza');
  await expect(page.getByTestId('menu-durum')).toHaveText('Marka menüsü · ≈ tahmini fiyat');
  await page.locator('details.info-box summary').click();
  await expect(page.getByTestId('tahmin-notu')).toContainText('şube resmen teyitsiz');
  await expect(page.getByTestId('tahmin-notu')).toContainText('Migros Yemek');
  // Sunumun örnek değerlendirmeleri hâlâ "Simülasyon" etiketli; Google puanı sunumda hiç yok
  await expect(page.getByTestId('google-puan-detay')).toHaveCount(0);
  const m = await layoutMetrics(page);
  expect(m.pageOverflow).toBeLessThanOrEqual(0);
});

test('M26.2 · normal modda tahmini kalan üç menü kaynağını ve belirsizliğini açıkça yazar', async ({ page }, info) => {
  test.skip(isSunum(info), 'normal mod');
  await onboardAsGuest(page);
  for (const [id, a, b] of [['bnd-liman-avm-baydoner', 'Migros Yemek', 'şube resmen teyitsiz'], ['bnd-liman-avm-pasaport-pizza', 'Migros Yemek', 'şube resmen teyitsiz'], ['bnd-liman-avm-terra-pizza', 'ŞUBESİZ genel', 'doğrulanmadı']] as const) {
    await open(page, '#/venue/' + id);
    await expect(page.getByTestId('menu-durum')).toHaveText('Marka menüsü · ≈ tahmini fiyat');
    await page.locator('details.info-box summary').click();
    await expect(page.getByTestId('tahmin-notu')).toContainText(a);
    await expect(page.getByTestId('tahmin-notu')).toContainText(b);
  }
  // Gerçek fiyatlı menüde tahmin notu yok
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  await page.locator('details.info-box summary').click();
  await expect(page.getByTestId('tahmin-notu')).toHaveCount(0);
});

test('M27 · varsayılan: Google puanı gösterilmez ve istenmez; Google Maps bağlantısı teyitli şubede Place ID ile doğru kayda gider', async ({ page }, info) => {
  test.skip(isSunum(info), 'normal mod');
  const asked: string[] = [];
  page.on('request', (r) => { if (/\/api\/google\/rating|googleapis\.com|maps\.google/.test(r.url())) asked.push(r.url()); });
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  const link = page.getByTestId('google-maps-baglanti');
  await expect(link).toBeVisible();
  const href = (await link.getAttribute('href'))!;
  expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  expect(href.endsWith('&query_place_id=' + BK_PLACE)).toBe(true);
  expect(href).not.toMatch(/key=/);
  await expect(link).toHaveAttribute('rel', /noopener/);
  await expect(page.getByTestId('google-puan-detay')).toHaveCount(0);
  // Şubesi teyit edilemeyen işletme: Place ID yok, yalnız ad + adres araması (yanlış şube kaydına sabitlenmez)
  await open(page, '#/venue/bnd-liman-avm-terra-pizza');
  expect(await page.getByTestId('google-maps-baglanti').getAttribute('href')).not.toMatch(/query_place_id/);
  await open(page, '#/discover');
  await expect(page.locator('.rcard, .rcard-compact').first()).toBeVisible();
  await expect(page.getByTestId('google-puan')).toHaveCount(0);
  expect(asked, 'kapalıyken puan uç noktası ve Google çağrılmaz').toEqual([]);
});

test('M27 · etkinleştirilirse (taklit yanıt): Google Maps puanı, değerlendirme sayısı, kaynak ibaresi ve yorum bağlantısı NEYSEK değerlendirmelerinden ayrı görünür; saklanmaz', async ({ page }, info) => {
  test.skip(isSunum(info), 'normal mod');
  await page.route('**/api/google/status', (r) => r.fulfill({ json: { enabled: true } }));
  await page.route('**/api/google/rating?*', (r) => {
    const venue = new URL(r.request().url()).searchParams.get('venue');
    return r.fulfill({ json: venue === 'bnd-liman-avm-burger-king' ? { enabled: true, available: true, rating: 4.5, count: 1864, mapsUri: 'https://maps.google.com/?cid=1', attribution: 'Google Maps' } : { enabled: true, available: false, reason: 'unverified_place' } });
  });
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  const box = page.getByTestId('google-puan-detay');
  await expect(box).toBeVisible();
  await expect(box).toContainText('★ 4,5');
  await expect(box).toContainText('1.864 değerlendirme');
  const src = box.locator('.g-rating__src');
  await expect(src).toHaveText('Google Maps');
  await expect(src).toHaveAttribute('translate', 'no');
  await expect(box.getByRole('link', { name: /Google Maps'te incele/ })).toHaveAttribute('href', 'https://maps.google.com/?cid=1');
  await expect(box).toContainText('NEYSEK kullanıcı değerlendirmelerinden ayrıdır');
  // NEYSEK değerlendirmeleri kendi bölümünde durur; Google kutusu o bölümün içinde değildir
  await expect(page.locator('#reviews-title, h2:has-text("Değerlendirmeler")').first()).toBeVisible();
  expect(await page.locator('.rv-flow [data-testid="google-puan-detay"]').count()).toBe(0);
  // Puanı olmayan/teyitsiz şubede kutu çıkmaz, bağlantı kalır
  await open(page, '#/venue/bnd-liman-avm-terra-pizza');
  await expect(page.getByTestId('google-maps-baglanti')).toBeVisible();
  await expect(page.getByTestId('google-puan-detay')).toHaveCount(0);
  // Kartta tek satır: puan + sayı + ibare
  await open(page, '#/discover');
  const pill = page.getByTestId('google-puan').first();
  await expect(pill).toContainText('★ 4,5');
  await expect(pill).toContainText('(1.864)');
  await expect(pill).toContainText('Google Maps');
  // Tarayıcı deposuna yazılmadı
  const stored = await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k) ?? '').join('|') + Object.keys(sessionStorage).map((k) => sessionStorage.getItem(k) ?? '').join('|'));
  expect(stored).not.toMatch(/1864|maps\.google\.com\/\?cid/);
  const m = await layoutMetrics(page);
  expect(m.pageOverflow).toBeLessThanOrEqual(0);
});
