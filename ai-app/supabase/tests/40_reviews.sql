-- YALNIZ YEREL DOĞRULAMA (Aşama 6.1): değerlendirmeler, herkese açık görünüm, özet, moderasyon, bildirim.
-- Tüm kimlikler SENTETİKTİR (gerçek kullanıcı/işletme değil). Canlıda aynı denetimler tek işlemde çalıştırılıp GERİ ALINIR.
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

-- İki ayrı şube (aynı marka): değerlendirmeler karışmamalı
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000000ed","app_metadata":{"roles":["editor"]}}');
insert into public.restaurants (id, name, slug, status) values ('11000000-0000-0000-0000-000000000001', 'Deneme Lokantası', 'deneme-lokantasi', 'published');
insert into public.branches (id, restaurant_id, name, category, lat, lon, status, slug) values
  ('21000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'Deneme (A şubesi)', 'restaurant', 40.35, 27.97, 'draft', 'bnd-deneme-a'),
  ('21000000-0000-0000-0000-000000000002', '11000000-0000-0000-0000-000000000001', 'Deneme (B şubesi)', 'restaurant', 40.35, 27.97, 'draft', 'bnd-deneme-b'),
  ('21000000-0000-0000-0000-000000000003', '11000000-0000-0000-0000-000000000001', 'Deneme (C şubesi)', 'restaurant', 40.35, 27.97, 'draft', 'bnd-deneme-c');
-- Aşama 6.3: şube ancak doğrulanmış kayıt ve kaynakla yayınlanabilir (014 · publish_guard)
insert into public.branch_verifications (branch_id, status, basis, checked_at)
  select id, 'verified', 'official_site', current_date from public.branches where slug like 'bnd-deneme-%';
insert into public.verification_sources (branch_id, kind, url, title, accessed_at)
  select id, 'official_site', 'https://example.invalid/', 'Test kaynağı', current_date from public.branches where slug like 'bnd-deneme-%';
update public.branches set status = 'published' where slug like 'bnd-deneme-%';
reset role;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid, 'r' || i || '@test.invalid' from generate_series(1, 7) i;

-- Kullanıcı 1: profil adı "Ayşe Kaya" → herkese açık ad "Ayşe K.", e-posta görünmez
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-000000000101"}');
insert into public.profiles (display_name) values ('Ayşe Kaya');
insert into public.ratings (branch_id, user_id, overall, taste, price_value, service, student_friendly, comment, author_name, status, is_synthetic)
  values ('21000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000105', 5, 4, 5, 4, 5, '  Porsiyon   doyurucu, fiyatı uygun. ', 'Sahte Ad', 'hidden', true);
select pg_temp.expect_count($$select * from public.ratings where user_id = auth.uid() and author_name = 'Ayşe K.' and status = 'visible' and not is_synthetic$$, 1,
  'sahte user_id/ad/gizli/sentetik alanlar yok sayıldı');
select pg_temp.expect_count($$select * from public.ratings where comment = 'Porsiyon doyurucu, fiyatı uygun.'$$, 1, 'yorum boşlukları temizlendi');
select pg_temp.expect_fail($$insert into public.ratings (branch_id, overall) values ('21000000-0000-0000-0000-000000000001', 3)$$, 'aynı şubeye ikinci değerlendirme yok (tek aktif kayıt)');
select pg_temp.expect_fail($$update public.ratings set overall = 0$$, '0 yıldız reddedilir');
select pg_temp.expect_fail($$update public.ratings set student_friendly = 6$$, '6 yıldız reddedilir');
select pg_temp.expect_fail($$update public.ratings set comment = '<script>alert(1)</script>'$$, 'HTML/kod enjeksiyonu reddedilir');
select pg_temp.expect_fail($$update public.ratings set comment = '< img src=x onerror=alert(1)>'$$, 'boşluklu etiket de reddedilir');
select pg_temp.expect_fail($$update public.ratings set comment = repeat('a', 501)$$, '500 karakter üstü reddedilir');
select pg_temp.expect_fail($$update public.ratings set comment = 'ab'$$, '3 karakterden kısa yorum reddedilir');
select pg_temp.expect_rows($$update public.ratings set comment = 'Fiyat <3 performans, öneririm.'$$, 1, '"<3" gibi etiket olmayan metin kabul');
select pg_temp.expect_rows($$update public.ratings set status = 'hidden', is_synthetic = true$$, 1, 'kullanıcı moderasyon alanlarını değiştirmeye çalışır');
select pg_temp.expect_count($$select * from public.ratings where status = 'visible' and not is_synthetic$$, 1, 'moderasyon alanları değişmedi');
select pg_temp.expect_fail($$update public.ratings set branch_id = '21000000-0000-0000-0000-000000000002'$$, 'değerlendirme başka şubeye taşınamaz');
select pg_temp.expect_fail($$insert into public.restaurants (name, slug, status) values ('X', 'x-yetkisiz', 'published')$$, 'kullanıcı restoran ekleyemez');
reset role;

-- Kullanıcı 2–6: A şubesine; kullanıcı 7: B şubesine
do $$
declare i int;
begin
  for i in 2..6 loop
    perform set_config('request.jwt.claims', json_build_object('sub', ('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0')))::text, false);
    set role authenticated;
    insert into public.ratings (branch_id, overall, taste, price_value, service, student_friendly)
      values ('21000000-0000-0000-0000-000000000001', 1 + (i % 5), 3, 4, 3, 4);
    reset role;
  end loop;
