/**
 * M49 · Sipariş bağlantıları doğrulama betiği (bağımsız; uygulamayı çalıştırmaz, veriyi DEĞİŞTİRMEZ).
 *
 *   npm run teslimat:kontrol            → yalnız veri bütünlüğü (ağ yok)
 *   npm run teslimat:kontrol -- --ag    → her bağlantıya TEK istek atar ve durumunu raporlar
 *
 * Kurallar:
 *  - Hiçbir kaydı silmez, hiçbir dosyayı güncellemez; yalnız data-review/teslimat/ altına rapor yazar.
 *  - Erişim engeli (401/403/429, bot doğrulaması, zaman aşımı, 5xx) "bozuk" sayılmaz → "doğrulanamadı".
 *  - Yalnız 404/410 "bozuk" sayılır. Yönlendirme izlenir; izinli alan adlarının dışına çıkarsa işaretlenir.
 *  - Platformlara saygı: bağlantı başına tek istek, istekler arası en az 2 sn, sayfa içeriği saklanmaz/ayrıştırılmaz,
 *    engel aşılmaz (çerez, başlık taklidi, vekil sunucu yok).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCAL_DELIVERY, hostAllowed, isDirect, validateDelivery, type RestaurantDeliveryLink } from '../src/lib/delivery';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const NET = process.argv.includes('--ag');
const DELAY_MS = 2000;
const TIMEOUT_MS = 12000;
const UA = 'NEYSEK-baglanti-kontrol/1.0 (elle calistirilan baglanti denetimi; baglanti basina tek istek)';

type NetStatus = 'calisiyor' | 'bozuk' | 'dogrulanamadi' | 'alan-disi-yonlendirme' | 'denenmedi';
interface Row {
  restaurantId: string;
  platformId: string;
  url: string | null;
  sunum: 'dogrudan' | 'platformda-ara' | 'gizli';
  ag: NetStatus;
  ayrinti: string;
}

const catalog = JSON.parse(readFileSync(resolve(ROOT, 'server/data/verified-bandirma.json'), 'utf8')) as { venues: { id: string; name: string; active?: boolean }[] };
const names = new Map(catalog.venues.map((v) => [v.id, v.name]));
const issues = validateDelivery(LOCAL_DELIVERY, new Set(catalog.venues.map((v) => v.id)));
const platforms = new Map(LOCAL_DELIVERY.platforms.map((p) => [p.id, p]));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function check(l: RestaurantDeliveryLink): Promise<Pick<Row, 'ag' | 'ayrinti'>> {
  const p = platforms.get(l.platformId)!;
  let url = l.restaurantUrl!;
  for (let hop = 0; hop < 5; hop++) {
    let res: Response;
    try {
      res = await fetch(url, { method: 'GET', redirect: 'manual', headers: { 'user-agent': UA, accept: 'text/html' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (e) {
      return { ag: 'dogrulanamadi', ayrinti: `istek tamamlanamadı (${(e as Error).name})` };
    }
    await res.body?.cancel().catch(() => {});
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) return { ag: 'dogrulanamadi', ayrinti: `yönlendirme adresi yok (${res.status})` };
      const next = new URL(loc, url);
      if (next.protocol !== 'https:' || !hostAllowed(next.hostname, p.allowedDomains)) return { ag: 'alan-disi-yonlendirme', ayrinti: `→ ${next.protocol}//${next.hostname}` };
      url = next.toString();
      continue;
    }
    if (res.status === 404 || res.status === 410) return { ag: 'bozuk', ayrinti: `HTTP ${res.status}` };
    if (res.status >= 200 && res.status < 300) return { ag: 'calisiyor', ayrinti: url === l.restaurantUrl ? `HTTP ${res.status}` : `HTTP ${res.status} (yönlendirme sonrası: ${url})` };
    // 401/403/429/5xx ve diğerleri: erişim engeli ya da geçici sorun — bozuk DEĞİL
    return { ag: 'dogrulanamadi', ayrinti: `HTTP ${res.status} (erişim engeli ya da geçici sorun; aşılmadı)` };
  }
  return { ag: 'dogrulanamadi', ayrinti: 'çok fazla yönlendirme' };
}

const rows: Row[] = [];
for (const l of LOCAL_DELIVERY.links) {
  const p = platforms.get(l.platformId);
  const sunum: Row['sunum'] = !p || !p.isActive || !l.isActive || l.verificationStatus === 'broken' || l.verificationStatus === 'unverified' ? 'gizli' : isDirect(l, p) ? 'dogrudan' : 'platformda-ara';
  let net: Pick<Row, 'ag' | 'ayrinti'> = { ag: 'denenmedi', ayrinti: NET ? 'adres yok' : 'ağ denetimi kapalı (--ag ile açılır)' };
  if (NET && p && l.restaurantUrl && hostAllowed(new URL(l.restaurantUrl).hostname, p.allowedDomains)) {
    net = await check(l);
    await sleep(DELAY_MS);
  }
  rows.push({ restaurantId: l.restaurantId, platformId: l.platformId, url: l.restaurantUrl, sunum, ...net });
}

const count = (f: (r: Row) => boolean) => rows.filter(f).length;
const ozet = {
  tarih: new Date().toISOString().slice(0, 10),
  agDenetimi: NET,
  platform: LOCAL_DELIVERY.platforms.length,
  eslesme: rows.length,
  dogrudan: count((r) => r.sunum === 'dogrudan'),
  platformdaAra: count((r) => r.sunum === 'platformda-ara'),
  dogrudanBaglantiliRestoran: new Set(rows.filter((r) => r.sunum === 'dogrudan').map((r) => r.restaurantId)).size,
  calisiyor: count((r) => r.ag === 'calisiyor'),
  bozuk: count((r) => r.ag === 'bozuk'),
  dogrulanamadi: count((r) => r.ag === 'dogrulanamadi'),
  alanDisiYonlendirme: count((r) => r.ag === 'alan-disi-yonlendirme'),
  veriHatasi: issues.filter((i) => i.level === 'error').length,
  veriUyarisi: issues.filter((i) => i.level === 'warn').length,
};

const out = resolve(ROOT, 'data-review/teslimat');
mkdirSync(out, { recursive: true });
writeFileSync(resolve(out, 'rapor.json'), JSON.stringify({ ozet, sorunlar: issues, satirlar: rows }, null, 2) + '\n');
const md = [
  '# Sipariş bağlantıları denetim raporu',
  '',
  `Tarih: ${ozet.tarih} · Ağ denetimi: ${NET ? 'açık' : 'kapalı'} · Bu rapor veriyi değiştirmez.`,
  '',
  `- Eşleşme: ${ozet.eslesme} · doğrudan sunulan: ${ozet.dogrudan} (${ozet.dogrudanBaglantiliRestoran} restoran) · "Platformda ara": ${ozet.platformdaAra}`,
  `- Ağ: çalışıyor ${ozet.calisiyor} · **bozuk ${ozet.bozuk}** · doğrulanamadı ${ozet.dogrulanamadi} · alan dışı yönlendirme ${ozet.alanDisiYonlendirme}`,
  `- Veri: hata ${ozet.veriHatasi} · uyarı ${ozet.veriUyarisi}`,
  '',
  '## Veri sorunları',
  '',
  ...(issues.length ? issues.map((i) => `- ${i.level === 'error' ? 'HATA' : 'uyarı'} · \`${i.where}\` · ${i.message}`) : ['Yok.']),
  '',
  '## Bağlantılar',
  '',
  '| Restoran | Platform | Sunum | Ağ durumu | Ayrıntı |',
  '|---|---|---|---|---|',
  ...rows.map((r) => `| ${names.get(r.restaurantId) ?? r.restaurantId} | ${platforms.get(r.platformId)?.name ?? r.platformId} | ${r.sunum} | ${r.ag} | ${r.ayrinti} |`),
  '',
  '"doğrulanamadı" bozuk demek değildir: platform otomatik isteği engellemiş ya da geçici bir sorun olmuş olabilir; tarayıcıdan elle bakılmalıdır.',
  '"bozuk" satırlar için kayıt silinmez; `links.json` içinde `verificationStatus` elle "broken" yapılır ya da adres düzeltilir.',
  '',
].join('\n');
writeFileSync(resolve(out, 'RAPOR.md'), md);
console.log(JSON.stringify(ozet, null, 2));
for (const i of issues) console.log(`${i.level === 'error' ? 'HATA' : 'uyarı'}: ${i.where} — ${i.message}`);
console.log(`Rapor: data-review/teslimat/RAPOR.md`);
// Veri hatası ya da bozuk bağlantı varsa sıfırdan farklı çıkış kodu (otomasyonda fark edilsin); doğrulanamayanlar hata değildir
process.exit(ozet.veriHatasi || ozet.bozuk || ozet.alanDisiYonlendirme ? 1 : 0);
