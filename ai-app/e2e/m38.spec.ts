// M38 · Gerçek yapay zekâ asistanı — arayüz akışı. Claude API'ye BAĞLANILMAZ: sunucu yanıtları sayfa düzeyinde taklit edilir.
// (Sunucu tarafı — bütçe, kota, rıza, hata dönüşleri — server/tests/assistant-claude.test.ts içinde sınanır.)
import { expect, test, type Page } from '@playwright/test';
import { isSunum, onboardAsGuest, open } from './support/app';

const STATUS = { ai: true, configured: true, provider: 'claude', model: 'claude-haiku-5-5', reason: null, consentRequired: true, quota: null, budget: { userLeftPct: 100, expiresAt: null } };
const reply = (mode: 'ai' | 'rules', over: Record<string, unknown> = {}) => ({
  mode,
  notice: null,
  reply: mode === 'ai' ? 'Bütçene göre doyurucu bir seçenek buldum.' : 'Bütçene uyan seçenekler aşağıda.',
  cards: [],
  over: [],
  notes: [],
  followups: ['Daha ekonomik seçenek göster'],
  meta: { limit: 10_000, candidates: 3, venuesWithPrices: 3, guard: null, reason: mode === 'ai' ? null : 'no_consent' },
  ...over,
});

async function mockAi(page: Page, bodies: Record<string, unknown>[], next: (b: Record<string, unknown>) => unknown) {
  await page.route('**/api/assistant/status', (r) => r.fulfill({ json: STATUS }));
  await page.route('**/api/assistant/chat', async (r) => {
    const b = r.request().postDataJSON() as Record<string, unknown>;
    bodies.push(b);
    await r.fulfill({ json: next(b) });
  });
}
const send = async (page: Page, text: string) => {
  await page.locator('.composer__bar input').fill(text);
  await page.locator('.composer__bar button[type="submit"]').click();
};

test('M38 · izin sorulur; izin verilmeden istek gövdesinde aiConsent yok; izin verince gider ve yanıt "AI" etiketiyle gösterilir', async ({ page }, info) => {
  test.skip(isSunum(info), 'sunum sürümünde sunucu ve yapay zekâ yok');
  const bodies: Record<string, unknown>[] = [];
  await mockAi(page, bodies, (b) => reply(b.aiConsent === true ? 'ai' : 'rules'));
  await onboardAsGuest(page);
  await open(page, '#/assistant');
  const card = page.getByTestId('ai-riza');
  await expect(card).toBeVisible();
  // M39: kart kısaltıldı; metin birebir sabit
  await expect(card).toContainText('Yapay zekâ kullanım izni');
  await expect(card).toContainText('Mesajın ve bütçe özetin, yanıt oluşturmak için Claude hizmetine (yurt dışına) gönderilir. İzin vermeden de temel asistanı kullanabilirsin.');
  // Mevcut arayüz korunur: maskot ve sekme adı yerinde
  await expect(page.getByTestId('asistan-maskot')).toBeVisible();
  // İzin vermeden mesaj: rıza alanı gönderilmez, yanıtta AI etiketi yok, alt not kural tabanlıyı söyler
  await expect(page.locator('.as-foot')).toContainText('Öneriler hazır kurallarla hesaplanır');
  await send(page, 'Öğle için 100 TL’ye ne yiyebilirim?');
  await expect(page.locator('.bubble--bot').last()).toContainText('Bütçene uyan seçenekler');
  expect(bodies.length).toBe(1);
  expect('aiConsent' in bodies[0]).toBe(false);
  await expect(page.getByTestId('ai-etiket')).toHaveCount(0);
  // İzin ver → kart kalkar, alt not değişir, sonraki mesajda aiConsent: true
  await card.getByRole('button', { name: 'İzin ver' }).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator('.as-foot')).toContainText('Yanıtlar yapay zekâ ile hazırlanır');
  await send(page, 'Akşam için 120 TL’ye ne önerirsin?');
  await expect(page.locator('.bubble--bot').last()).toContainText('doyurucu bir seçenek buldum');
  expect(bodies[1].aiConsent).toBe(true);
  await expect(page.getByTestId('ai-etiket')).toHaveCount(1);
  // Gövdede ad, e-posta, koordinat alanı yok
  expect(Object.keys(bodies[1]).sort()).toEqual(['aiConsent', 'area', 'budget', 'exclude', 'history', 'hour', 'message', 'planned', 'prefs', 'request', 'spent'].sort());
  // İzin kalıcıdır: sayfa yenilenince yeniden sorulmaz
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('ai-riza')).toHaveCount(0);
});