end $$;
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-000000000107"}');
insert into public.ratings (branch_id, overall, taste, price_value, service, student_friendly, comment) values ('21000000-0000-0000-0000-000000000002', 2, 2, 2, 2, 2, 'B şubesi yorumu');
reset role;

-- Herkese açık görünüm: kimlik yok, şubeler ayrı, özet doğru
select pg_temp.as_user('anon', '{}');
select pg_temp.expect_count($$select * from public.public_reviews where branch_id = '21000000-0000-0000-0000-000000000001'$$, 6, 'A şubesinde 6 açık değerlendirme');
select pg_temp.expect_count($$select * from public.public_reviews where branch_id = '21000000-0000-0000-0000-000000000002'$$, 1, 'B şubesi ayrı (1)');
select pg_temp.expect_count($$select 1 from information_schema.columns where table_name = 'public_reviews' and column_name in ('user_id', 'email')$$, 0, 'açık görünümde kullanıcı kimliği/e-posta sütunu yok');
select pg_temp.expect_count($$select user_id from public.ratings$$, 0, 'anon bireysel kayıtları (user_id) göremez');
select pg_temp.expect_count($$select * from public.branch_rating_stats where branch_id = '21000000-0000-0000-0000-000000000001'
  and rating_count = 6 and avg_overall = 3.33 and avg_student = 4.17 and student_count = 6 and c1 = 1 and c2 = 1 and c3 = 1 and c4 = 1 and c5 = 2$$, 1,
  'özet: ortalama (1+2+3+4+5+5)/6=3,33, öğrenci dostu 4,17, dağılım doğru');
select pg_temp.expect_count($$select * from public.branch_rating_stats where branch_id = '21000000-0000-0000-0000-000000000002' and rating_count = 1 and avg_overall = 2$$, 1, 'B şubesi özeti ayrı');
select pg_temp.expect_fail($$insert into public.public_reviews (rating_id, branch_id, overall, author_name, created_at, updated_at) select gen_random_uuid(), '21000000-0000-0000-0000-000000000001', 5, 'x', now(), now()$$, 'açık görünüme doğrudan yazılamaz');
select pg_temp.expect_fail($$insert into public.rating_reports (rating_id, reason) select rating_id, 'spam' from public.public_reviews limit 1$$, 'misafir bildirim yapamaz');
reset role;

-- Başka kullanıcının değerlendirmesi: değiştirilemez, silinemez
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-000000000107"}');
select pg_temp.expect_rows($$update public.ratings set overall = 1 where branch_id = '21000000-0000-0000-0000-000000000001'$$, 0, 'başkasının değerlendirmesi düzenlenemez');
select pg_temp.expect_rows($$delete from public.ratings where branch_id = '21000000-0000-0000-0000-000000000001'$$, 0, 'başkasının değerlendirmesi silinemez');
select pg_temp.expect_count($$select * from public.ratings$$, 1, 'kullanıcı yalnız kendi kaydını görür');
-- Bildirim: başkasının yorumunu bildirir; ikinci kez ve kendi yorumunu bildiremez; bildirim yorumu gizlemez
insert into public.rating_reports (rating_id, reason, note, reporter_id)
  select r.rating_id, 'hakaret', 'Uygunsuz ifade', '00000000-0000-0000-0000-000000000101' from public.public_reviews r where r.comment like 'Fiyat%';
select pg_temp.expect_count($$select * from public.rating_reports where reporter_id = auth.uid() and status = 'open'$$, 1, 'bildirim kendi adına ve "open" kaydedildi');
select pg_temp.expect_fail($$insert into public.rating_reports (rating_id, reason) select rating_id, 'spam' from public.public_reviews where comment like 'Fiyat%'$$, 'aynı yorum ikinci kez bildirilemez');
select pg_temp.expect_fail($$insert into public.rating_reports (rating_id, reason) select rating_id, 'spam' from public.public_reviews where comment = 'B şubesi yorumu'$$, 'kendi yorumunu bildiremez');
select pg_temp.expect_rows($$update public.rating_reports set status = 'reviewed'$$, 0, 'kullanıcı bildirimi kapatamaz');
select pg_temp.expect_count($$select * from public.public_reviews where comment like 'Fiyat%'$$, 1, 'bildirilen yorum otomatik gizlenmedi/silinmedi');
reset role;

