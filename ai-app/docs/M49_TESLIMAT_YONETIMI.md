# Sipariş platformları ve restoran bağlantıları — yönetim rehberi (M49)

Arayüzde hiçbir platform adresi sabit yazılı değildir. Her şey iki veri dosyasından üretilir:

| Dosya | İçerik |
|---|---|
| `src/data/delivery/platforms.json` | Platform kataloğu |
| `src/data/delivery/links.json` | Restoran ↔ platform eşleştirmeleri |

Kurallar tek yerde: `src/lib/delivery.ts`. Değişiklikten sonra `npm run teslimat:kontrol` ve `npm test` çalıştırın.

## Yeni platform eklemek

`platforms.json` içine bir kayıt ekleyin; kod değişmez.

```json
{ "id": "ornek-yemek", "name": "Örnek Yemek", "kind": "marketplace", "logo": null, "brandColor": "#123456",
  "webUrl": "https://www.ornekyemek.com/", "appLinks": { "ios": null, "android": null, "universal": true },
  "isActive": true, "sortOrder": 60, "allowedDomains": ["ornekyemek.com"] }
```

- `id`: küçük harf, rakam, tire. Benzersiz olmalı.
- `allowedDomains`: yalnız bu alan adlarındaki (ve alt alan adlarındaki) **https** adresler açılır. Başka her adres reddedilir.
- `isActive: false` → platform ve bütün bağlantıları otomatik gizlenir.
- `sortOrder`: küçük olan önce görünür.
- `logo`: kullanım izni kayıtlı bir logo dosyası yoksa `null` bırakın; ad düz yazıyla gösterilir.
- Restoranın **kendi sipariş sitesi** için de bir platform kaydı açılır: `"kind": "own"`, `name` olarak "Restoranın kendi sitesi"
  ya da marka adı, `allowedDomains` olarak o sitenin alan adı.

## Restoran bağlantısı eklemek

`links.json` içine bir kayıt ekleyin. `restaurantId`, katalogdaki işletme kimliğidir (ör. `bnd-liman-avm-mado`).

```json
{ "restaurantId": "bnd-liman-avm-mado", "platformId": "migros-yemek",
  "restaurantUrl": "https://www.migros.com.tr/yemek/mado-bandirma-17-eylul-mah-st-337c4", "deepLink": null,
  "branchVerified": true, "isActive": true, "lastVerifiedAt": "2026-12-26",
  "verificationStatus": "verified", "note": "Sayfa açıldı: Bandırma / 17 Eylül Mah." }
```

`verificationStatus` ne anlama gelir, kullanıcı ne görür:

| Durum | Ne zaman | Kullanıcıya |
|---|---|---|
| `verified` + `branchVerified: true` | Sayfayı açıp **doğru şube** olduğunu gördünüz | Doğrudan restoran sayfası |
| `listed` | Restoran platformda var ama şube sayfasının adresi bulunamadı | "Platformda ara" (platformun ana sayfası açılır) |
| `needs_review` | Adres var ama şube kesin değil | "Platformda ara" (restoran adresi açılmaz) |
| `broken` | Adres artık çalışmıyor | Gösterilmez |
| `unverified` | Hiç kontrol edilmedi | Gösterilmez |

- Aynı `restaurantId` + `platformId` ikinci kez yazılamaz (doğrulama hata verir; arayüz ikincisini yok sayar).
- Emin olmadığınız şubeyi `verified` yapmayın. Aynı adlı başka şehir/şube sayfası eklemeyin.
- `deepLink`: yalnız platformun resmî olarak belgelediği uygulama bağlantısı varsa yazın; yoksa `null`. Şu an hiçbirinde yok:
  platformların https adresleri, uygulama yüklüyse telefonda uygulamayı açabilir (platforma bağlıdır, buradan doğrulanamadı).
- Bağlantıyı kaldırmak için silmek yerine `"isActive": false` yapın.

## Bağlantıları denetlemek

```
npm run teslimat:kontrol            # yalnız veri bütünlüğü (internet gerekmez)
npm run teslimat:kontrol -- --ag    # her bağlantıya tek istek atar
```

Rapor: `data-review/teslimat/RAPOR.md` ve `rapor.json`. Betik hiçbir kaydı değiştirmez ya da silmez.

- **bozuk**: sayfa 404/410 döndü → adresi düzeltin ya da durumu `broken` yapın.
- **doğrulanamadı**: platform otomatik isteği engelledi ya da geçici sorun var. Bozuk **değildir**; tarayıcıdan elle bakın.
- **alan dışı yönlendirme**: adres izinli alan adının dışına yönleniyor → kaydı gözden geçirin.
- Betik bağlantı başına tek istek atar, istekler arasında 2 saniye bekler, sayfa içeriğini saklamaz ve erişim engelini aşmaz.

## Canlıda yönetim (Supabase) — 26.12.2026'dan itibaren asıl kaynak

Uygulama platformları ve bağlantıları artık canlı Supabase'teki `delivery_platforms` ve `restaurant_delivery_links`
tablolarından okur (ayrıntı: `docs/M49_1_SUPABASE.md`). Yerel dosyalar yedek kaynaktır.

- **Düzenleme:** Supabase panelinde Table Editor ya da SQL Editor. Alan adları yukarıdakilerin alt çizgili hâlidir
  (`is_active`, `branch_verified`, `verification_status`, `restaurant_url`, `last_verified_at`, `sort_order`, `allowed_domains`).
- **Restoran kimliği:** `restaurant_id`, `branches.id` değeridir. Şubeyi koduyla bulmak için:
  `select id from public.branches where slug = 'bnd-liman-avm-mado';`
- **Yeni bağlantı örneği:**
  `insert into public.restaurant_delivery_links (restaurant_id, platform_id, restaurant_url, branch_verified, verification_status, last_verified_at)
   select id, 'migros-yemek', 'https://www.migros.com.tr/yemek/…', true, 'verified', current_date from public.branches where slug = 'bnd-…';`
- **Pasifleştirme:** `update public.restaurant_delivery_links set is_active = false where …;` (silmeyin). Platformu kapatmak için
  `update public.delivery_platforms set is_active = false where id = '…';` — bütün bağlantıları da gizlenir.
- Değişiklik uygulamaya en geç 5 dakikada yansır (sunucu yeniden başlatılırsa hemen).
- Veritabanı, platformun izinli alan adında olmayan ya da https olmayan adresi ve mükerrer eşleşmeyi kabul etmez.
- **Yerel dosyaları eş tutun:** canlıda kalıcı bir değişiklik yaptıysanız aynı değişikliği `src/data/delivery/*.json` içinde de
  yapın (yeni kurulumlar internet yokken bu dosyaları kullanır). Dosyalardan SQL üretmek için: `node scripts/delivery-to-sql.mjs`
  → `supabase/seed/delivery-links.sql` (var olan satırları değiştirmez; yalnız eksikleri ekler).
- **Geri alma:** `supabase/fixes/m49_1_geri_al.sql`.
