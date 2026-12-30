-- YALNIZ YEREL DOĞRULAMA: migration'ları boş bir yerel Postgres'te sınar (canlı Supabase'e dokunmaz).
-- Kullanım: scripts/verify-migrations.sh  · Tüm kimlikler ve adlar SENTETİK test değeridir (gerçek veri değil).
\set ON_ERROR_STOP on
set client_min_messages = notice;

create function pg_temp.as_user(role text, claims jsonb) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', claims::text, false);
  execute format('set role %I', role);
end $$;
create function pg_temp.expect_fail(sql text, what text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    raise notice 'OK  (reddedildi) %', what;
    return;
  end;
  raise exception 'HATA: reddedilmesi gerekirdi → %', what;
end $$;
create function pg_temp.expect_count(sql text, n int, what text) returns void language plpgsql as $$
declare c int;
begin
  execute 'select count(*) from (' || sql || ') q' into c;
  if c <> n then raise exception 'HATA: % → beklenen %, gelen %', what, n, c; end if;
  raise notice 'OK  % (%)', what, c;
end $$;
create function pg_temp.expect_rows(sql text, n int, what text) returns void language plpgsql as $$
declare c int;
begin
  execute sql;
  get diagnostics c = row_count;
  if c <> n then raise exception 'HATA: % → etkilenen satır beklenen %, gelen %', what, n, c; end if;
  raise notice 'OK  % (% satır)', what, c;
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users values ('00000000-0000-0000-0000-00000000000a', 'a@test.invalid'),
                              ('00000000-0000-0000-0000-00000000000b', 'b@test.invalid'),
                              ('00000000-0000-0000-0000-0000000000ed', 'ed@test.invalid');

-- Editör: katalog kaydı oluşturur (app_metadata.roles)
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000000ed","app_metadata":{"roles":["editor"]}}');
insert into public.restaurants (id, name, slug, status) values
  ('10000000-0000-0000-0000-000000000001', 'Test Lokantası', 'test-lokantasi', 'published'),
  ('10000000-0000-0000-0000-000000000002', 'Taslak Lokanta', 'taslak-lokanta', 'draft');
insert into public.branches (id, restaurant_id, name, category, osm_type, osm_id, lat, lon, status) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Test Şube', 'restaurant', 'node', 1, 40.35, 27.97, 'draft'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Taslak Şube', 'cafe', null, null, 40.35, 27.97, 'draft');
-- Aşama 6.3: şube ancak doğrulanmış kayıt ve kaynakla yayınlanabilir (014 · publish_guard)
insert into public.branch_verifications (branch_id, status, basis, checked_at) values
  ('20000000-0000-0000-0000-000000000001', 'verified', 'official_site', current_date),
  ('20000000-0000-0000-0000-000000000002', 'verified', 'official_site', current_date);
insert into public.verification_sources (branch_id, kind, url, title, accessed_at) values
  ('20000000-0000-0000-0000-000000000001', 'official_site', 'https://example.invalid/', 'Test kaynağı', current_date),
  ('20000000-0000-0000-0000-000000000002', 'official_site', 'https://example.invalid/', 'Test kaynağı', current_date);
update public.branches set status = 'published' where id in ('20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002');
insert into public.menu_sources (id, branch_id, kind, url, verified_at) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'team', 'https://example.invalid/menu', now() - interval '1 day');
insert into public.dishes (id, branch_id, source_id, name, status) values
  ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Test pilav', 'published'),
  ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Taslak yemek', 'draft');
insert into public.dish_prices (dish_id, source_id, price_kurus, observed_at) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 8000, now() - interval '10 days'),
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 9000, now() - interval '1 day');
insert into public.image_mappings (dish_id, kind, library_key) values ('40000000-0000-0000-0000-000000000001', 'library', 'pilavci-usta__tavuklu-pilav');
select pg_temp.expect_count('select 1 where (select is_representative from public.image_mappings limit 1)', 1, 'kütüphane görseli temsili olarak işaretli');

