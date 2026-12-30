-- YALNIZ YEREL DOĞRULAMA (Aşama 6.3): yönetim yetkileri, işlem geçmişi, yayın koruması, sahte değerlendirme engeli,
-- toplu aktarım bütünlüğü, görseller ve kullanıcı özeti. Tüm kimlikler SENTETİKTİR. Canlıda tek işlemde çalıştırılıp GERİ ALINIR.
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

insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000005a1', 'yonetici@test.invalid', now(), '{"roles":["admin"]}'),
  ('00000000-0000-0000-0000-0000000005e1', 'editor@test.invalid', now(), '{"roles":["editor"]}'),
  ('00000000-0000-0000-0000-0000000005b1', 'kullanici@test.invalid', now(), '{}'),
  ('00000000-0000-0000-0000-0000000005b2', 'kullanici2@test.invalid', null, '{}');

-- ───────── Normal kullanıcı: yönetim işlemi yapamaz ─────────
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000005b1","app_metadata":{}}');
select pg_temp.expect_fail($$insert into public.restaurants (name, slug, status) values ('Yetkisiz', 'yetkisiz-deneme', 'draft')$$, 'kullanıcı işletme ekleyemez');
select pg_temp.expect_fail($$select public.admin_overview()$$, 'kullanıcı genel bakışı göremez');
select pg_temp.expect_fail($$select * from public.admin_users()$$, 'kullanıcı kullanıcı listesini göremez');
select pg_temp.expect_fail($$select public.admin_log_note('branches', 'x', 'deneme notu')$$, 'kullanıcı işlem geçmişine not yazamaz');
select pg_temp.expect_fail($$select public.admin_import_menu(gen_random_uuid(), '{"kind":"restaurant","price_status":"current"}', '[{"category":"A","name":"B","price_kurus":100}]')$$, 'kullanıcı toplu aktarım yapamaz');
select pg_temp.expect_count($$select * from public.admin_audit_log$$, 0, 'kullanıcı işlem geçmişini göremez');
select pg_temp.expect_fail($$insert into storage.objects (bucket_id, name) values ('neysek-media', 'covers/x.webp')$$, 'kullanıcı depolamaya dosya yükleyemez');
-- Kullanıcı kendi JWT'sine rol ekleyemez: rol yalnız sunucu tarafındaki app_metadata'dan gelir (user_metadata yok sayılır)
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000005b1","user_metadata":{"roles":["admin"]},"app_metadata":{}}');
select pg_temp.expect_fail($$select public.admin_overview()$$, 'user_metadata ile yönetici olunamaz');
reset role;

-- ───────── Editör: taslak işletme/şube; doğrulamasız yayın YOK ─────────
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000005e1","app_metadata":{"roles":["editor"]}}');
insert into public.restaurants (id, name, slug, status) values ('11000000-0000-0000-0000-0000000005a0', 'Yönetim Deneme', 'yonetim-deneme', 'published');
insert into public.branches (id, restaurant_id, name, category, status, slug) values ('21000000-0000-0000-0000-0000000005a0', '11000000-0000-0000-0000-0000000005a0', 'Yönetim Deneme', 'restaurant', 'draft', 'bnd-yonetim-deneme');
select pg_temp.expect_fail($$update public.branches set status = 'published' where id = '21000000-0000-0000-0000-0000000005a0'$$, 'doğrulanmamış şube yayınlanamaz');
insert into public.branch_verifications (branch_id, status, basis, checked_at) values ('21000000-0000-0000-0000-0000000005a0', 'verified', 'official_site', current_date);
select pg_temp.expect_fail($$update public.branches set status = 'published' where id = '21000000-0000-0000-0000-0000000005a0'$$, 'kaynaksız doğrulamayla yayınlanamaz');
insert into public.verification_sources (branch_id, kind, url, title, accessed_at) values ('21000000-0000-0000-0000-0000000005a0', 'official_site', 'https://ornek.test/', 'Resmî site', current_date);
select pg_temp.expect_rows($$update public.branches set status = 'published' where id = '21000000-0000-0000-0000-0000000005a0'$$, 1, 'doğrulanmış ve kaynaklı şube yayınlanır');
select pg_temp.expect_fail($$update public.branch_verifications set status = 'pending', reason = 'deneme' where branch_id = '21000000-0000-0000-0000-0000000005a0'$$, 'yayındaki şubenin doğrulaması geri çekilemez');
select pg_temp.expect_rows($$update public.branches set status = 'archived' where id = '21000000-0000-0000-0000-0000000005a0'$$, 1, 'editör arşivler');
select pg_temp.expect_rows($$update public.branches set status = 'published' where id = '21000000-0000-0000-0000-0000000005a0'$$, 1, 'arşivden geri alınır (doğrulama duruyor)');
select pg_temp.expect_rows($$delete from public.branches where id = '21000000-0000-0000-0000-0000000005a0'$$, 0, 'editör kalıcı silemez');
select pg_temp.expect_fail($$update public.admin_audit_log set reason = 'x'$$, 'işlem geçmişi değiştirilemez');
select pg_temp.expect_count($$select * from public.admin_audit_log$$, 0, 'editör işlem geçmişini okuyamaz (yalnız admin)');
select public.admin_log_note('branches', '21000000-0000-0000-0000-0000000005a0', 'Kaynak teyidi sonrası yeniden yayın');

