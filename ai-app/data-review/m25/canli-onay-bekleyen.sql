-- NEYSEK — M25 (7.3.3) · İki doğrulanmış ürünü canlı katalogda PASİFLEŞTİR (geri alınabilir)
-- DURUM: UYGULANDI — 14 Aralık 2026, kullanıcı onayıyla (NEYSEK projesi). Sonuç: 2 ürün is_available = false; ürün satırı 279 ve fiyat
--        kaydı 279 aynı; mevcut ürün 279 → 277; diğer 277 ürünün ve bütün fiyat kayıtlarının parmak izi değişmedi.
--        Uygulama, aşağıdaki güncellemeye ek olarak ürün kimliği (id) ve "tam 2 satır" korumasıyla çalıştırıldı.
--        Önceki durum yedeği: data-review/m25/canli-yedek-oncesi.json · sonuç: data-review/m25/canli-sonuc.json
--        Önce yerel, geçici Postgres kümesinde sınanmıştı. (Dosya adı geçmiş kayıt için korunmuştur.)
--
-- Kapsam:     Matea (Callia Coffee) ve Compana (Palas Kahve). Diğer iki M25 ürünü (Arby's › Fırsat Menü, Komagene › Bi' Çift
--             Tatlı Menü) canlı veritabanında YOKTUR (yerel tahmini/örnek katman); onlar için SQL gerekmez.
-- Ne yapar:   dishes.is_available true → false (iki satır). Sunucu yalnız is_available = true ürünleri okur.
-- Ne YAPMAZ:  hiçbir satırı silmez; dish_prices (fiyat geçmişi), image_mappings, menü kaynağı ve kategori satırları yerinde kalır;
--             ürünün status değeri ('published') değişmez; RLS, fonksiyon veya şema değiştirmez; kullanıcı harcama / plan /
--             favori kayıtlarına dokunmaz (bunlar dish_ref metni tutar, FK yok).
-- Not:        Bu SQL uygulanmasa da uygulama bu ürünleri GÖSTERMEZ: sunucu ve sunum katmanı server/src/catalogArchive.ts
--             (ARCHIVED_ITEMS) ile süzer; canlı veri yeniden okunduğunda da süzme geçerlidir. SQL, veritabanını bu kararla
--             tutarlı hâle getirmek içindir (ör. yönetim panelinde "pasif" görünmesi).

begin;

-- 0) Ön kontrol (beklenen: 2 satır; ikisi de is_available = true, status = 'published')
select d.slug, d.name, b.slug as sube, d.is_available, d.status,
       (select count(*) from public.dish_prices p where p.dish_id = d.id) as fiyat_kaydi
from public.dishes d join public.branches b on b.id = d.branch_id
where d.slug in ('bnd-callia-coffee__matcha-mate-matea', 'bnd-palas-kahve__espresso-baz-compana');

-- 1) Pasifleştir (kimlik + şube + ad birlikte denetlenir; aynı adlı başka ürün etkilenmez)
update public.dishes d
   set is_available = false
  from public.branches b
 where b.id = d.branch_id
   and d.is_available
   and ((d.slug = 'bnd-callia-coffee__matcha-mate-matea' and b.slug = 'bnd-callia-coffee' and d.name = 'Matea')
     or (d.slug = 'bnd-palas-kahve__espresso-baz-compana' and b.slug = 'bnd-palas-kahve' and d.name = 'Compana'));

-- 2) Son kontrol (beklenen: iki ürün is_available = false; fiyat_kaydi sayıları 0. adımdakiyle aynı)
select d.slug, d.is_available, d.status,
       (select count(*) from public.dish_prices p where p.dish_id = d.id) as fiyat_kaydi
from public.dishes d
where d.slug in ('bnd-callia-coffee__matcha-mate-matea', 'bnd-palas-kahve__espresso-baz-compana');
select count(*) as pasif_urun from public.dishes where not is_available;

commit;   -- sonuçlar beklenenden farklıysa commit yerine: rollback;


-- ─────────────────────────── GERİ ALMA (gerekirse) ───────────────────────────
-- begin;
-- update public.dishes set is_available = true
--  where slug in ('bnd-callia-coffee__matcha-mate-matea', 'bnd-palas-kahve__espresso-baz-compana') and not is_available;
-- commit;
-- + server/src/catalogArchive.ts içindeki ARCHIVED_ITEMS listesinden ilgili kayıtları çıkarın.
