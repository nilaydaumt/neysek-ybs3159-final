# M26.2 · Fiyat entegrasyonu kapanışı

Tarih: 15.12.2026 · M26.1 çalışmaları tekrarlanmadı. Canlı Supabase'e yazılmadı. Yedek:
`Downloads\neysek-app-0.7\yedek-m26-2\m26-2-oncesi.zip`.

## 1. 371 gerçek + 159 tahmini fiyatın kontrolü

`data-review/m26-2/kapanis.mjs` 530 aktif ürünün tamamını denetledi; sonuç `data-review/m26-2/KONTROL.md`: **sorun yok**.

| Tür | Ürün |
|---|---|
| Doğrulanmış restoran içi | 282 |
| Doğrulanmış paket servis | 89 |
| Gerçek kaynaklı toplam | 371 |
| Tahmini | 159 |

Denetlenenler: her gerçek fiyat 14.12.2026'da okunan ham kaynak satırındaki normal (kampanyasız) fiyatla aynı; türü, kaynak bağlantısı
ve kontrol tarihi var; "restoran içi" işareti yalnız işletmenin kendi menüsünde; tahmini üründe tür/kontrol tarihi yok; iyileştirilen
tahminler kaynağın 5 TL'ye yuvarlanmış hâli; pasif dört ürün sayım dışı.

**Sınır:** kaynak siteler bugün yeniden okunmadı. Kontrol, kayıtların iç tutarlılığını ve 14.12.2026 okumasıyla uyumunu doğrular;
o günden sonraki fiyat değişikliklerini kapsamaz.

Restoran içi / paket servis ayrımı korunuyor; pasifleştirilmesi önerilen 10 ürün kaldırılmadı; Komagene adresi değiştirilmedi;
Neya ve Snack & Rice katalogları aynen duruyor.

## 2. Baydöner, Pasaport Pizza, Terra Pizza — tahminlerin kaynağı ve belirsizliği

Üçü de **≈ tahmini** olarak gösteriliyor. Kaynak ve belirsizlik artık uygulamada da yazıyor: işletme sayfası → "Kaynak ve doğrulama
bilgileri" → "Tahmini fiyat notu".

| İşletme | Kaynağa dayanan tahmin | Kaynak | Belirsizlik |
|---|---|---|---|
| Baydöner (Liman AVM) | 13 üründen 11 | Migros Yemek "Baydöner, Bandırma (17 Eylül Mah.)", 14.12.2026 | Sayfa Liman AVM adını yazmıyor, markanın şube listesi okunamadı (şube resmen teyitsiz). Paket servis fiyatı restoran içi fiyattan farklı olabilir. Kaynak tarih vermiyor. 5 TL'ye yuvarlandı. |
| Pasaport Pizza (Liman AVM) | 19 üründen 15 | Migros Yemek "Pasaport Pizza, Bandırma (17 Eylül Mah.)", 14.12.2026 | Aynı; markanın sitesi açılmadı. |
| Terra Pizza (Liman AVM) | 16 üründen 14 | Markanın resmî sitesi, şubesiz genel fiyat, 14.12.2026 | Site fiyatların lokasyona göre değiştiğini yazıyor; restoran listesinde Bandırma bulunamadı. Bandırma fiyatı ve ürünlerin şubede bulunup bulunmadığı doğrulanmadı. |

Kalan ürünler (Baydöner 2, Pasaport 4, Terra 2) önceki tahminiyle duruyor.

## 3. Sunum modu

Sunum menüleri (`fixtures/sunum/menuler-ek.json`) normal modun güncel katmanıyla eşitlendi: aynı 255 ürün, aynı fiyatlar, aynı fiyat
türü ayrımı (7 restoran içi · 89 paket servis · 159 tahmini).

