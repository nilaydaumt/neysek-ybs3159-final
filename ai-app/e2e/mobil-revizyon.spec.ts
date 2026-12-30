// Mobil önizleme revizyonu (M01–M05). Canlı veritabanı yok: misafir kullanıcı + sahte yerel API / sunum verisi.
// Gerçek telefondaki güvenli alan davranışı burada yalnız BENZETİLİR (--native-safe-* değişkenleri elle verilir).
import { expect, test, type Page } from '@playwright/test';
import { onboardAsGuest, open } from './support/app';

const plannedOf = (page: Page) =>
  page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => /^neysek\.(prototype|sunum)\.v1$/.test(x))!;
    const s = JSON.parse(localStorage.getItem(k)!);
    const plan = s.plans[Object.keys(s.plans).sort().pop()!];
    return { budget: plan.budget / 100, meals: Object.fromEntries(plan.meals.map((m: { name: string; planned: number }) => [m.name, m.planned / 100])) as Record<string, number> };
  });

test('M03 · başlangıç akışında ayrı gizlilik sayfası yok; adımlar 1/3 → 3/3; bilgi Gizlilik ve güvenlik ekranında', async ({ page }) => {
  await page.goto('./#/auth?mode=register');
  await page.getByRole('button', { name: 'Misafir olarak devam et' }).click();
  await expect(page.getByRole('heading', { name: 'Bugün nerede yiyeceksin?' })).toBeVisible();
  await expect(page.getByText('Verilerin nasıl kullanılır?')).toHaveCount(0);
  await expect(page.getByLabel('Adım 1 / 3')).toBeVisible();
  await expect(page.locator('.nl .steps > span')).toHaveCount(3);
  await page.getByRole('radio', { name: /Paşakent Mahallesi/ }).click();
  await page.getByRole('button', { name: 'Konumu onayla' }).click();
  await expect(page.getByLabel('Adım 2 / 3')).toBeVisible();
  await page.getByRole('button', { name: 'Bütçemi belirle' }).click();
  await expect(page.getByLabel('Adım 3 / 3')).toBeVisible();
  await page.getByRole('button', { name: 'Atla' }).click();
  await expect(page).toHaveURL(/#\/home/);

  await open(page, '#/settings/privacy');
  await expect(page.getByRole('heading', { name: 'Verilerin nasıl kullanılır?' })).toBeVisible();
  await expect(page.getByText('Yalnız bu cihazda kalan')).toBeVisible();
  await expect(page.getByRole('button', { name: /KVKK Aydınlatma Metni/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Gizlilik Politikası/ })).toBeVisible();
});

// M14 ile beklenti güncellendi: ilk kurulum adımından geri = KARŞILAMA ekranı (önceden giriş ekranıydı)
test('M03/M14 · konum adımında geri: misafir karşılama ekranına döner (gizlilik sayfasına değil)', async ({ page }) => {
  await page.goto('./#/auth?mode=register');
  await page.getByRole('button', { name: 'Misafir olarak devam et' }).click();
  await page.locator('[data-nl="back"]').click();
  await expect(page).toHaveURL(/#\/welcome/);
  await expect(page.getByText('Verilerin nasıl kullanılır?')).toHaveCount(0);
});

test('M04 · öğün bütçesi artınca diğer öğünlerden dengeli düşer; Rezerv korunur; geri alınabilir', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/plan');
  const before = await plannedOf(page);
  const total = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);
  expect(total(before.meals)).toBe(before.budget); // dağıtılmamış tutar yok: eskiden artırma düğmesi kilitliydi

  await page.getByRole('button', { name: 'Bütçe dağılımı' }).first().click();
  const up = page.getByRole('button', { name: 'Kahvaltı 1 ₺ artır' });
  await expect(up).toBeEnabled();
  await up.click();
  await up.click();
  const after = await plannedOf(page);
  expect(after.meals['Kahvaltı']).toBe(before.meals['Kahvaltı'] + 2);
  expect(total(after.meals)).toBe(before.budget);
  expect(Object.values(after.meals).every((v) => Number.isInteger(v))).toBe(true);
  // 7.2.7: Rezerv varsayılan olarak korunur; iki lira iki ayrı öğünden düşer
  expect(after.meals['Rezerv']).toBe(before.meals['Rezerv']);
  expect(after.meals['Öğle']).toBe(before.meals['Öğle'] - 1);
  expect(after.meals['Akşam']).toBe(before.meals['Akşam'] - 1);
  const note = page.locator('.meal-editor__note').first();
  await expect(note).toContainText('Kahvaltı 2 ₺ artırıldı; Öğle −1 ₺, Akşam −1 ₺.');

  // Geri al: bütün öğünler eski tutarına döner
  await note.getByRole('button', { name: 'Geri al' }).click();
  expect((await plannedOf(page)).meals).toEqual(before.meals);

  // Kullanıcı açıkça isterse Rezerv'den aktarılır (ve önce Rezerv kullanılır)
  await page.getByLabel(/Rezervden aktar/).check();
  const field = page.getByLabel('Kahvaltı planlanan tutar');
  await field.fill(String(before.meals['Kahvaltı'] + before.meals['Rezerv'] + 10));
  await field.blur();
  const last = await plannedOf(page);
  expect(last.meals['Rezerv']).toBe(0);
  expect(last.meals['Öğle']).toBe(before.meals['Öğle'] - 5);
  expect(last.meals['Akşam']).toBe(before.meals['Akşam'] - 5);
  expect(total(last.meals)).toBe(before.budget);
});

test('M02 · şifre alanları yönlendirici örnek metin gösterir', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'sunum modunda hesap ekranı yok');
  await page.goto('./#/auth?mode=login');
  await expect(page.getByPlaceholder('Şifreni gir')).toBeVisible();
  await page.goto('./#/auth?mode=register');
  await expect(page.getByPlaceholder('En az 8 karakter')).toBeVisible();
  await expect(page.getByPlaceholder('Şifreni tekrar yaz')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gizlilik Politikası' })).toBeVisible();
});