-- Menü ve fiyat: toplu aktarım tek işlem; aynı fiyat tekrar yazılmaz; değişen fiyat geçmişe eklenir
select public.admin_import_menu('21000000-0000-0000-0000-0000000005a0',
  '{"kind":"restaurant","url":"https://ornek.test/menu","title":"Resmî menü","price_status":"current","price_date":"2026-11"}',
  '[{"category":"Ana yemek","name":"Kuru fasulye","description":"Pilav ile","price_kurus":9000},{"category":"Çorba","name":"Mercimek","price_kurus":4500}]');
select pg_temp.expect_count($$select * from public.dishes where branch_id = '21000000-0000-0000-0000-0000000005a0'$$, 2, 'aktarım: 2 yeni ürün');
select pg_temp.expect_count($$select r from (select public.admin_import_menu('21000000-0000-0000-0000-0000000005a0', '{"kind":"restaurant","url":"https://ornek.test/menu","price_status":"current"}', '[{"category":"Ana yemek","name":"KURU FASULYE","price_kurus":9000},{"category":"Çorba","name":"Mercimek","price_kurus":5000}]') r) x where (r->>'inserted')::int = 0 and (r->>'prices')::int = 1 and (r->>'unchanged')::int = 1$$, 1, 'tekrar eden kayıt eşleşir; yalnız değişen fiyat eklenir');
select pg_temp.expect_count($$select * from public.dish_prices p join public.dishes d on d.id = p.dish_id where d.name = 'Mercimek' and d.branch_id = '21000000-0000-0000-0000-0000000005a0'$$, 2, 'fiyat geçmişi korunur (45 → 50 ₺)');
select pg_temp.expect_fail($$select public.admin_import_menu('21000000-0000-0000-0000-0000000005a0', '{"kind":"restaurant","price_status":"current"}', '[{"category":"Ana yemek","name":"Pilav","price_kurus":5000},{"category":"Ana yemek","name":"Hatalı","price_kurus":-5}]')$$, 'hatalı satır içeren aktarım reddedilir');
select pg_temp.expect_count($$select * from public.dishes where name = 'Pilav' and branch_id = '21000000-0000-0000-0000-0000000005a0'$$, 0, 'hatalı aktarımda hiçbir satır yazılmaz (geri alındı)');
-- Fiyatı doğrulanmamış ve pasif ürünler bütçeye girmez
select public.admin_import_menu('21000000-0000-0000-0000-0000000005a0', '{"kind":"news","url":"https://haber.test/x","price_status":"unconfirmed"}', '[{"category":"Tatlı","name":"Sütlaç","price_kurus":5500}]');
update public.dishes set is_available = false where name = 'Kuru fasulye' and branch_id = '21000000-0000-0000-0000-0000000005a0';
select pg_temp.expect_count($$select * from public.budget_dish_prices b join public.dishes d on d.id = b.dish_id where d.branch_id = '21000000-0000-0000-0000-0000000005a0'$$, 1, 'bütçede yalnız aktif ve fiyatı doğrulanmış ürün (Mercimek)');
-- Görsel: gerçek fotoğrafta kaynak zorunlu; editör yükleyebilir
select pg_temp.expect_fail($$insert into public.media_assets (kind, branch_id, storage_path, public_url, mime, bytes, width, height, is_representative, license) values ('cover', '21000000-0000-0000-0000-0000000005a0', 'covers/21000000-0000-0000-0000-0000000005a0/' || gen_random_uuid() || '.webp', 'https://x.test/a.webp', 'image/webp', 1000, 100, 100, false, 'İşletme izni')$$, 'kaynaksız gerçek fotoğraf reddedilir');
select pg_temp.expect_fail($$insert into public.media_assets (kind, branch_id, storage_path, public_url, mime, bytes, width, height, is_representative, license) values ('cover', '21000000-0000-0000-0000-0000000005a0', 'covers/21000000-0000-0000-0000-0000000005a0/' || gen_random_uuid() || '.webp', 'https://x.test/a.webp', 'image/webp', 900000, 100, 100, true, 'Temsili')$$, '600 KB üstü görsel reddedilir');
insert into public.media_assets (id, kind, branch_id, storage_path, public_url, mime, bytes, width, height, is_representative, license, source_url)
  values ('51000000-0000-0000-0000-0000000005a0', 'cover', '21000000-0000-0000-0000-0000000005a0', 'covers/21000000-0000-0000-0000-0000000005a0/51000000-0000-0000-0000-0000000005a0.webp',
          'https://x.test/a.webp', 'image/webp', 1000, 800, 600, false, 'İşletme yazılı izni', 'https://ornek.test/foto');
