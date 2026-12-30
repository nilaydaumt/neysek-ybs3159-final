import { campaignNetLabel, campaignScenarioNotice } from '../domain/campaignFinance.js';

const scopes = [
  { path: 'overview', name: 'Yönetim paneli', required: ['Bütçeye uyum oranı', 'Tam harcama kaydı olan planlar'] },
  { path: 'analytics', name: 'Analitik', required: ['Planlanan toplam', 'Net kayıtlı toplam'] },
  { path: 'meal-plans', name: 'Yemek planı ayrıntısı', detail: true, required: ['Rezerv', 'Planlanan harcama', 'Net kayıtlı harcama', 'Bütçe bakiyesi'] },
  { path: 'marketing', name: 'Kampanya ayrıntısı', detail: true, required: ['Kampanya bütçesi', campaignNetLabel, campaignScenarioNotice, 'ROI'] },
];

function waitFor(read) {
  return new Promise((resolve) => {
    const deadline = performance.now() + 15000;
    function check() {
      const result = read();
      if (result || performance.now() >= deadline) resolve(result);
      else requestAnimationFrame(check);
    }
    check();
  });
}

export async function auditFinancialUi() {
  const frame = document.createElement('iframe');
  frame.title = 'Finansal arayüzün teknik doğrulaması';
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  frame.className = 'quality-audit-frame';
  const url = new URL(window.location.href);
  url.hash = '/overview';
  url.searchParams.set('dq-audit', '1');
  frame.name = 'neysek-financial-audit';
  if (url.protocol === 'file:') {
    const script = document.querySelector('script[type="module"]');
    const style = document.querySelector('style');
    frame.srcdoc = `<!doctype html><html lang="tr"><head>${style.outerHTML}</head><body><div id="root"></div>${script.outerHTML}</body></html>`;
  } else {
    frame.src = url.href;
  }
  document.body.append(frame);
  const surfaces = [];
  const missing = [];
  try {
    for (const scope of scopes) {
      const route = `#/${scope.path}`;
      const target = await waitFor(() => frame.contentDocument?.getElementById('module-nav') && frame.contentWindow);
      if (!target) {
        missing.push(`${scope.name} tarayıcıda yüklenemedi.`);
        continue;
      }
      target.location.hash = route;
      const main = await waitFor(() => {
        const active = frame.contentDocument.querySelector(`#module-nav a[href="${route}"][aria-current="page"]`);
        return active && frame.contentDocument.getElementById('main-content');
      });
      if (!main) {
        missing.push(`${scope.name} görüntülenemedi.`);
        continue;
      }
      let content = main;
      if (scope.detail) {
        const button = main.querySelector('tbody button.text-button');
        button?.click();
        content = await waitFor(() => frame.contentDocument.querySelector('dialog[open]'));
      }
      if (content?.getClientRects().length) surfaces.push({ name: scope.name, required: scope.required, text: content.innerText, campaignScenario: scope.path === 'marketing' && Boolean(content.querySelector('[data-campaign-scenario]')) });
      else missing.push(`${scope.name} için görünür kayıt bulunamadı.`);
    }
  } finally {
    frame.remove();
  }
  return { surfaces, missing };
}
