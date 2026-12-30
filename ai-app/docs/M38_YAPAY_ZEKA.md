# M38 · Gerçek yapay zekâ asistanı (25 Aralık 2026)

Yemek Asistanı artık gerçek bir üretici yapay zekâ modeliyle (Claude API · `claude-haiku-5-5`) sohbet edebiliyor. Mevcut maskot, sohbet
arayüzü ve kural tabanlı asistan korunuyor; yapay zekâ kullanılamadığı her durumda asistan kendiliğinden kural tabanlı çalışıyor.

> **Durum:** kod tamam ve testli. **Gerçek Claude API ile bu ortamda DENENMEDİ** (anahtar yalnız kullanıcının bilgisayarında).
> Gerçek bağlantı `NEYSEK_AI_KONTROL.bat` (ya da `npm run ai:check`) ile bilgisayarda doğrulanır.

## Nasıl çalışır

1. Telefon/tarayıcı yalnız NEYSEK sunucusuyla konuşur. API anahtarı yalnız `server/.env` içindedir; uygulamaya, HTML'e, EXE'ye girmez.
2. Kullanıcı Yemek Asistanı ekranında **açık rıza** vermedikçe hiçbir mesaj dış servise gitmez (varsayılan: izin yok). İzin
   Profil → Gizlilik ve güvenlik'ten verilip geri alınabilir.
3. İzin varsa sunucu, mevcut akışı kullanır: girdi doğrulama → katalogdan aday havuzu → **tek** Claude isteği → çıktı doğrulama.
   Model yalnız aday listesinden kimlik seçip açıklama yazar; ürün, işletme ve fiyatlar her zaman NEYSEK kataloğundan gelir
   (uydurma ürün/fiyat reddedilir; bütçe ve alerjen korumaları aynen çalışır).
4. Yanıt yapay zekâdan geldiyse sohbet balonunda küçük bir **AI** etiketi görünür.

Kullanılanlar: restoran ve menü (aday listesi), bütçe (günlük/haftalık, harcanan, kalan, öğünler, planlananlar), kullanıcı tercihleri
(mutfak tercihleri, mahalle adı, saat dilimi), son birkaç mesaj.

**Dış servise gönderilmeyenler:** ad, e-posta, şifre, konum koordinatı, kaçınılan içerik/alerji listesi, harcamalara yazılan açıklamalar.
Mesajdaki e-posta/telefon/koordinat benzeri bilgiler sunucuda ayıklanır. Mesaj içeriği sunucuda saklanmaz, günlüğe yazılmaz.

## Bütçe ve kota

