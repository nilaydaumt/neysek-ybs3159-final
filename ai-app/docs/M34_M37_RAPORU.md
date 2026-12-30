# M34–M37 · Marka kimliği ve ana sayfa revizyonu (25 Aralık 2026)

Mevcut V1 uygulaması üzerinde yapıldı. Giriş ekranı, logo, bütçe hesapları, restoran verileri ve canlı Supabase veritabanı
**değiştirilmedi**; yeni bağımlılık, yeni görsel dosyası ve ücretli hizmet **yok**. Gerçek telefonda denenmedi (kullanıcı incelemesi bekleniyor).

## M34 — Yapay zekâ ikonu yerine maskot

| Yer | Önce | Sonra |
|---|---|---|
| Alt menü · 4. sekme | parıltı (sparkle) ikonu, hep turuncu | maskotun sadeleştirilmiş yüzü; pasifte tek renk (diğer sekmelerle aynı ton), etkinken renkli |
| Ana sayfa · asistan kartı | turuncu kutuda parıltı | mevcut maskot (durağan bekleme hâli, oranı korunur) |
| Ana sayfa · “Yemek Asistanı’na sor” düğmesi | sonda parıltı | sonda ok |
| Asistan · sohbet balonu başlığı | parıltı | maskot yüzü |
| Asistan · hazır soru kartları | “Bugün ne yesem?” ve yedek ikon parıltı | çatal-bıçak / mesaj ikonu |

- Ortak bileşen: `src/components/MascotIcon.tsx` (`tone="color" | "mono"`, gradyan/id yok → aynı ekranda birden çok kez çizilebilir, durağan).
- `Icon.tsx` içindeki `sparkle` çizimi tamamen kaldırıldı; kaynakta parıltı ikonu kalmadı. Yıldız (puan), kupa, kalp ve diğer işlevsel simgeler duruyor.
- Büyük maskotun çizimi ve renkleri aynı; yalnız `decorative` seçeneği eklendi (süsleme kullanımında ekran okuyucuya okunmaz, test kimliği taşımaz).
- 1\. afişteki turuncu vurgu çizgileri onaylı afişin parçasıdır; dokunulmadı.
- **25 Aralık, kullanıcı kararı:** alt menüdeki sekme adı “Yemek Asistanı” → **“Yemek AI”** (kısa ad dar ekranda tek satır). Yalnız sekme adı
  değişti; ekran başlığı ve diğer metinler “Yemek Asistanı” olarak kaldı. **Not:** asistan bu sürümde hâlâ kural tabanlıdır; “AI” adı
  M38 (gerçek yapay zekâ) bağlanana kadar yalnız bir addır.

## M35 — Bilgilendirme metinleri

Kaldırılan / sadeleşen:
- Ana sayfa altındaki “Veriler hakkında” açılır kutusu → yerine tek satırlık küçük bağlantı (“Fiyatlar ve puanlar hakkında”; sunumda
  “Sunum sürümü · puan ve yorumlar örnektir”).
- Keşfet altındaki tekrar eden bilgi kutusu ve Profil altındaki “Örnek verilerle hazırlanmış prototiptir.” kutusu (yalnız geliştirici test modunda kısa not kalır).
- Harcama geçmişi/Favoriler altındaki “Veriler yalnızca bu tarayıcıda saklanır; buluta kaydedilmez.” kutusu (hesaplı kullanıcı için yanlıştı).
- “Uygulama hakkında”: “Bu prototipte” başlığı → “Nasıl çalışır?”; “Supabase Auth”, “kurallara dayalı öneri motoru” gibi teknik ifadeler
  sadeleşti; artık doğru olmayan “Puan ve yorum henüz yoktur” cümlesi düzeltildi.
- Masaüstü yan panelindeki “Etkileşimli prototip” yazısı; asistanın “Bu prototipte sipariş… yok” yanıtı (“NEYSEK’te sipariş… yok”).

