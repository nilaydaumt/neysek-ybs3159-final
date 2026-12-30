# M55.1 + M56 — Akıllı içerik filtreleme, alerjen uyarıları, yemek kartları, dinamik mini sepet, plan–bütçe satırı

Tarih: 26.12.2026 · Canlı Supabase'e dokunulmadı; fiyatlar, restoranlar, kullanıcı kayıtları, M50 afişleri ve M54 paylaşım sistemi değişmedi. M55'teki bütçe ve öğün algoritması korunur.

## 1. Alerjen tutarsızlığının gerçek nedeni

Küçük kart ile yemek detayı **farklı iki kaynağa** bakıyordu:

| | Kaynak | Sonuç |
|---|---|---|
| Küçük kart (eski) | Yalnız ürün **adındaki** sözcükler (`possibleAllergens`) | Adında "süt/peynir" geçmeyen üründe "Alerjen bilgisi bilinmiyor" |
| Yemek detayı | Ad + **tipik içerik kuralları** + markanın resmî listesi (`nutritionFor`) | Aynı üründe "Olası alerjen: süt, gluten" |

530 ürünün 100'den fazlasında detay, kartın göremediği bir alerjen gösteriyordu. Artık kart, detay, öneri algoritması ve Yemek Asistanı tek işlevi kullanır: `src/lib/allergenCheck.ts` (`dishContent`, `personalCheck`).

## 2. Merkezi değerlendirme

Güvenilirlik düzeyleri birbirine karıştırılmaz: **resmî** (markanın yayımladığı liste) → doğrulanmış · **tahmin** (ad + kategori + tipik içerik) → her zaman "olası" · **yok** → belirsiz.

| Durum | Kart / detay | Öneri algoritması |
|---|---|---|
| Alerji belirtilmemiş | Etiket yok | Etkisiz |
| Doğrulanmış eşleşme | Kırmızı "Süt içerir" | Elenir |
| Olası eşleşme | Turuncu "Gluten içerebilir" | Elenir |
| Alerji var, bilgi yetersiz | Gri "İçeriği doğrula" | Normal öneriye girmez; yalnız inceleme alanında |
| Resmî listede eşleşme yok | Etiket yok | Önerilebilir |

Hiçbir ürüne "güvenli" ya da "alerjine uygun" yazılmaz; tahmin hiçbir zaman "içermez" demez.

## 3. Alerji ile damak zevki ayrıldı (M55.1)

- `prefs.avoid` = alerjiler ve sağlık kısıtları (sıkı kural). `prefs.dislike` = sevilmeyenler (yalnız sıralama; eleme yok). İkisi de yalnız cihazda; sunucuya yeni aktarım yok.
- Tercihler ekranında iki ayrı bölüm: "Alerjilerim ve sağlık kısıtlarım" ve "Sevmediklerim". Soğan ve sarımsak eklendi. Bir içerik yalnız bir grupta olabilir.
- Daha önce tek listede seçilmiş "acı" gibi içerikler **kendiliğinden taşınmaz**; ekranda "alerji gibi değerlendiriliyor, yalnızca sevmiyorsan aşağıya al" notu çıkar.
- Alerji nedeniyle normal öneri çıkmazsa: "İçeriği doğrulanmış uygun bir yemek bulamadık." + "Diğer yemekleri incele". Basılınca ayrı alan açılır: **"İçeriği doğrulanmamış yemekler"** + "Alerjen bilgileri eksik olabilir. Sipariş öncesinde işletmeden doğrula." Bu alanda yalnız bilinen eşleşmesi olmayan yemekler yer alır; normal önerilerle karışmaz.

### Katalog denetimi (530 ürün; `scripts/icerik-denetim.ts`)

| | Tüm ürünler | Ana yemekler (179) |
|---|---|---|
| Doğrulanmış (resmî) alerjen listesi | 3 | 3 |
| Tipik içeriği belirlenebilen | 521 | 170 |
| Olası alerjen bilgisi bulunan | 335 | 156 |
| Tamamen belirsiz | 8 | 8 |

Resmî listesi olan tek işletme Terra Pizza (3/16 ürün). **Sonuç:** alerji belirten kullanıcı için bugün "doğrulanmış uygun" yemek neredeyse yok; inceleme alanı bu yüzden ana yol.

### 480 ₺ akşam, altı profil

| Profil | Normal öneri havuzu | Alerji eşleşmesiyle elenen | Uyarılı inceleme alanı |
|---|---|---|---|
| Kısıtlaması yok | 129 | 0 | 0 |
| Acı sevmiyor | 129 (acılı 3 yemek sona düşer) | 0 | 0 |
| Soğan sevmiyor | 129 (soğanlı 8 yemek sona düşer) | 0 | 0 |
| Süt alerjisi | 0 | 77 | 52 |
| Gluten alerjisi | 0 | 101 | 28 |
| Süt + yumurta + kuruyemiş | 0 | 93 | 36 |

### Zenginleştirme imkânları (yalnız araştırıldı; kayıt eklenmedi)

