# M39–M42 · Mobil arayüz ve kullanıcı deneyimi revizyonları (25.12.2026)

Kapsam yalnız M39–M42'dir. Canlı Supabase şemasına, API ayarlarına, kayıtlı kullanıcı verilerine, restoran fiyatlarına ve
bütçe hesaplama mantığına **dokunulmadı**. Yeni bağımlılık eklenmedi. `server/.env` okunmadı, değiştirilmedi.

## M39 · Yapay zekâ izin kartı
- Başlık **“Yapay zekâ kullanım izni”**, metin birebir: “Mesajın ve bütçe özetin, yanıt oluşturmak için Claude hizmetine (yurt
  dışına) gönderilir. İzin vermeden de temel asistanı kullanabilirsin.”
- “İzin ver” ve “Şimdi değil” aynı satırda, aynı genişlik ve yükseklikte (≥ 44 px). “Metni oku” → **“Gizlilik detayları”**
  (ayrıntılı açık rıza metni `/legal/acik_riza_yapay_zeka` adresinde, aynen duruyor). Önceden işaretli seçenek yok.
- Yalnız görünüm ve metin değişti: `useAiConsent` (grant / revoke), istek gövdesi, API yapılandırması ve aktarım davranışı aynı.
- Dosyalar: `src/screens/Assistant.tsx`, `src/styles/m39-m42.css`.

## M40.1 · Keşfet sadeleştirme
- “148 sonuç · doğrulanmış ve tahmini fiyatlı menülerden” satırı ve listedeki ≈ / P açıklama satırları kaldırıldı. Kartlar
  filtrelerin hemen altında başlar. Sonuç sayısı yalnız ekran okuyucuya duyurulur.
- ≈ (tahmini) ve P (paket servis) işaretleri kartlarda duruyor; anlamları filtre satırının sonundaki küçük bilgi düğmesinde.
- Restoran listesinin altındaki uzun doğrulama cümlesi kaldırıldı; **zorunlu OpenStreetMap atfı** kısa hâliyle duruyor.
  İşletme kaynakları ve doğrulama tarihleri restoran detayındaki “Kaynak ve doğrulama bilgileri” bölümünde.
- Dosyalar: `src/screens/Discover.tsx`, `src/features/venues/RealVenues.tsx`.

## M40.2 · Yemek detay ekranı (yeni, yeniden kullanılabilir)
- Yeni bileşen `src/features/dishes/DishDetail.tsx`, adres `#/dish/<ürün kimliği>`. Ortak `DishCard` (Keşfet, Ana sayfa,
  Planım) ve demo favori listesi artık bu ekranı açar; uzun restoran menüsü açılmaz.
- İçerik: büyük görsel (kartla aynı görsel → yeniden indirilmez), tam ad, belirgin fiyat (≈ / P işaretiyle), restoran adı,
  mevcut açıklama, fiyat türü ve kontrol tarihi, bütçeye uygunluk, alerjen durumu, favori, **Planıma ekle** (birincil),
  **Restoranın menüsünü gör** (ikincil).
- Alerjen/içerik **uydurulmaz**: kaynak yayımlamadıysa “Kaynakta içerik ve alerjen bilgisi yok. Bu, içermediği anlamına
  gelmez.” yazar; kullanıcının kaçındıkları ürün adıyla çakışıyorsa “olası · doğrulanmadı” uyarısı görünür.
- Gezinme: favori düğmesi detayı açmaz; geri tuşu kaydırırken de sol üstte; geri dönünce sekme, arama metni, filtreler ve
  kaydırma konumu korunur (mevcut `useRouteState` + `scrollMemory`). Plan mevcut `openAddToPlan` penceresini kullanır.
- Kapsam dışı bırakılan: asistandaki “İncele” ve arama sonuçları eskisi gibi restoran menüsünde ilgili ürüne gider
  (arama sonuçları fiyatı teyitsiz ürünleri de içerir; bunlar bütçe kataloğunda olmadığından detay ekranı açılamaz).

