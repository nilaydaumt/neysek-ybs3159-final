-- TASLAK — UYGULANMADI. Aşama 6 (yorum sistemi) ve yönetim paneli için şema önerisi.
-- supabase/migrations klasöründe DEĞİLDİR; canlıya ancak onayla, migration olarak taşınarak uygulanır.
-- Yerelde sınandı: scripts/verify-migrations.sh --drafts

-- 1) Kriterler: genel, lezzet, fiyat-performans, hizmet + "öğrenci dostu"
alter table public.ratings add column student_friendly smallint check (student_friendly between 1 and 5);

-- 2) Demo/sentetik verinin gerçek veriden ayrılması (sentetik puan gerçek sonuçları ETKİLEYEMEZ)
alter table public.restaurants add column is_demo boolean not null default false;
alter table public.ratings     add column is_demo boolean not null default false;
alter table public.reviews     add column is_demo boolean not null default false;
create function private.demo_matches_branch() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d boolean;
begin
  select r.is_demo into d from public.branches b join public.restaurants r on r.id = b.restaurant_id where b.id = new.branch_id;
  if coalesce(d, false) <> new.is_demo then
    raise exception 'Demo değerlendirme yalnız demo işletmeye, gerçek değerlendirme yalnız gerçek işletmeye yazılır.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger ratings_demo_guard before insert or update on public.ratings for each row execute function private.demo_matches_branch();
create trigger reviews_demo_guard before insert or update on public.reviews for each row execute function private.demo_matches_branch();

-- 3) Kriter bazlı ortalamalar (şube bazlı)
alter table public.branch_rating_stats
  add column avg_taste numeric(3,2), add column avg_price_value numeric(3,2),
  add column avg_service numeric(3,2), add column avg_student_friendly numeric(3,2);
create or replace function public.refresh_branch_rating_stats() returns trigger
language plpgsql security definer set search_path = '' as $$
declare b uuid := coalesce(new.branch_id, old.branch_id);
begin
  insert into public.branch_rating_stats as s (branch_id, rating_count, avg_overall, avg_taste, avg_price_value, avg_service, avg_student_friendly, updated_at)
  select b, count(*), round(avg(overall)::numeric, 2), round(avg(taste)::numeric, 2), round(avg(price_value)::numeric, 2),
         round(avg(service)::numeric, 2), round(avg(student_friendly)::numeric, 2), now()
  from public.ratings where branch_id = b
  on conflict (branch_id) do update set rating_count = excluded.rating_count, avg_overall = excluded.avg_overall,
    avg_taste = excluded.avg_taste, avg_price_value = excluded.avg_price_value, avg_service = excluded.avg_service,
    avg_student_friendly = excluded.avg_student_friendly, updated_at = now();
  return null;
end $$;
revoke all on function public.refresh_branch_rating_stats() from public, anon, authenticated;

-- 4) Yorum şikâyeti
create table public.review_reports (
  id          uuid primary key default gen_random_uuid(),
  review_id   uuid not null references public.reviews(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason      text not null check (reason in ('spam', 'hakaret', 'yaniltici', 'kisisel_veri', 'diger')),
  note        text check (note is null or char_length(note) <= 500),
  status      text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at  timestamptz not null default now(),
  constraint review_reports_once unique (review_id, reporter_id)
);
create index review_reports_review_idx on public.review_reports (review_id);
create index review_reports_reporter_idx on public.review_reports (reporter_id);
alter table public.review_reports enable row level security;
create policy review_reports_read on public.review_reports for select to authenticated using (reporter_id = (select auth.uid()) or public.is_editor());
create policy review_reports_ins  on public.review_reports for insert to authenticated with check (reporter_id = (select auth.uid()) and status = 'open');
create policy review_reports_upd  on public.review_reports for update to authenticated using (public.is_editor()) with check (public.is_editor());
revoke all on public.review_reports from anon;

-- 5) Yönetici işlem kaydı (yalnız tetikleyici yazar; düzenlenemez/silinemez)
create table public.admin_audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid,
  action     text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  table_name text not null,
  row_id     uuid,
  at         timestamptz not null default now(),
  changes    jsonb
);
create index admin_audit_log_at_idx on public.admin_audit_log (at desc);
alter table public.admin_audit_log enable row level security;
create policy admin_audit_log_read on public.admin_audit_log for select to authenticated using (public.is_editor());
revoke insert, update, delete, truncate on public.admin_audit_log from anon, authenticated;
create function private.audit_catalog() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.admin_audit_log (actor_id, action, table_name, row_id, changes)
  values (auth.uid(), tg_op, tg_table_name, coalesce(new.id, old.id),
          case tg_op when 'DELETE' then to_jsonb(old) else to_jsonb(new) end);
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['restaurants','branches','menu_sources','menu_categories','dishes','dish_prices','menu_fees','image_mappings','branch_verifications'] loop
    if t = 'branch_verifications' then continue; end if; -- birincil anahtarı branch_id; ayrı ele alınır
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_catalog()', t || '_audit', t);
  end loop;
end $$;

-- 6) Şube kapak görseli (temsili kütüphane görseli ya da izni belgelenmiş gerçek fotoğraf)
create table public.branch_images (
  branch_id    uuid primary key references public.branches(id) on delete cascade,
  kind         text not null check (kind in ('library', 'licensed_photo')),
  library_key  text check (library_key is null or library_key ~ '^[a-z0-9-]+(__[a-z0-9-]+)?$'),
  photo_path   text check (photo_path is null or char_length(photo_path) <= 300),
  license_note text check (license_note is null or char_length(license_note) <= 300),
  is_representative boolean generated always as (kind = 'library') stored,
  constraint branch_images_kind check (
    (kind = 'library' and library_key is not null and photo_path is null) or
    (kind = 'licensed_photo' and photo_path is not null and license_note is not null))
);
alter table public.branch_images enable row level security;
create policy branch_images_read on public.branch_images for select to anon, authenticated using (private.branch_is_public(branch_id) or public.is_editor());
create policy branch_images_ins on public.branch_images for insert to authenticated with check (public.is_editor());
create policy branch_images_upd on public.branch_images for update to authenticated using (public.is_editor()) with check (public.is_editor());
create policy branch_images_del on public.branch_images for delete to authenticated using (public.is_editor());
revoke insert, update, delete, truncate on public.branch_images from anon;
