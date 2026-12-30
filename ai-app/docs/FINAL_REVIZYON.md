# NEYSEK · Final revizyon listesi

Bu liste final (görsel/tasarım) revizyonunda ele alınacak işleri toplar. Buradaki maddeler **henüz uygulanmadı**.

## 1. Yanlış yemek görselleri (27.11.2026 denetimi) — ✅ Aşama 7'de giderildi (28.11.2026)

> **Aşama 7 sonucu:** 279 gerçek ürünün 276'sı kendi türünü gösteren görselle eşleşiyor; 3 ürün (Affogato, Matea, Compana) bilerek
> ikonla bırakıldı. Yanlış eşleşme kalmadı; 22 şubenin hepsinin kapağı var ve iki şube aynı kapağı paylaşmıyor.
> Ayrıntı: `docs/GORSEL_KUTUPHANESI.md`. Otomatik denetim: `tests/gorsel.test.ts`. Aşağıdaki tablo tarihsel kayıttır.

Denetim: güncel fiyatlı 277 ürünün (Palas Kahve, Callia Coffee) her biri için uygulamanın seçtiği temsili görsel
(`src/data/images/registry.ts` → `resolveDishImage`) listelendi. Görsel kütüphanesinde 31 görsel var. Bu yüzden birçok ürün,
içeriğiyle uyuşmayan "en yakın" görsele düşüyor.

| Öncelik | Kullanılan görsel | Yanlış eşleşen ürünler | Sorun |
|---|---|---|---|
| **Yüksek** | Peynirli sandviç + çay (`kose-kahve__sandvic`) | Palas: Tereyağlı Kruvasan, Yağda Yumurta, Sucuklu Yumurta, Çıtır Tavuk, Karışık Kızartma Tabağı, Ekspres Kahvaltı, Serpme Kahvaltı (7) | Yumurta, kızartma, tavuk ve kahvaltılarda tost fotoğrafı gösteriliyor |
| **Yüksek** | Brownie (`kose-kahve__brownie`) | Callia: Tiramisu, Trattoria Tiramisu, San Sebastian, Lotus Cheesecake, Suffle, Berry/Cherry Dome, Lotus Cup, Dubai Cup, Mini Kruvasan Tabağı ×2 … (20); Palas: Çikolatalı Pasta, Mozaik Pasta, Dilim Kek (3) | Tüm tatlılar ve kruvasan tabağı brownie fotoğrafıyla |
| **Orta** | Filtre kahve (`kose-kahve__filtre`) | Palas: Türk Kahveleri (10), Kahvaltı Tabağı + Çay + Türk Kahvesi (1), Frappe (1); Callia: Türk kahvesi/menengiç (3) | Türk kahvesi filtre kahve fincanıyla gösteriliyor |
| **Orta** | Latte (`kose-kahve__latte`) | Callia: Matcha & Mate (5), milkshake (1); Palas: Filtre Kahveler (9: Ethiopia, Kenya…), Frappe (1) | Matcha, filtre kahve ve soğuk içecekler latte fotoğrafıyla |
| **Düşük** | — (görsel yok → ikon) | 145 ürün: bitki çayları, limonata/frozen, smoothie/milkshake, meşrubat, meyve suyu, bazı yiyecekler | Yanlış değil (ikon gösteriliyor) ama görsel eksik |

Doğru eşleşenler (değişmeyecek): Ayran, Patates Kızartması, Tost Tabağı (sandviç görseli kabul edilebilir).

**Önerilen düzeltme (finalde):**
1. Kısa vadede: yanlış eşleşen gruplarda görsel yerine kategori ikonu göster (yanlış fotoğraf göstermekten iyidir).
   Bu, `registry.ts` içindeki kategori/anahtar sözcük kurallarının daraltılmasıyla yapılır.
2. Görsel kütüphanesine eklenecek temsili görseller: Türk kahvesi, kruvasan, yumurta/menemen, kahvaltı tabağı, tiramisu/cheesecake,
   pasta dilimi, matcha, çay/bitki çayı, limonata, smoothie/milkshake, kızartma tabağı, çıtır tavuk.
3. Her görselin altında "Temsili görsel" etiketi korunur; işletmeye ait gerçek fotoğraf yalnız kullanım izni doğrulanırsa kullanılır.
4. Denetim betiği finalde tekrar çalıştırılır ve bu tablo güncellenir.

## 2. Diğer final maddeleri

- Asistan kartında ürün görseli de 1. maddedeki kurallarla gelir; ayrıca düzeltme gerekmez.
- (Önceki aşamalardan) Kapsamlı görsel revizyon ve son tasarım ayarları onayınızdan sonra yapılacak.

## 3. Manuel testte tespit edilenler (Aşama 6.1'de kaydedildi — henüz UYGULANMADI)

Bu bölümdeki maddeler kapsamlı tasarım revizyonunda ele alınacak. Aşama 6.1'de yalnız kayıt altına alındı.

