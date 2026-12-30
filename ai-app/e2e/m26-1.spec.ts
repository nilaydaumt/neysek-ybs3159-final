// M26.1 · Gerçek fiyatların entegrasyonu — fiyat türü ayrımı (restoran içi / paket servis / tahmini) tarayıcı testleri.
// Chromium simülasyonudur; gerçek cihaz testi değildir. Yalnız normal mod: sunum modunun örnek menü katmanı ayrıdır ve değişmedi.
import { expect, test } from '@playwright/test';
import { isSunum, layoutMetrics, onboardAsGuest, open } from './support/app';

const price = (name: string) => `.mi2:has(h3:text-is("${name}")) .mi2__price`;

test('M26.1 · menü başlığı fiyat türünü kısa ve görünür yazar; paket servis fiyatı restoran içi gibi sunulmaz', async ({ page }, info) => {
  test.skip(isSunum(info), 'normal mod');
  await onboardAsGuest(page);
  // Tamamı şubenin paket servis fiyatı: işaret yok, başlık ve tek cümle türü söyler
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  await expect(page.locator('.mi2').first()).toBeVisible();
  // M53: başlıkta ve menünün altında paket servis açıklaması yok; boş kutu da kalmaz. Fiyat yalnız tutardır ("P" yok).
  await expect(page.getByTestId('menu-durum')).toHaveText('');
  await expect(page.getByTestId('menu-durum')).toBeHidden();
  await expect(page.locator('.mi2 [data-est]')).toHaveCount(0);
  await expect(page.locator('.mi2 [data-del], .mi2 .del-mark')).toHaveCount(0);
  await expect(page.locator(price('Whopper® Menü'))).toHaveText(/^465\s*₺$/);
  await expect(page.getByTestId('fiyat-turu-bilgi')).toHaveCount(0);
  // Paket servis fiyatı restoran içi fiyat gibi sunulmaz: tür, yemek detayındaki bilgi düğmesinde yazar (bkz. m53.spec.ts)
  await expect(page.getByTestId('tahmini-bilgi')).toHaveCount(0);
  expect(await page.getByText('Tahmini', { exact: true }).count()).toBe(0);
  expect(await page.locator('.badge', { hasText: /paket|servis/i }).count(), 'ürün başına kutucuk/etiket eklenmedi').toBe(0);
  // Karışık menü: gerçek fiyatlar işaretsiz, doğrulanamayan tek ürün ≈ ile
  await open(page, '#/venue/bnd-liman-avm-arbys');
  await expect(page.getByTestId('menu-durum')).toHaveText('≈ tahmini fiyat') /* M53: paket servis ifadesi başlıkta yok; ≈ anlamı kalır */;
  await expect(page.locator('.mi2 .mi2__price [data-est]')).toHaveCount(1);
  await expect(page.locator(price('Akdeniz Salata'))).toContainText('≈');
  await expect(page.locator(price("Beef'n Cheddar Menü"))).toHaveText(/^480\s*₺$/);
  await expect(page.locator('.mi2', { hasText: 'Fırsat Menü' })).toHaveCount(0); // M25 pasif ürün geri gelmedi
  // Restoran içi gerçek fiyat (işletmenin kendi menüsü) + temsili ürünler
  await open(page, '#/venue/bnd-albatros-cafe');
  await expect(page.getByTestId('menu-durum')).toHaveText('≈ tahmini fiyat') /* M47: tarih ve "kontrol" ifadesi başlıkta yok */;
  await expect(page.locator(price('Menemen'))).toHaveText(/^120\s*₺$/);
  await expect(page.locator('.mi2 .mi2__price [data-est]')).toHaveCount(7);
  // M53: fiyat kaynağı cümlesi kaldırıldı; yalnız ≈ işaretinin anlamı kalır (tür ve kaynak yemek detayındaki bilgi düğmesinde)
  await expect(page.getByTestId('fiyat-turu-bilgi')).toContainText('≈ işaretli');
  await expect(page.getByTestId('fiyat-turu-bilgi')).not.toContainText('paket servis');
  // Şubesi resmen teyit edilemeyen kaynak: fiyat tahmini kalır
  await open(page, '#/venue/bnd-liman-avm-pasaport-pizza');
  await expect(page.getByTestId('menu-durum')).toHaveText('Marka menüsü · ≈ tahmini fiyat');
  await expect(page.locator('.mi2 .mi2__price [data-est]')).toHaveCount(await page.locator('.mi2 .mi2__price').count());
  // Doğrulanmış kataloglar değişmedi
  await open(page, '#/venue/bnd-palas-kahve');
  await expect(page.getByTestId('menu-durum')).toHaveText('') /* M47: işletmenin kendi menüsünde başlık altı satır yok; kaynak "Bilgi ve kaynaklar" bölümünde */;
  await expect(page.locator('.mi2 [data-est], .mi2 [data-del]')).toHaveCount(0);
});

