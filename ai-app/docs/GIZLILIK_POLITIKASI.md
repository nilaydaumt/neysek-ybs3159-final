# Gizlilik Politikası

> **TASLAK · sürüm 2026-12-25.1** — Üniversite projesi için hazırlanmıştır; hukuki inceleme gerektirir. Bu dosya `src/features/legal/texts.ts` kaynağından üretilir (`node scripts/legal-docs.ts`); uygulamada gösterilen metinle aynıdır.

**Özet:** Hangi verinin nerede tutulduğu, nasıl korunduğu ve cihazında nelerin saklandığı.

## Bu metin hakkında

TASLAKTIR. Bu metin YBS3159 dersi kapsamında geliştirilen bir üniversite projesi için hazırlanmıştır; bir hukukçu tarafından incelenmeden yürürlüğe konmamalıdır.

Kişisel verilerin işlenmesine ilişkin yasal bilgilendirme KVKK Aydınlatma Metni'ndedir. Bu politika teknik uygulamayı anlatır.

## Veri sorumlusu ve iletişim

[EKSİK: Veri sorumlusunun adı/unvanı, açık adresi ve iletişim e-postası. SYNTAX proje ekibi tüzel kişi değildir; veri sorumlusunun kim olacağı (ör. proje yürütücüsü ya da üniversite) hukuken belirlenmelidir.]

## Veriler nerede?

Hesabın varsa: e-posta, görünen ad, bütçe, harcama, öğün planı, favori ve tercihlerin Supabase veritabanında (Frankfurt, Almanya) tutulur. Uygulama Supabase'e doğrudan bağlanmaz; bütün istekler bilgisayarında çalışan NEYSEK sunucusundan geçer.

Misafir olarak kullanıyorsan veriler yalnız bu cihazın tarayıcı deposunda kalır; sunucuya gönderilmez. Giriş yaptığında bu verilerin hesabına aktarılması yalnız sen "Aktar" dersen yapılır.

Cihazında kalanlar: kaçınılan içerik/alerji tercihlerin, konum seçimin, oturumun yenileme jetonu ve hesabının çevrimdışı kopyası. Çıkış yaptığında hesabının bu cihazdaki kopyası ve jetonlar silinir.

## Nasıl korunuyor?

Satır düzeyinde güvenlik (RLS): her kullanıcı yalnız kendi kayıtlarını okuyabilir ve değiştirebilir; kaydın sahibi oturum kimliğinden belirlenir, uygulamanın gönderdiği kimliğe güvenilmez.

Kullanıcılar kendine yönetici yetkisi veremez; restoran, menü ve fiyat verilerini değiştiremez.

Şifreler Supabase Auth tarafından özetlenerek saklanır; NEYSEK tablolarında, günlüklerinde ve paketlerinde şifre ya da jeton bulunmaz. Yönetim anahtarları kullanıcılara ve uygulama paketlerine dağıtılmaz.

Hassas işlemler (şifre değiştirme, hesap silme) şifrenin yeniden doğrulanmasını gerektirir. Şifre değiştiğinde diğer cihazlardaki oturumlar, şifre sıfırlandığında tüm oturumlar kapatılır.

Giriş, kayıt ve diğer istekler sınırlıdır (kaba kuvvet denemelerine karşı). Hata mesajları hesabın var olup olmadığını belli etmez.

## Değerlendirmeler

Değerlendirme yazmak isteğe bağlıdır ve hesap gerektirir. Yıldızların, yorumun ve kısaltılmış adın herkese açık görünür; e-posta adresin ve hesap kimliğin görünmez. Bir şubeye tek değerlendirme yazabilir, istediğin zaman düzenleyebilir ya da silebilirsin.

Yorumlar düz metin olarak saklanır ve gösterilir; HTML/kod kabul edilmez. Spam ve tekrarlar sınırlandırılır. Bildirilen yorumlar otomatik silinmez; incelemede gizlenen yorumlar listelerde ve puan ortalamalarında yer almaz.

Puan ortalamaları ve "Haftanın Öğrenci Dostu" yalnız gerçek kullanıcı değerlendirmelerinden hesaplanır; örnek (sentetik) veriler bu sonuçlara karışmaz.

## Çerezler ve izleme

NEYSEK çerez, reklam veya analiz aracı kullanmaz. Tarayıcı deposu yalnız uygulamanın çalışması için kullanılır.

## Konum

Konum izni isteğe bağlıdır; vermezsen mahalleni listeden elle seçebilirsin. Konumun yalnız sen "Mevcut konumumu kullan" düğmesine bastığında ve açıklamayı okuyup izin verdiğinde, o an için bir kez alınır. Arka planda konum takibi yapılmaz.

Kesin koordinatın saklanmaz. Konumun yaklaşık 100 metreye yuvarlanır, yalnız cihazında tutulur ve yakındaki işletmeleri sıralamak için istekle birlikte NEYSEK sunucusuna gönderilir; sunucuda saklanmaz. Seçtiğin mahalle de yalnız cihazında durur; hesabına konum ya da mahalle kaydedilmez.

Mahalle tespiti (telefon uygulaması): izin verirsen yuvarlanmış konumun, mahalle adını bulmak için telefonunun işletim sistemi konum servisine sorulur — iPhone'da Apple, Android'de Google. Bu, konumunun NEYSEK dışındaki bir sistem sağlayıcısı tarafından işlenmesi demektir; bu şirketler veriyi kendi gizlilik politikalarına göre işler ve sunucuları yurt dışında olabilir. NEYSEK onlara adını, e-postanı ya da hesap kimliğini iletmez. Dönen adres bilgisinden yalnız semt/ilçe adı kullanılır, cihazında Bandırma mahalle listesiyle eşleştirilir ve saklanmaz. Bulunan mahalle sana gösterilir; sen onaylamadan seçilmez. Eşleşme bulunamazsa mahalleni listeden seçersin.

İzni telefonunun ayarlarından dilediğin zaman geri alabilirsin; o zaman yalnız elle mahalle seçimi kullanılır.

## Yapay zekâ

Yemek Asistanı varsayılan olarak kural tabanlı çalışır ve mesajların hiçbir yapay zekâ sağlayıcısına gönderilmez.

İstersen gerçek yapay zekâ ile sohbeti açabilirsin (açık rıza gerekir). Açarsan mesajın, son birkaç mesajın ve bütçe özetin NEYSEK sunucusu üzerinden Anthropic'in Claude API hizmetine gönderilir; API anahtarı yalnız sunucuda durur, uygulamaya gömülmez. Sunucu, mesajlardaki e-posta, telefon ve koordinat benzeri bilgileri göndermeden önce ayıklar; adın, e-posta adresin, kaçındığın içerikler ve harcama açıklamaların gönderilmez. Mesaj içeriği NEYSEK sunucusunda saklanmaz ve günlüğe yazılmaz.

Yapay zekânın yanıtındaki ürün ve fiyatlar NEYSEK kataloğundan doğrulanır; listede olmayan ürün ya da fiyat gösterilmez. Kullanım bütçesi dolduğunda ya da servis yanıt vermediğinde asistan kendiliğinden kural tabanlı çalışmaya döner.

İznini Profil › Gizlilik ve güvenlik bölümünden istediğin zaman geri alabilirsin.

## Değişiklikler

Bu politika değişirse sürüm tarihi güncellenir ve uygulamada yeni sürüm gösterilir.

