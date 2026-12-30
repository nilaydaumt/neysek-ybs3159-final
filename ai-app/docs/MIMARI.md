# NEYSEK? · Kaynak kod ve veri mimarisi (Aşama 4.2)

## 1. Kaynak

- **Referans:** `NEYSEK_Prototip_11_4.html`. Klasörde 11_4_2 yoktu; kullanıcı 11_4'ü onayladı.
- Eski `neysek-prototype/src` doğrudan güncel kabul edilmedi. Prototipin içindeki React paketi bileşen bileşen eski kaynakla karşılaştırıldı.
  - Mantık (bütçe, asistan, sıralama, mağaza, veri) aynıydı.
  - Farklı olanlar prototipe göre yeniden yazıldı: Karşılama, Açılış, Giriş/Kayıt, Bütçe, Tercihler, Ana sayfa üstü, Planım özeti ve Logo varyantları.
- Prototipin üç katmanı da kaynağa taşındı:

| Prototipte | Kaynakta |
|---|---|
| Derlenmiş taban CSS | `src/styles/base.css` (birebir) |
| `neysek-theme` stil bloğu (Aşama 1–3.1) | `src/styles/theme.css` (birebir; gömülü dosyalar `src/assets` altına çıkarıldı) |
| `neysek-images` betiği | `src/data/images/registry.ts` |
| `neysek-location` DOM betiği | React bileşenleri (aşağıda) |
| Paket yamaları (görsel kaydı, doğrulamalar, geri akışı, taslaklar) | İlgili bileşenler |

### DOM betiğinden React'e taşınanlar

| Davranış | Yeni yeri |
|---|---|
| Konum adımı ve konum düzenleme (`.nl-*`) | `features/location/LocationLayer.tsx`, `locationStore.ts` |
| Ana sayfa konum çipi, "Merhaba, Ad", "25 Kasım, Çarşamba" | `screens/Home.tsx` |
| "Bugün NEYSEK?" başlığı (11_4 hâli; görsel revizyon final aşamasında) | `screens/Home.tsx` |
| Sıradaki öğün kartı (önerilerin görselini kullanmaz) | `screens/home/NextMeal.tsx`, `lib/mealPhoto.ts` |
| Öğün kartı görseli ve yüzde çubuğu (`data-photo`, `--meal-photo`, `data-pct`, `--pctn`) | `screens/Planner.tsx` |
| Halka yüzdesi (`data-pct`, aşımda %0) | `screens/Home.tsx` |
| Büyük rakam kademeleri (`data-len`) | `lib/money.ts` → `digitLen` |
| Rakam ile ₺ arasında bölünmez boşluk | `lib/money.ts` (U+00A0) |
| Açılış (logo, "Geç", ~1,5 sn) ve karşılamaya geçiş efekti | `screens/Onboarding.tsx` → `Splash`, `SplashGhost` |
| "Her bütçeye / bir lezzet." başlığı ve CTA metinleri | `screens/Welcome.tsx` |
| Geri akışı ve form taslakları (şifre saklanmaz) | `Onboarding.tsx`, `Preferences.tsx`, `lib/onboardingDraft.ts` |

**Not:** Prototipin CSS'inde `--ease` değişkeni geçersiz bir konumdaydı ve tarayıcılar onu yok sayıyordu. Görünüm birebir kalsın diye tanımlanmadı (`base.css` içinde not var).

## 2. Komutlar

```bash
npm install
npm run dev            # istemci (Vite)
npm run server         # NEYSEK backend (Node 22.18+, bağımlılıksız) → http://127.0.0.1:8787
npm run build          # tsc + vite build → dist/ + sızıntı taraması
npm run build:share    # tek dosya: dist-share/NEYSEK.html (çevrimdışı açılır) + sızıntı taraması
npm test               # istemci: bütçe, sıralama, asistan
npm run test:server    # backend: kimlik doğrulama, yetki, istek sınırı, CORS, sızıntısız hata, sağlayıcılar
npm run typecheck      # istemci + backend
npm run release:check  # yayın öncesi tam kontrol (docs/GUVENLIK.md)
```

## 3. Görsel kütüphanesi

`src/data/images/registry.ts` yemek görsellerinin tek kaynağıdır. Bir görsel bir kez içe aktarılır ve tek dosyalık çıktıda da bir kez gömülür.

Seçim önceliği:
1. İzinli gerçek ürün fotoğrafı
2. Yemek kimliği eşleşmesi
3. Ad veya kategori eşleşmesi
4. Marka ikonu

Yeni görsel eklemek için:
1. WebP dosyasını `src/assets/food/library/` altına koy.
2. `food-image-map.json` dosyasına ekle.
3. `registry.ts` içindeki `LIB` listesine ekle.

## 4. Veri mimarisi

```
İstemci (web / tek dosya HTML / Electron)  ──HTTPS──▶  NEYSEK backend (server/)  ──▶  Supabase · OpenStreetMap · Gustu · Gemini (yalnız sunucudan)
   yalnız VITE_NEYSEK_API_URL                          gizli değerler yalnız server/.env
```

**İstemci** (`src/data/providers/`):

| Sağlayıcı | Rol | Durum |
|---|---|---|
| `demo` | Prototipin örnek verisi (`isDemo: true`) | Uygulamada kullanılıyor |
| `api` | Gerçek veri, yalnız NEYSEK backend'i üzerinden | `VITE_NEYSEK_API_URL` tanımlıysa Keşfet'te kullanılıyor |

**Sunucu** (`server/src/providers/`):

| Sağlayıcı | Rol | Durum |
|---|---|---|
| `osm` | Restoran keşfi ve konum (menü ve fiyat yok) | **Bağlı**; `OSM_USER_AGENT` boşsa kapalı |
| `supabase` | Doğrulanmış gerçek menü ve fiyat; ileride hesap, favori, yorum | Hazır; veri tabanı yok |
| `gustu` | Opsiyonel menü kaynağı | Hazır; `GUSTU_ENABLED=false` |

**Backend uç noktaları** (`server/src/app.ts`):

| Uç nokta | Erişim |
|---|---|
| `GET /api/health` | Herkese açık |
| `GET /api/venues?lat=&lon=&category=&q=&page=&pageSize=` | Herkese açık, istek sınırlı, sayfalı |
| `GET /api/venues/osm:node/…` | Tek işletme |
| `GET /api/venues/:id/menu` | Herkese açık; menü yoksa `{ menu: null }` |
| `POST /api/auth/signup`, `/login`, `/refresh` | Sıkı istek sınırı |
| `POST /api/auth/logout`, `GET /api/me` | Oturum gerekli |

**Ortak veri kuralları** (`src/data/providers/types.ts`; istemci ve sunucu aynı tipleri kullanır):
- Her kayıt kaynağını taşır (`SourceRef`): sağlayıcı, kaynak kimliği, URL, lisans, atıf, alınma zamanı, **son doğrulama tarihi** (`verifiedAt`, yoksa `null`) ve `isDemo`.
- Demo ve gerçek kayıtlar aynı listede birleştirilmez.
- Fiyat bilinmiyorsa `price = null`; tahmin edilmez.
- Alerjen bilgisi yoksa `status = 'unknown'` ve arayüzde **"Bilinmiyor"** gösterilir. "İçermez" ya da "güvenli" durumu bilerek tanımlanmadı.
- `AI_ALLERGEN_POLICY` (`src/lib/allergens.ts`) Gemini sistem talimatına eklenen değişmez kuraldır. Menü yanıtlarına `allergenNotice` olarak eklenir.

**OpenStreetMap:**
- Veri ODbL 1.0 lisanslı. Backend, OSM sonuçlarıyla birlikte `attribution` alanını döner. "© OpenStreetMap katkıda bulunanlar" atfı ve https://www.openstreetmap.org/copyright bağlantısı, OSM verisi gösterilen her ekranda zorunlu.
- İstekler az tutulmalı ve önbelleklenmeli (24 saat).
- Kendini tanıtan bir User-Agent zorunlu.
- Nominatim'de en fazla saniyede 1 istek atılabilir.
- İleride harita eklenirse karo (tile) istekleri de kendi sunucumuz ya da koşulları uygun bir sağlayıcı üzerinden yapılmalı.

**Gerçek restoranlar (Aşama 4.3):**
- Backend, Bandırma idari sınırı içindeki `amenity=restaurant|cafe|fast_food|food_court` kayıtlarını **tek bir Overpass sorgusuyla** alır. Sonuç 24 saat bellekte ve diskte (`server/.cache/`, git dışı) önbelleklenir. Kullanıcı istekleri Overpass'a gitmez.
- İki Overpass isteği arasında en az 60 sn olur ve aynı anda tek istek atılır. Hata olursa eski önbellek "son veri" olarak sunulur.
- Temizleme adımları: isimsiz kayıtlar, kapanmış kayıtlar (`disused`/`abandoned`), kamuya kapalı kayıtlar (`access=private`) ve yemekle ilgisiz kayıtlar elenir. Aynı ad taşıyan ve 75 m'den yakın kayıtlar tek kayda birleştirilir.
- `GET /api/venues` sayfalı çalışır (en çok 30, arayüzde 15). Mesafe yalnız konum biliniyorsa hesaplanır (kuş uçuşu) ve sonuçlar yakından uzağa sıralanır.
- Çalışma saati yoksa "bilinmiyor" yazılır. Saat bilinse bile açık/kapalı çıkarımı yapılmaz.
- Konum seçenekleri:
  - "Kampüs" ve "Merkez" bölgelerinin koordinatları OSM'den doğrulandı.
  - "Çarşı yolu" ve "Sahil yolu" için doğrulanmış nokta yok; bu seçimlerde mesafe gösterilmez.
  - Gerçek veri modunda tarayıcı konumu yaklaşık olarak (≈100 m) kullanılır ve yalnız cihazda saklanır.
- Arayüz:
  - Keşfet → Restoranlar sekmesi gerçek işletmeleri gösterir.
  - Kartlar mevcut `rcard` yapısını kullanır; ölçüler aynı kalır.
  - Görsel yalnız mutfak türü açıkça eşleşirse kütüphaneden alınır ve "Temsili görsel" etiketi taşır. Eşleşmezse ikon gösterilir.
  - Menüsü olmayan işletmede "Menü bilgisi henüz mevcut değil" yazar.
  - Yemekler sekmesi örnek veridir ve öyle etiketlenir.

**Supabase:** Şema `supabase/migrations/` klasöründe; canlıya **uygulanmadı**. `npm run db:verify` migration'ları geçici yerel bir Postgres'te kurar, 31 RLS ve doğrulama denetimini çalıştırır, sonra her şeyi siler.