test('M01 · kabuk ölçü bildirince içerik çentiğin altında başlar, karşılama zemini en üste kadar uzanır', async ({ page }, info) => {
  test.skip(!info.project.name.endsWith('mobil'), 'yalnız telefon görünümü');
  await page.addInitScript(() => {
    const f = () => {
      const e = document.documentElement;
      if (!e) return;
      e.classList.add('is-native');
      e.style.setProperty('--native-safe-t', '47px');
      e.style.setProperty('--native-safe-b', '34px');
    };
    f();
    document.addEventListener('DOMContentLoaded', f);
  });
  await page.goto('./#/welcome');
  const wl = page.locator('.wl');
  await expect(wl).toBeVisible();
  expect((await wl.boundingBox())!.y).toBe(0);
  expect((await page.locator('.wl__logo-img').boundingBox())!.y).toBeGreaterThanOrEqual(47);
  const vh = page.viewportSize()!.height;
  const cta = (await page.getByRole('button', { name: 'Giriş Yap' }).boundingBox())!;
  expect(cta.y + cta.height).toBeLessThanOrEqual(vh - 34);
  // Karşılama ekranında durum çubuğu bandı yok; diğer ekranlarda sayfa renginde bant var
  expect(await page.evaluate(() => getComputedStyle(document.body, '::before').display)).toBe('none');
  await onboardAsGuest(page);
  expect(await page.evaluate(() => getComputedStyle(document.body, '::before').height)).toBe('47px');
  const nav = (await page.locator('.bottom-nav').boundingBox())!;
  expect(Math.round(nav.y + nav.height)).toBe(vh);
});

/* ───────── Aşama 7.2.7 ───────── */
test('M06 · normal modda menüsü olmayan şubede tahmini menü görünür; etiketlidir ve plana "tahmini" olarak eklenir', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'sunum modunun kendi ek menü katmanı ayrı test edilir');
  await onboardAsGuest(page);
  // M26.1: Burger King (Liman AVM) artık şubenin paket servis fiyatlarını gösteriyor (e2e/m26-1.spec.ts); tahmini marka menüsü
  // örneği olarak fiyatı yalnız marka genelinde bilinen Terra Pizza kullanılır. Beklenen davranış aynıdır.
  await open(page, '#/venue/bnd-liman-avm-terra-pizza');
  // M21/M22 (7.3.3, kullanıcı kararı): turuncu "Marka menüsü" / "Tahmini" kutucukları kaldırıldı. Aynı bilgi artık kısa durum
  // satırı + fiyatın önündeki ≈ işareti + menü altındaki tek cümleyle verilir (beklenti buna göre güncellendi; şeffaflık korunur).
  await expect(page.getByTestId('menu-durum')).toHaveText('Marka menüsü · ≈ tahmini fiyat');
  const first = page.locator('.mi2').first();
  await expect(first.locator('.mi2__price [data-est]')).toHaveCount(1);
  await expect(first.locator('.mi2__price')).toContainText('≈');
  await expect(page.locator('.mi2__warn')).toHaveCount(0); // her kartta tekrarlanan uyarı yok
  await expect(page.getByTestId('tahmini-bilgi')).toContainText('Fiyatlar tahminidir') /* M47 */;
  // Doğrulanmış menüde tahmini işareti yok
  await open(page, '#/venue/bnd-palas-kahve');
  await expect(page.locator('.mi2').first()).toBeVisible();
  await expect(page.locator('.mi2 [data-est]')).toHaveCount(0);
  await expect(page.getByTestId('menu-durum')).toHaveText('') /* M47 */;
  await expect(page.getByTestId('tahmini-bilgi')).toHaveCount(0);
});

test('M06 · örnek menü, işletmenin gerçek menüsü olmadığını açıkça söyler', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'normal mod');
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-kurtulus-pide');
  // M22: "Örnek menü" kutucuğu yerine kısa durum satırı; marka menüsünden AYRI ifade ("Temsili menü")
  await expect(page.getByTestId('menu-durum')).toHaveText('Temsili menü · ≈ tahmini fiyat');
  await expect(page.getByTestId('menu-durum')).toHaveAttribute('data-menu-status', 'sample');
  await expect(page.getByTestId('tahmini-bilgi')).toContainText('işletmenin gerçek menüsü değildir');
});

test('M07 · gerçek değerlendirme yokken puanlar "Örnek" etiketlidir; ana sayfada örnek kazanan ayrı gösterilir', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'normal mod');
  await onboardAsGuest(page);
  // M37: tek "örnek kazanan" kartı yerine ilk 5; örnek puan kullanıldığı bölüm başlığındaki küçük ibareyle belirtilir
  const sec = page.getByTestId('haftalik');
  await expect(sec.getByTestId('haftalik-demo')).toHaveText('Örnek puanlar');
  await expect(sec.locator('.hm-weekly')).toHaveCount(5);
  await expect(sec).not.toContainText('örnek kazanan');
  await open(page, '#/venue/bnd-kurtulus-pide');
  await expect(page.getByTestId('ornek-puan')).toContainText('Gerçek kullanıcı değerlendirmesi değildir');
  await open(page, '#/weekly');
  await expect(page.getByTestId('ornek-kazanan')).toContainText('gerçek kazanan');
});

test('M12 · açılış ekranı sabit süre beklemez; logo halkası görünür ve içerik gelince kapanır', async ({ page }) => {
  await onboardAsGuest(page);
  const t0 = Date.now();
  await page.reload();
  await expect(page.locator('.hm-weekly').first()).toBeVisible();
  expect(Date.now() - t0).toBeLessThan(5000);
  await expect(page.locator('.splash')).toHaveCount(0);
});

test('Plan · planlanan ürünün fiyatı düzenlenebilir ve tahmini olarak işaretlenir', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'normal mod');
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-palas-kahve');
  await page.locator('.mi2__add').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Planıma ekle' }).click();
  await open(page, '#/plan');
  await page.locator('.pl-item__more').first().click();
  const f = page.getByLabel('Fiyatı düzenle');
  await f.fill('123');
  await page.locator('.pl-price-edit').getByRole('button', { name: 'Kaydet' }).click();
  const items = await page.evaluate(() => JSON.parse(localStorage.getItem('neysek.prototype.v1')!).mealItems as { price: number; estimated?: boolean }[]);
  expect(items[0].price).toBe(12300);
  expect(items[0].estimated).toBe(true);
});

/* ───────── Aşama 7.2.8 · konum ───────── */
/* ───────── M15 · Konum: yalnız resmî mahalleler; gerçek konum → mahalle (onaylı) ─────────
   Önceki 7.2.8 / Kapanış 1 konum testlerinin yerini alır: "Liman AVM", genel bölgeler ve "en yakın yere eşleme" kullanıcı
   isteğiyle kaldırıldı. Konumdan mahalle bulma testlerde SAHTE Nominatim ile çalışır (e2e/support/mock-api.ts); ağa çıkılmaz. */
const toLocationStep = async (page: Page) => {
  await page.goto('./#/auth?mode=register');
  await page.getByRole('button', { name: 'Misafir olarak devam et' }).click();
  await expect(page.getByTestId('mahalle-listesi')).toBeVisible();
};
const savedLocation = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('neysek.location') ?? 'null'));
const nextDisabled = (page: Page) => page.evaluate(() => (document.querySelector('[data-nl="next"]') as HTMLButtonElement).disabled);

