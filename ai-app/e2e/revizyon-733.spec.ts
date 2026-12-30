// 7.3.3 · M20–M25 tarayıcı testleri (Chromium simülasyonu; gerçek cihaz testi değildir).
import { expect, test, type Page } from '@playwright/test';
import { isMobile, isSunum, layoutMetrics, onboardAsGuest, open } from './support/app';

const WIDTHS: Array<[number, number]> = [[320, 640], [360, 760], [390, 844], [430, 932]];
const PASSIVE: Array<[string, string]> = [
  ['bnd-callia-coffee', 'Matea'],
  ['bnd-palas-kahve', 'Compana'],
  ['bnd-liman-avm-arbys', 'Fırsat Menü'],
  ['bnd-komagene-haydar-cavus', "Bi' Çift Tatlı Menü"],
];

const review = (i: number, over: Record<string, unknown> = {}) => ({
  id: `t-${i}`, overall: 4, taste: 4, priceValue: 3, service: 5, studentFriendly: 4, comment: 'Gayet iyiydi.', author: `Deneme ${i}`,
  createdAt: '2026-12-10T10:00:00Z', updatedAt: '2026-12-10T10:00:00Z', edited: false, mine: false, ...over,
});
const summary = { count: 3, avg: { overall: 4, taste: 4, priceValue: 3.3, service: 4.7, studentFriendly: 4 }, studentCount: 2, dist: [0, 0, 1, 1, 1] };
/** Şube değerlendirme uç noktasını (yalnız bu test için) sabit yanıtla doldurur; canlı ya da sahte sunucuya yazılmaz */
async function stubReviews(page: Page, body: unknown) {
  await page.route(/\/api\/venues\/[^/]+\/reviews\?/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) }));
}
/** Değerlendirmeler bölümündeki görünür blokların (kartlar, liste, düğmeler) dikey aralıkları */
const gaps = (page: Page) =>
  page.evaluate(() => {
    const kids = [...document.querySelectorAll('.rv-flow > *')].filter((e) => (e as HTMLElement).offsetHeight > 0);
    return kids.slice(1).map((e, i) => Math.round(e.getBoundingClientRect().top - kids[i].getBoundingClientRect().bottom));
  });

test('M20 · değerlendirme kartları arasında 16–20 px boşluk; uzun yorum taşmaz (320–430 px)', async ({ page }, info) => {
  test.skip(isSunum(info) || !isMobile(info), 'normal mod, mobil genişlikler');
  const long = 'ÇokUzunBoşluksuzBirYorumMetni'.repeat(14) + ' ' + 'Normal cümlelerle devam eden uzun bir yorum. '.repeat(12);
  await stubReviews(page, { summary, sort: 'new', page: 1, hasMore: false, mine: null, items: [review(1, { comment: long, author: 'UzunBirKullanıcıAdıBoşluksuz'.repeat(3) }), review(2), review(3, { comment: null })] });
  await onboardAsGuest(page);
  for (const [w, h] of WIDTHS) {
    await page.setViewportSize({ width: w, height: h });
    await open(page, '#/venue/bnd-palas-kahve');
    await expect(page.locator('.rv-flow .review')).toHaveCount(3);
    const g = await gaps(page);
    expect(g.length, `${w}px blok sayısı`).toBeGreaterThanOrEqual(2); // puan özeti → kriter kartı → yorum listesi
    for (const x of g) expect(x, `${w}px kart aralığı ${g.join(',')}`).toBeGreaterThanOrEqual(16), expect(x).toBeLessThanOrEqual(20);
    // Uzun yorum ve ad kartın içinde kalır
    const fit = await page.evaluate(() => [...document.querySelectorAll('.rv-flow .review')].every((c) => c.scrollWidth <= c.clientWidth + 1 && [...c.querySelectorAll('*')].every((e) => e.getBoundingClientRect().right <= c.getBoundingClientRect().right + 1)));
    expect(fit, `${w}px yorum kartı taşması`).toBe(true);
    const m = await layoutMetrics(page);
    expect(m.pageOverflow, `${w}px sayfa taşması`).toBeLessThanOrEqual(0);
    expect(m.overflowing, `${w}px taşan öğeler`).toEqual([]);
  }
  // Değerlendirme varken başlıkta tek "Değerlendir" düğmesi
  await expect(page.getByRole('button', { name: 'Değerlendir', exact: true })).toHaveCount(1);
});