| Ayar (`server/data/ai-butce.json`) | Değer |
|---|---|
| Abonelikle gelen kredi | 100 $ |
| Güvenlik rezervi (dokunulmaz) | 10 $ |
| Kullanılabilir toplam | 90 $ (kredi dönemi başına) |
| Kullanıcı başına | 3 $ / ay (Türkiye saatiyle takvim ayı) |
| Kredinin bitişi | 8 Ocak 2027 00:36 (Console › Billing'den) |
| Model ve fiyat | Claude Haiku 5.5 · girdi 0,10 $ / çıktı 0,50 $ (milyon belirteç) — platform.claude.com fiyat sayfası, 25.12.2026 |

- Maliyet, API'nin her yanıtta bildirdiği **gerçek** belirteç sayısından hesaplanır ve `server/.cache/assistant-spend.json` defterine yazılır
  (sunucu yeniden başlasa da sıfırlanmaz; dosyada kullanıcı kimliği yerine tuzlu özet tutulur).
- İstekten önce en kötü durum maliyeti ayrılır; bütçe buna yetmiyorsa **istek hiç atılmaz**. Eşzamanlı istekler de sınırı aşamaz.
- Tipik bir mesaj ≈ 0,0004–0,001 $. 3 $ kabaca birkaç bin mesaja, 90 $ yüz binin üzerinde mesaja yeter.
- "Kullanıcı": hesaplıysa doğrulanmış kullanıcı kimliği, misafirse cihazın IP adresi.
- Kullanıcı kotası, toplam bütçe ya da kredi süresi dolunca: kural tabanlı yanıt + kısa açıklama. Sohbet kesilmez.
- Kredi yenilenirse `ai-butce.json` içindeki `creditExpiresAt` yeni bitiş tarihiyle güncellenir ve sunucu yeniden başlatılır; tarih
  değişince toplam sayaç sıfırlanır. (Max'in her ay yeni kredi verip vermediği doğrulanmadı.)

### "Aboneliğin dışına çıkılmasın" güvencesi

1. **Hesap:** Console'da kayıtlı ödeme yöntemi yok (kullanıcının 25 Aralık ekran görüntüsü). Kart olmadığı için otomatik yükleme
   çalışamaz; kredi bitince API istekleri reddeder, para çekilmez. Asıl güvence budur. **Kart eklenmemeli, "Buy credits" kullanılmamalı.**
2. **Uygulama:** 90 $ sayaç ve 10 $ rezerv; fiyatı kayıtlı olmayan (pahalı) modele geçiş yok; otomatik yeniden deneme yok;
   kodda ödeme/kredi satın alma ile ilgili hiçbir istek yok (yalnız mesaj üretme ucu çağrılır).
3. **Hata durumları:** kredi bitti → 6 saat yeniden denenmez; geçersiz anahtar → 30 dk; hız sınırı/yoğunluk → kısa bekleme;
   zaman aşımı → en kötü durum maliyeti harcanmış sayılır; defter okunamıyorsa yapay zekâ kapalı başlar.

## Kullanıcının yapması gerekenler

1. `NEYSEK_AI_KONTROL.bat` dosyasını çalıştır: anahtarı, bütçeyi ve gerçek bağlantıyı tek istekle dener (0,001 $'ın altında). Anahtar ekrana yazılmaz.
2. Sunucuyu yeniden başlat (`NEYSEK_DURDUR.bat` → `NEYSEK_BASLAT.bat`); uygulamada Yemek AI sekmesinde izin kartı çıkar.
3. Ara sıra Console › Billing'de kalan krediyi kontrol et; uygulamadaki sayaçla arasında fark olabilir (rezerv bunun içindir).

## Açık konular (karar kullanıcıda)

- **KVKK:** sohbet içeriğinin Anthropic'e (yurt dışı) aktarımı için açık rıza metni güncellendi (sürüm 2026-12-25.1), ama metnin kendi notu geçerli:
  düzenli aktarımda açık rıza tek başına yeterli olmayabilir (KVKK m.9); hukuki inceleme yapılmadı. Metinler hâlâ **taslak**.
- **Sürüm değişikliği:** belge sürümü değiştiği için hesaplı kullanıcılarda kullanım koşulları kaydı "yeni sürüm var" olarak görünür.
- **Sohbet kipi (25 Aralık · 2, kullanıcı isteği):** izin varken selamlaşma, günlük sohbet, kapsam dışı sorular ve bütçe/harcama/plan soruları da yapay zekâya gider; öneri istenmediyse ürün kartı çıkmaz. Ürün/fiyat uydurmama, bütçe ve alerjen kuralları sohbette de geçerlidir; yanıtta bağlamda olmayan bir tutar geçerse yanıt gösterilmez, hazır yanıta dönülür. İzin yokken ya da yapay zekâ kullanılamazken bu mesajlar eskisi gibi kural tabanlı yanıtlanır.
- **Sunum sürümü ve tek dosyalık önizleme:** sunucu olmadığı için yapay zekâ yoktur; asistan kural tabanlıdır.
- Eski Gemini yolu kodda duruyor ve kapalı; Claude açıkken kullanılmaz.

## Dosyalar

Yeni: `server/src/assistant/claude.ts`, `server/src/assistant/spend.ts`, `server/data/ai-butce.json`, `server/tests/assistant-claude.test.ts`,
`src/features/assistant/consent.ts`, `e2e/m38.spec.ts`, `NEYSEK_AI_KONTROL.bat`, `docs/M38_YAPAY_ZEKA.md`.

Değişen: `server/src/config.ts`, `server/src/assistant/index.ts`, `server/src/assistant/engine.ts`, `server/src/assistant/prompt.ts`,
`server/.env.example`, `scripts/ai-check.ts`, `src/features/assistant/remote.ts`, `src/features/legal/texts.ts` (+ `docs/` altındaki dört metin),
`src/screens/Assistant.tsx`, `src/screens/Account.tsx`, `src/styles/anasayfa.css`.

`server/.env` dosyası okunmadı ve değiştirilmedi.

## Test sonuçları (Linux; gerçek Claude API YOK, sahte yanıtlarla)

| Denetim | Sonuç |
|---|---|
| Tip denetimi | temiz |
| Birim testleri | 185 / 185 |
| Sunucu testleri | 143 / 143 (130 → 143; 13 yeni Claude testi) |
| Tarayıcı testleri | 311 geçti · 77 atlandı · 0 başarısız (tam tur, sohbet kipinden önce). Sohbet kipinden sonra asistanla ilgili beş dosya yeniden çalıştırıldı: 95 geçti · 17 atlandı · 0 başarısız; tam tur tekrarlanmadı |
| Gizli bilgi taraması | temiz |

Sunucu testlerinin kapsamı: rıza yokken dış istek yok · anahtar yalnız başlıkta, günlükte/yanıtta yok · veri azaltma · uydurma ürün reddi ·
gerçek kullanımdan maliyet · kullanıcı başına aylık bütçe ve ay dönüşü · toplam bütçe ve eşzamanlı istekler · kredi bitiş tarihi ve yeni dönem ·
defterin kalıcılığı ve bozuk defterde kapalı kalma · kredi bitti / geçersiz anahtar / hız sınırı / yoğunluk / ağ / zaman aşımı / hatalı yanıt.

**Doğrulanmayanlar:** gerçek Claude API çağrısı (model adı, yanıt biçimi ve kredi hatasının gerçek metni belgelerden ve API bilgisinden alındı;
`NEYSEK_AI_KONTROL.bat` ile doğrulanmalı), gerçek telefon, hesaplı kullanıcıda rıza kaydının sunucuya yazılması.
