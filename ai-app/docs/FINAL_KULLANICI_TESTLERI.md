# NEYSEK · Final kullanıcı testleri

Her aşamada güncellenir. Testleri **test hesaplarıyla** yapın (ör. `test+1@…`; bkz. `docs/HESAP_KURULUM.md` §2). Gerçek kişilerin hesaplarını test için kullanmayın.
"Gerçek sonuç", "Durum", "Hata notu" ve "Tekrar test" sütunlarını testi yapan kişi doldurur. Boş bırakılan satır **test edilmemiş** sayılır.

Durum: ✅ geçti · ❌ başarısız · ⏸ yapılamadı

## Aşama 6 — Hesap, profil, bütçe, gizlilik, öğün planı

| # | Özellik | Test adımları | Beklenen sonuç | Gerçek sonuç | Durum | Hata notu | Tekrar test |
|---|---|---|---|---|---|---|---|
| 6.1 | Kayıt | Karşılama › Hesap oluştur › ad, e-posta, şifre (2 kez) yaz › Koşullar kutusunu işaretle › Kayıt ol | "E-postanı doğrula" ekranı açılır; şifre ekranda/cihazda saklanmaz | | | | |
| 6.2 | Geçersiz giriş bilgileri | Kayıtta kısa şifre, farklı tekrar şifresi, geçersiz e-posta, işaretsiz koşullar dene | Her biri için anlaşılır Türkçe uyarı; kayıt yapılmaz | | | | |
| 6.3 | E-posta doğrulama | E-postadaki bağlantıya tıkla (ya da kodu yaz) › Giriş yap | "E-posta adresin doğrulandı" sayfası; giriş açılır | | | | |
| 6.4 | Doğrulanmadan giriş | Doğrulamadan giriş yapmayı dene | "E-posta adresin henüz doğrulanmadı" ve doğrulama ekranı | | | | |
| 6.5 | Yanlış şifre / kayıtlı olmayan e-posta | İkisini ayrı ayrı dene | İkisinde de aynı uyarı: "E-posta adresi ya da şifre hatalı" | | | | |
| 6.6 | Şifremi unuttum | Giriş › Şifremi unuttum › e-posta › bağlantı ya da kod ile yeni şifre | Yeni şifreyle giriş olur, eski şifreyle olmaz | | | | |
| 6.7 | Başlangıç sırası | İlk girişte: Gizlilik › Konum › Bütçe › Tercihler › Ana sayfa | Adımlar bu sırayla gelir; her adımdaki Geri bir önceki adıma döner | | | | |
| 6.8 | Yarıda bırakma | Bütçe adımında uygulamayı kapat, yeniden aç | Kaldığın adımdan devam eder; tamamlanan akış tekrar sorulmaz | | | | |
| 6.9 | Konum izni isteğe bağlı | Konum adımında izin vermeden bölge seç | Bölgeyle devam eder; GPS istenmez | | | | |
| 6.10 | Haftalık bütçe | Bütçe › Haftalık › 2100 › Bütçemi belirle | Günlük 300 ₺ olarak planlanır; Profil'de "2.100 ₺ / hafta · 300 ₺ / gün" | | | | |
| 6.11 | Oturum kalıcılığı | Giriş yap, uygulamayı kapatıp aç | Yeniden giriş istemez, veriler yerinde | | | | |
| 6.12 | Çıkış | Profil › Çıkış yap | Karşılama ekranı; aynı cihazda başka hesapla girince önceki hesabın verisi görünmez | | | | |
| 6.13 | Cihazlar arası | Aynı hesapla ikinci bilgisayardan (kendi NEYSEK sunucusuyla) gir | Bütçe, harcama, favori ve plan aynı | | | | |
| 6.14 | Misafir verisini aktarma | Misafirken harcama ekle › hesap oluştur/giriş | "Aktaralım mı?" sorulur; "Aktarma" seçilirse hiçbir şey gönderilmez, "Aktar" seçilirse kayıtlar bir kez gelir | | | | |
| 6.15 | Profil düzenleme | Profil › Profili düzenle › adı değiştir | Ad güncellenir, başka cihazda da görünür | | | | |
| 6.16 | Şifre değiştirme | Profil › Şifre değiştir (önce yanlış mevcut şifre) | Yanlışta uyarı; doğruda "Şifren değişti", diğer cihazdaki oturum kapanır | | | | |
| 6.17 | Gizlilik belgeleri | Profil › Gizlilik ve güvenlik | 4 belge; aydınlatma "Gösterildi", koşullar "Kabul edildi", tarih ve sürümle; açık rıza "Şu an istenmiyor" | | | | |
| 6.18 | Verilerimi dışa aktar | Gizlilik ve güvenlik › Verilerimi dışa aktar | `neysek-verilerim.json` iner; alerji tercihi içinde yok | | | | |
| 6.19 | Öğün planına ekle (menüden) | Bir işletme › Menü › Planıma ekle › öğün seç › "Yalnızca öğün planıma ekle" | Planım'da yemek, işletme, fiyat ve fiyat tarihi görünür; **harcanan değişmez** | | | | |
| 6.20 | Öğün planına ekle + bütçe ayarla | Asistan kartında Planıma ekle › "…ve bütçe dağılımımı ayarla" | Öğün tutarı artar (önce dağıtılmamış, sonra rezerv); diğer öğünler azalmaz | | | | |
| 6.21 | Belirsiz servis ücreti | Callia Coffee ürününü plana ekle | "kişi, masa ya da sipariş başına mı alındığı belirsiz… yaklaşık" yazar; kesin toplam/en kötü durum denmez | | | | |
| 6.22 | Plan → harcama | Planım › yemek › Harcama olarak kaydet › Kaydet | Harcama oluşur, yemek "harcamaya dönüştü" olur; tekrar dönüştürülemez | | | | |
| 6.23 | Taşı / kaldır | Planım › Başka öğüne taşı; sonra Kaldır | Taşınır; kaldırılınca bütçe dağılımı değişmez | | | | |
| 6.24 | İnternet/sunucu kesintisi | Sunucuyu kapat › harcama ekle › Profil | "Sunucuya ulaşılamıyor… bu cihazda bekliyor" uyarısı; sunucu açılınca kayıt gönderilir, veri kaybolmaz | | | | |
| 6.25 | Hesabımı sil | Gizlilik › Hesabımı sil › şifre + "HESABIMI SİL" | Hesap ve veriler silinir; aynı e-posta/şifreyle giriş olmaz | | | | |
| 6.26 | Asistan kotası (hesap bazlı) | (Yalnız yapay zekâ açıldığında) iki farklı hesapla mesaj gönder | Her hesabın günlük hakkı ayrı; bugün yapay zekâ KAPALI olduğu için kural tabanlı yanıt | | | | |

