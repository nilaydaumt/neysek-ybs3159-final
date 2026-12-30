# Aşama 7.2.4.2 · Gerçek restoran verileri ve katalog doğruluğu — rapor

Tarih: 8 Aralık 2026. Canlı veritabanına yazılmadı; ücretli hizmet, yeni yapay zekâ API'si ve platform verisi kazıma kullanılmadı.

## 1. Katalog analizi (aşama öncesi, 22 şube)

Normal mod = `server/data/verified-bandirma.json` (canlı Supabase ile birebir). Sunum = aynı veri + `fixtures/sunum/menuler-ek.json`
(tahmini, "örnek/tahmini" etiketli) + `degerlendirmeler.json` (sentetik, "örnek" etiketli).

| Şube | Normal: ürün / doğrulanmış / teyitsiz | Sunum ek (tahmini) | Menü ve fiyat kaynağı | Son kontrol | Gerçek değerlendirme | Sunum örnek değ. | Çalışma saati | Eksik |
|---|---|---|---|---|---|---|---|---|
| Palas Kahve | 125 / 125 / 0 | — | Resmî site (palaskahve.com), fiyat değişim tarihi 15.11.2026 | 26.11 + 8.12 örnek kontrol | Yok (NEYSEK kullanıcısı puanı 0) | 30 | Yok | saat, 1 görselsiz ürün |
| Callia Coffee | 152 / 152 / 0 | — | Resmî site (calliacoffee.com/menu), sitede tarih yok | 26.11 + 8.12 örnek kontrol | Yok | 30 | Var (site) | 2 görselsiz ürün |
| ~~Kent Lokantası (Kurtuluş)~~ | 1 / 0 / 1 | — | Yerel haber (meclis kararı, Mart 2026) | 26.11 | Yok | 50 | Yok | **arşivlendi** |
| ~~Kent Lokantası (Eski Hal)~~ | 1 / 0 / 1 | — | aynı | 26.11 | Yok | 35 | Yok | **arşivlendi** |
| Komagene (Haydar Çavuş) | 0 | 9 (marka) | Menü yok; ek: marka menüsü (şube fiyatı değil) | 26.11 | Yok | 35 | Yok | menü, saat, 2 görselsiz (sunum) |
| Kurtuluş Pide & Lahmacun & Kebap | 0 | 15 (örnek) | Menü yok | 26.11 | Yok | 35 | Yok | menü, saat |
| Albatros (Albo) Cafe | 0 | 14 (örnek) | Menü yok; resmî site erişilemedi (8.12 tekrar denendi) | 26.11 | Yok | 15 | Var (site) | menü |
| Neya Street Food | 0 | 13 (örnek) | Menü yok; yalnız teslimat platformunda | 26.11 | Yok | 15 | Var (platform) | menü |
| Snack & Rice Food's | 0 | 14 (örnek) | Menü yok; yalnız teslimat platformunda | 26.11 | Yok | 30 | Var (platform) | menü |
| Green Cafe Bandırma | 0 | 15 (örnek) | Menü yok | 26.11 | Yok | 20 | Yok | menü, saat |
| Burger King (Liman AVM) | 0 | 20 (marka) | Menü yok; ek: marka menüsü | 26.11 | Yok | 25 | AVM saatine tabi | menü |
| Baydöner (Liman AVM) | 0 | 13 (marka) | aynı | 26.11 | Yok | 20 | AVM | menü, 1 görselsiz (sunum) |
| Bursa Kebap Evi (Liman AVM) | 0 | 14 (örnek) | Menü yok | 26.11 | Yok | 18 | AVM | menü |
| Arby's (Liman AVM) | 0 | 18 (marka) | aynı | 26.11 | Yok | 15 | AVM | menü, 1 görselsiz (sunum) |
| Popeyes (Liman AVM) | 0 | 14 (marka) | aynı | 26.11 | Yok | 20 | AVM | menü, 1 görselsiz (sunum) |
| Tavada Tavuk (Liman AVM) | 0 | 12 (örnek) | Menü yok | 26.11 | Yok | 30 | AVM | menü |
| Pasaport Pizza (Liman AVM) | 0 | 19 (marka) | aynı | 26.11 | Yok | 34 | AVM | menü, 3 görselsiz (sunum) |
| Terra Pizza (Liman AVM) | 0 | 13 (örnek) | Menü yok | 26.11 | Yok | 15 | AVM | menü |
| Mantı Keyfi (Liman AVM) | 0 | 13 (örnek) | Menü yok | 26.11 | Yok | 15 | AVM | menü |
| Kumpir Box (Liman AVM) | 0 | 11 (örnek) | Menü yok | 26.11 | Yok | 15 | AVM | menü |
| Tatlıses Çiğ Köfte (Liman AVM) | 0 | 11 (örnek) | Menü yok | 26.11 | Yok | 30 | AVM | menü |
| Mado (Liman AVM) | 0 | 14 (örnek) | Menü yok | 26.11 | Yok | 20 | AVM | menü, 1 görselsiz (sunum) |

"Son kontrol" = işletme doğrulama tarihi (`verification.checkedAt`). Tüm şubeler kaynaklı ve doğrulanmış işletmedir; fiyatlı menü yalnız Palas ve Callia'da var.

## 2. Kent Lokantası (geri alınabilir arşiv)

- `server/src/catalogArchive.ts` arşiv listesi; `createVerifiedCatalog` (JSON ve Supabase yolu) ve sunum `localApi` bu listeyle süzer.
- Değişmeyenler: `verified-bandirma.json` (22 şube), sunum fikstürü, sentetik değerlendirme dosyası, kullanıcı harcama/plan kayıtları
  (plan kalemi ad + fiyat anlık görüntüsünü saklar; harcama etiket + tutar saklar).
