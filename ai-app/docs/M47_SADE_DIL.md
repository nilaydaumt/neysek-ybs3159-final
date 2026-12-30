# M47 · Sade, profesyonel dil (26.12.2026)

İstek: "Her yerde doğrulandı vs. tarihi yazıyor; öyle şeyler olmasın, profesyonel bir uygulama gibi görünsün."

## Kural
Ekranlarda artık **"doğrulandı / doğrulanmadı / teyit / kontrol <tarih> / fiyat tarihi"** ifadeleri ve tarih damgaları yok.
Kullanıcıyı yanıltmamak için gereken üç işaret kısa hâliyle duruyor:
- **≈** tahmini fiyat · **P** paket servis fiyatı (restoran içi farklı olabilir) · **örnek puan** notu (liste başında tek satır).
Kaynak adları ve tarihleri silinmedi; restoran sayfasının sonundaki kapalı **"Bilgi ve kaynaklar"** bölümünde ve
Profil → Gizlilik → "Veriler hakkında" sayfasında durur. Veri, fiyat ve hesaplama değişmedi; yalnız metinler.

## Değişen metinler
| Yer | Önce | Sonra |
|---|---|---|
| Restoran · menü başlığı | Paket servis fiyatları · kontrol 14.12.2026 · ≈ işaretliler tahmini | Paket servis fiyatları · ≈ tahmini fiyat |
| Restoran · işletmenin kendi menüsü | İşletme menüsü · fiyat tarihi 15.11.2026 | (satır yok) |
| Restoran · saat | 09:00–02:00 (platform) + "doğrulanmadı · değişmiş olabilir" | 09:00–02:00 |
| Restoran · katlanır bölüm adı | Kaynak ve doğrulama bilgileri | Bilgi ve kaynaklar |
| Katlanır bölüm içi | İşletme bilgisi doğrulandı: … · Konum verisinin son kontrolü: … · Ürünlerin son kontrolü: … | Son güncelleme: … · "Çalışma saatleri kaynakta yazdığı gibidir; değişmiş olabilir." |
| Restoran · alt not | ≈ işaretli ürünlerin fiyatı bu şubede doğrulanmadı, tahminidir | ≈ işaretli fiyatlar tahminidir |
| Restoran · marka menüsü notu | Bu şubedeki fiyatlar doğrulanmadı, tahminidir | Fiyatlar tahminidir |
| Restoran · menüsü olmayan | Menüsü ve fiyatları henüz doğrulanmadı. Tahmini fiyat gösterilmez. | Bu işletmenin menüsü henüz eklenmedi. |
| Restoran · eski fiyat uyarısı | Güncel fiyat değil · … kaynağı / Fiyat doğrulanmadı; … | Güncel olmayabilir / Bütçe önerilerinde kullanılmaz |
| Yemek detayı · fiyat notu | İşletme menüsü fiyatı · kontrol … / Tahmini fiyat · bu şubede doğrulanmadı | (not yok) / Tahmini fiyat |
| Yemek detayı ve kart · alerjen | Adına göre olası: süt · doğrulanmadı | Olası alerjen: süt |
| Keşfet · işaret açıklaması | ≈ tahmini fiyat; bu şubede doğrulanmadı | ≈ tahmini fiyat |
| Arama | Yalnız doğrulanmış Bandırma işletmeleri… / Fiyat doğrulanmadı · … | Bandırma'daki işletmelerde ve menülerinde arar / Bütçe önerilerine girmez |
| Planım | (14 Ara fiyatı) / (paket servis fiyatı, 14 Ara) / (fiyat tarihi belirtilmemiş) | (yok) / (paket servis fiyatı) / (yok) |
| Mahalle seçimi | 5 doğrulanmış işletme | 5 işletme |
| Asistan | doğrulanmış menülerden…; "Tahmini" işaretli ürünlerin fiyatı işletmeden doğrulanmadı… | menülerden…; "Tahmini" işaretli fiyatlar yaklaşık değerlerdir… |
| Veriler hakkında | Yalnız doğrulanmış Bandırma işletmeleri gösterilir… | Bandırma'daki işletmeler gösterilir; kaynakları restoran sayfasındadır… |

## Bilerek bırakılanlar
- **Alerjen güvenliği cümleleri** (asistan: "…doğrulanmış alerjen bilgisi yok; güvenli diye öneremem. İşletmeye mutlaka sor.") —
  sağlıkla ilgili; yumuşatılmadı.
- **Hesap durumu** ("e-posta · doğrulandı", "E-posta adresin henüz doğrulanmadı") — işletme verisi değil, hesap bilgisi.
- **Değerlendirme tarihleri** (yorumun yazıldığı gün) ve yönetim paneli metinleri.
- Zorunlu **OpenStreetMap** atfı.

## Dosyalar
`src/features/venues/VenueDetail.tsx`, `RealVenues.tsx`, `src/features/dishes/DishDetail.tsx`, `src/components/cards.tsx`,
`src/features/mealplan/MealPlan.tsx`, `src/features/search/SearchScreen.tsx`, `src/features/location/LocationLayer.tsx`,
`src/screens/{Discover,Assistant,Profile,Account}.tsx`, `src/lib/assistant.ts`, `src/presentation/menuExtra.ts`,
`server/src/assistant/{engine,dialog}.ts`, `server/src/providers/estimated.ts`, `src/styles/m43-m45.css`.
Kalıcı denetim: `e2e/m47.spec.ts` 13 ekranda görünür metni tarar.