## Aşama 6.1 — Bağlantı, değerlendirmeler, Haftanın Öğrenci Dostu

| # | Özellik | Test adımları | Beklenen sonuç | Gerçek sonuç | Durum | Hata notu | Tekrar test |
|---|---|---|---|---|---|---|---|
| 6.1.1 | Otomatik sunucu adresi | Yeni bir cmd'de `set` komutu OLMADAN: 1. pencerede `npm run server`, 2. pencerede `npm run dev` | Giriş/kayıt ekranları ve restoranlar yüklenir | | | | |
| 6.1.2 | Paylaşım paketi (misafir) | `npm run build:share` › `dist-share/NEYSEK.html` dosyasını aç | Sunucusuz misafir modu çalışır; hesap formu yerine "Misafir olarak devam et" | | | | |
| 6.1.3 | Değerlendirme yaz | Hesapla gir › bir şube › Değerlendir › 5 kriterde yıldız › yorum › Kontrol et › Gönder | "Değerlendirmen kaydedildi"; ortalama, sayı, dağılım ve "Senin değerlendirmen" görünür | | | | |
| 6.1.4 | Eksik puan / kod denemesi | Bir kriteri boş bırak; yoruma `<script>` yaz | Gönderilmez; anlaşılır uyarılar | | | | |
| 6.1.5 | Düzenle / sil | Şube sayfasında ya da Profil › Değerlendirmelerim'de Düzenle, sonra Sil | Tek kayıt güncellenir (ikinci kayıt oluşmaz); silinince ortalama yeniden hesaplanır | | | | |
| 6.1.6 | Şube ayrımı | Kent Lokantası (Kurtuluş) şubesini değerlendir › Eski Hal şubesini aç | Eski Hal şubesinde "Henüz değerlendirme yok"; Keşfet kartında Kent puanı "marka geneli" etiketli | | | | |
| 6.1.7 | Kart gösterimi | Ana sayfa ve Keşfet | Değerlendirmesi olan: ★ puan (sayı); olmayan: "Henüz değerlendirme yok"; 0,0 ya da sahte puan yok | | | | |
| 6.1.8 | Sıralama ve sayfalama | 10'dan fazla değerlendirmeli şubede En yeni / En yüksek / En düşük; Daha fazla göster | Sıralama değişir; yorumlar 10'ar 10'ar gelir | | | | |
| 6.1.9 | Misafir | Misafirken şube sayfası › Değerlendir | Yorumlar okunur; yazmak için "Giriş yapman gerekiyor" › giriş ekranı | | | | |
| 6.1.10 | Bildir | İkinci hesapla başkasının yorumunda Bildir › neden seç | "Bildirimin alındı"; yorum görünmeye devam eder | | | | |
| 6.1.11 | E-posta gizliliği | Yorum listesine bak | Ad "Ayşe K." biçiminde; e-posta hiçbir yerde yok | | | | |
| 6.1.12 | Haftanın Öğrenci Dostu (boş) | Ana sayfa | Yeterli veri yoksa "henüz belirlenmedi" ve geçen haftanın tarih aralığı | | | | |
| 6.1.13 | Haftanın Öğrenci Dostu (kazanan) | Bir şubeye bir hafta içinde 5 farklı test hesabıyla değerlendirme yaz; hafta bitince ana sayfayı aç | Şube adı, görsel, öğrenci dostu puanı, değerlendirme sayısı, tarih aralığı, Restoranı incele | | | | |
| 6.1.14 | Nasıl seçiliyor? | Ana sayfa › "Haftanın Öğrenci Dostu nasıl seçiliyor?" | %40/%30/%20/%10, takvim haftası, en az 5 kullanıcı, Bayes dengesi açıklanır | | | | |
| 6.1.15 | Hesap silme | Değerlendirme yazmış hesabı sil | Değerlendirme ve yorum kalkar, ortalama güncellenir | | | | |
| 6.1.16 | Önceki özellikler | Bütçe, plan, harcama, menü, asistan, hesap girişi | Aşama 6'daki gibi çalışır | | | | |

