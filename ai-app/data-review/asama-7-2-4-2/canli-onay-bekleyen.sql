-- NEYSEK — Aşama 7.2.4.2 · Kent Lokantası'nı canlı katalogda ARŞİVLE (geri alınabilir)
-- DURUM: UYGULANDI — 8 Aralık 2026, kullanıcı onayıyla (NEYSEK projesi). Sonuç: 2 şube + marka 'archived';
--        yayımlı şube 22 → 20, anon görünen şube/marka/ürün 20/20/277; satır sayıları ve diğer şube/marka parmak izleri değişmedi.
-- (Dosya adı geçmiş kayıt için korunmuştur.)
--
-- Ne yapar:   branches.status 'published' → 'archived' (iki Kent şubesi); başka yayımlanmış şubesi kalmazsa
--             restaurants.status 'published' → 'archived'.
-- Ne YAPMAZ:  hiçbir satırı silmez (değerlendirmeler, doğrulama kayıtları, menü/ürün satırları yerinde kalır);
--             RLS politikası, fonksiyon veya şema değiştirmez; kullanıcı harcama/plan kayıtlarına dokunmaz
--             (bunlar venue_ref metni tutar, FK yok).
-- Etki:       private.branch_is_public yalnız 'published' şubeleri herkese açar → arşivlenen şubeler anon /
--             authenticated okumalarda görünmez. Sunucu ayrıca server/src/catalogArchive.ts ile süzer
--             (canlı SQL uygulanmasa da uygulama Kent'i göstermez).

begin;

-- 0) Ön kontrol (beklenen: 2 satır, ikisi de 'published')
select b.slug, b.status, r.slug as restaurant, r.status as restaurant_status
from public.branches b join public.restaurants r on r.id = b.restaurant_id
where b.slug in ('bnd-kent-lokantasi-kurtulus', 'bnd-kent-lokantasi-hal');

-- 1) Şubeleri arşivle
update public.branches
   set status = 'archived'
 where slug in ('bnd-kent-lokantasi-kurtulus', 'bnd-kent-lokantasi-hal')
   and status = 'published';

-- 2) Markayı yalnız başka yayımlanmış şubesi kalmadıysa arşivle
update public.restaurants r
   set status = 'archived'
 where r.slug = 'kent-lokantasi'
   and r.status = 'published'
   and not exists (select 1 from public.branches b where b.restaurant_id = r.id and b.status = 'published');

-- 3) Son kontrol (beklenen: iki şube ve marka 'archived'; yayımlanmış şube sayısı 20)
select b.slug, b.status, r.status as restaurant_status
from public.branches b join public.restaurants r on r.id = b.restaurant_id
where r.slug = 'kent-lokantasi';
select count(*) as yayimlanmis_sube from public.branches where status = 'published';

commit;   -- sonuçlar beklenenden farklıysa commit yerine: rollback;


-- ─────────────────────────── GERİ ALMA (gerekirse) ───────────────────────────
-- postgres rolüyle çalıştırılır; publish_guard yalnız anon/authenticated isteklerini denetler.
-- Doğrulama kayıtları silinmediği için yeniden yayın koşulları da sağlanmış olur.
--
-- begin;
-- update public.restaurants set status = 'published' where slug = 'kent-lokantasi' and status = 'archived';
-- update public.branches    set status = 'published'
--  where slug in ('bnd-kent-lokantasi-kurtulus', 'bnd-kent-lokantasi-hal') and status = 'archived';
-- commit;
-- + server/src/catalogArchive.ts içindeki ARCHIVED_VENUES listesinden iki kaydı çıkarın.
