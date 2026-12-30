# KVKK Aydınlatma Metni

> **TASLAK · sürüm 2026-12-25.1** — Üniversite projesi için hazırlanmıştır; hukuki inceleme gerektirir. Bu dosya `src/features/legal/texts.ts` kaynağından üretilir (`node scripts/legal-docs.ts`); uygulamada gösterilen metinle aynıdır.

**Özet:** Hesabın için e-posta adresin, görünen adın, bütçe ve harcama kayıtların, öğün planların, favorilerin ve tercihlerin işlenir. Veriler Supabase altyapısında (Frankfurt, Almanya) saklanır. Alerji/kaçınılan içerik bilgilerin ve GPS konumun sunucuya kaydedilmez. Verilerini uygulamadan görüntüleyebilir, dışa aktarabilir, düzeltebilir ve hesabını silebilirsin.

## Bu metin hakkında

TASLAKTIR. Bu metin YBS3159 dersi kapsamında geliştirilen bir üniversite projesi için hazırlanmıştır; bir hukukçu tarafından incelenmeden yürürlüğe konmamalıdır.

6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) 10. maddesi ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ uyarınca bilgilendirme amacıyla hazırlanmıştır. Bu metin bir onay metni değildir; okuman için onay istenmez.

## 1. Veri sorumlusu

[EKSİK: Veri sorumlusunun adı/unvanı, açık adresi ve iletişim e-postası. SYNTAX proje ekibi tüzel kişi değildir; veri sorumlusunun kim olacağı (ör. proje yürütücüsü ya da üniversite) hukuken belirlenmelidir.]

## 2. İşlenen kişisel veriler

Kimlik ve iletişim: e-posta adresi; görünen ad (kayıtta yazdığın ad; kimlik kaydında ve profilinde tutulur, profilden değiştirebilirsin).

Hesap güvenliği: şifren Supabase Auth tarafından özetlenmiş (hash) olarak tutulur; NEYSEK tablolarında şifre bulunmaz. Oturum jetonları. Supabase Auth denetim kayıtları (giriş zamanı gibi; ücretsiz planda 24 saat tutulur).

Uygulama kullanımı: günlük/haftalık bütçe, öğün dağılımı, harcama kayıtları (tutar, öğün, isteğe bağlı açıklama, restoran/ürün), öğün planı kalemleri (yemek, işletme, kayıt anındaki fiyat ve fiyat tarihi), favoriler, mutfak tercihleri, seçtiğin bölge (ör. "Kampüs çevresi"), başlangıç adımlarının durumu.

Belge kayıtları: hangi belge sürümünün sana gösterildiği ya da kabul edildiği ve tarihi.

Değerlendirmeler (isteğe bağlı): bir şubeye verdiğin 1–5 yıldız puanlar (genel, lezzet, fiyat-performans, hizmet, öğrenci dostu), yazılı yorumun ve tarihleri. Yazdığın değerlendirme, adının kısaltılmış hâliyle (ör. "Ayşe K.") herkese açık gösterilir; e-posta adresin ve hesap kimliğin gösterilmez. Uygunsuz bulduğun bir değerlendirmeyi bildirirsen bildirim nedenin ve tarihi kaydedilir.

Güvenlik ve kötüye kullanımı önleme: NEYSEK sunucusu istek sınırı için IP adresini YALNIZ bellekte kısa süre tutar; yapay zekâ kota sayacında kimliğin geri döndürülemez biçimde (tuzlu SHA-256 özeti) saklanır. Sunucu günlüklerinde IP, e-posta, şifre ve jeton yazılmaz.

İŞLENMEYENLER: telefon, T.C. kimlik no, doğum tarihi, adres, ödeme bilgisi. Alerji/kaçınılan içerik tercihlerin yalnız cihazında kalır, sunucuya gönderilmez. Konum iznini verirsen yaklaşık konumun (yaklaşık 100 m) yalnız mesafe sıralaması için sunucuya istek sırasında gönderilir; kaydedilmez. Telefon uygulamasında "Mevcut konumumu kullan"a basıp izin verirsen, mahalleni bulmak için aynı yaklaşık konum telefonunun işletim sistemi konum servisine (iPhone’da Apple, Android’de Google) bir kez sorulur; bu şirketler veriyi kendi gizlilik koşullarına göre işleyebilir ve sunucuları yurt dışında olabilir. NEYSEK bu servislere adını, e-postanı ya da hesap kimliğini göndermez. Sohbet asistanına yazdıkların kaydedilmez.

## 3. İşleme amaçları

Hesabını oluşturmak, kimliğini doğrulamak ve oturumunu yönetmek.

Bütçe planlama, harcama takibi, öğün planı ve favori hizmetlerini sunmak; verilerine farklı cihazlardan erişmeni sağlamak.

Hizmetin güvenliğini sağlamak, kötüye kullanımı ve aşırı istekleri önlemek.

Bu metnin sana sunulduğunu ve kullanım koşullarının kabul edildiğini ispatlayabilmek; başvurularını yanıtlamak.