## Aşama 6.2 — Sunum modu (gerçek işletmeler, simülasyon değerlendirmeleri)

**Nasıl açılır:** `npm run build:sunum` çalıştır, ardından `dist-sunum/NEYSEK_sunum.html` dosyasını aç. Sunucu gerekmez.

- İşletmeler, menüler ve fiyatlar gerçektir; puan ve yorumlar simülasyondur.
- Gerçek uygulama (`NEYSEK.html`, `npm run dev`) simülasyon verisini İÇERMEZ.

| # | Özellik | Test adımları | Beklenen sonuç | Gerçek sonuç | Durum | Hata notu | Tekrar test |
|---|---|---|---|---|---|---|---|
| 6.2.1 | Sunum ibaresi | `NEYSEK_sunum.html` aç | Üstte "Sunum Modu — Örnek Veriler"; içerik altında kalmaz (telefon ve bilgisayar) | | | | |
| 6.2.2 | Misafir akışı | Keşfetmeye başla › Misafir olarak devam et › adımlar | Hesap açma/giriş yok; misafir olarak açılır | | | | |
| 6.2.3 | Gerçek katalog | Keşfet › Restoranlar | 20 kart / 20 şube; gerçek adlar (Palas Kahve, Callia Coffee, Liman AVM işletmeleri…); Kent Lokantası görünmez (arşivde), gerçek adres ve menüler; kurgusal işletme YOK | | | | |
| 6.2.4 | Simülasyon etiketi | Keşfet kartları | Her puanın yanında "simülasyon"; Kent "2 şube · marka geneli"; Neya Street Food 5,0 (4), öğrenci dostu puanı yok; Mado "Henüz değerlendirme yok" | | | | |
| 6.2.5 | Şube detayı | Kent Lokantası › Kurtuluş Caddesi | Gerçek menü ve fiyat uyarısı aynen; Değerlendirmeler başlığında "SİMÜLASYON değerlendirmeleri — gerçek müşteri yorumu değildir"; her yorumda "simülasyon verisi"; Değerlendir/Bildir yok | | | | |
| 6.2.6 | Sıralama / sayfalama | Aynı sayfada En yeni / En yüksek / En düşük; Daha fazla göster | Sıra değişir; 10'ar gelir (50 değerlendirme) | | | | |
| 6.2.7 | Şube ayrımı | Eski Hal Binası şubesine geç | Kendi puanı ve yorumları; Kurtuluş'la karışmaz | | | | |
| 6.2.8 | Haftanın Öğrenci Dostu | Ana sayfa | Geçen haftanın tarihleri "· simülasyon verisi"; Kent Lokantası (Kurtuluş Caddesi), 4,5, 10 değerlendirme, görsel, Restoranı incele | | | | |
| 6.2.9 | Nasıl seçiliyor? | "nasıl seçiliyor?" | %40/%30/%20/%10, Bayes, en az 5 kullanıcı; "işletmeler gerçek, puan ve yorumlar simülasyon" açıklaması | | | | |
| 6.2.10 | Gizlenen yorumlar | Pasaport Pizza › En yüksek puan | Spam/tanıtım metinleri listede yok; 20 değerlendirme görünür | | | | |
| 6.2.11 | Bütçe ve asistan | Planım, Harcama ekle, AI Asistan | Gerçek doğrulanmış menülerden öneri; "Sunum modu: yapay zekâ kapalı" notu | | | | |
| 6.2.12 | Gerçek modla ayrım | Aynı tarayıcıda `NEYSEK.html` ya da `npm run dev` aç | Simülasyon puanı/yorumu ve sunum ibaresi YOK; değerlendirmeler yalnız gerçek kullanıcılardan | | | | |
| 6.2.13 | Önceki özellikler | Gerçek uygulamada hesap, bütçe, restoran, menü, asistan, değerlendirme | Aşama 6 ve 6.1'deki gibi çalışır | | | | |

