# NEYSEK · Proje durumu ve yol haritası

Son güncelleme: 25 Aralık 2026 (M34–M37: maskot simgesi, bilgi kutularının sadeleştirilmesi, ana sayfa afişleri, haftanın ilk 5'i — `docs/M34_M37_RAPORU.md`; mobil inceleme bekleniyor). Önceki: 14 Aralık 2026 (7.3.3 · M20–M25: değerlendirme bölümü düzeni, “Tahmini” / “Örnek menü” kutucuklarının kaldırılması, dört ürünün pasifleştirilmesi, Ollama'nın kaldırılması; M23 çiğ köfte görselleri kullanıcının görsel paketiyle tamamlandı: 14 ürün 1 → 5 farklı görsel; ayrıntı `docs/REVIZYON_7_3_3.md`, `docs/GORSEL_M23.md`). **8. aşamaya geçilmedi; gerçek telefon incelemesi bekleniyor.** Otonom çalışma günlüğü: `docs/OTONOM_CALISMA_RAPORU.md`.
Kalıcı kurallar `CLAUDE.md`, mimari ayrıntı `docs/MIMARI.md`, güvenlik `docs/GUVENLIK.md` dosyasındadır.
Bu belgeyle çelişen eski hedefler geçersizdir.

## 1. Güncel durum

| Aşama | Konu | Durum |
|---|---|---|
| 7.2.1 | Giriş ekranı (kullanıcının burger fotoğrafı, krem dalga, orijinal logo) | ✅ Onaylandı, dokunulmaz |
| 7.2.2 | Premium ana sayfa, ana sayfada anlık arama, kategoriler, kompakt bütçe kartı | ✅ Teslim edildi |
| 7.2.2.1 | "Bugün ne yesek?" afişi, üst boşluklar, ortak yatay kaydırma (`HScroll`), Yemek Asistanı yerleşim onarımı | ✅ Bilgisayara yazıldı ve doğrulandı (4 Ara) |
| 7.2.2.2 | Claude Code altyapısı (`CLAUDE.md`, 6 ajan, 8 skill), Playwright testleri (`e2e/`), yerel Git | ✅ Kuruldu (5 Ara): `.claude` 15/15 dosya doğrulandı, Playwright 1.63.0 + Chromium, tarayıcı testleri 30/30 (Windows), yerel Git ilk commit `cf93f85` (uzak depo yok). ⏳ Eksik: Claude Code CLI bilgisayarda yok → `frontend-design` eklentisi kurulmadı, ajan/skill tanınması Claude Code ile doğrulanmadı |
| 7.2.3 | Uygulama geneli tipografi ve görsel tutarlılık (mevcut fontlarla; ayrıntı `docs/MIMARI.md` §23) | ✅ Bilgisayara yazıldı (7 Ara). ⏳ Bilgisayarda yapılacak: asistan ekranı başlığı değiştiği için Windows görsel temelleri `npm run test:e2e:update` ile yenilenmeli; 7.2.3 Git commit'i |
| 7.2.4 | Diğer ekranların premium revizyonu: kategori kartları, giriş/kayıt/şifre sıfırlama, restoran kartları ve detayı, öğün planına ekleme penceresi, Keşfet, Profil, Yemek Asistanı (ayrıntı `docs/MIMARI.md` §24; görsel ön incelemesi `docs/GORSEL_ON_INCELEME_7_2_4.md`) | ✅ Bilgisayara yazıldı (7 Ara). ⏳ Bilgisayarda yapılacak: ana sayfa ve asistan görsel temelleri `npm run test:e2e:update` ile yenilenmeli (giriş ekranı temeli değişmedi); 7.2.3 + 7.2.4 Git commit'i |
| 7.2.4.1 | Planım: tek doğruluk kaynağı (`dayOverview`), yeni bütçe kartı, yemek kartlı öğünler, "Planına eklendi!" bildirimi, planlanan yemeği harcamaya dönüştürme, "Kalan bütçemi planla", öğün yönetimi, harcama geçmişi (ayrıntı `docs/MIMARI.md` §25) | ✅ Bilgisayara yazıldı (7 Ara). ⏳ Bilgisayarda: `npm run test:e2e` (görsel referanslar değişmedi) ve 7.2.3–7.2.4.1 Git commit'i |
| 7.2.4.2 | Katalog analizi; Kent Lokantası geri alınabilir arşiv (`server/src/catalogArchive.ts`, normal + sunum); menü/fiyat ve puan kaynakları araştırması; görsel yeniden denetimi (rapor `data-review/asama-7-2-4-2/RAPOR.md`) | ✅ Tamamlandı (8 Ara). Kent Lokantası (2 şube + marka) kullanıcı onayıyla canlı Supabase'de arşivlendi (silme yok); canlı katalog 20 marka / 20 şube / 277 ürün. Yeni doğrulanmış fiyat 0, gerçek harici puan 0 (ücretsiz/izinli kaynak yok). Öncü Döner incelendi, eklenmedi (fiyat kaynağı doğrulanamadı) |
| 7.2.5 | Yemek görselleri denetimi: 171 görsel ve 529 eşleşme gözle + bağımsız denetimle incelendi; sabit görsel ataması (her ekranda aynı görsel), aroma/renk uyumu, 15 yanlış/şüpheli eşleşmenin düzeltilmesi, yeni yer tutucu (rapor `docs/GORSEL_DENETIM_7_2_5.md`) | ✅ Tamamlandı (8 Ara). **Yeni stok fotoğraf temin edilemedi** (erişim yok); 18 ürün yer tutuculu. "Bugün ne yesek?" afişi kullanıcının referans tasarımına göre HTML/CSS ile yeniden kuruldu (kâse görseli referanstan ayrıldı: `src/assets/banner/afis-kase.webp`); Haftanın Öğrenci Dostu kartı B tasarımı (yay kesimli panel: kazanan varsa kapak, yoksa kupa çizimi). Giriş ekranı fotoğrafı artık yalnız giriş ekranında. ⏳ Bilgisayarda: ana sayfa görsel temelleri `npm run test:e2e:update` ile yenilenmeli (afiş değişti) |
| 7.2.6 | Navigasyon, favoriler ve etkileşimler: Favorilerim düzeltmesi (gerçek restoranlar + menü yemekleri, ayrı sekmeler, arşiv süzgeci, geri al), geri dönüşte kaydırma/sekme/filtre korunması, pencerelerin ekran değişince kapanması, arama filtrelerinin yeni çip tasarımı ve ortak yatay kaydırma (ayrıntı `docs/MIMARI.md` §27) | ✅ Bilgisayara yazıldı (8 Ara). ⏳ Bilgisayarda: `npm run test:e2e` ve 7.2.3–7.2.6 Git commit'i |
| 7.2.6.1 | Erken Expo Go telefon önizlemesi: ayrı `mobil-onizleme/` projesi (Expo + `react-native-webview`), normal sürümü aynı Wi-Fi üzerinden telefonda açar; tek komut `npm run mobil` (ayrıntı `docs/MIMARI.md` §28, `mobil-onizleme/README.md`). **9.1'in (kalıcı React Native sürümü) yerine geçmez.** | ✅ Altyapı bilgisayara yazıldı (8 Ara); Linux ortamında bağlantı, güvenlik ve Expo paketleme denetimleri geçti. ⏳ **Gerçek telefonda henüz hiçbir şey denenmedi** — kullanıcı `npm run mobil` ile QR'ı açıp inceleyecek. Kullanıcı telefonda inceleyip onaylamadan 7.2.7'ye geçilmez |
| 7.2.6.1-R1 | Telefon incelemesi revizyonu: M01 tam ekran kabuk + güvenli alanlar, M02 şifre alanı örnek metinleri, M03 gizlilik sayfasının başlangıç akışından çıkarılması (3 adım), M04 öğün bütçesinde otomatik dengeleme (tam TL), M05 afiş tipografisi (ayrıntı `docs/MIMARI.md` §29) | ✅ Bilgisayara yazıldı (8 Ara). ⏳ Telefonda yeniden inceleme bekliyor; Windows görsel temelleri `npm run test:e2e:update` ile yenilenmeli (afiş ve başlangıç adımları değişti) |
| 7.2.7 | İçerik zenginleştirme ve mobil performans: M03 gizlilik kaydı düzeltmesi, M04 dengeleme kuralları (Rezerv korunur, geri al), M06 normal modda tahmini fiyat katmanı (18 şube, 256 ürün), M07 örnek puanlar ve örnek kazanan, M10 katalog önbelleği + hızlı önizleme kipi, M11 görsel menüsü, M12 logolu yükleme ekranı, M13 `NEYSEK_BASLAT.bat` / `NEYSEK_DURDUR.bat` (ayrıntı `docs/MIMARI.md` §30) | ✅ Bilgisayara yazıldı (8 Ara). ⏳ Gerçek telefonda doğrulanacak: M01, M11, M12, hızlı kip. Canlı Supabase'e yazılmadı (tahmini katman dosyada). Windows görsel temelleri yenilenmeli |
| M16.1 | Eksik ürün görselleri, iki tur. 1. tur: 7 Pexels fotoğrafı, 11 ürün (Affogato, Tırnak Pide, Yoğurt, Pirinç/Bulgur Pilavı, Sarımsaklı Ekmek, Combo/Şampiyon/Çocuk/Fenomen Menü, Doritoslu Tako Menü). 2. tur: kullanıcının sağladığı 5 yapay zekâ üretimi temsili görsel (Pilav Üstü Döner, Yayla Çorbası, Beyaz Çikolata, Beyaz Sıcak Çikolata, Kazandibi); paketteki tako görseli ürünle uyuşmadığı için kullanılmadı. Görselsiz ürün: doğrulanmış 5 → 2, tahmini 15 → 2, sunum 13 → 2 | ◐ Bilgisayara yazıldı ve doğrulandı (8 Ara). **Açık:** Matea, Compana, Fırsat Menü, Bi' Çift Tatlı Menü (içerik doğrulanamadı). Ayrıntı `docs/GORSEL_M16_1.md` |
| 7.3.3 | Son revizyon paketi M20–M25: M20 değerlendirme/yorum kartları arası 18 px ve tek “Değerlendir” düğmesi; M21 fiyat yanındaki “Tahmini” kutucukları yerine ≈ işareti + tek kısa açıklama; M22 menü başlığında kutucuk ve uzun açıklama yerine kısa durum satırı (“Marka menüsü” / “Temsili menü”); M23 çiğ köfte görselleri; M24 Ollama'nın tamamen kaldırılması; M25 dört ürünün pasifleştirilmesi (ayrıntı `docs/REVIZYON_7_3_3.md`) | ✅ M20–M25'in tamamı bilgisayara yazıldı (14 Ara). M23: 14 çiğ köfte ürünü 1 → 5 farklı görsel, Tatlıses kapağı değişti (`docs/GORSEL_M23.md`). ⏳ Kullanıcı: `NEYSEK_TEMIZLIK_M24.bat` (boş kalan Ollama dosyalarını siler) · canlı SQL 14 Ara'da onayla uygulandı |

