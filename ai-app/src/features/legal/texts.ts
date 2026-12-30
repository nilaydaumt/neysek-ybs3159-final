/**
 * NEYSEK? hukuki metinleri — TASLAK (üniversite projesi). Hukuki inceleme yapılmadan nihai kabul edilmemelidir.
 * Uygulamadaki ekranlar ve docs/KVKK_*.md dosyaları bu kaynaktan üretilir (scripts/legal-docs.mjs).
 * "[EKSİK: …]" ile işaretli bilgiler bilinmediği için UYDURULMAMIŞTIR; yayından önce doldurulmalıdır.
 */
import type { DocId } from '../../domain/types';

export const LEGAL_VERSION = '2026-12-25.1';

export interface LegalDoc {
  id: DocId;
  title: string;
  version: string;
  summary: string;
  sections: { h: string; p: string[] }[];
}

const DRAFT =
  'TASLAKTIR. Bu metin YBS3159 dersi kapsamında geliştirilen bir üniversite projesi için hazırlanmıştır; bir hukukçu tarafından incelenmeden yürürlüğe konmamalıdır.';
const CONTROLLER =
  '[EKSİK: Veri sorumlusunun adı/unvanı, açık adresi ve iletişim e-postası. SYNTAX proje ekibi tüzel kişi değildir; veri sorumlusunun kim olacağı (ör. proje yürütücüsü ya da üniversite) hukuken belirlenmelidir.]';