### 3.1 Ana sayfa — Bugünün planı
- **Sorun:** Öğün sayısı arttığında kutucuklar sıkışıyor, fiyatlar birbirine giriyor.
- **Hedef:**
  - Kahvaltı, öğle ve akşam sabit görünür.
  - Ek öğünler ve rezerv, "+ X ek planı göster" butonuyla aşağı doğru açılır.
  - Kartlar küçülmez, fiyatlar çakışmaz.

### 3.2 Keşfet ekranı
- **Sorun:** "Tümü" filtresi sol kenara fazla yakın ve sıkışık.
- **Hedef:**
  - Aktif filtre koyu yeşil zemin ve beyaz yazıyla gösterilir.
  - Gereksiz tik simgesi kaldırılır.
  - Filtrelerin iç boşlukları ve kenar hizaları dengelenir.

### 3.3 Kayıt, giriş ve şifre yenileme ekranları
- **Sorun:** Formlar gereksiz uzun ve fazla boşluklu.
- **Hedef:**
  - Kompakt, profesyonel tasarım; orijinal NEYSEK logosu korunur.
  - Form alanları dengeli ve kompakt olur.
  - Kullanım Koşulları kabul kutucuğu kayıt ekranında kalır (şu an da orada).
  - KVKK Aydınlatma Metni kısa bir bilgilendirme ve tıklanabilir bağlantı olarak gösterilir.
  - Gerekli açık rızalar ayrı tutulur.
  - Belge bağlantıları uygulama içinde kaydırılabilir pencere açar. Şu an ayrı ekrana gidiyor; geri dönülünce ad ve e-posta korunuyor, şifre alanları ise güvenlik gereği boşalıyor. Pencereye geçince form hiç kaybolmaz.
  - Küçük ekranlarda erişilebilirlik korunur.

### 3.4 Başlangıçtaki gizlilik ekranı
- "Verilerin nasıl kullanılır?" ayrı bir başlangıç adımı olmaktan çıkarılır.
- Gerekli KVKK bilgilendirmesi kişisel veri toplanmadan önce, kayıt ekranında yapılır.
- Ayrıntılı belgeler Profil › Gizlilik ve Güvenlik bölümünde kalır.
- Not: Bugün aydınlatmanın "gösterildi" kaydı bu adımda tutuluyor. Adım kaldırılınca kayıt ekranına taşınmalı; kayıt anında oturum olmadığı için ilk girişte, kayıt ekranında gösterilen sürümle kaydedilmeli.

### 3.5 Genel ekran yerleşimi
- Telefon çentiğinin ve üst ekran efektlerinin arkasında kalan başlıklar düzeltilir.
- Yazıların kesilmesi, gereksiz dikey boşluklar, kart hizaları ve ekran taşmaları giderilir.

### 3.6 Görseller (Aşama 7) — ✅ tamamlandı (bkz. §1 ve `docs/GORSEL_KUTUPHANESI.md`)
- Önceki denetimde belirlenen eksikler tamamlanır:
  - 145 eksik ürün görseli
  - 47 yanlış ürün görseli
  - eksik restoran kapakları
- Güncel sayılar o aşamada yeniden ölçülür.
- Lisanssız görsel kullanılmaz. Temsili görseller gerçek restoran fotoğrafı gibi sunulmaz.

### 3.7 Yeni özellikler (ilgili aşamalarda; şimdilik bağımlılık ya da servis kurulmadı)
- Ana sayfanın üst kısmında akıllı restoran ve yemek arama çubuğu — ✅ Aşama 7.1'de eklendi (tasarım inceltmesi 7.2'de).
- Windows EXE ve Expo Go (QR) mobil uygulaması. *(Aralık 2026 kararı: PWA teslim hedefi değil — `docs/PROJE_DURUMU.md`.)*

> **Kapsam dışı (kullanıcı kararı, 28.11.2026):** 3D yemek görüntüleme, 360 derece görüntüleme, AR ve kamera ile yemek
> görüntüleme projeden tamamen çıkarıldı. Bunlar için model, kamera izni veya bağımlılık eklenmez.

## 4. Aşama 6.2'de tespit edilenler (henüz UYGULANMADI)

- **Statik web çıktısında görsel yolu** (`dist-share/web`, `dist-sunum/web`; PWA aşamasında düzeltilecek): stil dosyasından çözülen bazı görseller `assets/assets/…` yoluna istek atıyor (404). Tek dosyalık HTML'ler etkilenmiyor (görseller gömülü). Aşama 6.2'den önce de vardı.

## 5. Görsel kalabalık ve bilgi yoğunluğu (Aşama 6.3'te kaydedildi — henüz UYGULANMADI)

Karar: Uygulama genelinde gereksiz teknik açıklamalar, uzun kaynak metinleri ve tekrar eden bilgiler görsel kalabalık oluşturuyor. Final tasarım aşamasında:

- Teknik açıklamalar (doğrulama ayrıntıları, kaynak metinleri, yöntem açıklamaları) açılabilir "Ayrıntılar" bölümlerine taşınacak.
- Kullanıcı açısından önemli fiyat, ek ücret ve güvenlik (alerjen) uyarıları görünür kalacak.
- Gerekli kaynak ve lisans atıfları (OpenStreetMap, görsel lisansları, menü kaynakları) korunacak.
- Sentetik değerlendirmelerde uzun açıklamalar yerine kısa ve belirgin bir "Simülasyon verileri" etiketi kullanılacak.
- Gerçek puanlar ile simülasyon puanları hiçbir ekranda birleştirilmeyecek.
- Kayıt ekranı daha önce belirlenen kompakt tasarıma göre düzenlenecek (bkz. §3.3).
- Veri notu: Callia Coffee servis ücreti notunda (doğrulanmış veri ve canlı veritabanı) "bütçe önerileri en kötü durumda bir kez alınacağını varsayar" ifadesi geçiyor. Bu not yönetim panelinden "uygulanma birimi belirsiz; kesin toplam ya da garantili en kötü durum değildir" şeklinde güncellenecek. Arayüz metinleri Aşama 6.3'te düzeltildi.

## 6. Aşama 7.1'de tespit edilenler (henüz UYGULANMADI)

- **Keşfet'teki arama kutusu** yalnız o sekmedeki listede basit içerme araması yapar; ana sayfadaki akıllı arama ile birleştirilmesi (aynı motor, aynı ekran) 7.2 tasarım/navigasyon denetiminde değerlendirilecek.
- **Menü kapsamı** (7.2.4.2 notu: Kent arşivlendi; aktif 20 şubeden yalnız Palas ve Callia'da fiyatlı menü var)**:** 22 şubeden yalnız 4'ünde (Palas Kahve, Callia Coffee, Kent Lokantası ×2) menü var; diğer işletmeler ürün aramasında ve fiyat filtrelerinde görünmez ("Aşama 7.0.1 menü zenginleştirmesi" yapılmadı — bkz. Aşama 7.1 raporu).
- **Callia servis ücreti notu** (veri): eski "en kötü durum" ifadesi hâlâ veride; panelden güncellenecek (§5).
- **Vite üretim derlemesi** (`npm run build`) bu geliştirme ortamında çalıştırılamadı; tek dosyalık derlemeler (esbuild) ve tür denetimi geçti. Yerelde `npm run release:check` ile doğrulanmalı.

## 7. Aşama 7.0.1'de tespit edilenler (henüz UYGULANMADI)

- Tek fotoğraflı türlerde (künefe, tavuk sote, salep, Sprite) aynı ürün farklı şubelerde art arda gelince aynı görsel görünür; 7.2.5 görsel denetiminde alternatif eklenebilir.
- Sunum ek menülerindeki tahmini fiyatlar sunumda bütçe önerilerine girer (etiketli). Final sunumundan önce gerçek fiyat doğrulanırsa CSV ile panelden aktarılmalı; ek menü o şubede kendiliğinden devre dışı kalır.
- İlk 500 örnek değerlendirmenin 2'sinde aynı anlamlı iki cümle art arda geliyor (#258, #329); 500'ü yeniden üretmemek için dokunulmadı.
- Paylaşım paketi (`NEYSEK.html`) 70 yeni görselle ≈8,5 MB oldu; WhatsApp sınırının altında, ancak 7.2'de görsel tembel yükleme/ayrı dosya değerlendirilebilir.

## Aşama 7.2.5 kapanış notu (8 Aralık 2026)

- Ürün görselleri: 529 eşleşme gözle ve bağımsız denetimle incelendi; bilinen yanlış eşleşme kalmadı, uygun fotoğrafı olmayan 18 ürün yer tutuculu.
  Yeni stok fotoğraf temin edilemedi. Ayrıntı ve ihtiyaç listesi: `docs/GORSEL_DENETIM_7_2_5.md`.
- "Bugün ne yesek?" afişi kullanıcının referans tasarımıyla, Haftanın Öğrenci Dostu kartı B tasarımıyla yenilendi; giriş ekranı değişmedi.
- **9.2'ye devredenler:** yer tutuculu 18 ürün, tek fotoğraflı türlerdeki tekrarlar, zayıf eşleşmeler, düşük çözünürlüklü ilk 30 görsel ve
  7 şube kapağı, Tatlıses kapağı, afiş kâse görselinin yüksek çözünürlüklü özgün dosyası.
- Bilgisayarda yapılacak: `npm run test:e2e:update` (ana sayfa görsel temeli Windows için yenilenmeli).

## Aşama 7.2.7 notu (8 Aralık 2026)

- Normal modda tahmini fiyat katmanı ve örnek puanlar açıldı (etiketli; doğrulanmış veriden ayrı). 9.2'de bakılacaklar: "Tahmini" /
  "Örnek" etiketlerinin son görsel dili; örnek menülü 10 şube için gerçek menü temini (işletmeden teyit) ve örnek katmanın kaldırılması.
- Yükleme ekranı (logo + halka) bu aşamada tasarlandı; 9.2'de yalnız ince ayar gerekir.
- Açık kalanlar: bütçe ayarları / tercihler / değerlendirme formunda kaydedilmemiş değişiklik uyarısı; Keşfet metin süzgecinin ortak
  aramaya bağlanması; Windows görsel temellerinin yenilenmesi.