## M41 · Restoran detayı
- Hiyerarşi: ad → puan → kategori; adres ve saat kompakt. Kapak görselinin altına geçiş gölgesi; menü görselleri 92 → 104 px.
- Üstteki “Doğrulandı · tarih” satırı kaldırıldı (katlanır bölüme taşındı). Menü durum satırı kısa:
  “Paket servis fiyatları · kontrol 14.12.2026 · ≈ işaretliler tahmini” / “İşletme menüsü · fiyat tarihi …”.
  Temsili görsel notu tek ve kısa: “Fotoğraflar temsilidir.” Çalışma saatleri “doğrulanmadı · değişmiş olabilir” notuyla.
- Eylemler (tek birincil, diğerleri ikincil):
  | Düğme | Ne yapar |
  |---|---|
  | **Menüyü keşfet** (birincil) | Menü bölümüne kaydırır |
  | Bütçeme uygun | Menüyü şu anki bütçeye göre süzer (Keşfet'teki ölçütle aynı: ek ücret dahil en kötü durum ≤ bütçe); aç/kapat |
  | Planıma ekle | Ürün seçtirir, ardından mevcut öğün planı penceresini açar |
  | Değerlendir | Değerlendirme bölümüne kaydırır ve mevcut yazma akışını başlatır (misafirde giriş istenir; sunumda yalnız kaydırır) |
  | Yol tarifi | Mevcut doğrulanmış harita bağlantısını açar; bağlantı yoksa düğme görünmez |
- Menü kategorileri: yatay kaydırılabilir çipler, yalnız menüdeki mevcut ürün kategorilerinden (yeni kategori üretilmez).
- Örnek puanlar “Örnek” etiketiyle, sunumdaki değerlendirmeler “Örnek değerlendirmeler” etiketiyle kalır.
- Dosyalar: `src/features/venues/VenueDetail.tsx`, `src/features/reviews/Reviews.tsx` (yalnız `request` özelliği).

## M42 · Canlı şifre kuralları
- Tek kaynak: `src/lib/password.ts` (`passwordChecks`, `passwordProblem`, `passwordFormValid`). Kurallar değişmedi:
  8–72 karakter, harf/rakam/simgeden en az iki tür. Sunucudaki `newPassword` ile aynı örneklerde karşılaştırılır
  (`server/tests/password-rules.test.ts`).
- Gösterge (`PasswordRules`): nötr → kırmızı çarpı → yeşil tik; koşul bozulursa yeniden kırmızı. Her tuşta güncellenir, boş
  şifreler eşleşmiş sayılmaz, ikon + ekran okuyucu metni var, yer değiştirmez, `prefers-reduced-motion` desteklenir.
- Kayıt, **şifre sıfırlama** ve **şifre değiştirme** aynı bileşeni ve aynı denetimi kullanır. Geçersiz form gönderilmez.
- E-postadaki sıfırlama bağlantısının sayfası (sunucunun sunduğu) artık iki tür kuralını ve 72 sınırını gönderimden önce de
  denetler (önceden yalnız sunucu reddediyordu).
- Koyu yeşil giriş/kayıt tasarımı değişmedi; yalnız kural çiplerinin durumu eklendi.

## Testler
Sonuçlar `docs/OTONOM_CALISMA_RAPORU.md` içindedir. Yeni: `e2e/m39-m42.spec.ts` (8 senaryo), `server/tests/password-rules.test.ts`
(3), `tests/m34-m37.test.ts` içinde 1 birim testi. Güncellenen beklentiler (metin bilinçli değişti): `e2e/m38.spec.ts`,
`e2e/mobil-revizyon.spec.ts`, `e2e/m26-1.spec.ts`, `e2e/revizyon-733.spec.ts`. Hiçbir test kaldırılmadı.

## Gerçek telefonda doğrulanmayanlar
Tüm denetimler masaüstü Chrome'da mobil görünüm benzetimiyle yapıldı. Gerçek cihazda **denenmedi**: iOS çentik/alt çubuk
güvenli alanları, mobil klavye açıkken kayıt formundaki göstergenin görünürlüğü, dokunmatik kaydırma hissi, Expo Go içinde
yeni yemek detayı ve geri hareketi, “Yol tarifi” bağlantısının telefonda harita uygulamasını açması.