## Aşama 7.1 — Akıllı arama ve sunum modu (final aşamasında yapılacak)

| # | Özellik | Test adımları | Beklenen sonuç | Gerçek sonuç | Durum | Hata notu | Tekrar test |
|---|---|---|---|---|---|---|---|
| 7.1.1 | Arama çubuğu | Ana sayfa › "Restoran, yemek veya mutfak ara" | Arama ekranı açılır, klavye açık; alt menü gizli, sol üstte geri oku | | | | |
| 7.1.2 | Türkçe karakter | "doner", "cay", "IHLAMUR" | Baydöner; Çay ürünleri; Ihlamur | | | | |
| 7.1.3 | Yazım hatası | "hamburgr", "türk kahvsi" | Burger King/Neya; Türk Kahvesi ürünleri | | | | |
| 7.1.4 | Restoran / şube | "Palas Kahve", "Eski Hal" | Palas Kahve kartı ve kahve ürünleri; Kent Lokantası (Eski Hal Binası) | | | | |
| 7.1.5 | Fiyat | "150 TL altı", "100-200 TL tatlı", "uygun fiyatlı yemekler" | Yalnız koşula uyan ürünler, ucuzdan pahalıya; teyitsiz fiyatlı ürünler hariç (notla) | | | | |
| 7.1.6 | Filtreler | "kahve" + Kafe + 200 ₺ altı + Ürünler + En ucuz önce | Sonuçlar birlikte süzülür | | | | |
| 7.1.7 | Sonuç yok | "zzzz" | "Sonuç bulunamadı" + öneri | | | | |
| 7.1.8 | Geri dönüş | Bir ürüne dokun › restoran detayında ürün vurgulu › geri | Arama metni, filtreler ve kaydırma konumu aynı | | | | |
| 7.1.9 | Bağlantı | Uçak modunda ara; sonra bağlantıyı aç | "İnternet bağlantısı yok"; bağlantı gelince sonuçlar | | | | |
| 7.1.10 | Mobil klavye | Telefonda ara | Arama kutusu ve sonuçlar klavyenin altında kalmaz | | | | |
| 7.1.11 | Sunum modu | `npm run dev:sunum` | Kartlarda örnek puan + sayı + "simülasyon"; detayda Lezzet/F-P/Hizmet/Öğrenci dostu ve örnek yorumlar | | | | |
| 7.1.12 | Gerçek mod | `npm run dev` + `npm run server` | Örnek puan yok; "Henüz değerlendirme yok"; değerlendirme ekle/düzenle/sil çalışır | | | | |