test('M15 · konum listesi: yalnız 55 resmî mahalle, alfabetik; genel bölge / AVM / kampüs yok; arama çalışır', async ({ page }) => {
  await toLocationStep(page);
  const list = page.getByTestId('mahalle-listesi');
  await expect(list.getByRole('radio')).toHaveCount(55);
  const labels = await list.locator('.nl-opt b').allTextContents();
  expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, 'tr', { numeric: true })));
  expect(labels.every((l) => /Mahallesi$|^Yeni Mahalle$/.test(l))).toBe(true);
  for (const gone of ['Liman AVM', 'Kampüs çevresi', 'Sahil yolu', 'Çarşı yolu', 'genel bölge']) await expect(page.locator('.nl').getByText(gone)).toHaveCount(0);
  await expect(page.getByRole('radiogroup')).toHaveCount(1);
  await page.getByLabel('Mahalle ara').fill('haydar');
  await expect(list.getByRole('radio')).toHaveCount(1);
  await page.getByLabel('Mahalle ara').fill('kampüs');
  await expect(page.getByText('Aramanla eşleşen mahalle yok')).toBeVisible();
  expect(await nextDisabled(page)).toBe(true);
});

test('M15 · işletmesi olmayan mahalle de seçilir; katalogun tamamı erişilebilir kalır; yakınlık iddiası yok', async ({ page }, info) => {
  await toLocationStep(page);
  await page.getByLabel('Mahalle ara').fill('ihsaniye');
  const opt = page.getByTestId('mahalle-listesi').getByRole('radio', { name: /İhsaniye Mahallesi/ });
  await expect(opt).toContainText('Tüm katalog gösterilir');
  await opt.click();
  await page.getByRole('button', { name: 'Konumu onayla' }).click();
  const saved = await savedLocation(page);
  expect(saved.id).toBe('mah:ihsaniye-mahallesi');
  expect(saved.center).toBeUndefined();
  expect(saved.lat).toBeUndefined();
  await page.getByRole('button', { name: 'Bütçemi belirle' }).click();
  await page.getByRole('button', { name: 'Atla' }).click();
  await expect(page.getByRole('button', { name: /Konum: İhsaniye Mahallesi/ })).toBeVisible();
  if (info.project.name.startsWith('sunum')) return;
  await open(page, '#/discover');
  // M30: liste üstündeki "N doğrulanmış işletme · M gösteriliyor" satırı kaldırıldı; listenin yüklendiği kartlardan doğrulanır
  await expect(page.locator('.rcard').first()).toBeVisible();
  await expect(page.getByText(/doğrulanmış işletme ·/)).toHaveCount(0);
  await expect(page.getByText(/yakınlığa göre|kuş uçuşu/)).toHaveCount(0);
});

test('M15 · gerçek konum: bulunan mahalle gösterilir, kullanıcı ONAYLAMADAN seçilmez; yalnız yaklaşık konum cihazda saklanır', async ({ page, context }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'sunum modu çevrimdışıdır: konumdan mahalle bulunmaz (ayrı testte)');
  await context.grantPermissions(['geolocation']);
  // GPS düzeltmesi: mahalle CİHAZDAKİ sınırlardan bulunur (bu nokta Haydar Çavuş Mahallesi'nin içindedir); sunucuya mahalle sorulmaz
  const locateCalls: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/api/areas/locate')) locateCalls.push(r.url()); });
  await context.setGeolocation({ latitude: 40.35212345, longitude: 27.97054321, accuracy: 30 });
  await toLocationStep(page);
  await page.locator('[data-nl="gps"]').click();
  await expect(page.getByTestId('konum-aciklama')).toContainText('OpenStreetMap');
  await page.locator('[data-nl="allow"]').click();
  const box = page.getByTestId('mahalle-onay');
  await expect(box).toContainText('Haydar Çavuş Mahallesi');
  await expect(box).toContainText('OpenStreetMap');
  expect(await nextDisabled(page)).toBe(true); // onaylanmadan seçim yok
  expect(await savedLocation(page)).toBeNull();
  await page.locator('[data-nl="suggest-yes"]').click();
  await expect(page.getByRole('radio', { name: /Haydar Çavuş Mahallesi/ })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Konumu onayla' }).click();
  const saved = await savedLocation(page);
  expect(saved.id).toBe('mah:haydar-cavus-mahallesi');
  expect(saved.gps).toBe(true);
  expect([saved.lat, saved.lon]).toEqual([40.352, 27.971]); // 3 ondalık (≈ 100 m); kesin koordinat saklanmaz
  expect(JSON.stringify(await page.evaluate(() => ({ ...localStorage })))).not.toContain('40.35212');
  expect(locateCalls, 'mahalle cihazda bulundu; sunucuya sorulmadı').toHaveLength(0);
});

test('M15 · gerçek konum: "Hayır" denirse mahalle atanmaz, konum saklanmaz; elle seçim sunulur', async ({ page, context }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'normal mod');
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 40.3521, longitude: 27.9705, accuracy: 30 });
  await toLocationStep(page);
  await page.locator('[data-nl="gps"]').click();
  await page.locator('[data-nl="allow"]').click();
  await page.locator('[data-nl="suggest-no"]').click();
  await expect(page.getByTestId('mahalle-onay')).toHaveCount(0);
  expect(await nextDisabled(page)).toBe(true);
  await page.getByRole('radio', { name: /Levent Mahallesi/ }).click();
  await page.getByRole('button', { name: 'Konumu onayla' }).click();
  const saved = await savedLocation(page);
  expect(saved.id).toBe('mah:levent-mahallesi');
  expect(saved.lat).toBeUndefined();
});

test('M15 · gerçek konum: mahalle belirlenemezse RASTGELE atanmaz; kullanıcı listeden seçer', async ({ page, context }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'normal mod');
  await context.grantPermissions(['geolocation']);
  // Körfezde, hiçbir mahalle sınırının içinde/yakınında olmayan nokta (sahte servis de listede olmayan bir ad döndürür)
  await context.setGeolocation({ latitude: 40.375, longitude: 27.955, accuracy: 30 });
  await toLocationStep(page);
  await page.locator('[data-nl="gps"]').click();
  await page.locator('[data-nl="allow"]').click();
  await expect(page.getByTestId('gps-durum')).toContainText('mahallen otomatik belirlenemedi');
  await expect(page.getByTestId('mahalle-onay')).toHaveCount(0);
  await expect(page.locator('.nl-opt.is-on')).toHaveCount(0);
  expect(await nextDisabled(page)).toBe(true);
  await page.getByRole('radio', { name: /Paşakent Mahallesi/ }).click();
  await page.getByRole('button', { name: 'Konumu onayla' }).click();
  const saved = await savedLocation(page);
  expect(saved.id).toBe('mah:pasakent-mahallesi');
  expect([saved.lat, saved.lon]).toEqual([40.375, 27.955]); // paylaşılan gerçek (yaklaşık) konum mesafe için eşlik eder
});

