// M47 · Sade, profesyonel dil: ekranlarda "doğrulandı / doğrulanmadı / kontrol <tarih> / fiyat tarihi" ifadeleri yok.
// Dürüstlük işaretleri korunur: ≈ tahmini, P paket servis, "Örnek" puan notu; kaynaklar katlanır "Bilgi ve kaynaklar" bölümünde.
import { expect, test } from '@playwright/test';
import { isSunum, onboardAsGuest, open } from './support/app';

const BANNED = /doğrulan|teyit|kontrol \d|fiyat tarihi|\b\d{2}\.\d{2}\.20\d{2}\b/i;

test('M47 · ana ekranlarda doğrulama/tarih ifadesi görünmüyor', async ({ page }) => {
  test.setTimeout(120_000);
  await onboardAsGuest(page);
  const routes = ['#/home', '#/discover', '#/discover?tab=dishes', '#/search?q=pizza', '#/plan', '#/assistant', '#/library', '#/venue/bnd-liman-avm-burger-king', '#/venue/bnd-palas-kahve', '#/venue/bnd-liman-avm-terra-pizza', '#/venue/bnd-kurtulus-pide', '#/venue/bnd-komagene-haydar-cavus', '#/venue/bnd-liman-avm-tavada-tavuk'];
  for (const r of routes) {
    await open(page, r);
    await page.waitForLoadState('networkidle').catch(() => {});
    await expect(page.locator('.app-main.is-gating')).toHaveCount(0);
    // Yalnız GÖRÜNÜR metin (kapalı katlanır bölüm ve ekran okuyucu metni hariç)
    const hits = await page.evaluate((src) => {
      const re = new RegExp(src, 'i');
      const out: string[] = [];
      const w = document.createTreeWalker(document.querySelector('.app-main') ?? document.body, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const t = n.textContent?.trim() ?? '';
        const el = n.parentElement!;
        if (!t || !re.test(t) || el.closest('details:not([open]) > :not(summary), .sr-only, [hidden], .rv-item, .rv-list')) continue;
        const r = el.getBoundingClientRect();
        if (r.width && r.height) out.push(t.slice(0, 80));
      }
      return out;
    }, BANNED.source);
    expect(hits, r).toEqual([]);
  }
});

test('M47 · dürüstlük işaretleri duruyor: fiyat türü kısa yazılır, kaynaklar katlanır bölümde erişilebilir', async ({ page }, info) => {
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  await expect(page.locator('.mi2').first()).toBeVisible();
  // Paket servis fiyatı restoran içi fiyat gibi sunulmaz
  // M53: fiyat türü kartlarda/başlıkta yazmaz; kaynak ve tür aşağıdaki katlanır bölümde ve yemek detayındaki bilgi düğmesindedir
  await expect(page.getByTestId('menu-durum')).toHaveText('');
  await expect(page.getByTestId('fiyat-turu-bilgi')).toHaveCount(0);
  const box = page.locator('details.info-box');
  await expect(box.locator('summary')).toHaveText(/Bilgi ve kaynaklar/);
  await expect(page.getByTestId('dogrulama-bilgi')).toBeHidden();
  await box.locator('summary').click();
  await expect(page.getByTestId('dogrulama-bilgi')).toContainText('Son güncelleme');
  await expect(box).toContainText('Paket servis fiyatı kaynağı');
  // Tahmini fiyat gerçek fiyat gibi sunulmaz
  await open(page, '#/venue/bnd-liman-avm-terra-pizza');
  await expect(page.getByTestId('menu-durum')).toHaveText('Marka menüsü · ≈ tahmini fiyat');
  await expect(page.getByTestId('tahmini-bilgi')).toContainText('Fiyatlar tahminidir');
  expect(await page.locator('.mi2 [data-est]').count()).toBeGreaterThan(0);
  // İşletmenin kendi menüsü: başlık altında satır yok, boşluk da bırakmaz
  if (!isSunum(info)) {
    await open(page, '#/venue/bnd-palas-kahve');
    await expect(page.locator('.mi2').first()).toBeVisible();
    await expect(page.getByTestId('menu-durum')).toBeHidden();
  }
});