## Aşama 7.0.1 — Sunum menüleri, tahmini fiyatlar, değerlendirme ve görsel (final aşamasında yapılacak)

| # | Özellik | Test adımları | Beklenen sonuç | Gerçek sonuç | Durum | Hata notu | Tekrar test |
|---|---|---|---|---|---|---|---|
| 7.0.1.1 | Örnek menü | `npm run dev:sunum` › Mado (Liman AVM) | "Örnek menü" rozeti, her fiyatta "Tahmini", açıklama notu | | | | |
| 7.0.1.2 | Marka menüsü | Burger King (Liman AVM) | "Marka menüsü" rozeti, "Bu şubede doğrulanmadı · fiyatlar tahmini", kaynak bağlantısı | | | | |
| 7.0.1.3 | Gerçek menü korunur | Palas Kahve | Tahmini etiketi yok, fiyatlar değişmemiş | | | | |
| 7.0.1.4 | Tahmini plan | Mado › bir ürün › Planıma ekle | Sayfada "tahmini fiyat (doğrulanmadı)"; Planım'da "tutarlar ve toplam tahminidir" | | | | |
| 7.0.1.5 | Değerlendirmeler | Mado ve herhangi bir şube | "Örnek değerlendirmeler" etiketi, ortalama + kriterler + ilk 4 yorum; "Tüm değerlendirmeleri gör" | | | | |
| 7.0.1.6 | Arama | "künefe", "whopper" | Yeni ürünler "Tahmini" ve menü türüyle | | | | |
| 7.0.1.7 | Normal mod | `npm run dev` › Mado, arama "künefe" | Menü yok; örnek ürün/değerlendirme görünmez | | | | |
| 7.0.1.8 | Görseller | Palas Kahve menüsünü kaydır | Art arda aynı fotoğraf nadir; kırık görsel yok | | | | |
| 7.0.1.9 | Haritalar düğmesi | Herhangi bir şube | Tam genişlik, çizgisiz, taşmayan düğme; doğru şubeyi açar | | | | |
| 7.0.1.10 | Uzun ürün adı | Callia › "Aromalı Latte (Karamel, …)" | Ad tam okunur; fiyat ve "Planıma ekle" üst üste binmez | | | | |

## Aşama 7.2.1 — Giriş ekranı (final aşamasında yapılacak)