test('M15 · gerçek konum: Bandırma dışındaki nokta kabul edilmez; izin reddinde elle seçim sunulur', async ({ page, context }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'normal mod');
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 41.0082, longitude: 28.9784, accuracy: 20 }); // test noktası: İstanbul
  await toLocationStep(page);
  await page.locator('[data-nl="gps"]').click();
  await page.locator('[data-nl="allow"]').click();
  await expect(page.getByTestId('gps-durum')).toContainText('Bandırma dışında');
  expect(await nextDisabled(page)).toBe(true);
  // "Şimdi değil": izin istenmez, liste kullanılabilir kalır (konum isteğe bağlı)
  await page.locator('[data-nl="gps"]').click();
  await page.locator('.sheet [data-nl="deny"]').click();
  await page.getByRole('radio', { name: /Dere Mahallesi/ }).click();
  expect(await nextDisabled(page)).toBe(false);
});

// 7.3.1: Expo kabuğu telefonun kendi konum servisini kullanır (8 Ara: açıldı); gelen adres CİHAZDA eşleştirilir.
// Burada kabuk SAHTEDİR (window.ReactNativeWebView benzetimi); gerçek telefonda doğrulanmadı.
test('7.3.1 · kabuk adres parçası verirse mahalle cihazda eşleştirilir ve onaya sunulur; sunucuya mahalle sorulmaz', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'normal mod');
  const locateCalls: string[] = [];
  page.on('request', (r) => r.url().includes('/api/areas/locate') && locateCalls.push(r.url()));
  await page.addInitScript(() => {
    const mark = () => {
      document.documentElement?.classList.add('is-native');
      if (document.documentElement) document.documentElement.dataset.osGeocoder = '1';
    };
    mark();
    document.addEventListener('DOMContentLoaded', mark);
    (window as unknown as { ReactNativeWebView: { postMessage: (s: string) => void } }).ReactNativeWebView = {
      postMessage: (s: string) => {
        const m = JSON.parse(s);
        if (m.t !== 'gps') return;
        ((window as unknown as { __gps: unknown[] }).__gps ??= []).push(m);
        setTimeout(() => window.dispatchEvent(new CustomEvent('neysek:gps', { detail: { id: m.id, ok: true, lat: 40.35467, lon: 27.96921, accuracy: 25, place: { district: 'Paşamescit Mh.', subregion: 'Bandırma', city: 'Balıkesir', region: 'Balıkesir', street: 'gizli sokak 5' } } })), 50);
      },
    };
  });
  await toLocationStep(page);
  await page.locator('[data-nl="gps"]').click();
  // Açık izin: konumun harici sistem sağlayıcısı tarafından işlenebileceği açıklanır; onaydan ÖNCE kabuğa hiçbir istek gitmez
  const note = page.getByTestId('konum-aciklama');
  await expect(note).toContainText('telefonunun kendi konum servisine');
  await expect(note).toContainText('Apple');
  await expect(note).toContainText('Google');
  await expect(note).toContainText('sistem sağlayıcısı tarafından');
  const gpsCalls = () => page.evaluate(() => ((window as unknown as { __gps?: { geo?: boolean }[] }).__gps ?? []).map((m) => m.geo));
  expect(await gpsCalls()).toEqual([]);
  await page.locator('.sheet [data-nl="deny"]').click(); // "Şimdi değil": konum istenmez
  expect(await gpsCalls()).toEqual([]);
  await expect(page.getByTestId('mahalle-onay')).toHaveCount(0);
  await page.locator('[data-nl="gps"]').click();
  await page.locator('[data-nl="allow"]').click();
  await expect.poll(gpsCalls).toEqual([true]); // tek istek, açık onay işaretiyle
  await expect(page.getByTestId('mahalle-onay')).toContainText('Paşamescit Mahallesi');
  expect(await nextDisabled(page)).toBe(true);
  await page.locator('[data-nl="suggest-yes"]').click();
  await page.getByRole('button', { name: 'Konumu onayla' }).click();
  const saved = await savedLocation(page);
  expect(saved.id).toBe('mah:pasamescit-mahallesi');
  expect([saved.lat, saved.lon]).toEqual([40.355, 27.969]);
  expect(JSON.stringify(saved)).not.toContain('sokak');
  expect(locateCalls).toHaveLength(0);
});

test('M15 · sunum (çevrimdışı) modda da yalnız mahalleler listelenir; konumdan bulunan mahalle ÖNERİLİR ama onaysız atanmaz', async ({ page, context }, info) => {
  test.skip(!info.project.name.startsWith('sunum'), 'yalnız sunum modu');
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 40.3521, longitude: 27.9705, accuracy: 30 });
  await toLocationStep(page);
  await expect(page.getByTestId('mahalle-listesi').getByRole('radio')).toHaveCount(55);
  await page.locator('[data-nl="gps"]').click();
  await page.locator('[data-nl="allow"]').click();
  // GPS düzeltmesi: mahalle cihazdaki sınırlardan bulunur (ağ gerekmez) — yine de kullanıcı onaylamadan seçilmez
  await expect(page.getByTestId('mahalle-onay')).toContainText('Haydar Çavuş Mahallesi');
  await expect(page.locator('.nl-opt.is-on')).toHaveCount(0);
  expect(await nextDisabled(page)).toBe(true);
  expect(await savedLocation(page)).toBeNull();
  await page.locator('[data-nl="suggest-yes"]').click();
  await expect(page.getByRole('radio', { name: /Haydar Çavuş Mahallesi/ })).toHaveAttribute('aria-checked', 'true');
  expect(await nextDisabled(page)).toBe(false);
});

test('M15 · eski kayıt (genel bölge / AVM): geçersiz sayılır ve yeniden mahalle seçimi sunulur', async ({ page }) => {
  await onboardAsGuest(page);
  for (const old of [{ id: 'kampus', label: 'Kampüs çevresi', hint: 'Öğrenci dostu' }, { id: 'mah:liman-avm', label: 'Liman AVM' }, { id: 'gps', label: 'Mevcut konum', area: 'Liman AVM yakını', lat: 40.344, lon: 27.981 }]) {
    await page.evaluate((v) => localStorage.setItem('neysek.location', JSON.stringify(v)), old);
    await page.reload(); // uygulama yeniden açılır (eski sürümden güncelleme sonrası ilk açılış)
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('button', { name: /Konum: Mahalle seç/ })).toBeVisible();
    await expect(page.getByText(old.label, { exact: true })).toHaveCount(0);
    await page.getByTestId('mahalle-yeniden-sec').click();
    await expect(page.getByTestId('konum-eski-kayit')).toBeVisible();
    await expect(page.locator('.nl-opt.is-on')).toHaveCount(0);
    await page.getByRole('radio', { name: /Sunullah Mahallesi/ }).click();
    await page.getByRole('button', { name: 'Konumu kaydet' }).click();
    await expect(page.getByRole('button', { name: /Konum: Sunullah Mahallesi/ })).toBeVisible();
    await expect(page.getByTestId('mahalle-yeniden-sec')).toHaveCount(0);
    expect((await savedLocation(page)).id).toBe('mah:sunullah-mahallesi');
  }
});