-- Veri doğrulama kuralları
select pg_temp.expect_fail($$insert into public.dish_prices (dish_id, source_id, price_kurus, observed_at) values ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',0,now())$$, 'sıfır fiyat');
select pg_temp.expect_fail($$insert into public.dish_prices (dish_id, source_id, price_kurus, observed_at) values ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',10000001,now())$$, '100.000 ₺ üstü fiyat');
select pg_temp.expect_fail($$insert into public.dish_prices (dish_id, source_id, price_kurus, currency, observed_at) values ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',100,'USD',now())$$, 'TRY dışı para birimi');
select pg_temp.expect_fail($$insert into public.dish_prices (dish_id, source_id, price_kurus, observed_at) values ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',100,now() + interval '2 days')$$, 'gelecek tarihli fiyat gözlemi');
select pg_temp.expect_fail($$update public.menu_sources set verified_at = now() + interval '1 day'$$, 'gelecek tarihli doğrulama');
select pg_temp.expect_fail($$insert into public.dishes (branch_id, source_id, name, allergens, allergen_status) values ('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','X',array['milk'],'unknown')$$, '"bilinmiyor" iken alerjen listesi');
select pg_temp.expect_fail($$insert into public.dishes (branch_id, source_id, name, allergen_status) values ('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','X','listed')$$, '"listed" iken boş alerjen listesi');
select pg_temp.expect_fail($$insert into public.dishes (branch_id, source_id, name, allergens, allergen_status) values ('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','X',array['guvenli'],'listed')$$, 'tanımsız alerjen anahtarı');
select pg_temp.expect_fail($$insert into public.restaurants (name, slug, website) values ('X','x','http://duz-http.invalid')$$, 'https olmayan web adresi');
select pg_temp.expect_fail($$insert into public.image_mappings (dish_id, kind, photo_url) values ('40000000-0000-0000-0000-000000000002','licensed_photo','https://example.invalid/a.jpg')$$, 'izni belgelenmemiş fotoğraf');
select pg_temp.expect_fail($$insert into public.branches (restaurant_id, name, category, lat, lon) values ('10000000-0000-0000-0000-000000000001','X','restaurant',95,0)$$, 'geçersiz enlem');
reset role;

-- Ziyaretçi (anon): yalnız yayındaki kayıtlar, yazma yok
select pg_temp.as_user('anon', '{}');
select pg_temp.expect_count('select * from public.restaurants', 1, 'anon yalnız yayındaki restoranı görür');
select pg_temp.expect_count('select * from public.branches', 1, 'anon taslak restorana bağlı şubeyi görmez');
select pg_temp.expect_count('select * from public.dishes', 1, 'anon taslak yemeği görmez');
select pg_temp.expect_count('select * from public.current_dish_prices where price_kurus = 9000', 1, 'güncel fiyat = en son gözlem');
select pg_temp.expect_fail($$insert into public.restaurants (name, slug) values ('Sızma','sizma')$$, 'anon katalog yazamaz');
select pg_temp.expect_fail($$insert into public.reviews (branch_id, body) values ('20000000-0000-0000-0000-000000000001','anon yorum denemesi')$$, 'anon yorum yazamaz');
reset role;

-- Sıradan kullanıcı user_metadata ile editör olamaz
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-00000000000a","user_metadata":{"roles":["editor"]}}');
select pg_temp.expect_fail($$insert into public.restaurants (name, slug) values ('Sahte editör','sahte-editor')$$, 'user_metadata rolü yetki vermez');
select pg_temp.expect_count('select * from public.restaurants', 1, 'kullanıcı taslak restoranı görmez');

-- Yorum: sahibi yazar, durum zorla "pending" olur
insert into public.reviews (branch_id, body, status, user_id) values
  ('20000000-0000-0000-0000-000000000001', 'Porsiyon güzeldi, servis hızlıydı.', 'approved', '00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_count($$select * from public.reviews where status = 'pending' and user_id = '00000000-0000-0000-0000-00000000000a'$$, 1, 'yorum kendi adına ve "pending" kaydedildi');
select pg_temp.expect_fail($$insert into public.reviews (branch_id, body) values ('20000000-0000-0000-0000-000000000001','kısa')$$, 'çok kısa yorum');
insert into public.ratings (branch_id, overall) values ('20000000-0000-0000-0000-000000000001', 4);
insert into public.favorites (branch_id) values ('20000000-0000-0000-0000-000000000001');
select pg_temp.expect_fail($$insert into public.favorites (user_id, branch_id) values ('00000000-0000-0000-0000-00000000000b','20000000-0000-0000-0000-000000000001')$$, 'başkası adına favori');
select pg_temp.expect_fail($$insert into public.ratings (branch_id, overall) values ('20000000-0000-0000-0000-000000000001', 6)$$, '5 üstü puan');
select pg_temp.expect_fail($$insert into public.branch_rating_stats (branch_id, rating_count) values ('20000000-0000-0000-0000-000000000002', 99)$$, 'puan özeti elle yazılamaz');
reset role;

-- Başka kullanıcı: A'nın bekleyen yorumunu, puanını ve favorisini göremez
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-00000000000b"}');
select pg_temp.expect_count('select * from public.reviews', 0, 'başkasının bekleyen yorumu gizli');
select pg_temp.expect_count('select * from public.ratings', 0, 'başkasının bireysel puanı gizli');
select pg_temp.expect_count('select * from public.favorites', 0, 'başkasının favorileri gizli');
insert into public.ratings (branch_id, overall) values ('20000000-0000-0000-0000-000000000001', 2);
select pg_temp.expect_count($$select * from public.branch_rating_stats where rating_count = 2 and avg_overall = 3.00$$, 1, 'herkese açık puan özeti doğru');
update public.reviews set status = 'approved';  -- RLS: başkasının yorumu etkilenmez
reset role;

-- Editör onaylar → herkes görür
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000000ed","app_metadata":{"roles":["editor"]}}');
update public.reviews set status = 'approved';
reset role;
select pg_temp.as_user('anon', '{}');
select pg_temp.expect_count($$select * from public.reviews where status = 'approved'$$, 1, 'onaylı yorum herkese açık');
reset role;

-- Sahibi düzenlerse yeniden moderasyona düşer
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-00000000000a"}');
update public.reviews set body = 'Düzenlendi: porsiyon güzeldi.';
select pg_temp.expect_count($$select * from public.reviews where status = 'pending'$$, 1, 'düzenlenen yorum tekrar "pending"');
reset role;

-- 4.6: Yetkisiz kullanıcı başkasının verisini DEĞİŞTİREMEZ / SİLEMEZ
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-00000000000b"}');
select pg_temp.expect_rows($$update public.reviews set body = 'B, A yorumunu değiştirmeye çalışıyor' where user_id = '00000000-0000-0000-0000-00000000000a'$$, 0, 'B, A''nın yorumunu düzenleyemez');
select pg_temp.expect_rows($$delete from public.reviews where user_id = '00000000-0000-0000-0000-00000000000a'$$, 0, 'B, A''nın yorumunu silemez');
select pg_temp.expect_rows($$update public.ratings set overall = 1 where user_id = '00000000-0000-0000-0000-00000000000a'$$, 0, 'B, A''nın puanını değiştiremez');
select pg_temp.expect_rows($$delete from public.favorites where user_id = '00000000-0000-0000-0000-00000000000a'$$, 0, 'B, A''nın favorisini silemez');
select pg_temp.expect_fail($$update public.ratings set user_id = '00000000-0000-0000-0000-00000000000a'$$, 'B puanını A''ya devredemez');
select pg_temp.expect_fail($$insert into public.menu_fees (branch_id, source_id, label, amount_kurus, per) values ('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','Sahte',100,'order')$$, 'sıradan kullanıcı ek ücret yazamaz');
select pg_temp.expect_rows($$update public.dish_prices set price_kurus = 1$$, 0, 'sıradan kullanıcı fiyat değiştiremez');
reset role;
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-00000000000a"}');
select pg_temp.expect_rows($$update public.ratings set overall = 5 where user_id = '00000000-0000-0000-0000-00000000000a'$$, 1, 'A kendi puanını düzenler');
select pg_temp.expect_rows($$delete from public.favorites$$, 1, 'A yalnız kendi favorisini siler');
select pg_temp.expect_rows($$delete from public.reviews$$, 1, 'A yalnız kendi yorumunu siler');
reset role;
select pg_temp.as_user('anon', '{}');
select pg_temp.expect_fail($$delete from public.menu_fees$$, 'anon ek ücret silemez');
select pg_temp.expect_count('select * from public.budget_dish_prices', 0, 'teyitsiz kaynaklı fiyat bütçe görünümüne girmez (varsayılan unconfirmed)');
reset role;

select 'TÜM DENETİMLER GEÇTİ' as sonuc;