- 6 işletmede yalnız fiyatlar güncellendi (Burger King, Popeyes, Arby's, Baydöner, Pasaport, Komagene, Albatros).
- Neya, Snack & Rice, Mado ve Terra'da sunumun eski örnek ürünleri normal moddaki menüyle değişti; eski ürünler dosyada
  `replacedInSunum` alanında duruyor (silinmedi). Görsel atamaları yalnız bu dört işletme için yeniden üretildi; diğer bütün
  atamalar (M23 çiğ köfte görselleri dâhil) aynı.
- **Sunum verisi gerçek kullanıcı verisiyle karışmıyor:** değişen yalnız menü/fiyat fikstürü ve ondan türeyen `katalog.json` (harita
  bağlantıları). Sunumun örnek kullanıcıları ve örnek değerlendirmeleri (`degerlendirmeler.json`) değişmedi; sunum katmanı hâlâ ayrı
  sağlayıcı (`presentation`, `isDemo`) ve ayrı depolama kullanıyor; normal pakete sunum verisi girmiyor (`check:demo-free` temiz).

## 4. Sipariş platformlarının yeniden kullanım koşulları — YAYIN ENGELİ

| Platform | Okunan metin | Bulgu |
|---|---|---|
| **Migros Yemek** | migros.com.tr "Kullanım Koşulları ve Gizlilik" | Site içeriğini elde etmek, kopyalamak ya da izlemek için "page-scrape", "robot", "spider" ya da başka otomatik araçların **ve bunlara eşdeğer elle yapılan işlemlerin** kullanılması yasak. Bilgiler yalnız kişisel, ticari olmayan bilgilenme için kullanılabilir; kopyalanamaz ve ağa bağlı ortamda yayımlanamaz. |
| **Tıkla Gelsin** | sitede genel kullanım koşulları sayfası bulunamadı; "Üyelik Aydınlatma Metni" okundu | Hizmet, marka, yazılım ve tüm fikri hakların Ata Express'e ait olduğu; eserlerin çoğaltılıp dağıtılamayacağı yazıyor. Fiyatların üçüncü taraflarca yeniden yayımlanmasına dair açık izin yok. |

**Sonuç: izin doğrulanamadı; Migros Yemek için koşullar açıkça engelliyor.** Bu, NEYSEK'in yayına (üçüncü kişilere açık kullanıma)
çıkması önünde bir **engeldir**:

- Migros Yemek'e dayanan veriler: Mado 12, Komagene 2, Neya 14, Snack & Rice 14 gerçek fiyat (42 ürün) ve Baydöner + Pasaport
  tahminleri (26 ürün).
- Tıkla Gelsin'e dayanan veriler: Burger King 20, Arby's 16, Popeyes 11 (47 ürün).
- İzin sorunu olmayanlar: Palas, Callia, Albatros (işletmelerin kendi siteleri; yine de işletme onayı önerilir) — 282 ürün.

M26'da bu sayfaları okurken sayfa içi betikle satırları topladım; Migros'un koşulları bunu da kapsıyor. Bunu açıkça belirtmem gerekir:
o adımı koşulları okumadan attım.

**Yayından önce seçenekler:**
1. Migros Yemek ve TAB Gıda / Ata Express'ten ya da doğrudan işletmelerden yazılı izin almak.
2. İzin alınamazsa platform kaynaklı 89 fiyatı ve 26 tahmini M26 öncesi tahminlere döndürmek
   (`data-review/m26-1/estimated-menus.m26-oncesi.json` hazır) ve fiyatları işletmelerin kendi menü fotoğraflarıyla doğrulamak.
3. O zamana kadar uygulamayı yalnız kapalı, yerel prototip olarak kullanmak.

Katalogları koruma talimatınız gereği bu aşamada hiçbir fiyat geri alınmadı. Otomatik fiyat çekimi kurulmadı ve kurulmamalı.

## 5. Değişen dosyalar (M26.2)

`server/data/estimated-menus.json` (yalnız üç menünün notu), `server/src/providers/estimated.ts`, `src/presentation/menuExtra.ts`,
`src/data/providers/types.ts`, `src/features/venues/VenueDetail.tsx`, `src/features/catalog/loadCatalog.ts`,
`src/data/images/registry.ts` ("Su (50 cl)" yazımı), `fixtures/sunum/menuler-ek.json`, `fixtures/sunum/katalog.json`,
`src/presentation/gorselAtamalari.ts`, testler ve `data-review/m26-2/`.