- Markaların Türkiye için yayımladığı alerjen tabloları en güvenilir kaynaktır (örnek biçim: Tavuk Dünyası'nın PDF alerjen tablosu). Katalogdaki zincirler için (Burger King, Popeyes, Arby's, Mado, Komagene, Tatlıses, Baydöner, Pasaport Pizza) Türkiye'ye özel resmî tablo bu çalışmada bulunamadı; başka ülkenin tablosu (ör. Burger King Kıbrıs) tarif farkı nedeniyle kullanılmamalı.
- Sipariş platformlarındaki ürün açıklamaları içerik sayar; ancak platform verisini yeniden kullanma izni doğrulanmadığı için (mevcut yayın engeli) alınmadı.
- Yerel işletmeler için tek güvenilir yol işletmenin kendi beyanı (yönetim panelindeki alerjen alanı).
- Tahmini içerik hiçbir koşulda "doğrulanmış" olarak kaydedilmedi.

## 4. Yemek kartı (ortak standart)

Sıra: görsel (4:3, kırpma `cover`) → sol altta fiyat, sağ üstte favori → ad (en çok 2 satır, sabit yükseklik yok) → restoran → bütçe satırı → gerekiyorsa alerjen uyarısı. Köşe 18 px, iç boşluk 10–12 px, ad–restoran arası 4 px, aynı satırdaki kartlar eşit yükseklikte.

- Bütçeye uygun: kutucuk yerine "✓ Bütçene uygun". "(tahmini)" tekrarı kalktı (≈ zaten fiyatta).
- Planı aşan: "Planını 45 ₺ aşar" — saydam kırmızı zeminli küçük satır (kullanıcı isteği).
- Kullanıldığı yerler (`DishCard`): Ana sayfa önerileri, inceleme alanı, Keşfet › Yemekler, arama ve kategori sonuçları, "Bütçeme uygun". Yemek Asistanı, Favoriler ve Haftanın lezzetleri kendi satır/kart düzenlerini korur (alerjen kuralı ortaktır).

## 5. Dinamik mini sepet

| Görünüm | Ne zaman | Biçim |
|---|---|---|
| Geniş | İlk/yeni ürün, yukarı kaydırma, sayfa başı | 62 px çubuk: turuncu çanta, adet, tutar, "Sepeti gör", köşede küçük ✕ |
| Küçük | Aşağı kaydırma (yön değişiminden sonra ≥ 48 px) | Sağ altta 52 px yuvarlak düğme, turuncu adet göstergesi; basınca sepet açılır |
| Gizli | ✕'e basınca | Ürünler ve plan silinmez; üstteki sepet düğmesi çalışır; yeni ürün eklenene kadar geri gelmez |

- Pencere, bildirim ya da klavye açıkken geçici gizlenir; kapanınca önceki görünümle döner. Kapatma tercihi oturum boyunca tutulur (tek sayı; sepet verisi değil, kalıcı kayıt yok).
- Geçiş 260 ms; hareketi azalt tercihinde geçiş yok. Kaydırma dinleyicisi pasif; durum yalnız görünüm değişince güncellenir.
- Krem halka: çubuk koyu yeşil bütçe kartının üzerine geldiğinde iki yeşil alan birbirine karışmaz.
- Alt boşluk geniş ve küçük görünümde aynı (dönüşüm kaydırma konumunu oynatmaz); gizli ya da boşken boşluk yok.
- Bilinen sınır: küçük düğme sabit olduğu için kaydırma sırasında altından geçen bir kartın köşesini kısa süre örtebilir; sayfa sonunda hiçbir içeriği örtmez.

## 6. Bütçe kartı: plan satırı

Hesap zaten ayrıydı (`dayOverview`: kalan = bütçe − gerçek harcama; planlanan ayrı; plan sonrası = kalan − planlanan). Eksik olan, bunun ana sayfada görünmesiydi.

- Plan bütçeyi aşıyorsa: **"Planın bütçeni ≈ 1.000 ₺ aşıyor."** (saydam kırmızı zemin, açık yazı). Kalan bütçe ve yüzde gerçek değerinde kalır.
- Plan sığıyorsa: "✓ Plan sonrası kalan 70 ₺".
- Plan yoksa satır yok (kart büyümez). Tahmini fiyat varsa ≈.
- Harcamaya dönüşen ürün planlanandan çıkar (iki kez sayılmaz); kaldırılan ürün anında düşer; başka günün planı karışmaz.

## 7. Dosyalar

Yeni: `src/lib/allergenCheck.ts`, `src/features/cart/miniCartView.ts`, `src/styles/m56.css`, `scripts/icerik-denetim.ts`, `tests/m56.test.ts`, `e2e/m56.spec.ts`.
Değişen: `src/lib/recommend.ts`, `src/lib/foodProfile.ts`, `src/domain/types.ts`, `src/data/restaurants.ts`, `src/state/store.tsx`, `src/features/account/sync.ts`, `src/components/cards.tsx`, `src/features/dishes/DishDetail.tsx`, `src/features/cart/MiniCart.tsx`, `src/screens/Home.tsx`, `src/screens/Preferences.tsx`, `src/App.tsx`, `src/main.tsx`, `src/styles/m53.css`, `tests/m53.test.ts`, `tests/m55.test.ts`, `e2e/m55.spec.ts`.