Canlı Supabase: migration 001–014 uygulandı. **Aktif katalog: 20 marka, 20 şube; uygulamada 275 doğrulanmış ürün görünür** (M25 ile Matea ve Compana pasif: kod düzeyinde süzülür ve canlı veritabanında da `is_available = false` — 14 Ara 2026'da kullanıcı onayıyla uygulandı; satırlar ve fiyat kayıtları silinmedi). 7.2.7'den beri normal modda ayrıca **254 tahmini fiyatlı ürün** (dosyada 256; M25 ile 2'si pasif) (18 şube; `server/data/estimated-menus.json`, veritabanında DEĞİL) gösterilir. Kent Lokantası'nın 2 şubesi ve
markası `archived` durumunda; satırları (2 ürün dahil; toplam 21 marka / 22 şube / 279 ürün satırı) silinmedi. Uygulama aynı şubeleri
`server/src/catalogArchive.ts` ile de süzer. Canlıya 7.2.4.2'deki bu tek durum değişikliği dışında yazılmadı.

## 2. Geçerli ürün kararları (Aralık 2026)

- **Teslim hedefleri:** Windows EXE + Expo Go'da QR kodla açılan mobil uygulama.
- **Kaldırılan hedefler:** PWA ve web paylaşım bağlantısı (önceki "WhatsApp ile paylaşılabilen PWA"). App Store / Google Play yok.
- **Yapay zekâ:** gerçek LLM/Gemini entegrasyonu iptal edildi. Yemek Asistanı kural tabanlı kalır.
  `docs/GEMINI_KURULUM.md` yalnız geçmiş kayıttır. **Yerel model (Ollama) entegrasyonu da 14 Ara 2026'da tamamen kaldırıldı (M24)**;
  bilgisayarda model çalıştırılmaz. İleride harici bir yapay zekâ API'si değerlendirilebilir (sunucudaki sağlayıcı sözleşmesi korunuyor:
  `server/src/assistant/index.ts`); bu aşamada hiçbir API bağlanmadı, anahtar oluşturulmadı, dış servise veri gönderilmiyor.
- **İptal edilen aşamalar (14 Ara 2026):** yeni karşılama ekranı tasarımı (mevcut karşılama ekranı kalır) ve bilgisayar kapalıyken
  çalışacak bulut sunucu sistemi (ücretsiz barındırma araştırması dâhil). Telefon önizlemesi mevcut Expo Go QR sistemiyle sürer
  (`NEYSEK_BASLAT.bat`; bilgisayar açık ve aynı Wi-Fi'da olmalıdır).
- Onaylı tasarımlar, orijinal logo, marka renkleri ve mevcut font aileleri korunur.
- Normal ve sunum modları ortak bileşenleri kullanır; örnek veriler etiketlenir ve normal pakete girmez.
- Ücretli hizmet yok; gereksiz bağımlılık yok; kamera/3D/AR yok.

## 3. Yol haritası (sırayla, her aşama ayrı onayla)

| Aşama | Kapsam (kullanıcı tarifleriyle) |
|---|---|
| — | Bütçe yeniden dağıtım mantığı; besin ve alerjen bilgilerinin düzenlenmesi |
| 7.2.8 | GPS ve Bandırma mahalle seçimi altyapısı: `/api/areas` (doğrulanmış işletme adreslerinden türetilen 6 mahalle/yer), konum soyutlaması (tarayıcı + Expo kabuğu köprüsü), Bandırma dışı / düşük doğruluk denetimi, en yakın mahalle etiketi (ayrıntı `docs/MIMARI.md` §31) | ✅ Bilgisayara yazıldı (8 Ara); yalnız izole test verisiyle sınandı. ⏳ Gerçek telefonda konum izni ve Expo köprüsü DENENMEDİ |
| 7.3 | Kural tabanlı Yemek Asistanı: konu anlama (bütçe, harcama, plan, selam, yardım), adı geçen işletmeye göre öneri, tahmini fiyat katmanını tanıma, bağlama göre ve çeşitli ifadeler, konuşma sırasına göre dönen seçenekler (ayrıntı `docs/MIMARI.md` §32) | ✅ Bilgisayara yazıldı (8 Ara); sunucu testleri ve tam tarayıcı turu geçti. Kapanış denetiminde M08/M09 kullanıcı metnine göre tamamlandı. Yapay zekâ servisi bağlanmadı. ⏳ Gerçek telefonda doğrulanacak |
| Kapanış 1 | Paket 1 kapanış denetimi (M04/M08/M09/konum) | ✅ Bilgisayara yazıldı ve doğrulandı (8 Ara; proje klasörü artık `Desktop\neysek-app-0.7`) |
| M14–M15 | Son mobil revizyonlar: geri navigasyon / pencere kilitlenmesi (M14); yalnız resmî 55 mahalle, gerçek konum ve onaylı mahalle tespiti altyapısı (M15) | ✅ Bilgisayara yazıldı ve doğrulandı (8 Ara). ⏳ Gerçek telefon incelemesi bekleniyor; 8. aşamaya geçilmedi |
| 7.3.1 | ~~Yerel yapay zekâ (Ollama) entegrasyonu~~ (M24 ile kaldırıldı, 14 Ara); M16 eksik yemek görselleri; telefonun kendi konum servisiyle mahalle tespiti altyapısı | ✅ Bilgisayara yazıldı ve doğrulandı (8 Ara) |
| 7.3.2 | Son mobil arayüz revizyonları: M17 sabit Geri tuşu, M18 öğrenci dostu kartında etiket taşması, M19 görsel üstü "Temsili görsel" etiketinin kaldırılması; telefonun kendi konum servisiyle mahalle tespiti AÇILDI (açık izinle), gizlilik metni güncellendi | ✅ Bilgisayara yazıldı ve doğrulandı (8 Ara). ⏳ M16.1 (17 ürünün görselleri) BAŞLANMADI. Gerçek telefon incelemesi bekleniyor; 8. aşamaya geçilmedi |
| 7.3.3 | Son revizyon paketi M20–M25 (ayrıntı `docs/REVIZYON_7_3_3.md`) | ✅ M20–M25 tamam (14 Ara). 8. aşamaya geçilmedi |
| 8 | Güvenlik, performans ve final paketleme öncesi denetimler — **kullanıcı onayı bekliyor** |
| ~~—~~ | ~~Yeni karşılama ekranı~~ — **iptal edildi (14 Ara)**; mevcut karşılama ekranı korunur |
| ~~—~~ | ~~Bilgisayar kapalıyken çalışan bulut sunucu~~ — **iptal edildi (14 Ara)**; Expo Go QR önizlemesi korunur |
| 9.2 | Final tasarım aşaması (görsel iyileştirme notları §5'te) |
| Final | Windows EXE paketleme · Expo Go uygulaması · final kullanıcı testleri (`docs/FINAL_KULLANICI_TESTLERI.md`) · temiz kaynak kod ZIP'i (`docs/FINAL_TESLIM.md`) |

Numarası belirtilmeyen maddelerin sırası kullanıcı tarafından belirlenecek.

## 4. Açık mimari sorular (karar kullanıcıda)

1. **EXE'nin sunucuya erişimi.** Supabase anahtarları EXE'ye giremez. EXE ya barındırılan bir NEYSEK sunucusuyla
   konuşmalı ya da sunucusuz (misafir/yerel) modda çalışmalı. (Bulut sunucu / barındırma seçeneği 14 Ara 2026'da iptal edildi.)
2. **Expo Go'nun sunucuya erişimi.** Telefondaki uygulama `127.0.0.1`'e ulaşamaz; aynı ağdaki bilgisayarın IP'si
   veya barındırılan sunucu gerekir. `EXPO_PUBLIC_*` değişkenleri pakete gömülür, bu yüzden gizli bilgi taşıyamaz.
3. **Expo uyarlamasının kapsamı.** Web bileşenleri (DOM, CSS, `localStorage`, hash yönlendirme) React Native'de
   doğrudan çalışmaz. Paylaşılacak katman `src/lib/` iş mantığıdır; ekranlar React Native ile yeniden yazılır.
   Ayrıntı: `.claude/skills/neysek-expo-readiness/SKILL.md`.

## 5. Gelecek revizyon gereksinimleri (kayıt)

- ~~Aynı fotoğrafın tekrarı (giriş ekranı / afiş / Haftanın Öğrenci Dostu)~~ → 7.2.5'te çözüldü: afişte kullanıcının referans kâsesi,
  haftalık kartta kazanan kapağı ya da kupa çizimi; burger fotoğrafı yalnız giriş ekranında.
- **Haftanın Öğrenci Dostu:** gerçek kazanan yoksa kazanan varmış gibi gösterilmez (şu an "Bu hafta henüz
  belirlenmedi"); bu davranış korunur.
- Keşfet ekranının restoran listesindeki ayrı metin süzgeci ortak arama altyapısına taşınacak.
- ~~Arama sonuçlarındaki büyük restoran kartında uzun adlar kısalıyor~~ → 7.2.3'te çözüldü (ad en fazla 2 satır, puan altında).
- ~~Profil'de "Bu cihazdaki verileri sil" açıklaması kısalıyor~~ → 7.2.4'te çözüldü (ayar açıklamaları en fazla 2 satır).
- **7.2.4 görsel ön incelemesi** (`docs/GORSEL_ON_INCELEME_7_2_4.md`): 531 menü ürününden 12'si görselsiz (ikon), 111 tekrar grubu,
  5 şüpheli eşleşme. 7.2.5 sonucu: yer tutuculu 18 (yanlış fotoğraf yerine), tekrar grubu 100, bilinen yanlış eşleşme 0; 5 şüpheliden 2'si düzeltildi,
  3'ü (çiğ köfte dürüm, sütlü filtre kahve, ballı süt) yeni fotoğraf gerektiriyor. Katalog değişince `npm run gorsel:ata` çalıştırılmalı.
- **Kent Lokantası** 7.2.4.2'de arşivlendi; canlıda da uygulandı (8 Ara). Veri silinmedi; geri alma: `catalogArchive.ts` listesinden çıkar + `canli-onay-bekleyen.sql` sonundaki geri alma SQL'i.
  Eski plan kalemleri ve harcamalar anlık görüntüyle görünmeye devam eder; arşivli şubenin detay bağlantısı "İşletme bulunamadı" gösterir.
- **Gerçek puan (7.2.4.2 kararı bekliyor):** ücretsiz ve izinli harici puan kaynağı bulunamadı. Google Places puanı faturalandırmalı Cloud
  projesi ister (aylık 1.000 ücretsiz istek, önbellek kısıtı, atıf zorunlu) → yalnız kullanıcı onayıyla değerlendirilebilir. Normal modda
  yalnız NEYSEK kullanıcı değerlendirmeleri var.
- **Menü kapsamı:** normal modda fiyatlı menü yalnız Palas Kahve ve Callia Coffee'de (277 ürün, 8.12'de örnek kontrolle güncel). Diğer 18 şubenin
  şubeye özel resmî fiyat kaynağı yok; platform (teslimat) fiyatları izin/koşul doğrulanamadığı için kullanılmadı. Öncü Döner adayı hâlâ onay bekliyor.
- **Bilgisayarda elle güncellenecek (`.claude`, uzak köprü yazamıyor):** `.claude/skills/neysek-data-integrity/SKILL.md` (satır 3 ve 10)
  ve `.claude/agents/neysek-data-specialist.md` (satır 29) "21 marka / 22 şube / 279 ürün" diyor → "20 aktif marka / 20 aktif şube / 277 ürün
  (Kent Lokantası arşivde; satırlar duruyor)" olmalı.
- **Öncü Döner (Bandırma) 7.2.4.2 incelemesi:** şube markanın resmî sitesinde doğrulandı (oncudoner.com/subeler: Günaydın Mah. Kaşif Acar
  Cad. No: 29 A, tel. 0266 718 54 10; 8.12.2026). Resmî menü fiyat yayımlamıyor. `bandirma.oncudoner.online` sayfası aynı telefonu kullanan,
  ajans yapımı bir sipariş sayfası: fiyatlar "telefonla siparişte indirimli", tarihsiz; restoran içi fiyat olduğu doğrulanamıyor → eklenmedi.
  Eklemek için işletmeden teyit (ör. menü fotoğrafı + tarih) ya da şubenin resmî menüsü gerekir; ekleme ayrıca kullanıcı onayı ister.
- ~~Profil › Favorilerim gerçek işletmeleri göstermiyor~~ → 7.2.6'da çözüldü. Kök neden: liste favori kimliklerini yalnız bütçe kataloğunda
  (fiyatlı menüsü olan işletmeler) arıyordu. Artık her favori kendi kimliğiyle işletme/menü ucundan çözülür.
- ~~Arama ekranındaki filtre çipleri eski tasarımda~~ → 7.2.6'da Keşfet ile aynı çip tasarımına ve ortak yatay kaydırmaya geçti.
- **7.2.6 · doğrulanamayanlar:** gerçek hesapla (Supabase) favori eşitlemesi ve iki cihaz arası tutarlılık uçtan uca sınanmadı (testler misafir +
  sahte sunucu / yerel veri); gerçek telefonda klavye, güvenli alan ve dokunma hissi denenmedi (headless Chrome ile benzetim).
- **7.2.6 · kalanlar:** kaydedilmemiş form koruması yalnız harcama penceresinde (tutar değiştiyse dışarı dokunmak kapatmaz); bütçe ayarları,
  tercihler ve değerlendirme formunda geri çıkınca uyarı yok. Keşfet'in metin süzgeci hâlâ ortak arama altyapısından ayrı. Demo (geliştirici test)
  modundaki favori kartları eski tasarımda.
- **Kapanış 1 (8 Ara):** (1) *Konum:* Bandırma'nın 55 mahallesi seçilebilir (`server/data/bandirma-mahalleler.json`; M15'te belediyenin
  resmî sayfasıyla doğrulandı ve Liman AVM seçeneği kaldırıldı — aşağıdaki M15 maddesi günceldir).
  Yalnız adlar vardır; sınır/koordinat yoktur. İşletmesi olmayan mahallede "tüm katalog gösterilir" yazar, mesafe ya da yakınlık iddia
  edilmez; katalog her mahallede eksiksizdir. (2) *M08:* asistan planlanan yemekleri ve önceki mesajın konusunu kullanır; alerjen tercihi
  yokken alerjen notu göstermez; örnek menü ürünlerini "örnek menü" diye ayırır (sıra: doğrulanmış → marka → örnek). (3) *M09:* hazır soru
  kartları kısa başlıklı ve taşmasız; "Yeni sohbet" 44 px. (4) *M04:* tutara dokunup doğrudan giriş mevcut ve testli (değişiklik gerekmedi).
  M08/M09'un 7.3'teki "metin yoktu" notu geçersiz: maddeler bu denetimde kullanıcı metnine göre tamamlandı.
- **M14 (8 Ara) · geri navigasyon:** Kayıt ekranında yasal metinden çıkılamamasının nedeni bulundu ve düzeltildi: pencere kayıt ekranının
  içine çiziliyor, `.auth--v2 > *` kuralı `position: fixed`i ezdiği için pencere sayfa akışına düşüyordu (Kapat düğmesi durum çubuğunun
  altında, kaydırma kilitli). Artık tüm pencereler `.app` köküne çizilir; yasal metinler sol üstte Geri tuşlu tam ekran pencerede açılır
  ve form bilgileri korunur. Sistem geri hareketi (Android geri tuşu, iOS kenardan kaydırma) önce açık pencereyi kapatır
  (`src/state/router.ts`: `useBackClose`, sıralı geçmiş işlemleri). İlk kurulum adımından Geri → karşılama. Alt ekranların hepsinde sol üstte
  Geri tuşu var; beş ana ekranda yok.
- **M15 (8 Ara) · konum:** Seçenekler YALNIZ 55 resmî mahalledir; liste Bandırma Belediyesi "Muhtarlarımız" sayfasıyla 55/55 doğrulandı
  (`server/data/bandirma-mahalleler.json`; görünen ad belediye yazımı, diğer yazımlar `aka`). Liman AVM ve genel bölgeler (kampüs, merkez,
  çarşı, sahil) kaldırıldı; eski kayıtlar geçersiz sayılıp yeniden mahalle seçimi istenir. Liste alfabetik, aramalı; mahalle katalogu süzmez.
  "Mevcut konumumu kullan" gerçek konumu alır (≈ 100 m'ye yuvarlanır, yalnız cihazda); mahalle TAHMİN EDİLMEZ. Konumdan mahalle bulma
  (`server/src/geocode.ts`, `POST /api/areas/locate`, OpenStreetMap Nominatim) **varsayılan kapalıdır**; açıkken bulunan mahalle kullanıcıya
  gösterilir ve onaylanmadan seçilmez. Açma kararı kullanıcıdadır (`server/.env`: `GEOCODER=nominatim` + `OSM_USER_AGENT`); gerekçe ve
  politika özeti `docs/OTONOM_CALISMA_RAPORU.md`. Yürüme süresi hesaplanmaz ve vaat edilmez.
- **7.3.1 (8 Ara) · yerel yapay zekâ:** Ollama entegrasyonu **M24 ile (14 Ara 2026) tamamen kaldırıldı**: bağlantı modülü, kuyruk, sağlık
  denetimi, ortam değişkenleri, kurulum betiği ve başlatma betiğindeki adımlar silindi. Asistan kural tabanlı çalışır. Gerçek modelle
  hiç test yapılmamıştı (Ollama bilgisayara kurulmadı).
- **M16 (8 Ara) · eksik görseller:** Görselsiz ürün sayısı — doğrulanmış 277 üründe 5 → 5; normal moddaki 256 tahmini üründe **22 → 15**;
  sunumdaki 252 örnek üründe 13 → 13. Eklenen 7 eşleşme mevcut kütüphaneden: Terra Pizza'nın adı "pizza" içermeyen 6 pizzası (vejetaryene
  etsiz, sucukluya etli fotoğraf) ve Mado "Ballı Sabah". "Çıtır Tavuklu" pizzaya düşen kızarmış tavuk fotoğrafı pizza fotoğrafıyla değişti.
  Mevcut 529 sabit atama değişmedi. Kalanlar için kütüphanede dürüst bir karşılık yok, yanlış fotoğraf atanmadı (yer tutucu): yayla çorbası,
  sade pirinç/bulgur pilavı, tırnak pide, pilav üstü döner, yoğurt, sarımsaklı ekmek, kazandibi, taco, içeriği belirsiz menüler, beyaz
  çikolatalı içecekler, affogato vb. Yeni görsel indirilmedi (bu ortamdan indirme yapılamıyor; izin gerektirir).
- **7.3.1 · otomatik mahalle:** Nominatim kapalı kaldı. (a) *Cihazda sınır eşleştirme:* en gizli yöntem, ama Bandırma mahalle sınırı
  verisi elimizde yok ve bu ortamdan indirilemedi; veri (ör. OpenStreetMap, ODbL atıflı) sağlanırsa eklenebilir. (b) *Telefonun kendi konum
  servisi* (`expo-location` → iPhone'da Apple, Android'de Google): ücretsiz, anahtar gerektirmez; ancak konum bu şirketlere gider, yani
  dış servise aktarımdır. Altyapısı yazıldı ve **kapalı** (`mobil-onizleme/App.js` → `OS_GEOCODER = false`): açılırsa ≈100 m'ye yuvarlanmış
  konum sorulur, dönen semt/ilçe adı CİHAZDA 55 mahallelik listeyle eşleştirilir, kullanıcı onaylamadan seçilmez; eşleşmezse liste sunulur.
  Açma kararı kullanıcıdadır. Gerçek telefonda denenmedi.
- **7.3.2 (8 Ara):** (M17) Geri tuşu alt ekranlarda kaydırmada sol üstte sabit kalır: yüksekliği 0 olan yapışkan taşıyıcı (`BackFloat`,
  `src/components/common.tsx`), büyük sabit başlık yok; restoran detayı, TopBar kullanan bütün alt ekranlar, yasal metinler, bütçe/tercih
  ayarları ve konum listesi. Yasal metin penceresinde (kayıt ekranı) başlık zaten sabitti. Giriş/kayıt ekranındaki Geri tuşu değişmedi
  (o ekranın taşma kuralı yapışkan konumu engelliyor; M14 davranışı korunmak için dokunulmadı). (M18) "örnek kazanan" etiketi bölünmez;
  sığmazsa bütün olarak alt satıra iner. (M19) Fotoğrafların üstünde "Temsili görsel" etiketi yok; bilgi restoran detayında menü başlığı
  altında, Keşfet listesinin üstünde ve asistan notunda yazılı olarak verilir; teknik işaret (`isRepresentative`, ekran okuyucu metni)
  durur. Asistan notu yerel model açıkken artık "Google'a gönderilir" demez.
- **Otomatik mahalle (8 Ara, açıldı):** `mobil-onizleme/App.js` → `OS_GEOCODER = true`. Yalnız kullanıcı "Mevcut konumumu kullan"a basıp
  konumun Apple/Google tarafından işlenebileceği açıklamasını okuyarak "İzin ver" dediğinde çalışır (istek `geo: true` işareti taşır; işaret
  yoksa adres servisi çağrılmaz). Tek seferlik ve ön planda; ≈100 m'ye yuvarlanmış konum sorulur; eşleştirme cihazda; kullanıcı onaylamadan
  seçilmez; eşleşme yoksa liste. Gizlilik Politikası ve KVKK Aydınlatma Metni güncellendi (sürüm 2026-12-08.1). Nominatim kapalı.
- **Atlanan 26 tarayıcı testi (hepsi bilinçli):** 16 = yalnız normal modda anlamlı 8 testin sunum projelerindeki eşleri (hesap ekranı, tahmini
  menü, örnek puan, mahalle listesi, konum izni, plan fiyatı — sunumda bu katmanlar yok ya da ayrı test ediliyor); 2 = "ağ hatası" testi
  sunumda (sunum ağ isteği yapmaz); 4 = fareyle sürükleme testleri mobil projelerde (yalnız masaüstü); 2 = "pencere açıkken ekran
  değişirse" masaüstünde (mobilde yeterli); 2 = M01 çentik testi masaüstünde (yalnız telefon görünümü).
- **7.3 · asistan:** yanıtlar yalnız kurallarla üretilir (Gemini kapalı; yeni servis yok). Bilgi sorularında (bütçe, harcama, plan) yalnız
  istemcinin gönderdiği rakamlar kullanılır; ürün kartı gösterilmez. Önerilerde doğrulanmış fiyatlı ürünler eşit uygunlukta tahmini
  olanlardan önce gelir; tahmini ürünler kartta, gerekçede ve notta "tahmini" diye belirtilir. Çeşitlilik rastgele değildir (aynı girdi →
  aynı yanıt). Alerjen güvenliği, açık/kapalı bilgisi ve öğün atlama tavsiyesi verilmez (mevcut kurallar korunur). **Kalanlar:** sunum
  modundaki yerel asistan (`src/lib/assistant.ts`) bu geliştirmeyi almadı; önceki mesajlara gönderme ("ilkini ekle", "onun yerine")
  anlaşılmıyor; yazım hatalarına tolerans sınırlı. M08/M09 metni geldiğinde eksik kalan madde varsa tamamlanmalı.
- **7.2.8 · konum:** mahalle listesi uydurma değildir; yalnız aktif doğrulanmış işletmelerin adres alanından türetilir (şu an 5 mahalle +
  Liman AVM). Bandırma'nın tam idari mahalle listesi ve mahalle sınırları YOK — eklenmesi izinli bir kaynak (ör. OSM idari sınırları) ve
  ayrı karar gerektirir. Mahalle "merkezi" o mahalledeki işletmelerin koordinat ortalamasıdır; Hacı Yusuf ve Paşakonak için koordinatlı
  işletme olmadığından merkez yoktur (mesafe sıralaması yapılmaz). GPS konumu 3 ondalığa yuvarlanır, yalnız cihazda saklanır;
  Bandırma merkezine 15 km'den uzak ya da doğruluğu 2 km'den kötü konum kabul edilmez. Expo önizlemesinde sayfa http üzerinden
  açıldığı için tarayıcı konumu kapalıdır; konum kabuktaki `expo-location` köprüsünden istenir (önizleme projesine eklenen tek yeni paket;
  Expo Go'da yerleşik, ücretsiz). Testler yalnız `tests/fixtures/konum-test.json` içindeki test noktalarıyla yapıldı.
- **7.2.7 · veri katmanları (kesin ayrım):**
  - *Doğrulanmış* (277 ürün: Palas Kahve 125, Callia Coffee 152): değişmedi; tahmini katman bu şubelere hiç uygulanmaz (sunucu testi).
  - *Tahmini — marka menüsü* (8 şube, 124 ürün: Burger King, Popeyes, Arby's, Baydöner, Pasaport Pizza, Komagene, **Mado**, **Terra Pizza**):
    ürün adları markanın genel menüsünden; fiyatlar tarihli üçüncü taraf listelerinden 5 TL'ye yuvarlanmış. Mado ve Terra Pizza 7.2.7'de
    örnek menüden marka menüsüne çevrildi (karekod.org listeleri: Mado 4.9.2026, Terra Pizza 13.3.2026; erişim 8.12.2026).
  - *Tahmini — örnek menü* (10 şube, 132 ürün: Kurtuluş Pide, Neya, Snack & Rice, Green Cafe, Albatros, Bursa Kebap Evi, Tavada Tavuk, Mantı
    Keyfi, Kumpir Box, Tatlıses Çiğ Köfte): kaynak bulunamadı; ürünler mutfak türüne göre ÖRNEK, "işletmenin gerçek menüsü değildir" diye yazılır.
  - Veri düzeyinde işaret: `priceEstimated: true`, `source.verifiedAt: null`, `source.provider: 'estimated'`, menüde `dataStatus: brand|sample`.
    Fiyatlar dosyada sabittir (rastgele üretim yok). Arayüz: fiyat yanında kısa "Tahmini" etiketi + menünün altında tek bilgi kutusu.
  - Gerçek fiyat araştırması 7.2.4.2'de (8.12.2026) yapıldı; 18 şube için şubeye özel, izinli kaynak bulunamadı (`data-review/asama-7-2-4-2/RAPOR.md` §3).
  - Sunum modu kendi dosyasını (`fixtures/sunum/menuler-ek.json`, 252 ürün) kullanmaya devam eder: sunum 529 ürün, normal 533 ürün.
- **7.2.7 · örnek puanlar:** `server/data/sample-ratings.json` (20 şube; yalnız toplu ortalama/sayı/dağılım — yorum ve kullanıcı kimliği yok;
  `node scripts/ornek-puanlar.ts` ile deterministik). API'de ayrı alanlar: `samples`, `sampleWinner`. Gerçek değerlendirmesi olan şubede yalnız
  gerçek puan görünür; örnek puanlar gerçek ortalamaya ve gerçek Haftanın Öğrenci Dostu hesabına katılmaz.
- **7.2.7 · canlı Supabase için bekleyen karar:** tahmini menülerin veritabanına taşınması için taslak `data-review/asama-7-2-7/` altında
  (migration 015 taslağı + açıklama). **Çalıştırılmadı.** Onay gerekirse önce yerelde `npm run db:verify` ile sınanmalı.
- **7.2.7 · gizlilik kaydı (M03 düzeltmesi):** "gösterildi" kaydı artık yalnız kullanıcı belgenin tam metnini gerçekten açtığında yazılır
  (`src/features/legal/seen.ts`). Açılmayan belge için kayıt oluşmaz; Gizlilik ve güvenlik ekranında "Henüz açılmadı" görünür.
- **7.2.7 · performans ölçümü** (aynı koşullar: 4× CPU yavaşlatma, 20 Mbit/s, 20 ms; headless Chrome, Linux; gerçek telefon DEĞİL):
  soğuk açılış 5,1 sn → 2,4 sn; istek sayısı 277 → 14; indirilen veri 5,2 MB → 1,0 MB; restoran ekranı 1,3 sn → 0,5 sn; Keşfet'e geri dönüş
  0,4 sn → 0,1 sn; yeniden açılış 4,8 sn → 2,3 sn. Kazancın büyük kısmı önizlemenin derlenmiş paketi sunmasından (hızlı kip) gelir; kalanı
  katalog önbelleği. Supabase sorgu süresi bu ortamda ölçülemedi (canlı veritabanı yok).
- **7.2.7 · gerçek telefonda DENENMEYENLER:** iPhone'da görsel uzun basma menüsünün kapanması (M11), tam ekran kabuk (M01), yükleme halkası
  (M12), hızlı kipte gerçek açılış süresi, `NEYSEK_BASLAT.bat` / `NEYSEK_DURDUR.bat` (Windows'ta çalıştırılamadı; Linux'ta eşdeğer akış sınandı).
- **7.2.7 · işlev denetiminden kalanlar:** bütçe ayarları, tercihler ve değerlendirme formunda kaydedilmemiş değişiklik uyarısı yok; Keşfet'in
  metin süzgeci ortak arama altyapısından ayrı; klavye açıkken giriş alanlarının görünürlüğü yalnız benzetimle sınandı.
- **7.2.6.1-R1 · kararlar ve doğrulanamayanlar:** (1) Başlangıçtaki "Verilerin nasıl kullanılır?" sayfası kaldırıldı; aynı içerik Profil ›
  Gizlilik ve güvenlik ekranının başında. Kayıt formunda Kullanım Koşulları onay kutusu (zorunlu) ile KVKK Aydınlatma Metni ve Gizlilik
  Politikası bağlantıları duruyor. Hesapta aydınlatma/gizlilik için "gösterildi" kaydı artık ayrı sayfa gösterilmeden, metinlerin kayıt
  formunda sunulmasına dayanarak işleniyor — **hukuki inceleme notu** (metinler zaten taslak). Kullanım Koşulları kabulü kaydı hiç olmayan
  hesapta yalnız o onay sorulur. Sunucudaki adım adı (`privacy`) değişmedi; sunucuya dokunulmadı. (2) Öğün bütçesi elle artırılırken
  sıra: dağıtılmamış tutar → Rezerv → diğer öğünlerden eşit pay; tek kalan lira o an bütçesi en yüksek öğünden. Harcamanın ve planlanan
  yemeklerin altına inilmez. Düğmeler artık 1 ₺ adımlı (basılı tutunca hızlanır). Yemek eklerken çalışan `fitMealTo` kuralı (diğer yemek
  öğünlerini kendiliğinden kısmaz) değişmedi. (3) Tam ekran kabuk yalnız benzetimle sınandı (çentik 47 px / alt 34 px); gerçek telefonda
  durum çubuğu simge rengi, Android'de kenardan kenara çizim ve klavye açıkken alt boşluk DENENMEDİ. Giriş/kayıt ekranında sağ üst köşe
  koyu yeşil olduğu için koyu renkli pil simgesi orada zayıf görünebilir.
- **7.2.6.1 · telefon önizlemesi (WebView) sınırları:** bu, uygulamanın yerel (React Native) sürümü değil, web arayüzünün Expo Go içindeki
  bir WebView'da açılmasıdır. Bilinenler: (1) ~~kabuk üstte/altta krem şerit bırakıyordu~~ → R1'de tam ekran yapıldı (aşağıdaki not). (2) Oturum, favoriler ve plan WebView'ın `localStorage`'ında durur ve
  adrese (bilgisayarın IP'si + kapı) bağlıdır: IP değişirse ya da Expo Go verisi silinirse telefon yeniden misafir açılır; hesap verisi
  sunucudadır, kaybolmaz. (3) E-posta doğrulama ve şifre sıfırlama bağlantıları `localhost`'a döner → bilgisayarda açılmalı; telefonda çalışmaz.
  (4) Dış bağlantılar (harita, kaynak) telefonun tarayıcısında/harita uygulamasında açılır. (5) Kaydırma, klavye ve geçiş hissi tarayıcı
  motorundandır; 9.1'deki yerel bileşenlerle aynı olmayacaktır. (6) Bilgisayar kapalıyken ya da başka ağdayken çalışmaz.
- **7.2.6.1 · gerçek telefonda DENENMEYENLER (kullanıcı testi bekliyor):** Expo Go'nun QR'ı açması, WebView'ın yerel ağ adresini yüklemesi
  (özellikle iPhone), güvenli alanlar, klavye açılınca alt pencereler, Android geri tuşu, yatay kategori kaydırması, giriş/kayıt, favori ve
  oturum kalıcılığı, görsel yükleme hızı. Mağazadaki Expo Go'nun SDK 58'e geçip geçmediği doğrulanamadı; uyumsuzluk hâlinde
  `npm run mobil -- --sdk=57` hazır.
- **Expo Go dönüşümünde yeniden yazılacak web'e özgü etkileşimler (7.2.6 tespiti):** hash yönlendirme + `history`/`popstate` (→ React Navigation);
  kaydırma konumu belleği `scrollTop`/`#app-scroll` (→ ekran yığını zaten korur); `localStorage` (→ AsyncStorage); `HScroll` fare sürükleme,
  kenar okları ve klavye okları (→ yatay `FlatList`); `Sheet` Escape/arka plan tıklaması ve `body.no-scroll` (→ Modal / bottom-sheet);
  CSS `:active`, `@keyframes`, `prefers-reduced-motion` (→ Pressable + Reanimated + AccessibilityInfo); `clip-path`, `cqw`, SVG `clipPath`
  afişi (→ react-native-svg / sabit ölçü); `position: sticky/fixed` alt menü ve `env(safe-area-inset-*)` (→ SafeAreaView + tab navigator);
  `scrollIntoView`, `CSS.escape`, `matchMedia`, `ResizeObserver`; `<input>` odak/klavye davranışı (→ KeyboardAvoidingView).
- Kayıt ekranında KVKK aydınlatması onay kutusu değil, bilgilendirme bağlantısıdır; Kullanım Koşulları kutusu önceden işaretli değildir.
  Başlangıçtaki "Verilerin nasıl kullanılır?" adımı hâlâ duruyor (FINAL_REVIZYON §3.4; ayrı karar).
- Yapay zekâ açık rızası arayüzden kaldırıldı (yalnız geçmiş kaydı olan hesapta "Kullanılmıyor · geçmiş kayıt" diye görünür);
  tarihsel kayıtlar ve sunucu şeması (`DOCUMENTS` listesi) korunuyor.
- e2e statik web derlemesinde stil dosyasındaki logo yolu `assets/assets/…` 404 veriyor (FINAL_REVIZYON §4); tek dosyalık paketler etkilenmez.
- 320 px'te ana sayfa konum hapındaki yazı kısalıyor ("Kampüs …"); sunum etiketi mobilde üst kenara biniyor.
- Gemini iptal edildiği için yapay zekâ açık rıza metni ve ilgili istemci/sunucu kodu ileride temizlenecek
  (`src/features/legal/texts.ts`, `src/features/assistant/remote.ts`, `docs/ACIK_RIZA_METNI_YAPAY_ZEKA.md`).
- Kullanılmayan eski görseller: `src/assets/welcome/giris-burger-1600.webp`, `giris-burger-900.webp`.
- `dist*` klasörleri eski derlemelerdir; güncel sürüm için yeniden derlenmelidir.
- 7.2.2.2 tasarım ajanı denemesinden (salt okunur, sunum 390 px): öneri kartlarındaki "Çiğ Köfte Dürüm"
  görseli ızgara et gibi görünebiliyor (7.2.5'te kontrol); "… bütçene uygun (tahmini)" hapı kartlarda iki satıra
  sarılıp bilgiyi tekrar ediyor; Haftanın Öğrenci Dostu afişindeki küçük "örnek" satırının kontrastı sınırda.
- **Bilinen sorun (7.2.4.1):** Planım'da planlanan ürünün fiyatı düzenlenemiyor; gerçek ödenen tutar yalnız "Harcamayı kaydet"
  sırasında girilebiliyor. Plan kalemine fiyat düzenleme eklenecek.
- **Bilinen sorun (7.2.4.1):** Gerçek hesapla (NEYSEK sunucusu + Supabase) plan kalemi ↔ harcama senkronu uçtan uca test
  edilmedi; testler misafir/yerel veri ve sahte sunucuyla yapıldı. Mevcut fark tabanlı senkron kullanılıyor, yeni şema gerekmedi.
- 7.2.4.1 notları: "Geri al" yalnız bütçe dağılımı değiştirilmeden yapılan eklemelerde sunulur; ana sayfadaki "Yeniden planla"
  bağlantısı onaylı tasarım gereği aynı kaldı (Planım'daki "Kalan bütçemi planla" ile aynı pencereyi açar). Yeniden planlama
  penceresi dağılımı yalnız öneri olarak gösterir; plan kullanıcı "Öneriyi uygula" demeden değişmez.
- **9.2 final tasarım listesi · ürün görselleri (7.2.5'ten devreden; ayrıntı `docs/GORSEL_DENETIM_7_2_5.md` §6):** 18 yer tutuculu ürün;
  tek fotoğraflı türlerdeki tekrarlar (çiğ köfte 13 ürün, tavuk sote, salep, yeşil çay…); zayıf eşleşmeler (çiğ köfte dürüm, sütlü filtre
  kahve, ballı süt, meyveli limonata/soda/milkshake/frozen, pide ve pizza çeşitleri); düşük çözünürlüklü ilk 30 görsel (7 şube kapağı dahil);
  Tatlıses kapağı (çiğ et görünümü; canlı veri onayı ister); afiş kâse görselinin kaynak çözünürlüğü (≈376×331 px, 3x ekranlarda yumuşak).
- **Final tasarım aşaması 9.2 için görsel iyileştirme notları:**
  - Planım ve ana sayfada tekrarlanan bütçe uyarıları (bütçe kartı, uyarı kutusu ve yeniden planlama penceresi aynı bilgiyi
    birden fazla kez veriyor) sadeleştirilecek.
  - Boş öğün kartlarının görsel kalitesi artırılacak.
  - Harcama penceresindeki öğün seçici (eski ızgara) ile öğün planına ekleme penceresindeki ikonlu kartlar tutarlı hale getirilecek.
  - Son onaylanan krem ve yeşil dalgalı yeni giriş ekranı tasarım referansı olarak kullanılacak.
- Önceki manuel test bulguları: `docs/FINAL_REVIZYON.md` §3–§7.

### M26 · Gerçek QR menü ve fiyat araştırması (14.12.2026) — yalnız araştırma, fiyatlar DEĞİŞMEDİ

- 20 aktif işletmenin tamamı tarandı; 13'ünde fiyat kaynağına ulaşıldı (12'si Bandırma şubesine ait, 1'i yalnız marka geneli), 7'sinde ulaşılamadı.
- Palas Kahve ve Callia Coffee: 275 doğrulanmış ürünün tamamı resmî menüyle aynı (fark yok).
- Tahmini 254 üründen 90'ı şube kaynağıyla kesin eşleşti (7 restoran içi, 83 paket servis fiyatı); 13'ü elle teyit bekliyor.
- Potansiyel gerçek fiyat oranı: %52,0 → %69,0 (elle teyitlerle en çok %71,5). **Hiçbir fiyat uygulanmadı; karar kullanıcıda.**
- Rapor: `docs/M26_GERCEK_FIYAT_RAPORU.md` · veriler: `data-review/m26/`. Otomatik güncelleme sistemi kurulmadı (yalnız tasarım önerisi).
- Canlı Supabase'e yazılmadı; uygulama kodu, tasarım, görseller ve M20–M25 revizyonları değişmedi.


### M26.1 · Gerçek fiyatların ve menülerin entegrasyonu (14.12.2026) — yerel katman; canlı veritabanına YAZILMADI

- Fiyat türü veri katmanında üçe ayrıldı: doğrulanmış restoran içi · doğrulanmış paket servis (`priceKind`) · tahmini. Her doğrulanmış
  fiyat kaynak bağlantısı ve kontrol tarihiyle saklanıyor. Arayüz sade kaldı: menü başlığında tek satır, karışık listelerde küçük "P".
- Gerçek kaynaklı fiyat: 275/529 (%52,0) → **371/530 (%70,0)** — restoran içi 282 (%53,2), paket servis 89 (%16,8); tahmini 159.
- Albatros 7 ürün restoran içi; Burger King 20, Arby's 16, Popeyes 11, Mado 12, Komagene 2 ürün paket servis fiyatı.
- Neya Street Food ve Snack & Rice: örnek menüler gerçek menü ürünleriyle (14 + 14, hepsi görselli) değiştirildi; eski 27 ürün dosyada duruyor.
- Baydöner ve Pasaport Pizza şubeleri resmen teyit edilemedi, Terra yalnız marka geneli: fiyatlar **tahmini kaldı** (tahminler iyileştirildi).
- Kaynağı bulunamayan 7 işletmede tahminler aynen korundu. Sunum modunun örnek katmanı değiştirilmedi.
- Bekleyen kararlar: platform fiyatlarının yeniden kullanım izni, Komagene kapı numarası SQL'i, 10 ürünün pasifleştirilmesi önerisi,
  sunum katmanına aynı fiyatların işlenmesi. Ayrıntı: `docs/M26_1_ENTEGRASYON.md`. **8. aşamaya geçilmedi.**

### M26.2 · Fiyat entegrasyonu kapanışı ve M27 · Google Maps araştırması (15.12.2026) — canlı veritabanına YAZILMADI

- **Kontrol:** 530 ürün denetlendi (282 restoran içi · 89 paket servis · 159 tahmini); kayıtlar 14.12.2026 kaynak okumasıyla tutarlı, sorun yok.
- **Sunum modu** normal modun güncel fiyatlarıyla eşitlendi; sunumun örnek kullanıcı/değerlendirme verisi değişmedi.
- Baydöner, Pasaport ve Terra tahminlerinin kaynağı ve belirsizliği uygulamada "Tahmini fiyat notu" olarak yazıyor.
- **YAYIN ENGELİ:** Migros Yemek kullanım koşulları içeriğin kopyalanmasını ve yayımlanmasını yasaklıyor; Tıkla Gelsin için izin
  doğrulanamadı. Platform kaynaklı 89 gerçek fiyat ve 26 tahmin, izin alınmadan yayına açık kullanılmamalı. Ayrıntı: `docs/M26_2_KAPANIS.md`.
- **M27:** Ücretsiz ve izinli Google puanı yöntemi doğrulanamadı (Demo Key yalnız test içindir, üretim yasak, günde 100 istek).
  Gerçek puan entegrasyonu **kapalı**. 16 şube için Place ID teyit edildi (4 teyitsiz); Google Maps bağlantısı teyitli şubede doğru
  kayda gidiyor. Sunucu vekili ve arayüz hazır ama `GOOGLE_RATINGS` kapalı. `SAMPLE_RATINGS=off` ile örnek puanlar kapatılabilir.
  Ayrıntı: `docs/M27_GOOGLE_MAPS_ARASTIRMA.md`. **8. aşamaya geçilmedi.**

## 6. Doğrulama durumu (dürüstlük notu)

- Otomatik testler, tür denetimleri, derlemeler ve headless Chrome (Playwright) ile simülasyon testleri bulut
  ortamında çalıştırıldı. Kalıcı tarayıcı testleri `e2e/` altında (`npm run test:e2e`); bu bilgisayar için temel
  ekran görüntüleri kurulum betiğiyle üretilir.
- Kullanıcının bilgisayarında `npm run dev`, `npm run dev:sunum` ve Vite derlemesi henüz doğrulanmadı.
- Gerçek telefon, gerçek klavye ve dokunmatik yüzey testleri yapılmadı (final kullanıcı testlerine bırakıldı).

## 15.12.2026 — Tasarım revizyonları ve M28–M31
- V2 tasarım denemesi iptal edildi ve silindi; çalışma V1 üzerinde.
- Koyu yeşil premium onboarding (açılış, hesap, konum, bütçe, tercihler) ve premium krem tema (beş ana ekran) uygulandı: `docs/ONBOARDING_PREMIUM.md`, `docs/KREM_TEMA.md`.
- M28–M31 tamamlandı: `docs/M28_M31_RAPORU.md`. Alerjen verisinde doğrulanmış içerik 0/530; resmî alerjen tabloları toplanmadı.
- Sıradaki: M32 ve 8. aşama onay bekliyor.
- M33 (akıllı yükleme ve görsel ön yükleme) tamamlandı: `docs/M33_AKILLI_YUKLEME.md`. Sıradaki: M32 ve 8. aşama onay bekliyor.

## 24–25.12.2026 — CRM müşteri kaydı entegrasyonu ve M34–M37
- **CRM (24 Ara):** `supabase/migrations/20261224001500_crm_customers.sql` kullanıcı onayıyla canlı NEYSEK veritabanına uygulandı (SQL Editor üzerinden;
  Supabase migration geçmişine kayıt düşmedi). Yalnız `crm` rollü hesap, tek bir fonksiyonla, kullanıcıların kayıt numarası + görünen adı + kayıt tarihini okuyabilir.
  RLS ve tablolar değişmedi. Gerçek bir test kaydıyla doğrulandı. Açık: KVKK metnine bu paylaşımın eklenmesi; test kaydının kalıp kalmayacağı.
- **M34–M37 (25 Ara):** tamamlandı — ayrıntı ve kullanıcının bilmesi gereken iki karar `docs/M34_M37_RAPORU.md`.
  - M34: parıltı ikonu kaldırıldı; ortak `MascotIcon` (alt menü, sohbet balonu), ana sayfa asistan kartında maskot. Alt menü sekme adı kullanıcı kararıyla “Yemek AI”.
  - M35: “Veriler hakkında” ve prototip kutuları kaldırıldı; içerik Profil → Gizlilik ve güvenlik altında. KVKK sürüm numarası sayfa altında; **taslak ibaresi duruyor**, eksikler raporda.
  - M36: dört afişli yatay kaydırma (1. afiş aynen), 6 sn otomatik geçiş, etkileşimde durur.
  - M37: haftanın ilk 5'i; algoritma aynı; gerçek/örnek ayrı; “örnek kazanan” kutucuğu yok.
- **Bekleyen:** gerçek telefon incelemesi (M34–M37); Windows görsel referansları `npm run test:e2e:update` ile yenilenmeli (ana sayfa değişti; giriş değişmedi).
- **M38 (25 Ara) · gerçek yapay zekâ asistanı:** kod tamam ve testli — `docs/M38_YAPAY_ZEKA.md`. Claude API (`claude-haiku-5-5`), açık rıza zorunlu,
  kullanıcı başına aylık 3 $, toplam 90 $ + 10 $ rezerv, kredi bitişi 8 Ocak 2027; kota/kredi/servis sorununda kural tabanlıya dönüş.
  Anahtar yalnız `server/.env` içinde (kullanıcı yazdı; okunmadı). ⏳ **Gerçek API ile doğrulanmadı:** kullanıcı `NEYSEK_AI_KONTROL.bat` çalıştıracak.
  Açık: KVKK (yurt dışı aktarım güvencesi, hukuki inceleme), kredi yenilenince `server/data/ai-butce.json` güncellemesi. M32 ve 8. aşama onay bekliyor.
- **M39–M42 (25 Ara) · mobil arayüz revizyonları:** tamam, bilgisayara aktarıldı — `docs/M39_M42_RAPORU.md`. M39 kısa yapay zekâ izin kartı
  (mekanizma aynı) · M40 Keşfet sadeleşti, yeni yemek detay ekranı `#/dish/<id>` (`src/features/dishes/DishDetail.tsx`) · M41 restoran detayı
  (beş çalışan eylem, kategori çipleri, katlanır kaynak bölümü) · M42 canlı şifre kuralları (tek kaynak `src/lib/password.ts`; kayıt, sıfırlama,
  değiştirme). Canlı Supabase, API ayarları, fiyatlar ve bütçe mantığı değişmedi. ⏳ **Gerçek telefonda doğrulanmadı; kullanıcının mobil
  incelemesi ve onayı bekleniyor.** Başka aşamaya geçilmedi (M32 ve 8. aşama onay bekliyor).
- **M43–M45 (25–26 Ara) · son görsel revizyonlar:** tamam, bilgisayara aktarıldı — `docs/M43_M45_RAPORU.md`. M43 yerleşim taraması ve
  düzeltmeleri (320–430 px; restoran eylemleri dar ekranda 2 × 2, etiketler kenara yapışmıyor) · M44 restoran kartı sadeleşti ("Doğrulanmış
  menü" ve "Saat bilinmiyor" yok; saat yalnız kaynakta netse; "Örnek" kutucukları yerine liste başında tek not) · M45 "Kararsız mısın?" ve
  "Yeni lezzetler keşfet" afişleri. Çalışma saati araştırması: yalnız Komagene doğrulandı (09:00–02:00, platform); Palas, Kurtuluş Pide,
  Green Cafe ve Liman AVM'deki 12 işletme doğrulanamadı, boş bırakıldı. ⏳ **Onay bekleyen:** canlı Supabase'e Komagene saati
  (`supabase/fixes/m44_komagene_calisma_saati.sql`). ⏳ **Gerçek telefonda doğrulanmadı; mobil inceleme bekleniyor.**
  → **26 Ara:** Komagene saati kullanıcı onayıyla canlı Supabase'e yazıldı (tek satır; önce okundu, sonra doğrulandı).
- **M46 (26 Ara) · Tavada Tavuk görselleri:** tamam, bilgisayara aktarıldı — `docs/GORSEL_M46.md`. Markanın gerçek menü tarzı araştırıldı
  (soslu tavuk + makarna + salata, çıtır küp, tavuklu penne); 9 yeni Pexels görseli (temsili) eklendi, kapak ve sunum örnek menüsü
  güncellendi. İşletmenin/platformların kendi fotoğrafları izinsiz olduğu için kullanılmadı. ⏳ **Onay bekleyen:** canlı Supabase'te
  kapak anahtarı (`supabase/fixes/m46_tavada_tavuk_kapak.sql`); sunum örnek menüsündeki ürün adlarının gerçek adlarla değiştirilmesi.
- **M47 (26 Ara) · sade dil:** tamam, bilgisayara aktarıldı — `docs/M47_SADE_DIL.md`. Ekranlardan "doğrulandı / doğrulanmadı / kontrol
  <tarih> / fiyat tarihi" ifadeleri ve tarih damgaları kaldırıldı. ≈ (tahmini), P (paket servis) ve örnek puan notu kısa hâliyle duruyor;
  kaynak ve tarihler restoran sayfasındaki kapalı "Bilgi ve kaynaklar" bölümünde. Veri, fiyat ve hesaplama değişmedi.
  → **26 Ara:** Tavada Tavuk kapak anahtarı kullanıcı onayıyla canlı Supabase'e yazıldı (tek satır; önce okundu, sonra doğrulandı).
- **M48 (26 Ara) · içerik, alerjen ve kalori:** tamam, bilgisayara aktarıldı — `docs/M48_ICERIK_ALERJEN_KALORI.md`. Restoran menüsü
  satırlarında ve yemek detayında kalori, içerik ve alerjen bilgisi. Burger King, Popeyes ve Arby's'te markanın yayımladığı kalori
  (36 ürün, işaretsiz); diğer her yerde ürün adına göre yaklaşık bilgi ("≈", "Tipik içerik", "Olası alerjen"). Tahmin hiçbir zaman
  "alerjen yok" demez; tanınmayan üründe bilgi yazılmaz. Bu üç markanın sitesinde alerjen tablosu bulunamadı; Mado, Baydöner, Komagene,
  Tatlıses, Pasaport Pizza ve Tavada Tavuk için resmî kaynak bulunamadı. Şema, sunucu, fiyat, bütçe mantığı ve canlı Supabase değişmedi.
  ⏳ **Gerçek telefonda doğrulanmadı.** Açık: sunum örnek menüsündeki Tavada Tavuk ürün adları (karar bekliyor).
- **M49 (26 Ara) · akıllı sepet ve sipariş yönlendirme** (istekte "M46" olarak geçti): tamam, bilgisayara aktarıldı —
  `docs/M49_AKILLI_SEPET.md`, yönetim rehberi `docs/M49_TESLIMAT_YONETIMI.md`. Sepet, Planım'ın bugünkü planlanmış kalemlerinin
  görünümüdür (kendi kaydı yok; plan/harcama/bütçe kodu değişmedi). Platformlar ve restoran bağlantıları veriden gelir
  (`src/data/delivery/*.json`, kurallar `src/lib/delivery.ts`); 20 işletmenin 11'inde doğrulanmış şube bağlantısı var. Sipariş dönüşünde
  bir kez "Harcamana ekleyelim mi?" sorulur. Denetim betiği: `npm run teslimat:kontrol`. ⏳ **Onay bekleyen:** Supabase tabloları
  (`supabase/drafts/m49_delivery_links_TASLAK.sql`; yerelde denendi, canlıya uygulanmadı). ⏳ **Gerçek telefonda, Expo Go'da ve
  Windows EXE'de doğrulanmadı.** Platform logosu, uygulama içi derin bağlantı ve sepet aktarımı yok (izin/iş ortaklığı gerektirir).
- **M49.1 (26 Ara) · canlı Supabase entegrasyonu:** tamam, bilgisayara aktarıldı — `docs/M49_1_SUPABASE.md`. Kullanıcı onayıyla canlı
  NEYSEK projesine `delivery_platforms` ve `restaurant_delivery_links` tabloları kuruldu (RLS: herkes yalnız aktifleri okur, yalnız
  yönetici yazar), 5 platform + 18 bağlantı aktarıldı. Mevcut tablolar ve veriler değişmedi (parmak izi aynı). Uygulama veriyi
  NEYSEK sunucusundan (`/api/delivery`) okur; kesintide son başarılı veri, hiç yoksa yerel dosyalar. GetirYemek web sayfaları
  kalktığı için pasif; doğrulanmış şube bağlantısı 10 / 20 işletme. Bağlantısız restoranlarda platformların genel sayfaları sunulur.
  Geri alma: `supabase/fixes/m49_1_geri_al.sql`. ⏳ **Kullanıcının yapacağı:** sunucuyu yeniden başlatmak (`/api/delivery` →
  `"source":"supabase"` görünmeli) ve `NEYSEK_BASLAT.bat` ile Expo Go QR kodunu almak. ⏳ **Gerçek telefonda doğrulanmadı.**

- **M50 (26 Ara) · animasyonlu ana sayfa afişleri — uygulandı, kullanıcının görsel değerlendirmesi bekleniyor:**
  `docs/M50_AFISLER.md`. Ana sayfadaki dört eski afiş kaldırıldı; beş yeni afiş tek merkezi listeden geliyor
  (`src/screens/home/banners/banners.ts`). Görseller kullanıcının sağladığı 17 şeffaf katman (WebP, toplam ≈ 344 KB;
  `src/assets/banner/m50/`, kayıt `data-review/gorsel-kaynaklari.json`); maskot ve tavuklu kâse korunuyor. Başlık, tutar ve düğme
  gerçek metin; 1. afişteki tutar bütçe sisteminden (kalan = bütçe − harcama), tükenince yemek önerilmez. Oran 2,3:1, köşe 20 px.
  Otomatik geçiş 6 sn, etkileşimde 12 sn bekler, duraklatılabilir; her afiş bir kez oynar, sonra sabit. Hareketi azaltmada ve düşük
  donanımda sabit kompozisyon. 5. afiş M49 sepetini açar. Canlı Supabase'e dokunulmadı. ⏳ **Bekleyen:** kullanıcının görsel
  değerlendirmesi; gerçek telefon/Expo Go denemesi; Windows görsel referansları (`npm run test:e2e:update`). M51'e geçilmedi.
- **M53 (26 Ara) · mini sepet, kompakt bildirim, "P" harfinin kaldırılması:** uygulandı — `docs/M53_MINI_SEPET_VE_FIYAT.md`.
  Sepette ürün varken alt menünün üstünde sabit mini sepet çubuğu (M49 verisi, ikinci kayıt yok); "plana eklendi" bildirimi
  kompakt ve "Sepeti gör" sepeti açıyor; paket servis "P" işareti ve tekrarlayan fiyat açıklamaları merkezi bileşenden
  kaldırıldı, fiyat türü/kaynak/tarih yemek detayındaki bilgi düğmesinde. Sipariş penceresi bütün aktif yemek uygulamalarını
  listeliyor (GetirYemek pasif; açmak canlı kayıt değişikliği ve onay ister). Canlı Supabase'e dokunulmadı. M54'e geçilmedi.
- **M54 (26 Ara) · Expo gerektirmeyen QR ile normal mod paylaşımı:** betikler hazır, bilgisayara aktarıldı — `docs/M54_PAYLASIM.md`.
- **M55 (26 Ara) · Bütçe ve öğün öneri algoritması düzeltildi:** "480 ₺ altında ürün bulamadık" hatasının kök nedeni (içerik denetimindeki elemenin bütçe mesajıyla sunulması + dar ana yemek izin listesi) giderildi; merkezi uygunluk (`recommend`, `allergenExclusion`, `dishKind`), kahvaltı kuralı, çeşitlendirme, gerçek boş-sonuç nedenleri; afiş tutarı öneri sınırıyla aynı. Alerjen kuralı gevşetilmedi. Canlı Supabase'e dokunulmadı. M56'ya geçilmedi — `docs/M55_ONERI_ALGORITMASI.md`.
- **M55.1 + M56 (26 Ara) · Alerji/damak zevki ayrımı, merkezi alerjen değerlendirmesi, yeni yemek kartı, dinamik mini sepet, bütçe kartında plan satırı:** kart–detay alerjen tutarsızlığı giderildi (tek kaynak `lib/allergenCheck`); alerji sıkı, damak zevki yalnız sıralama; "İçeriği doğrulanmamış yemekler" inceleme alanı; mini sepet geniş/küçük/gizli; "Planın bütçeni … aşıyor". Canlı Supabase'e dokunulmadı. M57'ye geçilmedi — `docs/M56_ALERJEN_KART_SEPET_BUTCE.md`.
- **M57 + M57.1 (27 Ara) · Öneri alanı, alerjen araştırması, afişte günlük bütçe:** büyük uyarı kutusu ve "Diğer yemekleri incele" kaldırıldı; doğrulanmamış yemekler "Bütçene uygun diğer yemekler" başlığıyla doğrudan görünür. Baydöner'in resmî alerjen sayfasından 5 ürün doğrulandı (3 → 8 / 530); diğer işletmeler için resmî kaynak bulunamadı. Hamburgerli afiş iki tutarda da günlük bütçeyi gösterir. Canlı Supabase'e dokunulmadı. M58'e geçilmedi — `docs/M57_ONERI_ALERJEN_AFIS.md`, `docs/alerjen-arastirma/`.
- **M57.2 (27 Ara) · Alerjen sistemi kapanışı:** Favoriler, Planım ve Akıllı Sepet satırlarında kişisel uyarı; resmî listede yazmayan alerjen çapraz temas beyanı olmadıkça "İçeriği doğrula"; tercih değişince mevcut sepet/plan yeniden değerlendirilir (silme yok); ana sayfadaki açıklama satırı kaldırıldı. M58'e geçilmedi.
- **M57.3 (27 Ara) · Üç küçük düzeltme (kullanıcı isteği):** (1) "Öğünlerini planla" afişindeki yeşil tik: çizim başlamadan görünen nokta giderildi, tik daha erken ve tek harekette çizilir (`src/styles/m50.css`). (2) Kartlarda ve satırlarda "İçeriği doğrula" yazmaz — yalnız bilinen eşleşme ("içerir" / "içerebilir") yazar; yemek detayındaki uyarı ve öneri algoritması değişmedi. Yatay yemek kartları eşit yükseklikte, bütçe satırı alta sabit. (3) Sipariş platformları: Uber Eats Trendyol Go pasif, Getir Yemek etkin (yalnız genel sayfa; restoran bağlantıları pasif). Yerel veri + seed güncellendi; **canlı Supabase'e yazılmadı**, SQL `supabase/onay-bekleyen/20261227_getir_yemek_etkin_trendyol_pasif.sql` dosyasında onay bekliyor. 27.12'de getir.com/yemek adresine erişilemedi; 26.12 bulgusu (adres tgoyemek.com'a yönleniyor) yeniden doğrulanamadı.
- **GPS düzeltmesi (27 Ara) · Konumdan mahalle artık cihazda bulunuyor:** Neden çalışmıyordu: konum alınıyordu ama mahalleyi bulacak tek yol sunucudaki Nominatim'di ve o (kural gereği) kapalı; tarayıcıda/EXE'de sonuç hep "mahallen otomatik belirlenemedi" idi. Çözüm: 55 mahallenin sınırı uygulamaya eklendi (`src/data/mahalle-sinirlari.json` — OpenStreetMap, ODbL, 27.12.2026 tek seferlik indirildi; © OpenStreetMap katkıda bulunanlar) ve nokta cihazda karşılaştırılıyor (`src/lib/mahalleLocate.ts`). Konum bunun için hiçbir yere gönderilmez; Nominatim kapalı kalır. Konum yüksek doğrulukla, yalnız düğmeye basılınca bir kez sorulur; yalnız 3 ondalıklı konum saklanır; bulunan mahalle kullanıcı onaylamadan seçilmez. İlçenin merkeze 15 km'den uzak kırsal mahalleleri de artık kabul edilir. Doğrulama: adresi bilinen 6 işletmenin 6'sı kendi mahallesine düştü. Gerçek telefonda denenmedi.
  `NEYSEK_PAYLAS.bat` normal sürümü derler, sunucuyu ve paylaşım kapısını yalnız 127.0.0.1'de başlatır, Cloudflare Quick Tunnel ile
  geçici HTTPS adresi alır, güvenlik ve erişim denetimlerinden sonra QR ekranını açar (`NEYSEK_QR.png`, `NEYSEK_LINK.txt`).
  `NEYSEK_PAYLASIMI_KAPAT.bat` yalnız bu paylaşımın süreçlerini kapatır. Canlı RLS salt okunur incelendi (25/25 tablo açık).
  ⏳ **Doğrulanmadı:** gerçek tünel, Windows'ta BAT, gerçek telefon, kayıt/giriş ve iki kullanıcı yalıtımı. ⚠ Paylaşmadan önce
  belgedeki 6 maddeyi oku (bağlantı herkese açık, KVKK taslak, yapay zekâ kotası). Uygulama kaynağı değişmedi. M55'e geçilmedi.