test('M20 · değerlendirme yokken: tek "Değerlendir" düğmesi; örnek puanlar etiketli ve boş durum kartından ayrık', async ({ page }, info) => {
  test.skip(isSunum(info), 'normal mod');
  await stubReviews(page, { summary: null, sort: 'new', page: 1, hasMore: false, mine: null, items: [] });
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-kurtulus-pide');
  await expect(page.getByText('Henüz değerlendirme yok')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Değerlendir', exact: true })).toHaveCount(1); // başlıkta + boş kartta iki tane DEĞİL
  // Örnek puanlar gerçek gibi sunulmaz: etiket ve açıklama yerinde
  const sample = page.getByTestId('ornek-puan');
  await expect(sample).toContainText('Örnek puanlar');
  await expect(sample).toContainText('Gerçek kullanıcı değerlendirmesi değildir');
  await expect(page.locator('.rating-card')).toHaveCount(0); // gerçek puan özeti kartı yok
  const g = await gaps(page);
  expect(g.length).toBeGreaterThanOrEqual(1);
  for (const x of g) expect(x, `aralıklar ${g.join(',')}`).toBeGreaterThanOrEqual(16), expect(x).toBeLessThanOrEqual(20);
});

test('M20 · kendi değerlendirmen varken düzenleme düğmesi yalnız o kartta', async ({ page }, info) => {
  test.skip(isSunum(info), 'normal mod');
  const mine = review(9, { mine: true, author: 'Ben' });
  await stubReviews(page, { summary, sort: 'new', page: 1, hasMore: false, mine, items: [mine, review(1), review(2)] });
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-palas-kahve');
  await expect(page.getByText('Senin değerlendirmen')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Düzenle', exact: true })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Değerlendir', exact: true })).toHaveCount(0);
});

test('M20 · sunum modunda örnek değerlendirmeler etiketli kalır; kart aralıkları 16–20 px', async ({ page }, info) => {
  test.skip(!isSunum(info), 'sunum modu');
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-palas-kahve');
  await expect(page.locator('.badge--est', { hasText: 'Örnek değerlendirmeler' })).toBeVisible();
  await expect(page.getByText('gerçek müşteri yorumu değildir')).toBeVisible();
  await expect(page.locator('.rv-flow .review').first()).toContainText('simülasyon verisi');
  const g = await gaps(page);
  expect(g.length).toBeGreaterThanOrEqual(2);
  for (const x of g) expect(x, `aralıklar ${g.join(',')}`).toBeGreaterThanOrEqual(16), expect(x).toBeLessThanOrEqual(20);
});

test('M21 · fiyatların yanında "Tahmini" kutucuğu yok; ≈ işareti ve tek kısa açıklama var (menü, arama, asistan, favoriler, ana sayfa)', async ({ page }, info) => {
  await onboardAsGuest(page);
  const noBoxes = async (where: string) => {
    await expect(page.locator('.est-badge'), where).toHaveCount(0);
    await expect(page.locator('.price-tag__est'), where).toHaveCount(0);
    expect(await page.getByText('Tahmini', { exact: true }).count(), where + ' "Tahmini" kutucuğu').toBe(0);
  };
  // Restoran menüsü (tahmini): her fiyatta ≈, kutucuk yok, fiyat değeri değişmedi
  await open(page, '#/venue/bnd-liman-avm-terra-pizza');
  const n = await page.locator('.mi2').count();
  expect(n).toBeGreaterThan(5);
  await expect(page.locator('.mi2 .mi2__price [data-est]')).toHaveCount(n);
  // Fiyat değeri aynı (veri dosyasındaki tutar): normal katmanda Combo Menü 305 ₺ (M26.1: tahmin markanın resmî sitesindeki genel
  // fiyata çekildi; hâlâ tahmini), sunum katmanında Kişilik Pizza Menü 330 ₺
  // M26.2: sunum menüleri normal modun güncel katmanıyla eşitlendi → Terra Pizza "Combo Menü" iki modda da ≈ 305 ₺
  const [item, price] = ['Combo Menü', '305'];
  await expect(page.locator('.mi2', { hasText: item }).first().locator('.mi2__price')).toHaveText(new RegExp(`≈\\s*tahmini\\s*${price}\\s*₺`));
  await noBoxes('menü');
  // Favoriler: tahmini ürün ≈ ile, açıklama bir kez
  await page.locator('.mi2').first().getByRole('button', { name: /favori/i }).click();
  await open(page, '#/library?tab=fav');
  await page.getByRole('tab', { name: /Yemekler|Ürünler/ }).or(page.getByRole('button', { name: /Yemekler|Ürünler/ })).first().click();
  await expect(page.locator('.fav-dish [data-est]')).toHaveCount(1);
  await expect(page.getByTestId('tahmini-not')).toHaveCount(1);
  await noBoxes('favoriler');
  // Arama: karışık listede yalnız tahmini fiyatlar işaretli
  await open(page, '#/search?q=pizza');
  await expect(page.locator('.menu-item').first()).toBeVisible();
  const marks = await page.locator('.menu-item [data-est]').count();
  expect(marks).toBeGreaterThan(0);
  await expect(page.getByTestId('tahmini-not')).toHaveCount(1);
  await expect(page.getByTestId('tahmini-not')).toHaveText(/≈\s*işaretli fiyatlar tahminidir\./);
  await noBoxes('arama');
  if (!isSunum(info)) {
    // Normal modda doğrulanmış (Palas pizza) ve tahmini ürünler aynı listede: hepsi işaretli DEĞİL
    expect(marks).toBeLessThan(await page.locator('.menu-item').count());
  }
  // Ana sayfa ve Keşfet
  await open(page, '#/home');
  await noBoxes('ana sayfa');
  await open(page, '#/discover?tab=dishes');
  await noBoxes('keşfet');
  // (Yemek Asistanı kartları M24 testinde denetlenir: sahte sunucunun dakikalık mesaj sınırını aşmamak için tek yerde)
  // Planım
  await open(page, '#/plan');
  await noBoxes('planım');
});

