// Ortak yardımcılar: misafir olarak başlangıç akışı, ekran listesi ve yerleşim ölçümleri.
import { expect, type Page, type TestInfo } from '@playwright/test';

export const MOBILE_WIDTHS: Array<[number, number]> = [[320, 640], [360, 760], [375, 812], [390, 844], [414, 896], [430, 932]];
export const isMobile = (info: TestInfo) => info.project.name.endsWith('-mobil');
export const isSunum = (info: TestInfo) => info.project.name.startsWith('sunum');

export const SCREENS: Array<{ name: string; hash: string; bottomNav: boolean }> = [
  { name: 'giriş', hash: '#/welcome', bottomNav: false },
  { name: 'ana sayfa', hash: '#/home', bottomNav: true },
  { name: 'keşfet', hash: '#/discover', bottomNav: true },
  { name: 'planım', hash: '#/plan', bottomNav: true },
  { name: 'yemek asistanı', hash: '#/assistant', bottomNav: true },
  { name: 'profil', hash: '#/profile', bottomNav: true },
  // Aşama 7.2.6: alt ekranlar da 320–430 px taşma / alt menü denetiminde
  { name: 'favorilerim', hash: '#/library?tab=fav', bottomNav: true },
  { name: 'harcama geçmişi', hash: '#/library?tab=history', bottomNav: true },
  { name: 'restoran detayı', hash: '#/venue/bnd-palas-kahve', bottomNav: true },
  { name: 'arama', hash: '#/search?q=kahve', bottomNav: false },
  { name: 'bütçe ayarları', hash: '#/settings/budget', bottomNav: false },
  { name: 'gizlilik', hash: '#/settings/privacy', bottomNav: false },
];

/** Yeni bağlamda misafir olarak konum → bütçe → tercihler adımlarını geçer (yalnız yerel depolama). Gizlilik sayfası M03 ile akıştan çıktı. */
export async function onboardAsGuest(page: Page) {
  await page.goto('./');
  await page.goto('./#/auth?mode=register');
  await page.getByRole('button', { name: 'Misafir olarak devam et' }).click();
  // M15: konum seçenekleri yalnız resmî mahallelerdir
  await page.getByRole('radio', { name: /Paşakent Mahallesi/ }).click();
  await page.getByRole('button', { name: 'Konumu onayla' }).click();
  await page.getByRole('button', { name: 'Bütçemi belirle' }).click();
  await page.getByRole('button', { name: 'Atla' }).click();
  await expect(page).toHaveURL(/#\/home/);
}

export async function open(page: Page, hash: string) {
  await page.goto('./' + hash);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(400);
}

/** Yatay taşma, kalıcı transform ve alt menünün son içeriği kapatıp kapatmadığını ölçer. */
export async function layoutMetrics(page: Page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const app = document.querySelector('.app')?.getBoundingClientRect();
    const skip = '.hm-car__track,.hs__scroller,.h-scroll,.chips-row,.segmented,.hm-hero__bg,.hm-weekly__media,.wl,.prompt-row,[class*="scroll"]';
    const overflowing = app
      ? [...document.querySelectorAll('.app-main *')]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && !e.closest(skip) && (r.right > app.right + 1 || r.left < app.left - 1);
          })
          .slice(0, 3)
          .map((e) => `${e.tagName.toLowerCase()}.${String((e as HTMLElement).className).split(' ')[0]}`)
      : [];
    const screen = document.querySelector('.app-main > *');
    return {
      pageOverflow: doc.scrollWidth - doc.clientWidth,
      overflowing,
      screenTransform: screen ? getComputedStyle(screen).transform : 'none',
      fakeStatusBar: getComputedStyle(document.querySelector('.app') ?? doc, '::before').content,
    };
  });
}

/** Sayfanın sonuna kaydırır; son görünür içerik bloğunun alt kenarı ile alt menünün üst kenarını döndürür. */
export async function lastContentVsNav(page: Page) {
  await page.evaluate(() => {
    document.getElementById('app-scroll')?.scrollTo(0, 1e6);
    window.scrollTo(0, 1e6);
  });
  await page.waitForTimeout(300);
  return page.evaluate(() => {
    const nav = document.querySelector('.bottom-nav')?.getBoundingClientRect();
    const blocks = [...document.querySelectorAll('.app-main > * > *')].filter((e) => e.getBoundingClientRect().height > 0);
    const last = blocks.pop()?.getBoundingClientRect();
    return { lastBottom: last?.bottom ?? 0, navTop: nav?.top ?? Number.POSITIVE_INFINITY };
  });
}
