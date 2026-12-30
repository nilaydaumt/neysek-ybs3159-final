-- YALNIZ YEREL DOĞRULAMA (Aşama 6): kullanıcı verisi tabloları, RLS, doğrulama ve hesap silme.
-- Tüm kimlikler SENTETİKTİR. Canlı ortamda aynı denetimler tek bir işlem içinde çalıştırılıp GERİ ALINIR (rollback).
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

insert into auth.users values ('00000000-0000-0000-0000-0000000000c1', 'c@test.invalid'),
                              ('00000000-0000-0000-0000-0000000000d1', 'd@test.invalid');

-- ───────── anon hiçbir kullanıcı verisine erişemez ─────────
select pg_temp.as_user('anon', '{}');
select pg_temp.expect_fail($$select * from public.profiles$$, 'anon profil okuyamaz');
select pg_temp.expect_fail($$select * from public.expenses$$, 'anon harcama okuyamaz');
select pg_temp.expect_fail($$insert into public.expenses (id, day, meal_key, amount_kurus) values (gen_random_uuid(), current_date, 'lunch', 100)$$, 'anon harcama yazamaz');
select pg_temp.expect_fail($$select public.delete_own_account()$$, 'anon hesap silme işlevini çağıramaz');
select pg_temp.expect_fail($$select * from public.consent_records$$, 'anon belge kayıtlarını okuyamaz');
reset role;

-- ───────── C kendi verisini oluşturur; gönderdiği user_id YOK SAYILIR ─────────
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000000c1"}');
insert into public.profiles (user_id, display_name, region, daily_budget_kurus, cuisines, meal_template)
  values ('00000000-0000-0000-0000-0000000000d1', 'Ceren', 'merkez', 30000, '{turkish,soup}',
          '[{"id":"m1","name":"Öğle","kind":"lunch","planned":15000}]');
select pg_temp.expect_count($$select * from public.profiles where user_id = '00000000-0000-0000-0000-0000000000c1'$$, 1, 'profil, gönderilen başka user_id yerine oturum sahibine yazıldı');
insert into public.expenses (id, user_id, day, meal_key, amount_kurus, label)
  values ('51000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d1', current_date, 'm1', 12000, 'Test pilav');
insert into public.day_plans (day, budget_kurus, meals) values (current_date, 30000, '[{"id":"m1","name":"Öğle","kind":"lunch","planned":15000}]');
insert into public.meal_plan_items (id, day, meal_key, dish_name, venue_name, venue_ref, dish_ref, price_kurus, price_checked_at, fee_label, fee_kurus, source)
  values ('52000000-0000-0000-0000-000000000001', current_date, 'm1', 'Test pilav', 'Test Şube', 'bnd-test', 'bnd-test__pilav', 9000, current_date, 'Servis ücreti', 6000, 'assistant');
insert into public.consent_records (document, version, action, created_at) values ('kullanim_kosullari', '2026-11-27', 'accepted', '2020-01-01');
insert into public.consent_records (document, version, action) values ('aydinlatma', '2026-11-27', 'shown');
select pg_temp.expect_count($$select * from public.consent_records where created_at < now() - interval '1 minute'$$, 0, 'belge kaydının tarihi geriye alınamaz (sunucu saati)');
select pg_temp.expect_count($$select * from public.expenses$$, 1, 'C kendi harcamasını görür');
select pg_temp.expect_count('select 1 where public.is_editor()', 0, 'C editör değil');
reset role;

