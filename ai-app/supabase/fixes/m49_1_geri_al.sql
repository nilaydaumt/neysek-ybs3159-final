-- M49.1 GERİ ALMA · delivery_platforms ve restaurant_delivery_links tablolarını kaldırır.
-- Yalnız bu iki tabloyu ve onlara ait tetikleyici işlevini siler; başka hiçbir tabloya, satıra ya da kurala dokunmaz.
-- Uygulama bu tablolar yokken yerel veri dosyalarına (src/data/delivery/*.json) döner; işlev kaybı olmaz.
-- Çalıştırmadan önce içeriği saklamak isterseniz: select * from public.delivery_platforms; select * from public.restaurant_delivery_links;
begin;
drop table if exists public.restaurant_delivery_links;
drop table if exists public.delivery_platforms;
drop function if exists private.delivery_link_domain_check();
commit;
