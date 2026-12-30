# NEYSEK? — Ne yesek? Bütçene göre seç.

> **Hızlı başlangıç:** [`CALISTIRMA_TALIMATLARI.md`](CALISTIRMA_TALIMATLARI.md)

Öğrenci dostu yemek ve bütçe planlama uygulaması. Vite + React + TypeScript.

Bu klasör, onaylanan `NEYSEK_Prototip_11_4.html` prototipinin kaynak koda taşınmış hâlidir. Tasarım, işlevler, animasyonlar, fontlar, marka varlıkları ve 30 yemeklik görsel kütüphanesi birebir korunmuştur.

## İlk kurulum ve üretim derlemesi (Windows / macOS / Linux)

1. Node.js **22.18 veya üstü** (LTS) kurun: <https://nodejs.org>. Kontrol: `node -v`
2. Proje klasöründe bir terminal açın (Windows: klasörde adres çubuğuna `cmd` yazıp Enter).
3. `npm install` — paketleri resmî npm deposundan indirir ve **package-lock.json** oluşturur (bu dosyayı saklayın; sonraki kurulumlarda `npm ci`).
4. `npm run doctor` — "✔ Ortam hazır" yazmalı.
5. `npm run build` — tür denetimi (tsc) + Vite üretim derlemesi + gizli bilgi taraması. Sonuç `dist/` klasöründe.
6. İsteğe bağlı tam kontrol: `npm run release:check`

```bash
npm install
npm run dev          # geliştirme (gerçek mod: yalnız gerçek kullanıcı değerlendirmeleri; ayrıca npm run server gerekir)
npm run dev:sunum    # SUNUM MODU geliştirme: gerçek işletme/menü/fiyat + etiketli örnek değerlendirmeler, sunucusuz
npm run build:share  # tek dosya: dist-share/NEYSEK.html (internetsiz açılır, paylaşılabilir)
npm run build:admin  # YÖNETİM PANELİ: dist-admin/ (geliştirmede: npm run dev → /admin.html) — docs/YONETIM_PANELI.md
npm run build:sunum  # SUNUM MODU: dist-sunum/NEYSEK_sunum.html (gerçek işletmeler + etiketli simülasyon değerlendirmeleri)
npm run build        # dist/ (statik hosting / ileride Electron)
npm run server       # NEYSEK backend (Supabase/OSM/Gustu bağlantıları yalnız burada)
npm test && npm run test:server
npm run release:check  # yayın öncesi: sızıntı taraması + testler + derleme
```

