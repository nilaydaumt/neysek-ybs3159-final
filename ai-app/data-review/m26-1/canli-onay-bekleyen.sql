-- NEYSEK — M26.1 · Canlı Supabase için hazırlanan SQL
-- DURUM: UYGULANMADI — kullanıcı onayı bekliyor. (Canlı veritabanına bu aşamada hiçbir şey yazılmadı.)
--
-- ÖNEMLİ: M26.1 fiyat güncellemeleri için canlı veritabanında DEĞİŞİKLİK GEREKMEZ.
--   Güncellenen ve yeni eklenen bütün ürünler (Albatros, Burger King, Arby's, Popeyes, Mado, Komagene, Neya, Snack & Rice;
--   tahmini kalan Baydöner, Pasaport Pizza, Terra Pizza) canlı veritabanında YOKTUR: bunlar sunucunun yerel katmanından
--   (server/data/estimated-menus.json) okunur. Canlı veritabanındaki 279 ürün satırı ve 279 fiyat kaydı (Palas Kahve, Callia
--   Coffee) M26'da resmî menülerle karşılaştırıldı; fark yok, dokunulmadı.
--
-- Aşağıdaki tek değişiklik İSTEĞE BAĞLIDIR ve fiyatla ilgili değildir: Komagene (Haydar Çavuş) şubesinin kapı numarası.
--   NEYSEK kaydı : "İsmet İnönü Caddesi 15"  (OpenStreetMap kaydından)
--   Resmî site   : komagene.com.tr şube listesi → "BANDIRMA ÇARŞI · Haydar Çavuş Mah. İsmet İnönü Cad. 27" (14.12.2026)
--   Mahalle ve cadde aynı, yalnız kapı numarası farklı. İki kaynaktan hangisinin doğru olduğu yerinde görülmeden kesinleşmez;
--   bu yüzden yerel dosya (server/data/verified-bandirma.json) da DEĞİŞTİRİLMEDİ. Onaylarsanız ikisi birlikte güncellenir.
--   Ne YAPMAZ: ürün, fiyat, koordinat, kullanıcı verisi, RLS ya da şema değiştirmez; hiçbir satırı silmez.

begin;

-- 0) Ön kontrol (beklenen: 1 satır, adres 'İsmet İnönü Caddesi 15')
select slug, name, address, neighbourhood from public.branches where slug = 'bnd-komagene-haydar-cavus';

-- 1) Yalnız kapı numarası (eski değer de koşulda: beklenmeyen bir kayıt değişmez)
update public.branches
   set address = 'İsmet İnönü Caddesi 27'
 where slug = 'bnd-komagene-haydar-cavus'
   and address = 'İsmet İnönü Caddesi 15';

-- 2) Son kontrol (beklenen: 1 satır, adres 'İsmet İnönü Caddesi 27'; ürün ve fiyat sayıları değişmedi)
select slug, address from public.branches where slug = 'bnd-komagene-haydar-cavus';
select (select count(*) from public.dishes) as urun, (select count(*) from public.dish_prices) as fiyat_kaydi;

commit;

-- GERİ ALMA:
-- update public.branches set address = 'İsmet İnönü Caddesi 15' where slug = 'bnd-komagene-haydar-cavus' and address = 'İsmet İnönü Caddesi 27';
