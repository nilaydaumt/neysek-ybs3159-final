# NEYSEK · Hesap sistemi kurulumu (Aşama 6)

Bu belge hesap sisteminin nasıl çalıştığını, Supabase panelinde **sizin** yapmanız gereken ayarları ve ücretsiz plan e-posta sınırlarını anlatır.

## 1. Nasıl çalışır?

- Uygulama Supabase'e **doğrudan bağlanmaz**. Kayıt, giriş ve bütün kişisel veri istekleri bilgisayardaki NEYSEK sunucusundan (`npm run server`) geçer.
- Sunucu kişisel veriye Supabase'e **kullanıcının kendi oturum jetonuyla** gider. Bu yüzden satır düzeyinde güvenlik (RLS) her istekte uygulanır: herkes yalnız kendi satırlarını görür ve değiştirir. Kişisel veri için gizli (secret/service_role) anahtar **kullanılmaz**.
- Kaydın sahibi oturumdan belirlenir. Uygulamanın gönderdiği `user_id` yok sayılır; veritabanı tetikleyicisi bu alanı `auth.uid()` ile ezer.
- Hesap silme: sunucu şifreyi yeniden doğrular, ardından kullanıcının kendi jetonuyla `delete_own_account()` işlevini çağırır. İşlev yalnız çağıranın kaydını siler; bağlı bütün veriler zincirleme silinir. **Yeni yönetim anahtarı gerekmez, oluşturulmadı.**
- Oturum: erişim jetonu yalnız bellekte tutulur. Yenileme jetonu cihazda saklanır ki oturum açık kalsın. Çıkışta jetonlar ve hesabın cihazdaki kopyası silinir. Her hesabın cihazdaki verisi ayrı bir anahtarda tutulur, bu yüzden bir hesabın verisi başka hesapta görünmez.

## 2. Ücretsiz plan e-posta sınırları (resmî kaynak, 27.11.2026'da kontrol edildi)

| Konu | Değer | Kaynak |
|---|---|---|
| Yerleşik e-posta servisi kime gönderir? | **Yalnız Supabase organizasyonundaki ekip üyelerinin adreslerine.** Diğer adresler "Email address not authorized" hatası alır. | supabase.com/docs/guides/auth/auth-smtp |
| Yerleşik servis gönderim sınırı | **Saatte 2 e-posta** (proje geneli; haber verilmeden değişebilir) | auth-smtp, auth/rate-limits |
| Üretim için uygun mu? | Hayır. "Best-effort", SLA yok; deneme ve ekip içi test için. | auth-smtp |
| Özel SMTP | Ücretsiz planda kullanılabilir; varsayılan sınır saatte 30 e-posta (panelden değiştirilebilir) | auth-smtp, pricing |
| Aylık aktif kullanıcı | 50.000 | supabase.com/pricing |
| Auth denetim kayıtları | 24 saat tutulur | pricing |
| Pasiflik | 1 hafta hareketsiz kalan ücretsiz proje duraklatılır | pricing |

**Sonuç (dürüst değerlendirme):** Yerleşik e-posta servisiyle, ekip üyesi olmayan bir öğrenci kayıt olduğunda **doğrulama e-postası ona ulaşmaz**. E-posta doğrulaması açıkken bu kişi giriş yapamaz. Şifre sıfırlama e-postası da aynı nedenle yalnız ekip üyelerine gider. Yani ücretsiz plan, **gerçek kullanıcılar için yetersizdir**. E-posta doğrulaması bu yüzden kapatılmadı (güvenlik gereği).

Ücretli hizmet satın almadan seçenekler (karar sizin):

1. **Test hesapları:** Panelde *Authentication → Users → Add user → Create new user* ile **"Auto Confirm User"** işaretli test hesabı oluşturun. E-posta gerekmez. Test e-postalarını gerçek kişilerden ayırmak için `test+…@` gibi bir önek kullanın ve `docs/FINAL_KULLANICI_TESTLERI.md` tablosuna yazın.
2. **Ücretsiz katmanı olan bir SMTP sağlayıcısı:** Supabase panelinde *Authentication → Emails → SMTP Settings* bölümüne bağlanır. Bunun için sağlayıcıda sizin hesap açmanız gerekir. Hesap açmadım; hangi sağlayıcının ücretsiz katmanının yeterli olduğu ayrıca doğrulanmalıdır.
3. **Ekip üyesi adresleri:** Yalnız proje ekibinin adresleri yerleşik servisle e-posta alabilir. Test kullanıcılarını Supabase organizasyonuna eklemeyin, çünkü bu onlara yönetim paneline erişim verir.

## 3. Supabase panelinde yapmanız gerekenler

Bu ayarlar bu oturumdan **doğrulanamadı**. Paneli siz açıp kontrol etmelisiniz.

1. **Authentication → Sign In / Providers → Email:** *Enable email provider* açık olmalı. **Confirm email AÇIK kalsın.**
2. **Authentication → URL Configuration:**
   - *Redirect URLs* listesine şunu ekleyin: `http://localhost:8787/auth/callback`. Sunucu farklı bir portta çalışıyorsa portu değiştirin ve `server/.env` dosyasındaki `AUTH_REDIRECT_URL` değerini aynısı yapın.
   - *Site URL* alanına da aynı adresi yazabilirsiniz (isteğe bağlı). Bu, doğrulama bağlantısının açılacağı varsayılan adrestir.
3. **(İsteğe bağlı) Koddan doğrulama:** *Authentication → Emails → Templates* bölümünde "Confirm signup" ve "Reset password" şablonlarına `{{ .Token }}` ekleyin. Kullanıcı e-postadaki 6 haneli kodu uygulamaya yazarak da doğrulama/sıfırlama yapabilir. Eklemezseniz bağlantı yöntemi çalışır, kod kutusu kullanılmaz.
4. **Sağlayıcılar:** Google/Apple girişi **açılmadı**; kapalı kalsın.

## 4. Bağlantı dönüş sayfası (`/auth/callback`)

E-postadaki bağlantı `http://localhost:8787/auth/callback#…` adresine döner. Bu küçük sayfa NEYSEK sunucusu tarafından sunulur.

- Bağlantıdaki bilgiyi adres çubuğundan hemen siler.
- E-posta doğrulamasında "doğrulandı" der ve açılan geçici oturumu kapatır.
- Şifre sıfırlamada yeni şifre formunu gösterir. Şifre değişince tüm oturumlar kapatılır.
- Sıkı içerik güvenlik politikası (CSP) kullanır. Dış kaynak yüklemez.

Bağlantının çalışması için NEYSEK sunucusu açık olmalıdır, ve bağlantı sunucunun çalıştığı bilgisayarda açılmalıdır.

## 5. Bilinen sınırlar

- Ücretsiz yerleşik e-posta servisinin sınırları yukarıda anlatıldı. Gerçek e-posta gönderimi bu oturumda **test edilmedi**.
- Uygulama paylaşım dosyası (`NEYSEK.html`) `file://` ile açıldığında tarayıcı yerel sunucuya isteği engelleyebilir. Hesap özelliklerini `npm run dev` ya da EXE paketi üzerinden deneyin; bu durumun EXE paketinde ayrıca denenmesi gerekir.
- KVKK: Supabase (Frankfurt) yurt dışı aktarımdır. Standart sözleşme imzalanıp Kurul'a bildirilmeden gerçek kullanıcı verisi işlenmemelidir (bkz. `docs/KVKK_AYDINLATMA_METNI.md` §5).
