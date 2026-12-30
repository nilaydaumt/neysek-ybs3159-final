# NEYSEK? — Backend (sunucu)

NEYSEK? uygulamasının sunucusu. Node.js ile yazılmıştır ve **dış paket bağımlılığı yoktur**; TypeScript dosyaları Node.js 22.18+ ile doğrudan çalışır.

## Ne yapar?

- Uygulamanın konuştuğu tek adrestir: tarayıcı ve telefon yalnız bu sunucuyla konuşur, üçüncü taraf servislere doğrudan bağlanmaz.
- Kataloğu (işletme, menü, fiyat) sunar; Supabase tanımlı değilse `data/` klasöründeki JSON dosyalarını kullanır.
- Hesap, plan, harcama, favori ve değerlendirme uçlarını sağlar (Supabase tanımlıysa).
- Yemek Asistanı'nı çalıştırır: varsayılan kip kural tabanlıdır; isteğe bağlı yapay zekâ kipi Claude API kullanır.
- Kimlik doğrulama, girdi denetimi ve istek sınırlama (rate limit) burada yapılır.

## Klasörler

| Klasör | İçerik |
|---|---|
| `src/` | Sunucu kaynak kodu (`index.ts` giriş noktası, `app.ts` yönlendirme, `assistant/` asistan, `providers/` veri sağlayıcıları) |
| `tests/` | Sunucu testleri (153 test) |
| `data/` | Depoyla gelen katalog ve yapılandırma verileri (JSON) |
| `.env.example` | Ortam değişkenlerinin **boş** şablonu |

## Çalıştırma

```bash
npm start        # http://127.0.0.1:8787  →  denetim: /api/health
npm test         # 153 test
```

Kurulum gerekmez (`npm install` gerekli değildir). Ortam dosyası olmadan da açılır.

> **Bağımlılık notu:** Sunucu, bütçe, alerjen ve arama gibi ortak iş kurallarını uygulamayla paylaşır ve bunları `../ai-app/src` altından içe aktarır. Bu nedenle `backend` klasörü, depodaki `ai-app` klasörüyle **birlikte** durmalıdır.
> Aynı sunucu kodu `ai-app/server` altında da bulunur; uygulamanın derleme ve test betikleri o konumu kullanır (`ai-app` içinde `npm run server`). İki kopya aynı kaynaktır; bu klasörde yalnız içe aktarma yolları yeni konuma göre düzenlenmiştir.

## İsteğe bağlı hizmetler

`.env.example` dosyasını `.env` adıyla kopyalayıp yalnız kullanacağınız hizmetin değerlerini doldurun:

| Hizmet | Değişkenler |
|---|---|
| Supabase (hesap, bulut eşitleme, değerlendirmeler) | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` |
| Claude API (asistanın yapay zekâ kipi) | `ANTHROPIC_API_KEY`, `CLAUDE_ENABLED` ve kota değişkenleri |

## Güvenlik

- `.env` dosyası depoya eklenmez; bu depoda **hiçbir anahtar bulunmaz**.
- Gizli anahtarlar yalnız sunucuda durur; istemciye ve derlenmiş dosyalara girmez.
- Şifreler ve oturum anahtarları günlüklere yazılmaz.
