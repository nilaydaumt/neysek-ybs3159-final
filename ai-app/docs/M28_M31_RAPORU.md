# M28–M31 · Kişiselleştirme, alerjen analizi, Keşfet sadeleştirme, asistan maskotu · 15.12.2026

## M28 — Kişiselleştirme
**Denetim (önce):** Tercihler kaydediliyordu ama gerçek katalogda ürün etiketleri yalnız işletme düzeyindeydi (`cafe` / `homestyle` / boş).
"Tavuk", "fast food", "vejetaryen" gibi seçimlerin sıralamaya etkisi yoktu; her kullanıcı aynı listeyi görüyordu. Çalışan kısımlar
(bütçe süzgeci, alerjende temkinli dışlama, asistana tercihlerin gönderilmesi) yeniden yazılmadı.

**Sonra:** `src/lib/foodProfile.ts` ürün adından mutfak etiketi çıkarır; `loadCatalog` bu etiketleri ürüne ekler.
- Ana Sayfa önerileri (`rankDishes`): sevilen kategori eşleşmesi belirgin öncelik; vejetaryen tercihinde et/tavuk/balık adı geçenler geriye düşer.
- Keşfet: konumla (GPS) sıralanmıyorsa sevilen kategorilere uyan işletmeler öne alınır; GPS sıralamasına dokunulmaz.
- Asistan (sunucu motoru): ürün profili puana katılır. Hazır sorular sevilen kategorilere göre zenginleşir.
- Sıra: bütçe ve alerjen süzgeçleri beğeniden ÖNCE uygulanır; sevilen ama bütçeyi aşan ürün önerilmez, fiyat gizlenmez.

Örnek (aynı bütçe, aynı 10 ürün): pizza+fast food → Margarita Pizza · Falafel Dürüm · Karışık Pizza · Whopper Menü ·
tavuk+ev yemeği → Tavuklu Pilav · Tavuk Şiş · Kuru Fasulye Pilav · Mercimek Çorbası · vejetaryen → Margarita Pizza · Kuru Fasulye Pilav ·
Mercimek Çorbası · Sebzeli Noodle · gluten alerjisi → öneri yok (içerik doğrulanmamış) · tercihsiz → Tavuk Şiş · Margarita Pizza · Whopper Menü · Kuru Fasulye Pilav.

**Yapılmayanlar:** Planım'daki öğün önerilerine ayrı bir kişisel sıralama eklenmedi (mevcut "Planıma ekle" akışları aynı).
Asistan yanıtına "neden sana uygun" cümlesi eklenmedi. Mesafe yalnız konum paylaşıldığında bilinir; ek mesafe verisi üretilmedi.

## M29 — Alerjen analizi
`data-review/m29/` (analiz.ts, ALERJEN_ANALIZI.csv, ozet.json). 20 işletme, **530 aktif ürün** analiz edildi:
- İçeriği **doğrulanmış** (işletme yayını): **0**
- Adından **olası** alerjen çıkan: **277** (süt 194, gluten 149, yumurta 70, susam 25, hardal 24, sert kabuklu yemiş 12, balık 2, sülfit 1)
- **Bilgi yok:** **253**

**Güvenilirlik sınırı:** Bu pakette işletmelerin resmî alerjen tabloları TOPLANMADI (kaynak taraması yapılmadı); bütün bulgular ürün
adından çıkarımdır ve yalnız "olası"dır. "İçermez" diye bir durum yoktur. Uygulama davranışı: kullanıcı bir alerjen seçtiyse içeriği
doğrulanmamış hiçbir ürün kişisel öneride gösterilmez (bugün bu, önerilerin boş kalması demektir) ve kartta "Olası: … · doğrulanmadı"
ya da "Alerjen bilgisi bilinmiyor" yazar. Vejetaryen uygunluğu da yalnız "olası etsiz"dir. Çapraz bulaşma için veri yoktur.
Tercih ekranına isteğe bağlı altı seçenek eklendi: Soya, Susam, Kereviz, Hardal, Acı bakla, Sülfit (yalnız cihazda saklanır).

## M30 — Keşfet
Liste üstündeki üç satır kaldırıldı (sıralama/kuş uçuşu açıklaması, temsili fotoğraf notu, "N doğrulanmış işletme · M gösteriliyor").
Mesafenin kuş uçuşu olduğu her kartta mesafenin yanında yazmaya devam eder; ekran okuyucu için kısa özet korunur; temsili fotoğraf
bilgisi restoran detayında görünür. Filtreler, arama, "daha fazla" aynıdır.

## M31 — Maskot ve sohbet
`src/features/assistant/Mascot.tsx` + `src/styles/mascot.css`: aşçı şapkalı, önlüklü not defteri karakteri (elle yazılmış SVG; referans
görseldeki 3D doku yoktur). Dokuz durum gerçek uygulama durumuna bağlıdır: karşılama (el sallar), bekleme (göz kırpar), yazarken
(meraklı), istek sürerken (düşünür), öneri bulundu (mutlu), bulunamadı (düşünceli), alerjen belirsiz (dikkatli), plana eklendi (onay),
hata (sakin). Ekran dışında/sekme gizliyken durur; "hareketi azalt"ta kapalıdır. Yapay bekleme süresi kaldırıldı (350 ms → 0).
Karşılama kartı sohbet başlayınca küçülür; kullanıcı isteğiyle karttaki açıklama paragrafı kaldırıldı.

## Test beklentisi değişiklikleri
- `e2e/mobil-revizyon.spec.ts`: "20 doğrulanmış işletme" ve liste üstü temsili not beklentileri M30 gereği kaldırılan satırlar olduğu için
  kartların görünürlüğüne ve notun yokluğuna çevrildi.
- Yeni: `tests/m28-m29.test.ts` (6 test), `e2e/m28-m31.spec.ts` (2 test × 4 proje).
- Asistan referans görüntüleri (linux) maskot nedeniyle yeniden üretildi.