| Tablo | İçerik |
|---|---|
| `restaurants` | İşletmeler (markalar) |
| `branches` | Şubeler; `osm_ref` alanıyla OSM'deki kayıtla eşleşir |
| `menu_sources` | Menü bilgisinin kaynağı ve son doğrulama tarihi (`verified_at`) |
| `menu_categories` | Menü kategorileri |
| `dishes` | Yemekler; alerjen tutarlılığı kuralı ve AB'nin 14 alerjen listesiyle sınırlı |
| `dish_prices` | Fiyat geçmişi; her fiyat bir kaynağa ve gözlem tarihine bağlı, 0–100.000 ₺ |
| `image_mappings` | Görsel eşleştirmesi: temsili kütüphane görseli ya da kullanım izni belgelenmiş fotoğraf |
| `reviews` | Kullanıcı yorumları; moderasyonlu, düzenlenen yorum yeniden onaya düşer |
| `ratings` | Puanlar (1–5); bireysel puanlar gizli |
| `branch_rating_stats` | Herkese açık puan özeti; tetikleyiciyle güncellenir |
| `favorites` | Favoriler; yalnız sahibi görür |

**Gustu:**
- Fotoğraf kullanım izni doğrulanana kadar `licensed: false` kalır.
- Keşif yalnız MCP ile yapılabiliyor; sunucuda kullanılacak.

## 5. Güvenlik

Ayrıntılar ve kurallar [`docs/GUVENLIK.md`](GUVENLIK.md) dosyasında.

Özet:
- Supabase ve Gemini bilgileri yalnız sunucuda tutulur.
- İstemci yalnız kendi backend'imizle konuşur.
- Kimlik doğrulama, yetkilendirme ve istek sınırlandırması backend'de uygulanır.
- Commit, push ve derleme öncesinde gizli bilgi sızıntısı taraması çalışır.

## 6. Electron'a hazırlık

Mevcut yapı Electron'a uygun:
- Hash yönlendirme kullanılıyor.
- Göreli yollar kullanılıyor (`base: './'`).
- Çıktı `file://` ile çalışıyor.
- Arayüz kodunda Node API'si yok.

Paketleme aşamasında yapılacaklar:
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` ve sıkı bir CSP kullanılacak (`connect-src` yalnız backend adresi).
- Özel protokol kullanılacak (`app://neysek`).
- **Ana süreç de dahil EXE'ye hiçbir anahtar girmeyecek.** Uygulama yalnız backend'le konuşacak.
- Paketleme sonrasında `release/win-unpacked` sızıntı taramasından geçecek.

## 7. Bilinen sınırlar (bu oturumda doğrulanamayanlar)

- `npm install` yapılamadı (ağ kapalı). Bu yüzden Vite ile `npm run dev` ve `npm run build` burada çalıştırılmadı. React tip tanımları olmadığı için `.tsx` dosyaları `tsc` ile denetlenmedi.
- Backend gerçek Supabase'e hiç bağlanmadı; testler sahte `fetch` ile yapıldı. Giriş ve kayıt akışları gerçek Supabase Auth ile doğrulanmalı.
- İstemcide giriş ekranı henüz backend'e bağlı değil (prototip demo girişi). Oturum jetonunun saklanma biçimi o aşamada belirlenecek.
- İstek sınırlayıcı bellek içi çalışıyor; birden çok sunucu örneğinde ortak depo (ör. Redis) gerekecek.

## 8. Aşama 4.4 · Doğrulama ve gerçek menü

**Veri modu** (`src/config/mode.ts`):
- Dağıtılan sürüm **gerçek moddadır**: hayalî restoran, örnek menü/fiyat, sahte yorum ve puan yüklenmez.
- Örnek veri yalnız **geliştirici test modunda** yüklenir (`npm run build:share:demo` ya da `.env` içinde `VITE_DEMO_MODE=1`).

**Doğrulama kuralı** (`server/data/verified-bandirma.json`):
- Arayüze yalnız resmî site, belediye kaynağı ya da aktif sipariş platformu şube sayfasıyla doğrulanan işletmeler çıkar.
- Yalnız OSM kaydı ya da yalnız rehber sitesi doğrulama sayılmaz. Bu kayıtlar `pending` (onay bekliyor) ya da `filtered` (elendi) olarak tutulur ve API'den dönmez.
- Her işletme için doğrulama dayanağı, kaynakları ve son kontrol tarihi tutulur.

**Menü ve fiyat kuralları:**
- Menü ve fiyat yalnız işletmenin kendi yayınından alınır (Kent Lokantası için belediye meclis kararı haberinden).
- Sipariş platformu fiyatları izin olmadan aktarılmaz.
- Fiyat tarihi kaynakta yalnız ay olarak yazıyorsa gün uydurulmaz (`observed_precision = 'month'`).
- Alerjen bilgisi yayımlanmamışsa ürün `allergensKnown = false` ("Bilinmiyor") olarak işaretlenir. Kullanıcı bir malzemeden kaçınıyorsa bu ürünler önerilmez; Keşfet'te "Alerjen bilgisi bilinmiyor" etiketiyle görünür.

**API:**
- `GET /api/venues` yalnız doğrulanmış işletmeleri döner.
- `GET /api/catalog` doğrulanmış menüleri bütçe planı, ana sayfa önerileri ve asistan için döner.

**Mesafe:**
- Kesin mesafe yalnız gerçek (GPS) konumla gösterilir. Konum yaklaşık olduğu için 50 m'ye yuvarlanır ve "≈ … kuş uçuşu" diye yazılır.
- Bölge seçiminde ("Merkez", "Kampüs") sonuçlar yalnız bölge merkezine yakınlığa göre sıralanır; sayı gösterilmez.
- Önceki önizlemede birçok işletmenin "50–60 m" görünmesinin nedeni buydu: bölge merkezi, kullanıcının konumu gibi kullanılıyordu.

**Görseller:**
- Gerçek işletme fotoğrafı yoktur.
- Mutfak türü eşleşirse, işletme kimliğine göre sabit seçilen farklı temsili kütüphane görselleri kullanılır; bunlar her zaman "Temsili görsel" etiketi taşır. Eşleşme yoksa ikon gösterilir.
- İzinli gerçek görsel için planlanan kaynaklar: işletmeden yazılı izin; OSM `image` / `wikimedia_commons` etiketleri (Commons lisansı ve atıfla). Kapsamlı revizyon final aşamasında yapılacak.

**Toplu aktarım:**
- `node scripts/verified-to-sql.mjs` komutu `supabase/seed/verified-bandirma.sql` dosyasını üretir.
- `npm run db:verify` bu dosyayı migration'larla birlikte geçici yerel bir Postgres'te dener.
- **Canlı veri tabanına aktarım kullanıcı onayı gerektirir.**
- İnceleme tablosu: `data-review/NEYSEK_Bandirma_Dogrulama_4_4.xlsx`.

## 9. Aşama 4.5 · Supabase kurulumu ve veri kalitesi

- **Supabase:** ücretsiz "NEYSEK" projesi kuruldu, yalnız şema uygulandı (veri yok). Ayrıntı ve bağlantı adımları: `docs/SUPABASE_KURULUM.md`.
- **Fiyat durumu:** `Menu.priceStatus` — `current` yalnız işletmenin kendi yayınladığı menüde erişim tarihinde görülen fiyattır.
  `unconfirmed` (ör. Kent Lokantası'nın Mart 2026 haberinden gelen 80 TL'si) `/api/catalog`'a girmez, böylece ana sayfa önerileri,
  Keşfet bütçe filtresi ve asistan bu fiyatı kullanmaz. Mekân detayında "güncel değil" uyarısıyla gösterilir.
- **Ek ücretler:** `Menu.fees` → `Dish.extraFee`. Bütçe karşılaştırmaları `dishCost(d) = fiyat + ek ücret` kullanır
  (`src/lib/cost.ts`): öneri sıralaması, Keşfet filtre/sıralama, asistan, kart "bütçene uygun" rozeti, harcama ekleme varsayılanı.
  Menüde yazan fiyat değişmez; kartta "+ 60 TL servis ücreti (bütçeye eklendi)" notu çıkar.
- **Menüsü olmayan işletmeler** listelenir ama yapay zekâ/öneri kataloğuna girmez (katalog yalnız fiyatlı, güncel menülerden kurulur).
- **Yeni işletmeler:** Liman AVM'nin resmî kiracı listesi + OSM ile 12 işletme (döner, kebap, pizza, burger, tavuk, mantı, çiğ köfte…).
  Menüleri yok. Öncü Döner'in menüsü (12 ürün) hazırlandı ama eşleşme kesin olmadığı için `proposed` bölümünde onay bekliyor.
- **Veritabanı:** `menu_sources.price_status`, `menu_fees`, `budget_dish_prices` görünümü (yalnız güncel fiyat + ek ücret).

## 10. Aşama 4.6 · Derleme, şube sistemi ve veri kalitesi

- **Demo ayrımı:** `globalThis.__NEYSEK_DEMO__` derleme sabiti (build-share.mjs, vite.config.ts). Üretim paketinde demo
  restoranları, menüleri ve örnek yorumlar ölü kod olarak atılır; `npm run check:demo-free` bunu denetler.
- **Marka/şube:** `brand: {id, name, branchLabel}`. `/api/venues` aynı markayı tek kartta toplar (`branchCount`), `/api/venues/:id`
  `branches[]` döner; detayda şube seçici. Menü, fiyat ve değerlendirme her zaman ŞUBE kimliğine bağlıdır. Veritabanında
  marka = `restaurants`, şube = `branches` (seed buna göre üretilir).
- **Belirsiz ek ücret:** `Dish.possibleFee` ayrı alan; kesin tutar `dishCost`, uygunluk kararı `worstCaseCost`, sepet
  `orderTotal` (işletme başına bir kez). Harcama ekranında "ödendiyse ekle" seçeneği, otomatik ekleme yok.
- **Görseller:** kalıcı `cover` alanı; ürünlerde ad → kategori → etiket sıralı eşleşme; yanlış yemek fotoğrafı yerine ikon.
- **Haritalar:** `mapsUrl` (ücretsiz Maps URL, anahtar yok).
- **Araçlar:** `npm run doctor` (eksik paket/kilit dosyası), `npm run check:secrets:history` (git geçmişi taraması).

## 11. Aşama 4.9 · Canlı veritabanı kaynağı

- **Tek kaynak:** Supabase yapılandırıldıysa `createApp` kataloğu `createSupabaseCatalog` ile okur (publishable anahtar,
  RLS altında, yalnız GET, Range ile sayfalı). Satırlar `VerifiedFile` biçimine çevrilip `createVerifiedCatalog` ile
  sunulur; sıralama, marka/şube gruplama, `priceStatus` ve ek ücret kuralları JSON kaynağıyla aynıdır. JSON yalnız Supabase
  yapılandırılmamışsa kullanılır; iki kaynak birleştirilmez.
