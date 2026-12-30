/* M29 — aktif katalogdaki bütün ürünlerin alerjen/etiket analizi (rapor üretir; uygulama verisini DEĞİŞTİRMEZ).
 * Çalıştırma:  npx tsx data-review/m29/analiz.ts
 * Kaynak: fixtures/sunum/katalog.json (20 işletme, doğrulanmış + tahmini katman birleşik) + fixtures/sunum/menuler-ek.json.
 * Durumlar: doğrulanmış = işletme alerjen yayımlamış (allergens.status === 'listed') · olası = ürün adından çıkarım · bilinmiyor = hiçbiri. */
import { readFileSync, writeFileSync } from 'node:fs';
import { ALLERGENS, analyzeFood } from '../../src/lib/foodProfile';

type Item = { id: string; name: string; category?: string | null; price?: number | null; allergens?: { status?: string; contains?: string[] } };
const J = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const kat = J('fixtures/sunum/katalog.json');
const ek = J('fixtures/sunum/menuler-ek.json');
// Arşivlenmiş işletme (Kent Lokantası) listede yer almaz; yalnız aktif 20 işletme analiz edilir
const venues: { id: string; name: string; category?: string }[] = (kat.list ?? []).filter((v: { id: string }) => !/kent-lokantasi/.test(v.id));
const menus: Record<string, { items: Item[] }> = { ...(kat.menus ?? {}) };
for (const [k, v] of Object.entries(ek.menus ?? ek)) if (v && typeof v === 'object' && Array.isArray((v as { items?: Item[] }).items)) menus[k] = v as { items: Item[] };

const rows: string[] = ['isletme,urun_id,urun,kategori,dogrulanmis_alerjen,olasi_alerjen,bilinmeyen_alerjen_sayisi,vejetaryen_cikarimi,mutfak_etiketleri,dayanak'];
const q = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
let total = 0, verified = 0, possible = 0, none = 0;
const perAllergen: Record<string, number> = {};
const perVenue: Record<string, { n: number; possible: number }> = {};
for (const v of venues) {
  // M25'te pasifleştirilen dört ürün aktif katalogda değildir (kaynak dosyalarda kayıt olarak durur)
  const PASSIVE = /^(matea|compana|fırsat menü|bi' çift tatlı menü)$/i;
  const items = (menus[v.id]?.items ?? []).filter((it) => it.price != null && !PASSIVE.test(it.name.trim()));
  for (const it of items) {
    total++;
    const p = analyzeFood(it.name, it.category ?? '', v.category ?? '');
    const listed = it.allergens?.status === 'listed';
    if (listed) verified++;
    else if (p.possible.length) possible++;
    else none++;
    for (const a of p.possible) perAllergen[a] = (perAllergen[a] ?? 0) + 1;
    (perVenue[v.name] ??= { n: 0, possible: 0 }).n++;
    if (p.possible.length) perVenue[v.name].possible++;
    rows.push([q(v.name), q(it.id ?? ''), q(it.name), q(it.category ?? ''), q(listed ? (it.allergens?.contains ?? []).join(' | ') : ''), q(p.possible.join(' | ')), String(ALLERGENS.length - p.possible.length), p.vegetarian, q(p.cuisines.join(' | ')), listed ? 'isletme_yayini' : p.possible.length ? 'urun_adi_cikarimi' : 'bilgi_yok'].join(','));
  }
}
writeFileSync('data-review/m29/ALERJEN_ANALIZI.csv', '﻿' + rows.join('\r\n') + '\r\n');
const ozet = { tarih: '2026-12-15', isletme: venues.length, analizEdilen: total, dogrulanmisIcerik: verified, olasiAlerjen: possible, bilgiYok: none, alerjenBasina: perAllergen, isletmeBasina: perVenue };
writeFileSync('data-review/m29/ozet.json', JSON.stringify(ozet, null, 2) + '\n');
console.log(JSON.stringify({ isletme: venues.length, total, verified, possible, none, perAllergen }));