-- ───────── D, C'nin verisine ERİŞEMEZ ─────────
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000000d1"}');
select pg_temp.expect_count($$select * from public.profiles$$, 0, 'D, C''nin profilini göremez');
select pg_temp.expect_count($$select * from public.expenses$$, 0, 'D, C''nin harcamasını göremez');
select pg_temp.expect_count($$select * from public.day_plans$$, 0, 'D, C''nin planını göremez');
select pg_temp.expect_count($$select * from public.meal_plan_items$$, 0, 'D, C''nin öğün planını göremez');
select pg_temp.expect_count($$select * from public.consent_records$$, 0, 'D, C''nin belge kayıtlarını göremez');
select pg_temp.expect_rows($$update public.profiles set display_name = 'Ele geçirildi'$$, 0, 'D, C''nin profilini düzenleyemez');
select pg_temp.expect_rows($$update public.expenses set amount_kurus = 1$$, 0, 'D, C''nin harcamasını düzenleyemez');
select pg_temp.expect_rows($$delete from public.expenses$$, 0, 'D, C''nin harcamasını silemez');
select pg_temp.expect_rows($$update public.day_plans set budget_kurus = 1$$, 0, 'D, C''nin bütçesini değiştiremez');
select pg_temp.expect_rows($$delete from public.meal_plan_items$$, 0, 'D, C''nin öğün planını silemez');
select pg_temp.expect_fail($$insert into public.expenses (id, day, meal_key, amount_kurus) values ('51000000-0000-0000-0000-000000000001', current_date, 'm1', 5)$$, 'D, C''nin harcama kimliğiyle kayıt yazıp üzerine yazamaz');
select pg_temp.expect_fail($$select public.meal_item_to_expense('52000000-0000-0000-0000-000000000001', gen_random_uuid(), 100, current_date, 'm1', null)$$, 'D, C''nin öğün planını harcamaya dönüştüremez');
-- Yetki yükseltme denemeleri
select pg_temp.expect_fail($$insert into public.profiles (user_id, display_name, role) values (auth.uid(), 'Deniz', 'editor')$$, 'profilde rol alanı yok (yetki yükseltme yok)');
select pg_temp.expect_fail($$insert into public.restaurants (name, slug, status) values ('Sahte', 'sahte', 'published')$$, 'kullanıcı restoran ekleyemez');
select pg_temp.expect_rows($$update public.dish_prices set price_kurus = 1$$, 0, 'kullanıcı fiyat değiştiremez');
select pg_temp.expect_fail($$update public.consent_records set action = 'revoked'$$, 'belge kaydı düzenlenemez');
select pg_temp.expect_fail($$delete from public.consent_records$$, 'belge kaydı silinemez');
reset role;

-- Sahte JWT ile editörlük: user_metadata'daki rol YOK SAYILIR
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000000d1","user_metadata":{"roles":["editor"]}}');
select pg_temp.expect_count('select 1 where public.is_editor()', 0, 'user_metadata ile editör olunamaz');
reset role;

-- ───────── Doğrulama kuralları ─────────
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000000c1"}');
select pg_temp.expect_fail($$update public.expenses set user_id = '00000000-0000-0000-0000-0000000000d1'$$, 'harcama başka kullanıcıya devredilemez');
select pg_temp.expect_fail($$insert into public.expenses (id, day, meal_key, amount_kurus) values (gen_random_uuid(), current_date, 'm1', -5)$$, 'negatif harcama reddedilir');
select pg_temp.expect_fail($$insert into public.expenses (id, day, meal_key, amount_kurus) values (gen_random_uuid(), current_date + 5, 'm1', 100)$$, 'gelecek tarihli harcama reddedilir');
select pg_temp.expect_fail($$insert into public.day_plans (day, budget_kurus, meals) values (current_date + 61, 100, '[]')$$, '60 günden ileri plan reddedilir');
select pg_temp.expect_fail($$update public.day_plans set meals = '[{"id":"x","name":"A","kind":"hack","planned":1}]'$$, 'geçersiz öğün türü reddedilir');
select pg_temp.expect_fail($$update public.day_plans set meals = '[{"id":"x","name":"A","kind":"lunch","planned":1.5}]'$$, 'kesirli kuruş reddedilir');
select pg_temp.expect_fail($$update public.day_plans set meals = '[{"id":"x","name":"A","kind":"lunch","planned":1,"extra":"<script>"}]'$$, 'öğünde bilinmeyen alan reddedilir');
select pg_temp.expect_fail($$update public.profiles set cuisines = '{hack}'$$, 'bilinmeyen mutfak reddedilir');
select pg_temp.expect_fail($$update public.profiles set display_name = 'x'$$, 'tek harfli ad reddedilir');
select pg_temp.expect_fail($$update public.profiles set settings = '[1]'$$, 'ayarlar nesne olmalı');
select pg_temp.expect_fail($$insert into public.consent_records (document, version, action) values ('aydinlatma', '2026-11-27', 'accepted')$$, 'aydınlatma metni için onay kaydı tutulmaz (yalnız gösterildi)');
select pg_temp.expect_fail($$insert into public.consent_records (document, version, action) values ('acik_riza_yapay_zeka', 'v1', 'granted')$$, 'geçersiz belge sürümü reddedilir');
select pg_temp.expect_fail($$insert into public.meal_plan_items (id, day, meal_key, dish_name, venue_name, price_kurus, fee_label) values (gen_random_uuid(), current_date, 'm1', 'A', 'B', 100, 'Servis')$$, 'tutarsız ek ücret bilgisi reddedilir');
select pg_temp.expect_fail($$update public.meal_plan_items set status = 'eaten'$$, 'harcamasız "yenildi" durumu reddedilir');