- **Sıra:** ürünler `dishes.position`, doğrulama kaynakları `verification_sources.position` ile (migration 010); kimliğe göre
  sıralanmaz (rastgele UUID). Liste/şube seçici/bütçe kataloğu sırası `venueOrder` kuralıyla, depolama sırasından bağımsız.
- **Eşlemeler:** şube kimliği = `branches.slug`; marka yalnız `branch_label` doluysa (`restaurants.slug`); ürün kimliği =
  `dishes.slug`; fiyat = `current_dish_prices`; kapak = `cover_key` / `cover_needed`; menü kaynak türü
  restaurant→official_site, team→delivery_platform, municipal, news.
- **Hata/önbellek:** 5 dk önbellek, eşzamanlı istekler tek sorgu. Yenileme başarısızsa son canlı veri (`stale`), hiç yoksa
  `503 catalog_unavailable`. `/api/health` → `dataSource`, `catalog`. İstemci `ApiError.code` ile mesajı ayırır.
- **Denetimler:** `npm run db:check` (bağlantı, yetki + aktarılan veri sayıları; beklenenler JSON'dan hesaplanır),
  `npm run api:check` (uçtan uca, canlı = doğrulanmış veri seti), `server/tests/supabaseCatalog.test.ts` (sahte PostgREST ile).

## 12. Aşama 5 · Yapay zekâ asistanı (Gemini)

```
Asistan ekranı ── planBudget (cihazda, deterministik: üst sınır, hesap) ──▶ POST /api/assistant/chat
   sunucu: girdi doğrulama → tekrar/eşzamanlılık koruması → canlı katalog (Supabase) → aday havuzu (engine.ts)
         → [aday yok / bütçe bitti / alerjen] deterministik yanıt (Gemini çağrılmaz)
         → [Gemini kapalı / kota / hata] kural tabanlı yanıt + bildirim
         → Gemini generateContent (gemini-3.5-flash-lite, JSON şema, tek istek) → çıktı doğrulama → kartlar
```

- **Model ne yapar, ne yapamaz:** Yalnız sunucunun verdiği kısa aday listesinden kısa kimlik (u1, i1…) seçer ve kısa Türkçe açıklama
  yazar. Veritabanına, araca, yönetici işlemine erişimi yoktur; bütçe/plan/harcama değiştiremez.
- **Doğrulama (`server/src/assistant/engine.ts`):** kimlik aday listesinde mi; içecek eki aynı işletmeden mi; toplam bütçeye uyuyor mu;
  metindeki her TL tutarı hesaplanan değerlerden biri mi; alerjen güvenliği / "şu an açık" / öğün atlama iddiası var mı. Bozuksa
  metin deterministik açıklamayla değiştirilir (`meta.guard`). Kart fiyatı, toplam, kalan bütçe ve ek ücret her zaman sunucuda hesaplanır.
- **Aday havuzu:** yalnız `priceStatus = current` menüler (Kent hariç); tür (yemek/içecek/tatlı), kaçınma/alerjen (bilgi yoksa ürün
  önerilmez), bütçe (belirsiz ek ücret işletme başına bir kez, en kötü durum → `maybe`). En fazla 24 aday + 12 içecek eki gönderilir.
- **Gizlilik:** istemci ad/e-posta/şifre/koordinat göndermez; sunucu mesajlarda e-posta, telefon ve koordinatları `[e-posta]` vb. ile
  değiştirir. Son 6 mesaj (her biri ≤ 500 karakter), mesaj ≤ 500 karakter.
- **Açma:** varsayılan kapalı; `GEMINI_ENABLED=true` + `GEMINI_PLAN=free` + `GEMINI_TERMS_CONFIRMED=true` + anahtar + izinli model.
- **Kota:** IP başına 6 mesaj/dk (`ASSISTANT_RATE_LIMIT_PER_MIN`); kullanıcı (IP) başına günde 10 yapay zekâ mesajı (Türkiye günü);
  Gemini'ye en fazla 8/dk ve 200/gün (Pasifik günü); sayaçlar ve bekleme `server/.cache/assistant-quota.json` dosyasında kalıcı; 429'da bekleme;
  aynı istek 15 sn içinde tekrar gelirse önbellekten; aynı istemciden eşzamanlı ikinci istek 409.
- **Kartlar:** Restoranı incele (`/venue/:id`), Menüye git (`/restaurant/:id?dish=`), Planıma ekle (onay penceresi → öğün planı),
  Harcama olarak kaydet (yalnız formu açar; kullanıcı kaydetmeden kayıt yok), Alternatif öner (gösterilenler hariç yeni istek).
- **Denetim:** `npm run ai:check` (gerçek Gemini'ye 1 istek), `server/tests/assistant.test.ts`, `tests/assistant-remote.test.ts`.

## 13. Aşama 6 · Hesaplar, kişisel veri ve öğün planı

- **Veritabanı:** `supabase/migrations/20261127001100_user_accounts.sql` dosyası şu tabloları ekler: `profiles` (ad, bölge, günlük/haftalık bütçe, mutfak tercihleri, öğün şablonu, başlangıç adımı, ayarlar, aktarım kararı), `consent_records` (belge, sürüm, gösterildi/kabul/rıza, tarih; yalnız ekleme), `day_plans`, `meal_plan_items` (kayıt anındaki fiyat ve tarih, belirsiz ücret ayrı alanda, durum planned/eaten), `expenses`. Favoriler için mevcut `favorites` tablosu kullanılır. Ayrıca iki işlev vardır: `meal_item_to_expense()` (tek işlem, RLS geçerli) ve `delete_own_account()` (yalnız çağıranın hesabını siler).
- **Sunucu:** `server/src/account.ts` hem kimlik doğrulama akışlarını hem kişisel veri uç noktalarını içerir. `server/src/validate.ts` girdi doğrulamasını yapar. `/auth/callback` e-posta bağlantılarının döndüğü sayfadır.
- **İstemci:**
  - `src/features/account/` altında: `session.ts` (jetonlar), `api.ts`, `sync.ts` (saf fark/birleştirme işlevleri), `actions.ts` (giriş/çıkış ve senkron motoru), `AccountBridge.tsx`.
  - Ekranlar `src/screens/Account.tsx` içindedir. Öğün planı `src/features/mealplan/MealPlan.tsx` içindedir. Hukuki metinler `src/features/legal/texts.ts` içindedir (docs'a `node scripts/legal-docs.ts` ile yazılır).
- **Senkron:** Ekranın tek kaynağı uygulama durumudur. En son sunucuya yazılan kayıtların anlık görüntüsü tutulur. Değişince yalnız farklar sırayla gönderilir. Başarısız gönderim cihazda bekler; 30 sn'de bir ve bağlantı gelince yeniden denenir. Açılışta sunucudaki hâl, bu cihazda bekleyen değişikliklerle birleştirilir.
- **Başlangıç akışı:** Karşılama › Giriş/Kayıt › (varsa cihaz verisi aktarımı) › Gizlilik › Konum › Bütçe (günlük/haftalık) › Tercihler › Ana sayfa. Adım `onboardingStep` alanında (hesapta sunucuda) tutulur, bu yüzden yarıda kalan akış kaldığı yerden sürer.

## 14. Aşama 6.1 · Değerlendirmeler ve sunucu adresi

- **Sunucu adresi:** Kurallar `src/config/api.ts` içindedir. Sıra şöyledir: çalışma anı ayarı (`globalThis.__NEYSEK_RUNTIME__.apiUrl`, ileride EXE/PWA için) › `VITE_NEYSEK_API_URL` › `npm run dev` içinde otomatik `http://127.0.0.1:8787` › yoksa sunucusuz misafir modu. Paylaşım HTML'i adres verilmezse misafir modunda kalır. CORS kuralları değişmedi.
- **Veritabanı (`20261127001300_reviews.sql`):** Mevcut `ratings` tablosuna şu alanlar eklendi: öğrenci dostu, yorum, kısaltılmış ad, görünürlük (moderasyon) ve sentetik işareti. Şube başına tek kayıt kuralı (UNIQUE) korunur.
  - `public_reviews`: kimlik içermeyen herkese açık kopya. Tetikleyiciyle güncellenir; gizlenen ve sentetik kayıtlar buna girmez.
  - `branch_rating_stats`: kriter ortalamaları ve 1–5 dağılımı eklendi.
  - `rating_reports`: bildirimler. Otomatik gizleme yapmaz; editör inceler.
  - 002'deki `reviews` tablosu kullanılmıyor.
- **Sunucu:** `server/src/reviews.ts` (özet, haftalık seçim, liste, yazma/silme/bildirim).
- **İstemci:** `src/features/reviews/` (veri deposu, kart rozeti, şube bölümü, değerlendirme penceresi, Değerlendirmelerim, Haftanın Öğrenci Dostu).
- **Haftanın Öğrenci Dostu:** `src/lib/weekly.ts`. Tamamlanan son takvim haftası (Türkiye saati, pazartesi) kullanılır. Eşik en az 5 farklı kullanıcıdır. Ağırlıklar %40 F/P, %30 öğrenci dostu, %20 lezzet, %10 hizmettir; kriterler Bayes ile dengelenir.

## 15. Aşama 6.2 · Sunum modu (gerçek işletmeler + simülasyon değerlendirmeleri)

- **Gerçek değerlendirme kaynağı araştırması (27.11.2026):** İzinli ve ücretsiz bir kaynak bulunamadı.
  - *Google Places API:* faturalandırma hesabı ister; yorumların önceden çekilmesi, saklanması ve önbelleğe alınması yasaktır; Google atfı zorunludur.
  - *Tripadvisor Content API:* onay ve kredi kartı ister; içerik saklanamaz, gösterim kuralları vardır, aşımlar ücretlendirilir.
  - *Foursquare:* yorum ("tips") uç noktası ücretli Premium sınıftadır.
  - *OpenStreetMap:* yorum verisi yoktur.
  - Kazıma (izinsiz veri çekme) kullanılmadı. Bu nedenle değerlendirmeler **simülasyon** olarak üretildi.
- **Ayrı derleme:** `npm run build:sunum` → `dist-sunum/NEYSEK_sunum.html` (+ `web/`).
  - Giriş noktası `src/presentation/main.tsx`. Normal giriş noktası `src/main.tsx`, `src/presentation/` ve `fixtures/sunum/` klasörlerini hiç içe aktarmaz.
  - Derleme sabiti `globalThis.__NEYSEK_PRESENTATION__` yalnız bu derlemede `true`'dur (`IS_PRESENTATION`).
- **Gerçek katalog:** `fixtures/sunum/katalog.json` dosyası doğrulanmış katalogun (`server/data/verified-bandirma.json`, Supabase'e aktarılan dosya) sunucunun `createVerifiedCatalog` fonksiyonuyla üretilmiş birebir kopyasıdır.
  - 21 marka ve 22 şube; adlar, adresler, doğrulama kaynakları, menüler ve 279 fiyat **değişmez**. (7.2.4.2'den beri Kent Lokantası arşivde: aktif 20 marka / 20 şube / 277 fiyat; §26.)
  - `--check` kaynak değişirse derlemeyi durdurur.
- **Simülasyon değerlendirmeleri:** `fixtures/sunum/degerlendirmeler.json` dosyasında 500 değerlendirme ve 156 simülasyon kullanıcısı (gerçek kişi değil, hesap açılmaz) var.
  - 22 gerçek şubeden 21'ine bağlıdır; Mado (Liman AVM) bilerek değerlendirmesiz bırakıldı.
  - `node scripts/sunum-fixture.ts` deterministik olarak üretir.
  - Yorumlar öznel ve ölçülüdür; hijyen, bozuk ya da bayat ürün gibi olgusal suçlama içermez. Şube ortalamaları 3,4–4,3 aralığındadır (yalnız 4 değerlendirmeli Neya Street Food 5,0).
- **Etiketleme:** Ekranın üstünde "Sunum Modu — Örnek Veriler" yazar. Ayrıca:
  - Her puan rozetinde "simülasyon" etiketi bulunur.
  - Her yorumda "simülasyon verisi" yazar.
  - Değerlendirmeler bölümünde "SİMÜLASYON değerlendirmeleri — gerçek müşteri yorumu değildir" açıklaması bulunur.
  - Haftanın Öğrenci Dostu kartında "simülasyon verisi" yazar; "nasıl seçiliyor" ekranında açıklama vardır.
  - İşletme adları, menüleri, fiyatları, doğrulama bilgisi ve OSM atfı gerçek moddaki gibi gösterilir.
- **Ayrım:** Sunum derlemesi sunucuya bağlanmaz; gerçek kullanıcı değerlendirmeleri hiç yüklenmez, bu yüzden simülasyonla birleşemez. Gerçek uygulama da simülasyon verisini hiç yüklemez.
  - Ortalama ve dağılım hesabı `src/lib/reviewStats.ts` dosyasındadır (sunucuyla ortak). Haftalık seçim `src/lib/weekly.ts` içindedir: sunumda `mode: 'demo'`, gerçekte `mode: 'real'` çalışır ve sentetik veri tamamen hariç tutulur.
- **Yerel veri katmanı:** `src/presentation/localApi.ts` API uçlarını bellek içinde yanıtlar. `transport()` yalnız `IS_PRESENTATION` iken bu katmana gider. Hesap, değerlendirme yazma, bildirim ve yapay zekâ kapalıdır (403/503).
- **Tarih uyumu:** Sunum haftası 16–22 Kasım 2026'dır. Açılışta tarihler tam hafta kaydırılır, böylece bu hafta her zaman "tamamlanan son hafta" olur.
- **Senaryolar (gerçek şubelerde, simülasyon):**

  | Senaryo | Şube |
  |---|---|
  | Açık kazanan | Kent Lokantası (Kurtuluş Caddesi) |
  | Şube ayrımı ve marka geneli | Kent Lokantası (Eski Hal Binası) |
  | Yakın puan | Komagene (Haydar Çavuş) / Kurtuluş Pide |
  | Eşit puan | Tavada Tavuk / Snack & Rice Food's |
  | Yetersiz değerlendirme | Neya Street Food (4 değerlendirme) |
  | Önceki haftanın kazananı | Tatlıses Çiğ Köfte |
  | Gizlenen spam | Pasaport Pizza (14 gizli tanıtım metni; işletme hakkında iddia içermez) |
  | Değerlendirmesiz | Mado (Liman AVM) |

- **Haftalık kart görseli:** Kazanan şubenin menüsü bütçe kataloğunda yoksa, kart görseli işletme kapağından alınır. Bu, sunucu yanıtına `cover` alanının eklenmesiyle sağlandı; gerçek modda da geçerlidir.
- **Ayrı depolama ve denetim:** Sunum misafir verisi `neysek.sunum.v1` anahtarında tutulur. `scripts/check-demo-free.mjs`, simülasyon yorumlarının ve sentetik kimliklerin `dist/` ve `dist-share/` içinde bulunmadığını doğrular.

## 16. Aşama 6.3 · Yönetim paneli

- **Ayrı giriş noktası:** `admin.html` → `src/admin/main.tsx`. Geliştirmede `http://localhost:5173/admin.html` adresinden, derlemede `npm run build:admin` → `dist-admin/` olarak açılır. Normal uygulama bu klasörü içe aktarmaz.
- **Sunucu:** `server/src/admin.ts` → `/api/admin/*`. Rol `app_metadata.roles`'tan okunur (editor/admin). Tüm okuma ve yazma yöneticinin kendi jetonuyla yapılır; ayrıcalıklı anahtar kullanılmaz. Görsel vekili `/api/media/<id>` herkese açıktır ve yalnız yayındaki işletmenin etkin WebP görselini sunar.
- **Veritabanı:** migration 014 (`supabase/migrations/20261127001400_admin.sql`) şunları ekler:
  - `is_admin()` ve `admin_audit_log` (tetikleyiciyle yazılır, değiştirilemez)
  - Yayın ve doğrulama korumaları; değerlendirme moderasyon kısıtları
  - `media_assets` ve `neysek-media` depolama kovası (yalnız WebP, 600 KB)
  - Bütçe görünümünde yalnız aktif ve fiyatı doğrulanmış ürünler
  - Tek işlemde toplu aktarım: `admin_import_menu`
  - `admin_overview` ve `admin_users` (e-posta maskeli)
- **Ortak kurallar:** `src/lib/menuImport.ts` (doğrulama, önizleme, özet) ve `src/lib/sheetImport.ts` (CSV/XLSX okuma; yeni bağımlılık yok) dosyaları tarayıcı ve sunucu tarafından birlikte kullanılır.
- **Katalog:**
  - Pasif ürünler uygulamaya gitmez.
  - Menüsü güncel olduğu hâlde fiyatı doğrulanmamış ürün (`priceUnverified`) menüde uyarıyla görünür, bütçe kataloğuna girmez.
  - Panelden yüklenen kapak ve ürün görselleri "Temsili görsel" etiketini korur.
  - Ayrıntılar: `docs/YONETIM_PANELI.md`.

## 17. Aşama 7 · Görsel kütüphanesi

- Yemek ve kapak görselleri uygulamanın içine gömülür (`src/assets/food/library/`, yeni görseller `temsili/` altında). Supabase Storage yalnız panelden yüklenen görseller içindir.
- `resolveDishImage` ürünün türünü addan bulur (`TYPE_RULES`). Restoran detayındaki menü listesi de aynı kuralı kullanır.
- Tüm görseller temsilidir ve "Temsili görsel" etiketiyle gösterilir. Kaynak ve lisans kaydı: `data-review/gorsel-kaynaklari.json`.
- Ayrıntılar: `docs/GORSEL_KUTUPHANESI.md`. 3D, 360°, AR ve kamera ile yemek görüntüleme kapsam dışıdır.

## 18. Aşama 7.1 · Akıllı arama ve sunum modu geliştirme sunucusu

**Arama** (`src/lib/search.ts` motor, `src/features/search/` ekran ve dizin):
- Dizin yalnız gerçek katalogdan kurulur: `GET /api/venues?group=0` (şubeler tek tek; `group` verilmezse eskisi gibi marka gruplu) + menüsü olan şubeler için `GET /api/venues/:id/menu`. Bir kez yüklenir, 5 dk bellekte kalır; yazarken istek gitmez (200 ms debounce yalnız hesaplama ve adres güncellemesi için).
- Eşleşme: Türkçe katlama (ç→c, ğ→g, ı/İ→i, ö→o, ş→s, ü→u), sözcük başı, içerme, sınırlı Damerau–Levenshtein (4–8 harf: 1, 9+ harf: 2 hata). Puan: tam ad > ad başı (tam sözcük) > sözcük > içerme > yazım toleranslı. Ürün, en az bir sözcüğü kendi adı/kategorisinde eşleşmeden gelmez.
- Fiyat ifadeleri (`150 TL altı`, `150₺'den ucuz`, `en fazla 150`, `100-200 TL`, `200 TL üstü`) ve "uygun fiyatlı / ucuz / bütçeme uygun". Bütçe sınırı: o anki öğün/kalan bütçe (`budgetContext`), yoksa 90 ₺ (Keşfet "Ekonomik" ile aynı).
- Fiyatı doğrulanmamış ürün (`priceStatus: unconfirmed` / `priceUnverified`) fiyat ve bütçe filtrelerine girmez; aramada bilgi olarak "Fiyat doğrulanmadı" etiketiyle görünür. Belirsiz ek ücret fiyat filtresinde temkinli olarak bir kez eklenir ve satırda "(uygulanışı belirsiz)" yazar.
- Ekran durumları: başlangıç önerileri, yükleniyor, sonuçlar (Restoranlar / Ürünler), sonuç yok, çevrimdışı (bağlantı gelince kendiliğinden yenilenir), sunucu hatası + Tekrar dene. Teknik hata metni gösterilmez.
- Durum adres çubuğunda (`#/search?q=…&t=…&c=…&p=…&s=price`, geçmişe yeni kayıt eklemeden). Restorana ya da ürüne (`#/venue/:id?item=…`, ürün vurgulanır) gidip geri dönünce arama metni, filtreler ve kaydırma konumu korunur. Arama ekranında alt menü gizlidir (mobil klavye çakışmaz), sol üstte geri oku vardır.

**Değerlendirmeler ve modlar:**
- Normal mod (`npm run dev`, `build`, `build:share`, EXE/PWA): yalnız gerçek kullanıcı değerlendirmeleri (Supabase `ratings`, `is_synthetic = false`). Kayıt yoksa "Henüz değerlendirme yok".
- Sunum modu: `src/presentation/` + `fixtures/sunum/` (örnek değerlendirmeler gerçek şubelere bağlı; arşivli Kent Lokantası sunumda da gizli, §26). Açmanın iki yolu: `npm run dev:sunum` (Vite `--mode sunum`, yalnız `sunum.html` açılır; diğer sayfalar ona yönlendirilir) ve `npm run build:sunum`. `vite build --mode sunum` bilerek engellenir.
- Haftanın Öğrenci Dostu: %40 fiyat-performans, %30 öğrenci dostu, %20 lezzet, %10 hizmet; şube başına en az 5 farklı kullanıcı (kullanıcı başına tek kayıt). Gerçek modda sentetik kayıt hesaba girmez; yeterli kayıt yoksa kazanan uydurulmaz.

## 19. Aşama 7.0.1 · Doğrulanmış / tahmini / örnek veri katmanları

| Katman | Nerede | Normal mod | Sunum modu |
|---|---|---|---|
| Doğrulanmış ürün ve fiyat | `server/data/verified-bandirma.json`, Supabase `dishes`/`dish_prices` | ✔ | ✔ (katalog kopyası) |
| Doğrulanmamış fiyat | `priceStatus: unconfirmed`, `priceUnverified`, `verified_at` boş | bilgi olarak; filtre/bütçe dışı | aynı |
| Marka menüsü (tahmini fiyat) | `fixtures/sunum/menuler-ek.json` (`kind: brand`) | ✘ | ✔ `dataStatus: 'brand'`, `priceEstimated: true` |
| Örnek menü (tahmini fiyat) | aynı dosya (`kind: sample`) | ✘ | ✔ `dataStatus: 'sample'`, `priceEstimated: true` |
| Temsili görsel | `src/assets/food/library/` | ✔ "Temsili görsel" | ✔ |

- `src/presentation/menuExtra.ts` ek menüleri `Menu` biçimine çevirir (kimlik `<şube>__ornek-…`, `source.provider: 'presentation'`, `verifiedAt: null`). `createPresentationApi(…, extraMenus)` yalnız `cat.menus[id]` boş olan şubeye uygular.
- `priceEstimated` → `Dish.estimated` → `MealItem.estimated`: kart, plan ve asistan "tahmini" gösterir. Canlı şemada karşılığı yoktur ve **eklenmedi**: tahmini/örnek veri yalnız sunum katmanında yaşar; gerçek veriye dönüşüm yönetim panelinin CSV/Excel aktarımıyla, doğrulanmış fiyat girilerek yapılır (mevcut `verified_at`, `price_status`, kaynak ve görsel alanları yeterli). Yeni migration gerekmedi.
- Görsel çeşitliliği: `registry.ts` → `ALTS` (tür → alternatif fotoğraflar), `variantFor(anahtar, ürünKimliği)` (ürün başına sabit seçim), `diversify(liste)` (önceki kartla aynıysa aynı türün sonraki fotoğrafı).
- Örnek değerlendirmeler 552 (ilk 500 aynen korundu; +52: MADO 20, Neya 11, Terra/Mantı Keyfi/Kumpir Box 7'şer). Ekler sunum haftası ve bir önceki hafta dışındadır; Haftanın Öğrenci Dostu sonucu değişmez. Her şubede ≥ 15 görünür örnek.
- Restoran detayı (`Reviews.tsx`): ortalama, sayı, kriter puanları, ilk 4 yorum; "Tüm değerlendirmeleri gör" sıralama + sayfalamayı açar. Sunumda "Örnek değerlendirmeler" etiketi; normal modda boş durumda "Değerlendir" çağrısı. Google Haritalar bağlantısı `.maps-btn` (tam genişlik, ≥ 48 px, çizgisiz); kaynak/doğrulama metinleri katlanır `.info-box` içinde, OSM atfı dışarıda.
- Canlıya aktarılmayan taslaklar: `data-review/asama-7-0-1/` (marka menüsü CSV'leri fiyat sütunu boş; aday işletme raporu).

## 20. Aşama 7.2.1 · Giriş (karşılama) ekranı

- Bileşen: `src/screens/Welcome.tsx` (`.wl*` sınıfları, `theme.css` sonunda). Eski karşılama içeriği (örnek gün istatistikleri, "Her bütçeye bir lezzet" başlığı, "Prototip" etiketi, alt not) kaldırıldı; eski `.welcome*` CSS kuralları artık kullanılmıyor (7.2.3 temizliğinde silinebilir).
- Yerleşim (kullanıcı düzeltmesi sonrası): üstte ekranın iki kenarına uzanan krem dalga — tam genişlikte SVG (`viewBox 0 0 390 300`, `preserveAspectRatio="none"`); sol üstte yeşil bir dil, alt kenarı akıcı S eğrisi; kart/kutu görünümü yok. Dalganın içinde orijinal tam logo (simge + yazı + slogan tek görsel). Ortada fotoğraf sahnesi (`.wl__stage`), altta iki eşit düğme. Güvenli alanlar `--safe-t` / `--safe-b`; 700 px'ten kısa ekranlarda logo ve boşluklar küçülür.
- Fotoğraf: `src/assets/welcome/giris-burger-{800,1200}.webp` — NEYSEK için hazırlanıp kullanıcı tarafından sağlanan görsel (1199×1312). Filtre, renk değişimi, karıştırma modu yok; yalnız kenarlarda hafif saydamlık geçişi. Zeminin alt kısmı fotoğrafın kendi koyu yeşil fonuyla (≈ #012D23) aynı tonda olduğu için birleşme fark edilmez. Sahne genişliği `clamp(100%, 52dvh × 0,914, 104%)`, ortalı; alt %14'lük masa kısmı düğmelerin arkasında kalır. Masaüstü telefon çerçevesindeki krem durum çubuğu şeridi bu ekranda gizlenir (`.app:has(.wl):before`). Dokunma: düğmeler %97'ye küçülür ve hafif renk değiştirir (80–180 ms); ekran açılışı 220 ms.
- Logo: `src/assets/brand/logo-full-hd.webp` = `Documents\Neysek\marka\NEYSEK_logo_tam_seffaf.png` (910×784) dosyasının WebP kopyası; çizim, renk ve oran değişmedi. Diğer logo dosyaları değişmedi (`tests/giris.test.ts`).
- Düğmeler: "Hemen Başla" → `#/auth?mode=register`, "Giriş Yap" → `#/auth?mode=login`. Sunum modunda ve sunucusuz pakette "Giriş Yap" görünür; açtığı ekran hesap açılamadığını söyleyip misafir girişi sunar.
- Yazı tipi: Plus Jakarta Sans (SIL OFL; `PlusJakartaSans-latin(-ext).woff2`). `font-family: "NeysekJakarta"` yalnız `.wl` içinde; `--font-display`/`--font-body` değişmedi.
- Açılış animasyonu değişmedi (krem zemin, logo optik merkezde, 1,5 s; hareket azaltmada 0,9 s ve animasyonsuz).

## 21. Aşama 7.2.2 · Premium ana sayfa

- **Sıra:** logo · konum hapı · profil → selamlama → "Bugün NEYSEK?" afişi → arama kutusu → yemek türü kategorileri → günlük bütçe → Haftanın Öğrenci Dostu Lezzetleri → sıradaki öğün → bütçene uygun öneriler → restoranları keşfet → Yemek Asistanı → (açılır) veriler hakkında.
- **Tek arama altyapısı:** `src/features/search/useSmartSearch.ts` hem `#/search` hem `#/home` için durum (sorgu, sekme, filtreler, sayfa), URL eşitleme (`q,t,c,p,s,k`; `replace`), 200 ms gecikme ve kaydırma konumu saklamayı yönetir. Ekran parçaları `SearchScreen.tsx` içinden dışa aktarılır (`SearchBox`, `SearchFilterBar`, `SearchBody`). Motor 7.1'deki `search()`'tür (Türkçe katlama, yazım hatası toleransı, fiyat/kategori/bütçe filtreleri); yeni `itemFilter` seçeneği yemek türü kategorisini uygular. İkinci bir motor yoktur.
- **Ana sayfada arama:** yazı ana sayfada yazılır (sayfa değişmez); sorgu/kategori/filtre varken ana sayfa bölümleri gizlenir, sonuçlar Restoranlar ve Ürünler olarak aynı ekranda listelenir; X veya "Aramayı kapat" ana sayfayı geri getirir. Detaydan geri dönünce arama metni URL'den geri yüklenir.
- **Kategoriler:** `src/features/search/foodKinds.ts`; ürün adı + menü kategorisine göre. Yalnız yüklenen katalogda ürünü olan türler gösterilir (gerçek katalogda burger/döner ürünü olmadığı için normal sürümde bu iki kutu görünmez). Döner kategorisi çiğ köfte dürümlerini kapsamaz. İkonlar `src/screens/home/KindIcon.tsx` (tek çizgi stili).
- **Bütçe kartı:** hesaplar değişmedi (mevcut `useApp().summary`). Kalan tutar (canlandırmalı), günlük bütçe, harcanan, plandaki yemekler (harcama sayılmaz), dağıtılmamış; halka kalan yüzdeyi, aşımda "!" gösterir.
- **Haftanın lezzetleri afişi:** `useReviewData` sonucunu kullanır; kazanan yoksa uydurma kazanan gösterilmez, `#/weekly` açılır. Sunum sürümünde "örnek" etiketi.
- **Üst beyaz şerit:** masaüstü önizleme çerçevesindeki sahte durum çubuğu (`.app:before`, krem degrade, z-index 150) ve sahte çentik (`.app:after`) kaydırılan içeriğin üstüne biniyordu; dokunmatik tabletlerde de devreye giriyordu. İkisi kaldırıldı; çerçeve yalnız fare/ince işaretçili ekranlarda (`hover: hover` ve `pointer: fine`) uygulanır; gerçek telefonlarda yalnız `env(safe-area-inset-*)` kullanılır.
- **Hareketler (150–250 ms, "Hareketi azalt" açıkken kapalı):** düğme basma ölçeği, kategori renk/ölçek geçişi, favori kalbi, bütçe sayısının akışı, sayfa geçişi (ileri sağdan, geri soldan — `router.ts` `data-nav`), alt menü simge geçişi, iskelet yükleme.
- **Yazı tipi:** ana sayfa Plus Jakarta Sans (NeysekJakarta); diğer ekranların yazı sistemi 7.2.3'te.
- **Görsel:** çiğ et görünümlü `kapak-cig-kofte-2` ürün kartlarında alternatif olarak kullanılmaz (yalnız şube kapağı). Tam görsel denetimi 7.2.5'te.
- Testler: `tests/home.test.ts`.

## 22. Aşama 7.2.2.1 · Ana sayfa revizyonları ve yerleşim onarımları

- **Afiş başlığı:** "Bugün ne yesek?" — "Bugün" krem (500), "ne" ve "?" turuncu, "yesek" krem (700, aşırı kalın değil). Afiş şekli, boyutu ve fotoğrafı aynı; orijinal logo değişmedi.
- **Üst bölüm:** logo satırı köşe dalgasının altına indi; tarih + selamlama afişe yaklaştı (afiş, kırpma yolunun boş sol üst bölgesi kadar yukarı alındı; sağdaki kıvrım selamlamanın sağında kalır, selamlama en fazla %64 genişlikte kısaltılır). Ad: kayıtlı kullanıcıda görünen ad, yoksa "Misafir".
- **Ortak yatay kaydırma `src/components/HScroll.tsx`:** dokunmatikte doğal kaydırma; farede basılı tutup sürükleme (grab/grabbing), 6 px üstü sürüklemeden sonra tıklama yutulur (kategori/kart yanlışlıkla seçilmez), bırakınca sürükleme yönündeki kart başına yerleşir; dokunmatik yüzey ve Shift+tekerlek doğal; klavye ← → / Home / End; fare ekranlarında üzerine gelince kenar okları; isteğe bağlı gösterge gerçek konumla eşzamanlı, tutamak sürüklenir, çubuğa tıklamak o konuma götürür. Dikey tekerlek sayfayı kaydırmaya devam eder. Kullanım: ana sayfa kategorileri (göstergeli), öneriler, restoranlar, asistanın hazır soruları.
- **Yemek Asistanı yerleşimi — kök neden:** 7.2.2'de eklenen sayfa geçişi animasyonu `animation-fill-mode: both` ile bitiyordu; bitişte ekranda birim matris `transform` kalıyor ve ekran, `position: fixed` yazma alanı için kapsayıcı blok oluyordu. Yazma alanı bu yüzden alt menünün üstü yerine içerik bitiminde (ekranın ortasında) kalıyor, sohbet `padding-bottom: 150px` ile hazır soruların altına giriyordu. Düzeltme: (1) geçişler `backwards` dolgu kullanır, bitince transform kalmaz; (2) asistan ekranı sabit konum yerine esnek sütun düzenine geçti: `.app-main--fill` (yükseklik `--screen-h`, alt menü kadar alt boşluk) → `.assistant` (flex sütun) → başlık / `.assistant__scroll` (kendi içinde kayan bilgi notu + mesajlar, `min-height: 0`) / `.composer` (akış içinde: hazır sorular + yazma alanı). Yeni mesajda yalnız sohbet alanı son mesaja kayar; yazma alanına odaklanınca görünür alana alınır. Uzun kelimeler ve takip önerileri balonda kırılır.
- **Küçük düzeltme:** `.section-head` dar ekranda sarılır (restoran detayındaki "Değerlendir" düğmesi 320 px'te taşıyordu).
- Testler: `tests/home.test.ts` (7.2.2.1 bölümü).

## 23. Aşama 7.2.3 · Uygulama geneli tipografi

Yeni font eklenmedi; mevcut üç aile rollere ayrıldı. Kurallar `src/styles/theme.css` sonundaki "Aşama 7.2.3" bloğundadır.

| Rol | Aile / ağırlık |
|---|---|
| Ekran başlığı (`.h1`, üst çubuk) | NeysekDisplay 760, `-.025em` |
| Bütçe ve fiyat rakamları | NeysekDisplay (değişmedi, güçlü kalır) |
| Bölüm başlıkları (`.section-head h2`, `.nx__head h2`) | NeysekJakarta 760, 18–20 px, satır yüksekliği 1.22 |
| Kart / liste başlıkları (yemek, ayar satırı, menü ürünü) | NeysekJakarta 620 |
| Restoran adı (kart) | NeysekJakarta 700, 17 px, en fazla 2 satır; puan satırı altına iner |
| Restoran detay başlığı | NeysekJakarta 750, `clamp(22px, 6.2vw, 26px)`, uzun adlar kırılır |
| Gövde, açıklama, düğme, hap | NeysekJakarta (düğmeler 650, hap/segment 600); ₺ işareti Satoshi'ye düşer |

- **Korunanlar:** giriş ekranı (`.wl`), onaylı ana sayfa (`.hm`), alt menü ve sunum şeridi önceki yazı ayarlarını birebir korur (`--font-body` bu kapsamlarda Satoshi). 390/320 px'te önce/sonra karşılaştırmasında giriş ve ana sayfa metinleri piksel düzeyinde aynı.
- Genel `p`/`small` satır yüksekliği kuralları ve `body` yazı düzgünleştirme ayarı bilinçli olarak eklenmedi (onaylı ana sayfayı değiştiriyordu).
- Yemek Asistanı üst çubuk başlığı alt menüyle tutarlı olarak "Yemek Asistanı" (demo: "Demo Asistan").
- Türkçe karakterler (ğ, ş, ı, İ, ç, ö, ü) Jakarta latin-ext ile çiziliyor; ₺ için Satoshi yedeği.

## 24. Aşama 7.2.4 · Diğer ekranların premium revizyonu

Font, logo, giriş ekranı ve ana sayfanın genel tasarımı korunur. Yeni stiller `src/styles/theme.css` sonundaki "Aşama 7.2.4" bloğundadır.

- **Kategori kartları (`.hm-kind`):** 78×84 px eşit kart, ikonlar aynı hizada, uzun adlar iki dengeli satıra sarılır (yazı küçültülmedi), `HScroll` aynı.
- **Giriş / kayıt / şifre sıfırlama:** ortak kabuk `src/features/account/AuthShell.tsx` (orijinal logo, sağ üst köşe dalgası, sol üst geri,
  beyaz form kartı, kayan "Giriş yap / Kayıt ol" seçicisi, şifre göster/gizle, canlı kompakt şifre kuralları, odaklanan alanın klavye üstüne
  kaydırılması). Belgeler `LegalSheet` ile uygulama içi pencerede açılır; form kaybolmaz. Kullanım Koşulları zorunlu ve önceden işaretsiz kutu;
  KVKK Aydınlatma Metni onay değil bilgilendirme. Kimlik doğrulama mantığı (`AccountAuth`, `ForgotPassword`) değişmedi.
  Sunucusuz pakette ve sunum modunda çalışmayan form gösterilmez (`GuestOnly`, `ForgotPassword` içinde `!ACCOUNTS` koruması).
- **Erişim:** misafir kullanıcı Profil kartındaki "Giriş yap / Kayıt ol" düğmeleriyle hesap ekranlarına ulaşır (sunum modunda gösterilmez).
  Cihazdaki misafir verisi silinmez; aktarım ilk girişte ayrıca sorulur.
- **Yapay zekâ açık rızası:** gizlilik ayarlarında listelenmez; geçmiş kaydı olan hesapta "Kullanılmıyor · geçmiş kayıt" olarak görünür. Şema ve kayıtlar aynı.
- **Restoran kartı (`VenueCard`, `.rcard--v2`):** 16:9 görsel, sağ üstte favori, ad en fazla 2 satır, puan kendi satırında, değerlendirme
  yoksa sade "Henüz değerlendirme yok", sunum puanlarında belirgin "Simülasyon" etiketi, sabit yükseklikli çip alanı kaldırıldı.
- **Restoran detayı:** adres/saat bilgi listesi (`.vinfo`), menü kartları (`.mi2`: 92 px görsel, tam ad, belirgin fiyat, kompakt alerjen,
  aynı konumda "Planıma ekle"). Ürün bazındaki "son kontrol" tarihleri ve ek ücret varsayımı "Kaynak ve doğrulama bilgileri" bölümüne taşındı;
  ek ücret, teyitsiz/tahmini fiyat uyarıları ve OpenStreetMap atfı görünür kalır.
- **Öğün planına ekleme (`AddToPlanSheet`):** Kahvaltı/Öğle/Akşam aynı satırda ikonlu eşit kartlar, ek öğünler ayrı bölümde, tek birincil eylem
  "Planıma ekle". "Bütçe dağılımımı da güncelle" varsayılan kapalı; açılınca değişiklik önceden gösterilir (eski → yeni tutar). Harcama kaydı oluşmaz.
  Aynı adlı öğünler (Planım'dan iki kez "Kahve / tatlı" eklenmesi) yalnız görünümde numaralanır (`mealDisplayNames`); yeni eklenen öğünlere
  Planım'da benzersiz ad verilir. Ekran değişince pencere kapanır.
- **Keşfet:** kayan sekme seçici, filtre çipleri `HScroll` içinde; aktif çip koyu yeşil zemin + beyaz yazı, tik simgesi yok.
- **Profil:** koyu yeşil kimlik kartı (ad, rozet, e-posta), ayar açıklamaları kesilmez (en fazla 2 satır). Veri silme onay akışları aynı.
- **Yemek Asistanı:** marka kartı, yeni balonlar ("Yemek Asistanı" etiketi), ikonlu hazır soru kartları; "yapay zekâ kapalı" ve
  "Yapay zekâ / Kural tabanlı" rozetleri kaldırıldı. Kural tabanlı öneri motoru değişmedi; gerçek yapay zekâ olarak tanıtılmaz.
- Testler: `e2e/stage-7-2-4.spec.ts` (kategori kartı ölçüleri, hesap ekranlarına erişim ve form davranışı, plan penceresi, pencerenin kapanması);
  `tests/assistant-remote.test.ts` plan penceresi kuralları yeni tasarıma göre güncellendi (tek kayıt noktası korunuyor, güncelleme varsayılan kapalı).

## 25. Aşama 7.2.4.1 · Planım, harcama yönetimi ve bütünleşik bütçe

**Tek doğruluk kaynağı:** `dayOverview(plan, dayExpenses, mealItems)` (`src/lib/budget.ts`), `useApp().overview` olarak her ekrana verilir.

| Kavram | Tanım |
|---|---|
| Toplam bütçe | Günün planındaki bütçe (haftalık seçilirse `floor(haftalık / 7)` kuruş) |
| Gerçek harcama | O günün `Expense` kayıtlarının toplamı |
| Kalan bütçe | Toplam bütçe − gerçek harcama (negatif = aşım; sıfıra yuvarlanmaz) |
| Planlanan | Henüz harcamaya dönüşmemiş (`status: 'planned'`) plan kalemlerinin toplamı; ek ürün dahil (`itemTotal`), belirsiz ek ücret hariç |
| Plan sonrası tahmini bakiye | Kalan bütçe − planlanan |
| Öğüne ayrılan | `Meal.planned` (bütçe dağılımı; ayrı kavram, gerçek harcama değildir) |

- Plana ekleme harcama ve kalanı değiştirmez. `MEAL_ITEM_EATEN` kalemi "eaten" yapar ve harcamaya bağlar: tutar "planlanan"dan çıkar,
  "gerçek harcama"ya girer (çift sayım yok). Harcama silinince kalem "planlandı"ya döner; harcama başka öğüne taşınırsa bağlı kalem de taşınır;
  harcamaya dönüşmüş kalem silinemez (bağlantısız kayıt oluşmaz).
- Çift dokunma: plan penceresi ve harcama penceresi pencere başına tek UUID üretir ve kilitlenir; reducer aynı kimliği ikinci kez kabul etmez.
- Başarı bildirimi (`useUI().notify`): "Planına eklendi!" + "Planı gör" (`/plan?meal=<id>`, ilgili öğün kartı vurgulanır) + uygun olduğunda "Geri al".
  Kayıt kuralı `canAddMealItem` reducer ile ortak; kural sağlanmazsa başarı bildirimi gösterilmez. Misafirde kayıt cihazdadır (ağdan bağımsız).
- "Kalan bütçemi planla": `proposeReplan` önerisi "yalnızca öneri" olarak gösterilir (açıklama metinleri gelecek zaman/öneri kipindedir), yalnız onayla uygulanır; geçmiş harcamalar ve planlanan yemekler değişmez.
  Planlanan yemekler kalanı aşarsa açıkça yazılır; kullanıcı bütçesini güncelleyebilir, planını değiştirebilir ya da koruyabilir.
- Planım ekranı: koyu yeşil bütçe kartı (ana sayfa diliyle), boş / planlanan / harcaması kaydedilmiş öğün durumları (metin + ikon + renk),
  yemek kartları (görsel, ad, restoran, fiyat, durum etiketi, ⋮ ile taşı/kaldır, "Harcamayı kaydet"), 3'ten fazla kalemde aç/kapa,
  öğün işlemleri (yemek ekle, harcama ekle, adı düzenle `RENAME_MEAL`, öğün bütçesi, kaldır), "Bütçe dağılımı" penceresi (eski adımlayıcılar),
  "Yeni öğün ekle". Öğün seçim kartları (7.2.4) ve benzersiz ad davranışı korunur.
- Yemek Asistanı: sunucu kartı ve cihazdaki kural kartı aynı "Planıma ekle" penceresini kullanır (normal/sunum aynı davranış).
- Harcama geçmişi: plan kaleminden dönüşen harcamada ürün ve restoran adı, öğün ve saat; gün başına harcama sayısı ve toplam.
- Testler: `tests/planim.test.ts` (14), `e2e/planim.spec.ts` (8 senaryo × normal/sunum × mobil/masaüstü).


## 26. Aşama 7.2.4.2 · Katalog arşivi (geri alınabilir gizleme)

- Tek liste: `server/src/catalogArchive.ts` (`ARCHIVED_VENUES`, `isArchivedVenue`). Veri dosyaları ve canlı tablolar silinmez.
- Süzme noktaları: `createVerifiedCatalog(input, { archived })` (JSON kaynağı ve `createSupabaseCatalog` aynı yoldan geçer → liste,
  detay, menü, arama dizini, bütçe kataloğu ve Yemek Asistanı adayları), `server/src/reviews.ts` (arşivli şubede değerlendirme ucu 404,
  haftalık seçimde aday değil), sunum `src/presentation/localApi.ts` (`withoutArchived`).
- `archived` seçeneği yalnız sunum fikstürü üretimi (`() => false`, fikstür değişmesin) ve marka/şube motor testleri içindir.
- Kullanıcı verisi: plan kalemi (`MealItem`) ad + fiyat anlık görüntüsü, harcama etiket + tutar saklar; arşiv bunları etkilemez.
- Canlı karşılığı `branches.status = 'archived'` (RLS `private.branch_is_public` yayımlanmamışı gizler); 8.12.2026'da kullanıcı onayıyla uygulandı
  (`data-review/asama-7-2-4-2/canli-onay-bekleyen.sql`; geri alma aynı dosyada). Canlı aktif katalog: 20 marka / 20 şube / 277 ürün.

## 27. Aşama 7.2.6 · Favoriler, geri navigasyon ve etkileşimler

- **Favoriler** yalnız kimlik olarak saklanır (`state.favorites`): misafirde cihazda (normal `neysek.prototype.v1`, sunum `neysek.sunum.v1`,
  hesapta `neysek.acct.<kimlik>.v1`), hesapta mevcut eşitlemeyle sunucuda. Şema ve eşitleme değişmedi.
  - `src/features/favorites/favorites.ts` (saf): `uniqueIds` (yüklemede çift/bozuk kayıt temizliği), `activeVenueFavs` / `activeDishFavs`
    (arşivli şube ve ürünleri gösterilmez; kayıt silinmez), `favoriteCounts`.
  - `useFavorites.tsx`: `useFavoriteItems` her favoriyi `/api/venues/:id` ve `/api/venues/:id/menu` ile çözer (oturum önbelleği; 404 = "artık
    katalogda yok", ağ hatası = "Tekrar dene"); `useFavoriteToggle` ekle/çıkar + bildirim (çıkarmada "Geri al").
  - Favorilerim (`/library?tab=fav[&sec=dishes]`): Restoranlar / Yemekler sekmeleri adreste tutulur. Harcama geçmişi ayrı ekrandır (`tab=history`).
  - Menü ürünlerinde kalp: `VenueDetail` `.mi2__media` (dokunma alanı 44 px).
- **Geri navigasyon:** `App.tsx` her adresin kaydırma konumunu saklar; ileri gidişte en üst, geri dönüşte önceki konum (içerik yüklenene kadar kısa
  süre yeniden denenir). `useRouteState` (router.ts) sekme/filtre/arama metni ve Keşfet'in yüklenmiş listesini adrese bağlı oturum belleğinde tutar.
- **Pencereler:** tümü `Sheet` kullanır (Escape, Kapat, odak geri dönüşü). Ekran değişince harcama, plana ekleme, yeniden planlama ve onay
  pencereleri kapanır (onay "vazgeç" sayılır). `keepOnBackdrop`: harcama tutarı değiştiyse dışarıya dokunmak kapatmaz.
- **Yatay listeler:** arama filtreleri dahil tümü `HScroll` (sürükleyince tıklama yutulur). Arama çipleri Keşfet ile aynı `dx-chip`.
- Testler: `tests/favoriler.test.ts`, `e2e/etkilesim.spec.ts`; `e2e/layout.spec.ts` alt ekranları da tarar.

## 28. Aşama 7.2.6.1 · Erken Expo Go telefon önizlemesi

Amaç: 9.1'deki kalıcı React Native dönüşümünden önce, mevcut web arayüzünü gerçek telefonda görebilmek. Uygulama yeniden yazılmadı;
`src/` ve `server/` altında hiçbir dosya değişmedi (kök `package.json`'a yalnız `mobil` komutu eklendi).

- **`mobil-onizleme/`** — bağımsız Expo projesi (kendi `package.json`/`node_modules`; ana pakete ve derlemelere girmez).
  `App.js` tek bir `react-native-webview` açar; adres yalnız özel ağ IPv4'ü olabilir (10.x / 172.16–31.x / 192.168.x), başlatma betiğinden
  `EXPO_PUBLIC_NEYSEK_WEB_URL` ile gelir. Pakette Supabase/Gemini adresi ya da anahtarı yoktur. Android geri tuşu WebView geçmişine bağlıdır;
  uygulama dışı bağlantılar sistem uygulamasına gider. Expo SDK 58 (varsayılan) ve 57 sürüm kümeleri `sdk-surumleri.json`'da.
- **`mobil-onizleme/baslat.mjs`** (`npm run mobil`, ya da `mobil-onizleme/TELEFONDA_AC.bat`) — üç süreci başlatır ve pencere kapanınca durdurur:
  1. NEYSEK sunucusu: her zaman `127.0.0.1` (ağa açılmaz). `server/.env` değişmez; yalnız bu oturum için `ALLOWED_ORIGINS` ortam değişkenine
     telefonun göreceği tek köken (`http://<yerel-IP>:<kapı>`) eklenir. CORS denetimi, oturum ve yetki kuralları aynıdır.
  2. Vite (`vite.mobil.config.mjs`): kök `vite.config.ts`'i normal geliştirme kipinde devralır (sunum/demo bayrakları kapalı), yalnız seçilen
     yerel ağ adresine bağlanır, `/api` isteklerini 1'e aktarır. Koruma katmanı: yalnız özel ağ istemcileri, `Host` başlığı denetimi, izinli yol
     listesi (`/`, `/src/`, `/node_modules/`, Vite iç yolları, `/api/`); `/api/admin*`, `admin.html`, `sunum.html`, `src/admin`,
     `src/presentation`, `.env` ve diğer tüm proje klasörleri 403.
  3. Expo (`expo start --go --lan`): QR kodu aynı pencerede.
  Kapılar: sunucu `server/.env`'deki PORT (varsayılan 8787; doluysa betik durur), Vite 5190+, Expo 8090+ (boş olan ilk kapı) — `npm run dev`
  (5173), e2e (5199/8799) ve varsayılan Metro (8081) ile çakışmaz. Expo başlamadan önce betik telefon adresi üzerinden sekiz denetim yapar
  (sayfa, katalog, yönetim uçları kapalı, `.env` kapalı, sunucu ağa kapalı, yabancı köken reddi); biri geçmezse Expo başlatılmaz.
- Kaynak değişiklikleri Vite HMR ile telefona anında yansır; ayrı derleme gerekmez.
- Sınırlar ve gerçek cihazda denenmeyenler: `docs/PROJE_DURUMU.md` §3.

## 29. Aşama 7.2.6.1-R1 · Telefon incelemesi revizyonu (M01–M05)

- **M01 · tam ekran kabuk.** `mobil-onizleme/App.js` artık `SafeAreaView` kullanmaz; WebView ekranın tamamını kaplar. Kabuk, gerçek çentik
  ve alt çubuk ölçülerini sayfaya `html.is-native` sınıfı ve `--native-safe-t/b` değişkenleriyle bildirir; `base.css`'te
  `--safe-t/--safe-b = max(env(safe-area-inset-*), var(--native-safe-*))`. Uygulamanın bütün ekranları zaten `--safe-t/b` kullandığından
  içerik çentiğin altında başlar, alt menü hareket çubuğunun üstünde kalır. Karşılama ve giriş/kayıt ekranlarının zemini en üste ve en alta
  kadar uzanır; diğer ekranlarda kaydırılan içerik saatin altına girmesin diye `body::before` ile sayfa renginde sabit bant durur
  (yalnız `is-native`; tarayıcı, EXE ve sunum paketinde etkisiz). Durum çubuğu simgeleri karşılama/açılışta açık, diğerlerinde koyu.
- **M02.** `PasswordInput` çağrılarına örnek metin eklendi (giriş, kayıt, şifre sıfırlama, şifre değiştirme, hesap silme).
- **M03.** `PrivacyStep` görünür sayfa olmaktan çıktı (yasal kayıt kapısı); adım göstergesi 3 adım (`Steps`, `ONBOARDING_STEPS`).
  Konum adımında geri = akıştan çıkış (`useLeaveOnboarding`). Bilgilendirme `PrivacySettings` başına taşındı.
- **M04.** `src/lib/budget.ts` → `rebalanceMeal` (saf, tam TL) ve `rebalanceNote`; `SET_MEAL_PLANNED` bunu kullanır,
  `plannedFloors` planlanan yemek toplamını taban olarak verir. `Planner.tsx` → `MealEditor` 1 ₺ adım + basılı tutma (`useHoldRepeat`),
  açıklama satırı (`.meal-editor__note`). Testler: `tests/budget.test.ts` (7 yeni), `e2e/mobil-revizyon.spec.ts`.
- **M05.** `.hm-hero__title/__today/__word`: iki satır da 800 ağırlık, "Bugün" 7,3cqw, "ne yesek?" 9,9cqw, blok biraz sola/yukarı,
  hafif gölge, daha kalın fırça çizgisi. Kompozisyon, kâse görseli ve kırpma yolu aynı.

## 30. Aşama 7.2.7 · İçerik zenginleştirme, mobil performans, işlev denetimi (M03–M13)

- **Tahmini fiyat katmanı (M06).** `server/data/estimated-menus.json` → `server/src/providers/estimated.ts` (`buildEstimatedMenus`,
  `loadEstimatedMenus`). `createVerifiedCatalog(input, { estimated })`: yalnız doğrulanmış menüsü OLMAYAN şubeye uygulanır (`est(id)`),
  `hasMenu`, `menu()`, arama ve `catalog({ includeEstimated: true })` buna göre döner. `app.ts` katmanı hem JSON hem Supabase kataloğuna
  verir; sunum fikstürü üretimi ve varsayılan `catalog()` (sunucu asistanı) katmansız çalışır. İstemci tarafı 7.0.1'den beri hazırdı
  (`priceEstimated` → `Dish.estimated` → `MealItem.estimated`); `VenueDetail` her karttaki uyarı yerine kısa "Tahmini" etiketi ve tek bilgi
  kutusu gösterir. Testler: `server/tests/estimated.test.ts`.
- **Örnek puanlar (M07).** `scripts/ornek-puanlar.ts` → `server/data/sample-ratings.json`; `server/src/sampleRatings.ts`
  (`loadSampleRatings`, `sampleRanking` — gerçek kuralın ağırlıklarıyla). `/api/reviews/summary` → `samples`; `/api/reviews/weekly` →
  `sampleWinner` (yalnız gerçek kazanan yokken). İstemci: `ReviewBadge` "Örnek" etiketi, `ReviewsSection` örnek puan kartı,
  `WeeklyBanner` / `RealWeeklySection` "örnek kazanan". Gerçek alanlar (`branches`, `brands`, `winner`) hiç değişmez.
- **Gizlilik kaydı (M03).** `src/features/legal/seen.ts`: `useDocShown` (LegalSheet + LegalScreen), `pendingSeenDocs` (son 24 saat, güncel
  sürüm). `PrivacyStep` yalnız gerçekten açılmış belgeleri işler.
- **Bütçe dengeleme (M04).** `rebalanceMeal(plan, harcamalar, öğün, tutar, { floors, useReserve })`: dağıtılmamış → (istenirse Rezerv) →
  diğer öğünlerden eşit pay; artan liralar farklı öğünlere. `SET_MEAL_PLANNED { base }` art arda dokunuşları dizinin başındaki plana göre
  hesaplar; `RESTORE_MEAL_PLANNED` geri alır. `rebalanceNote` dizinin özetini üretir. Tutarlar kuruş olarak saklanır.
- **Performans (M10).** `src/data/providers/api.ts`: herkese açık katalog GET'leri için bellek önbelleği (5 dk, eşzamanlı istek birleştirme,
  hata tutulmaz; hesap/değerlendirme/asistan yolları kapsam dışı). `src/features/catalog/boot.ts`: `bootReady` (yazı tipi + ilk görsel +
  oturum varsa katalog), `warmCatalog`. Telefon önizlemesi varsayılan olarak **hızlı kip**: `vite build` → `mobil-onizleme/.derleme` →
  `vite preview` (aynı koruma katmanı); `--canli` ile geliştirme sunucusu.
- **Yükleme (M12).** Açılış (`Splash`) sabit süre beklemez; `bootReady` bitince ya da en geç 6 sn'de kapanır. `BrandRing` / `BrandLoader`
  (`components/common.tsx`), menü iskeleti `.mi2-skel`, menü hatasında "Yeniden dene".
- **Görsel etkileşimi (M11).** CSS: görsellerde `-webkit-touch-callout: none`, `-webkit-user-drag: none`, `user-select: none`;
  `html.is-native` altında arayüz metni seçilmez, giriş alanları ve yasal metinler seçilebilir. Kabuk: `allowsLinkPreview={false}`,
  `dataDetectorTypes="none"`, görsellerde `contextmenu`/`dragstart` engeli.
- **Tek tık başlatma (M13).** `NEYSEK_BASLAT.bat` → `mobil-onizleme/baslat.mjs`; `NEYSEK_DURDUR.bat` → `durdur.mjs`. `surec.mjs` süreç kaydı:
  yalnız `.gunluk/calisan.json` içinde kayıtlı VE komut satırı bu proje klasörünü gösteren süreçler NEYSEK'e ait sayılır; kapı numarasına
  ya da süreç adına göre toplu kapatma yapılmaz. Önizleme zaten çalışıyorsa ikinci kez başlatılmaz.
- **Plan.** Planlanan ürünün fiyatı düzenlenebilir (`SET_MEAL_ITEM_PRICE`; "tahmini" olarak işaretlenir).

## 31. Aşama 7.2.8 · GPS ve mahalle seçimi altyapısı

- **`src/lib/geo.ts`** (saf; Expo'da paylaşılabilir): `distanceM`, `roundCoords` (3 ondalık), `inServiceArea` (Bandırma merkezi — OSM
  node 168425015 — çevresinde 15 km), `classifyFix` (ok / outside / low_accuracy / invalid), `nearestArea`, `normalizeAreaName`, `areaId`.
- **Sunucu:** `catalog.areas()` (`providers/verified.ts`) aktif doğrulanmış işletmeleri mahalle/yer adına göre gruplar; merkez yalnız
  koordinatlı işletmelerin ortalamasıdır. `GET /api/areas` (herkese açık, 5 dk önbellek; istemci önbelleğine dahil).
- **İstemci:** `features/location/position.ts` → `getPosition()`: Expo kabuğunda `ReactNativeWebView` köprüsü (`{t:'gps',id}` →
  `neysek:gps` olayı), aksi hâlde `navigator.geolocation`. `locationStore.realCurrentLocation(areas)` konumu sınıflandırır, yuvarlar ve
  en yakın alanın adını etiket olarak ekler; `areaToLocation` mahalle seçimini `center` ile saklar (hassasiyet `area`; kullanıcının konumu
  sayılmaz). `LocationLayer` mahalle listesini arama kutusuyla birlikte gösterir; liste yüklenemezse eski genel bölgeler kalır.
- **Kabuk:** `mobil-onizleme/App.js` → `sendGps` (`expo-location`: izin + tek seferlik konum; saklamaz, göndermez).
- **Testler:** `tests/konum.test.ts` (izole fikstür), `server/tests/areas.test.ts`, `e2e/mobil-revizyon.spec.ts` (Playwright konum benzetimi).

## 32. Aşama 7.3 · Kural tabanlı Yemek Asistanı

- **`server/src/assistant/dialog.ts`** (yeni; yapay zekâ ve ağ yok):
  - `topicOf(mesaj)` → `greeting | help | thanks | budget | spent | plan | recommend`.
  - `infoReply(girdi, konu)` → bütçe/harcama/plan yanıtları yalnız `AssistantInput` içindeki rakamlarla (kart yok, kota harcanmaz).
  - `venuesMentioned(mesaj, katalog)` → mesajda ayırt edici adı geçen işletmeler; öneri havuzu bunlarla sınırlanır.
  - `recommendText` / `recommendFollowups` → öğün, işletme ve tahmini fiyat bağlamıyla, `seedOf(mesaj + konuşma uzunluğu)` ile seçilen
    ifade kalıpları; devam önerileri isteğe göre değişir.
- **`engine.ts`:** `Candidate.estimated` / `Card.estimated` (tahmini katmandan); sıralamada doğrulanmış fiyat önce; mutfak tercihi
  eşleşmesi küçük öncelik; `rulePicks` seçenekleri konuşma sırasına göre aynı işletme + aynı uygunluk düzeyinde döndürür; gerekçeye ve
  notlara "tahmini fiyat" eklenir.
- **`index.ts`:** asistan havuzu `catalog({ includeEstimated: true })`; bilgi konularında erken dönüş; bütçe bittiyse kart üretilmez.
- Gemini yolu ve korumaları (`validateModel`, kota) değişmedi ve kapalıdır. Testler: `server/tests/assistant-dialog.test.ts` (8 test,
  HTTP üzerinden uçtan uca; dış istek atılırsa test düşer).

## 33. Aşama 7.3.3 · M20–M25 (14 Aralık 2026)

Ayrıntı: `docs/REVIZYON_7_3_3.md`.

- **Pasif ürünler (M25):** `server/src/catalogArchive.ts` › `ARCHIVED_ITEMS` + `isArchivedItem` / `isArchivedDishId` / `withoutArchivedItems`.
  Süzme noktaları: `createVerifiedCatalog` (JSON ve Supabase kaynağı ortak), `buildEstimatedMenus`, `buildExtraMenus`, `withoutArchived`
  (sunum: menü + bütçe kataloğu + arama metni), `activeDishFavs`, `scripts/gorsel-ata.ts`. `createVerifiedCatalog(…, { keepArchivedItems: true })`
  yalnız sunum fikstürü üretimi içindir (fikstür ürünleri içermeye devam eder → geri alınabilir).
- **Asistan (M24):** yerel model katmanı yok. `createAssistant` yalnız kural motorunu ve (kapalı) harici sağlayıcı yolunu içerir; sağlayıcı
  sözleşmesi `generateJson({ system, turns, schema })` + `validateModel` + kural tabanlı geri dönüş. `Config` içinde `ollama` alanı yoktur.
- **Tahmini fiyat arayüzü (M21/M22):** `EstMark` (≈) ve `EstNote` (`src/components/common.tsx`); menü durumu `data-testid="menu-durum"`,
  `data-menu-status = verified | brand | sample`. Veri alanları (`priceEstimated`, `dataStatus`, `disclaimer`) değişmedi.
- **Değerlendirmeler (M20):** `ReviewsSection` gövdesi `.rv-flow` (tek sütun, 18 px aralık); başlıktaki düğme yalnız boş durum kartı ve
  “Senin değerlendirmen” kartı yokken görünür.
- **Görsel yönlendirme (M23):** `LIB['temsili__kapak-cig-kofte-2']` büyük çiğ köfte tabağı görseline işaret eder (anahtar veritabanında
  kullanıldığı için korunur). Çiğ köfte kuralları sunum biçimine göre ayrıdır: dürüm / şiş / büyük tabak / tako / porsiyon.

