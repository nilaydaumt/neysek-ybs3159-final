# M33 · Akıllı yükleme ve görsel ön yükleme · 15.12.2026

## Temel neden
Ekranlar verisi gelir gelmez çiziliyor, yemek görselleri ise ayrı dosyalar olarak (`loading="lazy"`) sonradan iniyordu. Yavaş ağda
kullanıcı önce boş görsel kutularını, sonra tek tek beliren fotoğrafları görüyordu. Ekranın "hazır" sayılması için görsellerin
beklenmesi diye bir mekanizma yoktu (yalnız ilk açılış ekranı kendi görselini bekliyordu).

## Uygulanan mekanizma
- **Ekran kapısı** (`src/components/ScreenGate.tsx`, `src/styles/gate.css`, `src/App.tsx`): her ekran açılışında içerik kısa süre gizli
  tutulur; ekranda "yükleniyor" işareti kalmadığında ve GÖRÜNÜR ALANDAKİ görseller tamamlandığında ekran tek parça, kısa bir geçişle
  açılır. Bekleme 180 ms'yi aşarsa MEVCUT marka yükleme göstergesi (`BrandLoader`, tasarımı değişmedi) gösterilir.
- **Süre sabit değil:** gerçek duruma bakılır. Üst sınır 6 sn'dir; dolunca ekran açılır (sonsuz yükleme yok).
- **Geri dönüş:** daha önce açılmış ve görselleri hazır ekran, çizimden önce yapılan denetimle gösterge çıkmadan açılır.
- **Kademeli hazırlık:** ekran açıldıktan sonra, aşağıdaki sıradaki görseller (en çok 18, üçer üçer, boşta) hazırlanır; uzun
  menülerde bütün katalog beklenmez.
- **Asistan:** yanıt geldikten sonra öneri kartlarının görselleri hazırlanır (en çok 2,5 sn), kartlar görselleriyle birlikte görünür;
  sohbet örtülmez. Yeni istek/yeni sohbet bekleyen eski yanıtı iptal eder.
- **Önbellek** (`src/lib/imagePreload.ts`): asıl depo tarayıcının HTTP önbelleğidir; modül bu oturumda hangi adresin hazır olduğunu
  tutar, aynı adres için ikinci indirme başlatmaz. Çözünürlük/kalite değişmedi.
- **Hata:** yüklenemeyen görsel bir kez yeniden denenir, sonra mevcut yer tutucuya düşer. Ekran değişince bekleyen denetimler iptal
  edilir; alt menü ve geri tuşu kilitlenmez.
- İlk açılış ekranı zaten gerçek hazır olma durumuna bağlıydı (üst sınır 6 sn); değiştirilmedi.

## Ölçüm (Chromium, 390 px, sunum derlemesi, ağ benzetimi; ms)
"Açılış" = içeriğin göründüğü an · "Bütün" = görünür alandaki görsellerin tamamlandığı an · "Sonradan beliren" = içerik göründükten sonra gelen görsel sayısı.

| Ağ | Ekran | Önce: açılış / bütün / sonradan beliren | Sonra: açılış / bütün / sonradan beliren |
|---|---|---|---|
| Hızlı (yerel) | Keşfet, soğuk | 24 / 53 / 2 | 99 / 99 / 0 (gösterge yok) |
| 4G | Keşfet, soğuk | 32 / 290 / 2 | 361 / 361 / 0 |
| 4G | Restoran menüsü | 38 / 223 / 2 | 315 / 315 / 0 |
| 4G | Ana Sayfa | 31 / 364 / 2 | 601 / 601 / 0 |
| Yavaş 4G | Keşfet, soğuk | 50 / 1377 / 2 | 1638 / 1638 / 0 |
| Yavaş 4G | Ana Sayfa | 27 / 2494 / 2 | 3330 / 3330 / 0 |
| Yavaş 3G | Keşfet, soğuk | 33 / 5307 / 2 | 5996 / 5996 / 0 |
| Yavaş 3G | Restoran menüsü | 25 / 3761 / 2 | 3674 / 3674 / 0 |
| Yavaş 3G | Ana Sayfa | 20 / 10536 / 2 | 5989 / 14389 / 1 (6 sn sınırı doldu) |
| Hepsi | Keşfet, geri dönüş / sıcak | 15–36 / aynı / 0 | 66–82 / aynı / 0 (gösterge yok) |

Yorum: görseller artık tek tek belirmiyor; karşılığında içerik, görselleri hazır olana kadar (yavaş ağda saniyelerce) gösterge
arkasında bekliyor. Hızlı ağda ek gecikme ~70 ms (durulma payı). Çok yavaş ağda 6 sn sınırı dolunca ekran açılır ve kalan görsel sonradan gelir.
Bozuk görsel: ekran ~0,2 sn'de açıldı, örtü kalmadı.

## Test
`e2e/m33.spec.ts` (3 test × 4 proje): gecikmeli görsellerde gösterge + bütün açılış + geri dönüşte gösterge yok; yüklenemeyen
görsellerde sonsuz bekleme yok ve yer tutucu; hızlı ağda gösterge yok ve art arda geçişte kilitlenme yok.

## Ölçülmeyenler / gerçek telefonda doğrulanacaklar
Expo Go WebView'da gerçek 3G/4G davranışı, RAM/pil etkisi, internet tamamen kesikken ekranların kendi hata mesajları (mevcut
"Bağlantı kurulamadı · Yeniden dene" durumları değiştirilmedi), soğuk açılış süresi.

## Güncelleme (aynı gün): bekleme üst sınırı 6 sn → 1,5 sn
Kullanıcı kararıyla ekran en fazla 1,5 sn bekler; süre dolunca açılır ve kalan görseller sonradan gelir. Yukarıdaki tablo 6 sn sınırıyla
ölçülmüştür: 1,5 sn'den uzun süren satırlarda (yavaş 4G Keşfet/Ana Sayfa, yavaş 3G) ekran artık ~1,5 sn'de açılır ve görsellerin bir
kısmı sonradan belirir.
