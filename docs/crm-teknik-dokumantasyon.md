# NEYSEK? CRM · Teknik dokümantasyon

**Kapsam** — YBS3159 kapsamında teslim edilen CRM istemcisi. Aşağıdaki sonuçlar temiz tarayıcı profilinde, başlangıç verisi ve varsayılan filtrelerle hesaplanmıştır. Simülasyon dönemi 1 Ocak–31 Ekim 2027, saat dilimi Europe/Istanbul’dur.

## Uygulama akışı

| Katman | Giriş noktası | Sorumluluk |
|---|---|---|
| Başlatma | main.jsx | React kökü, yerel yazı tipleri ve stil sırası |
| Gezinme | App.jsx ve modules.js | Altı modül, URL parçasıyla gezinme, rapor detayları ve rol bağlamı |
| Model | schema.js ve crmData.js | Sabit tohumla oluşturma, doğrulama ve değişmez başlangıç verisi |
| Ölçümler | crmMetrics.js ve overview.js | Geçerli plan, kayıtlı tutar, dönem, müşteri ve destek göstergeleri |
| Segmentasyon | rfm.js | Tarih kesitleri, dört segment, Ekim geri dönüşü ve kohortlar |
| Veri kalitesi | runDataQualityChecks.js | Başlangıç veri setini denetleme ve sonuçları ekrana iletme |

Yönetim paneli içindeki veri kalitesi görünümü yöneticiler içindir. İş ortakları müşteri yönetiminin bir görünümüdür. Bağımsız personel hesabı yönetimi veya yedinci bir modül yoktur.

## Ortak sürüm ve yerel demo

Ekibin ortak sürümünde yapay zekâ uygulaması ile CRM, müşteri kayıtlarını ortak veritabanı üzerinden paylaşır. CRM sorumlusu, dış uygulamada oluşturulan yeni kaydın CRM’de göründüğünü manuel olarak doğruladı. Bu kontrolde veritabanı sağlayıcısı, aktarım protokolü veya eşitleme süresi ölçülmedi. Aşağıdaki veri modeli ve tarayıcı depolama ayrıntıları yerel demoyu açıklar.

## Veri kaynakları ve saklama

[Veri sözlüğü](../database/veri-sozlugu.md) 11 tablonun 92 alanını ve 14 dış anahtarını kapsar. 800 müşterinin 80’i iş ortaklığı tablosuna bağlanır. Her destek talebi bir müşteriye, her kampanya olayı hem kampanyaya hem müşteriye bağlıdır. Para alanlarının birimi kuruştur. Yeniden planlama, mevcut plan kimliği üzerinden izlenir.

| Tarayıcıda tutulan bilgi | localStorage anahtarı | İlgili kod |
|---|---|---|
| Talep değişiklikleri | `neysek:support:v1` | Destek kayıtları |
| Maliyet ve getiri | `neysek:campaign-finance:v2:<kampanya>` | Kampanya finansı |
| Profil notu | `neysek.profile.v3.<kimlik>` | Profil |

Desteği yönetici veya hizmet çalışanı, finansı yalnızca yönetici rolü değiştirebilir. Bu kontroller istemcidedir. React, destek kayıtlarındaki değişiklikleri dinleyerek paneldeki talep verilerini günceller. Kalite kontrolleri başlangıç verisinde çalışır. Yerel notlar, takip düzenlemeleri ve finans senaryosu 11 tabloyu genişletmez. [Entegrasyon raporu](crm-entegrasyon-aciklamasi.md) veri paylaşımının sınırlarını açıklar.

## Yönetim paneli · 1–31 Ekim 2027

Bir planın bütçesi pozitif, en az bir kalemi geçerli ve durumu Kaydedildi ya da Tamamlandı olmalıdır. Taslak ve iptal edilmiş planlar dışarıda kalır. Harcama, kayda geçmiş gerçek tutardan iadenin çıkarılmasıyla bulunur. Planlanan tutar tek başına gerçekleşen harcama sayılmaz.

| Gösterge | Hesaplama | Sonuç |
|---|---|---:|
| Geçerli yemek planı | Dönemdeki uygun planlar | 825 |
| Aktif bireysel müşteri | Bitiş günü dahil son 30 günde planı olan öğrenci veya son 120 günde planı olan gezgin | 422 |
| Yeni aktive olan müşteri | İlk geçerli planı dönem içinde olan birey | 169 |
| Tekrar kullanım | En az iki farklı plan günü olan 215 kişi / dönem içinde planı olan 372 kişi | %57,80 |
| Bütçeye uyum | Bütçesini aşmayan 483 plan / harcaması tam 662 plan | %72,96 |
| Aktif iş ortağı | Listelenmiş ve son 60 günlük pencerede geçerli faaliyet göstermiş işletme | 30 |
| Açık talep | Bitiş gününde açık statüsünde olan kayıtlar | 24 |
| Ortalama çözüm süresi | Ekimde çözülen 28 talebin açılış ve çözüm zamanları arasındaki toplam saat / 28 | 39,15 saat |

