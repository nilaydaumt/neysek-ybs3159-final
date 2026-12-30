// Yerleşim regresyonu: her ekran × genişlik için yatay taşma, kalıcı transform, sahte durum çubuğu,
// alt menünün içeriği kapatması ve konsol hataları.
import { expect, test } from '@playwright/test';
import { MOBILE_WIDTHS, SCREENS, isMobile, lastContentVsNav, layoutMetrics, onboardAsGuest, open } from './support/app';

test.describe('yerleşim', () => {
  test('tüm ekranlar ve genişlikler', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await onboardAsGuest(page);
    const sizes = isMobile(info) ? MOBILE_WIDTHS : [[1280, 800] as [number, number]];
    for (const [w, h] of sizes) {
      await page.setViewportSize({ width: w, height: h });
      for (const s of SCREENS) {
        await open(page, s.hash);
        const m = await layoutMetrics(page);
        expect.soft(m.pageOverflow, `${s.name} ${w}px: sayfa yatay taşıyor`).toBeLessThanOrEqual(0);
        expect.soft(m.overflowing, `${s.name} ${w}px: taşan öğeler`).toEqual([]);
        if (s.name !== 'giriş') expect.soft(m.screenTransform, `${s.name} ${w}px: ekranda kalıcı transform`).toBe('none');
        expect.soft(['none', 'normal'], `${s.name} ${w}px: sahte durum çubuğu katmanı`).toContain(m.fakeStatusBar);
        if (s.bottomNav && s.name !== 'yemek asistanı') {
          const n = await lastContentVsNav(page);
          expect.soft(n.lastBottom, `${s.name} ${w}px: alt menü son içeriği kapatıyor`).toBeLessThanOrEqual(n.navTop + 1);
        }
      }
    }
    expect(errors, 'sayfa hataları').toEqual([]);
  });
});
