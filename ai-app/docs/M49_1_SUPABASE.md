# M49.1 · Canlı Supabase entegrasyonu ve teslimat sisteminin tamamlanması (26.12.2026)

Yalnız **NEYSEK** projesinde çalışıldı; proje kimliği bu belgeden çıkarılmıştır. Hesaptaki diğer projelere dokunulmadı.

## 1. Önce inceleme, yedek ve geri alma planı

Canlı veritabanı önce yalnız okunarak incelendi:

| | Önce | Sonra |
|---|---|---|
| `public` şemasındaki tablo | 23 | 25 (+2 yeni) |
| RLS kuralı | 66 | 74 (+8 yeni) |
| restaurants / branches | 21 / 22 | 21 / 22 |
| dishes / dish_prices | 279 / 279 | 279 / 279 |
| profiles / day_plans / expenses / meal_plan_items / ratings | 2 / 3 / 0 / 0 / 1 | aynı |
| Kullanıcı hesabı | 2 | 2 |
| Mevcut veri parmak izi (şubeler, restoranlar, profiller, harcamalar) | `20c31169…c45439` | `20c31169…c45439` (**değişmedi**) |

- Gereken yardımcılar canlıda hazırdı: `public.is_admin()`, `public.set_updated_at()`, `private.audit_row()`; 22 şubenin `slug` değeri
  uygulamadaki restoran kimlikleriyle birebir aynı.
- **Yedek:** değişiklik yalnız yeni nesne ekler; var olan hiçbir tablo, satır ya da kural değiştirilmedi. Bu yüzden yedeklenecek
  mevcut veri yok; yukarıdaki sayılar ve parmak izi "önce" durumunun kaydıdır.
- **Geri alma:** `supabase/fixes/m49_1_geri_al.sql` iki tabloyu ve tetikleyici işlevini siler; başka hiçbir şeye dokunmaz. Yerel boş
  veritabanında denendi (tablolar gitti, şubeler yerinde). Tablolar yokken uygulama kendiliğinden yerel dosyalara döner.

## 2. Kurulan yapı

`supabase/migrations/20261226001600_delivery_links.sql` (tek işlemde uygulandı):

- `delivery_platforms` — id, name, kind, logo_key, brand_color, web_url, app_links, allowed_domains, is_active, sort_order.
- `restaurant_delivery_links` — restaurant_id (→ `branches.id`), platform_id, restaurant_url, deep_link, branch_verified, is_active,
  last_verified_at, verification_status, note. Birincil anahtar (restaurant_id, platform_id): aynı eşleşme iki kez oluşturulamaz.
- Adresler https olmak zorunda; restoran adresinin alan adı platformun izinli alan adlarında değilse kayıt reddedilir.
- **RLS açık.** Ziyaretçi ve giriş yapmış kullanıcı yalnız aktif platformları ve aktif, "broken/unverified" olmayan bağlantıları
  okur. Ekleme, güncelleme, silme yalnız yöneticiye (`app_metadata.roles` içinde `admin`) açıktır. Değişiklikler mevcut işlem
  geçmişine (`admin_audit_log`) yazılır.

Veri aktarımı (`supabase/seed/delivery-links.sql`): 5 platform, 18 bağlantı. Canlıdaki içerik yerel dosyalarla aynı
(bağlantı parmak izi her iki tarafta `a1d5cb00…ac032`). Aktarım "on conflict do nothing" kullanır: yeniden çalıştırılırsa
panelden değiştirilen ya da pasifleştirilen hiçbir kaydı geri getirmez.

## 3. Uygulama veriyi nasıl okuyor

```
telefon/tarayıcı ──/api/delivery──▶ NEYSEK sunucusu ──(publishable anahtar, RLS)──▶ Supabase
```

- İstemcide Supabase adresi ya da anahtarı **yoktur**; veri yalnız NEYSEK sunucusundan gelir (`server/src/delivery.ts`).
  Sunucu ziyaretçi anahtarıyla okur; gizli anahtar bu iş için hiç kullanılmaz.
- Sunucu 5 dakika bellekte tutar. Panelden yapılan değişiklik en geç 5 dakikada (sunucu yeniden başlatılırsa hemen) yansır.
- **Kesinti:** Supabase'e ulaşılamazsa sunucu son başarılı yanıtı kullanır (bellek; yeniden başlatıldıysa `server/.cache/delivery.json`).
  Telefon sunucuya da ulaşamazsa cihazda sakladığı son başarılı yanıtı kullanır (`neysek.teslimat.v1`).
- **Yerel dosyalar yedek kaynaktır** (`src/data/delivery/*.json`): yalnız hiç başarılı canlı okuma yoksa kullanılır. Bir kez canlı veri
  alınmış cihazda/sunucuda yerel dosya canlı verinin üzerine yazmaz → pasifleştirilen bağlantı geri gelmez.
  Sınır: hiç canlı veri almamış yeni bir kurulum, internet yokken yerel dosyayı kullanır; bu yüzden kalıcı olarak kaldırılan
  bir bağlantı sonraki sürümde `links.json` içinde de `isActive: false` yapılmalıdır.
