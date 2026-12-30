// M26.1 · son durum listeleri (yalnız okur): URUN_DURUMU.csv + ozet.json
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'); const D = path.join(ROOT, 'data-review/m26-1');
const est = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/data/estimated-menus.json'), 'utf8'));
const ver = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/data/verified-bandirma.json'), 'utf8'));
const ARCH = { 'bnd-callia-coffee': ['Matea'], 'bnd-palas-kahve': ['Compana'], 'bnd-liman-avm-arbys': ['Fırsat Menü'], 'bnd-komagene-haydar-cavus': ["Bi' Çift Tatlı Menü"] };
const csv = (rows) => '﻿' + rows.map((r) => r.map((c) => { const s = c == null ? '' : String(c); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(';')).join('\r\n') + '\r\n';
const tl = (n) => (n == null ? '' : String(n).replace('.', ','));
const R = [['isletme_id', 'isletme', 'urun', 'kategori', 'durum', 'fiyat_turu', 'fiyat_tl', 'onceki_fiyat_tl', 'fark_tl', 'kaynaktaki_ad', 'kaynak', 'kaynak_baglantisi', 'kontrol_tarihi', 'not']];
const sum = { toplam: 0, restoranIci: 0, paketServis: 0, tahmini: 0, isletme: {} };
const name = Object.fromEntries(ver.venues.map((v) => [v.id, v.name]));
for (const v of ver.venues) { if (!v.menu?.items?.length || /kent-lokantasi/.test(v.id)) continue; const n = v.menu.items.filter((i) => !(ARCH[v.id] || []).includes(i.name)).length; sum.toplam += n; sum.restoranIci += n; sum.isletme[v.name] = { restoranIci: n, paketServis: 0, tahmini: 0 }; }
for (const [vid, m] of Object.entries(est.menus)) {
  const s = (sum.isletme[name[vid]] = { restoranIci: 0, paketServis: 0, tahmini: 0 });
  for (const it of m.items) {
    if ((ARCH[vid] || []).includes(it.name)) continue;
    const real = m.realSource && it.priceKind; sum.toplam++;
    if (real && it.priceKind === 'dine_in') { sum.restoranIci++; s.restoranIci++; } else if (real) { sum.paketServis++; s.paketServis++; } else { sum.tahmini++; s.tahmini++; }
    const yeni = m.kind === 'branch';
    const durum = yeni ? 'YENİ (gerçek menüden)' : real ? (it.prevEstimate === it.price ? 'DOĞRULANDI (fiyat aynı)' : 'GÜNCELLENDİ (gerçek fiyat)') : it.prevEstimate != null ? 'TAHMİN İYİLEŞTİRİLDİ (tahmini kalır)' : 'DOĞRULANAMADI (tahmini kalır)';
    const src = real ? m.realSource : it.prevEstimate != null ? m.sources[0] : m.sources[0];
    R.push([vid, name[vid], it.name, it.category, durum, real ? (it.priceKind === 'dine_in' ? 'doğrulanmış restoran içi' : 'doğrulanmış paket servis') : 'tahmini', tl(it.price), tl(it.prevEstimate), it.prevEstimate != null ? tl(Math.round((it.price - it.prevEstimate) * 100) / 100) : '', it.sourceName ?? '', src?.title ?? '(kaynak yok — örnek ürün)', src?.url ?? '', real ? it.checkedAt : '', !real && it.prevEstimate != null ? (m.note ?? '') : '']);
  }
  for (const o of m.replaced?.items ?? []) R.push([vid, name[vid], o.name, o.category, 'DEĞİŞTİRİLDİ (eski örnek ürün; aktif değil, dosyada duruyor)', 'tahmini (örnek)', tl(o.price), '', '', '', '', '', '', m.replaced.reason]);
}
sum.oran = { gercek: +(((sum.restoranIci + sum.paketServis) / sum.toplam) * 100).toFixed(1), restoranIci: +((sum.restoranIci / sum.toplam) * 100).toFixed(1), paketServis: +((sum.paketServis / sum.toplam) * 100).toFixed(1) };
sum.once = { toplam: 529, restoranIci: 275, paketServis: 0, tahmini: 254, gercekOran: 52.0 };
fs.writeFileSync(path.join(D, 'URUN_DURUMU.csv'), csv(R)); fs.writeFileSync(path.join(D, 'ozet.json'), JSON.stringify(sum, null, 1));
const c = {}; for (const r of R.slice(1)) c[r[4].split(' (')[0]] = (c[r[4].split(' (')[0]] || 0) + 1; console.log(sum.toplam, sum.restoranIci, sum.paketServis, sum.tahmini, sum.oran, c);