Taşınan: uzun açıklamalar **Profil → Gizlilik ve güvenlik → “Veriler hakkında”** bölümünde tek yerde (işletmeler, fiyat türleri, örnek puanlar,
alerjenler, görseller, harcamalar).

Korunan (bilinçli): fiyat yanındaki ≈ / P işaretleri ve tek satırlık fiyat notu, “Örnek” puan etiketi, işletme sayfasındaki tahmini menü
açıklaması, alerjen uyarıları, asistandaki “Alerjen bilgisini her zaman menüden kontrol et” notu, sunumdaki “Sunum Modu — Örnek Veriler” şeridi,
OpenStreetMap atfı, gizlilik ekranındaki “taslaklardır; hukuki inceleme gerektirir” cümlesi.

### KVKK metni
- Sürüm numarası başlıktan sayfanın **altına** taşındı (“Sürüm 2026-12-08.1 · Taslak”).
- **Taslak statüsü gizlenmedi:** üstte “Taslak metin” ibaresi ve metnin kendi “TASLAKTIR…” paragrafı duruyor. Hukuki metinlerin içeriği değiştirilmedi.
- Metinde **eksik / doğrulanmamış** bilgiler (uydurulmadı; metinde işaretli duruyor):
  1. Veri sorumlusunun adı/unvanı, açık adresi, iletişim e-postası (SYNTAX ekibi tüzel kişi değil; kim olacağı hukuken belirlenmeli).
  2. Yurt dışı aktarım (Supabase, Frankfurt) için KVKK m.9 uygun güvencesi: standart sözleşme ve Kurul bildirimi.
  3. Supabase yedeklerinde silinen verinin kalabileceği süre.
  4. KVKK m.11 başvuru adresi.
  5. Hukuki sebeplerin her faaliyet için hukukçu tarafından doğrulanması.
  6. **Yeni (24 Aralık CRM entegrasyonu):** metin “veriler üçüncü kişilerle paylaşılmaz” diyor; kullanıcıların görünen adı ve kayıt tarihi artık
     CRM’de yetkili hesapça okunabiliyor. CRM’i ekip dışından biri kullanacaksa bu, metne eklenmesi gereken bir paylaşımdır.
  7. Güncelliğini yitirmiş ayrıntılar: bölge örneği olarak “Kampüs çevresi” (artık mahalle seçiliyor), kullanım koşulları özetindeki “prototip”.
  Bu maddeler tamamlanıp bir hukukçuya gösterilmeden “taslak” ibaresi kaldırılmamalı.

## M36 — Ana sayfa afişleri

`src/screens/home/HeroCarousel.tsx` — dört afiş, hepsi 1. afişin kabuğunu kullanır (aynı genişlik, aynı oran, aynı dalgalı üst kenar ve turuncu çizgi).

| # | Başlık | Görsel | Hedef |
|---|---|---|---|
| 1 | Bugün ne yesek? | onaylı afiş, **aynen** | Keşfet |
| 2 | Bütçen belli, seçimin senin! | tabakta tavuk şiş + bütçe halkası + bozuk paralar (çizim) | Planım |
| 3 | Kararsız mısın? | mevcut maskot + konuşma balonu | Yemek Asistanı |
| 4 | Yeni lezzetler keşfet! | pizza, burger, waffle (üç ayrı tabak) | Keşfet › restoran listesi |

- Yeni görsel indirilmedi/üretilmedi: 2. ve 4. afiş kütüphanedeki mevcut temsili fotoğraflardan kurulan kompozisyonlardır; 1. afişin kâsesi tekrar kullanılmaz.
- Yeni afişlerde yazı bloğu, dalganın altında kalan yeşil alanın dikey ortasına oturur (üst dalgaya taşmaz).
- 3. afişte maskot biraz küçültülüp afişin dikey ortasına alındı (kullanıcı isteği, 25 Aralık · 2): şapka üst dalgaya değmiyor, üstte ve altta eşit boşluk var.
- Parmağıyla yatay kaydırma (yapışmalı), fareyle sürükleme (6 px eşiği; sürükleme tıklama sayılmaz), klavye (← → Home End, Enter), nokta göstergeler.
- Otomatik geçiş 6 sn; dokunma, sürükleme, tekerlek, tuş ya da göstergeye basınca **kalıcı** durur; sekme gizliyken ve afiş ekranda değilken bekler;
  “hareketi azalt” tercihinde hiç başlamaz; ekrandan çıkınca zamanlayıcı temizlenir.
