-- M49.1 · delivery_platforms / restaurant_delivery_links: yetki ve bütünlük denemeleri (YALNIZ yerel boş küme)
\set ON_ERROR_STOP 1
do $$
declare b uuid; n int;
begin
  insert into public.restaurants (name, slug, status) values ('Deneme', 'm49-deneme', 'published') returning id into b;
  insert into public.branches (restaurant_id, name, category, slug, lat, lon, status)
    values (b, 'Deneme Şube', 'restaurant', 'm49-deneme-sube', 40.35, 27.97, 'published') returning id into b;
  insert into public.delivery_platforms (id, name, web_url, allowed_domains, sort_order) values
    ('ornek-platform', 'Örnek Platform', 'https://ornek.invalid/', '{ornek.invalid}', 10),
    ('pasif-platform', 'Pasif', 'https://pasif.invalid/', '{pasif.invalid}', 20);
  update public.delivery_platforms set is_active = false where id = 'pasif-platform';
  insert into public.restaurant_delivery_links (restaurant_id, platform_id, restaurant_url, branch_verified, verification_status)
    values (b, 'ornek-platform', 'https://www.ornek.invalid/r/1', true, 'verified'),
           (b, 'pasif-platform', 'https://pasif.invalid/r/1', true, 'verified');
  -- mükerrer eşleşme reddedilir
  begin
    insert into public.restaurant_delivery_links (restaurant_id, platform_id) values (b, 'ornek-platform');
    raise exception 'mükerrer eşleşme kabul edildi';
  exception when unique_violation then null; end;
  -- izinli olmayan alan adı reddedilir
  begin
    update public.restaurant_delivery_links set restaurant_url = 'https://kotu.invalid/x' where platform_id = 'ornek-platform';
    raise exception 'izinsiz alan adı kabul edildi';
  exception when check_violation then null; end;
  -- ziyaretçi: yalnız aktif platform ve onun bağlantısı görünür; yazamaz
  set local role anon;
  select count(*) into n from public.delivery_platforms; if n <> 1 then raise exception 'anon % platform görüyor', n; end if;
  select count(*) into n from public.restaurant_delivery_links; if n <> 1 then raise exception 'anon % bağlantı görüyor', n; end if;
  begin insert into public.delivery_platforms (id, name) values ('x', 'x'); raise exception 'anon yazabildi'; exception when insufficient_privilege then null; end;
  reset role;
  -- sıradan kullanıcı yazamaz
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","app_metadata":{}}', true);
  begin insert into public.delivery_platforms (id, name) values ('y', 'y'); raise exception 'sıradan kullanıcı yazabildi'; exception when insufficient_privilege then null; end;
  update public.restaurant_delivery_links set is_active = false; get diagnostics n = row_count;
  if n <> 0 then raise exception 'sıradan kullanıcı % bağlantı güncelledi', n; end if;
  -- yönetici yazabilir ve pasifleri de görür
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a9","app_metadata":{"roles":["admin"]}}', true);
  select count(*) into n from public.delivery_platforms; if n <> 2 then raise exception 'yönetici % platform görüyor', n; end if;
  update public.restaurant_delivery_links set verification_status = 'broken' where platform_id = 'ornek-platform'; get diagnostics n = row_count;
  if n <> 1 then raise exception 'yönetici güncelleyemedi (%)', n; end if;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  select count(*) into n from public.restaurant_delivery_links; if n <> 0 then raise exception 'bozuk bağlantı ziyaretçiye görünüyor (%)', n; end if;
  reset role;
  delete from public.restaurants where slug = 'm49-deneme';
  delete from public.delivery_platforms where id in ('ornek-platform', 'pasif-platform');
  raise notice 'M49 teslimat bağlantıları: yerel yetki denemeleri geçti';
end $$;