test('M38 · "Şimdi değil" kalıcıdır; izin Gizlilik ve güvenlik’ten verilip geri alınabilir', async ({ page }, info) => {
  test.skip(isSunum(info), 'sunum sürümünde sunucu ve yapay zekâ yok');
  const bodies: Record<string, unknown>[] = [];
  await mockAi(page, bodies, (b) => reply(b.aiConsent === true ? 'ai' : 'rules'));
  await onboardAsGuest(page);
  await open(page, '#/assistant');
  await page.getByTestId('ai-riza').getByRole('button', { name: 'Şimdi değil' }).click();
  await expect(page.getByTestId('ai-riza')).toHaveCount(0);
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('ai-riza')).toHaveCount(0);
  await send(page, 'Öğle için 100 TL’ye ne yiyebilirim?');
  await expect(page.locator('.bubble--bot').last()).toContainText('Bütçene uyan seçenekler');
  expect('aiConsent' in bodies[0]).toBe(false);
  // Gizlilik ve güvenlik: izin ver
  await open(page, '#/settings/privacy');
  await page.getByRole('button', { name: /Yapay zekâ ile sohbete izin ver/ }).click();
  await expect(page.getByRole('button', { name: /Yapay zekâ iznini geri al/ })).toBeVisible();
  await expect(page.getByText(/İzin verildi ·/)).toBeVisible();
  await open(page, '#/assistant');
  await send(page, 'Akşam için 120 TL’ye ne önerirsin?');
  await expect(page.getByTestId('ai-etiket')).toHaveCount(1);
  expect(bodies.at(-1)!.aiConsent).toBe(true);
  // Geri al → sonraki mesaj yine izinsiz gider
  await open(page, '#/settings/privacy');
  await page.getByRole('button', { name: /Yapay zekâ iznini geri al/ }).click();
  await expect(page.getByText(/İzin yok ·/)).toBeVisible();
  await open(page, '#/assistant');
  await send(page, 'Kahvaltı için 80 TL’ye ne var?');
  await expect(page.locator('.bubble--bot').last()).toContainText('Bütçene uyan seçenekler');
  expect('aiConsent' in bodies.at(-1)!).toBe(false);
});

test('M38 · kota dolunca kural tabanlı yanıt ve açıklama gösterilir; sohbet kesilmez', async ({ page }, info) => {
  test.skip(isSunum(info), 'sunum sürümünde sunucu ve yapay zekâ yok');
  const bodies: Record<string, unknown>[] = [];
  let n = 0;
  await mockAi(page, bodies, () => (++n === 1 ? reply('ai') : reply('rules', { notice: 'Bu ayki yapay zekâ kullanım hakkın doldu; ay başında yenilenir. Şimdilik öneriler kural tabanlı.', meta: { limit: 10_000, candidates: 3, venuesWithPrices: 3, guard: null, reason: 'user_budget' } })));
  await onboardAsGuest(page);
  await open(page, '#/assistant');
  await page.getByTestId('ai-riza').getByRole('button', { name: 'İzin ver' }).click();
  await send(page, 'Öğle için 100 TL’ye ne yiyebilirim?');
  await expect(page.getByTestId('ai-etiket')).toHaveCount(1);
  await send(page, 'Akşam için 120 TL’ye ne önerirsin?');
  const last = page.locator('.bubble--bot').last();
  await expect(last).toContainText('Bu ayki yapay zekâ kullanım hakkın doldu');
  await expect(last).toContainText('Bütçene uyan seçenekler');
  await expect(last.getByTestId('ai-etiket')).toHaveCount(0);
  await expect(page.locator('.composer__bar input')).toBeEnabled();
});

test('M38 · yapay zekâ sunucuda kapalıyken izin sorulmaz; asistan eskisi gibi çalışır', async ({ page }) => {
  await onboardAsGuest(page);
  await open(page, '#/assistant');
  await expect(page.getByTestId('ai-riza')).toHaveCount(0);
  await expect(page.getByTestId('ai-etiket')).toHaveCount(0);
  await expect(page.getByTestId('asistan-maskot')).toBeVisible();
});

test('M38 · sohbet: izin varken "Selam, nasılsın?" yapay zekâya gider ve doğal yanıt gelir; izin yokken cihazda hazır yanıt verilir', async ({ page }, info) => {
  test.skip(isSunum(info), 'sunum sürümünde sunucu ve yapay zekâ yok');
  const bodies: Record<string, unknown>[] = [];
  await mockAi(page, bodies, () => reply('ai', { reply: 'Selam! İyiyim, sen nasılsın? Bugün canın ne çekiyor?', followups: ['Bugün ne yesem?'] }));
  await onboardAsGuest(page);
  await open(page, '#/assistant');
  // İzin yok: selam cihazda yanıtlanır, sunucuya istek gitmez
  await send(page, 'Selam, nasılsın?');
  await expect(page.locator('.bubble--bot').last()).toContainText('Merhaba! Bütçeni ve canının ne çektiğini yaz');
  expect(bodies.length).toBe(0);
  // İzin ver: aynı mesaj yapay zekâya gider
  await page.getByTestId('ai-riza').getByRole('button', { name: 'İzin ver' }).click();
  await send(page, 'Selam, nasılsın?');
  await expect(page.locator('.bubble--bot').last()).toContainText('İyiyim, sen nasılsın?');
  await expect(page.locator('.bubble--bot').last().getByTestId('ai-etiket')).toHaveCount(1);
  expect(bodies.length).toBe(1);
  expect(bodies[0].message).toBe('Selam, nasılsın?');
  expect(bodies[0].aiConsent).toBe(true);
  // Yemekle ilgisiz günlük sohbet de gider
  await send(page, 'Bugün derslerden çok yoruldum ya');
  await expect.poll(() => bodies.length).toBe(2);
});
