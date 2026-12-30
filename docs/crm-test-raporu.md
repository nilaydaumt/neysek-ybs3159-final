# NEYSEK? CRM · Final test raporu

**Ortak sürümde müşteri kaydı görüntüleme testi geçti.** CRM sorumlusu, yapay zekâ uygulamasından eklenen yeni müşteriyi CRM’de gördüğünü bildirdi. Bu manuel kabul sonucu, yerel CRM’de yürütülen 59 otomatik testten ve 19 veri kalitesi denetiminden ayrı kaydedildi.

## Yerel CRM testlerinin koşulları

- Linux, Node.js 24.22.3, npm 11.19.1, Vite 7.3.8 ve Google Chrome 159.0.8154.112.
- Temiz bağımlılık kurulumu ve ayrı tarayıcı profilleri kullanıldı. HTML testlerinde ağ kapatıldı. Yazma testleri kullanıcının kayıtlarına uygulanmadı.
- Ekranlar Playwright ile açıldı. Kaydedilen görüntülerin genel yerleşimi görsel olarak incelendi. Test otomasyonu için kullanılan tarayıcı, önbellek ve geçici araçlar kaynak paketine konmadı.

## Sonuçlar

| Kontrol | Durum | Gözlem |
|---|---|---|
| Kurulum ve üretim | Geçti | npm ci, Vite üretim derlemesi ve tek dosya derlemesi tamamlandı. npm, esbuild kurulum betiği için uyarı verdi. Derleme engellenmedi. |
| Teknik testler | Geçti | 10 dosyada 59 test geçti. Başarısız, atlanan veya iptal edilen test yok. |
| Başlangıç verisi | Geçti | Tekrarlı üretim birebir aynı. 11 tablo, 14.668 satır, 800 müşteri, 2.500 plan. |
| SQL referans modeli | Geçti | Tüm satırlar belleğe yüklendi. Yabancı anahtar ihlali sıfır. Bütünlük sonucu ok. Yinelenen kimlik ve geçersiz müşteri bağlantısı reddedildi. Deneme kaydı geri alınınca 800 müşteri kaldı. |
| Veri kalitesi | Geçti | 19/19 başarılı, 0 hata. Yeniden çalıştırma tamamlandı. 13 profil seçeneği görüldü. |
| Yönetim paneli | Geçti | Geliştirme, üretim önizlemesi ve çevrimdışı dosyada sekiz KPI eşleşti. Altı grafik alanı yüklendi. Öğrenci filtresi, bütçe detayından plana ve müşteriye geçiş, geri dönüş ve sıfırlama çalıştı. |
| Grafik etkileşimi | Geçti | RFM detayı açıldı. Klavyede Enter ile örnek eğri noktasının ayrıntısına ulaşıldı. |
| Müşteriler ve ortaklar | Geçti | C0001 araması tek sonuç verdi. Eşleşmeyen sorgu boş durum gösterdi. CSV yalnız seçilen müşteriyi içerdi. B0001 iş ortağı ayrıntısı açıldı. |
| Genel arama | Geçti | Ctrl+K üzerinden C0001, B0001, MP0752, K01 ve T0058 kimlikleri doğru ayrıntıları açtı. |
| Yemek planları | Geçti | Eksik kayıt, aşım, uyumlu ve uygulanamaz filtrelerinin her birinde ayrıntı etiketi filtreyle eşleşti. |
| Kampanya finansı | Geçti | Negatif maliyet reddedildi. 5.000 TL maliyet ve 8.000 TL getiri için %60 ROI, yenileme sonrasında listede de görüldü. |
| Destek | Geçti | Öncelik ve takip güncellendi. 03.11.2027 tarihi yenilemede korundu. Çözülünce sayaç ve grafik 84’ten 85’e çıktı. İşleme alınınca sayaç 84’e döndü. |
| Analitik | Geçti | Dört RFM satırı, öğrenci filtresinde 520 kişi, 10 kohort satırı ve hücreden ayrıntıya geçiş doğrulandı. |
| Ekran boyutları | Geçti | Altı modül, iş ortakları ve kalite ekranı 1440×900, 768×1024, 390×844 ve 320×740 ölçülerinde kontrol edildi. 32 görünümde sayfa genişliğini aşan taşma veya yakalanan tarayıcı hatası yok. |
| Mobil etkileşim | Geçti | 390 pikselde müşteri araması ve profil açma çalıştı. Profil penceresi genişliği aşmadı. |
| Yapay zekâ uygulamasından CRM’ye müşteri kaydı | Geçti · manuel | CRM sorumlusu, yeni müşterinin bağlantılı CRM’de göründüğünü doğruladı. [Entegrasyon raporu](crm-entegrasyon-aciklamasi.md) |
| Yeni müşteri kaydının yenileme sonrası korunması ve tekilliği | Sonuç bildirilmedi | Yerel destek ve kampanya düzenleme testlerinden ayrı değerlendirilir. |
| Veritabanı sunucusunun doğrudan denetimi ve Git geçmişi | Doğrulanamadı | Manuel test CRM ekranındaki görünürlüğü kapsar. Bu incelemede sunucu kayıtlarına ve depo geçmişine erişilmedi. |

