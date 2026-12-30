# NEYSEK · Yapay zekâ asistanı (Gemini) kurulumu — Aşama 5

> **İPTAL EDİLDİ (kullanıcı kararı, Aralık 2026).** Gerçek yapay zekâ API entegrasyonu projeden çıkarıldı. Yemek Asistanı
> kural tabanlı kalır; Gemini veya başka bir LLM API'si bağlanmaz. Bu belge yalnız geçmiş kayıt olarak tutulur — güncel durum:
> `docs/PROJE_DURUMU.md`. Aşağıdaki açma adımları uygulanmaz.

> **Şu anki durum: KAPALI.** Gemini bağlantısı bilerek etkinleştirilmedi (`GEMINI_ENABLED=false`). Asistan, API anahtarı olmadan
> kural tabanlı çalışır ve yalnız doğrulanmış menülerden öneri yapar. Gemini ancak aşağıdaki **üç onayın üçü de** verilirse açılır;
> yalnız anahtar yazmak yeterli değildir.
>
> | Ayar | Anlamı |
> |---|---|
> | `GEMINI_ENABLED=true` | Bilinçli açma anahtarı |
> | `GEMINI_PLAN=free` | AI Studio'da projede faturalandırma **olmadığı** doğrulandı |
> | `GEMINI_TERMS_CONFIRMED=true` | Kullanım koşulları gözden geçirildi (18+, AEA/İsviçre/BK'ya yayın yok, kişisel veri gönderilmez) |

## Seçilen model: `gemini-3.5-flash-lite`

| Ölçüt | Durum (resmî kaynak, 26.11.2026) |
|---|---|
| Ücretsiz katman | Standart istekte girdi ve çıktı **"Free of charge"** (ai.google.dev/gemini-api/docs/pricing) |
| Kararlılık | **Stable** (aistudio.google.com/docs/models); yeni projeler için önerilen modellerden |
| Hız / kaynak | 3.5 ailesinin en hızlı, en düşük maliyetli modeli; varsayılan düşünme seviyesi `minimal` (gecikme düşük) |
| Yedek seçenek | `gemini-3.1-flash-lite` (o da ücretsiz ve kararlı). Başka model adı yazılırsa yapay zekâ **açılmaz** |

Neden daha büyük model değil? NEYSEK'te model yalnızca sunucunun hazırladığı kısa aday listesinden seçim yapar ve kısa
Türkçe açıklama yazar; hesap yapmaz, veri aramaz. Bu iş için Flash-Lite yeterlidir. Ayrıca büyük modellerin ücretsiz günlük hakkı
çok daha düşüktür.

## Ücretsiz kullanım koşulları (özet — kesin kurallar Google'ın sayfalarındadır)

- **Faturalandırma yoksa ücret yoktur.** Bir Google Cloud projesine faturalandırma hesabı bağlanırsa aynı anahtarla yapılan
  istekler ücretli katmana geçer. NEYSEK bunu sizin yerinize göremez; bu yüzden yapay zekâ yalnız `GEMINI_PLAN=free` beyanıyla açılır.
- **Kota proje başınadır** (anahtar başına değil). Günlük sayaç Pasifik saatiyle gece yarısı (Türkiye saatiyle 10:00–11:00) sıfırlanır.
  Güncel dakika/gün sınırları **AI Studio → Rate limits** sayfasında görünür; resmî sayfa sabit tablo yayımlamıyor.
- **Veri işleme (ücretsiz katman):** Google, ücretsiz katmana gönderilen istem ve yanıtları ürünlerini geliştirmek için kullanabilir;
  insan değerlendiriciler hesap bağlantısı ayrıldıktan sonra okuyabilir. Google'ın açık uyarısı: ücretsiz hizmete **hassas, gizli
  ya da kişisel bilgi gönderilmemeli**.
- **Yaş ve kullanım:** API'yi kullanmak için 18 yaş üstü olmak gerekir; 18 yaş altına yönelik ya da onların kullanması muhtemel
  uygulamalarda kullanılamaz. Koşullar hizmeti profesyonel/geliştirici kullanımı için konumlandırır.
- **Bölge:** Avrupa Ekonomik Alanı, İsviçre ve Birleşik Krallık'taki kullanıcılara açılan uygulamalarda yalnız ücretli hizmet kullanılabilir.
  NEYSEK bu aşamada yerel üniversite projesidir; bu bölgelere yayın yapılmamalıdır.
- Kaynaklar: ai.google.dev/terms (Gemini API Additional Terms, 23.03.2026 yürürlük), ai.google.dev/gemini-api/docs/pricing,
  ai.google.dev/gemini-api/docs/rate-limits.

> Gerçek kullanıcı verisiyle (KVKK) kullanıma geçmeden önce aydınlatma metni ve gerekirse ücretli/veri işleme sözleşmeli katman
> değerlendirilmelidir. Şu an uygulama mesajları Google'a göndermeden önce e-posta, telefon numarası ve koordinatları siler; ad,
> şifre, e-posta ve kesin konum hiç gönderilmez.

## Sizin yapacağınız adımlar (anahtar oluşturma)

1. **aistudio.google.com** adresine Google hesabınızla girin (18+).
2. Sol menüden **Get API key / API keys** → **Create API key**. Yeni bir proje oluşturmasına izin verin
   (faturalandırması OLMAYAN yeni proje en güvenlisidir). Kredi kartı ya da faturalandırma **eklemeyin**.
3. AI Studio'da anahtarın bulunduğu projenin **Plan / Tier** bilgisinin **Free** olduğunu kontrol edin. "Set up billing" ya da
   "Upgrade" düğmelerine basmayın.
4. Anahtarı kopyalayın ve **yalnız** `server/.env` dosyasına yazın (sohbete, koda, ekran görüntüsüne yapıştırmayın).
   Faturalandırma ve koşulları doğruladıktan **sonra** üç onayı ekleyin:
   ```
   GEMINI_ENABLED=true
   GEMINI_API_KEY=AIza...(sizin anahtarınız)
   GEMINI_PLAN=free
   GEMINI_TERMS_CONFIRMED=true
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
5. İsterseniz AI Studio → **Rate limits** sayfasındaki değerlere göre sunucu sınırlarını daha da düşürün
   (`GEMINI_MAX_PER_MIN`, `GEMINI_MAX_PER_DAY`; varsayılan 8/dk ve 200/gün, ücretsiz kotanın altında kalacak şekilde seçildi).
6. Proje klasöründe `npm run ai:check` çalıştırın. Bu komut gerçek Gemini'ye **1 istek** atar ve şunları gösterir:
   yapay zekâ açık mı, yanıt gerçekten Gemini'den mi geldi, kartlar doğrulanmış menüden mi, koruma kontrolü geçti mi.
   Anahtar ekrana yazılmaz.
7. `npm run server` çıktısında sunucu çalışırken uygulamadaki Asistan ekranının alt başlığı **"Yapay zekâ · doğrulanmış menüler"** olmalı.

Anahtar sızdıysa: AI Studio → API keys → anahtarı **silin** ve yenisini oluşturun.

## Uygulamanın davranışı

| Durum | Ne olur |
|---|---|
| Kapalı (varsayılan) / anahtar yok / `GEMINI_PLAN` "free" değil / koşul onayı yok / izinsiz model | Gemini'ye istek atılmaz; asistan **kural tabanlı** çalışır ve bunu söyler |
| Kullanıcının günlük 10 mesajı doldu | Kural tabanlı + "bugünkü hakkın doldu" bildirimi; Türkiye saatiyle gece yarısı yenilenir |
| Anahtar geçersiz | Kural tabanlı + "anahtar geçersiz" bildirimi; 10 dk Gemini'ye istek atılmaz |
| Dakikalık kota (429) | Kural tabanlı + bildirim; Google'ın önerdiği süre kadar (en az 10 sn) istek atılmaz |
| Günlük kota (429) | Kural tabanlı + "bugünkü hak doldu" bildirimi; ertesi gün sıfırlanana kadar istek atılmaz |
| İnternet / Google kesintisi, zaman aşımı (15 sn) | Kural tabanlı + bildirim; 30 sn istek atılmaz |
| NEYSEK sunucusuna ulaşılamıyor | Cihazdaki kural motoru son yüklenen doğrulanmış menülerle yanıt verir ve bunu söyler |
| Supabase'e ulaşılamıyor (önbellek de yok) | "Restoran veritabanına şu an ulaşılamıyor" — uydurma ya da örnek veri gösterilmez |
| Uygun ürün yok / bütçe bitti / alerjen bilgisi yok | Gemini çağrılmaz (kota harcanmaz); dürüst, deterministik yanıt |

Otomatik yeniden deneme **yoktur**; kota dolunca **ücretli modele geçilmez**.

## Kota sayaçları yeniden başlatmada sıfırlanır mı?

**Hayır (27.11.2026 düzeltmesi).** Önceden sayaçlar yalnız bellekteydi; sunucu yeniden başlatılınca günlük sayaç ve 429 sonrası
bekleme sıfırlanıyordu. Artık `server/.cache/assistant-quota.json` dosyasında tutuluyor (git'e girmez; ham IP değil, tuzlu özet).
Dosya silinirse ya da bozulursa sayaçlar sıfırdan başlar (Google'ın kendi kotası yine geçerlidir; aşılırsa 429 → kural tabanlı).