export const LEGAL: Record<DocId, LegalDoc> = {
  aydinlatma: {
    id: 'aydinlatma',
    title: 'KVKK Aydınlatma Metni',
    version: LEGAL_VERSION,
    summary:
      'Hesabın için e-posta adresin, görünen adın, bütçe ve harcama kayıtların, öğün planların, favorilerin ve tercihlerin işlenir. Veriler Supabase altyapısında (Frankfurt, Almanya) saklanır. Alerji/kaçınılan içerik bilgilerin ve GPS konumun sunucuya kaydedilmez. Verilerini uygulamadan görüntüleyebilir, dışa aktarabilir, düzeltebilir ve hesabını silebilirsin.',
    sections: [
      { h: 'Bu metin hakkında', p: [DRAFT, '6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) 10. maddesi ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ uyarınca bilgilendirme amacıyla hazırlanmıştır. Bu metin bir onay metni değildir; okuman için onay istenmez.'] },
      { h: '1. Veri sorumlusu', p: [CONTROLLER] },
      {
        h: '2. İşlenen kişisel veriler',
        p: [
          'Kimlik ve iletişim: e-posta adresi; görünen ad (kayıtta yazdığın ad; kimlik kaydında ve profilinde tutulur, profilden değiştirebilirsin).',
          'Hesap güvenliği: şifren Supabase Auth tarafından özetlenmiş (hash) olarak tutulur; NEYSEK tablolarında şifre bulunmaz. Oturum jetonları. Supabase Auth denetim kayıtları (giriş zamanı gibi; ücretsiz planda 24 saat tutulur).',
          'Uygulama kullanımı: günlük/haftalık bütçe, öğün dağılımı, harcama kayıtları (tutar, öğün, isteğe bağlı açıklama, restoran/ürün), öğün planı kalemleri (yemek, işletme, kayıt anındaki fiyat ve fiyat tarihi), favoriler, mutfak tercihleri, seçtiğin bölge (ör. "Kampüs çevresi"), başlangıç adımlarının durumu.',
          'Belge kayıtları: hangi belge sürümünün sana gösterildiği ya da kabul edildiği ve tarihi.',
          'Değerlendirmeler (isteğe bağlı): bir şubeye verdiğin 1–5 yıldız puanlar (genel, lezzet, fiyat-performans, hizmet, öğrenci dostu), yazılı yorumun ve tarihleri. Yazdığın değerlendirme, adının kısaltılmış hâliyle (ör. "Ayşe K.") herkese açık gösterilir; e-posta adresin ve hesap kimliğin gösterilmez. Uygunsuz bulduğun bir değerlendirmeyi bildirirsen bildirim nedenin ve tarihi kaydedilir.',
          'Güvenlik ve kötüye kullanımı önleme: NEYSEK sunucusu istek sınırı için IP adresini YALNIZ bellekte kısa süre tutar; yapay zekâ kota sayacında kimliğin geri döndürülemez biçimde (tuzlu SHA-256 özeti) saklanır. Sunucu günlüklerinde IP, e-posta, şifre ve jeton yazılmaz.',
          'İŞLENMEYENLER: telefon, T.C. kimlik no, doğum tarihi, adres, ödeme bilgisi. Alerji/kaçınılan içerik tercihlerin yalnız cihazında kalır, sunucuya gönderilmez. Konum iznini verirsen yaklaşık konumun (yaklaşık 100 m) yalnız mesafe sıralaması için sunucuya istek sırasında gönderilir; kaydedilmez. Telefon uygulamasında "Mevcut konumumu kullan"a basıp izin verirsen, mahalleni bulmak için aynı yaklaşık konum telefonunun işletim sistemi konum servisine (iPhone’da Apple, Android’de Google) bir kez sorulur; bu şirketler veriyi kendi gizlilik koşullarına göre işleyebilir ve sunucuları yurt dışında olabilir. NEYSEK bu servislere adını, e-postanı ya da hesap kimliğini göndermez. Sohbet asistanına yazdıkların kaydedilmez.',
        ],
      },
      {
        h: '3. İşleme amaçları',
        p: [
          'Hesabını oluşturmak, kimliğini doğrulamak ve oturumunu yönetmek.',
          'Bütçe planlama, harcama takibi, öğün planı ve favori hizmetlerini sunmak; verilerine farklı cihazlardan erişmeni sağlamak.',
          'Hizmetin güvenliğini sağlamak, kötüye kullanımı ve aşırı istekleri önlemek.',
          'Bu metnin sana sunulduğunu ve kullanım koşullarının kabul edildiğini ispatlayabilmek; başvurularını yanıtlamak.',
          'Değerlendirmeleri yayımlamak, şube puan ortalamalarını ve "Haftanın Öğrenci Dostu" seçimini hesaplamak; kötüye kullanımı (spam, hakaret) önlemek ve bildirimleri incelemek.',
        ],
      },
      {
        h: '4. Hukuki sebepler ve toplama yöntemi',
        p: [
          'Veriler, uygulamaya girdiğin bilgilerden ve uygulamayı kullanman sırasında elektronik ortamda otomatik yollarla toplanır.',
          'Hesap ve uygulama verileri: bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması (KVKK m.5/2-c).',
          'Güvenlik kayıtları: ilgili kişinin temel hak ve özgürlüklerine zarar vermemek kaydıyla veri sorumlusunun meşru menfaati (m.5/2-f).',
          'Belge kayıtları: hukuki yükümlülüğün yerine getirilmesi ve bir hakkın tesisi, kullanılması veya korunması (m.5/2-ç ve m.5/2-e).',
          'Şu an hiçbir işleme faaliyeti açık rızaya dayanmamaktadır. [HUKUKİ İNCELEME: hukuki sebeplerin her faaliyet için doğrulanması.]',
        ],
      },
      {
        h: '5. Aktarım (yurt dışı dahil)',
        p: [
          'Veriler, barındırma ve kimlik doğrulama hizmeti veren Supabase Inc.\'e (veri işleyen) aktarılır; proje veritabanı Avrupa Birliği - Frankfurt (Almanya) bölgesindedir. Bu nedenle bir yurt dışı aktarımdır (KVKK m.9). Doğrulama ve şifre sıfırlama e-postaları Supabase\'in e-posta altyapısı üzerinden gönderilir.',
          '[EKSİK: KVKK m.9 kapsamındaki uygun güvence. Bu metnin hazırlandığı tarihte Kurul tarafından ilan edilmiş bir yeterlilik kararı tespit edilemedi. Düzenli aktarım için Kurul\'un yayımladığı standart sözleşmenin (Veri Sorumlusundan Veri İşleyene) imzalanması ve imzadan itibaren 5 iş günü içinde Kurul\'a bildirilmesi gerekir. Bu adımlar TAMAMLANMAMIŞTIR; tamamlanmadan gerçek kullanıcı verisi işlenmemelidir.]',
          'Yapay zekâ asistanı (M38, isteğe bağlı): YALNIZ ayrıca açık rıza verirsen, asistana yazdığın mesaj, son birkaç mesajın ve o anki bütçe özetin (tutarlar, öğün adları, mutfak tercihlerin, seçtiğin mahalle adı) yanıt üretmek amacıyla Anthropic PBC\'nin Claude API hizmetine (veri işleyen; sunucuları yurt dışındadır) gönderilir. Adın, e-posta adresin, konum koordinatın, kaçındığın içerikler ve harcama açıklamaların gönderilmez. Rıza vermezsen ya da geri alırsan hiçbir sohbet içeriği yapay zekâ sağlayıcısına gönderilmez. Ayrıntı: Açık Rıza Metni — Yapay Zekâ Asistanı.',
          '[EKSİK / HUKUKİ İNCELEME: Anthropic\'e aktarım için KVKK m.9 kapsamındaki uygun güvence ve Anthropic\'in API verilerini saklama süresi doğrulanmalıdır.]',
          'Veriler yasal zorunluluk dışında üçüncü kişilerle paylaşılmaz, satılmaz ve reklam amacıyla kullanılmaz.',
        ],
      },
      {
        h: '6. Saklama süresi',
        p: [
          'Hesap verilerin hesabın açık olduğu sürece saklanır. Hesabını uygulamadan sildiğinde kimlik kaydın ve bağlı tüm verilerin (profil, bütçe, harcama, öğün planı, favori, değerlendirme ve yorumların, bildirimlerin, belge kayıtları) veritabanından hemen silinir; puan ortalamaları yeniden hesaplanır. Tek bir değerlendirmeni istediğin zaman silebilirsin.',
          '[DOĞRULANMALI: Supabase altyapı yedeklerinde silinen verinin kalabileceği süre.]',
        ],
      },
      {
        h: '7. Hakların (KVKK m.11)',
        p: [
          'Kişisel verilerinin işlenip işlenmediğini öğrenme; işlenmişse bilgi talep etme; işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme; yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme; eksik veya yanlış işlenmişse düzeltilmesini isteme; KVKK m.7 çerçevesinde silinmesini veya yok edilmesini isteme; düzeltme/silme işlemlerinin aktarıldığı üçüncü kişilere bildirilmesini isteme; münhasıran otomatik sistemlerle analiz edilmesi suretiyle aleyhine bir sonuç çıkmasına itiraz etme; kanuna aykırı işleme sebebiyle zarara uğraman hâlinde zararın giderilmesini talep etme.',
          'Uygulamada: Profil › Gizlilik ve güvenlik bölümünden verilerini görüntüleyebilir ve dışa aktarabilir; profil, bütçe ve harcamalarını düzeltebilir; hesabını silebilirsin.',
          'Başvurularını veri sorumlusuna yazılı olarak ya da kayıtlı elektronik posta, güvenli elektronik imza, mobil imza veya veri sorumlusuna daha önce bildirdiğin e-posta adresi ile iletebilirsin. Başvurular en geç 30 gün içinde ücretsiz sonuçlandırılır (KVKK m.13). Başvuru adresi: [EKSİK].',
        ],
      },
    ],
  },
  gizlilik: {
    id: 'gizlilik',
    title: 'Gizlilik Politikası',
    version: LEGAL_VERSION,
    summary: 'Hangi verinin nerede tutulduğu, nasıl korunduğu ve cihazında nelerin saklandığı.',
    sections: [
      { h: 'Bu metin hakkında', p: [DRAFT, 'Kişisel verilerin işlenmesine ilişkin yasal bilgilendirme KVKK Aydınlatma Metni\'ndedir. Bu politika teknik uygulamayı anlatır.'] },
      { h: 'Veri sorumlusu ve iletişim', p: [CONTROLLER] },
      {
        h: 'Veriler nerede?',
        p: [
          'Hesabın varsa: e-posta, görünen ad, bütçe, harcama, öğün planı, favori ve tercihlerin Supabase veritabanında (Frankfurt, Almanya) tutulur. Uygulama Supabase\'e doğrudan bağlanmaz; bütün istekler bilgisayarında çalışan NEYSEK sunucusundan geçer.',
          'Misafir olarak kullanıyorsan veriler yalnız bu cihazın tarayıcı deposunda kalır; sunucuya gönderilmez. Giriş yaptığında bu verilerin hesabına aktarılması yalnız sen "Aktar" dersen yapılır.',
          'Cihazında kalanlar: kaçınılan içerik/alerji tercihlerin, konum seçimin, oturumun yenileme jetonu ve hesabının çevrimdışı kopyası. Çıkış yaptığında hesabının bu cihazdaki kopyası ve jetonlar silinir.',
        ],
      },
      {
        h: 'Nasıl korunuyor?',
        p: [
          'Satır düzeyinde güvenlik (RLS): her kullanıcı yalnız kendi kayıtlarını okuyabilir ve değiştirebilir; kaydın sahibi oturum kimliğinden belirlenir, uygulamanın gönderdiği kimliğe güvenilmez.',
          'Kullanıcılar kendine yönetici yetkisi veremez; restoran, menü ve fiyat verilerini değiştiremez.',
          'Şifreler Supabase Auth tarafından özetlenerek saklanır; NEYSEK tablolarında, günlüklerinde ve paketlerinde şifre ya da jeton bulunmaz. Yönetim anahtarları kullanıcılara ve uygulama paketlerine dağıtılmaz.',
          'Hassas işlemler (şifre değiştirme, hesap silme) şifrenin yeniden doğrulanmasını gerektirir. Şifre değiştiğinde diğer cihazlardaki oturumlar, şifre sıfırlandığında tüm oturumlar kapatılır.',
          'Giriş, kayıt ve diğer istekler sınırlıdır (kaba kuvvet denemelerine karşı). Hata mesajları hesabın var olup olmadığını belli etmez.',
        ],
      },
      {
        h: 'Değerlendirmeler',
        p: [
          'Değerlendirme yazmak isteğe bağlıdır ve hesap gerektirir. Yıldızların, yorumun ve kısaltılmış adın herkese açık görünür; e-posta adresin ve hesap kimliğin görünmez. Bir şubeye tek değerlendirme yazabilir, istediğin zaman düzenleyebilir ya da silebilirsin.',
          'Yorumlar düz metin olarak saklanır ve gösterilir; HTML/kod kabul edilmez. Spam ve tekrarlar sınırlandırılır. Bildirilen yorumlar otomatik silinmez; incelemede gizlenen yorumlar listelerde ve puan ortalamalarında yer almaz.',
          'Puan ortalamaları ve "Haftanın Öğrenci Dostu" yalnız gerçek kullanıcı değerlendirmelerinden hesaplanır; örnek (sentetik) veriler bu sonuçlara karışmaz.',
        ],
      },
      { h: 'Çerezler ve izleme', p: ['NEYSEK çerez, reklam veya analiz aracı kullanmaz. Tarayıcı deposu yalnız uygulamanın çalışması için kullanılır.'] },
      {
        h: 'Konum',
        p: [
          'Konum izni isteğe bağlıdır; vermezsen mahalleni listeden elle seçebilirsin. Konumun yalnız sen "Mevcut konumumu kullan" düğmesine bastığında ve açıklamayı okuyup izin verdiğinde, o an için bir kez alınır. Arka planda konum takibi yapılmaz.',
          'Kesin koordinatın saklanmaz. Konumun yaklaşık 100 metreye yuvarlanır, yalnız cihazında tutulur ve yakındaki işletmeleri sıralamak için istekle birlikte NEYSEK sunucusuna gönderilir; sunucuda saklanmaz. Seçtiğin mahalle de yalnız cihazında durur; hesabına konum ya da mahalle kaydedilmez.',
          'Mahalle tespiti (telefon uygulaması): izin verirsen yuvarlanmış konumun, mahalle adını bulmak için telefonunun işletim sistemi konum servisine sorulur — iPhone\'da Apple, Android\'de Google. Bu, konumunun NEYSEK dışındaki bir sistem sağlayıcısı tarafından işlenmesi demektir; bu şirketler veriyi kendi gizlilik politikalarına göre işler ve sunucuları yurt dışında olabilir. NEYSEK onlara adını, e-postanı ya da hesap kimliğini iletmez. Dönen adres bilgisinden yalnız semt/ilçe adı kullanılır, cihazında Bandırma mahalle listesiyle eşleştirilir ve saklanmaz. Bulunan mahalle sana gösterilir; sen onaylamadan seçilmez. Eşleşme bulunamazsa mahalleni listeden seçersin.',
          'İzni telefonunun ayarlarından dilediğin zaman geri alabilirsin; o zaman yalnız elle mahalle seçimi kullanılır.',
        ],
      },
      {
        h: 'Yapay zekâ',
        p: [
          'Yemek Asistanı varsayılan olarak kural tabanlı çalışır ve mesajların hiçbir yapay zekâ sağlayıcısına gönderilmez.',
          'İstersen gerçek yapay zekâ ile sohbeti açabilirsin (açık rıza gerekir). Açarsan mesajın, son birkaç mesajın ve bütçe özetin NEYSEK sunucusu üzerinden Anthropic\'in Claude API hizmetine gönderilir; API anahtarı yalnız sunucuda durur, uygulamaya gömülmez. Sunucu, mesajlardaki e-posta, telefon ve koordinat benzeri bilgileri göndermeden önce ayıklar; adın, e-posta adresin, kaçındığın içerikler ve harcama açıklamaların gönderilmez. Mesaj içeriği NEYSEK sunucusunda saklanmaz ve günlüğe yazılmaz.',
          'Yapay zekânın yanıtındaki ürün ve fiyatlar NEYSEK kataloğundan doğrulanır; listede olmayan ürün ya da fiyat gösterilmez. Kullanım bütçesi dolduğunda ya da servis yanıt vermediğinde asistan kendiliğinden kural tabanlı çalışmaya döner.',
          'İznini Profil › Gizlilik ve güvenlik bölümünden istediğin zaman geri alabilirsin.',
        ],
      },
      { h: 'Değişiklikler', p: ['Bu politika değişirse sürüm tarihi güncellenir ve uygulamada yeni sürüm gösterilir.'] },
    ],
  },
  kullanim_kosullari: {
    id: 'kullanim_kosullari',
    title: 'Kullanım Koşulları',
    version: LEGAL_VERSION,
    summary: 'NEYSEK bir bütçe planlama prototipidir; sipariş ve ödeme yoktur, fiyatlar değişebilir, alerjen bilgisi garanti değildir.',
    sections: [
      { h: 'Bu metin hakkında', p: [DRAFT, 'Hesap oluşturarak bu koşulları kabul etmiş olursun. Kabul tarihin ve kabul ettiğin sürüm hesabında kaydedilir.'] },
      { h: 'Hizmet', p: ['NEYSEK? günlük ya da haftalık yemek bütçeni öğünlere dağıtmana, harcamalarını kaydetmene ve doğrulanmış menülerden seçim yapmana yardım eden bir karar destek uygulamasıdır. Sipariş, ödeme ve rezervasyon hizmeti sunmaz.'] },
      {
        h: 'Fiyat ve içerik bilgisi',
        p: [
          'Menü fiyatları kaynağı ve tarihiyle gösterilir; işletmeler fiyatlarını değiştirebilir. Planına kaydettiğin fiyat, kayıt anındaki fiyattır.',
          'Bazı işletmelerin servis ücreti gibi ek ücretleri nasıl uyguladığı belirsizdir (kişi, masa ya da sipariş başına olabilir). Bu tutarlar kesin toplam ya da kesin en kötü durum olarak gösterilmez; ödemeden önce işletmeye sor.',
          'Alerjen ve içerik bilgileri her zaman eksiksiz değildir; "Bilinmiyor" gösterilen ürün "içermez" anlamına gelmez. Alerjin varsa işletmeye mutlaka danış.',
          'Uygulama öğün atlamayı önermez; bütçe yetmediğinde daha uygun seçenekler ya da bütçe düzenlemesi önerir.',
        ],
      },
      {
        h: 'Hesabın',
        p: [
          'Uygulama 18 yaşını doldurmuş kullanıcılar içindir. [HUKUKİ İNCELEME: yaş sınırı ve küçüklerin kullanımı.]',
          'Şifreni kimseyle paylaşma; hesabındaki işlemlerden sen sorumlusun. Hesabını istediğin zaman uygulamadan silebilirsin.',
          'Hizmeti bozmaya, başkalarının verisine erişmeye, otomatik araçlarla aşırı istek göndermeye yönelik kullanım yasaktır.',
          'Değerlendirmeler kendi deneyimini yansıtmalıdır. Hakaret, nefret söylemi, reklam/spam, başkalarına ait kişisel bilgi ve işletmeyle ilgisiz içerik yazma. Bu tür değerlendirmeler bildirim üzerine incelenip gizlenebilir; gizlenen değerlendirmeler puanlara katılmaz.',
        ],
      },
      {
        h: 'Sorumluluk ve değişiklikler',
        p: [
          'Hizmet bir üniversite projesi kapsamında "olduğu gibi" sunulur; kesintisiz çalışacağı garanti edilmez. [HUKUKİ İNCELEME: sorumluluk sınırlaması ve tüketici mevzuatı.]',
          'Koşullar değişirse yeni sürüm uygulamada gösterilir; önemli değişikliklerde yeniden kabulün istenir.',
          'Uygulanacak hukuk: Türkiye Cumhuriyeti hukuku. [EKSİK: yetkili mahkeme / uyuşmazlık çözüm yolu ve iletişim adresi.]',
        ],
      },
    ],
  },
  acik_riza_yapay_zeka: {
    id: 'acik_riza_yapay_zeka',
    title: 'Açık Rıza Metni — Yapay Zekâ Asistanı (isteğe bağlı)',
    version: LEGAL_VERSION,
    summary: 'İsteğe bağlı: izin verirsen asistana yazdığın mesaj ve bütçe özetin yanıt üretmek için Anthropic\'in Claude hizmetine (yurt dışı) gönderilir. Vermezsen asistan kural tabanlı çalışır.',
    sections: [
      { h: 'Durum', p: [DRAFT, 'Bu izin İSTEĞE BAĞLIDIR. Yapay zekâ bağlantısı sunucuda açıksa Yemek Asistanı ekranında sana sorulur; sen izin vermedikçe hiçbir sohbet içeriği yapay zekâ sağlayıcısına gönderilmez.'] },
      {
        h: 'Neye izin vermiş olursun?',
        p: [
          'Sohbet asistanına yazdığın mesaj metninin, son birkaç mesajının ve o anki bütçe özetinin (günlük/haftalık bütçe, harcanan ve kalan tutarlar, öğün adları, planladığın yemekler, mutfak tercihlerin, seçtiğin mahalle adı) yanıt üretmek amacıyla Anthropic PBC\'nin Claude API hizmetine gönderilmesi. Anthropic\'in sunucuları yurt dışındadır (ABD).',
          'GÖNDERİLMEYENLER: adın, e-posta adresin, şifren, konum koordinatın, kaçındığın içerik/alerji tercihlerinin listesi ve harcamalarına yazdığın açıklamalar. Sunucu, mesajındaki e-posta, telefon ve koordinat benzeri bilgileri göndermeden önce ayıklar; yine de mesajına kişisel bilgi (ad, sağlık bilgisi vb.) YAZMA.',
          'İzin isteğe bağlıdır ve varsayılan olarak verilmemiştir. Vermezsen uygulamanın diğer bütün özellikleri ve kural tabanlı asistan aynen çalışır. İznini istediğin zaman Profil › Gizlilik ve güvenlik bölümünden geri alabilirsin.',
          '[HUKUKİ İNCELEME: 2024 değişikliğinden sonra KVKK m.9/6 uyarınca açık rıza ile yurt dışı aktarım yalnız arızi (düzenli olmayan) aktarımlar için öngörülmüştür. Sohbet isteklerinin düzenli aktarım sayılması hâlinde açık rıza tek başına yeterli olmayabilir; standart sözleşme vb. uygun güvence gerekebilir. Bu netleşmeden bağlantı açılmamalıdır.]',
        ],
      },
    ],
  },
};

export const LEGAL_ORDER: DocId[] = ['aydinlatma', 'gizlilik', 'kullanim_kosullari', 'acik_riza_yapay_zeka'];