## Bağımsız hesaplama kontrolü

Başlangıç verisinden ayrı bir Python hesaplamasıyla plan günleri, kayıtlı net harcamalar, iş ortaklığı geçmişi ve talep süreleri yeniden hesaplandı. [Teknik belgedeki](crm-teknik-dokumantasyon.md) sekiz başlangıç değeriyle fark saptanmadı.

| Ölçüm | Yeniden hesaplanan değer |
|---|---|
| Plan, aktif birey, ilk aktivasyon | 825, 422, 169 |
| Tekrar kullanım ve bütçeye uyum | 215/372 = %57,80 ve 483/662 = %72,96 |
| Aktif iş ortağı, açık talep, Ekim çözüm süresi | 30, 24, 39,15 saat |
| RFM | Eylülde 434, ekimde 603 uygun müşterinin puan ve segmentleri eşleşti. |
| Geri dönüş | 199 dönen ve 235 dönmeyen kişi, %45,85 |
| Kohort | 10×10 hücrede sayı, oran ve gözlemlenemeyen dönem koşulları doğrulandı. |
| Finans | Altı başlangıç senaryosunda maliyet, getiri, net ve ROI kontrol edildi. Toplam net 623 TL. |

## Tekrarlama ve kanıt

[README](../crm/README.md) kurulum, çalıştırma ve 16 ekran görüntüsünü içerir. Kurulumdan sonra `crm/` içinde `node --test tests/*.test.js` çalıştırın. SQL testi için `node ../database/crm-sentetik/uret.mjs` kullanın. Arayüz için temiz profilde varsayılan Ekim dönemini açın, yukarıdaki örnek kimlikleri arayın ve değişikliklerden sonra sayfayı yenileyin.

Bağımsız HTML SHA-256 özeti

```text
fefba95e72adab050114172a444b97280d015a495d0e28e31f42ca32c1fe1132
```

## Sınırlar ve güvenlik

Önceki erişilebilirlik taramasında panel, müşteri özeti, müşteri davranışı ve RFM ekranlarında küçük veya yakın tıklama hedefleri raporlandı. Bu teslimde arayüz değiştirilmedi. Yoğun noktalarda filtre ve tablo kullanılması önerilir. Önceki erişilebilirlik bulguları kapatılmadı. Tüm WCAG ölçütleri, fiziksel telefon, Windows ve Edge bu turda doğrulanmadı.

Teslim dosyalarında gizli dosya adları, anahtar ve parola örüntüleri, bağlantı bilgileri, kullanıcı dosya yolları ve açık kişisel iletişim bilgileri tarandı. Eşleşen gerçek sır bulunmadı. Bu kontrol kapsamlı bir sızma testi veya tüm geçmişin denetimi değildir. Ortak depoda daha önce yayımlanmış bir anahtar bulunursa önce iptal edilip yenilenmelidir.