update public.branches set cover_media_id = '51000000-0000-0000-0000-0000000005a0' where id = '21000000-0000-0000-0000-0000000005a0';
insert into storage.objects (bucket_id, name) values ('neysek-media', 'covers/deneme.webp');
reset role;

-- ───────── Değerlendirme moderasyonu: yönetici sahte değerlendirme oluşturamaz/değiştiremez ─────────
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000005b1"}');
insert into public.ratings (branch_id, overall, taste, price_value, service, student_friendly, comment) values ('21000000-0000-0000-0000-0000000005a0', 2, 2, 2, 2, 2, 'Gerçek kullanıcı yorumu');
select pg_temp.expect_fail($$insert into public.media_assets (kind, branch_id, storage_path, public_url, mime, bytes, width, height, is_representative, license) values ('cover', '21000000-0000-0000-0000-0000000005a0', 'covers/21000000-0000-0000-0000-0000000005a0/' || gen_random_uuid() || '.webp', 'https://x.test/a.webp', 'image/webp', 1000, 100, 100, true, 'Temsili')$$, 'kullanıcı görsel kaydı ekleyemez');
select pg_temp.expect_rows($$update public.branches set status = 'archived' where id = '21000000-0000-0000-0000-0000000005a0'$$, 0, 'kullanıcı şube durumunu değiştiremez');
select pg_temp.expect_count($$select * from public.admin_audit_log$$, 0, 'kullanıcının kendi değerlendirmesi kayda girmez (zaten okuyamaz)');
reset role;
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000005e1","app_metadata":{"roles":["editor"]}}');
insert into public.ratings (branch_id, user_id, overall, taste, price_value, service, student_friendly, comment, author_name)
  values ('21000000-0000-0000-0000-0000000005a0', '00000000-0000-0000-0000-0000000005b2', 5, 5, 5, 5, 5, 'Sahte övgü', 'Uydurma Ad');
select pg_temp.expect_count($$select * from public.ratings where user_id = '00000000-0000-0000-0000-0000000005b2'$$, 0, 'yönetici başka kullanıcı adına gerçek değerlendirme yazamaz');
select pg_temp.expect_count($$select * from public.ratings where comment = 'Sahte övgü' and user_id = '00000000-0000-0000-0000-0000000005e1' and author_name <> 'Uydurma Ad'$$, 1, 'yazdığı kayıt kendi adına, kendi görünen adıyla');
select pg_temp.expect_fail($$update public.ratings set status = 'hidden', hidden_reason = null where comment = 'Gerçek kullanıcı yorumu'$$, 'gerekçesiz gizleme reddedilir');
select pg_temp.expect_rows($$update public.ratings set overall = 5, comment = 'Değiştirilmiş', status = 'hidden', hidden_reason = 'Hakaret içeriyor' where comment = 'Gerçek kullanıcı yorumu'$$, 1, 'moderasyon güncellemesi');
select pg_temp.expect_count($$select * from public.ratings where comment = 'Gerçek kullanıcı yorumu' and overall = 2 and status = 'hidden'$$, 1, 'yönetici puanı/yorumu değiştiremez, yalnız gizler');
select pg_temp.expect_rows($$delete from public.ratings where comment = 'Gerçek kullanıcı yorumu'$$, 0, 'yönetici başkasının değerlendirmesini silemez');
select pg_temp.expect_rows($$update public.ratings set status = 'visible', hidden_reason = null where comment = 'Gerçek kullanıcı yorumu'$$, 1, 'yeniden görünür yapılır');
-- Editörün sentetik kaydı da YALNIZ kendi adına olabilir (başkasının şube hakkını dolduramaz): kendi kaydı zaten var → reddedilir
select pg_temp.expect_fail($$insert into public.ratings (branch_id, user_id, overall, taste, price_value, service, student_friendly, author_name, is_synthetic)
  values ('21000000-0000-0000-0000-0000000005a0', '00000000-0000-0000-0000-0000000005b2', 5, 5, 5, 5, 5, 'Simülasyon', true)$$, 'editör başka kullanıcı adına sentetik kayıt da açamaz');
