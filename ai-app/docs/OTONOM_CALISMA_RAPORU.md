# NEYSEK · Otonom çalışma günlüğü

Kullanıcının 8 Aralık 2026 tarihli "kontrollü otonom geliştirme" talimatıyla tutulur. İzin verilen aşamalar: 7.2.7, 7.2.8, 7.3.
Canlı Supabase'e yazma, gerçek kullanıcı verisi, ücretli servis, yeni yapay zekâ servisi, GitHub'a yükleme, marka kimliği ve yeni
karşılama ekranı kapsam DIŞIDIR; bunlardan biri gerektiğinde ilgili iş "onay bekleyen kararlar"a yazılır.

## Aşama 7.2.7 — İçerik zenginleştirme, mobil performans, işlev denetimi (M03–M13)

**Durum:** tamamlandı, bilgisayara aktarıldı ve geri okunarak doğrulandı. Yedek: `Downloads\neysek-app-0.7\yedek-asama-7-2-7-oncesi\`.

| Madde | Yapılan | Durum |
|---|---|---|
| M03 | "Gösterildi" kaydı yalnız belge gerçekten açılınca yazılır (`features/legal/seen.ts`) | ✅ (gerçek hesapla uçtan uca sınanmadı) |
| M04 | Rezerv korunur, "Rezervden aktar" seçeneği, tek liralar farklı öğünlere, geri al, 1 ₺ + basılı tutma, doğrudan giriş | ✅ |
| M06 | Normal modda tahmini fiyat katmanı: 18 şube, 256 ürün; Mado ve Terra Pizza marka menüsüne çevrildi | ✅ (canlı aktarım taslağı onay bekliyor) |
| M07 | Örnek puanlar (20 şube) ve etiketli örnek kazanan; gerçek hesaptan ayrı | ✅ |
| M10 | Katalog önbelleği, açılış ön yüklemesi, hızlı önizleme kipi; önce/sonra ölçüm | ✅ (gerçek telefonda ölçülmedi) |
| M11 | Görsellerde uzun basma menüsü ve sürükleme engeli (CSS + kabuk) | ⏳ kod tamam; gerçek iPhone'da doğrulanmadı |
| M12 | Logolu halka yükleme ekranı, sabit bekleme kaldırıldı, menü iskeleti, hata durumunda yeniden dene | ✅ (telefonda görülmedi) |
| M13 | `NEYSEK_BASLAT.bat`, `NEYSEK_DURDUR.bat`, süreç kaydı | ⏳ kod tamam; Windows'ta çalıştırılamadı |
| Denetim | Planlanan ürün fiyatı düzenleme; yönlendirme yarışı düzeltmesi; menü hatasında yeniden dene | ✅ kısmi (kalanlar PROJE_DURUMU §3) |

**Test sonuçları (Linux, headless Chrome):** birim 147/147 · sunucu 92/92 · tarayıcı 148 geçti / 20 atlandı (normal + sunum, mobil +
masaüstü) · tip denetimi, sunum derlemesi, gizli bilgi ve demo veri taramaları temiz · Expo paketlemesi (iOS + Android) derlendi.

**Çözülen hatalar:**
- Açılış hızlanınca ortaya çıkan yönlendirme yarışı: doğrudan bağlantıyla açılışta eski yola göre karşılama ekranına atılıyordu
  (`App.tsx` → `livePath()` denetimi). Sunum testlerinde aralıklı 60 sn zaman aşımı olarak görüldü; düzeltmeden sonra tam tur temiz.
- Açılış halkasında logo sıfır genişlikte kalıyordu (ızgara izi tanımsız) → `grid-template: 100% / 100%`.
- Örnek puan kartı şube değerlendirme ucuna bağlıydı (uç hata verince kart da kayboluyordu) → açılışta yüklenen özet deposuna bağlandı.
- Ana sayfa görsel referansı (normal-mobil) kategori çipleri zenginleştiği için değişti; fark incelendi, yalnız o referans yenilendi.

**Performans ölçümü** (4× CPU yavaşlatma, 20 Mbit/s, 20 ms; aynı senaryo, aynı makine):

| Ölçüm | Önce (canlı geliştirme sunucusu) | Sonra (hızlı kip + önbellek) |
|---|---|---|
| Soğuk açılış | 5,1 sn | 2,4 sn |
| İstek sayısı / indirilen veri | 277 / 5,2 MB | 14 / 1,0 MB |
| Restoran ekranı | 1,3 sn | 0,5 sn |
| Keşfet'e geri dönüş | 0,4 sn | 0,1 sn |
| Yeniden açılış | 4,8 sn | 2,3 sn |

**Onay bekleyen kararlar:**
1. Tahmini menülerin canlı Supabase'e taşınması (`data-review/asama-7-2-7/`, taslak; çalıştırılmadı).
2. Örnek menülü 10 şube için gerçek menü temini (işletmeden teyit gerekir).
3. 7.2.3'ten beri biriken değişikliklerin yerel Git commit'i.
4. `.claude` altındaki skill/ajan dosyalarındaki eski sayılar (köprü bu klasöre yazamıyor).

**Gerçek telefon testi gerektirenler:** tam ekran kabuk ve durum çubuğu (M01); iPhone'da görsel menüsü (M11); yükleme halkası ve
geçişler (M12); hızlı kipte gerçek açılış süresi (M10); `NEYSEK_BASLAT.bat` → QR → Expo Go; giriş/kayıt ve favori kalıcılığı.

## Aşama 7.2.8 — GPS ve Bandırma mahalle seçimi altyapısı

**Durum:** tamamlandı, bilgisayara aktarıldı ve geri okunarak doğrulandı. Yedek: `Downloads\neysek-app-0.7\yedek-asama-7-2-8-oncesi\`.

**Yapılanlar:** `/api/areas` (6 alan: Liman AVM, Haydar Çavuş, Hacı Yusuf, Paşakent, Paşakonak, Paşamescit), saf konum kitaplığı
(`src/lib/geo.ts`), konum soyutlaması ve Expo köprüsü, konum ekranında aranabilir mahalle listesi, GPS sonucunda "… yakını" etiketi,
Bandırma dışı / düşük doğruluk / izin reddi için ayrı ve anlaşılır mesajlar.

**Değiştirilen dosyalar:** `src/lib/geo.ts`, `src/features/location/{position.ts,locationStore.ts,LocationLayer.tsx}`,
`src/data/providers/api.ts`, `server/src/providers/verified.ts`, `server/src/app.ts`, `mobil-onizleme/{App.js,package.json,
package-lock.json,sdk-surumleri.json,baslat.mjs}`, testler (`tests/konum.test.ts`, `tests/fixtures/konum-test.json`,
`server/tests/areas.test.ts`, `server/tests/estimated.test.ts`, `e2e/mobil-revizyon.spec.ts`), belgeler.

**Test sonuçları:** birim 152/152 · sunucu 95/95 · tarayıcı tam tur 150 geçti / 2 başarısız / 24 atlandı → başarısız olan konum testi
ikiye bölündü (tarayıcı son konumu 10 dk önbellekte tuttuğu için aynı sayfada ikinci konum okunmuyordu; uygulama hatası değil), yeniden
çalıştırmada 6/6 geçti · tip denetimi temiz · Expo paketlemesi `expo-location` ile derlendi · expo-doctor 18/20 (kalan 2 denetim ağ
erişimi gerektiriyor, bu ortamda çalışmadı).

**Çözülen hatalar:** kök `tsc` programına sunucu dosyası çeken test içe aktarımı (TS5097) → katalog testleri `server/tests` altına taşındı.

**Onay bekleyen kararlar:** Bandırma'nın tam idari mahalle listesi ve sınırları için veri kaynağı (izinli/ücretsiz kaynak seçimi).

**Gerçek telefon testi gerektirenler:** Expo Go'da konum izni penceresi, köprüden konumun sayfaya ulaşması, izin reddi akışı,
yeni paket nedeniyle `NEYSEK_BASLAT.bat`'ın ilk çalıştırmada `expo-location` kurması.

## Aşama 7.3 — Kural tabanlı Yemek Asistanı (M08, M09)

**Durum:** tamamlandı, bilgisayara aktarıldı ve geri okunarak doğrulandı. Yedek: `Downloads\neysek-app-0.7\yedek-asama-7-3-oncesi\`.
**Otonom çalışma burada durdu; 8. aşamaya geçilmedi.**

**Önemli not:** M08 ve M09'un kullanıcıdaki tam metni bu oturuma ulaşmadı. Kapsam, otonom talimattaki tanıma göre uygulandı:
"uygulama verilerini anlayan, bağlama uygun ve çeşitli cevaplar üreten kural tabanlı asistan". Maddelerin asıl metniyle karşılaştırma
kullanıcı tarafından yapılmalı.

**Yapılanlar:** konu anlama (bütçe durumu, bugünkü harcamalar, öğün planı, selam, yardım, teşekkür); bilgi sorularına kullanıcının
kendi rakamlarıyla yanıt; adı geçen işletmeye göre öneri ("Burger King'de ne var?"); tahmini fiyat katmanını tanıma ve etiketleme;
öğün/işletme bağlamına göre değişen ifade kalıpları; konuşma ilerledikçe dönen seçenekler; isteğe göre değişen devam önerileri.

**Değiştirilen dosyalar:** `server/src/assistant/dialog.ts` (yeni), `server/src/assistant/engine.ts`, `server/src/assistant/index.ts`,
`server/tests/assistant-dialog.test.ts` (yeni), belgeler.

**Test sonuçları:** sunucu 103/103 (8 yeni asistan testi) · birim 152/152 · tarayıcı tam tur 154 geçti / 26 atlandı / 0 başarısız ·
tip denetimi temiz.

**Çözülen hatalar:** bütçe bittiğinde tutarsız girdiyle kart üretilebiliyordu → bütçe ≤ 0 iken kart üretilmez; ilk çeşitlilik
yöntemi seçenekleri değiştirmiyordu (aynı işletmenin ürünleri art arda geliyordu) → işletme içi döndürmeye çevrildi.

**Onay bekleyen kararlar:** M08/M09 metninin doğrulanması; aynı geliştirmenin sunum modundaki yerel asistana taşınıp taşınmayacağı.

**Gerçek telefon testi gerektirenler:** asistan ekranında yeni yanıtların ve devam önerilerinin görünümü (klavye açıkken dahil).

## Genel özet (8 Aralık 2026)

- Tamamlanan aşamalar: 7.2.7, 7.2.8, 7.3. Her aşama öncesinde ayrı yedek alındı (`yedek-asama-7-2-7-oncesi`, `yedek-asama-7-2-8-oncesi`,
  `yedek-asama-7-3-oncesi`); bir aşamayı geri almak için ilgili ZIP proje klasörüne açılır.
- Canlı Supabase'e yazılmadı, gerçek kullanıcı verisine dokunulmadı, ücretli servis ya da yapay zekâ servisi eklenmedi, GitHub'a
  yükleme yapılmadı, marka kimliği ve karşılama ekranı değişmedi. Önizleme projesine eklenen tek paket: `expo-location` (ücretsiz).
- Hiçbir şey gerçek telefonda ya da Windows'ta çalıştırılarak doğrulanamadı; yukarıdaki "gerçek telefon testi gerektirenler" listeleri
  kullanıcının ilk açılışta bakması gerekenlerdir.

## Paket 1 kapanış denetimi (8 Aralık 2026)

**Durum:** tamamlandı; **bilgisayara aktarıldı ve geri okunarak doğrulandı** (8 Aralık 2026, "Son mobil revizyonlar" turunda).
İlk denemede proje klasörü eski yerinde (`Downloads\neysek-app-0.7\neysek-app-0.7`) bulunamamıştı; klasörün `Desktop\neysek-app-0.7`
konumuna taşındığı görüldü, içeriğin 7.3 sonundaki hâlle bayt bayt aynı olduğu doğrulandı ve dosyalar oraya yazıldı.
Yedek: `Downloads\neysek-app-0.7\yedek-kapanis-1-oncesi\`. (Geçici `kapanis-1-bekleyen` klasöründeki ZIP'ler artık gereksizdir; silinebilir.)

| Konu | Sonuç |
|---|---|
| M04 doğrudan tutar girişi | Mevcuttu (tutar alanına dokununca seçilir, yazılır, odak çıkınca uygulanır); tarayıcı testiyle doğrulandı. Değişiklik gerekmedi. |
| M08 uygulama verileri | Eklendi: planlanan yemekler (istemci → sunucu), önceki mesajın konusu. Zaten vardı: günlük/haftalık bütçe, harcamalar, öğün tutarları, katalog, tercihler. |
| M08 alerjen | Tercih/ifade yokken alerjen notu kaldırıldı; varken not sürer, "güvenli" denmez. |
| M08 gerçek / tahmini / örnek | Kart, gerekçe, yanıt ve notta ayrım; sıra doğrulanmış → marka → örnek. |
| M08 kart içeriği | Görsel, restoran adı, fiyat ve "Planıma ekle" tarayıcıda doğrulandı (3 kart, 3 görsel, 3 düğme). |
| M09 arayüz | Kısa başlıklar, taşma yok (320/360/390/430), yatay kaydırma, "Yeni sohbet" 44 px. Klavye davranışı yalnız benzetimle. |
| Konum | Resmî 55 mahalle + Liman AVM; izin isteğe bağlı; GPS 3 ondalığa yuvarlanır; merkezsiz mahallede mesafe iddiası yok. |

**Değiştirilen dosyalar:** `server/data/bandirma-mahalleler.json` (yeni), `server/src/providers/verified.ts`, `server/src/assistant/{engine,dialog,index}.ts`,
`src/lib/geo.ts`, `src/features/location/{LocationLayer.tsx,locationStore.ts}`, `src/features/assistant/remote.ts`, `src/screens/Assistant.tsx`,
`src/styles/theme.css`, testler (`server/tests/areas.test.ts`, `server/tests/assistant-dialog.test.ts`, `e2e/mobil-revizyon.spec.ts`), belgeler.

**Test sonuçları:** sunucu 108/108 · birim 152/152 · tarayıcı tam tur 154 geçti / 26 atlandı / 0 başarısız; ardından eklenen 2 yeni test
(4 çalıştırma) ayrıca geçti · tip denetimi, sunum derlemesi, gizli bilgi ve demo veri taramaları, sunum fikstürü ve örnek puan denetimi temiz.

**Atlanan 26 test:** tamamı bilinçli koşullu atlama (ayrıntı `PROJE_DURUMU.md`): 16 normal-moda özgü testin sunum eşleri, 2 sunumda ağ hatası
testi, 4 mobilde fare sürükleme testi, 2 masaüstünde "mobilde yeterli" testi, 2 masaüstünde çentik testi. Başarısızlık gizleyen atlama yok.

**Çözülen hata:** asistanın "yapay zekâ kapalı; yalnız doğrulanmış menülerden" bildirimi artık yanlıştı → ifade güncellendi (mevcut test korunarak).

**Onay bekleyen kararlar:** mahalle listesinin resmî envanterle doğrudan teyidi; tahmini menülerin canlı Supabase'e taşınması (yapılmadı);
Git commit'i.

**Gerçek telefon testi gerektirenler:** asistan kartlarının ve klavyenin telefondaki görünümü; 56 satırlık mahalle listesinde kaydırma;
önceki listelerdeki maddeler.



## Son mobil revizyonlar — M14 ve M15 (8 Aralık 2026)

**Durum:** tamamlandı, bilgisayara aktarıldı ve geri okunarak doğrulandı. Proje klasörü: `Desktop\neysek-app-0.7`.
Yedek: `Downloads\neysek-app-0.7\yedek-m14-m15-oncesi\`. Canlı Supabase'e yazılmadı. 8. aşamaya geçilmedi.

### M14 — Geri navigasyon ve ekran kilitlenmesi

**Temel neden (tarayıcıda yeniden üretildi):** kayıt ekranındaki yasal metin penceresi, kayıt ekranının (`.auth--v2`) doğrudan
çocuğu olarak çiziliyordu. `theme.css` içindeki `.auth--v2 > :not(.auth__corner) { position: relative }` kuralı pencere katmanının
`position: fixed` değerini eziyordu. Sonuç: pencere ekrana sabitlenmek yerine sayfa akışına düşüyor (ölçüm: 3773 px yüksekliğinde,
üstü 0 px), "Kapat" düğmesi ekranın en üstünde durum çubuğunun/çentiğin altında kalıyor, pencere açıkken sayfa kaydırması da
kilitli olduğu için ekrandan çıkılamıyordu. Mevcut testler düğmeyi DOM üzerinden tıkladığı için bunu yakalamamıştı.

**Düzeltmeler**
- `Sheet` artık açıldığı ekranın içine değil uygulama köküne (`.app`) çizilir (portal): hiçbir ekranın stili pencereyi bozamaz.
- Yasal metinler tam ekran okuma penceresinde açılır; **sol üstte Geri tuşu** vardır, çentik boşluğu gözetilir, metin pencere içinde kayar.
  Kayıt formu kapanmadığı için ad, e-posta ve şifre alanları korunur (KVKK, Gizlilik Politikası, Kullanım Koşulları — üçü de).
- **Sistem geri hareketi** (Android geri tuşu, iOS kenardan kaydırma): açık her pencere geçmişe bir kayıt ekler; geri hareketi önce
  pencereyi kapatır, ekran değişmez. Pencere arayüzden kapatılırsa kayıt geri alınır. Geçmiş işlemleri tek sırada yürür; pencere
  açıkken yapılan ekran geçişi bekletilip doğru sırayla uygulanır (modal ↔ sayfa kilitlenmesi yok). (`src/state/router.ts`)
- Konum katmanı (Ana sayfa / Profil) ve konum izni penceresi de aynı mekanizmaya bağlandı.
- İlk kurulum: ilk adımdan (konum) Geri → **karşılama ekranı** (misafirde doğrudan, hesapta "Çıkış yapılsın mı?" onayıyla).
  Bütçe adımında sistem geri hareketi konum adımına döner. "Cihazdaki veriler" karar ekranına da Geri tuşu eklendi.
- Expo kabuğu (`mobil-onizleme/App.js`): Android geri tuşu sayfanın bildirdiği geçmiş derinliğini de kullanır.
- Denetim: tüm alt ekranlarda sol üstte Geri tuşu var (arama, haftanın öğrenci dostu, favoriler/geçmiş, ayarlar, gizlilik, yasal metinler,
  restoran detayı, değerlendirme, hesap silme, giriş/kayıt/şifre, kurulum adımları). Beş ana ekranda Geri tuşu yok.

**Gerçek telefonda DOĞRULANMADI (bakılması gerekenler):** iPhone'da yasal metin penceresinin görünümü ve Geri tuşuna dokunma;
iOS kenardan kaydırma hareketinin pencereyi kapatması (WebView geçmiş animasyonu farklı görünebilir); Android geri tuşu.
`App.js` değiştiği için telefonda önizlemenin yeniden başlatılması gerekir (NEYSEK_DURDUR → NEYSEK_BASLAT).

### M15 — Konum sistemi

- **Liste doğrulandı:** 55 mahalle, Bandırma Belediyesi'nin resmî sitesindeki "Muhtarlarımız" sayfasıyla
  (`bandirma.bel.tr/gunluk-bilgi/muhtarlar`, 50 + 5 kayıt) tek tek karşılaştırıldı: **55/55 eşleşti.** Farklar yalnız yazımdaydı; görünen adlar
  belediyenin yazımına çevrildi (Çakıl, Çarık, Hıdır, Sahil Yenice, Yeni Mahalle, Yeni Yenice, Yeni Sığırcı, Eski/Yeni Ziraatlı,
  Yeşilçomlu — önceki "Yeşilçonlu" yazımı düzeltildi). İçişleri envanterindeki yazımlar eşleştirme için `aka` alanında durur.
  Sayfa otomatik özetleme aracıyla okundu; adları belediye sayfasından bir kez gözle teyit etmen iyi olur.
- **Kaldırılanlar:** "Liman AVM" (mahalle değil), "Kampüs çevresi", "Merkez", "Çarşı yolu", "Sahil yolu" ve "ya da genel bölge" bölümü.
  Liman AVM'deki işletmeler katalogda aynen durur; yalnız konum SEÇENEĞİ değildir.
- **Eski kayıtlar:** cihazda genel bölge / AVM / mahallesiz "mevcut konum" kaydı varsa geçersiz sayılır; ana sayfada
  "Konum seçenekleri güncellendi · mahalleni seç" satırı ve konum ekranında açıklama çıkar. Kayıt, yeni seçimle üzerine yazılır.
- **Liste:** 55 mahallenin tamamı, alfabetik (Türkçe sıralama), aramalı. İşletmesi olmayan mahalle de seçilir. Mahalle katalogu SÜZMEZ:
  hangi mahalle seçilirse seçilsin tüm aktif katalog görünür. Liste uygulamanın içinde de durur (sunum/çevrimdışı modda da aynıdır).
- **Mevcut konumumu kullan:** telefonun gerçek konumunu ister (tarayıcıda Geolocation, Expo kabuğunda yerel konum izni). Koordinat
  3 ondalığa (≈ 100 m) yuvarlanır; kesin koordinat hiçbir yerde saklanmaz; yaklaşık konum yalnız cihazda durur, hesaba yazılmaz.
  Bandırma dışı ya da çok düşük doğruluk kabul edilmez. **Hiçbir durumda mahalle tahmin edilip atanmaz** (eski "en yakın yere eşleme" kaldırıldı).
- **Konum → mahalle (tersine coğrafi kodlama):** altyapı hazır, **varsayılan KAPALI.** Sunucu ucu `POST /api/areas/locate`,
  modül `server/src/geocode.ts`. Açıkken: yaklaşık konum sunucu üzerinden OpenStreetMap Nominatim'e sorulur, dönen ad YALNIZ resmî
  listedeki bir mahalleyle birebir eşleşirse "Konumuna göre X Mahallesi içindesin. Doğru mu?" diye gösterilir; kullanıcı **onaylamadan**
  seçilmez. "Hayır" denirse konum da saklanmaz, liste sunulur. Eşleşme yoksa / servis yanıt vermezse: "mahallen otomatik belirlenemedi,
  listeden seç". Kapalıyken: konum alınır (gerçek mesafe sıralaması için), mahalleyi kullanıcı listeden seçer.
- **Neden kapalı bırakıldı (karar sende):** Nominatim ücretsizdir ama kullanım politikası
  (https://operations.osmfoundation.org/policies/nominatim/) şunları ister: en çok 1 istek/sn, uygulamayı tanıtan User-Agent, önbellek,
  atıf, hizmeti güncellemesiz kapatabilme; toplu/otomatik sorgu ve **kişisel veri gönderimi yasak**; düzenli uygulama trafiği yalnız
  "çok az kullanıcılı" uygulamalar için hoş görülür. Kod bu koşullara göre yazıldı (kimliksiz + yuvarlanmış koordinat, sunucu vekili,
  sıra + önbellek, kapatma anahtarı, atıf). Yine de bir dış servise konum gönderimi senin onayını gerektirir ve `server/.env`
  dosyana ben dokunmuyorum. **Açmak için** `server/.env` içine `GEOCODER=nominatim` yaz ve `OSM_USER_AGENT` satırını doldur
  (ör. `NEYSEK/0.7 (iletisim e-postan)`); kapatmak için satırı sil. Çok kullanıcılı yayında herkese açık sunucu yerine kendi
  Nominatim kurulumu ya da doğrulanmış mahalle sınırı verisi gerekir. Açılırsa Gizlilik Politikası / KVKK metnine bu aktarım eklenmelidir.
- **Mesafe / yürüme:** yürüme süresi hiçbir yerde hesaplanmaz; metinlerden "yürüme süresi" vaadi çıkarıldı. Kesin mesafe yalnız gerçek
  konum paylaşıldığında ("kuş uçuşu" notuyla) gösterilir; mahalle seçiminde sıralamanın kaba olduğu yazılır, mesafe yazılmaz.

**Gerçek servise karşı / gerçek telefonda DOĞRULANMADI:** Nominatim'e bu ortamdan erişilemedi; adres alanı eşleştirmesi servis
belgelerindeki yanıt biçimine göre yazıldı ve sahte yanıtlarla test edildi — gerçek Bandırma yanıtlarında mahalle adının hangi alanda
geldiği ilk açılışta kontrol edilmeli. Telefonun konum izni penceresi, GPS doğruluğu ve Expo kabuğundaki konum köprüsü gerçek cihazda denenmedi.

**Değişen testler (gereksinim değişti; gevşetme yok):** `Liman AVM` seçeneğini, genel bölgeleri ve "en yakın yere eşleme"yi doğrulayan
5 tarayıcı testi ve 3 sunucu testi yeni kurallara göre yeniden yazıldı; "konum adımında geri → giriş ekranı" beklentisi "→ karşılama"
oldu; yasal metin penceresindeki "Kapat" tıklaması "Geri" oldu. İki Linux referans görüntüsü incelenerek yenilendi
(ana sayfa · sunum-mobil: konum çipinin metni; asistan · sunum-masaüstü: eski referansta logo yüklenmemiş kalmıştı + M09 kısa başlıklar).

**Test sonuçları (bu ortamda, Linux + Chromium):** sunucu 116/116 · birim 152/152 · tarayıcı tam tur **188 geçti / 36 atlandı / 0 başarısız**
· tip denetimi, sunum derlemesi, gizli bilgi taraması (depo + sunum derlemesi), demo veri taraması, sunum fikstürü ve örnek puan denetimi temiz.
İlk tam turda 12 başarısızlık çıktı ve tek tek incelendi: 8'i yeni geçmiş mekanizmasındaki gerçek bir hataydı (bir pencere kapanırken
diğeri açılınca geçmiş bir kayıt kayıyor, kullanıcı önceki ekrana düşüyordu → geçmiş işlemleri sıraya alınarak düzeltildi), 2'si
"Kapat → Geri" beklenti değişikliği, 1'i masaüstü çerçevesine göre yanlış yazılmış yeni test ölçümü, 1'i referans görüntüsüydü.
**Atlanan 36 test (hepsi bilinçli koşullu atlama):** 20 = yalnız normal modda anlamlı 10 testin sunum eşleri (hesap ekranı, tahmini
menü, örnek puan, plan fiyatı, M09 ve 4 "gerçek konum → mahalle" testi; sunum çevrimdışıdır) · 4 = hesap ekranı gerektiren 2 M14 testinin
sunum eşleri · 2 = yalnız sunumda anlamlı konum testinin normal eşleri · 2 = ağ hatası testi sunumda · 4 = fareyle sürükleme testleri
mobilde · 2 = "pencere açıkken ekran değişirse" masaüstünde · 2 = çentik testi masaüstünde.
Not: masaüstü kenarındaki logonun yüklenme zamanına bağlı "asistan · sunum-masaüstü" görsel testi bir çalıştırmada başarısız, sonrakilerde başarılı oldu (dalgalı test).

## 7.3.2 — Son mobil arayüz revizyonları ve otomatik mahalle (8 Aralık 2026)

**Durum:** M17, M18, M19 ve telefon konum servisiyle mahalle tespiti tamamlandı; bilgisayara aktarıldı ve geri okunarak doğrulandı.
Yedek: `Downloads\neysek-app-0.7\yedek-asama-7-3-2-oncesi\`. Canlı Supabase'e yazılmadı, ücretli servis kullanılmadı, 8. aşamaya geçilmedi.
**M16.1 (17 ürünün eksik görselleri) BAŞLANMADI:** görev, araya giren iki yeni istekle kesildi; bu pakette "tamamlandı" sayılmamalıdır.

### M17 — Sabit Geri tuşu
- **Temel neden:** Geri tuşu restoran detayında kapak görselinin içine (`.detail__hero-bar`), diğer alt ekranlarda sayfa başlığının içine
  yerleştirilmişti; içerikle birlikte kayıp ekrandan çıkıyordu.
- **Düzeltme:** `BackFloat` bileşeni — `position: sticky`, yüksekliği 0 (yer kaplamaz, büyük sabit başlık oluşturmaz), dokunmaları geçirir;
  yalnız 44 px'lik tuş tıklanır. Sayfa başında eski yerinde ve eski görünümünde durur; içerik altına girince cam zemin + hafif gölge alır.
  Üst boşluk güvenli alanı (çentik/durum çubuğu) içerir. Uygulandığı yerler: restoran detayı (gerçek ve geliştirici modu), `TopBar`
  kullanan bütün alt ekranlar (arama, haftanın öğrenci dostu, favoriler/geçmiş, değerlendirmeler, gizlilik, hesap silme, yasal metinler),
  bütçe ve tercih ayarları, konum katmanı (55 mahallelik liste). Beş ana ekrana Geri tuşu eklenmedi.
- **Kapsam dışı bırakılan:** giriş/kayıt/şifre ekranı (`.auth--v2` taşma kuralı yapışkan konumu engelliyor; M14'te düzeltilen davranışı
  riske atmamak için değiştirilmedi). Kayıt ekranındaki yasal metin penceresinin başlığı zaten sabittir.
- **Dosyalar:** `src/components/common.tsx`, `src/features/venues/VenueDetail.tsx`, `src/screens/{Restaurant,Onboarding,Preferences}.tsx`,
  `src/features/location/LocationLayer.tsx`, `src/styles/theme.css`.

### M18 — Öğrenci dostu kartında "örnek kazanan"
- **Temel neden:** etiket satır içi (inline) bir öğeydi; dar alanda iki kelime ayrı satırlara bölünüyor, yuvarlak zemin satır sonunda kesiliyordu.
- **Düzeltme:** puan satırı esnek sarılan bir satır oldu; puan, açıklama ve etiket bölünmez parçalardır, etiket sığmazsa tamamı alt satıra
  iner, aralarında 6 px boşluk vardır. Uzun adlar 2 satırda kesilir ve görsel alanına taşmaz. Kartın rengi, görsel alanı ve düğmesi aynı.
- **Dosyalar:** `src/screens/Home.tsx` (bir `span`), `src/styles/theme.css`.

### M19 — "Temsili görsel" etiketi
- **Temel neden:** tek bir ortak bileşen (`FoodImage`) bütün temsili fotoğrafların üstüne görünür etiket basıyordu.
- **Düzeltme:** etiket görünmez oldu (ekran okuyucu metni ve `data-representative` işareti olarak kaldı; `isRepresentative` veri katmanı
  değişmedi). Görünür bilgilendirme: restoran detayında menü başlığının altında, Keşfet listesinin üstünde ve asistan notunda.
  Tahmini fiyat, örnek menü, marka menüsü, doğrulama tarihi ve örnek puan etiketleri aynen duruyor.
- **Ek düzeltme:** asistan notu, yerel model açıkken yanlışlıkla "mesajların Google'a gönderilir" diyecekti; yerel model için doğru metin eklendi.
- **Dosyalar:** `src/components/common.tsx`, `src/features/venues/{VenueDetail,RealVenues}.tsx`, `src/screens/Assistant.tsx`,
  `src/features/assistant/remote.ts`, `src/styles/theme.css`.

### Otomatik mahalle tespiti (telefonun kendi konum servisi) — açıldı
`mobil-onizleme/App.js`: `OS_GEOCODER = true`. Yalnız "Mevcut konumumu kullan" → açıklama → "İzin ver" akışında, `geo: true` işaretiyle çalışır.
Ön planda tek seferlik konum; ≈100 m'ye yuvarlanmış koordinat iPhone'da Apple'ın, Android'de Google'ın adres servisine sorulur; dönen
semt/ilçe adı cihazda 55 mahalleyle eşleştirilir; kullanıcı onaylamadan seçilmez; eşleşme yoksa liste sunulur. Kesin koordinat saklanmaz,
arka plan izni istenmez. Gizlilik Politikası ve KVKK Aydınlatma Metni güncellendi (`src/features/legal/texts.ts`, sürüm 2026-12-08.1;
`docs/` kopyaları yeniden üretildi). Nominatim kapalı.

### Gerçek cihazda DOĞRULANMAYANLAR
- iPhone/Android'de yapışkan Geri tuşunun kaydırma sırasındaki davranışı (iOS'ta esnek kaydırma, klavye açıkken) ve çentik hizası.
- Telefonun adres servisinin Bandırma'da mahalle adını hangi alanda ve hangi yazımla döndürdüğü (eşleşmezse liste çıkar; tahmin yapılmaz).
- Kabuk dosyası değiştiği için önizleme yeniden başlatılmalıdır (NEYSEK_DURDUR → NEYSEK_BASLAT).

### Test sonuçları (bu ortamda, Linux + Chromium)
Birim 156/156 · sunucu 126/126 · tarayıcı tam tur **202 geçti / 42 atlandı / 0 başarısız** · tip denetimi, sunum derlemesi, gizli bilgi
taraması (depo + sunum derlemesi), demo veri taraması ve görsel atama denetimi temiz. Yeni tarayıcı testleri: M17 (320/360/390/430 px'te
menünün başı, ortası, sonu; tuş yeri, boyutu, tıklanabilirliği; geri dönüşte liste konumu; çentik benzetimi; uzun alt ekranlar ve mahalle
listesi), M18 (gerçek kazanan / örnek kazanan / çok uzun ad / kazanan yok × 4 genişlik), M19 (yedi ekranda görünür etiket yok; bilgilendirme
ve şeffaflık rozetleri yerinde), konum (onaydan önce istek gitmez; "Şimdi değil"de konum istenmez; onayda tek istek). Atlanan 42 testin
tamamı bilinçli koşullu atlamadır (normal moda özgü testlerin sunum eşleri, sunuma özgü testin normal eşleri, yalnız masaüstü/mobil testleri).

## M16.1 — Eksik ürün görselleri (8 Aralık 2026)

- **Sonuç:** 17 üründen **11'i tamamlandı**, **6'sı tamamlanamadı** (yer tutucu sürüyor). Tam tablo: `docs/GORSEL_M16_1.md`.
- **Tamamlanan:** Affogato, Tırnak Pide, Yoğurt, Pirinç Pilavı, Bulgur Pilavı, Sarımsaklı Ekmek (yeni fotoğraflar); Combo, Şampiyon, Çocuk
  Menü (yeni "tabakta dilim pizza" fotoğrafı — bu menülerin ana ürünü parça pizza); Fenomen Menü (bütün pizza, mevcut fotoğraf);
  Doritoslu Tako Menü (çiğ köfte, mevcut fotoğraf; taco biçimli kare bulunamadı).
- **Tamamlanamayan:** Pilav Üstü Döner, Yayla Çorbası, Beyaz Çikolata (uygun, markasız fotoğraf bulunamadı); Matea, Fırsat Menü,
  Bi' Çift Tatlı Menü (içerik doğrulanamadı; tahminle fotoğraf konmadı). 17 dışında: Compana, Beyaz Sıcak Çikolata, Kazandibi.
- **Yöntem:** 26 Pexels adayı kullanıcı bilgisayarında indirildi (`NEYSEK_GORSEL_INDIR.bat`), gözle incelendi, 7'si seçildi, 720×540 WebP'ye
  işlendi. Görsel üretimi yapılmadı. Pexels arama sayfaları otomatik erişime kapalı olduğundan ikinci tur aranamadı.
- **Dosyalar:** `src/data/images/registry.ts`, `src/data/images/assignments.ts`, `src/presentation/gorselAtamalari.ts`, `tests/gorsel.test.ts`,
  `data-review/gorsel-kaynaklari.json`, `data-review/gorsel-odak.json`, 7 × `src/assets/food/library/temsili/*.webp`, 7 × `gorsel-ham/*.jpg`,
  `docs/GORSEL_M16_1.md`, `docs/GORSEL_KUTUPHANESI.md`.
- **Korunanlar:** mevcut atamaların hiçbiri değişmedi (yalnız boş kimlikler doldu); M17, M18, M19, otomatik mahalle tespiti, Ollama, fiyatlar,
  kart tasarımı aynı. Canlı Supabase'e yazılmadı; ücretli hizmet yok.
- **Testler (bu ortam):** birim 158/158 · sunucu 126/126 · tarayıcı 202 geçti / 42 atlandı / 0 başarısız · tip denetimi, sunum derlemesi,
  gizli bilgi ve demo taramaları temiz. Önizlemede (390 px + masaüstü) yeni görsellerin yüklendiği ölçüldü. Gerçek telefonda bakılmadı.
- 8. aşamaya geçilmedi.

## M16.1 — 2. tur: kullanıcının sağladığı görseller (8 Aralık 2026)

- **Girdi:** `NEYSEK_M16_1_Gorsel_Tamamlama.zip` (6 JPG, 1254×1254; README'ye göre ChatGPT ile üretilmiş temsili görseller).
- **Kullanılan 5 görsel:** Pilav Üstü Döner (Bursa Kebap Evi; menüde et ve tavuk döner ayrı, adsız döner et döner → görsel et döner),
  Yayla Çorbası (Mantı Keyfi), Beyaz Çikolata (Callia; katalogda "Hot Drinks" → sıcak beyaz çikolatalı içecek), Beyaz Sıcak Çikolata
  (Palas), Kazandibi (Mado, yalnız sunum).
- **Kullanılmayan:** Doritoslu Tako Menü görseli. Komagene'nin ürün tanımında katlanmış tako lavaşı, çiğ köfte, tako peyniri,
  Meksika fasulyesi, burger sos ve Doritos var; görsel marullu, domatesli rulo dürüm gösteriyor. Mevcut çiğ köfte görseli kaldı.
- **Kaynak kaydı:** `kaynak: "yapay-zeka"`, `aiGenerated: true`, özgün dosya SHA-256 özeti; Pexels alanı yok. Fotoğraf üstü etiket
  eklenmedi (M19); mevcut bilgilendirme aynen.
- **Görselsiz ürün:** doğrulanmış 4 → 2 (Compana, Matea) · tahmini 4 → 2 · sunum 5 → 2 (Fırsat Menü, Bi' Çift Tatlı Menü).
  Mevcut atamaların hiçbiri değişmedi.
- **Dosyalar:** `src/data/images/registry.ts`, `src/data/images/assignments.ts`, `src/presentation/gorselAtamalari.ts`,
  `tests/gorsel.test.ts`, `tests/real-catalog.test.ts`, `scripts/gorsel-indir.mjs`, `data-review/gorsel-kaynaklari.json`,
  `data-review/gorsel-odak.json`, 5 × WebP, 5 × ham JPG, belgeler.
- **Testler (bu ortam):** birim 160/160 · sunucu 126/126 · tarayıcı 202 geçti / 42 atlandı / 0 başarısız · tip denetimi, sunum derlemesi,
  gizli bilgi ve demo taramaları temiz · önizlemede (390 px + masaüstü, normal + sunum) görsellerin yüklendiği ölçüldü. Gerçek telefonda bakılmadı.
- Canlı Supabase'e yazılmadı; ücretli hizmet yok. 8. aşamaya geçilmedi.

## 7.3.3 — Son revizyon paketi M20–M25 (14 Aralık 2026)

Ayrıntılı rapor: `docs/REVIZYON_7_3_3.md`. Canlı Supabase'e yazılmadı; ücretli hizmet ve yeni yapay zekâ API'si yok; 8. aşamaya geçilmedi.

- **M20 ✅** Değerlendirme bölümü: kartlar arası 0–10 px → 18 px (tek akış), tek “Değerlendir” düğmesi, uzun yorum taşmaz.
- **M21 ✅** Fiyat yanındaki turuncu “Tahmini” kutucukları kaldırıldı; tahmini fiyat ≈ ile işaretli, her bölümde tek kısa açıklama.
- **M22 ✅** Menü başlığındaki kutucuk ve uzun açıklamalar kaldırıldı; “Marka menüsü” ve “Temsili menü” ayrı kısa satırlarla.
- **M23 ◐** Çiğ et izlenimi veren Tatlıses kapağı kaldırıldı. Çeşitlendirme YAPILAMADI: kütüphanede tek uygun çiğ köfte fotoğrafı var,
  yeni görsel bu ortamdan temin edilemedi. 9 Pexels adayı ve gereken görsellerin özellikleri hazır (`docs/GORSEL_M23.md`).
- **M24 ✅** Ollama modülü, kuyruk, yapılandırma, betikler, belgeler ve arayüz açıklaması kaldırıldı; asistan kural tabanlı çalışıyor.
  Bilgisayardaki 6 dosya köprü silemediği için içi boşaltıldı; `NEYSEK_TEMIZLIK_M24.bat` ile silinir.
- **M25 ✅** Matea, Compana, Fırsat Menü, Bi' Çift Tatlı Menü kod düzeyinde pasif (normal + sunum). Canlı SQL hazır ve yerelde sınandı,
  UYGULANMADI (`data-review/m25/canli-onay-bekleyen.sql`). Aktif katalogda görselsiz ürün kalmadı.
- **Yol haritası:** yeni karşılama ekranı ve bulut sunucu aşamaları iptal edildi (`docs/PROJE_DURUMU.md`).
- **Testler (bu ortam):** birim 163/163 · sunucu 122/122 · tarayıcı 233 geçti / 51 atlandı / 0 başarısız · tip denetimi, sunum derlemesi,
  gizli bilgi ve demo taramaları temiz. Windows betikleri ve gerçek telefon denenmedi.
- **Kullanıcıdan beklenen:** (1) `NEYSEK_TEMIZLIK_M24.bat`; (2) `NEYSEK_GORSEL_INDIR.bat` (çiğ köfte adayları) ve/veya dürüm, dürüm menü,
  şiş, tako görselleri; (3) canlı SQL için onay; (4) telefonda inceleme (önizlemeyi yeniden başlatarak).

### M25 — canlı pasifleştirme (14 Aralık 2026, kullanıcı onayıyla)

- Proje adıyla doğrulandı (NEYSEK); iki ürün kimlikleriyle doğrulandı; önceki durum `data-review/m25/canli-yedek-oncesi.json` dosyasına yedeklendi.
- Tek güncelleme: Matea (Callia Coffee) ve Compana (Palas Kahve) `is_available = false`. "Tam 2 satır" korumasıyla çalıştırıldı.
- Sonuç (`data-review/m25/canli-sonuc.json`): ürün satırı 279 = 279, fiyat kaydı 279 = 279, mevcut ürün 279 → 277, pasif ürün 0 → 2; diğer
  ürünlerin ve fiyat kayıtlarının parmak izi aynı. Silme yok; kullanıcı verisi, harcama, plan ve favori tablolarına dokunulmadı.
- Diğer Supabase projelerine dokunulmadı. Geri alma komutu SQL dosyasında ve yedek dosyasında.

### M23 — ikinci adım: kullanıcının görsel paketi (14 Aralık 2026) — TAMAMLANDI

- **Girdi:** `NEYSEK_M23_Cig_Kofte_Gorsel_Paketi.zip` — 6 yapay zekâ üretimi temsili görsel (ham JPG 1448×1086 + hazır WebP 720×540).
- **Kullanılan 4:** `cig-kofte-durum` (5 ürün), `cig-kofte-aile-tabagi` (3 ürün + Tatlıses kapağı), `cig-kofte-sis` (1), `doritoslu-tako` (1).
  4 porsiyon ürünü mevcut `kapak-cig-kofte` fotoğrafında kaldı.
- **Kullanılmayan 2:** üç dürümlü görsel (katalogda üç dürümlü ürün yok; 2 dürümlü menüye adet uyuşmazlığı nedeniyle konmadı) ve
  Doritoslu rulo dürüm (katalogda böyle ürün yok; tako ile karıştırılmadı). Ham dosyaları `gorsel-ham/` altında.
- **Tekrar:** 14 ürün → 1 görsel **→ 5 görsel**; en çok tekrar 14 → 5. Komagene 8 ürün / 5 görsel; Tatlıses 6 ürün / 3 görsel.
  Kalan tekrarlar aynı ürünün gramaj/çeşit seçenekleri ve dürüm ailesidir (ayrıntı `docs/GORSEL_M23.md`).
- WebP dosyaları yeniden sıkıştırılmadı. Kaynak kayıtları “yapay zekâ üretimi temsili görsel” olarak işlendi. Mevcut doğru görseller,
  M20–M25 revizyonları ve pasif ürünler korunuyor. Canlı Supabase'e yazılmadı.
- **Aktarım üstverisi:** bilgisayara yazılan görsellerin sonuna aktarım aracı 5,8 KB'lık C2PA parçası ekliyor (görüntü verisi aynı).
  Kayıpsız temizlik için `scripts/gorsel-ustveri-temizle.mjs` (`npm run gorsel:temizle`; `NEYSEK_TEMIZLIK_M24.bat` da çalıştırır) eklendi.
- **Testler (bu ortam):** birim 165/165 · sunucu 122/122 · tarayıcı 233 geçti / 51 atlandı / 0 başarısız · tip denetimi, sunum derlemesi, gizli bilgi ve demo
  taramaları temiz. Gerçek telefonda bakılmadı.

## M26 · Gerçek QR menü ve fiyat araştırması (14.12.2026)

- **Kapsam:** 20 aktif işletme, 529 aktif ürün. Pasif işletmeler ve M25'te pasifleştirilen 4 ürün yeniden eklenmedi.
- **Okunan kaynaklar:** palaskahve.com, calliacoffee.com/menu, albocafe.com (resmî menüler); tiklagelsin.com Bandırma Liman AVM şube sayfaları
  (Burger King, Arby's, Popeyes); Migros Yemek Bandırma şube sayfaları (Komagene Haydar Çavuş, Neya, Snack & Rice, Pasaport Pizza, Mado, Baydöner);
  terrapizza.com.tr (yalnız marka geneli). Toplam 1000 fiyatlı satır kaydedildi.
- **Aşılmayan engeller:** Yemeksepeti ve Getir otomatik erişimi reddetti; albocafe.com yemek sayfası bot doğrulaması istedi; komagene.com.tr şube/adres
  seçimi tamamlanmadan fiyat göstermedi. Hiçbiri zorlanmadı; elle kontrol kaynağı olarak not edildi.
- **Sonuç:** doğrulanmış 275 ürünün fiyatı güncel. Tahmini ürünlerde 90 kesin, 13 olası eşleşme; 151 ürün tahmini kalıyor (7 işletmede kaynak yok).
- **Yapılmayanlar:** fiyat güncellemesi, ürün ekleme/kaldırma, otomatik güncelleme sistemi, canlı veritabanı yazımı, uygulama/tasarım değişikliği. Ücretli hizmet kullanılmadı.
- **Sınır:** Köfte Sözlük, Gitmeden Bi Bak, Restoran Fiyatı, Google Haritalar fotoğrafları ve Instagram sistemli taranamadı. Platform fiyatları paket servis
  fiyatıdır; salon fiyatı olarak teyit edilmedi. Uygulama kodu değişmediği için test paketi bu aşamada yeniden çalıştırılmadı (yalnız gizli bilgi taraması yapıldı).
- **Dosyalar:** `docs/M26_GERCEK_FIYAT_RAPORU.md`, `data-review/m26/` (ISLETME_KAYNAKLARI.md, GERCEK_FIYATLAR.csv, FIYAT_KARSILASTIRMA.csv,
  DOGRULANAMAYAN_URUNLER.csv, YENI_URUN_ADAYLARI.csv, ham/, uret.mjs, uret-rapor.mjs).

## M26.1 · Gerçek fiyatların ve menülerin entegrasyonu (14.12.2026)

- **Yedek:** değişen 27 dosyanın önceki hâli `Downloads\neysek-app-0.7\yedek-m26-1\m26-1-oncesi.zip`; önceki fiyat dosyası ayrıca
  `data-review/m26-1/estimated-menus.m26-oncesi.json`.
- **Teyitler:** Mado (mado.com.tr şube listesi) ve Komagene (komagene.com.tr şube seçicisi) şubeleri resmî kaynakla eşleşti. Baydöner
  (site yalnız harita gösteriyor) ve Pasaport Pizza (site HTTP 500) teyit edilemedi → fiyatları kesin olarak uygulanmadı.
- **Uygulanan:** 68 mevcut ürün gerçek fiyata geçti (7 restoran içi, 61 paket servis); 28 yeni gerçek ürün (Neya, Snack & Rice);
  40 ürünün tahmini daha iyi kaynağa çekildi (tahmini kalır); 27 eski örnek ürün aktif listeden çıktı (dosyada duruyor).
- **Kod:** fiyat türü (`priceKind`) sunucu katmanı, katalog dönüşümü, arama, asistan, plan ve favorilerde taşınıyor; menü başlığı ve
  tek cümlelik açıklama türü söylüyor; Planım'da fiyatı değişen planlı ürün için tek satırlık bildirim eklendi (kayıt değişmez).
- **Yapılmayanlar:** canlı Supabase yazımı, otomatik fiyat çekimi, yeni yapay zekâ entegrasyonu, ücretli hizmet, sunum katmanı değişikliği,
  onaysız ürün pasifleştirme, yeni görsel dosyası.
- **Açık risk:** Tıkla Gelsin ve Migros Yemek fiyatlarının yeniden kullanımına dair açık izin doğrulanamadı (kullanım koşulları
  okunamadı). Yayın öncesi izin alınması önerildi.
- **Testler (bu ortam):** birim 167/167 · sunucu 123/123 · tarayıcı 241 geçti / 59 atlandı / 0 başarısız (300; yeni `e2e/m26-1.spec.ts` dâhil, referans görüntüler yeniden üretilmedi) · tip denetimi, sunum derlemesi, gizli bilgi ve demo taramaları, görsel atama denetimi temiz.
- **Sınır:** gerçek telefonda bakılmadı; platform fiyatları 14.12.2026 günü okundu ve kaynaklar tarih vermiyor.

## M26.2 kapanış + M27 Google Maps araştırması (15.12.2026)

- **Yedek:** `Downloads\neysek-app-0.7\yedek-m26-2\m26-2-oncesi.zip` (değişen dosyaların önceki hâli); sunum fikstürünün önceki hâli
  ayrıca `data-review/m26-2/menuler-ek.m26-2-oncesi.json`.
- **M26.2:** 530 ürün betikle denetlendi (sorun yok); üç tahmini menünün kaynak/belirsizlik notu veriye ve arayüze eklendi; sunum
  menüleri normal katmanla eşitlendi (255 ürün; dört işletmede eski örnek ürünler `replacedInSunum` alanında duruyor).
- **Platform koşulları:** Migros kullanım koşulları okundu — kopyalama/yayımlama ve otomatik ya da eşdeğer elle toplama yasak.
  Tıkla Gelsin'de genel koşul sayfası bulunamadı; üyelik metni fikri hakları saklı tutuyor. Sonuç yayın engeli olarak raporlandı.
  M26'daki sayfa içi toplama adımının bu koşullarla çeliştiği açıkça yazıldı. Fiyatlar talimat gereği geri alınmadı.
- **M27:** Google'ın üç resmî belgesi ve Demo Project koşulları okundu. Hesap/anahtar oluşturulmadı, faturalandırma açılmadı, ödeme
  bilgisi girilmedi. Place ID eşleştirmesi için 20 işletme bir kez arandı; puanlar ve yorumlar projeye yazılmadı.
- **Hazırlanan (kapalı):** `server/src/googlePlaces.ts`, `/api/google/status`, `/api/google/rating`, `src/features/google/GoogleRating.tsx`.
  **Etkin:** Place ID'li Google Maps bağlantısı (anahtarsız Maps URL), `SAMPLE_RATINGS` anahtarı (varsayılan açık).
- **Testler (bu ortam):** birim 167/167 · sunucu 129/129 (6 yeni M27 testi) · tarayıcı 249 geçti / 67 atlandı / 0 başarısız (316; yeni `e2e/m27.spec.ts` dâhil, referans görüntüler yeniden üretilmedi) · tip denetimi, sunum derlemesi, gizli bilgi ve demo taramaları, görsel atama denetimi temiz.
- **Sınır:** Demo Key ile `rating` alanının dönüp dönmediği denenmedi (anahtar yok). Gerçek telefonda bakılmadı. Kaynak siteler bugün
  yeniden okunmadı.

## 15.12.2026 — M28–M31
Ayrıntı: `docs/M28_M31_RAPORU.md`. Canlı Supabase'e yazılmadı, ücretli hizmet kullanılmadı, yeni API bağlanmadı.
Durdurulan/eksik: resmî alerjen kaynak taraması (yapılmadı), Planım kişisel sıralaması, asistan "neden uygun" açıklaması, gerçek cihaz denemesi.

## 15.12.2026 — M33
Ayrıntı ve ölçümler: `docs/M33_AKILLI_YUKLEME.md`. Canlı Supabase'e yazılmadı, ücretli hizmet kullanılmadı. Gerçek cihaz/ağ denemesi yapılmadı.

## 24.12.2026 — CRM müşteri kaydı entegrasyonu
Kullanıcı onayıyla canlıya tek migration uygulandı (`20261224001500_crm_customers.sql`: `is_crm`, `crm_app_customers`), bir CRM hesabına `crm` rolü atandı.
Tablo/RLS değişmedi, veri silinmedi. Yerel PostgreSQL testi (`supabase/tests/60_crm.sql`) ve gerçek test kaydıyla doğrulandı. CRM dosyası: `Desktop\NEYSEK_CRM_Supabase_Entegre.html`.

## 25.12.2026 — M34–M37
Ayrıntı: `docs/M34_M37_RAPORU.md`. Canlı Supabase'e dokunulmadı, ücretli hizmet kullanılmadı, yeni bağımlılık/görsel eklenmedi. Gerçek cihaz denemesi yapılmadı.
Çalışma sırasında gelen iki kullanıcı isteği uygulandı: yeni afişlerde yazı bloğu dalganın altında dikey ortalandı; alt menü sekme adı “Yemek AI” oldu.

## 25.12.2026 — M38 · Gerçek yapay zekâ asistanı
Ayrıntı: `docs/M38_YAPAY_ZEKA.md`. Kullanıcının açık isteğiyle eski "harici yapay zekâ bağlama" kuralı bu aşama için kalktı.
Kullanıcı API anahtarını kendisi oluşturup `server/.env` dosyasına yazdı; dosya okunmadı/değiştirilmedi, anahtar hiçbir yere yazılmadı.
Console'da kayıtlı ödeme yöntemi olmadığı kullanıcının ekran görüntüsüyle görüldü (otomatik yükleme yok). Kart eklenmedi, kredi satın alınmadı.
Canlı Supabase'e dokunulmadı. Gerçek Claude API çağrısı bu ortamdan YAPILMADI (yalnız sahte yanıtlarla test); bilgisayarda `NEYSEK_AI_KONTROL.bat` bekliyor.

## 25.12.2026 — M39–M42 · Mobil arayüz ve kullanıcı deneyimi revizyonları
Ayrıntı: `docs/M39_M42_RAPORU.md`. Değişiklik öncesi yedek: `Downloads\neysek-app-0.7\yedek-m39-m42\m39-m42-oncesi-kaynak.zip`.
Kullanılan proje skill'leri: `neysek-stage-workflow`, `neysek-design-system`, `neysek-ux-interactions`, `neysek-regression-test`
(kurallar okunup uygulandı; ayrı ajan çalıştırılmadı).

Çalıştırılan denetimler (bu ortamda, Linux + Chrome):
- `npm run typecheck` temiz · `npm test` 186/186 · `npm run test:server` 146/146 · `npm run check:secrets` temiz · `npm run build:sunum` temiz.
- Playwright tam koşu (son kod üzerinde): **335 geçti / 89 atlandı / 0 başarısız** (normal + sunum × mobil + masaüstü).
  Görsel referanslar değişmedi, yeni referans üretilmedi.
- İlk tam koşuda 34 başarısızlık çıktı; hepsi incelendi, iki nedeni vardı: (1) restoran detayındaki yeni "Planıma ekle" eylemi, sayfadaki
  ilk "planıma ekle" düğmesini arayan eski testlerin önüne geçti → o testlerin seçicisi menü satırına (`.mi2`) daraltıldı, sınadıkları
  davranış aynı; (2) yeni "Değerlendir" eylemi M20'nin "tek Değerlendir düğmesi" sayımına girdi → eylemin erişilebilir adı
  "Bu restoranı değerlendir" yapıldı, M20 testleri değişmeden geçiyor.
- Metni bilinçli değişen beklentiler güncellendi: izin kartı metni (`e2e/m38.spec.ts`), "Kaynak: Palas Kahve…" → "İşletme menüsü · fiyat
  tarihi 15.11.2026" (`e2e/mobil-revizyon.spec.ts`, `e2e/m26-1.spec.ts`, `e2e/revizyon-733.spec.ts`). Hiçbir test kaldırılmadı.
- 320 / 360 / 390 / 430 px: izin kartı, Keşfet, yemek detayı, restoran detayı ve kayıt ekranında yatay taşma yok (otomatik ölçüm + ekran görüntüsü).

Yapılmayanlar / doğrulanmayanlar:
- Gerçek telefonda (iOS/Android, Expo Go) hiçbir şey denenmedi: güvenli alanlar, mobil klavye, dokunmatik kaydırma, harita bağlantısı.
- Windows görsel referansları bu ortamda üretilemez (`npm run test:e2e:update` kullanıcı bilgisayarında).
- Gerçek Claude API çağrısı yapılmadı (M38'deki durum aynı).
- Asistandaki "İncele" ve arama sonuçları yemek detayına değil, eskisi gibi restoran menüsüne gider (bilinçli; raporda gerekçesi var).
- Restoran detayında "Bütçeme uygun" / "Menüyü keşfet" ile menüye kaydırınca eylem satırı sabit geri tuşunun altında kısmen görünür kalıyor (işlev etkilenmiyor).

## 25–26.12.2026 — M43–M45 · Son görsel revizyonlar
Ayrıntı: `docs/M43_M45_RAPORU.md`. Önce bilgisayardaki `src` dosya tarihleri son aktarımla karşılaştırıldı (kullanıcı tarafında değişiklik yok),
sonra yedek alındı: `Downloads\neysek-app-0.7\yedek-m43-m45\m43-m45-oncesi-kaynak.zip`.

Çalıştırılan denetimler (bu ortamda, Linux + Chrome):
- `npm run typecheck` temiz · `npm test` 189/189 · `npm run test:server` 146/146 · `npm run check:secrets` temiz · `npm run build:sunum` temiz.
- Playwright tam koşu (son kod üzerinde): **351 geçti / 93 atlandı / 0 başarısız**. Görsel referanslar değişmedi, yeni referans üretilmedi.
- Yerleşim taraması: 17 ekran × 320/360/390/430 px (normal) ve 320/390 px (sunum) — yatay taşma, kesilen metin ve kenara 5 px'ten yakın
  kutulu metin kalmadı (sunumdaki üst "Sunum Modu" şeridi dikeyde 1–2 px payla işaretlendi; yatayda 10 px, dokunulmadı).
- Mevcut hiçbir test değiştirilmedi ya da kaldırılmadı.

Veri:
- `server/data/verified-bandirma.json`: yalnız Komagene'nin `openingHours` alanı ve kaynak notu değişti. Buna bağlı üretilen dosyalar
  yeniden üretildi: `fixtures/sunum/katalog.json`, `supabase/seed/verified-bandirma.sql` (fark yalnız Komagene satırları).
  `supabase/seed/verified-bandirma.compact.sql` yeniden üretilmedi (üreten betik belirlenemedi; eski hâlinde).
- Canlı Supabase'e yazılmadı. Fiyat, menü, bütçe hesabı ve gezinme koduna dokunulmadı.

Yapılmayanlar / doğrulanmayanlar:
- Gerçek telefonda (iOS/Android, Expo Go) hiçbir şey denenmedi.
- Getir ve Yemeksepeti sayfaları bu ortamdan açılamadı; engel aşılmaya çalışılmadı, ilgili iki işletmenin saati boş bırakıldı.
- Windows görsel referansları bu ortamda üretilemez.
- Yemek kartındaki "Bütçene uygun (tahmini)" etiketi 320 px'te üç satıra iniyor (kesilmiyor; metin kısaltılmadı).

## 26.12.2026 — Komagene saati (canlı), M46 Tavada Tavuk görselleri, M47 sade dil
- **Canlı Supabase (kullanıcı onayıyla, "yaz"):** NEYSEK projesinde SQL Editor üzerinden tek satır güncellendi — Komagene (Haydar Çavuş)
  `opening_hours` = "Her gün 09:00–02:00 (platform)". Önce salt okunur sorguyla değer okundu (boştu), güncelleme `returning` ile doğrulandı.
  Başka satıra dokunulmadı. Hesaptaki diğer projelere girilmedi.
- **M46** (`docs/GORSEL_M46.md`): markanın gerçek menü tarzı araştırıldı; 16 Pexels adayı kullanıcının bilgisayarında indirildi, gözle
  incelendi, 9'u eklendi. İşletmenin/platformların kendi fotoğrafları izinsiz olduğu için alınmadı. Atama dosyalarında yalnız dört
  Tavada Tavuk satırı değişti. Canlıda kapak anahtarı güncellemesi **onay bekliyor** (`supabase/fixes/m46_tavada_tavuk_kapak.sql`).
- **M47** (`docs/M47_SADE_DIL.md`): ekranlardan doğrulama/tarih ifadeleri kaldırıldı; ≈, P ve örnek puan notu duruyor.

Çalıştırılan denetimler (son kod üzerinde, Linux + Chrome):
- `npm run typecheck` temiz · `npm test` 189/189 · `npm run test:server` 146/146 · `npm run check:secrets` temiz · `npm run build:sunum` temiz.
- Playwright tam koşu: 357 geçti / 93 atlandı / **2 başarısız** → ikisi de "yemek asistanı" görsel referansı (normal-mobil, sunum-mobil).
  Fark incelendi: karşılama metnindeki "doğrulanmış menülerden" → "menülerden" değişikliği satır kaydırıyor; eski referans ayrıca M34'ten
  önceki alt menüyü ("Yemek Asistanı", yıldız ikonu) gösteriyordu ve eşik altında kaldığı için fark edilmemişti. Yalnız bu iki referans
  yenilendi; ardından görsel testlerin tamamı yeniden koşuldu: 12/12 geçti. Tam koşu referans yenilendikten sonra **tekrarlanmadı**.
- Metni bilinçli değişen beklentiler güncellendi (`e2e/m26-1`, `m27`, `mobil-revizyon`, `revizyon-733`, `m39-m42`, `m43-m45`,
  `server/tests/assistant.test.ts`, `tests/gorsel.test.ts`). Hiçbir test kaldırılmadı. Yeni: `e2e/m47.spec.ts`.

Yapılmayanlar / doğrulanmayanlar:
- Gerçek telefonda hiçbir şey denenmedi. Windows görsel referansları bu ortamda üretilemez.
- Tavada Tavuk'un Bandırma şubesine özgü çevrim içi menüsü bulunamadı; görsel türü markanın başka şubelerinin menülerine dayanıyor.
- Fotoğrafçı adları Pexels arama sayfasındaki dosya adlarından alındı; fotoğraf sayfalarından tek tek teyit edilmedi.
- Sunum örnek menüsündeki ürün adları değiştirilmedi (karar bekliyor).

## 26.12.2026 — M48 · içerik, alerjen ve kalori

- Önce: Tavada Tavuk kapak anahtarı kullanıcı onayıyla canlı Supabase'e yazıldı (`supabase/fixes/m46_tavada_tavuk_kapak.sql`; tek satır,
  `returning` ile doğrulandı). Başka canlı değişiklik yok.
- **M48** (`docs/M48_ICERIK_ALERJEN_KALORI.md`): kullanıcı seçimi "zincirler gerçek, yereller tahmini" ve "≈ işaretiyle, kısa".
  `src/data/nutrition/official.ts` (markaların kendi sitelerinden 36 ürün), `src/lib/nutrition.ts` (ada göre yaklaşık kalori, tipik içerik,
  olası alerjen), menü satırı ve yemek detayı gösterimi. Yedek: `Downloads\neysek-app-0.7\yedek-m48\`.

Çalıştırılan denetimler (Linux + Chrome):
- `npm run typecheck` temiz · `npm test` 200/200 · `npm run test:server` 146/146 · `npm run check:secrets` temiz · `npm run build:sunum` temiz.
- Playwright tam koşu: 375 geçti / 93 atlandı / 0 başarısız. Tam koşudan **sonra** iki küçük düzeltme yapıldı (alerjen satırındaki simge
  hizası; patates + içecek eklemesinin yalnız fast-food menülerine uygulanması). Bu düzeltmelerden sonra tam koşu tekrarlanmadı; yalnız
  `m48`, `m47`, `m39-m42`, `m43-m45`, `layout` ve `visual` dosyaları koşuldu: 78 geçti / 14 atlandı / 0 başarısız.
- 320 / 390 / 430 px: menü ve yemek detayında yatay taşma yok.
- Değişen beklenti: `e2e/m39-m42.spec.ts` yemek detayında artık "bilgi yok" metnini değil, yaklaşık/resmî bilgi biçimini ve "alerjen yok /
  içermez / güvenli" ifadelerinin bulunmadığını denetliyor. Hiçbir test kaldırılmadı.

Yapılmayanlar / doğrulanmayanlar:
- Gerçek telefonda denenmedi. Windows görsel referansları bu ortamda üretilemez.
- burgerking.com.tr tablo sayfası doğrudan açılamadı; değerler arama sonuçlarındaki sayfa içeriklerinden (resmî alan adı) alındı.
- Burger King, Popeyes ve Arby's için alerjen tablosu bulunamadı → alerjenler bu markalarda da "olası".
- Mado, Baydöner, Komagene, Tatlıses, Pasaport Pizza, Tavada Tavuk: resmî besin değeri bulunamadı → tahmin.
- Tahmini kalori aralıkları ölçüm değildir; bir diyetisyen ya da işletme tarafından gözden geçirilmedi.
- Asistan (Yemek AI) yanıtlarına kalori bilgisi eklenmedi; keşfet kartlarına da eklenmedi (yalnız menü satırı ve yemek detayı).

## 26.12.2026 — M49 · akıllı sepet ve yemek platformlarına yönlendirme (istekte "M46")

- Ayrıntı: `docs/M49_AKILLI_SEPET.md` (özellik, restoran ↔ platform tablosu, sınırlar) ve `docs/M49_TESLIMAT_YONETIMI.md` (veri yönetimi).
- Yedek: `Downloads\neysek-app-0.7\yedek-m49\m49-oncesi-11-dosya.zip`.
- Araştırma: M26 bağlantıları yeniden açıldı (Migros Yemek 6, Tıkla Gelsin 3); yeni bulunanlar Popeyes/Migros Yemek, Burger King ve
  Kurtuluş Pide/GetirYemek, Green Cafe/Yemeksepeti. Getir ve Yemeksepeti restoran sayfaları buradan açılamadı (erişim engeli; aşılmadı);
  bu üç kayıt platformun dizinlenen sayfa başlığına dayanıyor.

Çalıştırılan denetimler (son kod üzerinde, Linux + Chrome):
- `npm run typecheck` temiz · `npm test` 214/214 · `npm run test:server` 146/146 · `npm run check:secrets` temiz · `npm run build:sunum` temiz.
- Playwright tam koşu: **419 geçti / 101 atlandı / 0 başarısız** (yeni `e2e/m49.spec.ts`: 44 geçti / 8 atlandı).
- `npm run teslimat:kontrol`: veri hatası 0. `--ag` ile ağ denetimi bu ortamda anlamlı sonuç vermedi (dış ağ kapalı → 13 "doğrulanamadı");
  betiğin engeli "bozuk" saymadığı böylece görüldü. Gerçek ağ denetimi kullanıcının bilgisayarında çalıştırılmalı.
- Supabase taslağı yerel boş Postgres'te uygulandı; yetki denemeleri geçti (ziyaretçi/kullanıcı yazamaz, pasif ve bozuk kayıt görünmez,
  mükerrer eşleşme ve izinsiz alan adı reddedilir). `scripts/verify-migrations.sh --drafts` eski bir taslak yüzünden (Aşama 6,
  "student_friendly zaten var") bu taslağa gelmeden duruyor; taslak ayrı bir geçici kümede denendi. Eski taslağa dokunulmadı.
- 320 / 360 / 390 / 430 px: sepet, platform ve dönüş pencerelerinde taşma yok.

Geliştirme sırasında bulunup düzeltilenler:
- Ödenen tutar kutusu dar ekranda pencereden taşıyordu → ızgara sütunu düzeltildi.
- "Harcamaya ekle"ye çift dokunmada ikinci dokunuş alttaki ekrana düşüyordu → pencere kısa gecikmeyle kapanıyor; kayıt yine tek.
- "Planına eklendi" bildirimi sepetin alt düğmesini kapatıyordu → sepet pencereleri açıkken bildirim üstte gösteriliyor.

Yapılmayanlar / doğrulanmayanlar:
- Gerçek telefonda, Expo Go'da ve Windows EXE'de hiçbir şey denenmedi (dış bağlantının uygulamayı açması, geri dönüş algısı, panoya kopyalama).
- Gerçek sipariş ya da ödeme yapılmadı; platformların menü/fiyatları toplanmadı; canlı Supabase'e yazılmadı.
- Platform logoları eklenmedi (kullanım izni kayıtlı değil); uygulama derin bağlantısı ve sepet aktarımı yok (resmî destek bulunamadı).
- Windows görsel referansları bu ortamda üretilemez (ana sayfa ve Keşfet üst satırı değişti → `npm run test:e2e:update`).

## 26.12.2026 — M49.1 · canlı Supabase entegrasyonu ve teslimat sisteminin tamamlanması

- Ayrıntı ve önce/sonra kayıtları: `docs/M49_1_SUPABASE.md`. Yedek: `Downloads\neysek-app-0.7\yedek-m49-1\`.
- **Canlıya yazılanlar (kullanıcı onayıyla, yalnız NEYSEK projesi):** iki yeni tablo + 8 RLS kuralı + tetikleyiciler (tek işlem);
  5 platform ve 18 bağlantı. Mevcut tablolar, satırlar ve kurallar değişmedi (önce/sonra parmak izi aynı). Hesaptaki diğer projelere dokunulmadı.
- Canlıda yetki ve pasifleştirme denemeleri kendini geri alan tek blokta yapıldı; kalıcı deneme kaydı yok. Supabase paneli bu blok
  için "yıkıcı işlem olabilir" uyarısı gösterdi; blok her durumda geri alındığı için onaylanarak çalıştırıldı ve ardından içerik
  doğrulandı.
- Sunucu: `server/src/delivery.ts`, `GET /api/delivery`. İstemci: `src/features/cart/deliveryStore.ts`. Platform seçimi kompaktlaştı;
  bağlantısız restoranda platformların genel sayfaları sunuluyor.
- Yeniden araştırma: GetirYemek adresleri Uber Eats Trendyol Go'ya yönleniyor → iki bağlantı ve platform pasif. Doğrulanmış şube
  bağlantısı 11 → **10** işletme.

Çalıştırılan denetimler (son kod üzerinde, Linux + Chrome):
- `npm run typecheck` temiz · `npm test` 221/221 · `npm run test:server` 153/153 · `npm run check:secrets` temiz · `npm run build:sunum` temiz.
- Playwright tam koşu: **431 geçti / 113 atlandı / 0 başarısız**.
- `scripts/verify-migrations.sh` (yerel boş Postgres): yeni migration ve `supabase/tests/70_delivery.sql` dahil geçti.

Yapılmayanlar / doğrulanmayanlar:
- Gerçek NEYSEK sunucusunun canlı Supabase'ten okuması buradan çalıştırılamadı (sunucu ve `.env` kullanıcının bilgisayarında).
  Kullanıcı sunucuyu yeniden başlatıp `/api/delivery` yanıtında `"source":"supabase"` görmeli.
- Expo Go QR kodu buradan üretilemedi: kod, bilgisayarın yerel ağ adresini içerir ve `NEYSEK_BASLAT.bat` çalışırken geçerlidir.
- Gerçek telefonda hiçbir şey denenmedi. Yemeksepeti bölge sayfaları tarayıcıda erişim engeline takıldı (aşılmadı).
- M50'ye başlanmadı; referans GIF'ler 352×352 piksel olduğu için afişlerde kullanılacak şeffaf görsel katmanları gerekiyor.

## 26.12.2026 — M50 · animasyonlu ana sayfa afişleri

- Ayrıntı: `docs/M50_AFISLER.md`. Yedek: `Downloads\neysek-app-0.7\yedek-m50\` (değişen 13 dosyanın önceki hâli, iki zip).
- Ana sayfadaki dört eski afiş kaldırıldı; beş yeni afiş tek merkezi listeden (`src/screens/home/banners/banners.ts`).
  Görseller: kullanıcının sağladığı 17 şeffaf PNG → WebP (toplam ≈ 344 KB, `src/assets/banner/m50/`), kaynak kaydı
  `data-review/gorsel-kaynaklari.json`. Maskot ve tavuklu kâse değişmedi. Başlık, tutar ve düğmeler gerçek metin.
- Bütçe afişi tutarı bütçe sisteminden alır; bütçe tükenince yemek önermez. Bütçe hesapları değiştirilmedi.
- Eski afişlere bağlı testler kaldırılmadı; yeni afişlere uyarlandı (dosya adları belgede). Ana sayfa görsel referansı
  (Linux) fark incelendikten sonra yenilendi: fark yalnız afiş alanında ve afişin altındaki bölümlerin dikey konumunda.
- Canlı Supabase'e dokunulmadı. Ücretli servis kullanılmadı. Yeni bağımlılık yok. M51'e geçilmedi.

Çalıştırılan denetimler (son kod üzerinde, Linux + Chrome):
- `npm run typecheck` temiz · `npm test` 229/229 · `npm run test:server` 153/153 · `npm run check:secrets` temiz · `npm run build:sunum` temiz.
- Playwright tam koşu: 455 geçti / 117 atlandı / 4 başarısız — dördü de "ana sayfa üst bölüm" görsel karşılaştırması (afiş
  değiştiği için beklenen fark). Fark incelendi, referans yenilendi; ardından `e2e/visual.spec.ts` ve `e2e/m50.spec.ts` yeniden
  koşuldu ve geçti. Tam koşudan sonra yalnız bir hareket gecikmesi (plan afişi vurgu çizgisi 1,9 → 1,7 sn) değişti.

Yapılmayanlar / doğrulanmayanlar:
- Gerçek telefonda, Expo Go'da ve Windows uygulamasında denenmedi; 60 FPS ölçülmedi. Expo Go QR kodu buradan üretilemiyor
  (`NEYSEK_BASLAT.bat` kullanıcının bilgisayarında çalışırken geçerli).
- Windows görsel referansları yenilenmedi (`npm run test:e2e:update` bilgisayarda çalıştırılmalı).
- M49.1'den kalan canlı sunucu okuma denetimi yapılamadı: `http://127.0.0.1:8787` uygulama içi tarayıcıdan açılamadı
  (sunucu çalışmıyor olabilir ya da yerel adrese erişim yok).
- Afişteki tutar günlük kalan bütçedir; Keşfet'teki "Bütçeme uygun" süzgeci mevcut kuralla o anki öğünün payını kullanır,
  bu yüzden iki sayı farklı olabilir (kullanıcı kararı bekliyor).

## 26.12.2026 — M50 düzeltmesi (para animasyonu) ve M53 · mini sepet, kompakt bildirim, "P" harfinin kaldırılması

- **M50 düzeltmesi:** 4. afişte para "takılarak" düşüyordu. Neden: tek hız eğrisi her ara adıma ayrı uygulanıyordu; ayrıca
  3B dönüş ve kırpma kutusu vardı. Para artık düz bir çizgide tek eğriyle düşüyor (yalnız `translate3d`), ardından kısa bir
  yaylanma. Dönüş ve kırpma kaldırıldı.
- **M53:** ayrıntı `docs/M53_MINI_SEPET_VE_FIYAT.md`. Yedek: `Downloads\neysek-app-0.7\yedek-m53\`.
  Mini sepet çubuğu (M49 verisi), kompakt bildirim ("Sepeti gör" sepeti açar), "P" işareti ve tekrarlayan fiyat açıklamaları
  merkezi bileşenden kaldırıldı, yemek detayına fiyat bilgisi düğmesi eklendi.
- **Yemek uygulamaları (kullanıcı isteği):** sipariş penceresi her restoranda bütün aktif uygulamaları listeliyor (doğrulanmış
  sayfa → platformda ara → genel sayfalar). Yalnız `orderOptions` değişti; eşleşme verisi ve canlı kayıtlar aynı.
  GetirYemek pasif kaldı (adresleri Uber Eats Trendyol Go'ya yönleniyor; açmak canlı kayıt değişikliği ve onay ister).
- Eski davranışı bekleyen testler silinmedi, yeni davranışa göre yeniden yazıldı: `e2e/m26-1`, `e2e/m27`, `e2e/m47`, `e2e/m49`,
  `e2e/planim`, `tests/m49`.
- Canlı Supabase'e dokunulmadı; fiyatlar, bütçe hesapları, geçmiş harcamalar değişmedi. M54'e geçilmedi.

Çalıştırılan denetimler (son kod üzerinde, Linux + Chrome):
- `npm run typecheck` temiz · `npm test` 235/235 · `npm run test:server` 153/153 · `npm run check:secrets` temiz · `npm run build:sunum` temiz.
- Playwright tam koşu: 487 geçti / 123 atlandı / 2 başarısız. İkisi de `e2e/m27.spec.ts` (sunum) — menü başlığında eski
  "Paket servis fiyatları" metnini bekliyordu. Satır M53'e göre düzeltildi ve dosya yeniden koşuldu: 8 geçti / 8 atlandı.

Yapılmayanlar / doğrulanmayanlar:
- Gerçek telefon, Expo Go ve gerçek klavye denenmedi (klavye yerine yazı alanı odağı denendi). Expo Go QR kodu buradan üretilemiyor.
- Windows görsel referansları yenilenmedi.
- Canlı sunucu okuma denetimi (M49.1) yine yapılamadı: `127.0.0.1:8787` uygulama içi tarayıcıdan açılamadı.

## 26.12.2026 — M54 · Expo gerektirmeyen QR ile normal mod paylaşımı

- Ayrıntı ve güvenlik incelemesi: `docs/M54_PAYLASIM.md`. Yeni klasör `paylasim/`, iki BAT dosyası, `tests/m54.test.ts`.
  Uygulama kaynağı (`src/`), sunucu kodu (`server/`), `server/.env`, Expo önizlemesi ve EXE altyapısı değişmedi.
- İnternete hiçbir şey açılmadı: paylaşımı yalnız kullanıcı `NEYSEK_PAYLAS.bat` ile başlatır. Tünel istemcisi kullanıcı
  onayı olmadan indirilmez.
- Canlı Supabase'te yalnız SALT OKUNUR bir sorgu çalıştırıldı (RLS durumu ve kurallar): 25 tablonun tamamında RLS açık,
  kişisel tablolar yalnız sahibine açık. Hiçbir kayıt ya da yapı değişmedi.

Çalıştırılan denetimler (Linux): `npm run typecheck` temiz · `npm test` 242/242 · `npm run test:server` 153/153 ·
`npm run check:secrets` temiz · sahte tünel istemcisiyle uçtan uca paylaşım akışı (11/11 güvenlik denetimi) ve kapatma.
Playwright tam koşusu yeniden yapılmadı: uygulama kaynağı M53'ten beri değişmedi.

Doğrulanmayanlar: gerçek Cloudflare tüneli, Windows'ta BAT ve indirme adımı, gerçek telefon, kayıt/giriş, iki gerçek
hesapla veri yalıtımı, kapatma sonrası gerçek adresin erişilemezliği.

## 26.12.2026 — M55 · Bütçe ve öğün öneri algoritmasının düzeltilmesi

- **Kök neden (gerçek katalogla sayısal olarak üretildi):** 480 ₺'de fiyatı uyan 476 ürün vardı; eski "ana yemek" izin listesi bunları 105'e indiriyor, tercihlerde herhangi bir kaçınılan içerik olduğunda içerik denetimi (bütün ürünlerde içerik doğrulanmamış) 0'a düşürüyor, ekran ise bunu "480 ₺ altında ürün bulamadık" diye bütçe sorunu gibi yazıyordu.
- **Yapılan:** ürün türü sınıflandırması (`src/lib/dishKind.ts`; 148 → 179 ana yemek, içecek/tatlı/sos/yan ürün dışarıda), merkezi `recommend()` + huni + `blockedBy`, tek `allergenExclusion()` (ana sayfa + asistan), kahvaltıya özel kural (öğle = akşam aynı havuz), restoran/yemek grubu/fiyat dilimi çeşitlendirmesi, gerçek nedeni yazan boş durumlar (bütçe / kaçınılan içerik / kahvaltı / veri + Yeniden dene), afiş tutarının öneri sınırına bağlanması.
- **Korunan:** alerjen ve kaçınılan içerik kuralı aynı sıkılıkta (içeriği bilinmeyen ürün güvenli sayılmaz); fiyatlar, restoranlar, kullanıcı kayıtları, bütçe hesapları, tasarım; canlı Supabase'e yazılmadı.
- **Kontroller (26.12, sandbox):** tip denetimi temiz; birim 251/251 (9 yeni M55 testi); sunucu 153/153; gizli bilgi taraması temiz; sunum derlemesi temiz; Playwright tam koşu 505 geçti / 127 atlandı / 0 başarısız (5 yeni M55 senaryosu; `e2e/m50.spec.ts` afiş tutarı için uyarlandı, gevşetilmedi).
- **Doğrulanmadı:** gerçek telefonda görünüm; canlı sunucu kataloğuyla sayılar (tablo yerel doğrulanmış katalogdan); Windows görsel karşılaştırma görüntüleri.
- **Karar bekleyen:** kaçınılan içerik seçmiş kullanıcılara, adından çakışma görünmeyen yemeklerin "içerik doğrulanmadı" uyarısıyla gösterilip gösterilmeyeceği.

## 26.12.2026 — M55.1 + M56 · İçerik filtreleme, alerjen uyarıları, yemek kartları, dinamik mini sepet, plan–bütçe satırı

- **Alerjen tutarsızlığının nedeni:** küçük kart yalnız ürün adındaki sözcüklere, detay ise tipik içerik kurallarına ve resmî listeye bakıyordu. Tek kaynak: `src/lib/allergenCheck.ts` (kart, detay, öneri, asistan).
- **M55.1:** alerji (`prefs.avoid`, sıkı) ile damak zevki (`prefs.dislike`, yalnız sıralama) ayrıldı; mevcut tercihler kendiliğinden taşınmaz. "İçeriği doğrulanmış uygun bir yemek bulamadık." + isteğe bağlı "İçeriği doğrulanmamış yemekler" alanı. Katalog denetimi: 530 üründen 3'ünde resmî liste, 521'inde tipik içerik, 335'inde olası alerjen, 8'i tamamen belirsiz.
- **M56:** kişisel alerjen etiketleri (içerir / içerebilir / içeriği doğrula), yeni ortak yemek kartı, dinamik mini sepet (geniş / küçük / gizli), bütçe kartında "Planın bütçeni … aşıyor" / "Plan sonrası kalan …".
- **Korunan:** alerjen kuralı gevşetilmedi; fiyatlar, restoranlar, kullanıcı kayıtları, bütçe hesapları, M50 afişleri, M54 paylaşımı; sunucuya yeni aktarım yok; canlı Supabase'e yazılmadı.
- **Kontroller (26.12, sandbox):** tip denetimi temiz; birim 258/258 (7 yeni); sunucu 153/153; gizli bilgi taraması temiz; sunum derlemesi temiz; Playwright tam koşu 529 geçti / 131 atlandı / 0 başarısız (7 yeni M56 senaryosu, 320–430 px). `tests/m53.test.ts`, `tests/m55.test.ts`, `e2e/m55.spec.ts` istenen davranış değişikliğine göre uyarlandı.
- **Doğrulanmadı:** gerçek telefon (dokunmatik kaydırma hissi, klavye), Windows görsel karşılaştırma görüntüleri, projeksiyon modu (ayrı bir mod bulunamadı), güncel Expo Go QR'ı (bilgisayarda betik çalıştırılmadan üretilemez).
- **Kapsam dışı bırakılan:** Yemek Asistanı, Favoriler ve Haftanın lezzetleri satırları kendi düzenini korur (ortak alerjen kuralını kullanırlar, yeni kart düzenine taşınmadılar).

## 27.12.2026 — M57 + M57.1 · Öneri alanı, alerjen araştırması, afişte günlük bütçe

- **M57 (öneri alanı):** "İçeriği doğrulanmış uygun bir yemek bulamadık." kutusu, sayım cümlesi ve "Diğer yemekleri incele" düğmesi kaldırıldı. İçeriği doğrulanmamış ve bilinen/olası eşleşmesi olmayan yemekler "Bütçene uygun diğer yemekler" başlığı ve tek satır uyarıyla doğrudan gösterilir; her kartta "İçeriği doğrula".
- **M57 (araştırma):** 20 işletme / 530 ürün doğrulandı. Tek resmî Türkiye kaynağı Baydöner (alerjen sayfası, güncelleme 20.11.2026): 5 ürün doğrulandı → doğrulanmış 3'ten 8'e. Diğer işletmeler için resmî kaynak bulunamadı; başka ülke tabloları, platform metinleri ve benzer ürünler kullanılmadı. Çıktılar: `docs/alerjen-arastirma/`.
- **M57.1 (afiş):** hamburgerli afişin sol başlığı ve krem rozeti günlük bütçeyi gösterir; ikisi de 0'dan sayar, sayarken kayma yok; rakam–₺ arası ≈ 2 px; "Yemekleri gör" günlük sınırla listeler ve bakiye aşımını kartta belirtir.
- **Korunan:** alerjen kuralı gevşetilmedi (doğrulanmış ve olası eşleşmeler hiçbir alanda gösterilmez); fiyatlar; M55 havuzu; M56 kartları ve mini sepet; diğer ekranların öğün bütçesi; canlı Supabase'e yazılmadı; kullanıcı bilgisi aramalarda kullanılmadı.
- **Kontroller (27.12, sandbox):** tip denetimi temiz; birim 264/264 (6 yeni); sunucu 153/153; gizli bilgi taraması temiz; sunum derlemesi temiz; Playwright tam koşu 541 geçti / 139 atlandı / 4 başarısız (dördü de `e2e/m34-m37.spec.ts` afiş hedefi: eski `f=budget` beklentisi; yeni hedefe göre güncellendi ve dört projede yeniden çalıştırıldı, geçti).
- **Uyarlanan testler (istenen davranış değişikliği):** afiş tutarı ve hedefi (`m50`, `m34-m37`, `m55`), öneri alanı metinleri (`m55`, `m56`), resmî kaynak alan adı listesi (`m48`).
- **Doğrulanmadı:** gerçek telefon; Burger King ve Popeyes resmî sitelerine bu oturumda erişilemedi (sunucu hatası) — alerjen tablosu yayımlamadıkları bilgisi M48 okumasına ve aramalara dayanır; Mado menü PDF'i açılamadı.
- **Kapsam dışı:** Favoriler, Planım ve Akıllı Sepet satırlarına kişisel alerjen etiketi eklenmedi.

## 27.12.2026 — M57.2 · Alerjen sistemi kapanışı

- Favoriler, Planım ve Akıllı Sepet satırlarına kişisel alerjen uyarısı eklendi (tek bileşen `PersonalFlag`, tek kural `lib/allergenCheck`). Alerji yoksa uyarı yok; satır düzenleri değişmedi.
- Resmî listede yazmayan alerjen artık "eşleşme yok" sayılmaz: kaynak çapraz teması açıkça kapsamadıkça "İçeriği doğrula" ve ürün ayrı alanda. Kaynağın "eser miktar" dediği alerjen "içerebilir".
- Tercih değişince sepet, plan ve favoriler yeniden değerlendirilir; hiçbir ürün silinmez.
- Ana sayfadaki "Alerjen bilgileri eksik olabilir. İşletmeden doğrula." satırı kullanıcı isteğiyle kaldırıldı.
- **Kontroller (27.12, sandbox):** tip denetimi temiz; birim 266/266; sunucu 153/153; gizli bilgi taraması temiz; sunum derlemesi temiz; Playwright TAM koşu (M57.1 test düzeltmeleri dahil, baştan) 547 geçti / 141 atlandı / 0 başarısız.
- **Doğrulanmadı:** gerçek telefon. Canlı Supabase'e yazılmadı. M58'e geçilmedi.