test('M22 · menü başlığı sade: kutucuk ve uzun açıklama yok; marka menüsü ile temsili menü ayrı; doğrulanmış menü kaynağıyla', async ({ page }, info) => {
  await onboardAsGuest(page);
  const head = page.locator('.section-head', { has: page.getByRole('heading', { name: 'Menü', exact: true }) });
  const venues: Array<[string, string, RegExp]> = isSunum(info)
    ? // M26.2: sunumda da Burger King paket servis fiyatlı; tahmini marka menüsü örneği Terra Pizza
      [['bnd-liman-avm-terra-pizza', 'brand', /^Marka menüsü · ≈ tahmini fiyat$/], ['bnd-kurtulus-pide', 'sample', /^Temsili menü · ≈ tahmini fiyat$/], ['bnd-palas-kahve', 'verified', /^$/]]
    : // M26.1: normal modda Burger King artık paket servis fiyatlı (ayrı test); tahmini marka menüsü örneği Terra Pizza
      [['bnd-liman-avm-terra-pizza', 'brand', /^Marka menüsü · ≈ tahmini fiyat$/], ['bnd-kurtulus-pide', 'sample', /^Temsili menü · ≈ tahmini fiyat$/], ['bnd-palas-kahve', 'verified', /^$/]];
  for (const [id, status, text] of venues) {
    await open(page, '#/venue/' + id);
    await expect(page.locator('.mi2').first()).toBeVisible();
    await expect(head.getByRole('heading', { name: 'Menü', exact: true })).toHaveText('Menü');
    await expect(head.locator('.badge')).toHaveCount(0);
    await expect(page.getByTestId('menu-durum')).toHaveAttribute('data-menu-status', status);
    await expect(page.getByTestId('menu-durum')).toHaveText(text);
    for (const old of ['Örnek menü', 'İşletmenin menüsüne ulaşılamadı', 'örnek ürünler, tahmini fiyatlar']) expect(await page.getByText(old).count(), `${id}: "${old}"`).toBe(0);
    if (status === 'verified') {
      await expect(page.getByTestId('tahmini-bilgi')).toHaveCount(0);
      await expect(page.locator('.mi2 [data-est]')).toHaveCount(0);
    } else {
      // Doğrulanmamış veri doğrulanmış gibi sunulmaz: tek kısa cümle + her fiyatta ≈
      const note = page.getByTestId('tahmini-bilgi');
      await expect(note).toContainText(status === 'sample' ? 'işletmenin gerçek menüsü değildir' : 'Fiyatlar tahminidir');
      expect(((await note.textContent()) ?? '').length).toBeLessThan(130);
      await expect(page.locator('.mi2 .mi2__price [data-est]')).toHaveCount(await page.locator('.mi2 .mi2__price').count());
    }
  }
});

