# NEYSEK? CRM

**Bandırma Onyedi Eylül Üniversitesi · YBS3159 Üretici Yapay Zekâ · CRM teslimi**

> **Ortak depoya aktarım**  
> Bu kaynak kodu yerel demo sürümüne aittir. Ortak depoda bağlantılı bir CRM varsa mevcut `crm/` klasörünün üzerine yazmayın. Uygulama dosyalarını koruyun ve README değişikliklerini birleştirin. [Entegrasyon açıklaması](../docs/crm-entegrasyon-aciklamasi.md) iki sürümün kapsamını gösterir.

**Hızlı demo** — Bu klasördeki [NEYSEK_CRM_Final_Enterprise_Tested.html](NEYSEK_CRM_Final_Enterprise_Tested.html) dosyasını Chrome ile açın. Terminal, internet ve API anahtarı gerekmez.

**Supabase entegre sürüm** — [NEYSEK_CRM_Supabase_Entegre.html](NEYSEK_CRM_Supabase_Entegre.html) dosyasını Chrome ile açın ve bağlantı formunu doldurun:

1. **Project URL:** `https://….supabase.co` biçimindeki proje adresi.
2. **Publishable key:** Supabase'in herkese açık anahtarı. Gizli (secret / service_role) anahtar kabul edilmez.
3. **E-posta ve şifre:** Supabase'de `app_metadata.roles` alanına `crm` (ya da `admin`) rolü atanmış bir hesap.

Veritabanında [`../database/supabase-semasi.sql`](../database/supabase-semasi.sql) içindeki `crm_app_customers` fonksiyonu kurulu olmalıdır. Bu sürüm sentetik portföyün yanında, uygulamaya kayıt olan kullanıcıların yalnız görünen adını ve kayıt tarihini gösterir; bu kayıtlar grafik ve analizlere katılmaz. Şifre ve anahtar dosyada saklanmaz.

[Test raporu](../docs/crm-test-raporu.md) · [Teknik belge](../docs/crm-teknik-dokumantasyon.md) · [CRM istemleri · PDF](../docs/crm-istemleri.pdf) · [Markdown](../docs/crm-istemleri.md)

## 1. NEYSEK? CRM sistemi nedir?

NEYSEK? yemek keşfi ve günlük bütçe planlama girişiminin müşteri ilişkileri uygulamasıdır. Bir öğrencinin ilk planından tekrar kullanımına, bir işletmenin ilk temasından listelenmesine kadar farklı ilişkileri tek arayüzde izlemeye yarar. Teslim sürümü tarayıcıda çalışan bir eğitim simülasyonudur.

## 2. CRM'nin amacı

Ekip, bütçesine uyan kullanıcıların oranını, geri dönen müşteri gruplarını, kampanya senaryolarının maliyetini ve açık destek taleplerini inceleyebilir. Gösterge ayrıntıları, hesaplamaya giren kayıtların denetlenmesini sağlar.

## 3. Kullanıcı ve müşteri türleri

- **İç kullanıcılar** Girişim yöneticisi, pazarlama sorumlusu ve müşteri hizmetleri çalışanı için arayüz rolleri tanımlıdır. Demo yönetici rolüyle açılır. Sunucu tabanlı kimlik doğrulama yoktur.
- **Bireysel müşteriler** 520 öğrenci ve 200 genç gezgin için kullanım, harcama ve geri dönüş izlenir.
- **İşletmeler** 80 restoran veya kafe müşterisi, iş ortaklığı geçmişiyle değerlendirilir. Toplam 800 müşterinin içinde sayılırlar.

## 4. CRM modülleri

| Modül | Sunumda denenebilecek işlem |
|---|---|
| Yönetim paneli | Öğrencileri seçin, bütçeye uyum kartını açın ve bir plana gidin. Veri kalitesi alt ekranında denetimleri çalıştırın. |
| Müşteri yönetimi | C0001 kaydını arayın. Müşteri detayından sonra iş ortakları sekmesine geçin. |
| Yemek planları | Bütçe uyumu filtresinde aşım ve eksik kayıt örneklerini karşılaştırın. |
| Pazarlama | Kampanya maliyeti, varsayımsal getiri, net sonuç ve ROI değerlerini inceleyin. |
| Müşteri hizmetleri | Talep ayrıntısında sorumlu, takip tarihi, öncelik ve çözüm bilgilerini inceleyin. |
| Analitik | RFM segmentlerini karşılaştırın. Kohort tablosunda gözlemlenmiş bir ayı açın. |

## 5. Kullanılan teknolojiler

React 19, JavaScript, Vite 7, CSS, SVG, Lucide React, Inter ve Manrope kullanılır. Kaynak derleme ve teknik testler Node.js 24 ile çalışır. Bağımlılık listesi ve kilit dosyası dahildir.

## 6. Veritabanı yapısı

Uygulama 11 ilişkisel tabloyu JavaScript nesneleri olarak bellekte oluşturur. [Veri sözlüğü](../database/veri-sozlugu.md) alanları, ilişkileri ve üretim komutunu açıklar. [SQLite şeması](../database/crm-sentetik/schema.sql) yerel doğrulama içindir. CRM açılışında SQL çalıştırılmaz. Destek, kampanya finansı ve profil notu değişiklikleri tarayıcıda yerel olarak tutulur.

## 7. Sentetik veri açıklaması

