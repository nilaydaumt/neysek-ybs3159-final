# NEYSEK — Claude Code proje talimatları

NEYSEK ("Ne yesek?"), Bandırma'daki üniversite öğrencileri için öğün ve günlük bütçe planlama uygulamasıdır.
Kalıcı kurallar bu dosyadadır. Ayrıntılı çalışma yöntemleri `.claude/skills/` altındaki skill'lerde,
güncel aşama ve yol haritası `docs/PROJE_DURUMU.md` dosyasındadır. Yazışma dili Türkçedir.

## Mimari (korunur)

- React 19 + Vite + TypeScript (`src/`). Yeni çatı veya UI kütüphanesi eklenmez.
- Kendi Node sunucumuz (`server/`) Supabase ile konuşan tek katmandır. İstemci Supabase'e doğrudan bağlanmaz.
  Supabase şeması, RLS ve sunucu mimarisi gerekçesiz değiştirilmez.
- İki çalışma modu ortak bileşenleri kullanır: normal (`index.html` → `src/main.tsx`, yalnız gerçek veri) ve
  sunum (`sunum.html` → `src/presentation/main.tsx` → aynı `src/main.tsx`, etiketli örnek veri). Moda özel
  ayrı ekran kopyası yazılmaz; fark `src/config/mode.ts` bayrakları ve veri katmanıyla yönetilir.
- Ayrıntı: `docs/MIMARI.md`, güvenlik: `docs/GUVENLIK.md`.

## Ürün kararları (Aralık 2026)

- **Final teslim hedefleri:** Windows EXE ve Expo Go'da QR kodla açılan mobil uygulama.
- PWA veya web paylaşım bağlantısı teslim hedefi **değildir**. App Store / Google Play yayını planlanmıyor.
- **Gerçek yapay zekâ API entegrasyonu iptal edildi.** Yemek Asistanı kural tabanlıdır; Gemini veya başka bir
  LLM API'si bağlanmaz.
- **Yerel model (Ollama) da kaldırıldı (M24, 14 Ara 2026).** Bilgisayarda model çalıştırılmaz; Ollama kodu geri eklenmez.
- **Pasif ürünler / arşiv:** `server/src/catalogArchive.ts` (`ARCHIVED_VENUES`, `ARCHIVED_ITEMS`). Buradaki kayıtlar hiçbir ekranda
  gösterilmez; veri silinmez. Yeni ürün/işletme kaldırma kararı yalnız kullanıcınındır.
- **Tahmini fiyat gösterimi (M21/M22):** kutucuk yok; tutarın önünde ≈ (`EstMark`) + bölümde tek kısa not (`EstNote`). Menü durumu:
  “Marka menüsü” (yalnız fiyat tahmini) ≠ “Temsili menü” (ürünler de işletmeye ait değil).
- **İptal edilen aşamalar:** yeni karşılama ekranı; bilgisayar kapalıyken çalışan bulut sunucu. Expo Go QR önizlemesi korunur.
- Onaylanan tasarımlar (giriş ekranı 7.2.1, ana sayfa 7.2.2/7.2.2.1) izinsiz değiştirilmez.
- Orijinal NEYSEK logosu, marka renkleri ve slogan korunur. Logo yeniden üretilmez veya renklendirilmez.
- Mevcut font aileleri korunur (NeysekDisplay, NeysekSatoshi, NeysekJakarta = Plus Jakarta Sans). Yeni font
  eklenmez; yalnız gerekli tipografi iyileştirmeleri yapılır.
- Gerçek veri ile örnek/simülasyon verisi ayrı tutulur ve örnekler her zaman etiketlenir.
- Ücretli hizmet ve gereksiz bağımlılık eklenmez (ek maliyet hedefi 0 TL).
- Kamera, 3D ve AR özellikleri kapsam dışıdır.

## Kesin kurallar

1. **Aşama disiplini:** yalnız istenen aşama yapılır; kullanıcı onayı olmadan sonraki aşamaya geçilmez.
   Akış için `neysek-stage-workflow` skill'ini kullan.
