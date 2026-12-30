# M57 + M57.1 — Öneri alanı düzeltmesi, alerjen araştırması, afişte günlük bütçe

Tarih: 27.12.2026 · Canlı Supabase'e dokunulmadı; fiyatlar değişmedi; M55 öğle/akşam ortak havuzu, M56 kartları ve mini sepet korunur.

## 1. Öneri alanı (M57)

Sorun: alerji belirten kullanıcıda içeriği doğrulanmamış bütün yemekler bir düğmenin arkasında kalıyor, ekranda büyük bir uyarı kutusu duruyordu.

| | Önce (M55.1) | Sonra (M57) |
|---|---|---|
| Kişisel öneri yok, doğrulanmamış yemek var | Büyük kutu: "İçeriği doğrulanmış uygun bir yemek bulamadık." + sayım cümlesi + "Diğer yemekleri incele" | Kutu yok. Doğrudan **"Bütçene uygun diğer yemekler"** başlığı, "ⓘ Alerjen bilgileri eksik olabilir. İşletmeden doğrula." satırı ve yatay kartlar |
| Kişisel öneri de var | Öneriler + "Diğer yemekleri incele" bağlantısı | "Bütçene uygun öneriler" (kişisel) ve altında ayrı "Bütçene uygun diğer yemekler" |
| Bilinen / olası eşleşme | Hiçbir yerde gösterilmez | Aynı (alternatif alanında da yok) |
| Kartlar | — | Her kartta kompakt "İçeriği doğrula" |
| Gerçekten bütçe yok | Bütçe mesajı | Aynı (içerik belirsizliği bütçe sorunu sayılmaz) |

Dört durum (`lib/allergenCheck.ts › personalCheck`): doğrulanmış eşleşme (kırmızı, elenir) · olası eşleşme (turuncu, elenir) · bilgi yetersiz ("İçeriği doğrula", ayrı alanda) · yeterli doğrulama var ve eşleşme yok (etiket yok, kişisel öneride).

Tutarlılık: yemek kartı, yemek detayı, öneri algoritması, Yemek Asistanı ve (M57 ile) restoran menüsü satırı aynı işlevi kullanır. Alerji belirtmeyen kullanıcıya kişisel etiket gösterilmez. Favoriler, Planım ve Akıllı Sepet satırlarında kişisel etiket henüz yok (değerlendirme aynı kaynaktan yapılabilir; satır düzenleri değiştirilmedi).

## 2. Alerjen araştırması

Ayrıntı: `docs/alerjen-arastirma/M57_ALERJEN_ARASTIRMASI.md` ve `M57_urun_alerjenleri.csv`.

- 20 işletme, 530 ürün doğrulandı.
- Doğrulanmış ürün: 3 → **8** (Baydöner'in resmî alerjen sayfasından 5 ürün). Oran %0,6 → %1,5.
- Diğer 18 işletme için Türkiye'ye özel resmî alerjen kaynağı bulunamadı; başka ülke tabloları, platform metinleri ve benzer ürünler kopyalanmadı.
- Veri alanları: doğrulanmış alerjenler, olası alerjenler, çapraz temas (`traces`), kaynak bağlantısı, kaynağın kendi tarihi (`sourceDate`), kontrol tarihi (`readAt`).
- 14 alerjen grubu desteklenir. Tipik içerik çıkarımı hiçbir zaman "içermez" sonucu üretmez.

## 3. Afişte günlük bütçe (M57.1)

- Sol başlık ve sağ üstteki krem rozet aynı kaynaktan (**günlük bütçe**) beslenir: "400₺ ile ne yesek?" · "Günlük bütçen 400₺". Öğün payı afişte hiçbir yerde kullanılmaz; öğün adı yazmaz.
- İki tutar da aynı sayaçla 0'dan yükselir. Genişlik son değere göre ayrıldığı ve yazı boyutu son değere göre seçildiği için sayarken hiçbir metin kaymaz.
- Rakam ile ₺ arası ≈ 2 px.
- "Yemekleri gör" → Keşfet `f=daily`: günlük bütçeye sığan yemekler. Kullanılabilir bakiye günlük bütçeden azsa not satırında yazar ve bakiyeyi aşan kartlarda "Kalan bakiyeni … aşar" görünür.
- Hamburger görseli, yazı stili, renkler ve animasyonlar değişmedi. Diğer ekranlardaki öğün bütçesi hesapları (ana sayfa önerileri, Keşfet "Bütçeme uygun") aynı.
- Bütçe tamamen harcandıysa afiş "Bugünkü bütçen doldu" yazar (M50'deki davranış).

## 4. Dosyalar

Yeni: `tests/m57.test.ts`, `e2e/m57.spec.ts`, `scripts/alerjen-rapor.ts`, `docs/alerjen-arastirma/*`.
Değişen: `src/screens/Home.tsx`, `src/screens/Discover.tsx`, `src/components/cards.tsx`, `src/features/venues/VenueDetail.tsx`, `src/data/nutrition/official.ts`, `src/lib/nutrition.ts`, `src/screens/home/HeroCarousel.tsx`, `src/screens/home/banners/{banners.ts,BannerArt.tsx}`, `src/styles/m56.css`, ilgili testler.

## 5. M57.2 — Alerjen sistemi kapanışı (27.12.2026)

- **Favoriler, Planım, Akıllı Sepet:** her satırda aynı kısa kişisel uyarı ("Süt içerir" / "Süt içerebilir" / "İçeriği doğrula"). Tek bileşen (`PersonalFlag`) ve tek kural (`lib/allergenCheck`). Alerji belirtilmemişse hiçbir şey görünmez; satır düzeni değişmedi.
- **Tercih değişince:** sepet, plan ve favorilerdeki ürünler anında yeniden değerlendirilir. Hiçbir ürün silinmez ya da değiştirilmez.
- **Çapraz temas:** resmî listede yazmayan alerjen artık "eşleşme yok" sayılmaz; kaynak çapraz teması da kapsadığını açıkça beyan etmedikçe sonuç "İçeriği doğrula"dır ve ürün kişisel öneride değil ayrı alanda yer alır. Kaynağın "eser miktar / içerebilir" dediği alerjen "içerebilir" olarak gösterilir.
- **Ana sayfa:** "Alerjen bilgileri eksik olabilir. İşletmeden doğrula." satırı kaldırıldı (kullanıcı isteği); uyarı her kartın üzerinde.
- Sonuç: alerji belirten kullanıcıda kişisel öneri havuzu bugün boş (hiçbir kaynak çapraz temas beyanı içermiyor); bütün uygun yemekler "Bütçene uygun diğer yemekler" altında görünür.
