// M43–M45 · Son görsel revizyonlar: yerleşim (taşma/sıkışma), restoran kartı sadeleştirme, ana sayfa afişleri.
import { expect, test, type Page } from '@playwright/test';
import { isMobile, isSunum, onboardAsGuest, open } from './support/app';

const WIDTHS: Array<[number, number]> = [[320, 640], [360, 760], [390, 844], [430, 932]];
const overflowX = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const settle = async (page: Page) => {
  await page.waitForLoadState('networkidle').catch(() => {});
  await expect(page.locator('.app-main.is-gating')).toHaveCount(0);
};

test('M44 · restoran kartı: "Doğrulanmış menü" ve "Saat bilinmiyor" yok; saat yalnız kaynakta net yazıyorsa görünür', async ({ page }, info) => {
  await onboardAsGuest(page);
  await open(page, '#/discover');
  const cards = page.locator('.rcard--v2');
  await expect(cards.first()).toBeVisible();
  await settle(page);
  for (const t of ['Doğrulanmış menü', 'Saat bilinmiyor', 'Saat bilgisi var']) await expect(page.getByText(t)).toHaveCount(0);
  // Kaynakta net saat olan şube: kartta kısa aralık
  const komagene = page.locator('.rcard--v2[data-venue="bnd-komagene-haydar-cavus"]');
  await expect(komagene.getByTestId('kart-saat')).toHaveText('09:00–02:00');
  // Saati doğrulanamayan (Palas) ve "AVM saatlerine tabidir" denen şubelerde saat satırı HİÇ yok (uydurma saat yok)
  await expect(page.locator('.rcard--v2[data-venue="bnd-palas-kahve"]').getByTestId('kart-saat')).toHaveCount(0);
  const mall = page.locator('.rcard--v2[data-venue^="bnd-liman-avm-"]').first();
  if (await mall.count()) await expect(mall.getByTestId('kart-saat')).toHaveCount(0);
  // Günlere göre değişen saat karta kısaltılmaz
  await expect(page.locator('.rcard--v2[data-venue="bnd-neya-street-food"]').getByTestId('kart-saat')).toHaveCount(0);
  // Tekrarlanan "Örnek" kutucukları yok; bölüm düzeyinde TEK bilgilendirme var (örnek puan gösteriliyorsa)
  await expect(page.locator('.rcard--v2 .rv-sim')).toHaveCount(0);
  const samples = await page.locator('.rcard--v2 .rv-badge[data-sample], .rcard--v2 .rv-badge .sr-only').count();
  if (samples > 0 || isSunum(info)) {
    await expect(page.getByTestId('ornek-puan-notu')).toHaveCount(1);
    await expect(page.getByTestId('ornek-puan-notu')).toContainText(isSunum(info) ? 'Puan ve yorumlar örnektir' : 'Puanlar örnektir');
  }
  // Restoran detayında tam saat metni ve "Örnek" etiketi yerinde (tek kart, tekrar yok)
  await komagene.locator('h3').click();
  await expect(page.locator('.vinfo')).toContainText('09:00–02:00');
  // M47: satırda "doğrulanmadı" yazmaz; saatlerin kaynakta yazdığı gibi olduğu notu katlanır bölümdedir
  await expect(page.locator('.vinfo')).not.toContainText('doğrulan');
  await page.getByText('Bilgi ve kaynaklar').click();
  await expect(page.getByTestId('dogrulama-bilgi')).toContainText('Çalışma saatleri kaynakta yazdığı gibidir');
});

