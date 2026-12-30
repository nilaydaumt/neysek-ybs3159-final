# NEYSEK? — Çalıştırma Talimatları

Bu belge, NEYSEK? uygulamasını kaynak koddan çalıştırmak için gereken adımları anlatır.
Uygulama **hiçbir API anahtarı, hesap ya da ücretli hizmet olmadan** çalışır; anahtar gerektiren özellikler isteğe bağlıdır ve varsayılan olarak kapalıdır.

## 1. Gereksinimler

| Gereksinim | Sürüm | Kontrol |
|---|---|---|
| Node.js | 22.18 veya üstü | `node -v` |
| npm | Node.js ile birlikte gelir | `npm -v` |
| İnternet | Yalnız ilk kurulumda (paketleri indirmek için) | |

Node.js kurulu değilse <https://nodejs.org> adresinden LTS sürümü kurun.

## 2. Kurulum

Bu deponun **`ai-app`** klasöründe bir terminal açın (Windows: klasörün adres çubuğuna `cmd` yazıp Enter). Aşağıdaki bütün komutlar `ai-app` klasöründe çalıştırılır.

```bash
npm ci
npm run doctor
```

- `npm ci`, paketleri `package-lock.json` dosyasındaki sürümlerle kurar.
- `npm run doctor`, ortamı denetler; **“✔ Ortam hazır”** yazmalıdır.

## 3. En kolay yol: sunum modu (sunucusuz, anahtarsız)

```bash
npm run dev:sunum
```

Tarayıcıda <http://localhost:5173/sunum.html> açılır. Bu kip:

- sunucu, veritabanı ve anahtar gerektirmez;
- Bandırma'daki işletmeleri, menüleri ve fiyatları depodaki veriden gösterir;
- değerlendirmeleri “örnek” etiketiyle gösterir (gerçek kullanıcı değerlendirmesi değildir).

Telefon görünümü için tarayıcıda geliştirici araçlarını açıp (F12) cihaz kipini seçin; uygulama telefon ekranı için tasarlanmıştır.

Durdurmak için terminalde `Ctrl + C`.

## 4. Tek dosyalık sürüm (kurulumsuz paylaşım)

```bash
npm run build:sunum
```

`dist-sunum/NEYSEK_sunum.html` dosyası oluşur. Bu dosya çift tıklanarak tarayıcıda açılır; internet ve sunucu gerektirmez.

## 5. Normal mod (kendi sunucusuyla)

İki ayrı terminalde:

```bash
npm run server      # 1. terminal → http://127.0.0.1:8787
npm run dev         # 2. terminal → http://localhost:5173
```

Sunucu, ortam dosyası olmadan da açılır ve kataloğu depodaki JSON dosyalarından sunar.
Bu durumda uygulama **“Misafir olarak devam et”** ile kullanılır; bütçe, plan, keşif, sepet ve kural tabanlı Yemek Asistanı çalışır.

Sunucunun çalıştığını denetlemek için: <http://127.0.0.1:8787/api/health> → `{"ok":true,...}`

## 6. İsteğe bağlı hizmetler (kendi anahtarlarınızla)

Aşağıdaki özellikler anahtar gerektirir ve depoda **hiçbir anahtar bulunmaz**. Kullanmak isteyen kendi hesabını açar:

| Özellik | Gerekli olan | Ayar dosyası |
|---|---|---|
| Hesap açma, giriş, bulut eşitleme, gerçek değerlendirmeler | Kendi Supabase projeniz | `server/.env` |
| Yemek Asistanı'nın yapay zekâ kipi | Kendi Anthropic (Claude) API anahtarınız | `server/.env` |

Adımlar:

1. `server/.env.example` dosyasını `server/.env` adıyla kopyalayın.
2. Yalnız kullanacağınız hizmetin değerlerini doldurun. Değişken adları ve açıklamaları dosyanın içindedir.
3. Veritabanı şeması için `supabase/migrations/` klasöründeki dosyaları sırayla kendi Supabase projenize uygulayın (ayrıntı: `docs/SUPABASE_KURULUM.md`).
4. Sunucuyu yeniden başlatın: `npm run server`.

Yapay zekâ kipi ayrıca uygulama içinde kullanıcının açık iznini ister; izin verilmezse asistan kural tabanlı çalışır (ayrıntı: `docs/M38_YAPAY_ZEKA.md`).

## 7. Testler

```bash
npm test             # arayüz ve iş kuralları birim testleri
npm run test:server  # sunucu testleri
npm run typecheck    # tür denetimi
npm run build        # üretim derlemesi + gizli bilgi taraması → dist/
```

Tarayıcı testleri (`npm run test:e2e`) Playwright ve yüklü bir Chrome gerektirir; canlı veritabanı kullanmaz.

## 8. Telefonda önizleme (isteğe bağlı, Windows)

`NEYSEK_BASLAT.bat` dosyası, bilgisayarda çalışan uygulamayı aynı Wi-Fi'daki telefonda Expo Go ile açmak içindir. Adımlar: `mobil-onizleme/README.md`.

## 9. Güvenlik kuralları

- `.env` dosyaları depoya **eklenmez**; `.gitignore` bunu engeller. Yalnız boş `.env.example` dosyaları paylaşılır.
- Anahtarlar yalnız sunucuda (`server/.env`) durur; tarayıcıya ve derlenmiş dosyalara girmez.
- Gönderimden önce `npm run check:secrets` çalıştırın; **“✔ Gizli bilgi taraması temiz”** yazmalıdır.
- Bir anahtarı yanlışlıkla paylaştıysanız dosyayı silmek yetmez: anahtarı ilgili serviste iptal edip yenisini oluşturun.

## 10. Sık karşılaşılan sorunlar

| Belirti | Çözüm |
|---|---|
| `npm run doctor` “Node … eski” diyor | Node.js 22.18 veya üstünü kurun. |
| “Eksik paket” uyarısı | `npm ci` komutunu yeniden çalıştırın. |
| 5173 portu dolu | Açık kalan eski terminali kapatın ya da Vite'ın önerdiği yeni adresi kullanın. |
| Normal modda “sunucuya ulaşılamadı” | `npm run server` komutunun ayrı bir terminalde çalıştığından emin olun. |
| Hesap açılamıyor | Supabase tanımlı değildir; “Misafir olarak devam et” seçeneğini kullanın ya da 6. bölümü uygulayın. |

## Doğrulama kaydı

Bu talimatlar 29 Aralık 2026'da temiz bir kopyada, Node.js 22.24 ile Linux üzerinde denendi:
`npm ci`, `npm run doctor`, `npm run typecheck`, `npm test` (273 test), `npm run test:server` (153 test), `npm run build`, `npm run build:sunum`, `npm run dev:sunum`, `npm run dev` ve anahtarsız `npm run server` çalıştı.
Windows'taki `.bat` dosyaları, Expo Go önizlemesi, tarayıcı testleri ve anahtar gerektiren isteğe bağlı hizmetler bu denemenin kapsamında değildi.