- Mimari, veri sağlayıcıları, OSM atıf koşulları, anahtar güvenliği ve Electron hazırlığı: [`docs/MIMARI.md`](docs/MIMARI.md)
- **Güncel aşama, kararlar ve yol haritası:** [`docs/PROJE_DURUMU.md`](docs/PROJE_DURUMU.md) · Claude Code talimatları: [`CLAUDE.md`](CLAUDE.md), uzman ajanlar `.claude/agents/`, skill'ler `.claude/skills/`.
- **Tarayıcı testleri:** `npm run test:e2e` (Playwright; normal + sunum, mobil + masaüstü, görsel karşılaştırma; canlı veritabanı kullanmaz). Kurulum: `..\claude-kurulum-7-2-2-2\KURULUM_CALISTIR.cmd`.
- **Teslim hedefleri (Aralık 2026):** Windows EXE + Expo Go (QR). PWA/web paylaşım bağlantısı teslim hedefi değildir.
- **Yemek Asistanı:** iki kiplidir. Varsayılan kip kural tabanlıdır ve anahtar gerektirmez. İsteğe bağlı yapay zekâ kipi Claude API ile çalışır: anahtar yalnız `server/.env` içinde durur, kullanıcının açık izni ve kota gerekir — [`docs/M38_YAPAY_ZEKA.md`](docs/M38_YAPAY_ZEKA.md). Gemini bağlantısı kapalıdır; [`docs/GEMINI_KURULUM.md`](docs/GEMINI_KURULUM.md) yalnız geçmiş kayıttır.
- **Yerel geliştirme:** `npm run server` + `npm run dev` yeterlidir; sunucu adresi (`http://127.0.0.1:8787`) geliştirmede otomatik tanımlanır (`set VITE_NEYSEK_API_URL` gerekmez). Farklı port için kök dizinde `.env` içine `VITE_NEYSEK_API_URL=` yazılır.
- **Değerlendirmeler (Aşama 6.1):** gerçek kullanıcı puanları ve yorumları, Haftanın Öğrenci Dostu — bkz. `docs/MIMARI.md` §14.
- **Akıllı arama (Aşama 7.1):** Ana sayfadaki "Restoran, yemek veya mutfak ara" çubuğu → `#/search`. Restoran/marka/şube, ürün/içecek, kategori, mutfak türü ve fiyat ("150 TL altı", "100-200 TL", "uygun fiyatlı") ile arar; Türkçe karakter ve küçük yazım hatalarına toleranslıdır. Yalnız gerçek katalogda arar; dizin bir kez yüklenir, yazarken sunucuya istek gitmez. Ayrıntı: `docs/MIMARI.md` §18.
- **Sunum menüleri ve tahmini fiyatlar (Aşama 7.0.1):** yalnız sunum modunda, menüsü olmayan 18 şubeye 6 "Marka menüsü" ve 12 "Örnek menü" (252 ürün, `fixtures/sunum/menuler-ek.json`); her fiyat "Tahmini" etiketli, plana eklenince toplam "tahmini" yazar. Doğrulanmış 4 menüye dokunulmaz; normal uygulamada bu veri yoktur. Restoran detayında ilk 4 değerlendirme + "Tüm değerlendirmeleri gör"; Google Haritalar düğmesi düzeltildi. 70 yeni temsili fotoğraf ve art arda aynı görseli önleyen alternatif havuzu. Canlıya aktarılmadı: taslaklar `data-review/asama-7-0-1/`. Ayrıntı: `docs/MIMARI.md` §19, `docs/GORSEL_KUTUPHANESI.md` §7.
- **Giriş ekranı (Aşama 7.2.1):** koyu yeşil zemin, krem dalga içinde orijinal tam logo (`logo-full-hd.webp`, `marka/NEYSEK_logo_tam_seffaf.png`'nin değiştirilmemiş WebP kopyası), Pexels lisanslı burger fotoğrafı, "Hemen Başla" (kayıt/misafir) ve "Giriş Yap". Yazı tipi Plus Jakarta Sans (SIL OFL) yalnız bu ekranda. Ayrıntı: `docs/MIMARI.md` §20. Yedek: `..\yedek-asama-7-2-oncesi\` (geri dönüş: `GERI_DONUS.md`).
- **Ana sayfa (Aşama 7.2.2):** logo + konum + profil, selamlama, "Bugün NEYSEK?" afişi, ana sayfada anlık arama (Keşfet ile aynı arama altyapısı), gerçek katalogdan türetilen yemek türü kategorileri, kompakt günlük bütçe kartı, Haftanın Öğrenci Dostu Lezzetleri, sıradaki öğün, bütçeye uygun öneriler, restoranlar ve Yemek Asistanı. Ayrıntı: `docs/MIMARI.md` §21. Yedek: `..\yedek-asama-7-2-2-oncesi\`.
- **Değerlendirmeler neden `npm run dev`'de görünmüyor?** Normal uygulama YALNIZ gerçek kullanıcı değerlendirmelerini gösterir; canlı veritabanında henüz gerçek değerlendirme yok, bu yüzden "Henüz değerlendirme yok" yazar (beklenen davranış). 552 örnek değerlendirme yalnız **sunum modunda** görünür:
  - Geliştirirken: `npm run dev:sunum` (tarayıcıda `sunum.html` açılır; `npm run server` gerekmez).
  - Paylaşmak için: `npm run build:sunum` → `dist-sunum/NEYSEK_sunum.html`.
  - Örnek veriler gerçek değerlendirme tablolarına hiç yazılmaz; normal paketlere girmez (`npm run check:demo-free`).
- **Görsel kütüphanesi (Aşama 7):** [`docs/GORSEL_KUTUPHANESI.md`](docs/GORSEL_KUTUPHANESI.md) — kaynaklar ve lisanslar, ürün türü eşleştirmesi, kapaklar, yeni görsel ekleme. 3D/AR/kamera özellikleri kapsam dışıdır.
- **Hesaplar (Aşama 6):** [`docs/HESAP_KURULUM.md`](docs/HESAP_KURULUM.md) — Supabase Auth, ücretsiz e-posta sınırları, panel ayarları · KVKK taslakları: [`docs/KVKK_AYDINLATMA_METNI.md`](docs/KVKK_AYDINLATMA_METNI.md), [`docs/GIZLILIK_POLITIKASI.md`](docs/GIZLILIK_POLITIKASI.md), [`docs/KULLANIM_KOSULLARI.md`](docs/KULLANIM_KOSULLARI.md), [`docs/ACIK_RIZA_METNI_YAPAY_ZEKA.md`](docs/ACIK_RIZA_METNI_YAPAY_ZEKA.md) · Kullanıcı testleri: [`docs/FINAL_KULLANICI_TESTLERI.md`](docs/FINAL_KULLANICI_TESTLERI.md)
- **Planlar:** [`docs/PLAN_5_1.md`](docs/PLAN_5_1.md) (Planıma ekle veri modeli) · [`docs/FINAL_REVIZYON.md`](docs/FINAL_REVIZYON.md) (yanlış görseller)
- **Güvenlik kuralları (her aşamada geçerli):** [`docs/GUVENLIK.md`](docs/GUVENLIK.md). Supabase/Gemini bilgileri yalnız sunucuda; istemci yalnız kendi backend'imizle konuşur; GitHub'a yalnız boş `.env.example` dosyaları girer.
- Supabase migration'ları: [`supabase/migrations/`](supabase/migrations) — 001–014 canlıya uygulandı (durum: [`docs/SUPABASE_KURULUM.md`](docs/SUPABASE_KURULUM.md)) · yerel doğrulama: `npm run db:verify`

**Veri durumu (Aşama 4.6):** Şubeler marka altında gruplanır; belirsiz ek ücretler kesin toplamlara eklenmez; demo verisi üretim paketine hiç girmez (`npm run check:demo-free`). Planlar: [`docs/PLAN_4_6.md`](docs/PLAN_4_6.md) · Supabase: [`docs/SUPABASE_KURULUM.md`](docs/SUPABASE_KURULUM.md).

**Veri durumu (Aşama 4.4):** Dağıtılan sürüm yalnız **doğrulanmış Bandırma işletmelerini** ve kaynağı belli fiyatları gösterir. Örnek veri yalnız geliştirici test modundadır (`npm run build:share:demo`). İnceleme tablosu: `data-review/`.

**Önceki durum notları:**
- Backend tanımlı değilse (`VITE_NEYSEK_API_URL` boş) uygulama yalnız **temsili örnek veriyle** çalışır.
- Backend tanımlıysa Keşfet → Restoranlar sekmesi **Bandırma'daki gerçek işletmeleri** OpenStreetMap'ten gösterir (© OpenStreetMap katkıda bulunanlar, ODbL). Bu işletmeler için menü, fiyat, puan ve yorum henüz yok ve uydurulmaz.
- Yemek görselleri yapay zekâ ile üretilmiş temsili görsellerdir ve "Temsili görsel" etiketiyle gösterilir.