Değerlendirmeleri yayımlamak, şube puan ortalamalarını ve "Haftanın Öğrenci Dostu" seçimini hesaplamak; kötüye kullanımı (spam, hakaret) önlemek ve bildirimleri incelemek.

## 4. Hukuki sebepler ve toplama yöntemi

Veriler, uygulamaya girdiğin bilgilerden ve uygulamayı kullanman sırasında elektronik ortamda otomatik yollarla toplanır.

Hesap ve uygulama verileri: bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması (KVKK m.5/2-c).

Güvenlik kayıtları: ilgili kişinin temel hak ve özgürlüklerine zarar vermemek kaydıyla veri sorumlusunun meşru menfaati (m.5/2-f).

Belge kayıtları: hukuki yükümlülüğün yerine getirilmesi ve bir hakkın tesisi, kullanılması veya korunması (m.5/2-ç ve m.5/2-e).

Şu an hiçbir işleme faaliyeti açık rızaya dayanmamaktadır. [HUKUKİ İNCELEME: hukuki sebeplerin her faaliyet için doğrulanması.]

## 5. Aktarım (yurt dışı dahil)

Veriler, barındırma ve kimlik doğrulama hizmeti veren Supabase Inc.'e (veri işleyen) aktarılır; proje veritabanı Avrupa Birliği - Frankfurt (Almanya) bölgesindedir. Bu nedenle bir yurt dışı aktarımdır (KVKK m.9). Doğrulama ve şifre sıfırlama e-postaları Supabase'in e-posta altyapısı üzerinden gönderilir.

[EKSİK: KVKK m.9 kapsamındaki uygun güvence. Bu metnin hazırlandığı tarihte Kurul tarafından ilan edilmiş bir yeterlilik kararı tespit edilemedi. Düzenli aktarım için Kurul'un yayımladığı standart sözleşmenin (Veri Sorumlusundan Veri İşleyene) imzalanması ve imzadan itibaren 5 iş günü içinde Kurul'a bildirilmesi gerekir. Bu adımlar TAMAMLANMAMIŞTIR; tamamlanmadan gerçek kullanıcı verisi işlenmemelidir.]

Yapay zekâ asistanı (M38, isteğe bağlı): YALNIZ ayrıca açık rıza verirsen, asistana yazdığın mesaj, son birkaç mesajın ve o anki bütçe özetin (tutarlar, öğün adları, mutfak tercihlerin, seçtiğin mahalle adı) yanıt üretmek amacıyla Anthropic PBC'nin Claude API hizmetine (veri işleyen; sunucuları yurt dışındadır) gönderilir. Adın, e-posta adresin, konum koordinatın, kaçındığın içerikler ve harcama açıklamaların gönderilmez. Rıza vermezsen ya da geri alırsan hiçbir sohbet içeriği yapay zekâ sağlayıcısına gönderilmez. Ayrıntı: Açık Rıza Metni — Yapay Zekâ Asistanı.

[EKSİK / HUKUKİ İNCELEME: Anthropic'e aktarım için KVKK m.9 kapsamındaki uygun güvence ve Anthropic'in API verilerini saklama süresi doğrulanmalıdır.]

Veriler yasal zorunluluk dışında üçüncü kişilerle paylaşılmaz, satılmaz ve reklam amacıyla kullanılmaz.

## 6. Saklama süresi

Hesap verilerin hesabın açık olduğu sürece saklanır. Hesabını uygulamadan sildiğinde kimlik kaydın ve bağlı tüm verilerin (profil, bütçe, harcama, öğün planı, favori, değerlendirme ve yorumların, bildirimlerin, belge kayıtları) veritabanından hemen silinir; puan ortalamaları yeniden hesaplanır. Tek bir değerlendirmeni istediğin zaman silebilirsin.

[DOĞRULANMALI: Supabase altyapı yedeklerinde silinen verinin kalabileceği süre.]

## 7. Hakların (KVKK m.11)

Kişisel verilerinin işlenip işlenmediğini öğrenme; işlenmişse bilgi talep etme; işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme; yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme; eksik veya yanlış işlenmişse düzeltilmesini isteme; KVKK m.7 çerçevesinde silinmesini veya yok edilmesini isteme; düzeltme/silme işlemlerinin aktarıldığı üçüncü kişilere bildirilmesini isteme; münhasıran otomatik sistemlerle analiz edilmesi suretiyle aleyhine bir sonuç çıkmasına itiraz etme; kanuna aykırı işleme sebebiyle zarara uğraman hâlinde zararın giderilmesini talep etme.

Uygulamada: Profil › Gizlilik ve güvenlik bölümünden verilerini görüntüleyebilir ve dışa aktarabilir; profil, bütçe ve harcamalarını düzeltebilir; hesabını silebilirsin.

Başvurularını veri sorumlusuna yazılı olarak ya da kayıtlı elektronik posta, güvenli elektronik imza, mobil imza veya veri sorumlusuna daha önce bildirdiğin e-posta adresi ile iletebilirsin. Başvurular en geç 30 gün içinde ücretsiz sonuçlandırılır (KVKK m.13). Başvuru adresi: [EKSİK].