[Üretici](../database/crm-sentetik/README.md) 20261205 sabit başlangıç değeriyle 1 Ocak–31 Ekim 2027 dönemini üretir. Veri setinde 2.500 plan, 6 kampanya ve 120 destek talebi bulunur. Demo gerçek müşteri verisi gerektirmez. Gerçek isim, e-posta, parola veya telefon numarası girmeyin.

## 8. Dashboard ve KPI göstergeleri

Panel geçerli planları, aktif bireyleri, ilk kez aktive olanları, tekrar kullanımı, bütçeye uyumu, aktif işletmeleri, açık talepleri ve ortalama çözüm süresini gösterir. Başlangıç dönemi Ekim 2027’dir. Öğrenci ve gezginlerin aktiflik süreleri farklıdır. Müşterinin yemek harcaması şirket geliri sayılmaz. [Formüller ve başlangıç sonuçları](../docs/crm-teknik-dokumantasyon.md) karşılaştırma için kullanılabilir.

## 9. Yapay zekâ uygulamasıyla entegrasyon

**Müşteri kaydı entegrasyonu tamamlandı.** CRM sorumlusu, yapay zekâ uygulamasında oluşturulan yeni müşteri kaydını ortak sürümde CRM üzerinden görüntüledi. Bu kontrolün kapsamı [entegrasyon raporunda](../docs/crm-entegrasyon-aciklamasi.md) açıklanmıştır. Bağlantılı sürüm bu klasördeki [NEYSEK_CRM_Supabase_Entegre.html](NEYSEK_CRM_Supabase_Entegre.html) dosyasıdır. Çevrimdışı HTML sürümü kendi sentetik kayıtlarını kullanır.

## 10. Yerel kurulum adımları

Yalnızca kaynak kodla çalışmak isteyenler için Node.js 24.x ve npm kurulu olmalıdır. Ortak deponun kökünde terminal açın. İlk kurulum için paket kayıt servisine erişim gerekir.

```sh
cd crm
node --version
npm ci
```

Yerel HTML demosu ve bu belgede anlatılan yerel CRM kurulumu için ortam değişkeni, .env dosyası veya veritabanı servisi gerekmez. Ortak müşteri akışını göstermek için ekibin bağlantılı sürümünü kullanın.

## 11. Uygulamayı çalıştırma

Aynı terminalde aşağıdaki komutla yalnızca yerel bilgisayardan erişilen sunucuyu başlatın.

```sh
npm run dev -- --host 127.0.0.1
```

Tarayıcıda `http://127.0.0.1:3000/` adresini açın. Port doluysa komuta `--port 3001` ekleyin. Durdurmak için Ctrl+C kullanın. Aşağıdaki komutları yine `crm/` içinden çalıştırabilirsiniz.

```sh
node --test tests/*.test.js
npm run build
node build-offline.mjs
node ../database/crm-sentetik/uret.mjs
```

Web derlemesi `dist/`, tek dosyalık sürüm `dist-offline/NEYSEK_CRM_Final_Enterprise_Tested.html` altında üretilir. Son komut SQL kopyasını yalnızca bellekte sınar.

## 12. Güvenli demo açıklaması

Temiz bir tarayıcı profili kullanın. Örneğin kampanya maliyetini 5.000 TL, getirisini 8.000 TL yapın. Kaydedip yenilediğinizde 3.000 TL net kazanç ve %60 ROI görünmelidir. İlk değerleri korumak için bu denemeyi ayrı profilde yapın. HTML’yi başkasına göndermek tarayıcınızdaki düzenlemeleri taşımaz.

## 13. Ekran görüntüleri

![Yönetim paneli](../docs/screenshots/crm/01-panel.png)

| Bölüm | Görüntüler |
|---|---|
| Panel | [Sekiz KPI](../docs/screenshots/crm/02-kpi.png) · [Veri kalitesi](../docs/screenshots/crm/12-kalite.png) |
| Müşteriler | [Genel görünüm](../docs/screenshots/crm/03-musteriler.png) · [Liste](../docs/screenshots/crm/03-liste.png) · [Detay](../docs/screenshots/crm/04-musteri-detay.png) · [İş ortakları](../docs/screenshots/crm/05-ortaklar.png) |
| Operasyon | [Yemek planları](../docs/screenshots/crm/06-planlar.png) · [Pazarlama](../docs/screenshots/crm/07-kampanyalar.png) · [Destek](../docs/screenshots/crm/08-destek.png) |
| Analitik | [Genel görünüm](../docs/screenshots/crm/09-analitik.png) · [RFM](../docs/screenshots/crm/10-rfm.png) · [Kohort](../docs/screenshots/crm/11-kohort.png) |
| Mobil boyut | [Panel](../docs/screenshots/crm/mobil-01-panel.png) · [Müşteriler](../docs/screenshots/crm/mobil-03-musteriler.png) · [Destek](../docs/screenshots/crm/mobil-08-destek.png) |

## 14. Bilinen sınırlamalar

- Hesap ve erişim rolleri eğitim amaçlıdır. Dosyayı alan herkes sentetik örnekleri görebilir.
- Tarayıcı depolaması silinirse yerel değişiklikler kaybolabilir. Dosyanın yolunu, profili veya çalışma adresini değiştirmek farklı bir depolama alanı açabilir.
- Bağımsız HTML demosunda kullanıcılar veya cihazlar arasında eşitleme yoktur. Gerçek ödeme, şirket muhasebesi ve otomatik mesaj gönderimi yapılmaz.
- Ekran testleri Linux üzerinde Chrome ile yapılmıştır. Her fiziksel cihaz, ekran okuyucu ve işletim sistemi doğrulanmamıştır.
