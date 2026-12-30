// M39–M42 · Mobil arayüz revizyonları: izin kartı, Keşfet sadeleştirme, yemek detayı, restoran detayı eylemleri, canlı şifre kuralları.
import { expect, test, type Page } from '@playwright/test';
import { isMobile, isSunum, onboardAsGuest, open } from './support/app';

const WIDTHS: Array<[number, number]> = [[320, 640], [360, 760], [390, 844], [430, 932]];
const overflowX = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const scrollY = (page: Page) => page.evaluate(() => Math.max(document.getElementById('app-scroll')?.scrollTop ?? 0, window.scrollY));
const AI_STATUS = { ai: true, configured: true, provider: 'claude', model: 'claude-haiku-5-5', reason: null, consentRequired: true, quota: null, budget: { userLeftPct: 100, expiresAt: null } };

test('M39 · izin kartı kısa: başlık, tek cümlelik metin, eşit iki düğme ve "Gizlilik detayları"; ayrıntılı metne ulaşılır', async ({ page }, info) => {
  test.skip(isSunum(info), 'sunum sürümünde yapay zekâ yok');
  await page.route('**/api/assistant/status', (r) => r.fulfill({ json: AI_STATUS }));
  await onboardAsGuest(page);
  await open(page, '#/assistant');
  const card = page.getByTestId('ai-riza');
  await expect(card.locator('b')).toHaveText('Yapay zekâ kullanım izni');
  await expect(card.locator('p')).toHaveText('Mesajın ve bütçe özetin, yanıt oluşturmak için Claude hizmetine (yurt dışına) gönderilir. İzin vermeden de temel asistanı kullanabilirsin.');
  await expect(card.getByRole('button', { name: 'Metni oku' })).toHaveCount(0);
  // Önceden işaretli seçenek yok; iki düğme aynı boyutta ve aynı satırda
  await expect(card.locator('input')).toHaveCount(0);
  const a = (await card.getByRole('button', { name: 'İzin ver' }).boundingBox())!;
  const b = (await card.getByRole('button', { name: 'Şimdi değil' }).boundingBox())!;
  expect(Math.abs(a.width - b.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(a.height - b.height)).toBeLessThanOrEqual(1);
  expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1);
  expect(a.height).toBeGreaterThanOrEqual(44);
  if (isMobile(info))
    for (const [w, h] of WIDTHS) {
      await page.setViewportSize({ width: w, height: h });
      expect(await overflowX(page), `${w}px`).toBeLessThanOrEqual(0);
      const box = (await card.boundingBox())!;
      expect(box.height, `${w}px kart yüksekliği`).toBeLessThan(260);
    }
  await card.getByRole('button', { name: 'Gizlilik detayları' }).click();
  await expect(page).toHaveURL(/#\/legal\/acik_riza_yapay_zeka/);
  await expect(page.getByText(/Anthropic/).first()).toBeVisible();
});

test('M40.1 · Keşfet → Yemekler: sonuç sayısı ve uzun açıklama satırı yok; kartlar filtrelerin hemen altında; işaret açıklaması bilgi düğmesinde', async ({ page }, info) => {
  await onboardAsGuest(page);
  await open(page, '#/discover?tab=dishes');
  await expect(page.locator('.dcard').first()).toBeVisible();
  await expect(page.locator('.result-count')).toHaveCount(0);
  for (const t of [/\d+ sonuç ·/, /doğrulanmış ve tahmini fiyatlı menülerden/i, /doğrulanmış menülerden/i]) await expect(page.locator('#app-scroll, body').first().getByText(t)).toHaveCount(0);
  // Liste satırı olarak açıklama yok; işaretler kartlarda duruyor
  await expect(page.getByTestId('tahmini-not')).toHaveCount(0);
  await expect(page.getByTestId('paket-not')).toHaveCount(0);
  expect(await page.locator('.dcard [data-est], .dcard [data-del]').count()).toBeGreaterThan(0);
  const chips = (await page.locator('.dx-chips').first().boundingBox())!;
  const first = (await page.locator('.dcard').first().boundingBox())!;
  expect(first.y - (chips.y + chips.height), 'filtre ile ilk kart arası boşluk').toBeLessThan(28);
  // Bilgi düğmesi: açıklamalar yalnız istenince
  const btn = page.getByTestId('fiyat-isaret-dugme');
  await btn.scrollIntoViewIfNeeded();
  await expect(page.getByTestId('fiyat-isaret-bilgi')).toBeHidden();
  await btn.click();
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('fiyat-isaret-bilgi')).toContainText('tahmini fiyat');
  await btn.click();
  await expect(page.getByTestId('fiyat-isaret-bilgi')).toBeHidden();
  if (!isSunum(info)) {
    // Restoranlar sekmesi: zorunlu OpenStreetMap atfı duruyor, uzun doğrulama cümlesi yok
    await open(page, '#/discover');
    await expect(page.getByTestId('osm-atif')).toContainText('© OpenStreetMap katkıda bulunanlar');
    await expect(page.getByText(/resmî site, belediye ya da sipariş platformu kaydıyla doğrulandı/)).toHaveCount(0);
  }
});