test('M26.1 · Neya ve Snack & Rice gerçek menü ürünleriyle listelenir; eski örnek ürünler menüde yok, her ürünün görseli var', async ({ page }, info) => {
  test.skip(isSunum(info), 'normal mod');
  await onboardAsGuest(page);
  for (const [id, has, gone, n] of [['bnd-neya-street-food', 'Neya Burger', 'Klasik Burger', 14], ['bnd-snack-rice-foods', 'Kremalı Mantarlı Tavuklu Makarna', 'Fettuccine Alfredo', 14]] as const) {
    await open(page, '#/venue/' + id);
    await expect(page.locator('.mi2')).toHaveCount(n);
    await expect(page.getByTestId('menu-durum')).toHaveText('') /* M53: paket servis ifadesi başlıkta yok */;
    await expect(page.getByTestId('menu-durum')).toHaveAttribute('data-menu-status', 'branch');
    await expect(page.locator('.mi2 h3', { hasText: has }).first()).toBeVisible();
    await expect(page.locator(`.mi2 h3:text-is("${gone}")`)).toHaveCount(0);
    await expect(page.locator('.mi2 [data-est]')).toHaveCount(0);
    // Görseli olmayan aktif ürün yok: her kartta yüklenmiş bir fotoğraf (yer tutucu değil)
    await page.locator('.mi2').last().scrollIntoViewIfNeeded();
    const imgs = await page.locator('.mi2 .mi2__media img').evaluateAll((els) => els.map((e) => (e as HTMLImageElement).currentSrc || (e as HTMLImageElement).src).filter(Boolean).length);
    expect(imgs).toBe(n);
    const m = await layoutMetrics(page);
    expect(m.pageOverflow).toBeLessThanOrEqual(0);
  }
});

test('M26.1 → M53 · karışık listelerde paket servis fiyatında "P" işareti ve açıklaması yok; tür veri katmanında korunur ve plana türüyle eklenir', async ({ page }, info) => {
  test.skip(isSunum(info), 'normal mod');
  await onboardAsGuest(page);
  // Arama: Burger King ürünleri paket servis işaretli; tahmini işaretiyle karışmaz
  await open(page, '#/search?q=whopper');
  await expect(page.locator('.menu-item').first()).toBeVisible();
  await expect(page.locator('.menu-item [data-del], .menu-item .del-mark')).toHaveCount(0);
  await expect(page.locator('.menu-item [data-est]')).toHaveCount(0);
  await expect(page.getByTestId('paket-not')).toHaveCount(0);
  await expect(page.getByTestId('tahmini-not')).toHaveCount(0);
  // Fiyat yalnız tutar: önünde harf yok
  for (const t of await page.locator('.menu-item .price-tag, .menu-item [class*="price"]').allInnerTexts()) expect(t.trim(), t).not.toMatch(/^P\b/);
  // Doğrulanmış restoran içi fiyatta (Palas) hiçbir işaret yok
  await open(page, '#/search?q=türk kahvesi');
  await expect(page.locator('.menu-item').first()).toBeVisible();
  await expect(page.locator('.menu-item', { hasText: 'Palas' }).first().locator('[data-del], [data-est]')).toHaveCount(0);
  // Favoriler
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  await page.locator('.mi2').first().getByRole('button', { name: /favori/i }).click();
  await open(page, '#/library?tab=fav');
  await page.getByRole('tab', { name: /Yemekler|Ürünler/ }).or(page.getByRole('button', { name: /Yemekler|Ürünler/ })).first().click();
  await expect(page.locator('.fav-dish')).toHaveCount(1);
  await expect(page.locator('.fav-dish [data-del], .fav-dish .del-mark')).toHaveCount(0);
  await expect(page.locator('.fav-dish [data-est]')).toHaveCount(0);
  await expect(page.getByTestId('paket-not')).toHaveCount(0);
  // Plana ekleme penceresinde paket servis açıklaması yok; kalem yine türüyle kaydedilir (veri katmanı)
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  await page.locator('.mi2__add').first().click();
  await expect(page.locator('.plan2__price small')).toHaveCount(0);
  await page.getByRole('dialog', { name: 'Öğün planına ekle' }).getByRole('button', { name: 'Planıma ekle' }).click();
  const kinds = await page.evaluate(() => {
    const raw = Object.entries(localStorage).find(([k]) => /^neysek\.(prototype|sunum)\.v1$/.test(k))?.[1];
    return (JSON.parse(raw ?? '{}').mealItems ?? []).map((i: { priceKind?: string }) => i.priceKind);
  });
  expect(kinds).toEqual(['delivery']);
});