-- Moderasyon altyapısı: editör gizler → listeden ve ortalamadan çıkar; bildirimleri görür
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000000ed","app_metadata":{"roles":["editor"]}}');
select pg_temp.expect_count($$select * from public.rating_reports$$, 1, 'editör bildirimleri görür');
select pg_temp.expect_rows($$update public.ratings set status = 'hidden', hidden_reason = 'Hakaret içeriyor' where comment like 'Fiyat%'$$, 1, 'editör yorumu gizler');
select pg_temp.expect_rows($$update public.rating_reports set status = 'reviewed'$$, 1, 'editör bildirimi kapatır');
reset role;
select pg_temp.as_user('anon', '{}');
select pg_temp.expect_count($$select * from public.public_reviews where branch_id = '21000000-0000-0000-0000-000000000001'$$, 5, 'gizlenen yorum listeden çıktı');
select pg_temp.expect_count($$select * from public.branch_rating_stats where branch_id = '21000000-0000-0000-0000-000000000001' and rating_count = 5 and avg_overall = 3.00$$, 1, 'gizlenen yorum ortalamaya girmez');
reset role;
-- Sahibi gizlenen kaydını görür ama açamaz
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-000000000101"}');
select pg_temp.expect_count($$select * from public.ratings where status = 'hidden'$$, 1, 'sahibi kendi gizlenen kaydını görür');
update public.ratings set overall = 5;
select pg_temp.expect_count($$select * from public.ratings where status = 'hidden'$$, 1, 'sahibi düzenlese de gizli kalır');
-- Görünen ad değişince değerlendirmedeki ad güncellenir (tarih değişmez)
update public.profiles set display_name = 'Ayşe';
select pg_temp.expect_count($$select * from public.ratings where author_name = 'Ayşe'$$, 1, 'görünen ad güncellendi');
reset role;

-- Sentetik (Aşama 6.2 demo) değerlendirme: yalnız editör ekler; özete ve açık listeye GİRMEZ
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-0000000000ed","app_metadata":{"roles":["editor"]}}');
insert into public.ratings (branch_id, user_id, overall, taste, price_value, service, student_friendly, author_name, is_synthetic)
  values ('21000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000ed', 5, 5, 5, 5, 5, 'Demo', true);
reset role;
select pg_temp.as_user('anon', '{}');
select pg_temp.expect_count($$select * from public.public_reviews where branch_id = '21000000-0000-0000-0000-000000000002'$$, 1, 'sentetik değerlendirme açık listede yok');
select pg_temp.expect_count($$select * from public.branch_rating_stats where branch_id = '21000000-0000-0000-0000-000000000002' and rating_count = 1 and avg_overall = 2$$, 1, 'sentetik değerlendirme özete girmez');
reset role;

-- Spam: aynı yorum 3'ten fazla şubeye yazılamaz; kullanıcı kendi kaydını siler
select pg_temp.as_user('authenticated', '{"sub":"00000000-0000-0000-0000-000000000102"}');
update public.ratings set comment = 'Aynı reklam metni burada';
insert into public.ratings (branch_id, overall, taste, price_value, service, student_friendly, comment) values ('21000000-0000-0000-0000-000000000002', 4, 4, 4, 4, 4, 'Aynı reklam metni burada');
insert into public.ratings (branch_id, overall, comment) values ('20000000-0000-0000-0000-000000000001', 4, 'Aynı reklam metni burada');
select pg_temp.expect_fail($$insert into public.ratings (branch_id, overall, comment) values ('21000000-0000-0000-0000-000000000003', 4, 'Aynı reklam metni burada')$$, 'aynı yorum 24 saatte 3''ten fazla şubeye yazılamaz');
insert into public.ratings (branch_id, overall, comment) values ('21000000-0000-0000-0000-000000000003', 4, 'Farklı ve özgün bir yorum');
select pg_temp.expect_rows($$delete from public.ratings where branch_id = '21000000-0000-0000-0000-000000000003'$$, 1, 'kullanıcı kendi değerlendirmesini siler');
reset role;
select pg_temp.expect_count($$select * from public.public_reviews p where not exists (select 1 from public.ratings r where r.id = p.rating_id)$$, 0, 'silinen değerlendirme açık listeden de kalktı');

-- Hesap silinince değerlendirmeler, açık görünüm, bildirimler ve özet birlikte temizlenir
delete from auth.users where id = '00000000-0000-0000-0000-000000000107';
select pg_temp.expect_count($$select * from public.public_reviews where comment = 'B şubesi yorumu'$$, 0, 'silinen hesabın yorumu kalmadı');
select pg_temp.expect_count($$select * from public.branch_rating_stats where branch_id = '21000000-0000-0000-0000-000000000002' and rating_count = 1 and avg_overall = 4$$, 1, 'özet yeniden hesaplandı (yalnız kalan gerçek değerlendirme)');

select 'DEĞERLENDİRME DENETİMLERİ GEÇTİ' as sonuc;