reset role;
-- Sentetik kayıt yalnız veri betiğiyle (doğrudan veritabanı rolü); işaret uygulamadan değiştirilemez
insert into public.ratings (branch_id, user_id, overall, taste, price_value, service, student_friendly, author_name, is_synthetic)
  values ('21000000-0000-0000-0000-0000000005a0', '00000000-0000-0000-0000-0000000005b2', 5, 5, 5, 5, 5, 'Simülasyon', true);
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000005e1","app_metadata":{"roles":["editor"]}}');
update public.ratings set is_synthetic = false where author_name = 'Simülasyon';
select pg_temp.expect_count($$select * from public.ratings where author_name = 'Simülasyon' and is_synthetic$$, 1, 'sentetik kayıt gerçeğe çevrilemez');
reset role;
select pg_temp.expect_count($$select * from public.branch_rating_stats where branch_id = '21000000-0000-0000-0000-0000000005a0' and rating_count = 2$$, 1, 'özette yalnız gerçek değerlendirmeler (sentetik hariç)');

-- ───────── Admin: işlem geçmişi, kullanıcı özeti, kalıcı silme ─────────
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000005a1","app_metadata":{"roles":["admin"]}}');
select pg_temp.expect_count($$select * from public.admin_audit_log where actor = '00000000-0000-0000-0000-0000000005e1' and table_name = 'branches' and action = 'update' and changes ? 'status' and not changes ? 'updated_at'$$, 3, 'şube durum değişiklikleri kayıtlı (yalnız değişen alanlar)');
select pg_temp.expect_count($$select * from public.admin_audit_log where action = 'note' and reason = 'Kaynak teyidi sonrası yeniden yayın'$$, 1, 'gerekçe notu kayıtlı');
select pg_temp.expect_count($$select * from public.admin_audit_log where actor = '00000000-0000-0000-0000-0000000005e1' and table_name = 'ratings' and action = 'update' and changes ? 'status' and not changes ? 'comment' and not changes ? 'overall'$$, 2, 'moderasyon (gizle/göster) kayıtlı; puan ve yorum değişmedi, metin kopyalanmaz');
select pg_temp.expect_count($$select * from public.admin_audit_log where actor = '00000000-0000-0000-0000-0000000005e1' and table_name = 'dish_prices'$$, 4, 'fiyat eklemeleri kayıtlı');
select pg_temp.expect_count($$select * from public.admin_audit_log where table_name = 'ratings' and changes::text like '%Gerçek kullanıcı yorumu%'$$, 0, 'işlem geçmişinde kullanıcı yorumu yok');
select pg_temp.expect_count($$select * from public.admin_users() where email_masked = 'k***@test.invalid' and confirmed$$, 1, 'kullanıcı özeti: e-posta maskeli');
select pg_temp.expect_count($$select 1 from information_schema.routines r where r.routine_name = 'admin_users' and r.data_type ilike '%record%'$$, 1, 'admin_users kayıt döner');
select pg_temp.expect_count($$select * from (select public.admin_overview() o) x where (o->>'users')::int >= 4 and (o->>'syntheticRatings')::int = (select count(*) from public.ratings where is_synthetic) and (o->>'openReports')::int = (select count(*) from public.rating_reports where status = 'open')$$, 1, 'genel bakış gerçek sayılardan');
select pg_temp.expect_fail($$insert into public.admin_audit_log (action, table_name) values ('note', 'x')$$, 'admin bile işlem geçmişine doğrudan yazamaz');
select pg_temp.expect_fail($$delete from public.admin_audit_log$$, 'işlem geçmişi silinemez');
reset role;
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000005e1","app_metadata":{"roles":["editor"]}}');
select pg_temp.expect_fail($$select * from public.admin_users()$$, 'editör kullanıcı özetini göremez (yalnız admin)');
select pg_temp.expect_count($$select * from (select public.admin_overview() o) x where o->'users' = 'null'::jsonb$$, 1, 'editör genel bakışta kullanıcı sayısını görmez');
reset role;

select 'YÖNETİM DENETİMLERİ GEÇTİ' as sonuc;