2. **Önce yedek:** her aşamadan önce proje dışına yedek (`..\yedek-asama-X-oncesi\` + `GERI_DONUS.md`).
3. **Gizli bilgiler:** `.env` / `server/.env` okunmaz, değerleri hiçbir çıktıya, loga, rapora, istemciye,
   EXE'ye veya paylaşılan dosyaya yazılmaz. Supabase proje kimliği ve anahtarlar gösterilmez.
4. **Canlı veritabanı:** canlı Supabase'e yazma, migration uygulama, toplu aktarım veya silme yalnız kullanıcının
   açık onayıyla ve önce yerelde test edilmiş planla yapılır. Diğer Supabase projelerine dokunulmaz.
5. **Veri dürüstlüğü:** restoran, şube, menü, fiyat, değerlendirme veya kaynak uydurulmaz. Tahmini fiyat gerçek
   fiyat gibi gösterilmez; temsili görsel gerçek porsiyon gibi sunulmaz; kazanan yoksa kazanan gösterilmez.
6. **Testler:** mevcut testler kaldırılmaz veya gevşetilmez. Çalıştırılmayan test başarılı raporlanmaz;
   simülasyon (headless tarayıcı) ile gerçek cihaz testi ayrı ayrı belirtilir.
7. **GitHub / yayın:** otomatik push, yayın veya harici yükleme yapılmaz.
8. **İzinler:** izin kontrolleri kapatılmaz, `bypassPermissions` kullanılmaz.

## Komutlar

```bash
npm test                 # ön yüz birim testleri (tsx --test tests/*.test.ts)
npm run test:server      # sunucu testleri
npm run typecheck        # tsc (istemci + sunucu)
npm run dev              # normal mod (ayrıca: npm run server)
npm run dev:sunum        # sunum modu, sunucusuz
npm run build:share      # dist-share/NEYSEK.html
npm run build:sunum      # dist-sunum/NEYSEK_sunum.html
npm run check:demo-free  # normal pakette örnek veri yok mu
npm run check:secrets    # gizli bilgi taraması (depo); --dist ile derleme çıktısı
npm run release:check    # tam kontrol zinciri
npm run test:e2e         # Playwright: normal + sunum, mobil (320–430 px) + masaüstü, görsel karşılaştırma
npm run test:e2e:update  # yalnız onaylı bir tasarım değişikliğinden sonra temel ekran görüntülerini yenile
```

Tarayıcı testleri `e2e/` altındadır; uygulamayı `e2e/.build/`e derler, normal modu sahte yerel API'ye bağlar
(`e2e/support/mock-api.ts`) — canlı veritabanına istek gitmez. Proje yerel bir Git deposudur; uzak depo yoktur,
`git push` yasaktır.

## Ortak kod noktaları (değiştirmeden önce etkisini düşün)

- Stiller: `src/styles/base.css` (temel), `src/styles/theme.css` (tema + aşama blokları). Ortak sınıf değişikliği
  birçok ekranı etkiler → `neysek-regression-test`.
- Ortak bileşenler: `src/components/` (`HScroll`, `Sheet`, `Icon`, `common.tsx` → `FoodImage`, `Logo`, `FavButton`).
- Bütçe: `src/lib/budget.ts` + `src/state/store.tsx`. Planlanan öğün harcama sayılmaz.
- Arama: `src/lib/search.ts` + `src/features/search/useSmartSearch.ts` (ana sayfa ve Keşfet aynı motor).
- Görseller: `src/data/images/registry.ts`, kaynak kaydı `data-review/gorsel-kaynaklari.json`.
- Sayfa geçişleri `backwards` dolgu kullanır; ekranda kalıcı `transform` bırakmak `position: fixed` öğeleri bozar.

## Otomatik çalışma düzeni (kullanıcı ajan adı söylemek zorunda değildir)

Göreve göre seçim ana oturumun işidir. Küçük işler (tek dosya, metin, küçük CSS) ana oturumda yapılır; ajan çağrılmaz.

| Görev | Kullan |
|---|---|
| Her yeni "AŞAMA" isteği | `neysek-stage-workflow` skill'i (ilk iş) |
| Görsel tasarım, ekran düzeni, tipografi | `neysek-design-system` (+ `neysek-visual-audit`); bağımsız görüş gerekiyorsa `neysek-ui-designer`. Yeni bileşen için estetik fikir gerekirse resmî `frontend-design` eklentisi — ama NEYSEK logosu, renkleri, fontları ve onaylı ekranlar her zaman önceliklidir; eklentinin önerdiği yeni font/renk/kimlik uygulanmaz |
| Etkileşim, kaydırma, klavye, geri tuşu, erişilebilirlik | `neysek-ux-interactions`; kapsamlıysa `neysek-ux-specialist` |
| Ortak CSS/bileşen değişikliği veya birden çok ekranı etkileyen iş bittiğinde | `npm run test:e2e` + `neysek-qa-reviewer` (yalnız değişen alan için) |
| Restoran, menü, fiyat, değerlendirme, bütçe, asistan verisi | `neysek-data-integrity`; gerekirse `neysek-data-specialist` |
| Supabase, yetki, RLS, KVKK, gizli bilgi, paketleme güvenliği | `neysek-security-reviewer` |
| Mimari, EXE, Expo, yeni bağımlılık | `neysek-expo-readiness`; kapsamlıysa `neysek-architect` |
| Fotoğraf ekleme/değiştirme | `neysek-image-quality` |

Kurallar: aşama başına en fazla 1–2 ajan, paralel ajan yok; ajana dosya adı verilmiş dar görev ver; daha önce
yapılmış analizi tekrarlatma (önce `docs/PROJE_DURUMU.md`'ye bak); bulunan her sorunu `docs/PROJE_DURUMU.md` §5'e
kaydet. Ajanlar salt okunur çalışır; kodu ana oturum yazar.
