# NEYSEK · Yönetim paneli (Aşama 6.3)

## Açma

| Ortam | Komut | Adres |
|---|---|---|
| Geliştirme | 1. pencerede `npm run server`, 2. pencerede `npm run dev` | `http://localhost:5173/admin.html` |
| Derleme | `set "VITE_NEYSEK_API_URL=<sunucu adresi>"` ve ardından `npm run build:admin` | `dist-admin/web/` (sunucunun izinli kökeninden yayınlanmalı) |

- Panel normal uygulamadan **ayrı** derlenir; uygulama paketlerinde panel kodu ve `/api/admin/` uçları bulunmaz (`npm run check:demo-free` denetler).
- Migration 014 canlı veritabanına uygulandı (2026-11-28). Panelin kullanılabilmesi için yalnız ilk yöneticinin atanması kalıyor (aşağıda).

## Roller

| Rol | Yetki |
|---|---|
| `editor` | İşletme, şube, doğrulama, menü, fiyat, ek ücret, görsel, toplu aktarım, değerlendirme moderasyonu |
| `admin` | Editörün tüm yetkileri; ayrıca kullanıcı özeti, işlem geçmişi ve kalıcı silme (veritabanı düzeyinde) |

Rol, Supabase'de kullanıcının **`app_metadata.roles`** alanında tutulur.

- Bu alanı kullanıcı kendisi değiştiremez; `user_metadata` içinde "admin" yazmak da yetki vermez (testli).
- Uygulamada ya da panelde "kendini yönetici yapma" düğmesi yoktur.

## İlk yöneticinin atanması (güvenli yöntem)

Yeni anahtar oluşturulmaz, sabit şifre yoktur. Atamayı proje sahibi Supabase panelinden yapar:

1. Yönetici olacak kişi NEYSEK uygulamasında **normal hesap açar** ve e-postasını doğrular. Şifreyi kendisi belirler; kimseyle paylaşılmaz.
2. Proje sahibi Supabase Dashboard'da NEYSEK projesini seçer, **SQL Editor**'ı açar ve aşağıdaki sorguyu çalıştırır. Yalnız e-posta adresini değiştirir; editör için `'admin'` yerine `'editor'` yazar.

   ```sql
   update auth.users
      set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('roles', jsonb_build_array('admin'))
    where email = 'yonetici@ornek.edu.tr';
   ```
3. Kişi **çıkış yapıp yeniden giriş** yapar. Rol, yeni oturum jetonunda yer alır.
4. Rolü kaldırmak için aynı sorguda `jsonb_build_array()` (boş liste) yazılır.

Rol atamaları ve kaldırmaları panelden yapılmaz; bilinçli olarak yalnız proje sahibinin Supabase erişimine bırakılmıştır.

## Güvenlik özeti

- **Üç katmanlı yetki.**
  1. Arayüz yalnız gösterim içindir.
  2. Sunucu her istekte oturumu Supabase'e doğrulatır ve rolü kontrol eder.
  3. Veritabanı, işlemi **yöneticinin kendi jetonuyla** RLS ve tetikleyicilerle yeniden denetler.

  Sunucu ayrıcalıklı (secret) anahtar kullanmaz.
- **İşlem geçmişi** (`admin_audit_log`).
  - Yetkili her ekleme, güncelleme ve silmeyi tetikleyici yazar; atlanamaz.
  - Kayıtlar değiştirilemez ve silinemez, admin bile doğrudan yazamaz.
  - Gizleme ve arşivleme gerekçeleri not olarak eklenir.
  - Kullanıcı yorum metni ve kimliği geçmişe kopyalanmaz.
- **Yayın.**
  - Yeni işletme ve şube **taslak** başlar.
  - Doğrulanmamış ya da kaynaksız şube yayınlanamaz (veritabanı engeli).
  - Yalnız OSM ya da rehber kaydı "doğrulandı" sayılmaz.
- **Silme.**
  - Panelde kalıcı silme yoktur; arşivleme geri alınabilir.
  - Kalıcı silme veritabanında yalnız admin'e açıktır.
- **Değerlendirmeler.**
  - Yönetici başka bir kullanıcı adına değerlendirme yazamaz, puanı ya da yorumu değiştiremez, değerlendirmeyi silemez.
  - Yalnız gerekçeyle gizleyip yeniden görünür yapabilir.
  - Sentetik (sunum) değerlendirmeler moderasyon listelerine alınmaz ve gerçeğe çevrilemez.
- **Fiyat.**
  - Yeni fiyat yeni kayıttır; geçmiş korunur.
  - Doğrulanmamış ya da teyitsiz kaynaklı fiyat menüde uyarıyla görünür, **bütçe önerilerine girmez**.
  - Uygulama birimi belirsiz ek ücret (Callia "Servis ücreti" gibi) açıklama ister. Bu ücret kesin toplam ya da garantili en kötü durum olarak hesaplanmaz.
- **Toplu aktarım.**
  - Excel (.xlsx) ya da CSV kullanılır; dosya tarayıcıda okunur.
  - Sunucu satırları yeniden doğrular. Önizleme şunları gösterir: hatalı satırlar, dosya içi tekrarlar, mevcut ürün eşleşmeleri, fiyat değişiklikleri.
  - Onay ve önizleme özeti eşleşmeden uygulanmaz.
  - Uygulama **tek veritabanı işlemidir**: bir satır hata verirse hiçbir değişiklik kalmaz.
- **Görseller.**
  - Tarayıcıda WebP'ye çevrilir ve küçültülür.
  - Sunucu dosya imzasını ve boyutları baytlardan doğrular: yalnız WebP, en çok 600 KB, 64–4096 piksel.
  - Lisans ya da izin bilgisi zorunludur; işletmenin gerçek fotoğrafı için kaynak bağlantısı da zorunludur.
  - "Temsili" ve "gerçek" ayrımı kayıtta tutulur.
  - Görseller NEYSEK sunucusu üzerinden (`/api/media/<id>`) sunulur; depolama adresi istemciye verilmez.
- **Kişisel veri.**
  - Kullanıcı özeti yalnız admin'e açıktır.
  - E-postalar maskelidir (`a***@alan.com`).
  - Şifre, harcama, bütçe ve plan bilgisi yoktur.
- **Panel oturumu.**
  - Uygulama oturumundan ayrıdır.
  - Erişim jetonu bellekte, yenileme jetonu yalnız sekmenin oturum deposunda tutulur; sekme kapanınca silinir.

## Testler

| Katman | Dosya | İçerik |
|---|---|---|
| Veritabanı | `supabase/tests/50_admin.sql` | Roller, RLS, yayın engeli, arşiv ve geri alma, işlem geçmişi, toplu aktarımın geri alınması, moderasyon kısıtları, görsel kuralları |
| Sunucu | `server/tests/admin.test.ts` | Yetki (401/403), girdi doğrulama, fiyat geçmişi, önizleme ve onay, görsel doğrulama, moderasyon |
| Dosya okuma | `tests/admin-import.test.ts` | CSV, Excel, fiyat biçimleri, tekrar ve önizleme |

Veritabanı testleri `npm run db:verify` ile çalışır.