test('M26.1 · geçmiş harcama geriye dönük değişmez; mevcut plan kalemi sessizce değişmez, güncel fiyat bildirilir; eski örnek ürünlü kayıt bozulmaz', async ({ page }, info) => {
  test.skip(isSunum(info), 'normal mod');
  await onboardAsGuest(page);
  // M26.1'den ÖNCE kaydedilmiş gibi: Whopper® Menü 445 ₺ (eski tahmin) harcama + plan; Neya'nın eski örnek ürünü planda
  const key = await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => { try { const v = JSON.parse(localStorage.getItem(x)!); return v && typeof v === 'object' && 'favorites' in v && 'expenses' in v; } catch { return false; } });
    if (!k) return null;
    const st = JSON.parse(localStorage.getItem(k)!);
    const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
    // Bugünün planındaki (yoksa şablondaki) gerçek bir öğün kimliği: kalem "silinmiş öğün"e düşmesin
    const meals = (st.plans?.[today]?.meals ?? st.template ?? []).filter((m: { kind?: string }) => m.kind !== 'reserve');
    const meal = meals[1]?.id ?? meals[0]?.id;
    if (!meal) return null;
    const bk = 'bnd-liman-avm-burger-king__tahmini-menuler-whopper-menu';
    st.expenses = [...(st.expenses ?? []), { id: 'e-m261', date: today, mealId: meal, amount: 44500, restaurantId: 'bnd-liman-avm-burger-king', dishId: bk, label: 'Whopper® Menü · Burger King (Liman AVM)', createdAt: Date.now() }];
    st.mealItems = [
      ...(st.mealItems ?? []),
      { id: '22222222-2222-4222-8222-222222222222', date: today, mealId: meal, dishId: bk, venueId: 'bnd-liman-avm-burger-king', dishName: 'Whopper® Menü', venueName: 'Burger King (Liman AVM)', price: 44500, priceDate: null, source: 'menu', estimated: true, status: 'planned', createdAt: Date.now() },
      { id: '33333333-3333-4333-8333-333333333333', date: today, mealId: meal, dishId: 'bnd-neya-street-food__tahmini-burgerler-klasik-burger', venueId: 'bnd-neya-street-food', dishName: 'Klasik Burger', venueName: 'Neya Street Food', price: 26000, priceDate: null, source: 'menu', estimated: true, status: 'planned', createdAt: Date.now() },
    ];
    localStorage.setItem(k, JSON.stringify(st));
    return k;
  });
  expect(key, 'uygulama durumu yerel depoda bulunmalı').not.toBeNull();
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.bottom-nav')).toBeVisible();
  // Geçmiş harcama: kaydedilen tutar aynen duruyor
  await open(page, '#/library?tab=history');
  await expect(page.getByText(/Whopper® Menü/).first()).toBeVisible();
  await expect(page.getByText(/445\s*₺/).first()).toBeVisible();
  // Planım: kayıtlı tutar 445 ₺ olarak kalır; güncel menü fiyatı (465 ₺, paket servis) ayrıca bildirilir
  await open(page, '#/plan');
  const card = page.locator('.pl-item', { hasText: 'Whopper® Menü' }).first();
  await expect(card.locator('.pl-item__price')).toHaveText(/445\s*₺/);
  await expect(card.getByTestId('plan-fiyat-degisti')).toHaveText(/Menüdeki güncel fiyat 465\s*₺ \(paket servis\) · kaydın değiştirilmedi/);
  // Eski örnek ürün: adı ve tutarıyla duruyor, bildirim uydurulmuyor (ürün artık katalogda yok), sayfa çökmüyor
  const old = page.locator('.pl-item', { hasText: 'Klasik Burger' }).first();
  await expect(old.locator('.pl-item__price')).toHaveText(/260\s*₺/);
  await expect(old.getByTestId('plan-fiyat-degisti')).toHaveCount(0);
  // Yerel kayıt gerçekten değişmedi
  const saved = await page.evaluate((k) => (JSON.parse(localStorage.getItem(k!)!).mealItems as { id: string; price: number }[]).filter((i) => /^(2|3)\1{7}/.test(i.id)).map((i) => i.price), key);
  expect(saved).toEqual([44500, 26000]);
  const exp = await page.evaluate((k) => (JSON.parse(localStorage.getItem(k!)!).expenses as { id: string; amount: number }[]).find((e) => e.id === 'e-m261')!.amount, key);
  expect(exp).toBe(44500);
  const m = await layoutMetrics(page);
  expect(m.pageOverflow).toBeLessThanOrEqual(0);
});