- Sunum derlemesi sunucusuz olduğu için yerel dosyaları kullanır.

## 4. Canlıda yapılan denemeler (kalıcı kayıt bırakmadan)

Yetki ve pasifleştirme denemeleri, sonunda bilerek hata verip **tamamen geri alınan** tek bir blokta çalıştırıldı; ardından
tablo içeriğinin değişmediği doğrulandı (bağlantı parmak izi aynı, deneme kaydı yok, işlem geçmişinde kayıt yok).

| Deneme | Sonuç |
|---|---|
| Ziyaretçi okuma | 4 aktif platform, 16 bağlantı görür (pasif Getir ve iki bozuk kayıt görünmez) |
| Ziyaretçi ekleme / güncelleme | reddedildi |
| Giriş yapmış sıradan kullanıcı ekleme | reddedildi; güncelleme 0 satır, silme 0 satır |
| Yönetici | 18 kaydın hepsini görür; günceller (3 satır) |
| İzinli olmayan alan adına adres | reddedildi |
| Yönetici 3 bağlantıyı pasifleştirince ziyaretçinin gördüğü | 16 → 13 |
| Bir platform pasifleştirilince ziyaretçinin gördüğü | 3 platform, 6 bağlantı (platformun bütün bağlantıları gizlenir) |

Uygulama tarafı (sahte sunucu yanıtlarıyla, `e2e/m49.spec.ts` ve `server/tests/delivery.test.ts`): veri okuma, yeni platformun kod
değişmeden görünmesi, adres güncellemesi, pasifleştirme, kesintide son başarılı veri, ilk açılışta internetsiz yerel dosya,
izinsiz adresin açılmaması.

**Yapılamayan:** gerçek NEYSEK sunucusunun canlı Supabase'ten okuması buradan çalıştırılamadı (sunucu ve `server/.env` senin
bilgisayarında). Sunucuyu yeniden başlattıktan sonra tarayıcıda `http://127.0.0.1:8787/api/delivery` adresinde
`"source":"supabase"` görünmeli; `"source":"local"` görünürse sunucu tabloya ulaşamıyor demektir.

## 5. Yeniden araştırma sonuçları

- **GetirYemek:** iki Getir adresi tarayıcıda açıldı; ikisi de Uber Eats Trendyol Go'nun genel restoran listesine yönlendi. Getir'in
  yemek işi Uber'e devredildi ve ayrı web restoran sayfası kalmadı. İki bağlantı "broken" + pasif, platform pasif yapıldı.
- **Green Cafe / Yemeksepeti:** sayfa tarayıcıda açıldı ("Green Cafe Bandırma", Saatçiler Cd No:11). Doğrulandı.
- **Burger King / Yemeksepeti:** eski Bandırma adresi `…/restaurant/hofg/burger-king-hofg` sayfasına yönleniyor ama sayfa içeriği
  açılamadı (erişim engeli; aşılmadı). Şube görülmediği için doğrudan sunulmuyor.
- **Trendyol Yemek:** güncel adı "Uber Eats Trendyol Go". Bandırma'da işletmelerimizden hiçbirinin sayfası bulunamadı.
- **Dokuz bağlantısız işletme:** Bursa Kebap Evi ve Tavada Tavuk adlarıyla Yemeksepeti'nin Bandırma bölge sayfasında işletme
  listeleniyor; şube sayfası bulunamadığı için "Platformda ara" olarak eklendi. Terra Pizza (Migros'taki şube Haydar Çavuş Mah.),
  Mantı Keyfi, Kumpir Box, Tatlıses, Palas Kahve, Callia Coffee ve Albatros Cafe için hiçbir platformda kayıt bulunamadı.

| Durum | Sayı |
|---|---|
| Doğrulanmış şube bağlantısı olan işletme | **10 / 20** (10 bağlantı) |
| Yalnız "Platformda ara" kaydı olan işletme | 3 (Kurtuluş Pide, Bursa Kebap Evi, Tavada Tavuk) |
| Hiç kaydı olmayan işletme | 7 → platformların genel sayfaları sunuluyor |

## 6. Bağlantı yokken ne oluyor

Doğrudan bağlantısı olmayan restoranda aktif platformların **genel sayfaları** listelenir, etiketi "Genel sayfa"dır, düğme
"… sayfasını aç" der ("ile devam et" yalnız doğrulanmış şube sayfasında kullanılır) ve altında "Bu restoranın sipariş sayfası
doğrulanmadı … orada olmayabilir." notu vardır. "Restoran adını kopyala" ve "Sipariş listesini kopyala" her zaman bulunur.
