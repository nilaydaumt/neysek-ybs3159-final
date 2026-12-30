// NEYSEK tarayıcı testleri (Aşama 7.2.2.2). Çalıştırma: npm run test:e2e
// - Normal ve sunum modu ayrı projelerdir; her biri mobil (dokunmatik) ve masaüstü olarak çalışır.
// - Uygulama e2e/.build altına esbuild ile derlenir; normal mod sahte yerel API'ye bağlanır (canlı veritabanı yok).
// - Ekran görüntüsü karşılaştırması: e2e/*.spec.ts-snapshots/. İlk kurulumda temel görüntüler
//   "npm run test:e2e:update" ile bu bilgisayarda üretilir (yazı tipi işleme işletim sistemine göre değişir).
import { defineConfig, devices } from '@playwright/test';

const WEB = 'http://127.0.0.1:5199';
const API = 'http://127.0.0.1:8799';
// Yalnız bulut doğrulama ortamı için: sistemde kurulu Chrome yolu verilebilir (bilgisayarda gerekmez)
const executablePath = process.env.NEYSEK_E2E_CHROME || undefined;
const mobile = { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, launchOptions: { executablePath } };
const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, launchOptions: { executablePath } };

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results/e2e',
  globalSetup: './e2e/support/global-setup.mjs',
  fullyParallel: false,
  workers: 2,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 8_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled', caret: 'hide' } },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure', reducedMotion: 'reduce', locale: 'tr-TR', timezoneId: 'Europe/Istanbul' },
  projects: [
    { name: 'normal-mobil', use: { ...mobile, baseURL: `${WEB}/normal/` } },
    { name: 'normal-masaustu', use: { ...desktop, baseURL: `${WEB}/normal/` } },
    { name: 'sunum-mobil', use: { ...mobile, baseURL: `${WEB}/sunum/` } },
    { name: 'sunum-masaustu', use: { ...desktop, baseURL: `${WEB}/sunum/` } },
  ],
  webServer: [
    { command: 'npx tsx e2e/support/mock-api.ts', url: `${API}/api/health`, reuseExistingServer: false, timeout: 60_000 },
    { command: 'node e2e/support/static-server.mjs', url: `${WEB}/health`, reuseExistingServer: false, timeout: 30_000 },
  ],
});
