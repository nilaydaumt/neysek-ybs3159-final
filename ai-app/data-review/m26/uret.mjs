// M26 · Gerçek fiyat araştırması — rapor üretici (yalnız OKUR; kataloğu, fiyatları ve canlı veritabanını DEĞİŞTİRMEZ).
// Çalıştırma: node data-review/m26/uret.mjs   (girdi: data-review/m26/ham/*.txt = kaynaklardan 14.12.2026'da okunan "Kategori|Ürün|Fiyat TL[|kampanyalı N]")
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const D = path.join(ROOT, 'data-review/m26');
const KONTROL = '2026-12-14';
const ver = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/data/verified-bandirma.json'), 'utf8'));
const est = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/data/estimated-menus.json'), 'utf8'));
const ARCHIVED_VENUES = new Set(['bnd-kent-lokantasi-kurtulus', 'bnd-kent-lokantasi-hal']);
const ARCHIVED = { 'bnd-callia-coffee': ['Matea'], 'bnd-palas-kahve': ['Compana'], 'bnd-liman-avm-arbys': ['Fırsat Menü'], 'bnd-komagene-haydar-cavus': ["Bi' Çift Tatlı Menü", "Bi'Çift Tatlı Menü"] };
const slug = (s) => s.toLocaleLowerCase('tr').replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c] ?? c).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const norm = (s) => slug(s.replace(/[®™]/g, '').replace(/[’‘`´]/g, "'"));
const toks = (s) => new Set(norm(s).split('-').filter(Boolean));
const jac = (a, b) => { const A = toks(a), B = toks(b); let i = 0; for (const t of A) if (B.has(t)) i++; return i / (A.size + B.size - i || 1); };
const isArch = (vid, name) => (ARCHIVED[vid] || []).some((n) => norm(n) === norm(name));

// ── Kaynak tanımları ───────────────────────────────────────────────────────────────────────────────
const TG = 'Tıkla Gelsin (TAB Gıda — markanın kendi sipariş platformu)';
const MY = 'Migros Yemek (üçüncü taraf sipariş platformu)';
const S = {
  'bnd-palas-kahve': { f: 'palas', kaynak: 'Palas Kahve resmî sitesi (menü)', url: 'https://palaskahve.com/', sube: 'Bandırma · Cumhuriyet Meydanı (tek şube)', duzey: 2, tur: 'restoran içi (işletmenin kendi menüsü)', tarih: '2026-11-15 (sitede "Fiyat Değişim Tarihi: 15.11.2026")', subeOk: 'evet', qr: 'evet (resmî web menüsü)' },
  'bnd-callia-coffee': { f: 'callia', kaynak: 'Callia Coffee resmî sitesi (menü)', url: 'https://calliacoffee.com/menu', sube: 'Bandırma · Paşakent (tek şube)', duzey: 2, tur: 'restoran içi (işletmenin kendi menüsü)', tarih: 'kaynakta tarih yok', subeOk: 'evet', qr: 'evet (resmî web menüsü)' },
  'bnd-albatros-cafe': { f: 'albatros', kaynak: 'Albatros (Albo) Cafe resmî sitesi (menü)', url: 'https://albocafe.com/', sube: 'Bandırma · Haydar Çavuş, Atatürk Cd. No:9 (tek şube)', duzey: 2, tur: 'restoran içi (işletmenin kendi menüsü)', tarih: 'kaynakta tarih yok', subeOk: 'evet', qr: 'kısmen (içecek/tatlı/ekstra sayfaları okundu; yemek ve nargile sayfaları bot doğrulamasına takıldı, aşılmadı; kahvaltı fiyatsız)' },
  'bnd-liman-avm-arbys': { f: 'arbys', kaynak: TG, url: 'https://www.tiklagelsin.com/restoran/arbys/bandirma-liman-avm-s-75802c8a', sube: 'Bandırma Liman AVM', duzey: 2, tur: 'paket servis / çevrim içi sipariş', tarih: 'kaynakta tarih yok', subeOk: 'evet', qr: 'hayır (QR/salon menüsü yok; şubenin çevrim içi sipariş menüsü okundu)' },
  'bnd-liman-avm-burger-king': { f: 'bk', kaynak: TG, url: 'https://www.tiklagelsin.com/restoran/burger-king/bandirma-liman-avm-s-1cf7a6e9', sube: 'Bandırma Liman AVM', duzey: 2, tur: 'paket servis / çevrim içi sipariş', tarih: 'kaynakta tarih yok', subeOk: 'evet', qr: 'hayır (QR/salon menüsü yok; şubenin çevrim içi sipariş menüsü okundu)' },
  'bnd-liman-avm-popeyes': { f: 'popeyes', kaynak: TG, url: 'https://www.tiklagelsin.com/restoran/popeyes/liman-avm-s-37bcd8d9', sube: 'Liman AVM (Bandırma)', duzey: 2, tur: 'paket servis / çevrim içi sipariş', tarih: 'kaynakta tarih yok', subeOk: 'evet', qr: 'hayır (QR/salon menüsü yok; şubenin çevrim içi sipariş menüsü okundu)' },
  'bnd-komagene-haydar-cavus': { f: 'komagene', kaynak: MY, url: 'https://www.migros.com.tr/yemek/komagene-etsiz-cig-kofte-bandirma-haydar-cavus-mah-st-22c86', sube: 'Bandırma (Haydar Çavuş Mah.)', duzey: 4, tur: 'paket servis (platform fiyatı)', tarih: 'kaynakta tarih yok', subeOk: 'evet (mahalle eşleşiyor; resmî sitede şube "Bandırma Çarşı · İsmet İnönü Cad. 27", NEYSEK kaydı "İsmet İnönü Cad. 15" — kapı numarası teyit edilmeli)', qr: 'hayır (resmî site şube/adres seçimi tamamlanmadan fiyat göstermiyor)' },
  'bnd-neya-street-food': { f: 'neya', kaynak: MY, url: 'https://www.migros.com.tr/yemek/neya-street-food-bandirma-haci-yusuf-mah-st-32a77', sube: 'Bandırma (Hacı Yusuf Mah.)', duzey: 4, tur: 'paket servis (platform fiyatı)', tarih: 'kaynakta tarih yok', subeOk: 'evet', qr: 'hayır (işletmenin kendi menüsü bulunamadı)' },
  'bnd-snack-rice-foods': { f: 'snack', kaynak: MY, url: 'https://www.migros.com.tr/yemek/snack-rice-foods-bandirma-pasakonak-mah-st-2198d', sube: 'Bandırma (Paşakonak Mah.)', duzey: 4, tur: 'paket servis (platform fiyatı)', tarih: 'kaynakta tarih yok', subeOk: 'evet', qr: 'hayır (işletmenin kendi menüsü bulunamadı)' },
  'bnd-liman-avm-pasaport-pizza': { f: 'pasaport', kaynak: MY, url: 'https://www.migros.com.tr/yemek/pasaport-pizza-bandirma-17-eylul-mah-st-1c91c', sube: 'Bandırma (17 Eylül Mah.)', duzey: 4, tur: 'paket servis (platform fiyatı)', tarih: 'kaynakta tarih yok', subeOk: 'kısmen (mahalle Liman AVM ile aynı; sayfada "Liman AVM" yazmıyor)', qr: 'hayır (resmî site HTTP 500 verdi)' },
  'bnd-liman-avm-mado': { f: 'mado', kaynak: MY, url: 'https://www.migros.com.tr/yemek/mado-bandirma-17-eylul-mah-st-337c4', sube: 'Bandırma (17 Eylül Mah.)', duzey: 4, tur: 'paket servis (platform fiyatı)', tarih: 'kaynakta tarih yok', subeOk: 'kısmen (mahalle Liman AVM ile aynı; sayfada "Liman AVM" yazmıyor)', qr: 'hayır (resmî menü sayfası okunamadı)' },
  'bnd-liman-avm-baydoner': { f: 'baydoner', kaynak: MY, url: 'https://www.migros.com.tr/yemek/baydoner-iskender-bandirma-17-eylul-mah-st-1e41e', sube: 'Bandırma (17 Eylül Mah.)', duzey: 4, tur: 'paket servis (platform fiyatı)', tarih: 'kaynakta tarih yok', subeOk: 'kısmen (mahalle Liman AVM ile aynı; sayfada "Liman AVM" yazmıyor)', qr: 'hayır (resmî sitede fiyat yok)' },
  'bnd-liman-avm-terra-pizza': { f: 'terra', kaynak: 'Terra Pizza resmî sitesi (şube seçilmeden, marka geneli)', url: 'https://www.terrapizza.com.tr/tum-urunler', sube: 'ŞUBE YOK — marka geneli (sitede "fiyatlar lokasyon bazlı değişebilir" notu var)', duzey: 5, tur: 'marka geneli çevrim içi fiyat (Bandırma fiyatı DEĞİL)', tarih: 'kaynakta tarih yok', subeOk: 'hayır', qr: 'hayır' },
};
// Kaynağına ulaşılamayan işletmeler (dürüst kayıt)
const NO = {
  'bnd-kurtulus-pide': 'Bilinen tek kaynak Getir Yemek şube sayfası; otomatik erişime kapalı (aşılmadı). İşletmenin kendi sitesi/QR menüsü bulunamadı. Elle kontrol: Getir uygulaması ya da işletmede menü fotoğrafı.',
  'bnd-green-cafe': 'Bilinen tek kaynak Yemeksepeti şube sayfası; otomatik erişime kapalı (aşılmadı). İşletmenin kendi sitesi/QR menüsü bulunamadı. Elle kontrol gerekir.',
  'bnd-liman-avm-bursa-kebap-evi': 'Liman AVM yeme-içme katı işletmesi; kendi sitesi, QR menüsü ya da erişilebilir platform sayfası bulunamadı (Migros Yemek Balıkesir listesinde yok). Yerinde menü fotoğrafı gerekir.',
  'bnd-liman-avm-tavada-tavuk': 'Liman AVM yeme-içme katı işletmesi; resmî site adresi yanıt vermedi, erişilebilir platform sayfası bulunamadı. Yerinde menü fotoğrafı gerekir.',
  'bnd-liman-avm-manti-keyfi': 'Liman AVM yeme-içme katı işletmesi; kendi sitesi, QR menüsü ya da erişilebilir platform sayfası bulunamadı. Yerinde menü fotoğrafı gerekir.',
  'bnd-liman-avm-kumpir-box': 'Liman AVM yeme-içme katı işletmesi; kendi sitesi, QR menüsü ya da erişilebilir platform sayfası bulunamadı. Yerinde menü fotoğrafı gerekir.',
  'bnd-liman-avm-tatlises-cigkofte': 'Resmî site adresi yanıt vermedi; erişilebilir Bandırma şube sayfası bulunamadı (Migros Yemek Balıkesir listesinde yok). Yerinde menü fotoğrafı gerekir.',
};
// Elle tanımlı eşleşmeler: katalog adı → [kaynaktaki ad, tür]  (tür: 'kesin' = aynı ürün, yazım/gramaj eki farkı; 'olasi' = büyük olasılıkla aynı, ELLE TEYİT gerekir)
const ALIAS = {
  'bnd-liman-avm-arbys': { 'Biftek Klasik': ['Biftek Klasik Sandviç', 'kesin'], 'Ayran (Büyük)': ['Ayran (30 cl)', 'olasi'] },
  'bnd-liman-avm-baydoner': { 'Tek İskender': ['Tek İskender (80 Gr.)', 'kesin'], '1,5 İskender': ['Bir Buçuk İskender (100 Gr.)', 'olasi'], 'Acılı Atom Tek İskender': ['Acılı Atom Tek İskender (80 Gr.)', 'kesin'], 'Tek İskender & Turşu Menü': ['İskender & Turşu Menü', 'olasi'], 'Yoğurt (150 g)': ['Yoğurt (150 Gr.)', 'kesin'], 'Tırnak Pide': ['Tırnak Pide Tek (120 Gr.)', 'kesin'], 'Sufle': ['Sufle (95 Gr.)', 'kesin'], 'Coca-Cola (45 cl)': ['Coca-cola (450 Ml.)', 'kesin'], 'Coca-Cola (1 L)': ['Coca-cola (1 L.)', 'kesin'] },
  'bnd-liman-avm-pasaport-pizza': { 'Combo Menü': ['Combo Menü (1 Kişilik)', 'kesin'], 'Cheeseburger Menü': ['Cheeseburger Menü (1 Kişilik)', 'kesin'], 'Fenomen Menü': ['Fenomen Menü (2 Kişilik)', 'kesin'], 'Çocuk Menü': ['Çocuk Menü (1 Kişilik)', 'kesin'], "Nugget 6'lı": ['Nugget (6 Adet)', 'kesin'], "Çıtır Tavuk 6'lı": ['Çıtır Tavuk (6 Adet)', 'kesin'], "Soğan Halkası 6'lı": ['Soğan Halkası (6 Adet)', 'kesin'], 'Parmak Çıtır Patates': ['Parmak Çıtır Patates Kızartması', 'kesin'], 'Coca-Cola 33 cl': ['Coca-cola (33 Cl.)', 'kesin'], 'Su 50 cl': ['Su (0,5 L.)', 'kesin'] },
  'bnd-komagene-haydar-cavus': { 'Yeşil Joker Porsiyon': ['Çiğ Köfte (500 G) Joker Porsiyon', 'olasi'], 'Kırmızı Joker Porsiyon': ['Çiğ Köfte (500 Gr.) Joker Porsiyon (Yeşilliksiz)', 'olasi'], "Doritoslu Tako Menü (2'li)": ["Doritos'lu Çiğ Köfte Tako Menü 1", 'olasi'] },
  'bnd-liman-avm-terra-pizza': { 'Margarita (Orta)': ['Margarita', 'kesin'], 'Sucuklu (Orta)': ['Sucuklu', 'kesin'], "Efsane 5'li (Orta)": ["Efsane 5'li", 'kesin'], 'Partiterra (Orta)': ['Partiterra', 'kesin'], 'Vejetaryen (Orta)': ['Vejetaryen', 'kesin'], 'Bol Bol (Orta)': ['Bol Bol', 'kesin'], 'Süper Sucuklu (Orta)': ['Sweet Chili Süper Sucuklu', 'olasi'], 'Çıtır Tavuklu (Orta)': ['Çıtır Tavuklu', 'kesin'], '2\'li Sufle': [null, 'yok'], 'Coca-Cola (33 cl)': ['Kutu İçecek (33 cl)', 'kesin'], 'Ayran (28,5 cl)': ['İçim Ayran (285 ml)', 'kesin'] },
  'bnd-liman-avm-mado': { 'Izgara Kasap Köfte': ['Kasap Köfte', 'olasi'], 'Mado Fıstıklı Dövme Dondurma (120 g)': ['120 Gr Fıstık Dondurma', 'kesin'], 'Ayran (30 cl)': ['Ayran', 'olasi'], 'Coca-Cola (33 cl)': ['Coca-cola (33 Cl.)', 'kesin'] },
  'bnd-neya-street-food': { 'Soğan Halkası': ["6'lı Soğan Halkası", 'olasi'], 'Ayran': ['Ayran (175 Ml)', 'olasi'] },
  'bnd-snack-rice-foods': { 'Kremalı Tavuklu Makarna': ['Kremalı Mantarlı Tavuklu Makarna', 'olasi'], 'Ayran': ['Ayran (20 Cl.)', 'olasi'], 'Kutu İçecek': ['Coca-Cola (33 Cl.)', 'olasi'] },
  'bnd-albatros-cafe': {},
  'bnd-liman-avm-popeyes': {},
  'bnd-liman-avm-burger-king': {},
};

// ── Kaynak satırlarını oku ────────────────────────────────────────────────────────────────────────
const readSrc = (f) => fs.readFileSync(path.join(D, 'ham', f + '.txt'), 'utf8').split('\n').filter(Boolean).map((l) => { const [cat, name, p, extra] = l.split('|'); const k = extra && /kampanyal/.test(extra) ? Number(extra.replace(/[^\d.]/g, '')) : null; return { cat, name, price: Number(p), kamp: k, desc: extra && !/kampanyal/.test(extra) ? extra : '', used: false }; });
const porsiyon = (n) => { const m = n.match(/\(([^)]*(?:\d|Küçük|Orta|Büyük|Jumbo|King|Mega|Kişilik|Adet)[^)]*)\)/i) || n.match(/(\d+'?(?:lı|li|lu|lü))/i); return m ? m[1] : ''; };

// ── Aktif katalog ─────────────────────────────────────────────────────────────────────────────────
const venues = [];
for (const v of ver.venues) {
  if (ARCHIVED_VENUES.has(v.id)) continue;
  let items = [], layer = '';
  if (v.menu && v.menu.items && v.menu.items.length) { layer = 'doğrulanmış'; items = v.menu.items.map((i) => ({ id: i.id, name: i.name, cat: i.category, price: i.price / 100 })); }
  else if (est.menus[v.id]) { const m = est.menus[v.id]; layer = m.kind === 'brand' ? 'tahmini (marka menüsü)' : 'tahmini (örnek menü)'; const seen = new Set(); items = m.items.map((i) => { let id = `${v.id}__tahmini-${slug(i.category)}-${slug(i.name)}`; while (seen.has(id)) id += '-x'; seen.add(id); return { id, name: i.name, cat: i.category, price: i.price }; }); }
  items = items.filter((i) => !isArch(v.id, i.name));
  venues.push({ id: v.id, name: v.name, layer, items });
}

// ── Eşleştirme ───────────────────────────────────────────────────────────────────────────────────
const csv = (rows) => '﻿' + rows.map((r) => r.map((c) => { const s = c == null ? '' : String(c); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(';')).join('\r\n') + '\r\n';
const tl = (n) => (n == null || Number.isNaN(n) ? '' : String(Math.round(n * 100) / 100).replace('.', ','));
const G = [['isletme_id', 'isletme', 'sube', 'kaynaktaki_urun_adi', 'kategori', 'aciklama', 'porsiyon_boyut', 'gercek_fiyat_tl', 'kampanyali_fiyat_tl', 'neysek_urun_id', 'neysek_urun_adi', 'neysek_fiyat_tl', 'fiyat_farki_tl', 'kaynak', 'kaynak_baglantisi', 'kaynak_tarihi', 'kontrol_tarihi', 'dogrulama_durumu', 'fiyat_turu', 'kaynak_guvenilirlik_duzeyi']];
const K = [['isletme_id', 'isletme', 'neysek_urun_id', 'neysek_urun_adi', 'kategori', 'katalog_katmani', 'neysek_fiyat_tl', 'kaynaktaki_urun_adi', 'gercek_fiyat_tl', 'kampanyali_fiyat_tl', 'fark_tl', 'fark_yuzde', 'eslesme', 'fiyat_turu', 'guvenilirlik_duzeyi', 'oneri', 'kaynak_baglantisi']];
const X = [['isletme_id', 'isletme', 'neysek_urun_id', 'neysek_urun_adi', 'kategori', 'katalog_katmani', 'neysek_fiyat_tl', 'neden', 'onerilen_adim']];
const Y = [['isletme_id', 'isletme', 'sube', 'urun_adi', 'kategori', 'porsiyon_boyut', 'gercek_fiyat_tl', 'kampanyali_fiyat_tl', 'fiyat_turu', 'guvenilirlik_duzeyi', 'kaynak_baglantisi', 'kontrol_tarihi', 'not']];
const stats = [];
for (const v of venues) {
  const s = S[v.id];
  const st = { id: v.id, name: v.name, layer: v.layer, n: v.items.length, src: s, kesin: 0, olasi: 0, ayni: 0, farkli: 0, yok: 0, srcN: 0, aday: 0 };
  if (!s) {
    for (const it of v.items) { st.yok++; X.push([v.id, v.name, it.id, it.name, it.cat, v.layer, tl(it.price), 'İşletmenin erişilebilir bir fiyat kaynağı bulunamadı. ' + NO[v.id], 'İşletmede menü/QR fotoğrafı ya da platform uygulamasından elle kontrol']); K.push([v.id, v.name, it.id, it.name, it.cat, v.layer, tl(it.price), '', '', '', '', '', 'kaynak yok', '', '6', 'Tahmini kalır', '']); }
    stats.push(st); continue;
  }
  const src = readSrc(s.f); st.srcN = src.length;
  const multi = new Map(); for (const r of src) { const k = norm(r.name); if (!multi.has(k)) multi.set(k, []); multi.get(k).push(r); }
  // Aynı ad birden çok kategoride geçiyorsa (ör. tatlı ve dondurma çeşidi) NEYSEK fiyatıyla aynı olan satır seçilir; aynı ad+aynı fiyat tekrarları tek ürün sayılır
  const byNorm = { get: (k, price) => { const c = multi.get(k); if (!c) return undefined; const r = c.find((x) => x.price === price) || c[0]; c.filter((x) => x.price === r.price).forEach((x) => (x.used = true)); return r; } };
  const find = (it) => {
    const a = (ALIAS[v.id] || {})[it.name];
    if (a) { if (a[1] === 'yok') return null; const r = src.find((x) => x.name === a[0]); if (r) return [[r], a[1], a[1] === 'kesin' ? 'aynı ürün (yazım/gramaj eki farkı)' : 'olası eşleşme — elle teyit gerekir']; }
    let r = byNorm.get(norm(it.name), it.price); if (r) return [[r], 'kesin', 'birebir ad'];
    if (v.id === 'bnd-callia-coffee') {
      const m = it.name.match(/^Aromalı (.+?) \((.+)\)$/);
      if (m) { const rs = m[2].split(',').map((x) => x.trim()).map((vr) => src.find((x) => norm(x.name) === norm(m[1] + ' ' + vr))); if (rs.every(Boolean)) return [rs, 'kesin', 'çeşit grubu (sitede her aroma ayrı satır)']; }
      const sfx = it.name.match(/^(.+) (Smoothie|Frozen)$/); if (sfx) { r = src.find((x) => x.cat === sfx[2] && norm(x.name) === norm(sfx[1])); if (r) return [[r], 'kesin', 'aynı ürün (sitede kategori adı üründen ayrı)']; }
      if (/^Filtre Kahve \+ /.test(it.name)) { r = byNorm.get(norm(it.name.replace(' + ', ' - ')), it.price); if (r) return [[r], 'kesin', 'aynı ürün (yazım farkı)']; }
      if (/^Dondurma/.test(it.name)) { const rs = src.filter((x) => x.cat === 'Ice Cream'); if (rs.length && rs.every((x) => x.price === rs[0].price)) return [[{ ...rs[0], name: 'Dondurma (top başı; ' + rs.length + ' çeşit)', _grp: rs }], 'kesin', 'çeşit grubu (top fiyatı)']; }
    }
    if (v.layer === 'doğrulanmış') { // yazım farkı: aynı fiyat + yüksek ad benzerliği
      const sub = (a, b) => { const A = toks(a), B = toks(b); for (const t of A) if (!B.has(t)) return false; return A.size > 0; };
      let best = null, bs = 0; for (const x of src) { if (x.used || x.price !== it.price) continue; const j = Math.max(jac(it.name, x.name), sub(x.name, it.name) || sub(it.name, x.name) ? 0.9 : 0); if (j > bs) { bs = j; best = x; } }
      if (best && bs >= 0.5) return [[best], 'kesin', 'aynı ürün (yazım farkı; fiyat aynı)'];
      best = null; bs = 0; for (const x of src) { if (x.used) continue; const j = jac(it.name, x.name); if (j > bs) { bs = j; best = x; } }
      if (best && bs >= 0.6) return [[best], 'olasi', 'olası eşleşme — elle teyit gerekir'];
    }
    return null;
  };
  for (const it of v.items) {
    const f = find(it);
    if (!f) {
      st.yok++;
      const neden = v.layer === 'tahmini (örnek menü)' ? 'Örnek menü ürünü; işletmenin okunan gerçek menüsünde bu adla ürün yok' : v.layer === 'doğrulanmış' ? 'Resmî menüde bugün bu adla bulunamadı (ad değişmiş ya da menüden kalkmış olabilir)' : 'Şubenin okunan menüsünde bu adla ürün yok (boyut/ad farklı olabilir ya da şubede satılmıyor)';
      X.push([v.id, v.name, it.id, it.name, it.cat, v.layer, tl(it.price), neden, 'Elle kontrol; gerçek menüde yoksa ürün için kullanıcı kararı gerekir (onaysız kaldırılmaz)']);
      K.push([v.id, v.name, it.id, it.name, it.cat, v.layer, tl(it.price), '', '', '', '', '', 'eşleşmedi', '', String(s.duzey), v.layer === 'doğrulanmış' ? 'Elle kontrol' : 'Tahmini kalır', s.url]);
      continue;
    }
    const [rs, tip, acik] = f; const prices = [...new Set(rs.map((r) => r.price))]; const real = prices.length === 1 ? prices[0] : null;
    for (const r of rs) { r.used = true; (r._grp || []).forEach((g) => { const o = src.find((x) => x === g || (x.name === g.name && x.cat === g.cat)); if (o) o.used = true; }); r.match = it; r.mtip = tip; }
    const fark = real == null ? null : real - it.price;
    if (tip === 'kesin') st.kesin++; else st.olasi++;
    if (fark === 0) st.ayni++; else st.farkli++;
    let oneri;
    if (v.layer === 'doğrulanmış') oneri = fark === 0 ? 'Değişiklik gerekmez (fiyat güncel)' : 'Fiyat farkı var — onayla güncellenebilir';
    else if (s.duzey === 5) oneri = 'Gerçek fiyat SAYILMAZ (marka geneli). İstenirse tahmini fiyat bu değere yaklaştırılabilir; "tahmini" etiketi kalır';
    else if (tip === 'olasi') oneri = 'Önce elle teyit; sonra onayla güncellenebilir';
    else oneri = `Onayla güncellenebilir — "${s.tur}" etiketiyle (restoran içi kesin fiyat olarak gösterilmemeli)`;
    K.push([v.id, v.name, it.id, it.name, it.cat, v.layer, tl(it.price), rs.map((r) => r.name).join(' / '), tl(real), rs.length === 1 && rs[0].kamp ? tl(rs[0].kamp) : '', tl(fark), fark == null || !it.price ? '' : tl((fark / it.price) * 100), tip === 'kesin' ? 'kesin — ' + acik : acik, s.tur, String(s.duzey), oneri, s.url]);
  }
  const durum = (r) => s.duzey === 5 ? 'marka geneli — Bandırma şubesi doğrulanmadı' : s.duzey === 4 ? 'üçüncü taraf platform — şube sayfası (' + s.subeOk.split(' (')[0] + ')' : s.duzey === 2 && /paket/.test(s.tur) ? 'markanın kendi platformu — şube doğrulandı (paket servis fiyatı)' : 'işletmenin resmî menüsü — doğrulandı';
  for (const r of src) {
    const it = r.match; const arch = isArch(v.id, r.name);
    G.push([v.id, v.name, s.sube, r.name, r.cat, r.desc, porsiyon(r.name), tl(r.price), tl(r.kamp), it ? it.id : '', it ? it.name : '', it ? tl(it.price) : '', it ? tl(r.price - it.price) : '', s.kaynak, s.url, s.tarih, KONTROL, durum(r) + (it && r.mtip === 'olasi' ? ' · NEYSEK eşleşmesi olası (elle teyit)' : '') + (arch ? ' · NEYSEK\'te pasif ürün (M25) — yeniden eklenmedi' : ''), s.tur, String(s.duzey)]);
    if (!r.used && !arch && !/^(Ekstra|Extras|Soslar|Ekstra Soslar)$/.test(r.cat)) { st.aday++; Y.push([v.id, v.name, s.sube, r.name, r.cat, porsiyon(r.name), tl(r.price), tl(r.kamp), s.tur, String(s.duzey), s.url, KONTROL, v.layer === 'tahmini (örnek menü)' ? 'İşletmenin gerçek menüsünden; örnek ürünlerin yerine aday' : 'Gerçek menüde var, NEYSEK\'te yok']); }
  }
  stats.push(st);
}
fs.writeFileSync(path.join(D, 'GERCEK_FIYATLAR.csv'), csv(G));
fs.writeFileSync(path.join(D, 'FIYAT_KARSILASTIRMA.csv'), csv(K));
fs.writeFileSync(path.join(D, 'DOGRULANAMAYAN_URUNLER.csv'), csv(X));
fs.writeFileSync(path.join(D, 'YENI_URUN_ADAYLARI.csv'), csv(Y));
fs.writeFileSync(path.join(D, 'ozet.json'), JSON.stringify({ kontrol: KONTROL, stats: stats.map((s) => ({ ...s, src: s.src ? { kaynak: s.src.kaynak, url: s.src.url, sube: s.src.sube, duzey: s.src.duzey, tur: s.src.tur, tarih: s.src.tarih, subeOk: s.src.subeOk, qr: s.src.qr } : null, neden: NO[s.id] || null })) }, null, 1));
const T = stats.reduce((a, s) => { a.n += s.n; a.kesin += s.kesin; a.olasi += s.olasi; a.yok += s.yok; return a; }, { n: 0, kesin: 0, olasi: 0, yok: 0 });
console.log('satır: gerçek', G.length - 1, 'karşılaştırma', K.length - 1, 'doğrulanamayan', X.length - 1, 'aday', Y.length - 1, T);
for (const s of stats) console.log(s.id.padEnd(34), s.layer.padEnd(24), 'ürün', s.n, 'kaynak', s.srcN, 'kesin', s.kesin, 'olası', s.olasi, 'aynı', s.ayni, 'farklı', s.farkli, 'yok', s.yok, 'aday', s.aday);
