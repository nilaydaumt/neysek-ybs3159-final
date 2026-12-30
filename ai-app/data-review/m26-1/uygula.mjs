// M26.1 · Gerçek fiyatların YEREL tahmini katmana (server/data/estimated-menus.json) işlenmesi.
// Girdi: data-review/m26/FIYAT_KARSILASTIRMA.csv + data-review/m26/ham/*.txt (14.12.2026 okuması). Canlı veritabanına DOKUNMAZ.
// Çalıştırma: node data-review/m26-1/uygula.mjs   (yeniden çalıştırılabilir: önce estimated-menus.m26-oncesi.json'dan başlar)
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const EST = path.join(ROOT, 'server/data/estimated-menus.json'); const ONCE = path.join(ROOT, 'data-review/m26-1/estimated-menus.m26-oncesi.json');
if (!fs.existsSync(ONCE)) fs.copyFileSync(EST, ONCE);
const doc = JSON.parse(fs.readFileSync(ONCE, 'utf8'));
const CHK = '2026-12-14';
const parse = (t) => t.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean).map((l) => { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === ';') { o.push(c); c = ''; } else c += ch; } o.push(c); return o; });
const rows = parse(fs.readFileSync(path.join(ROOT, 'data-review/m26/FIYAT_KARSILASTIRMA.csv'), 'utf8')); const H = rows.shift();
const col = (r, n) => r[H.indexOf(n)]; const num = (s) => Number(String(s).replace(',', '.'));
const TG = (b, u) => ({ title: `Tıkla Gelsin — ${b} (şubenin çevrim içi sipariş menüsü)`, url: u, kind: 'brand_platform', accessedAt: CHK });
const MY = (b, u) => ({ title: `Migros Yemek — ${b}`, url: u, kind: 'third_party_platform', accessedAt: CHK });
// Şubesi DOĞRULANAN kaynaklar → gerçek fiyat (türü ayrı tutulur)
const REAL = {
  'bnd-liman-avm-burger-king': { kind: 'delivery', src: TG('Burger King Bandırma Liman AVM', 'https://www.tiklagelsin.com/restoran/burger-king/bandirma-liman-avm-s-1cf7a6e9'), teyit: 'Markanın kendi sipariş platformunda şube adı "Bandırma Liman AVM".' },
  'bnd-liman-avm-arbys': { kind: 'delivery', src: TG("Arby's Bandırma Liman AVM", 'https://www.tiklagelsin.com/restoran/arbys/bandirma-liman-avm-s-75802c8a'), teyit: 'Markanın kendi sipariş platformunda şube adı "Bandırma Liman AVM".', kabul: ['Ayran (Büyük)'] },
  'bnd-liman-avm-popeyes': { kind: 'delivery', src: TG('Popeyes Liman AVM', 'https://www.tiklagelsin.com/restoran/popeyes/liman-avm-s-37bcd8d9'), teyit: 'Markanın kendi sipariş platformunda şube adı "Liman AVM" (Balıkesir/Bandırma listesi).' },
  'bnd-liman-avm-mado': { kind: 'delivery', src: MY('Mado, Bandırma (17 Eylül Mah.)', 'https://www.migros.com.tr/yemek/mado-bandirma-17-eylul-mah-st-337c4'), teyit: 'mado.com.tr şube listesi: Bandırma\'da 2 şube (Liman AVM · 17 Eylül Mah. Gönen Cad. No:2/1; Paşakent Mah.). 17 Eylül Mah.\'deki tek şube Liman AVM.', kabul: ['Izgara Kasap Köfte', 'Ayran (30 cl)'] },
  'bnd-komagene-haydar-cavus': { kind: 'delivery', src: MY('Komagene, Bandırma (Haydar Çavuş Mah.)', 'https://www.migros.com.tr/yemek/komagene-etsiz-cig-kofte-bandirma-haydar-cavus-mah-st-22c86'), teyit: 'komagene.com.tr şube listesi: Haydar Çavuş Mah.\'de tek şube ("Bandırma Çarşı", İsmet İnönü Cad. 27).' },
  'bnd-albatros-cafe': { kind: 'dine_in', src: { title: 'Albatros (Albo) Cafe resmî sitesi (menü)', url: 'https://albocafe.com/', kind: 'official_site', accessedAt: CHK }, teyit: 'İşletmenin kendi sitesi; adres Haydar Çavuş, Atatürk Cd. No:9 (tek şube).' },
};
// Şubesi RESMEN doğrulanamayan / marka geneli kaynaklar → fiyat TAHMİNİ kalır, yalnız tahmin daha iyi kaynağa çekilir
const TAHMIN = {
  'bnd-liman-avm-baydoner': { src: { ...MY('Baydöner, Bandırma (17 Eylül Mah.)', 'https://www.migros.com.tr/yemek/baydoner-iskender-bandirma-17-eylul-mah-st-1e41e'), kind: 'third_party' }, kabul: ['1,5 İskender'], not: 'Fiyatlar Migros Yemek "Bandırma (17 Eylül Mah.)" sayfasındaki 14.12.2026 paket servis fiyatlarından alındı; sayfa Liman AVM adını yazmadığı ve markanın şube listesi okunamadığı için şube resmen teyit edilemedi.' },
  'bnd-liman-avm-pasaport-pizza': { src: { ...MY('Pasaport Pizza, Bandırma (17 Eylül Mah.)', 'https://www.migros.com.tr/yemek/pasaport-pizza-bandirma-17-eylul-mah-st-1c91c'), kind: 'third_party' }, kabul: [], not: 'Fiyatlar Migros Yemek "Bandırma (17 Eylül Mah.)" sayfasındaki 14.12.2026 paket servis fiyatlarından alındı; sayfa Liman AVM adını yazmadığı ve markanın sitesi hata verdiği için şube resmen teyit edilemedi.' },
  'bnd-liman-avm-terra-pizza': { src: { title: 'Terra Pizza resmî sitesi — şubesiz marka fiyatları', url: 'https://www.terrapizza.com.tr/tum-urunler', kind: 'brand_site', accessedAt: CHK }, kabul: [], not: 'Fiyatlar markanın resmî sitesindeki şubesiz genel fiyatlardır (14.12.2026); site fiyatların lokasyona göre değişebileceğini belirtiyor.' },
};
const log = { guncellenen: [], tahminIyilesen: [], yeni: [], degistirilen: [] };
const byVenue = {}; for (const r of rows) (byVenue[col(r, 'isletme_id')] ||= []).push(r);
for (const [vid, cfg] of Object.entries({ ...REAL, ...TAHMIN })) {
  const m = doc.menus[vid]; const real = !!REAL[vid];
  for (const it of m.items) {
    const r = (byVenue[vid] || []).find((x) => col(x, 'neysek_urun_adi') === it.name); if (!r || !col(r, 'gercek_fiyat_tl')) continue;
    const kesin = col(r, 'eslesme').startsWith('kesin'); if (!kesin && !(cfg.kabul || []).includes(it.name)) continue;
    const ham = num(col(r, 'gercek_fiyat_tl')); const eski = it.price;
    // Tahmini kalan fiyatlar 5 TL'ye yuvarlanır (kesin fiyat izlenimi vermesin); gerçek fiyatlar kaynaktaki gibi yazılır
    const yeni = real ? ham : Math.round(ham / 5) * 5;
    it.prevEstimate = eski; it.price = yeni; it.sourceName = col(r, 'kaynaktaki_urun_adi');
    if (real) { it.priceKind = cfg.kind; it.checkedAt = CHK; log.guncellenen.push({ isletme: vid, urun: it.name, eski, yeni, tur: cfg.kind, kaynaktakiAd: it.sourceName, eslesme: kesin ? 'kesin' : 'incelendi-kabul' }); }
    else log.tahminIyilesen.push({ isletme: vid, urun: it.name, eski, yeni, kaynaktakiAd: it.sourceName });
  }
  if (real) { m.realSource = cfg.src; m.branchCheck = cfg.teyit; } else { m.sources = [cfg.src, ...m.sources]; m.note = cfg.not; }
}
// Neya Street Food ve Snack & Rice: örnek menü → işletmenin GERÇEK menüsünden seçki (Migros Yemek şube sayfası; paket servis fiyatı).
// Seçim ölçütü: işletmenin kendi ürünü + kütüphanede içeriğiyle uyuşan görseli var + farklı bütçelere uygun. Eski örnek ürünler SİLİNMEZ ('replaced').
const YENI = {
  'bnd-neya-street-food': { src: MY('Neya Street Food, Bandırma (Hacı Yusuf Mah.)', 'https://www.migros.com.tr/yemek/neya-street-food-bandirma-haci-yusuf-mah-st-32a77'), teyit: 'Platformdaki şube adı ve mahalle (Hacı Yusuf Mah.) NEYSEK kaydıyla aynı; işletmenin tek şubesi.', ham: 'neya', items: [
    ['Burgerler', 'Neya Burger', 'Neya Burger', '150 g burger köftesi, şefin sosu, çıtır soğan, cheddar; kajunlu patates kızartması ile', null],
    ['Burgerler', 'Trüf Burger', 'Trüf Burger', '150 g burger köftesi, cheddar, kıtır soğan, trüf sos; kajunlu patates ile', null],
    ['Burgerler', 'Neya Soslu Chicken Burger', 'Neya Soslu Chicken Burger', '220 g tavuk, coleslaw, cheddar, kıtır soğan, Neya sos; kajun patates ile', 'liman-burger__tavuk-burger'],
    ['Burgerler', 'Smoked Antrikot Burger', 'Smoked Antrikot Burger', '150 g burger köftesi, füme antrikot, smoky mayonez, cheddar, soğan halkası; kajun patates ile', null],
    ['Burgerler', 'Mushroom Burger', 'Mushroom Burger', '150 g burger köftesi, kaşarlı kremalı mantar sos, cheddar, kıtır soğan; kajunlu patates ile', null],
    ['Burgerler', 'Trüflü Mushroom Burger', 'Trüflü Mushroom Burger', '150 g burger köftesi, trüf sos, kaşarlı kremalı mantar sos, cheddar; kajunlu patates ile', null],
    ['Menüler', 'Tenders + Patates + Ayran Menü', 'Tenders + Patates + Ayran Menü', '210 g tenders, 250 g kajunlu patates, 175 ml ayran', null],
    ['Menüler', 'Neya Soslu Chicken Burger + Tenders + Ayran Menü', 'Neya Soslu Chicken Burger+ Tenders + Ayran Menü', 'Neya soslu chicken burger (kajunlu patates dâhil), 210 g tenders, 175 ml ayran', 'liman-burger__menu'],
    ['Atıştırmalıklar', 'Tenders (210 g)', 'Tenders (210 Gr)', 'Çıtır tavuk parçaları, sos ile', null],
    ['Atıştırmalıklar', "6'lı Soğan Halkası", "6'lı Soğan Halkası", null, null],
    ['Atıştırmalıklar', 'Kajunlu Patates (250 g)', 'Kajunlu Patates (250 Gr)', null, null],
    ['İçecekler', 'Ayran (175 ml)', 'Ayran (175 Ml)', null, null],
    ['İçecekler', 'Büyük Ayran', 'Büyük Ayran', null, null],
    ['İçecekler', 'Coca-Cola (200 ml)', 'Coca Cola (200 Ml)', null, null],
  ] },
  'bnd-snack-rice-foods': { src: MY("Snack & Rice Food's, Bandırma (Paşakonak Mah.)", 'https://www.migros.com.tr/yemek/snack-rice-foods-bandirma-pasakonak-mah-st-2198d'), teyit: 'Platformdaki şube adı ve mahalle (Paşakonak Mah.) NEYSEK kaydıyla aynı; işletmenin tek şubesi.', ham: 'snack', items: [
    ['Makarnalar', 'Kremalı Mantarlı Tavuklu Makarna', 'Kremalı Mantarlı Tavuklu Makarna', '120 g tavuk, krema, mantar', 'makarna-atolyesi__tavuklu-kremali'],
    ['Makarnalar', 'Kajun Baharatlı Kremalı Mantarlı Tavuklu Makarna', 'Kajun Baharatlı Kremalı Mantarlı Tavuklu Makarna', '120 g tavuk, kajun baharatı, krema, mantar', 'makarna-atolyesi__tavuklu-kremali'],
    ['Makarnalar', 'Napolitan Soslu Tavuklu Makarna', 'Napolitan Soslu Tavuklu Makarna', '120 g tavuk, napolitan sos', 'makarna-atolyesi__domatesli'],
    ['Makarnalar', 'Sweet Chili Soslu Tavuklu Makarna', 'Sweet Chili Soslu Tavuklu Makarna', '120 g tavuk, sweet chili sos, kapya biber', 'makarna-atolyesi__arrabbiata'],
    ['Mega Boy Makarnalar', 'Kremalı Mantarlı Tavuklu Makarna (Mega Boy)', 'Kremalı Mantarlı Tavuklu Makarna (Mega Boy)', null, 'makarna-atolyesi__tavuklu-kremali'],
    ['Mega Boy Makarnalar', 'Kajun Baharatlı Kremalı Mantarlı Tavuklu Makarna (Mega Boy)', 'Kajun Baharatlı Kremalı Mantarlı Tavuklu Makarna (Mega Boy)', null, 'makarna-atolyesi__tavuklu-kremali'],
    ['Mega Boy Makarnalar', 'Napolitan Soslu Tavuklu Makarna (Mega Boy)', 'Napolitan Soslu Tavuklu Makarna (Mega Boy)', null, 'makarna-atolyesi__domatesli'],
    ['Mega Boy Makarnalar', 'Sweet Chili Soslu Tavuklu Makarna (Mega Boy)', 'Sweet Chili Soslu Tavuklu Makarna (Mega Boy)', null, 'makarna-atolyesi__arrabbiata'],
    ['İçecekler', 'Ayran (20 cl)', 'Ayran (20 Cl.)', null, null],
    ['İçecekler', 'Ayran (27 cl)', 'Ayran (27 Cl.)', null, null],
    ['İçecekler', 'Su (50 cl)', 'Su (50 Cl.)', null, 'temsili__su'],
    ['İçecekler', 'Soda (20 cl)', 'Soda (20 Cl.)', null, null],
    ['İçecekler', 'Coca-Cola (33 cl)', 'Coca-Cola (33 Cl.)', null, null],
    ['İçecekler', 'Lipton Ice Tea Şeftali (33 cl)', 'Lipton Ice Tea Şeftali (33 Cl.)', null, null],
  ] },
};
for (const [vid, cfg] of Object.entries(YENI)) {
  const m = doc.menus[vid];
  const ham = Object.fromEntries(fs.readFileSync(path.join(ROOT, 'data-review/m26/ham', cfg.ham + '.txt'), 'utf8').split('\n').filter(Boolean).map((l) => { const [, n, p] = l.split('|'); return [n, Number(p)]; }));
  const eski = m.items;
  m.replaced = { since: CHK, reason: 'M26.1: örnek ürünler işletmenin gerçek menüsüyle uyuşmuyordu; gerçek kaynaklı ürünlerle değiştirildi. Kalıcı silinmedi; geri almak için bu listeyi items alanına taşımak yeterlidir.', previousKind: m.kind, items: eski };
  m.kind = 'branch'; m.realSource = cfg.src; m.branchCheck = cfg.teyit; delete m.note;
  m.items = cfg.items.map(([category, name, srcName, description, imageKey]) => { if (!(srcName in ham)) throw new Error('ham kaynakta yok: ' + srcName); const it = { name, category, price: ham[srcName], ...(description ? { description } : {}), priceKind: 'delivery', checkedAt: CHK, sourceName: srcName, ...(imageKey ? { imageKey } : {}) }; log.yeni.push({ isletme: vid, urun: name, fiyat: it.price, tur: 'delivery' }); return it; });
  for (const e of eski) log.degistirilen.push({ isletme: vid, urun: e.name, eskiTahmin: e.price });
}
doc.meta.m261 = { appliedAt: CHK, note: 'M26.1: şubesi doğrulanan kaynaklardaki fiyatlar ürün bazında priceKind (dine_in = restoran içi, delivery = paket servis) ve checkedAt ile işaretlendi; işaretsiz ürünler tahminidir. Önceki tahminler prevEstimate alanında saklıdır.' };
fs.writeFileSync(EST, JSON.stringify(doc, null, 2) + '\n');
fs.writeFileSync(path.join(ROOT, 'data-review/m26-1/degisiklikler.json'), JSON.stringify(log, null, 1));
const c = (a, f) => a.filter(f).length;
console.log('gerçek:', log.guncellenen.length, '(restoran içi', c(log.guncellenen, (x) => x.tur === 'dine_in'), '· paket', c(log.guncellenen, (x) => x.tur === 'delivery'), ') tahmin iyileşen:', log.tahminIyilesen.length, 'yeni:', log.yeni.length, 'değiştirilen örnek:', log.degistirilen.length);
const per = {}; for (const x of log.guncellenen) per[x.isletme] = (per[x.isletme] || 0) + 1; console.log(per);