- M33 ile uyum: ilk afişin görseli öncelikli (`fetchpriority=high`), ekran kapısı yalnız onu bekler; diğer görseller ekran açıldıktan sonra boşta,
  ortak ön yükleme kaydıyla hazırlanır (aynı adres ikinci kez indirilmez).

## M37 — Haftanın Öğrenci Dostu Lezzetleri

- Tek kazanan kartı → en fazla **5** restoranlık, yalnız elle kaydırılan alan. Kart dili aynı (koyu yeşil zemin, turuncu yay, sağda görsel, ok düğmesi);
  kartta sıra numarası, ad (2 satıra sarılır) ve öğrenci dostu puanı var. Kartın tamamı restoran detayını açar.
- **Algoritma değişmedi** (`lib/weekly.ts`): %40 fiyat-performans, %30 öğrenci dostu, %20 lezzet, %10 hizmet; Bayes ortalaması; en az 5 değerlendirme.
  Eklenen tek şey `weeklyTop`: sıralamadan **yalnız eşiği geçen** ilk 5 satır. Eşit puanda sıra: değerlendirme sayısı ↓, sonra şube kimliği ↑ (her zaman aynı sonuç).
- Sunucu (`/api/reviews/weekly`) artık `top` (gerçek) ve `sampleTop` (örnek) alanlarını da döndürür. Arşivli ya da katalogda olmayan şube girmez.
  Gerçek liste varsa örnek liste **boş** döner; ikisi tek listede birleşmez.
- “Örnek kazanan” kutucuğu kaldırıldı. Örnek veri kullanıldığında bölüm başlığında küçük bir ibare görünür: sunumda “Örnek veriler”, normal modda “Örnek puanlar”.
- Hiç sonuç yoksa boş durum kartı (“Bu hafta henüz sıralama yok”); fotoğraf gösterilmez, hiçbir restoran öne çıkarılmaz.

### Kullanıcının bilmesi gereken iki karar
1. **Dönem:** istek “geçerli haftanın değerlendirmeleri” diyordu; mevcut algoritma **tamamlanan son takvim haftasını** (pazartesi–pazar) kullanıyor.
   “Algoritmayı koru” talimatı nedeniyle dönem değiştirilmedi. İçinde bulunulan haftaya geçmek tek satırlık bir değişikliktir, ama hafta başında liste boş kalır.
2. **Normal modda gerçek değerlendirme yokken** boş durum yerine, daha önce (M07) onaylanan örnek puanlarla hesaplanan ilk 5 gösterilir ve “Örnek puanlar”
   ibaresiyle belirtilir. Şu an canlıda gerçek değerlendirme olmadığından, yalnız boş durum gösterilseydi telefonda bu bölüm hep boş görünürdü.
   Yalnız boş durum isteniyorsa sunucuda `SAMPLE_RATINGS=off` yeterlidir (kod değişmez).

## Değişen dosyalar

Yeni: `src/components/MascotIcon.tsx`, `src/screens/home/HeroCarousel.tsx`, `src/styles/anasayfa.css`, `tests/m34-m37.test.ts`, `e2e/m34-m37.spec.ts`, `docs/M34_M37_RAPORU.md`.