/* ───────── M14 · Geri navigasyon ve pencere (modal) kilitlenmesi ───────── */
const fillRegister = async (page: Page) => {
  await page.goto('./#/welcome');
  await page.goto('./#/auth?mode=register');
  await page.getByLabel('Adın').fill('Deniz');
  await page.getByLabel('E-posta').fill('deniz@ornek.edu.tr');
  await page.getByLabel('Şifre', { exact: true }).fill('Deneme-1234');
  await page.getByLabel('Şifre (tekrar)').fill('Deneme-1234');
};
const formValues = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLInputElement>('.auth-card input:not([type=checkbox])')].map((i) => i.value));

test('M14 · kayıt ekranında yasal metin tam ekran açılır; sol üstte çalışan Geri tuşu var; form bilgileri korunur', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'sunum modunda hesap ekranı yok');
  await fillRegister(page);
  const before = await formValues(page);
  // Gerçek telefondaki durum: çentik/durum çubuğu boşluğu ve formun sonuna kaydırılmış sayfa
  await page.evaluate(() => {
    document.documentElement.classList.add('is-native');
    document.documentElement.style.setProperty('--native-safe-t', '59px');
    document.getElementById('app-scroll')?.scrollTo(0, 1e6);
    window.scrollTo(0, 1e6);
  });
  for (const name of ['KVKK Aydınlatma Metni', 'Gizlilik Politikası', 'Kullanım Koşulları']) {
    await page.locator('.auth-card').getByRole('button', { name }).click();
    const dlg = page.getByRole('dialog', { name });
    await expect(dlg).toBeVisible();
    const m = await page.evaluate(() => {
      const layer = document.querySelector('.sheet-layer')!;
      const sheet = document.querySelector('.sheet')!.getBoundingClientRect();
      const back = document.querySelector('[data-testid="sheet-back"]')!.getBoundingClientRect();
      const app = document.querySelector('.app')!.getBoundingClientRect();
      const hit = document.elementFromPoint(back.left + back.width / 2, back.top + back.height / 2);
      // Masaüstünde uygulama bir telefon çerçevesi içinde durur: ölçüler çerçeveye (.app) göredir
      return { pos: getComputedStyle(layer).position, parent: layer.parentElement!.className, top: sheet.top - Math.max(0, app.top), h: sheet.height, frameH: Math.min(innerHeight, app.height), backTop: back.top - Math.max(0, app.top), backLeft: back.left - app.left, backSize: Math.min(back.width, back.height), hitOk: !!hit?.closest('[data-testid="sheet-back"]') };
    });
    expect(m.pos, 'pencere sayfa akışına düşmemeli (temel neden)').toBe('fixed');
    expect(m.parent).toContain('app');
    expect(Math.abs(m.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(m.h - m.frameH)).toBeLessThanOrEqual(1);
    if (info.project.name.endsWith('mobil')) expect(m.backTop, 'Geri tuşu durum çubuğunun (59 px) altında').toBeGreaterThanOrEqual(59);
    expect(m.backTop).toBeLessThan(120);
    expect(m.backLeft).toBeLessThan(40);
    expect(m.backSize).toBeGreaterThanOrEqual(44);
    expect(m.hitOk, 'Geri tuşunun üstünde başka bir katman yok').toBe(true);
    // Uzun metin pencerenin içinde kayar
    expect(await page.evaluate(() => { const b = document.querySelector('.sheet__body')!; b.scrollTop = 1e6; return b.scrollTop > 0; })).toBe(true);
    await page.getByTestId('sheet-back').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/#\/auth\?mode=register/);
    expect(await formValues(page)).toEqual(before);
  }
  // Sayfa kaydırması kilitli kalmadı
  expect(await page.evaluate(() => document.body.classList.contains('no-scroll') || !!document.querySelector('.app-scroll.no-scroll'))).toBe(false);
});

