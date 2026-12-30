# M43–M45 · Son görsel revizyonlar (25–26.12.2026)

V1 tasarımı korundu; yeni genel tasarım, renk, yazı tipi ya da bağımlılık yok. Bütçe hesapları, gezinme, fiyatlar ve veri
kaynakları değişmedi. Canlı Supabase'e **yazılmadı**; `server/.env` okunmadı.
Yedek: `Downloads\neysek-app-0.7\yedek-m43-m45\m43-m45-oncesi-kaynak.zip`.

## M43 · Yerleşim optimizasyonu
Yöntem: 17 ekran × 320 / 360 / 390 / 430 px otomatik tarama (yatay taşma, kesilen metin, kutu kenarına 5 px'ten yakın
metin) + ekran görüntüsü incelemesi. Bulunan ve düzeltilenler:

| Yer | Sorun | Düzeltme |
|---|---|---|
| Restoran detayı eylemleri | "Değerlendir" / "Bütçeme uygun" kutu kenarına 3 px (320–360 px) | < 380 px'te 2 × 2 düzen (ikon solda, rahat iç boşluk); geniş ekranda 4'lü, kelime ortasından bölünmez, en çok iki satır |
| Yemek kartı uygunluk etiketi | "Bütçene uygun (tahmini)", "Planı 1.190 ₺ aşar" kart dışına taşıyor/kesiliyordu | Etiket iki satıra inebilir, iç boşluk 9–10 px |
| Ana sayfa bütçe kartı | 320 px'te "Planım" düğmesi sağdan kesiliyordu | İki düğme eşit ve daralabilir sütun |
| Haftanın Öğrenci Dostu | İki bilgi kutusu satırın üçte ikisini kullanıyor, boş sütun kalıyordu; "%40 · haftalık ortalama" satırı 320 px'te taşıyordu | Kutular satırı eşit paylaşır; katkı satırı gerektiğinde alt satıra iner |
| Bütçe hazır tutarları | 320 px'te çip içi boşluk 4 px | Dar ekranda aralık ve yazı küçültüldü (≥ 5 px) |
| Restoran kartı | Kaldırılan etiketlerin bıraktığı boş satır | Boş satırlar gizlenir, gövde aralığı sıkılaştırıldı |
| Ana sayfa restoran rayı | Ekran okuyucu metni sayfa genişliğini büyütüyordu (yeni eklenen nottan) | Düzeltildi; sayfa genişliği ekran genişliğinde |
| Bölüm başlıkları | Başlık ile sağdaki bağlantı farklı hizada | Dikey ortalandı |

Kalıcı denetim: `e2e/m43-m45.spec.ts` içindeki "320–430 px" testi 10 ekranı dört genişlikte tarar.

## M44 · Restoran kartları
- V1 kartı korundu (yeşil kart tasarımı uygulanmadı).
- "Doğrulanmış menü" etiketi ve "Saat bilinmiyor" / "Saat bilgisi var" yazıları kaldırıldı. Menüsü olmayan işletmede sade
  "Menü henüz yok" notu kalır.
- Kartta saat **yalnız kaynakta tek ve net aralık yazıyorsa** görünür (`cardHours`). Gün gün değişen ya da belirsiz saat
  karta kısaltılmaz; tam metin restoran detayında "doğrulanmadı · değişmiş olabilir" notuyla durur.
- Tekrarlanan "Örnek" kutucukları kartlardan kalktı; listenin başında tek satır: "Puanlar örnektir; gerçek değerlendirme
  değildir." (Keşfet, arama, favoriler, ana sayfa rayı). Restoran detayındaki tekil "Örnek" etiketi duruyor. Örnek puan
  gerçek puanla birleştirilmez; ekran okuyucu her kartta "örnek puan" duyar.

### Çalışma saatleri araştırması (25.12.2026) — etkin 20 işletme
| İşletme | Sonuç | Kaynak |
|---|---|---|
| Komagene (Haydar Çavuş) | **Her gün 09:00–02:00** — yeni eklendi | Migros Yemek şube sayfası, "Çalışma Saatleri" |
| Callia Coffee | 09:00–01:00 (önceden kayıtlı) | İşletme sitesi |
| Albatros (Albo) Cafe | 10:00–01:00 (önceden kayıtlı) | İşletme sitesi |
| Snack & Rice Food's | Her gün 10:30–05:00 (önceden kayıtlı) | Platform sayfası |
| Neya Street Food | Güne göre değişiyor (önceden kayıtlı) → kartta gösterilmez, detayda tam metin | Platform sayfası |
| Palas Kahve | **Doğrulanamadı** — resmî sitede saat yok | palaskahve.com |
| Kurtuluş Pide & Lahmacun & Kebap | **Doğrulanamadı** — platform sayfası açılamadı | Getir Yemek |
| Green Cafe Bandırma | **Doğrulanamadı** — platform sayfası açılamadı | Yemeksepeti |
| Liman AVM'deki 12 işletme | **Doğrulanamadı** — AVM sitesinde (ana sayfa, iletişim) saat yayımlanmamış | limanavm.com.tr |

Şubeye özgü olmayan kaynaklar (genel "AVM'ler 10:00–22:00" haberleri, başka şehirlerdeki şube sayfaları, rehber siteleri)
kullanılmadı. Platform saatleri sipariş saatidir; salon saati farklı olabilir, bu yüzden "(platform)" notuyla yazıldı.

**Canlı veritabanı:** Komagene saati yalnız yerel doğrulanmış veriye (`server/data/verified-bandirma.json`), sunum verisine
ve tohum SQL'ine yazıldı. Canlı Supabase için tek satırlık güncelleme hazır, **onay bekliyor**:
`supabase/fixes/m44_komagene_calisma_saati.sql`. Onaylanana kadar canlı uygulamada Komagene kartında saat görünmez.

## M45 · Ana sayfa afişleri
Dalgalı form, renkler, carousel ölçüleri, otomatik geçiş ve yönlendirmeler aynı.
- **Yeni lezzetler keşfet:** üç tabak artık birbirini kapatmıyor (büyük pizza solda, burger ve waffle sağda üst üste,
  aralarında boşluk). Krem çerçeve yarıya indi (0,9 → 0,45 birim). Tabaklar yazıya ve afiş kenarına taşmıyor.
- **Kararsız mısın?:** başlık tek satır, krem; soru işareti turuncu. Açıklama "Bütçene uygun öneriler.", düğme görünümü
  "Asistana sor →". Alt çizgi ve konuşma balonu kaldırıldı. Orijinal maskot sağda, dikey ortada; selam animasyonu ve
  "yalnız etkin afişte oynar" davranışı aynı. Marka başlık fontu kullanıldı; gerçek arayüz bileşenleriyle yapıldı.
  Afişin tamamı tek bağlantı olmaya devam ediyor (Yemek Asistanı'nı açar).

## Testler
Sonuçlar `docs/OTONOM_CALISMA_RAPORU.md` içinde. Yeni: `e2e/m43-m45.spec.ts` (5 senaryo), `tests/m34-m37.test.ts` içinde
3 birim testi. Hiçbir test kaldırılmadı.

## Gerçek telefonda doğrulanmayanlar
Hepsi masaüstü Chrome'da mobil görünüm benzetimiyle denetlendi. Gerçek cihazda denenmedi: afişlerin iOS/Android'de font
işlenişi (tek satır başlığın sığması), maskot animasyonunun akıcılığı, 2 × 2 eylem düzeninin dokunma hissi, Expo Go.
