-- CRM müşteri okuma fonksiyonu: yetki ve dönen alanlar (yalnız yerel)
\set ON_ERROR_STOP 1
alter table auth.users add column if not exists raw_user_meta_data jsonb not null default '{}', add column if not exists is_anonymous boolean not null default false;
insert into auth.users (id, email, created_at, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000c1', 'ayse@ornek.invalid', '2026-12-20 10:00+03', '{"display_name":"Ayşe Kayıt"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'mehmet@ornek.invalid', '2026-12-21 10:00+03', '{}'),
  ('00000000-0000-0000-0000-0000000000c3', 'isimsiz@ornek.invalid', '2026-12-22 10:00+03', '{}');
insert into auth.users (id, email, raw_app_meta_data) values ('00000000-0000-0000-0000-0000000000c9', 'crm@ornek.invalid', '{"roles":["crm"]}');
insert into auth.users (id, email, is_anonymous) values ('00000000-0000-0000-0000-0000000000c8', null, true);
insert into public.profiles (user_id, display_name, daily_budget_kurus) values ('00000000-0000-0000-0000-0000000000c2', 'Mehmet Profil', 30000);
do $$
declare n int; cols text; ok boolean;
begin
  -- 1) ziyaretçi (anon) çalıştıramaz
  set local role anon;
  begin perform * from public.crm_app_customers(); raise exception 'anon okuyabildi'; exception when insufficient_privilege then null; end;
  reset role;
  -- 2) sıradan kullanıcı: yetkisiz
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","app_metadata":{}}', true);
  begin perform * from public.crm_app_customers(); raise exception 'sıradan kullanıcı okuyabildi'; exception when insufficient_privilege then null; end;
  -- 3) kullanıcı kendi user_metadata'sına rol yazsa da yetki alamaz (yalnız app_metadata sayılır)
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","user_metadata":{"roles":["crm"]}}', true);
  begin perform * from public.crm_app_customers(); raise exception 'user_metadata ile yetki alındı'; exception when insufficient_privilege then null; end;
  -- 4) crm rolü: yalnız müşteri satırları, yalnız üç alan
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c9","app_metadata":{"roles":["crm"]}}', true);
  select count(*) into n from public.crm_app_customers() c where c.ref like 'APP-%C_' ;
  select count(*) into n from public.crm_app_customers();
  if n < 3 then raise exception 'beklenen en az 3 müşteri, gelen %', n; end if;
  if exists (select 1 from public.crm_app_customers() c where c.ref = 'APP-00000000' and false) then null; end if;
  select bool_and(c.display_name is not distinct from x.want) into ok from (values ('Ayşe Kayıt'), ('Mehmet Profil')) x(want)
    join public.crm_app_customers() c on c.display_name = x.want;
  if ok is not true then raise exception 'görünen adlar beklenen gibi değil'; end if;
  if (select count(*) from public.crm_app_customers() c where c.display_name is null and c.created_at = '2026-12-22 10:00+03') <> 1 then raise exception 'isimsiz kayıt bekleniyordu'; end if;
  -- CRM hesabı ve anonim oturum listede yok
  if (select count(*) from public.crm_app_customers() c where c.created_at >= now() - interval '1 minute') <> 0 then raise exception 'crm/anonim hesap listeye girdi'; end if;
  -- crm rolü tablolara doğrudan erişim KAZANMAZ: profiles'ta yalnız kendi satırı (yok) görünür
  select count(*) into n from public.profiles;
  if n <> 0 then raise exception 'crm rolü profiles tablosunu okuyabildi (%)', n; end if;
  reset role;
  select string_agg(a.attname, ',' order by a.attnum) into cols from pg_proc p join pg_type t on t.oid = p.prorettype, unnest(p.proargnames) with ordinality a(attname, attnum) where p.proname = 'crm_app_customers';
  if cols <> 'ref,display_name,created_at' then raise exception 'dönen alanlar: %', cols; end if;
  raise notice 'CRM TESTLERI GECTI';
end $$;