test('M40.2 · yemek kartı yemek detayını açar; favori düğmesi açmaz; geri dönüşte sekme, arama, filtre ve kaydırma korunur', async ({ page }, info) => {
  test.skip(!isMobile(info), 'mobil düzen');
  await onboardAsGuest(page);
  await open(page, '#/discover?tab=dishes');
  await page.locator('.search input').fill('menü');
  await page.getByRole('button', { name: 'Ekonomik', exact: true }).click();
  await page.getByRole('button', { name: 'Ekonomik', exact: true }).click(); // aç-kapat: filtre durumu da bellekte
  await page.getByRole('button', { name: 'Bütçeme uygun', exact: true }).click();
  await page.getByRole('button', { name: 'Bütçeme uygun', exact: true }).click();
  await expect(page.locator('.dcard').nth(5)).toBeVisible();
  // Favori düğmesi detayı AÇMAZ
  const card = page.locator('.dcard').nth(4);
  await card.scrollIntoViewIfNeeded();
  await card.getByRole('button', { name: /favorilere ekle/ }).click();
  await expect(page).toHaveURL(/#\/discover/);
  await expect(card.getByRole('button', { name: /favorilerden çıkar/ })).toHaveAttribute('aria-pressed', 'true');
  const id = (await card.getAttribute('data-dish'))!;
  const name = ((await card.locator('h3').textContent()) ?? '').trim();
  const price = ((await card.locator('.price-tag').textContent()) ?? '').replace(/\s+/g, ' ').trim();
  const before = await scrollY(page);
  expect(before).toBeGreaterThan(100);
  await card.locator('h3').click();
  // Doğru ürünün detayı
  await expect(page).toHaveURL(new RegExp('#/dish/' + encodeURIComponent(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const dd = page.getByTestId('yemek-detay');
  await expect(dd).toHaveAttribute('data-dish', id);
  await expect(dd.getByRole('heading', { level: 1 })).toHaveText(name);
  expect(((await page.getByTestId('yemek-fiyat').textContent()) ?? '').replace(/\s+/g, ' ').trim()).toBe(price);
  await expect(page.getByTestId('yemek-restoran')).toBeVisible();
  await expect(dd.locator('.detail__img img')).toBeVisible();
  await expect(page.getByTestId('yemek-alerjen')).toBeVisible();
  // Favori durumu detayda da aynı
  await expect(dd.getByRole('button', { name: /favorilerden çıkar/ })).toHaveAttribute('aria-pressed', 'true');
  for (const [w, h] of WIDTHS) {
    await page.setViewportSize({ width: w, height: h });
    expect(await overflowX(page), `${w}px`).toBeLessThanOrEqual(0);
    const cta = (await page.getByTestId('yemek-plan').boundingBox())!;
    expect(cta.x).toBeGreaterThanOrEqual(0);
    expect(cta.x + cta.width).toBeLessThanOrEqual(w);
  }
  await page.setViewportSize({ width: 390, height: 640 });
  // Geri tuşu kaydırınca da sol üstte
  await page.evaluate(() => (document.getElementById('app-scroll')?.scrollTo(0, 9999), window.scrollTo(0, 9999)));
  await page.waitForTimeout(250);
  const back = (await page.getByTestId('yemek-geri').boundingBox())!;
  expect(back.x).toBeLessThan(40);
  expect(back.y).toBeGreaterThanOrEqual(0);
  expect(back.y).toBeLessThan(80);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId('yemek-geri').click();
  await expect(page).toHaveURL(/#\/discover/);
  await expect(page.getByRole('tab', { name: 'Yemekler' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.search input')).toHaveValue('menü');
  await expect(page.locator('.dcard').nth(4)).toHaveAttribute('data-dish', id);
  await expect.poll(async () => Math.abs((await scrollY(page)) - before), { timeout: 4000 }).toBeLessThanOrEqual(4);
});

test('M40.2 · yemek detayında "Planıma ekle" mevcut öğün planı penceresini açar ve plana yazar; "Restoranın menüsünü gör" menüye götürür', async ({ page }, info) => {
  await onboardAsGuest(page);
  await open(page, '#/discover?tab=dishes');
  const card = page.locator('.dcard').first();
  const name = ((await card.locator('h3').textContent()) ?? '').trim();
  await card.locator('h3').click();
  await expect(page.getByTestId('yemek-detay')).toBeVisible();
  // M48: kesin içerik uydurulmaz — bilgi ya yaklaşık (≈ / "olası" / "tipik") ya resmî değerdir; hiçbiri yoksa "bilgi yok" yazar
  const besin = page.getByTestId('yemek-alerjen');
  await expect(besin).toContainText(/≈|Olası alerjen|Tipik içerik|kcal|İçerik ve alerjen bilgisi yok/);
  await expect(besin).not.toContainText(/alerjen (yok|içermez)|güvenli/i);
  await page.getByTestId('yemek-plan').click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText(name);
  await dlg.getByRole('button', { name: /Plan(ım)?a ekle|Ekle/ }).last().click();
  await expect(dlg).toHaveCount(0);
  await open(page, '#/plan');
  await expect(page.getByText(name).first()).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('yemek-detay')).toBeVisible();
  await page.getByTestId('yemek-menu').click();
  await expect(page).toHaveURL(isSunum(info) ? /#\/(venue|restaurant)\// : /#\/venue\/.+item=/);
  await expect(page.locator('.mi2').first()).toBeVisible();
  // Bilinmeyen ürün: boş ekran değil, açıklama ve dönüş yolu
  await open(page, '#/dish/yok-boyle-bir-urun');
  await expect(page.getByText('Yemek bulunamadı')).toBeVisible();
});

test('M41 · restoran detayı: hiyerarşi, sade metin, katlanır kaynak bölümü ve beş eylemin her biri çalışır', async ({ page }, info) => {
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  await expect(page.locator('.mi2').first()).toBeVisible();
  // Üstte uzun doğrulama satırı yok; kaynak/doğrulama bilgisi katlanır bölümde
  await expect(page.locator('.detail__sheet .badge-row')).toHaveCount(0);
  await expect(page.getByText(/^Doğrulandı · /)).toHaveCount(0);
  await expect(page.getByTestId('temsili-not')).toHaveText('Fotoğraflar temsilidir.');
  await expect(page.getByTestId('dogrulama-bilgi')).toBeHidden();
  // Eylem hiyerarşisi: tek birincil düğme
  const acts = page.getByTestId('restoran-eylemler');
  await expect(acts.locator('.btn-primary')).toHaveCount(1);
  await expect(acts.locator('.btn-primary')).toHaveText('Menüyü keşfet');
  // 1) Menüyü keşfet → menüye kaydırır
  await page.getByTestId('cta-menu').click();
  await expect.poll(async () => (await page.getByRole('heading', { name: 'Menü', exact: true }).boundingBox())!.y, { timeout: 4000 }).toBeLessThan(200);
  // Kategori çipleri yalnız mevcut ürün kategorileri
  const chips = page.locator('.vd-cats .dx-chip');
  const all = await page.locator('.mi2').count();
  expect(await chips.count()).toBeGreaterThan(2);
  await chips.nth(1).click();
  await expect(chips.nth(1)).toHaveAttribute('aria-pressed', 'true');
  const some = await page.locator('.mi2').count();
  expect(some).toBeGreaterThan(0);
  expect(some).toBeLessThan(all);
  await chips.first().click();
  await expect(page.locator('.mi2')).toHaveCount(all);
  // 2) Bütçeme uygun → menü şu anki bütçeye göre süzülür (not satırı bütçeyi yazar); kaldırınca tamamı döner
  await page.getByTestId('cta-butce').click();
  await expect(page.getByTestId('cta-butce')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('butce-filtre-notu')).toContainText('₺');
  const limit = Number(((await page.getByTestId('butce-filtre-notu').textContent()) ?? '').replace(/\./g, '').match(/(\d+)(?:,(\d+))?\s*₺/)?.[1] ?? '0');
  expect(limit).toBeGreaterThan(0);
  const fit = await page.locator('.mi2').count();
  expect(fit).toBeLessThan(all);
  for (const t of await page.locator('.mi2 .mi2__price').allTextContents()) expect(Number(t.replace(/\./g, '').match(/(\d+)/)![1]), t).toBeLessThanOrEqual(limit);
  await page.getByTestId('butce-filtre-notu').getByRole('button', { name: 'Kaldır' }).click();
  await expect(page.locator('.mi2')).toHaveCount(all);
  // 3) Planıma ekle → ürün seç → mevcut öğün planı penceresi
  await page.getByTestId('cta-plan').scrollIntoViewIfNeeded();
  await page.getByTestId('cta-plan').click();
  const pick = page.getByTestId('plan-secici');
  await expect(pick).toBeVisible();
  const item = ((await pick.locator('button span').first().textContent()) ?? '').trim();
  await pick.locator('button').first().click();
  await expect(page.getByRole('dialog')).toContainText(item);
  await expect(page.getByRole('dialog')).toContainText(/öğün|Öğün/);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // 4) Değerlendir → değerlendirme alanı
  await page.getByTestId('cta-degerlendir').scrollIntoViewIfNeeded();
  await page.getByTestId('cta-degerlendir').click();
  if (isSunum(info)) {
    await expect(page.getByRole('heading', { name: /Değerlendirmeler/ }).first()).toBeInViewport();
    // Örnek değerlendirmeler gerçek gibi gösterilmez
    await expect(page.getByText('Örnek değerlendirmeler').first()).toBeVisible();
  } else {
    // Misafir: mevcut akış (giriş istenir); vazgeçince bölüm görünür durumda
    await expect(page.getByRole('dialog')).toContainText('Giriş yapman gerekiyor');
    await expect(page.getByRole('heading', { name: /Değerlendirmeler/ }).first()).toBeInViewport();
    await page.getByRole('dialog').getByRole('button', { name: /Vazgeç|İptal/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  // 5) Yol tarifi → mevcut doğrulanmış harita bağlantısı (yeni bağlantı üretilmez)
  const yol = page.getByTestId('cta-yol');
  const maps = page.getByTestId('google-maps-baglanti');
  if (await maps.count()) {
    await expect(yol).toHaveAttribute('href', (await maps.getAttribute('href'))!);
    await expect(yol).toHaveAttribute('target', '_blank');
    await expect(yol).toHaveAttribute('rel', /noopener/);
  } else await expect(yol).toHaveCount(0);
  // Katlanır bölüm açılınca kaynak ve doğrulama bilgisi erişilebilir
  await page.getByText('Bilgi ve kaynaklar').click();
  await expect(page.getByTestId('dogrulama-bilgi')).toBeVisible();
  await expect(page.getByTestId('osm-atif')).toContainText('OpenStreetMap');
});

test('M41 · 320–430 px: uzun adlar ve eylem düğmeleri taşmıyor, kesilmiyor', async ({ page }, info) => {
  test.skip(!isMobile(info), 'mobil genişlikler');
  await onboardAsGuest(page);
  for (const id of ['bnd-liman-avm-burger-king', 'bnd-palas-kahve', 'bnd-liman-avm-tatlises-cigkofte']) {
    await open(page, '#/venue/' + id);
    await expect(page.locator('.vd__name')).toBeVisible();
    for (const [w, h] of WIDTHS) {
      await page.setViewportSize({ width: w, height: h });
      expect(await overflowX(page), `${id} ${w}px`).toBeLessThanOrEqual(0);
      const bad = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.vd__name, .vd-act, .vd-act span, .vd-cta__main, .mi2__top h3')].filter((el) => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > window.innerWidth + 0.5).map((el) => el.className + ':' + el.textContent),
      );
      expect(bad, `${id} ${w}px`).toEqual([]);
      for (const b of await page.locator('.vd-act').all()) expect((await b.boundingBox())!.height, `${w}px dokunma hedefi`).toBeGreaterThanOrEqual(44);
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }
});

test('M42 · kayıt: üç koşul her tuşta güncellenir (nötr → kırmızı çarpı → yeşil tik → yeniden kırmızı); geçersiz form gönderilmez', async ({ page }, info) => {
  test.skip(isSunum(info), 'sunum sürümünde hesap/kayıt yok');
  let signups = 0;
  await page.route('**/api/auth/signup', (r) => (signups++, r.fulfill({ status: 500, json: { error: 'test' } })));
  await page.goto('./');
  await page.goto('./#/auth?mode=register');
  const rule = (id: string) => page.locator(`.pw-rules li[data-rule="${id}"]`);
  const pw = page.getByLabel('Şifre', { exact: true });
  const pw2 = page.getByLabel('Şifre (tekrar)');
  // Yazmadan önce nötr
  for (const id of ['uzunluk', 'tur', 'eslesme']) await expect(rule(id)).toHaveAttribute('data-state', 'idle');
  // Yerleşim ölçüsü: sayfa kayabildiği için konum, formun içindeki göreli konumdur
  const measure = () => page.locator('.pw-rules').evaluate((el: HTMLElement) => ({ top: el.offsetTop, height: el.offsetHeight, width: el.offsetWidth }));
  const boxBefore = await measure();
  // Tuş tuş yazım
  await pw.pressSequentially('abc');
  await expect(rule('uzunluk')).toHaveAttribute('data-state', 'bad');
  await expect(rule('tur')).toHaveAttribute('data-state', 'bad');
  await expect(rule('eslesme')).toHaveAttribute('data-state', 'idle');
  await pw.pressSequentially('1');
  await expect(rule('tur')).toHaveAttribute('data-state', 'ok');
  await expect(rule('uzunluk')).toHaveAttribute('data-state', 'bad');
  await pw.pressSequentially('2345');
  await expect(rule('uzunluk')).toHaveAttribute('data-state', 'ok');
  // Renk dışında ikon da var: sağlanan koşulda tik, sağlanmayanda çarpı görünür
  await expect(rule('uzunluk').locator('svg').first()).toHaveCSS('opacity', '1');
  await expect(rule('uzunluk').locator('svg').last()).toHaveCSS('opacity', '0');
  // Tekrar alanı
  await pw2.pressSequentially('abc1234');
  await expect(rule('eslesme')).toHaveAttribute('data-state', 'bad');
  await expect(rule('eslesme').locator('svg').last()).toHaveCSS('opacity', '1');
  await pw2.pressSequentially('5');
  await expect(rule('eslesme')).toHaveAttribute('data-state', 'ok');
  // Koşul bozulunca yeniden kırmızı
  await pw.fill('abc1234');
  await expect(rule('uzunluk')).toHaveAttribute('data-state', 'bad');
  await expect(rule('eslesme')).toHaveAttribute('data-state', 'bad');
  // Boş şifreler eşleşmiş sayılmaz
  await pw.fill('');
  await pw2.fill('');
  await expect(rule('eslesme')).toHaveAttribute('data-state', 'bad');
  await expect(rule('uzunluk')).toHaveAttribute('data-state', 'bad');
  // Yerleşim kaymaz
  expect(await measure()).toEqual(boxBefore);
  // Göster/gizle korunur
  await pw.fill('abcdefgh');
  await page.getByRole('button', { name: 'Şifreyi göster' }).first().click();
  await expect(pw).toHaveAttribute('type', 'text');
  // Geçersiz form gönderilmez (tek tür; sonra eşleşmeyen tekrar)
  if (!isSunum(info)) {
    await page.getByLabel('Adın').fill('Elif');
    await page.getByLabel('E-posta').fill('elif@ornek.com');
    await pw2.fill('abcdefgh');
    await page.locator('.auth__check input[type="checkbox"]').check();
    const submit = page.locator('form button[type="submit"]').first();
    await submit.click();
    await expect(page.getByText('Şifre harf, rakam ve simgeden en az ikisini içermeli.')).toBeVisible();
    await pw.fill('abcdef12');
    await pw2.fill('abcdef13');
    await submit.click();
    await expect(page.getByText('Şifreler aynı değil.')).toBeVisible();
    expect(signups).toBe(0);
  }
  if (isMobile(info))
    for (const [w, h] of WIDTHS) {
      await page.setViewportSize({ width: w, height: h });
      expect(await overflowX(page), `${w}px`).toBeLessThanOrEqual(0);
    }
});

test('M42 · şifre sıfırlama ekranı aynı canlı göstergeyi kullanır', async ({ page }, info) => {
  test.skip(isSunum(info), 'sunum sürümünde hesap yok');
  await page.route('**/api/auth/forgot', (r) => r.fulfill({ status: 204, body: '' }));
  await page.goto('./');
  await page.goto('./#/auth/forgot?email=elif%40ornek.com');
  await page.locator('form button[type="submit"]').first().click();
  const rules = page.getByTestId('sifre-kurallari');
  await expect(rules).toBeVisible();
  await expect(rules.locator('li')).toHaveCount(3);
  await page.getByLabel('Yeni şifre', { exact: true }).pressSequentially('abc');
  await expect(rules.locator('li[data-rule="uzunluk"]')).toHaveAttribute('data-state', 'bad');
  await page.getByLabel('Yeni şifre', { exact: true }).pressSequentially('de123');
  await expect(rules.locator('li[data-rule="uzunluk"]')).toHaveAttribute('data-state', 'ok');
  await expect(rules.locator('li[data-rule="tur"]')).toHaveAttribute('data-state', 'ok');
});
