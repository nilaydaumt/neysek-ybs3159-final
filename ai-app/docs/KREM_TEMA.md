# Premium krem tema · 15.12.2026

Kapsam: Ana Sayfa, Keşfet, Planım, Yemek Asistanı, Profil. Açılış/kayıt/onboarding (koyu yeşil) bu temadan etkilenmez.

## Dosyalar
- `src/styles/krem.css` (yeni) — süs katmanı, krem kartlar, yeşil özet kartları, turuncu düğmeler, afiş, alt gezinme yüzeyi.
- `src/components/KremDecor.tsx` (yeni) — `KremBg` (katmanlı krem dalgalar + yaprak + domates; elle yazılmış SVG, `aria-hidden`).
- `src/App.tsx` — `KremBg` yalnız `/home`, `/discover`, `/plan`, `/assistant`, `/profile` yollarında, içeriğin arkasında.
- `src/screens/Home.tsx` — afişe ışık halesi ve iki yaprak (yalnız görsel).
- `src/main.tsx` — CSS içe aktarımı.
- `e2e/visual.spec.ts-snapshots/{ana-sayfa,asistan}-*-linux.png` — yeniden üretildi.

## Nasıl çalışır
Süs katmanı `position:absolute; z-index:0; pointer-events:none` ile ekranın arkasındadır ve sayfayla birlikte kayar; içerik her zaman
üsttedir, bu yüzden süsler yazıyı/kartı/düğmeyi kapatamaz ve dokunmayı engelleyemez. Bulanıklık (backdrop-filter) ya da sabit katman yok.

## Afiş
Aynı kompozisyon ve aynı görsel; daha yüksek (698/323 → 698/372), sıcak ışık halesi, yaprak vurguları, daha büyük "Bugün ne yesek?".
Afişe tıklanabilir öğe eklenmedi (mevcut davranış: afişin yönlendirmesi yok).

## Değişmeyenler
Logo (yalnız orijinal dosyalar), veriler, bütçe hesapları, arama/filtre, kural tabanlı asistan, gezinme ve geri dönüş, alt sekme
ölçüleri ve adları, backend/Supabase. Referanstaki zil, dişli, "Avrupa'dakiler/Yakındakiler", kampanya filtreleri, mesafe/süre,
"Atıştırmalık" gibi öğeler uygulamada olmadığı için eklenmedi.

## Bilinen sınır
Yaprak ve domatesler vektör çizimdir; referanstaki fotoğraf gerçekliğinde değildir (görsel üretimi yapılmadı, referanstan kırpılmadı).
Geri dönüş: `Downloads\neysek-app-0.7\yedek-krem-oncesi\`.