Aktiflik penceresi gezginler için Ekim öncesini de kapsadığından 422 sayısı 372’yi aşabilir. Bütçe paydasından 163 eksik kayıt çıkarılır. 12 işlemdeki taleple birlikte çözülmemiş toplam 36 talep vardır. Tüm dönemdeki 84 çözümün ortalaması 53,52 saattir.

Tarih karşılaştırması eşit uzunluktaki önceki dönemi kullanır. Kullanım kanalı bireysel plan davranışını süzer. İşletme ve destek ölçümleri kendi kapsamlarında kalır. Bilinmeyen tarihsel durumlar, uygulanamayan filtreler ve boş paydalar sıfır gibi yorumlanmamalıdır.

## RFM ve sadakat

Öğrenci için 30 gün içinde en az beş, gezgin için 120 gün içinde en az üç farklı plan günü ilgili kullanım eşiğidir. RFM puanları bundan ayrı hesaplanır.

- **R** son geçerli planın üzerinden geçen gün sayısıdır. Daha az gün daha yüksek puan getirir.
- **F** müşteri türünün penceresindeki geçerli plan sayısıdır.
- **M** aynı pencerede doğrulanabilen net yemek harcamasıdır. Müşteri davranışını ölçer. Şirket geliri olarak kullanılmaz.

Her tür için %20, %40, %60 ve %80 sıralama eşikleri kullanılır. R tüm uygun kişilerden, F ve M pencerede planı olanlardan türetilir. Eşikle eşit değer bir üst basamağa geçmez. Önceden aktive olmuş ancak pencerede kullanım göstermemiş bir müşterinin F ve M puanı 1’dir. Kullanım varken hiç harcama kaydı yoksa puan verilmez. Kısmi kayıtlar yalnızca doğrulanabilen tutarlarla hesaplanır.

| Sınıflandırma sırası | İlk eşleşen koşul uygulanır | 31 Ekim |
|---|---|---:|
| Pasif | Son plan en az iki pencere önce ve üç puanın toplamı en fazla 5 | 101 |
| Kaybedilme riski taşıyan | Son plan en az bir pencere önce veya toplam en fazla 7 | 245 |
| Sadık ve değerli | R ≥ 3, F ≥ 4 ve M ≥ 4 | 130 |
| Gelişme potansiyeli olan | Kalan uygun müşteriler | 127 |

720 bireysel müşteriden 603’ü sınıflandırıldı. 108 kişi henüz aktive olmamıştı. Dokuz kişinin harcama bilgisi yetersizdi. 80 işletme B2B kapsamında kaldı.

## Geri dönüş ve kohort

30 Eylül’de sınıflandırılabilen 434 bireyin segmentleri o tarihteki kayıtlarla belirlenir. Ekim ayında en az bir geçerli planı olan 199 benzersiz kişi geri dönmüş, 235 kişi dönmemiştir. Geri dönüş oranı 199 / 434 × 100 = **%45,85**. Ekimde ilk kez aktive olanlar bu paydada yer almaz.

Kohortlar ilk geçerli plan ayına göre gruplandırılır. M0 başlangıcı, M1 takip eden ayı gösterir. Her hücredeki oran o ay plan yapan benzersiz kohort üyelerinin başlangıç grubuna bölünmesiyle hesaplanır. Gözlenmemiş dönem çizgiyle, gözlenen ve geri döneni olmayan dönem %0 ile gösterilir.

## Pazarlama senaryosu

Maliyet, kurulum ve günlük giderlere iletim maliyetinin eklenmesiyle hesaplanır. Getiri, kampanyaya atfedilen sonraki davranış sayısı ile varsayımsal birim değerin çarpımıdır. Altı kampanyanın başlangıç toplamları 25.507 TL maliyet, 26.130 TL getiri ve 623 TL net kazançtır. Toplam ROI, 623 / 25.507 × 100 = **%2,44**. Kampanya yüzdelerinin aritmetik ortalaması kullanılmaz.

Maliyet veya getiri eksikse net sonuç hesaplanamaz. Maliyet sıfırsa ROI tanımsızdır. Hesaplama kuralları sentetik kampanya senaryosuyla sınırlıdır. Bu sonuçlar muhasebe kârı veya müşteri ödemesi göstermez.