Değişen: `src/main.tsx`, `src/App.tsx`, `src/components/BottomNav.tsx`, `src/components/Icon.tsx`, `src/features/assistant/Mascot.tsx`,
`src/features/account/AuthShell.tsx`, `src/features/reviews/data.ts`, `src/lib/weekly.ts`, `src/lib/assistant.ts`, `src/presentation/localApi.ts`,
`src/screens/Home.tsx`, `src/screens/Assistant.tsx`, `src/screens/Account.tsx`, `src/screens/Profile.tsx`, `src/screens/Discover.tsx`,
`server/src/reviews.ts`, `server/tests/reviews.test.ts`, `tests/home.test.ts`, `tests/gorsel.test.ts`, `tests/sunum.test.ts`,
`e2e/mobil-revizyon.spec.ts`, `e2e/m33.spec.ts`, `e2e/support/app.ts`, görsel referanslar (yalnız ana sayfa; giriş ekranı ve asistan değişmedi),
`docs/PROJE_DURUMU.md`, `docs/OTONOM_CALISMA_RAPORU.md`.

Güncellenen mevcut testler (gevşetme değil, yeni davranışa uyarlama): tek “örnek kazanan” kartını sınayan iki tarayıcı testi beş kartlı alana göre yeniden yazıldı
(taşma, satır sayısı, eşit ölçü, gerçek/örnek ayrımı denetimleri duruyor ve genişledi); alt menü sekme adı; kaynak biçimine bağlı bir düzenli ifade.

## Test sonuçları (Linux, headless Chrome; gerçek cihaz değil)

| Denetim | Sonuç |
|---|---|
| Tip denetimi (`npm run typecheck`) | temiz |
| Birim testleri (`npm test`) | 184 / 184 (173 → 184; 10 yeni M34–M37 testi + 1 sunum testi) |
| Sunucu testleri (`npm run test:server`) | 130 / 130 (129 → 130) |
| Tarayıcı testleri (normal + sunum, mobil + masaüstü) | 301 geçti · 71 atlandı · 0 başarısız (önceki tur: 269 / 67 / 0) |
| Sunum derlemesi (`npm run build:sunum`) + gizli bilgi taraması | temiz |

- İlk tam turda yalnız 4 görsel karşılaştırma başarısız oldu (ana sayfa üst bölüm, dört proje). Fark incelendi: afişin kendisi **piksel piksel aynı**;
  değişen yerler afiş altındaki göstergeler (içerik ~26 px aşağı kaydı) ve alt menüdeki simge. Beklenen değişiklik olduğu için yalnız ana sayfa
  referansları yenilendi; **giriş ekranı ve asistan referansları değişmedi** (dosya özetleri aynı; asistandaki simge farkı eşiğin altında).
- 320 / 360 / 390 / 430 px: afişlerde eşit ölçü, yazı–görsel çakışması, başlık bölünmesi, sayfa yatay kayması; haftalık kartlarda taşma, satır sayısı,
  eşit yükseklik denetlendi (`e2e/m34-m37.spec.ts`, `e2e/mobil-revizyon.spec.ts`).
- Önce/sonra görüntüsü: `Downloads\neysek-app-0.7\yedek-m34-m37\NEYSEK_M34_M37_ONCE_SONRA.png`.

**Bilinen kararsız test (bu değişiklikten bağımsız):** “giriş ekranı” görsel karşılaştırması masaüstü projelerinde ara sıra (sonraki üç tekrarın birinde) başarısız oluyor.
Fark telefon çerçevesinin DIŞINDAKİ masaüstü yan panelinde: test ortamında yan paneldeki logo bazen yükleniyor, bazen yüklenmiyor (referans görüntü logosuz hâlle alınmış).
Onaylı giriş ekranının kendisi (telefon çerçevesinin içi) her çalıştırmada aynı. İki tam turda bu test geçti.

**Doğrulanmayanlar:** gerçek telefon (dokunma hissi, Expo Go kabuğu, güvenli alanlar), Windows'ta testler ve Windows görsel referansları
(`npm run test:e2e:update` ile bilgisayarda yenilenmeli), gerçek hesapla haftalık liste (canlıda gerçek değerlendirme yok).