- Arşivlenen şubeye değerlendirme okuma/yazma ve "Haftanın Öğrenci Dostu" adaylığı kapalı (`server/src/reviews.ts`); satırlar silinmez.
- Geri alma: listeden iki kaydı çıkarmak (+ canlıda aşağıdaki geri alma SQL'i).
- Canlı: `canli-onay-bekleyen.sql` önce geçici yerel Postgres'te sınandı (22 → 20, geri alma → 22), sonra **8.12.2026'da kullanıcı onayıyla
  NEYSEK projesinde uygulandı** (tek atomik ifade). Öncesi: yayımlı 22 şube / 21 marka, Kent markasında başka şube yok, Kent 2 ürün,
  0 değerlendirme. Sonrası: yayımlı 20 şube / 20 marka; satırlar 22 şube / 21 marka / 279 ürün (silme yok); anon rolü 20 şube, 20 marka,
  277 ürün, 0 Kent görüyor; diğer şube ve markaların durum parmak izleri değişmedi. Harcama ve plan tablolarına dokunulmadı.

## 3. Menü / fiyat araştırması (8.12.2026)

| Kaynak | Sonuç |
|---|---|
| Palas Kahve resmî sitesi | 12/12 örnek fiyat kayıtla aynı ("Fiyat Değişim Tarihi: 15.11.2026") → değişiklik yok |
| Callia Coffee resmî menüsü | 12/12 örnek fiyat kayıtla aynı (sitede tarih yok) → değişiklik yok |
| Albatros (albocafe) resmî sitesi | Erişilemedi (tekrar) |
| Neya, Snack & Rice, Komagene Bandırma | Yalnız Migros Yemek'te: teslimat fiyatı, kullanım koşulları doğrulanamadı, açık API yok → kullanılmadı |
| Yemeksepeti, Trendyol Yemek, GetirYemek | Kullanım şartı metinlerine erişilemedi; açık veri API'si yok; izinsiz kazıma yapılmadı → kullanılmadı |
| Marka menü sayfaları (BK, Komagene, Baydöner, Arby's, Popeyes, Pasaport) | Şubeye özel fiyat yok → yalnız sunumda "marka menüsü · tahmini" olarak kalır, normal moda alınmadı |
| Öncü Döner | Şube resmî marka sitesinde doğrulandı (oncudoner.com/subeler: Günaydın Mah. Kaşif Acar Cad. No: 29 A, Bandırma; 0266 718 54 10). Resmî menü (oncudoner.com/menu) fiyatsız. `bandirma.oncudoner.online`: marka alan adı dışında, ajans yapımı sipariş sayfası; aynı sipariş telefonu, 12 ürün fiyatı "telefonla siparişte indirimli" ve tarihsiz → restoran içi/güncel fiyat doğrulanamadı, **eklenmedi** |

**Yeni doğrulanmış fiyat: 0.** Menüsü zenginleştirilen restoran: yok.

## 4. Puan ve değerlendirmeler

- Google Places API (New): puan + değerlendirme sayısı "Place Details Enterprise" SKU'sunda (aylık 1.000 ücretsiz istek), yorum metni
  "Enterprise + Atmosphere"da. Faturalandırması açık Google Cloud projesi (kredi kartı) şart; içerik önbelleği sınırlı (yalnız place_id
  saklanabilir), Google atfı zorunlu. "0 TL / ücretli hizmet yok" kuralıyla çelişir → **kurulmadı; kullanıcı kararı gerekir.**
- Yemeksepeti / Trendyol / Getir: herkese açık puan API'si veya yeniden kullanım izni bulunamadı → kullanılamaz.
- **Ücretsiz ve izinli bir harici puan kaynağı bulunamadı.** Gerçek puanı eklenen restoran: 0.
- Normal modda yalnız NEYSEK kullanıcılarının kendi değerlendirmeleri (Supabase, mevcut) gösterilir; sunumdaki 467 örnek değerlendirme
  (Kent'inkiler hariç; dosyada 552) "örnek" etiketiyle kalır ve normal pakete girmez.

## 5. Görseller (aktif katalog, 529 ürün = 277 doğrulanmış + 252 sunum-ek)

- Görselsiz: 12 (değişmedi; Kent ürünlerinin görseli vardı): Palas · Compana; Callia · Affogato, Matea; sunum-ek: Komagene · Doritoslu
  Tako Menü (2'li), Bi' Çift Tatlı Menü; Baydöner · Yoğurt (150 g); Arby's · Fırsat Menü; Popeyes · Maxi Ekonomix Menü; Pasaport ·
  Combo, Fenomen, Çocuk Menü; Mado · Kazandibi.
- Tekrar grubu (aynı işletmede aynı görsel): 111 (değişmedi). Kapak tekrarı ve kapaksız şube: 0.
- 5 şüpheli eşleşmenin beşi de duruyor (salep, milkshake/milkshake-2, latte-3, kapak-cig-kofte, kapak-roast-beef).
- Yeni ürün yok → yeni görsel ihtiyacı yok. Düzeltmeler 7.2.5'e bırakıldı.

## 6. Yapılmayanlar (bilerek)

Google Places kurulmadı · platform fiyatları alınmadı · Öncü Döner eklenmedi · görsel değiştirilmedi.
`.claude/skills/neysek-data-integrity` içindeki "21 marka / 22 şube" ifadesi uzak köprü `.claude` yazmasına izin vermediği için
güncellenmedi; bilgisayarda "20 aktif şube (Kent arşivde)" olarak düzeltilmeli.
