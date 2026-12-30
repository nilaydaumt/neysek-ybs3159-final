-- M44 · Komagene (Haydar Çavuş) çalışma saati — CANLIYA ONAYSIZ UYGULANMAZ.
-- Kaynak: Migros Yemek şube sayfası "Çalışma Saatleri" bölümü (25.12.2026): Pazartesi–Pazar 09:00–02:00.
--   https://www.migros.com.tr/yemek/komagene-etsiz-cig-kofte-bandirma-haydar-cavus-mah-st-22c86
-- Yalnız saat alanı hâlâ boşsa yazar; başka hiçbir satıra, fiyata ya da menüye dokunmaz.
update public.branches b
   set opening_hours = 'Her gün 09:00–02:00 (platform)'
  from public.restaurants r
 where r.id = b.restaurant_id
   and r.slug = 'bnd-komagene-haydar-cavus'
   and b.opening_hours is null;

-- Denetim (salt okunur): select r.slug, b.opening_hours from public.branches b join public.restaurants r on r.id = b.restaurant_id where r.slug = 'bnd-komagene-haydar-cavus';