test('M45 → M50 · asistan afişi: tek satır başlıklar, "Asistana sor", maskot yerinde ve mevcut yönlendirme', async ({ page }, info) => {
  await onboardAsGuest(page);
  await settle(page);
  const slide = page.locator('.hm-car__slide').nth(1);
  await page.locator('.hm-car__dot').nth(1).click();
  await expect(slide.locator('.pb__lead')).toHaveText('Sen söyle,');
  await expect(slide.locator('.pb__accent')).toHaveText('ben bulayım!');
  await expect(slide.locator('.pb__cta')).toContainText('Asistana sor');
  // Konuşma balonu yok; maskot (uygulamanın kendi animasyonlu bileşeni) yerinde
  await expect(slide.locator('.hm-hero__bubble')).toHaveCount(0);
  await expect(slide.locator('.pb-mascot .mascot')).toHaveCount(1);
  const check = async (w: number) => {
    const g = await slide.evaluate((el) => {
      const r = (s: string) => el.querySelector(s)!.getBoundingClientRect();
      const fs = (s: string) => parseFloat(getComputedStyle(el.querySelector(s)!).fontSize);
      return { hero: r('.pb'), lead: r('.pb__lead'), accent: r('.pb__accent'), cta: r('.pb__cta'), mc: r('.pb-mascot'), leadFs: fs('.pb__lead'), accentFs: fs('.pb__accent') };
    });
    expect(g.lead.height, `${w}px üst satır tek satır`).toBeLessThan(g.leadFs * 1.6);
    expect(g.accent.height, `${w}px vurgu tek satır`).toBeLessThan(g.accentFs * 2);
    // Yazı bloğu maskotla çakışmaz, her şey afişin içinde
    for (const k of ['lead', 'accent', 'cta'] as const) expect(g[k].right, `${w}px ${k} maskota girmiyor`).toBeLessThanOrEqual(g.mc.left + 1);
    for (const k of ['lead', 'accent', 'cta', 'mc'] as const) {
      expect(g[k].left, `${w}px ${k}`).toBeGreaterThanOrEqual(g.hero.left);
      expect(g[k].right, `${w}px ${k}`).toBeLessThanOrEqual(g.hero.right + 0.5);
    }
    // Maskot sağ bölümde
    expect(g.mc.left).toBeGreaterThan(g.hero.left + g.hero.width * 0.55);
    expect(g.mc.top, `${w}px maskot üstten kesilmez`).toBeGreaterThanOrEqual(g.hero.top);
  };
  if (isMobile(info))
    for (const [w, h] of WIDTHS) {
      await page.setViewportSize({ width: w, height: h });
      await page.locator('.hm-car__dot').nth(1).click();
      await page.waitForTimeout(250);
      await check(w);
      expect(await overflowX(page), `${w}px`).toBeLessThanOrEqual(0);
    }
  else await check(0);
  await slide.click();
  await expect(page).toHaveURL(/#\/assistant/);
});

test('M45 → M50 · afiş görselleri: katmanlar afişin içinde (kesilmiyor), yazıya ve düğmeye girmiyor; görseller net', async ({ page }, info) => {
  await onboardAsGuest(page);
  await settle(page);
  const measure = (i: number) =>
    page.locator('.hm-car__slide').nth(i).evaluate((el) => {
      const hero = el.querySelector('.pb')!.getBoundingClientRect();
      const rangeOf = (e: Element) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        return range.getBoundingClientRect();
      };
      const texts = [...[...el.querySelectorAll('.pb__lead, .pb__accent > span')].map(rangeOf), el.querySelector('.pb__cta')!.getBoundingClientRect()];
      const layers = [...el.querySelectorAll<HTMLElement>('.pb-l, .pb-mascot, .pb-tag, .pb-q, .pb-count')].map((p) => {
        const r = p.getBoundingClientRect();
        const img = p.querySelector('img');
        return { name: p.className, left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, natural: img ? img.naturalWidth : 0, shown: img ? img.getBoundingClientRect().width : 0 };
      });
      return { hero, texts, layers, dpr: window.devicePixelRatio };
    });
  const check = async (w: number) => {
    let total = 0;
    for (let s = 0; s < 5; s++) {
      await page.locator('.hm-car__dot').nth(s).click();
      await page.waitForTimeout(250);
      const g = await measure(s);
      total += g.layers.length;
      expect(g.layers.length, `${w}px afiş ${s + 1}: katman var`).toBeGreaterThanOrEqual(3);
      for (const a of g.layers) {
        const tag = `${w}px afiş ${s + 1} ${a.name}`;
        // Afişin içinde: hiçbir nesne kenardan kesilmez (maskot yalnız alttan, tasarım gereği zemine oturur)
        expect(a.left, `${tag} sol`).toBeGreaterThanOrEqual(g.hero.left - 0.5);
        expect(a.right, `${tag} sağ`).toBeLessThanOrEqual(g.hero.right + 0.5);
        expect(a.top, `${tag} üst`).toBeGreaterThanOrEqual(g.hero.top - 0.5);
        if (!a.name.includes('pb-mascot')) expect(a.bottom, `${tag} alt`).toBeLessThanOrEqual(g.hero.bottom + 0.5);
        // Yazıya ve düğmeye girmez
        for (const t of g.texts) expect(a.left < t.right - 1 && a.right > t.left + 1 && a.top < t.bottom - 1 && a.bottom > t.top + 1, `${tag} yazıya girmiyor`).toBe(false);
        // Net: kaynak görsel, ekrandaki gerçek boyutun en az 2 katı (yüksek yoğunluklu ekranlar)
        if (a.natural) expect(a.natural, `${tag} çözünürlük (${a.natural} / ${Math.round(a.shown)})`).toBeGreaterThanOrEqual(a.shown * 2);
      }
    }
    expect(total).toBeGreaterThanOrEqual(20);
  };
  if (isMobile(info))
    for (const [w, h] of WIDTHS) {
      await page.setViewportSize({ width: w, height: h });
      await check(w);
    }
  else await check(0);
});