test('M14 · sistem geri hareketi önce pencereyi kapatır; ekran ve form yerinde kalır; sonraki geri önceki ekrana gider', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'sunum modunda hesap ekranı yok');
  await fillRegister(page);
  const before = await formValues(page);
  await page.locator('.auth-card').getByRole('button', { name: 'KVKK Aydınlatma Metni' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack(); // Android geri tuşu / iOS kenardan kaydırma
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/#\/auth\?mode=register/);
  expect(await formValues(page)).toEqual(before);
  // Pencere arayüzden kapatıldığında geçmişte artık kayıt kalmaz: bir sonraki geri hareketi karşılamaya gider
  await page.locator('.auth-card').getByRole('button', { name: 'Gizlilik Politikası' }).click();
  await page.getByTestId('sheet-back').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForTimeout(150);
  await page.goBack();
  await expect(page).toHaveURL(/#\/welcome/);
});

test('M14 · pencere açıkken başka ekrana geçiş kilitlenmez; geri hareketi doğru ekrana döner', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/profile');
  // Konum katmanı (düzenleme) + içindeki izin penceresi: iki katman, iki geri adımı
  await page.getByRole('button', { name: /Konum tercihim/ }).click();
  await expect(page.locator('.nl-layer')).toBeVisible();
  await page.locator('[data-nl="gps"]').click();
  await expect(page.locator('.nl-perm')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.nl-perm')).toHaveCount(0);
  await expect(page.locator('.nl-layer')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.nl-layer')).toHaveCount(0);
  await expect(page).toHaveURL(/#\/profile/);
  // Pencere açıkken alt menüden başka ekrana geçiş (kod yoluyla yönlendirme): takılmaz
  await page.getByRole('button', { name: /Konum tercihim/ }).click();
  await expect(page.locator('.nl-layer')).toBeVisible();
  await page.evaluate(() => (document.querySelectorAll('.bottom-nav .bottom-nav__item')[2] as HTMLElement).click());
  await expect(page).toHaveURL(/#\/plan/);
  await expect(page.locator('.nl-layer')).toHaveCount(0);
  expect(await page.evaluate(() => document.body.classList.contains('no-scroll'))).toBe(false);
  await page.goBack();
  await expect(page).toHaveURL(/#\/profile/);
  await expect(page.locator('.nl-layer')).toHaveCount(0);
});

test('M14 · alt ekranların sol üstünde Geri tuşu vardır; beş ana ekranda yoktur', async ({ page }, info) => {
  await onboardAsGuest(page);
  const subs = ['#/search', '#/weekly', '#/library?tab=fav', '#/library?tab=history', '#/settings/budget', '#/settings/prefs', '#/settings/privacy', '#/legal/aydinlatma', '#/legal/gizlilik', '#/legal/kullanim_kosullari', '#/venue/bnd-palas-kahve'];
  for (const h of subs) {
    await open(page, '#/home');
    await open(page, h);
    const back = page.locator('.app-main').getByRole('button', { name: 'Geri' }).first();
    await expect(back, h).toBeVisible();
    const r = await back.evaluate((b) => { const a = document.querySelector('.app')!.getBoundingClientRect(); const x = b.getBoundingClientRect(); return { left: x.left - a.left, top: x.top, size: Math.min(x.width, x.height) }; });
    expect(r.left, h).toBeLessThan(40);
    expect(r.top, h).toBeLessThan(140);
    expect(r.size, h).toBeGreaterThanOrEqual(40);
    await back.click();
    await expect(page, h).toHaveURL(/#\/(home|profile|discover)/);
  }
  for (const h of ['#/home', '#/discover', '#/plan', '#/assistant', '#/profile']) {
    await open(page, h);
    await expect(page.locator('.app-main').getByRole('button', { name: 'Geri' }), h).toHaveCount(0);
  }
  void info;
});

test('M14 · ilk kurulum: sistem geri hareketi bütçe adımından konum adımına döner; ilk adımdan karşılamaya çıkılır', async ({ page }) => {
  await page.goto('./#/welcome');
  await page.goto('./#/auth?mode=register');
  await page.getByRole('button', { name: 'Misafir olarak devam et' }).click();
  await page.getByRole('radio', { name: /Paşakent Mahallesi/ }).click();
  await page.getByRole('button', { name: 'Konumu onayla' }).click();
  await expect(page.getByLabel('Adım 2 / 3')).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Adım 1 / 3')).toBeVisible();
  await expect(page.getByRole('radio', { name: /Paşakent Mahallesi/ })).toHaveAttribute('aria-checked', 'true');
  await page.locator('[data-nl="back"]').click();
  await expect(page).toHaveURL(/#\/welcome/);
  await expect(page.locator('.wl')).toBeVisible();
});

test('M09 · asistan hazır soru kartları taşmaz; yeni sohbet düğmesi erişilebilir boyutta', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'normal mod');
  await onboardAsGuest(page);
  for (const w of info.project.name.endsWith('mobil') ? [320, 360, 390, 430] : [1280]) {
    if (w < 1000) await page.setViewportSize({ width: w, height: 760 });
    await open(page, '#/assistant');
    const bad = await page.evaluate(() => [...document.querySelectorAll('.prompt-chip')].filter((c) => c.scrollWidth > c.clientWidth + 1 || c.querySelector('span')!.getBoundingClientRect().right > c.getBoundingClientRect().right + 0.5).length);
    expect(bad, `${w}px`).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.getByRole('button', { name: 'Bütçem ne durumda?' }).click();
  await expect(page.locator('.bubble--bot').last()).toContainText(/bütçen/i);
  const nb = (await page.getByRole('button', { name: 'Yeni sohbet başlat' }).boundingBox())!;
  expect(nb.height).toBeGreaterThanOrEqual(44);
});

/* ───────── 7.3.2 · M17 sabit Geri tuşu · M18 öğrenci dostu kartı · M19 görsel üstü etiket ───────── */
const scrollTo = (page: Page, y: number) =>
  page.evaluate((v) => {
    document.getElementById('app-scroll')?.scrollTo(0, v);
    window.scrollTo(0, v);
  }, y);
const scrollY = (page: Page) => page.evaluate(() => Math.max(document.getElementById('app-scroll')?.scrollTop ?? 0, window.scrollY));
/** Geri tuşunun ekrandaki yeri ve gerçekten tıklanabilir olup olmadığı (üstünde başka katman yok) */
const backBox = (page: Page, root = '.app-main') =>
  page.evaluate((sel) => {
    const b = document.querySelector(`${sel} .backfloat > button`) as HTMLElement | null;
    if (!b) return null;
    const r = b.getBoundingClientRect();
    const app = document.querySelector('.app')!.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const cs = getComputedStyle(b);
    return { top: Math.round(r.top - Math.max(0, app.top)), left: Math.round(r.left - app.left), w: Math.round(r.width), h: Math.round(r.height), radius: cs.borderRadius, hit: !!hit && b.contains(hit), bg: cs.backgroundColor, floatH: (b.parentElement as HTMLElement).getBoundingClientRect().height };
  }, root);

test('M17 · restoran detayında Geri tuşu menünün başında, ortasında ve sonunda sol üstte sabittir; geri dönüşte liste konumu korunur', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'normal mod (sunumda aynı bileşen; katalog kimlikleri farklı)');
  await onboardAsGuest(page);
  await open(page, '#/discover');
  await scrollTo(page, 420);
  const listY = await scrollY(page);
  expect(listY).toBeGreaterThan(200);
  await page.evaluate(() => (document.querySelector('a[href*="/venue/bnd-palas-kahve"], [data-venue="bnd-palas-kahve"]') as HTMLElement | null)?.click());
  if (!/venue/.test(page.url())) await page.getByText('Palas Kahve').first().click();
  await expect(page).toHaveURL(/#\/venue\//);
  await expect(page.locator('.detail__sheet')).toBeVisible();
  for (const w of info.project.name.endsWith('mobil') ? [320, 360, 390, 430] : [1280]) {
    if (w < 1000) await page.setViewportSize({ width: w, height: 760 });
    const max = await page.evaluate(() => Math.max(document.getElementById('app-scroll')?.scrollHeight ?? 0, document.documentElement.scrollHeight));
    expect(max, 'uzun menü').toBeGreaterThan(3000);
    const seen: number[] = [];
    for (const y of [0, Math.round(max / 2), max]) {
      await scrollTo(page, y);
      await page.waitForTimeout(250);
      const b = (await backBox(page))!;
      expect(b, `${w}px @${y}`).not.toBeNull();
      expect(b.top, `${w}px @${y} üst`).toBeGreaterThanOrEqual(8);
      expect(b.top, `${w}px @${y} üst`).toBeLessThanOrEqual(60);
      expect(b.left, `${w}px @${y} sol`).toBe(16);
      expect([b.w, b.h], 'mevcut tuş boyutu').toEqual([44, 44]);
      expect(b.radius).toBe('14px');
      expect(b.hit, `${w}px @${y}: tuş tıklanabilir`).toBe(true);
      expect(b.floatH, 'sabit başlık yok: taşıyıcı yer kaplamaz').toBe(0);
      seen.push(b.top);
    }
    expect(new Set(seen).size, 'tuş kaydırmada yer değiştirmez').toBe(1);
    // Tuş yalnız kendi alanını kaplar: hemen sağındaki ve altındaki içerik tıklanabilir kalır
    const free = await page.evaluate(() => {
      const r = document.querySelector('.app-main .backfloat > button')!.getBoundingClientRect();
      return [document.elementFromPoint(r.right + 12, r.top + 22), document.elementFromPoint(r.left + 22, r.bottom + 12)].every((e) => !!e && !e.closest('.backfloat'));
    });
    expect(free).toBe(true);
  }
  // Menünün en altından Geri → liste, önceki kaydırma konumuyla
  await page.locator('.app-main .backfloat > button').click();
  await expect(page).toHaveURL(/#\/discover/);
  await expect.poll(() => scrollY(page), { timeout: 4000 }).toBeGreaterThan(listY - 40);
  expect(Math.abs((await scrollY(page)) - listY)).toBeLessThan(40);
});

test('M17 · çentikli telefonda Geri tuşu durum çubuğunun altında kalır; uzun alt ekranlarda ve mahalle listesinde de sabittir', async ({ page }, info) => {
  await onboardAsGuest(page);
  const mobile = info.project.name.endsWith('mobil');
  for (const h of ['#/legal/aydinlatma', '#/legal/kullanim_kosullari', '#/settings/privacy', '#/settings/budget', '#/venue/bnd-palas-kahve']) {
    await open(page, '#/profile');
    await open(page, h);
    if (mobile) await page.evaluate(() => (document.documentElement.classList.add('is-native'), document.documentElement.style.setProperty('--native-safe-t', '59px')));
    await scrollTo(page, 1e6);
    await page.waitForTimeout(250);
    const b = (await backBox(page))!;
    expect(b, h).not.toBeNull();
    if (mobile) expect(b.top, h + ': durum çubuğunun (59 px) altında').toBeGreaterThanOrEqual(59);
    // Sunumda üstteki "Sunum Modu" ibaresi için güvenli alan 18 px daha büyüktür
    expect(b.top, h).toBeLessThanOrEqual((mobile ? 80 : 60) + (info.project.name.startsWith('sunum') ? 18 : 0));
    expect([b.w, b.h], h).toEqual([44, 44]);
    expect(b.hit, h).toBe(true);
    if ((await scrollY(page)) > 40) expect(b.bg, h + ': içerik üstünde okunur zemin').not.toBe('rgba(0, 0, 0, 0)');
    await page.locator('.app-main .backfloat > button').click();
    await expect(page, h).toHaveURL(/#\/(profile|discover|home)/);
    if (mobile) await page.evaluate(() => (document.documentElement.classList.remove('is-native'), document.documentElement.style.removeProperty('--native-safe-t')));
  }
  // Konum katmanı: 55 mahallelik listenin sonunda
  await open(page, '#/profile');
  await page.getByRole('button', { name: /Konum tercihim/ }).click();
  await page.evaluate(() => document.querySelector('.nl-scroll')!.scrollTo(0, 1e6));
  await page.waitForTimeout(250);
  const nb = (await backBox(page, '.nl'))!;
  expect(nb.hit).toBe(true);
  expect(nb.top).toBeLessThanOrEqual(60 + (info.project.name.startsWith('sunum') ? 18 : 0));
  await page.locator('[data-nl="back"]').click();
  await expect(page.locator('.nl-layer')).toHaveCount(0);
});

const weeklyBody = (over: Record<string, unknown>) => ({ week: { start: '2026-11-30', end: '2026-12-06' }, minReviews: 5, winner: null, runnerUp: null, sampleWinner: null, top: [], sampleTop: [], ...over });
const winnerOf = (name: string, i = 0) => ({ branchId: ['bnd-liman-avm-tatlises-cigkofte', 'bnd-palas-kahve', 'bnd-callia-coffee', 'bnd-kurtulus-pide', 'bnd-albatros-cafe'][i], brandId: 'tatlises', name, score: 4.5 - i * 0.1, count: 12 - i, cover: i === 3 ? null : { kind: 'library', key: 'temsili__kapak-cig-kofte' } });
const LONG = 'Bandırma Meşhur Tarihi Kebap ve Lahmacun Salonu (Liman AVM Şubesi)';
const five = (sample: boolean) => ['Tatlıses Çiğ Köfte (Liman AVM)', LONG, 'Callia Coffee', 'Kurtuluş Pide', 'Albatros (Albo) Cafe'].map((n, i) => ({ ...winnerOf(n, i), ...(sample ? { sample: true } : {}) }));
// M18 + M37: kart dili aynı; artık en fazla 5 kart yatay kaydırılır. "Örnek kazanan" kutucuğu yok; örnek veri bölüm başlığında belirtilir.
test('M18/M37 · öğrenci dostu alanı: gerçek / örnek / tek kart / boş durum; uzun adlar taşmadan sarılır; yalnız elle kaydırılır', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('sunum'), 'normal mod (sunumda ibare "Örnek veriler"; aynı stil)');
  const states: [string, Record<string, unknown>, number][] = [
    ['örnek · 5 kart', { sampleTop: five(true), sampleWinner: five(true)[0] }, 5],
    ['gerçek · 5 kart', { top: five(false), winner: five(false)[0] }, 5],
    ['gerçek · tek kart · çok uzun ad', { top: [winnerOf(LONG)], winner: winnerOf(LONG) }, 1],
    ['eski sunucu · yalnız kazanan alanı', { top: undefined, sampleTop: undefined, winner: winnerOf('Tatlıses Çiğ Köfte (Liman AVM)') }, 1],
    ['sonuç yok', {}, 0],
  ];
  await onboardAsGuest(page);
  for (const [name, over, count] of states) {
    await page.unroute('**/api/reviews/weekly*').catch(() => undefined);
    await page.route('**/api/reviews/weekly*', (r) => r.fulfill({ json: weeklyBody(over) }));
    await page.reload();
    await page.waitForLoadState('networkidle');
    const sec = page.getByTestId('haftalik');
    await expect(sec).toBeVisible();
    await expect(sec.locator('.hm-weekly:not(.hm-weekly--empty)')).toHaveCount(count);
    await expect(sec.locator('em')).toHaveCount(0); // kartlarda "örnek kazanan" kutucuğu yok
    await expect(sec).not.toContainText('örnek kazanan');
    // Örnek veri yalnız bölüm düzeyinde belirtilir; gerçek sonuçta ve boş durumda ibare yoktur
    await expect(sec.getByTestId('haftalik-demo')).toHaveCount(name.startsWith('örnek') ? 1 : 0);
    if (name.startsWith('örnek')) await expect(sec.getByTestId('haftalik-demo')).toHaveText('Örnek puanlar');
    if (count === 0) {
      await expect(sec.getByTestId('haftalik-bos')).toContainText('Bu hafta henüz sıralama yok');
      await expect(sec.locator('.hm-weekly img')).toHaveCount(0); // hiçbir restoran öne çıkarılmaz
      continue;
    }
    await expect(sec.getByTestId('haftalik-bos')).toHaveCount(0);
    const first = sec.locator('.hm-weekly').first();
    await expect(first.locator('.hm-weekly__rank')).toHaveText('1');
    await expect(first.locator('.hm-weekly__score')).toContainText('★');
    if (name.startsWith('gerçek · 5')) await expect(first.locator('.hm-weekly__count')).toHaveText('12 değerlendirme');
    if (name.startsWith('örnek')) await expect(first.locator('.hm-weekly__count')).toHaveText('öğrenci dostu puanı'); // örnek puan "N değerlendirme" gibi sunulmaz
    if (count === 5) await expect(sec.locator('.hm-weekly__rank')).toHaveText(['1', '2', '3', '4', '5']);
    for (const w of info.project.name.endsWith('mobil') ? [320, 360, 390, 430] : [1280]) {
      if (w < 1000) await page.setViewportSize({ width: w, height: 760 });
      const ms = await sec.locator('.hm-weekly').evaluateAll((els) =>
        els.map((el) => {
          const card = el.getBoundingClientRect();
          const media = el.querySelector('.hm-weekly__media')!.getBoundingClientRect();
          const parts = [...el.querySelectorAll('.hm-weekly__eyebrow, .hm-weekly__title, .hm-weekly__meta, .hm-weekly__meta > *')].map((x) => x.getBoundingClientRect());
          const title = el.querySelector('.hm-weekly__title') as HTMLElement;
          const img = el.querySelector('.hm-weekly__panel img')?.getBoundingClientRect();
          return {
            overMedia: parts.filter((r) => r.width > 0 && r.right > media.left + 0.5).length,
            overCard: parts.filter((r) => r.bottom > card.bottom + 0.5 || r.top < card.top - 0.5).length,
            titleLines: Math.round(title.getBoundingClientRect().height / parseFloat(getComputedStyle(title).lineHeight)),
            titleClipped: title.scrollWidth > title.clientWidth + 1,
            h: Math.round(card.height),
            mediaW: Math.round(media.width),
            imgFills: img ? Math.abs(img.height - card.height) < 2 : true,
          };
        }),
      );
      for (const [i, m] of ms.entries()) {
        expect(m.overMedia, `${name} ${w}px #${i + 1}: yazı görsel alanına taşmaz`).toBe(0);
        expect(m.overCard, `${name} ${w}px #${i + 1}: yazı kartın dışına taşmaz`).toBe(0);
        expect(m.titleLines, `${name} ${w}px #${i + 1}: ad en çok 2 satır`).toBeLessThanOrEqual(2);
        expect(m.titleClipped, `${name} ${w}px #${i + 1}: ad yatayda kesilmez (satıra sarılır)`).toBe(false);
        expect(m.imgFills, `${name} ${w}px #${i + 1}: görsel paneli doldurur`).toBe(true);
      }
      // Sabit ölçü: aynı satırdaki kartların yüksekliği ve görsel alanı eşit
      expect(new Set(ms.map((m) => m.h)).size, `${name} ${w}px: kart yükseklikleri eşit`).toBe(1);
      expect(new Set(ms.map((m) => m.mediaW)).size, `${name} ${w}px: görsel alanları eşit`).toBe(1);
      const page0 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(page0, `${name} ${w}px: sayfa yatay kaymaz`).toBeLessThanOrEqual(0);
    }
    if (info.project.name.endsWith('mobil')) await page.setViewportSize({ width: 390, height: 844 });
    // Kartın tamamı restoran detayına götürür
    if (name === 'gerçek · 5 kart') {
      const rail = sec.locator('.hm-wk__rail');
      const x0 = await rail.evaluate((el) => el.scrollLeft);
      await page.waitForTimeout(6500);
      expect(await rail.evaluate((el) => el.scrollLeft), 'bu alan kendiliğinden kaymaz').toBe(x0);
      await sec.locator('.hm-weekly').nth(1).scrollIntoViewIfNeeded();
      await sec.locator('.hm-weekly').nth(1).click();
      await expect(page).toHaveURL(/#\/venue\/bnd-palas-kahve/);
      await page.goBack();
    }
  }
});

test('M19 · fotoğrafların üzerinde "Temsili görsel" etiketi görünmez; bilgi detayda ve listede ortak notla verilir, veri katmanında durur', async ({ page }, info) => {
  await onboardAsGuest(page);
  const visibleLabels = () => page.evaluate(() => [...document.querySelectorAll('.app *')].filter((e) => e.children.length === 0 && /Temsili görsel/.test(e.textContent ?? '') && (() => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.clip === 'auto' && cs.clipPath === 'none'; })()).length);
  for (const h of ['#/home', '#/discover', '#/venue/bnd-palas-kahve', '#/plan', '#/library?tab=fav', '#/assistant', '#/weekly']) {
    await open(page, h);
    expect(await visibleLabels(), h).toBe(0);
    await expect(page.locator('.img-label'), h).toHaveCount(0);
  }
  if (info.project.name.startsWith('sunum')) return;
  // Teknik bilgi silinmedi: temsili görseller işaretli kalır (ekran okuyucu metni + veri özniteliği)
  await open(page, '#/venue/bnd-palas-kahve');
  expect(await page.locator('[data-representative="1"]').count()).toBeGreaterThan(5);
  await expect(page.getByTestId('temsili-not')).toContainText('temsilidir');
  await expect(page.getByTestId('temsili-not')).toBeVisible();
  // Gerekli şeffaflık bilgileri yerinde: menü kaynağı / tahmini fiyat rozetleri
  // M41: kaynak adı artık katlanır "Kaynak ve doğrulama bilgileri" bölümünde; başlıkta kısa durum satırı kalır
  await expect(page.getByTestId('menu-durum')).toHaveText(''); // M47: başlık altında tarih satırı yok
  await page.getByText('Bilgi ve kaynaklar').click();
  await expect(page.getByText(/Menü kaynağı: Palas Kahve/)).toBeVisible();
  await open(page, '#/venue/bnd-liman-avm-terra-pizza');
  await expect(page.getByText(/tahmini/i).first()).toBeVisible();
  await open(page, '#/discover');
  // M30: temsili fotoğraf açıklaması Keşfet listesinin üstünden kaldırıldı; restoran detayında (yukarıda doğrulandı) görünür kalır
  await expect(page.getByTestId('temsili-not-liste')).toHaveCount(0);
  await expect(page.locator('.rcard').first()).toBeVisible();
  await open(page, '#/assistant');
  await expect(page.locator('.as-foot')).toContainText('Fotoğraflar temsilidir');
});