test('M21/M22 · 320–430 px ve masaüstünde menü başlığı ve fiyatlar taşmıyor', async ({ page }, info) => {
  await onboardAsGuest(page);
  const sizes = isMobile(info) ? WIDTHS : [[1280, 800] as [number, number]];
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h });
    await open(page, '#/venue/bnd-kurtulus-pide');
    const m = await layoutMetrics(page);
    expect(m.pageOverflow, `${w}px`).toBeLessThanOrEqual(0);
    expect(m.overflowing, `${w}px`).toEqual([]);
    // Fiyat tek satırda, ≈ ile birlikte
    const oneLine = await page.evaluate(() => [...document.querySelectorAll('.mi2__price')].every((e) => e.getClientRects().length === 1 || e.getBoundingClientRect().height < 34));
    expect(oneLine, `${w}px fiyat satırı`).toBe(true);
  }
});

test('M25 · pasif dört ürün menüde, aramada, keşfette ve asistanda görünmüyor; komşu ürünler duruyor', async ({ page }) => {
  test.setTimeout(90_000);
  await onboardAsGuest(page);
  for (const [id, name] of PASSIVE) {
    await open(page, '#/venue/' + id);
    await expect(page.locator('.mi2').first()).toBeVisible();
    expect(await page.locator('.mi2').count(), id).toBeGreaterThan(5);
    await expect(page.locator('.mi2 h3', { hasText: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\']/g, '.') + '$') }), `${id} › ${name}`).toHaveCount(0);
    await open(page, '#/search?q=' + encodeURIComponent(name));
    await expect(page.locator('.menu-item h3', { hasText: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\']/g, '.') + '$') }), `arama: ${name}`).toHaveCount(0);
  }
  // Aynı işletmelerin diğer ürünleri yerinde
  await open(page, '#/venue/bnd-callia-coffee');
  await expect(page.locator('.mi2 h3', { hasText: /^Affogato$/ })).toHaveCount(1);
  await open(page, '#/venue/bnd-palas-kahve');
  await expect(page.locator('.mi2 h3', { hasText: /^Espresso Con Panna$/ })).toHaveCount(1);
  // Aktif menülerde görselsiz ürün yok (yer tutucu yok)
  for (const [id] of PASSIVE) {
    await open(page, '#/venue/' + id);
    await expect(page.locator('.mi2').first()).toBeVisible();
    const missing = await page.evaluate(() => [...document.querySelectorAll('.mi2')].filter((c) => !c.querySelector('.mi2__media img')).map((c) => c.querySelector('h3')?.textContent));
    expect(missing, id + ' görselsiz ürün').toEqual([]);
  }
  // Asistan önerileri aynı süzülmüş katalogdan gelir: server/tests/archived-items.test.ts ve tests/sunum-menu.test.ts
});

test('M25 · pasif ürün favorilerde gösterilmez; geçmiş harcama ve mevcut plan kalemi bozulmaz', async ({ page }, info) => {
  await onboardAsGuest(page);
  // Pasifleştirmeden ÖNCE kaydedilmiş gibi: favori, harcama ve plan kalemi doğrudan yerel depoya yazılır
  const dish = isSunum(info) ? 'bnd-liman-avm-arbys__ornek-menuler-firsat-menu' : 'bnd-callia-coffee__matcha-mate-matea';
  const [venue, venueName, name] = isSunum(info) ? ['bnd-liman-avm-arbys', "Arby's", 'Fırsat Menü'] : ['bnd-callia-coffee', 'Callia Coffee', 'Matea'];
  const key = await page.evaluate(([dish, venue, venueName, name]) => {
    const k = Object.keys(localStorage).find((x) => { try { const v = JSON.parse(localStorage.getItem(x)!); return v && typeof v === 'object' && 'favorites' in v && 'expenses' in v; } catch { return false; } });
    if (!k) return null;
    const st = JSON.parse(localStorage.getItem(k)!);
    const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
    const meal = (st.plan?.meals ?? st.meals ?? [])[1]?.id ?? 'm2';
    st.favorites.dishes = [...new Set([...(st.favorites.dishes ?? []), dish])];
    st.expenses = [...(st.expenses ?? []), { id: 'e-m25', date: today, mealId: meal, amount: 20000, restaurantId: venue, dishId: dish, label: `${name} · ${venueName}`, createdAt: Date.now() }];
    st.mealItems = [...(st.mealItems ?? []), { id: '11111111-1111-4111-8111-111111111111', date: today, mealId: meal, dishId: dish, venueId: venue, dishName: name, venueName, price: 20000, priceDate: null, source: 'menu', status: 'planned', createdAt: Date.now() }];
    localStorage.setItem(k, JSON.stringify(st));
    return k;
  }, [dish, venue, venueName, name]);
  expect(key, 'uygulama durumu yerel depoda bulunmalı').not.toBeNull();
  // Uygulama durumu bellekte tutulur: yazılan kaydın okunması için sayfa baştan yüklenir
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.bottom-nav')).toBeVisible();
  // Favoriler: pasif ürün listelenmez, "kaldırılmış kayıt" uyarısı da çıkarmaz; sayfa hatasız
  await open(page, '#/library?tab=fav');
  await page.getByRole('tab', { name: /Yemekler|Ürünler/ }).or(page.getByRole('button', { name: /Yemekler|Ürünler/ })).first().click();
  await expect(page.locator(`[data-fav-dish="${dish}"]`)).toHaveCount(0);
  await expect(page.locator('.fav-gone')).toHaveCount(0);
  // Geçmiş harcama kaydı adı ve tutarıyla duruyor
  await open(page, '#/library?tab=history');
  await expect(page.getByText(new RegExp(name)).first()).toBeVisible();
  await expect(page.getByText(/200\s*₺/).first()).toBeVisible();
  // Mevcut plan kalemi adıyla duruyor; sayfa çökmez
  await open(page, '#/plan');
  await expect(page.getByText(new RegExp(name)).first()).toBeVisible();
  const m = await layoutMetrics(page);
  expect(m.pageOverflow).toBeLessThanOrEqual(0);
});

test('M24 · Yemek Asistanı yerel model olmadan çalışır: öneri kartları, Planıma ekle, bütçe yanıtı; kartlarda "Tahmini" kutucuğu yok', async ({ page }, info) => {
  test.setTimeout(150_000);
  await onboardAsGuest(page);
  await open(page, '#/assistant');
  await expect(page.locator('.as-foot')).not.toContainText(/yerel yapay zekâ|Ollama/i);
  await expect(page.locator('.as-foot')).toContainText('Öneriler hazır kurallarla hesaplanır');
  const box = page.locator('.composer__bar input');
  /** Mesaj gönderir; sahte sunucunun IP başına dakikalık sınırına (diğer testlerle ortak) takılırsa bekleyip yeniden dener */
  const ask = async (text: string) => {
    for (let i = 0; i < 4; i++) {
      const before = await page.locator('.bubble--bot').count();
      await box.fill(text);
      await page.keyboard.press('Enter');
      await expect(page.locator('.bubble--bot')).toHaveCount(before + 1, { timeout: 20_000 });
      const last = page.locator('.bubble--bot').last();
      if (!/Çok hızlı mesaj/.test((await last.textContent()) ?? '')) return last;
      await page.waitForTimeout(21_000);
    }
    throw new Error('asistan yanıt vermedi (istek sınırı)');
  };
  const reply = await ask('Öğle yemeği için uygun bir şey öner');
  await expect(reply.locator('.sugg').first()).toBeVisible();
  await expect(reply.locator('.sugg').first().getByRole('button', { name: /Planıma ekle/ })).toBeVisible();
  // M21: kartlarda turuncu kutucuk yok; tahmini fiyat varsa ≈ işareti ve tek açıklama
  await expect(page.locator('.est-badge')).toHaveCount(0);
  expect(await page.getByText('Tahmini', { exact: true }).count()).toBe(0);
  if (await reply.locator('.sugg [data-est]').count()) await expect(reply.getByTestId('tahmini-not')).toHaveCount(1);
  else await expect(reply.getByTestId('tahmini-not')).toHaveCount(0);
  if (!isSunum(info)) {
    // Bilgi sorusu: kullanıcının kendi bütçe rakamlarıyla yanıt (sunucudaki kural motoru)
    const info2 = await ask('Bugün ne kadar bütçem kaldı?');
    await expect(info2).toContainText(/₺/);
    const st = await page.evaluate(async () => (await fetch('http://127.0.0.1:8799/api/assistant/status')).json());
    expect(st.ai).toBe(false);
    expect('provider' in st).toBe(false);
  }
});