test('M43 · 320–430 px: ekranlarda yatay taşma yok; kutulu etiketler kenara yapışmıyor, metinler kesilmiyor', async ({ page }, info) => {
  test.skip(!isMobile(info), 'mobil genişlikler');
  test.setTimeout(180_000);
  await onboardAsGuest(page);
  const routes = ['#/home', '#/discover', '#/discover?tab=dishes', '#/plan', '#/profile', '#/weekly', '#/library', '#/settings/budget', '#/venue/bnd-liman-avm-burger-king', '#/venue/bnd-palas-kahve'];
  for (const [w, h] of WIDTHS) {
    await page.setViewportSize({ width: w, height: h });
    for (const r of routes) {
      await open(page, r);
      await settle(page);
      expect(await overflowX(page), `${r} ${w}px taşma`).toBeLessThanOrEqual(0);
      const bad = await page.evaluate(() => {
        const out: string[] = [];
        const inScroller = (el: Element) => {
          for (let n = el.parentElement; n; n = n.parentElement) {
            const s = getComputedStyle(n);
            if (/(auto|scroll)/.test(s.overflowX) && n.scrollWidth > n.clientWidth + 2) return true;
          }
          return false;
        };
        // Kutulu kısa etiketler: metin ile kutu kenarı arasında en az 5 px
        for (const el of document.querySelectorAll<HTMLElement>('.fit, .vd-act, .hm-btn, .preset-row .chip, .dx-chip, .rcard__menu, .badge, .weekly__scores span')) {
          const R = el.getBoundingClientRect();
          if (!R.width || inScroller(el)) continue;
          if (el.scrollWidth > el.clientWidth + 1) out.push('kesik: ' + el.className + ' "' + el.textContent!.trim().slice(0, 30) + '"');
          const rg = document.createRange();
          rg.selectNodeContents(el);
          let l = 1e9;
          let rr = -1e9;
          for (const q of rg.getClientRects()) {
            if (!q.width) continue;
            l = Math.min(l, q.left);
            rr = Math.max(rr, q.right);
          }
          if (rr < 0) continue;
          const pad = getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(el).boxShadow === 'none' ? 0 : 5;
          if (l - R.left < pad - 0.5 || R.right - rr < pad - 0.5) out.push('sıkışık: ' + el.className + ' "' + el.textContent!.trim().slice(0, 30) + '" ' + Math.round(l - R.left) + '/' + Math.round(R.right - rr));
          if (R.right > window.innerWidth + 0.5) out.push('ekran dışı: ' + el.className);
        }
        return [...new Set(out)].slice(0, 8);
      });
      expect(bad, `${r} ${w}px`).toEqual([]);
    }
  }
});

test('M43 · restoran detayı eylemleri: "Bütçeme uygun" kelime ortasından bölünmez; dar ekranda 2 × 2 düzen', async ({ page }, info) => {
  test.skip(!isMobile(info), 'mobil genişlikler');
  await onboardAsGuest(page);
  await open(page, '#/venue/bnd-liman-avm-burger-king');
  await expect(page.getByTestId('cta-butce')).toBeVisible();
  for (const [w, h] of WIDTHS) {
    await page.setViewportSize({ width: w, height: h });
    const g = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.vd-act')].map((b) => {
        const r = b.getBoundingClientRect();
        const s = b.querySelector('span')!;
        const rg = document.createRange();
        rg.selectNodeContents(s);
        const lines = new Set([...rg.getClientRects()].map((q) => Math.round(q.top))).size;
        return { top: Math.round(r.top), h: r.height, w: r.width, lines, text: s.textContent, sw: b.scrollWidth, cw: b.clientWidth };
      }),
    );
    const rows = new Set(g.map((b) => b.top)).size;
    expect(rows, `${w}px satır sayısı`).toBe(w < 380 ? 2 : 1);
    for (const b of g) {
      expect(b.sw, `${w}px ${b.text} kesilmiyor`).toBeLessThanOrEqual(b.cw + 1);
      expect(b.lines, `${w}px ${b.text}`).toBeLessThanOrEqual(2);
      expect(b.h, `${w}px dokunma hedefi`).toBeGreaterThanOrEqual(44);
    }
    // Aynı tür kutular aynı boyutta
    expect(Math.max(...g.map((b) => b.h)) - Math.min(...g.map((b) => b.h))).toBeLessThanOrEqual(1);
    expect(Math.max(...g.map((b) => b.w)) - Math.min(...g.map((b) => b.w))).toBeLessThanOrEqual(1);
  }
});