-- ───────── Öğün planı → harcama (tek işlem, tekrar gönderimde çoğalmaz) ─────────
select pg_temp.expect_count($$select public.meal_item_to_expense('52000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000002', 9000, current_date, 'm1', 'Test pilav · Test Şube')$$, 1, 'plan kalemi harcamaya dönüştü');
select pg_temp.expect_count($$select public.meal_item_to_expense('52000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000003', 9000, current_date, 'm1', 'tekrar')$$, 1, 'ikinci dönüştürme çağrısı');
select pg_temp.expect_count($$select * from public.expenses where plan_item_id = '52000000-0000-0000-0000-000000000001'$$, 1, 'tekrar gönderim yeni harcama oluşturmadı');
select pg_temp.expect_count($$select * from public.meal_plan_items where status = 'eaten' and expense_id = '51000000-0000-0000-0000-000000000002' and price_kurus = 9000$$, 1, 'kalem "yenildi", kayıt anındaki fiyat korunur');
select pg_temp.expect_rows($$delete from public.expenses where id = '51000000-0000-0000-0000-000000000002'$$, 1, 'bağlı harcama silindi');
select pg_temp.expect_count($$select * from public.meal_plan_items where status = 'planned' and expense_id is null$$, 1, 'harcama silinince kalem yeniden "planlandı"');
reset role;

-- ───────── D kendi hesabını siler; C etkilenmez ─────────
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000000d1"}');
insert into public.profiles (display_name) values ('Deniz');
insert into public.expenses (id, day, meal_key, amount_kurus) values ('51000000-0000-0000-0000-0000000000d1', current_date, 'lunch', 5000);
insert into public.consent_records (document, version, action) values ('kullanim_kosullari', '2026-11-27', 'accepted');
-- Şifre doğrulaması olmayan / eski oturum jetonuyla silinemez
select pg_temp.expect_fail($$select public.delete_own_account()$$, 'amr olmadan (şifre doğrulanmamış) hesap silinemez');
reset role;
select pg_temp.as_user('authenticated', jsonb_build_object('sub', '00000000-0000-0000-0000-0000000000d1', 'amr', jsonb_build_array(jsonb_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint - 3600))));
select pg_temp.expect_fail($$select public.delete_own_account()$$, '1 saat önceki şifre doğrulamasıyla (eski oturum) hesap silinemez');
reset role;
select pg_temp.as_user('authenticated', jsonb_build_object('sub', '00000000-0000-0000-0000-0000000000d1', 'amr', jsonb_build_array(jsonb_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint - 10))));
select public.delete_own_account();
reset role;
select pg_temp.expect_count($$select * from auth.users where id = '00000000-0000-0000-0000-0000000000d1'$$, 0, 'D''nin kimlik kaydı silindi');
select pg_temp.expect_count($$select * from public.profiles where user_id = '00000000-0000-0000-0000-0000000000d1'$$, 0, 'D''nin profili silindi');
select pg_temp.expect_count($$select * from public.expenses where user_id = '00000000-0000-0000-0000-0000000000d1'$$, 0, 'D''nin harcamaları silindi');
select pg_temp.expect_count($$select * from public.consent_records where user_id = '00000000-0000-0000-0000-0000000000d1'$$, 0, 'D''nin belge kayıtları silindi');
select pg_temp.expect_count($$select * from public.profiles where user_id = '00000000-0000-0000-0000-0000000000c1'$$, 1, 'C''nin profili duruyor');
select pg_temp.expect_count($$select * from public.expenses where user_id = '00000000-0000-0000-0000-0000000000c1'$$, 1, 'C''nin harcaması duruyor');
select pg_temp.expect_count($$select * from public.meal_plan_items where user_id = '00000000-0000-0000-0000-0000000000c1'$$, 1, 'C''nin öğün planı duruyor');

-- Sistem (panel) silmesi: zincirleme işlemler oturumsuz da çalışır
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000000c1"}');
insert into public.expenses (id, day, meal_key, amount_kurus) values ('51000000-0000-0000-0000-000000000004', current_date, 'm1', 9000);
select public.meal_item_to_expense('52000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000005', 9000, current_date, 'm1', null);
reset role;
select set_config('request.jwt.claims', '', false);
delete from auth.users where id = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.expect_count($$select * from public.meal_plan_items where user_id = '00000000-0000-0000-0000-0000000000c1'$$, 0, 'panelden silinen kullanıcının verisi zincirleme silindi');

select 'KULLANICI VERİSİ DENETİMLERİ GEÇTİ' as sonuc;