| # | Özellik | Test adımları | Beklenen sonuç | Gerçek sonuç | Durum | Hata notu | Tekrar test |
|---|---|---|---|---|---|---|---|
| 7.2.1.1 | Açılış | Uygulamayı aç | Krem zeminde logo ortada; ~1,5 sn sonra yumuşak geçiş | | | | |
| 7.2.1.2 | Görünüm | Telefonda giriş ekranı | Krem dalgada logo + slogan, ortada burger, altta iki eşit düğme; kesilme/taşma yok | | | | |
| 7.2.1.3 | Hemen Başla | Dokun | Kayıt / misafir ekranı açılır | | | | |
| 7.2.1.4 | Giriş Yap | Dokun | Giriş ekranı açılır | | | | |
| 7.2.1.5 | Çentik | Çentikli telefon (iPhone) | Logo ve düğmeler çentik/alt çubuk altında kalmaz | | | | |
| 7.2.1.6 | Hareket azaltma | Sistemde "Hareketi azalt" açık | Animasyonsuz, hızlı açılış | | | | |

## Aşama 7.2.2 — Ana sayfa (final aşamasında yapılacak)

| # | Özellik | Test adımları | Beklenen sonuç | Gerçek sonuç | Durum | Hata notu | Tekrar test |
|---|---|---|---|---|---|---|---|
| 7.2.2.1 | Ana sayfa arama | Ana sayfadaki kutuya dokun, "menemen" yaz | Klavye hemen açılır, sayfa değişmez; sonuçlar Restoranlar/Ürünler olarak aynı ekranda | | | | |
| 7.2.2.2 | Aramayı temizle | X'e dokun | Ana sayfa bölümleri geri gelir | | | | |
| 7.2.2.3 | Geri dönüş | Bir sonuca dokun, sonra geri | Arama metni ve sonuçlar korunur | | | | |
| 7.2.2.4 | Kategoriler | Kahvaltı'ya, sonra Tümü'ne dokun | Seçili kutu koyu yeşil; yalnız kahvaltı ürünleri; Tümü ana sayfaya döner | | | | |
| 7.2.2.5 | Bütçe kartı | Harcama ekle ile 50 ₺ gir | Kalan tutar anında düşer; yüzde doğru; plandaki yemek harcama sayılmaz | | | | |
| 7.2.2.6 | Haftanın lezzetleri | Afişe dokun | Gerçek restoran ya da değerlendirme sayfası açılır | | | | |
| 7.2.2.7 | Üst şerit | Telefonda ana sayfayı kaydır | Üstte beyaz/bulanık şerit yok | | | | |
| 7.2.2.8 | Alt menü | Sayfanın sonuna in | Son kart alt menünün altında kalmaz | | | | |
| 7.2.2.9 | Klavye | Aramaya yazarken | Klavye düzeni bozmaz, alt menü kutunun üstüne binmez | | | | |

## Aşama 7.2.2.1 — Ana sayfa revizyonu ve asistan yerleşimi (final aşamasında yapılacak)

| # | Özellik | Test adımları | Beklenen sonuç | Gerçek sonuç | Durum | Hata notu | Tekrar test |
|---|---|---|---|---|---|---|---|
| 7.2.2.1.1 | Afiş başlığı | Ana sayfayı aç | "Bugün ne yesek?" okunaklı; burger fotoğrafıyla çakışmıyor | | | | |
| 7.2.2.1.2 | Kategori sürükleme (masaüstü) | Kategorileri fareyle basılı tutup sürükle | Liste kayar; bırakınca kategori seçilmez; tıklayınca seçilir | | | | |
| 7.2.2.1.3 | Kategori göstergesi | Alttaki çizgiyi fareyle sürükle | Kategoriler birlikte kayar; son kategoriye ulaşılır | | | | |
| 7.2.2.1.4 | Kategori (telefon) | Parmakla yatay kaydır, sonra sayfayı dikey kaydır | İkisi de doğal çalışır | | | | |
| 7.2.2.1.5 | Yemek Asistanı yerleşimi | Asistanı aç, birkaç mesaj gönder | Mesajlar ortada kendi içinde kayar; hazır sorular ve yazma alanı alt menünün hemen üstünde | | | | |
| 7.2.2.1.6 | Asistan klavye | Telefonda yazma alanına dokun | Klavye açıkken yazma alanı görünür | | | | |
