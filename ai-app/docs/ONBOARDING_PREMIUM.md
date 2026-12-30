# Premium onboarding revizyonu · 15.12.2026

Kapsam: Açılış, Hesap (giriş/kayıt), Konum, Bütçe, Yemek tercihleri. Ana sayfa, Keşfet, Planım, Asistan, Profil değişmedi.

## Dosyalar
- `src/styles/onboarding.css` (yeni) — beş ekranın ortak tasarımı; yalnız `.ob` ve `.wl--premium` köklerine uygulanır.
- `src/components/ObDecor.tsx` (yeni) — krem dalga + orijinal logo, yaprak, harita/pin, cüzdan, para yığını (elle yazılmış SVG; `aria-hidden`).
- `src/main.tsx` — yeni CSS'in içe aktarımı.
- `src/screens/Welcome.tsx`, `src/features/account/AuthShell.tsx`, `src/features/location/LocationLayer.tsx`,
  `src/screens/Onboarding.tsx` (BudgetSetup), `src/screens/Preferences.tsx` — kök sınıf, süs bileşenleri, başlıktaki vurgulu sözcük,
  tercih kartlarına uygulamanın kendi kitaplığından temsili fotoğraf.
- `e2e/visual.spec.ts-snapshots/giris-*-linux.png` — açılış ekranı referansı yeniden üretildi (Windows `-win32` referansları
  bilgisayarda `npm run test:e2e:update` ile yenilenmeli).

## Değişmeyenler
Kayıt/giriş alanları ve doğrulama kuralları, KVKK ve Kullanım Koşulları metinleri ve onay kutuları, konum izni ve mahalle listesi,
bütçe hesapları/limitleri/kaydı, tercih kategorileri ve kaydı, adım sırası, geri tuşu (44×44, 14 px, sabit), backend ve Supabase.

## Notlar
- Bütçe ve tercih ekranları Profil'den açıldığında da (ayar kipi) aynı bileşen olduğu için yeni görünümle açılır; konum düzenleme de öyle.
  "Şifremi unuttum" ekranı aynı hesap kabuğunu kullandığından aynı aileye geçti.
- Referanstaki ayar (dişli) düğmesi eklenmedi: bu ekranlarda mevcut bir ayar/dil seçeneği yok. Slogan orijinal logodaki hâliyle kaldı.
- 3D illüstrasyon üretilmedi; yemek görselleri uygulamanın mevcut fotoğraflarıdır, süsler vektör çizimdir.
- Geri dönüş: `Downloads\neysek-app-0.7\yedek-onboarding-oncesi\`.

## Üst alan revizyonu (aynı gün)
Hesap, Konum, Bütçe ve Tercihler ekranlarında tam logo dar üst alana sığmadığı için (telefonda slogan koyu zemine taşıyordu)
orijinal marka sembolü (`logo-symbol.webp`: çatal + saat + yaprak) kullanılır: tam ortalı, 62 px, krem dalganın içinde.
Dalga ortada en derin olacak biçimde yeniden çizildi; üst alan yüksekliği 148 → 104 px (+ güvenli alan). Açılış ekranındaki tam logo
ve animasyonu değişmedi. Ölçüm (sembolün altındaki krem boşluk): güvenli alan 0 px → 37 px, 59 px (iPhone çentiği) → 30 px;
320 / 360 / 390 / 430 / 1280 genişliklerinde yatay sapma 0, taşma 0.
