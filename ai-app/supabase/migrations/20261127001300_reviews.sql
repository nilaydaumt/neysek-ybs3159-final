-- NEYSEK · 013 · Restoran değerlendirmeleri (Aşama 6.1)
-- Mevcut yapılar KULLANILIR: public.ratings (kullanıcı × şube başına tek kayıt, UNIQUE), public.branch_rating_stats
-- (herkese açık özet, SECURITY DEFINER tetikleyiciyle güncellenir). Eklenenler:
--   * ratings: "öğrenci dostu" kriteri, isteğe bağlı yorum, gösterilecek kısaltılmış ad, görünürlük (moderasyon),
--     sentetik veri işareti (Aşama 6.2 demo verisi gerçek sonuçlara KARIŞMASIN diye).
--   * public_reviews: herkese açık değerlendirme GÖRÜNÜMÜ (tablo). Kullanıcı kimliği ve e-posta İÇERMEZ.
--     ratings satırı yalnız sahibine açık kalır (bireysel kayıt ve user_id gizli); listeleme bu tablodan yapılır.
--   * rating_reports: "uygunsuz değerlendirmeyi bildir". Bildirim yorumu OTOMATİK SİLMEZ/GİZLEMEZ; editör inceler.
-- Gizlenen (status = 'hidden') ve sentetik değerlendirmeler ortalamalara, listeye ve haftalık seçime girmez.
-- Not: 002'deki public.reviews tablosu (yalnız metin, ön-moderasyonlu) KULLANILMIYOR; boştur. Yorum, yıldızlarla
-- aynı kayıtta tutulur (tek değerlendirme = yıldızlar + isteğe bağlı yorum). Kaldırılması yönetim aşamasında onaya bırakıldı.

-- ───────── Kısaltılmış görünen ad: "Ayşe Kaya" → "Ayşe K." (e-posta ASLA kullanılmaz) ─────────
create function private.short_display_name(n text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  parts text[];
begin
  if n is null or btrim(n) = '' then
    return 'NEYSEK kullanıcısı';
  end if;
  parts := regexp_split_to_array(btrim(n), '\s+');
  if array_length(parts, 1) = 1 then
    return left(parts[1], 30);
  end if;
  return left(parts[1], 30) || ' ' || left(parts[array_length(parts, 1)], 1) || '.';
end $$;
revoke all on function private.short_display_name(text) from public;
grant execute on function private.short_display_name(text) to authenticated, service_role;

-- ───────── ratings: yeni alanlar ─────────
alter table public.ratings
  add column student_friendly smallint check (student_friendly between 1 and 5),
  add column comment          text,
  add column author_name      text not null default 'NEYSEK kullanıcısı' check (char_length(author_name) between 1 and 40),
  add column status           text not null default 'visible' check (status in ('visible', 'hidden')),
  add column hidden_reason    text check (hidden_reason is null or char_length(hidden_reason) <= 200),
  add column is_synthetic     boolean not null default false;

-- Yorum: düz metin, 3–500 karakter; HTML etiketi benzeri içerik ve kontrol karakteri yok (satır sonu serbest)
alter table public.ratings add constraint ratings_comment_valid check (
  comment is null or (
    char_length(comment) between 3 and 500
    and comment !~ '<[[:space:]]*[A-Za-z/!?]'
    and comment !~ '[\x01-\x09\x0B-\x1F\x7F\u200B-\u200F\u202A-\u202E\u2066-\u2069]'
  )
);
create index ratings_branch_visible_idx on public.ratings (branch_id) where status = 'visible' and not is_synthetic;

-- ───────── Koruma: sahiplik, moderasyon alanları, spam sınırları, görünen ad ─────────
create or replace function public.ratings_guard() returns trigger
language plpgsql set search_path = '' as $$
declare
  nm text;
  n int;
  editor boolean := public.is_editor();
begin
  if tg_op = 'INSERT' then
    if not editor then
      new.user_id := auth.uid();
      new.status := 'visible';
      new.hidden_reason := null;
      new.is_synthetic := false;
      new.created_at := now();
      -- Spam: 24 saatte en fazla 20 yeni değerlendirme
      select count(*) into n from public.ratings where user_id = auth.uid() and created_at > now() - interval '24 hours';
      if n >= 20 then
        raise exception 'Günlük değerlendirme sınırına ulaştın.' using errcode = '54000';
      end if;
    end if;
  else
    if new.user_id <> old.user_id or new.branch_id <> old.branch_id then
      raise exception 'Puanın sahibi veya mekânı değiştirilemez.' using errcode = '42501';
    end if;
    if not editor then
      -- Görünürlük ve sentetik işaret yalnız editör tarafından değiştirilir (gizlenen yorum kullanıcıca açılamaz)
      new.status := old.status;
      new.hidden_reason := old.hidden_reason;
      new.is_synthetic := old.is_synthetic;
    end if;
    new.created_at := old.created_at;
  end if;

  if not editor then
    select p.display_name into nm from public.profiles p where p.user_id = new.user_id;
    new.author_name := private.short_display_name(nm);
  end if;

  if new.comment is not null then
    new.comment := nullif(btrim(regexp_replace(regexp_replace(new.comment, '[ \t]+', ' ', 'g'), E'\n{3,}', E'\n\n', 'g')), '');
  end if;
  -- Spam: aynı yorum 24 saatte 3'ten fazla farklı şubeye yazılamaz
  if new.comment is not null and not editor and (tg_op = 'INSERT' or new.comment is distinct from old.comment) then
    select count(*) into n from public.ratings
     where user_id = new.user_id and branch_id <> new.branch_id and comment = new.comment and updated_at > now() - interval '24 hours';
    if n >= 3 then
      raise exception 'Aynı yorumu kısa sürede birçok işletmeye gönderemezsin.' using errcode = '54000';
    end if;
  end if;

  -- Değerlendirme tarihi yalnız puan/yorum değişince güncellenir (ad değişikliği tarihi değiştirmez)
  if tg_op = 'INSERT'
     or (new.overall, new.taste, new.price_value, new.portion, new.service, new.student_friendly, new.comment)
        is distinct from (old.overall, old.taste, old.price_value, old.portion, old.service, old.student_friendly, old.comment) then
    new.updated_at := now();
  else
    new.updated_at := old.updated_at;
  end if;
  return new;
end $$;

-- Puan sahibi ya da editör: editör moderasyon için okur/günceller (yönetim paneli sonraki aşamada)
alter policy ratings_own on public.ratings
  using (user_id = (select auth.uid()) or public.is_editor())
  with check ((user_id = (select auth.uid()) and private.branch_is_public(branch_id)) or public.is_editor());

-- ───────── Herkese açık değerlendirmeler (kimliksiz) ─────────
create table public.public_reviews (
  rating_id         uuid primary key references public.ratings(id) on delete cascade,
  branch_id         uuid not null references public.branches(id) on delete cascade,
  overall           smallint not null,
  taste             smallint,
  price_value       smallint,
  service           smallint,
  student_friendly  smallint,
  comment           text,
  author_name       text not null,
  created_at        timestamptz not null,
  updated_at        timestamptz not null
);
create index public_reviews_branch_idx  on public.public_reviews (branch_id, updated_at desc);
create index public_reviews_updated_idx on public.public_reviews (updated_at);
alter table public.public_reviews enable row level security;
create policy public_reviews_read on public.public_reviews for select to anon, authenticated
  using (private.branch_is_public(branch_id) or public.is_editor());
revoke insert, update, delete, truncate on public.public_reviews from anon, authenticated;

create function public.sync_public_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.public_reviews where rating_id = old.id;
    return null;
  end if;
  if new.status = 'visible' and not new.is_synthetic then
    insert into public.public_reviews as p (rating_id, branch_id, overall, taste, price_value, service, student_friendly, comment, author_name, created_at, updated_at)
    values (new.id, new.branch_id, new.overall, new.taste, new.price_value, new.service, new.student_friendly, new.comment, new.author_name, new.created_at, new.updated_at)
    on conflict (rating_id) do update set
      overall = excluded.overall, taste = excluded.taste, price_value = excluded.price_value, service = excluded.service,
      student_friendly = excluded.student_friendly, comment = excluded.comment, author_name = excluded.author_name,
      updated_at = excluded.updated_at;
  else
    delete from public.public_reviews where rating_id = new.id;
  end if;
  return null;
end $$;
revoke all on function public.sync_public_review() from public, anon, authenticated;
create trigger ratings_public after insert or update or delete on public.ratings for each row execute function public.sync_public_review();

-- ───────── Puan özeti: kriter ortalamaları ve 1–5 dağılımı; yalnız görünür ve gerçek değerlendirmeler ─────────
alter table public.branch_rating_stats
  add column avg_taste       numeric(3,2) check (avg_taste is null or avg_taste between 1 and 5),
  add column avg_price_value numeric(3,2) check (avg_price_value is null or avg_price_value between 1 and 5),
  add column avg_service     numeric(3,2) check (avg_service is null or avg_service between 1 and 5),
  add column avg_student     numeric(3,2) check (avg_student is null or avg_student between 1 and 5),
  add column student_count   integer not null default 0 check (student_count >= 0),
  add column c1 integer not null default 0, add column c2 integer not null default 0, add column c3 integer not null default 0,
  add column c4 integer not null default 0, add column c5 integer not null default 0;

create or replace function public.refresh_branch_rating_stats() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  b uuid := coalesce(new.branch_id, old.branch_id);
begin
  insert into public.branch_rating_stats as s
    (branch_id, rating_count, avg_overall, avg_taste, avg_price_value, avg_service, avg_student, student_count, c1, c2, c3, c4, c5, updated_at)
  select b, count(*), round(avg(overall)::numeric, 2), round(avg(taste)::numeric, 2), round(avg(price_value)::numeric, 2),
         round(avg(service)::numeric, 2), round(avg(student_friendly)::numeric, 2), count(student_friendly),
         count(*) filter (where overall = 1), count(*) filter (where overall = 2), count(*) filter (where overall = 3),
         count(*) filter (where overall = 4), count(*) filter (where overall = 5), now()
    from public.ratings where branch_id = b and status = 'visible' and not is_synthetic
  on conflict (branch_id) do update set
    rating_count = excluded.rating_count, avg_overall = excluded.avg_overall, avg_taste = excluded.avg_taste,
    avg_price_value = excluded.avg_price_value, avg_service = excluded.avg_service, avg_student = excluded.avg_student,
    student_count = excluded.student_count, c1 = excluded.c1, c2 = excluded.c2, c3 = excluded.c3, c4 = excluded.c4, c5 = excluded.c5,
    updated_at = now();
  return null;
end $$;
revoke all on function public.refresh_branch_rating_stats() from public, anon, authenticated;

-- ───────── Görünen ad değişince kullanıcının değerlendirmelerindeki ad güncellenir ─────────
create function public.profile_name_to_ratings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.display_name is distinct from old.display_name then
    update public.ratings set author_name = private.short_display_name(new.display_name) where user_id = new.user_id;
  end if;
  return null;
end $$;
revoke all on function public.profile_name_to_ratings() from public, anon, authenticated;
create trigger profiles_name_to_ratings after update of display_name on public.profiles
  for each row execute function public.profile_name_to_ratings();

-- ───────── Uygunsuz değerlendirme bildirimi ─────────
create table public.rating_reports (
  id           uuid primary key default gen_random_uuid(),
  rating_id    uuid not null references public.ratings(id) on delete cascade,
  reporter_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason       text not null check (reason in ('spam', 'hakaret', 'alakasiz', 'kisisel_bilgi', 'diger')),
  note         text check (note is null or (char_length(note) between 3 and 300 and note !~ '<[[:space:]]*[A-Za-z/!?]')),
  status       text not null default 'open' check (status in ('open', 'reviewed')),
  created_at   timestamptz not null default now(),
  constraint rating_reports_once unique (rating_id, reporter_id)
);
create index rating_reports_open_idx on public.rating_reports (status, created_at) where status = 'open';
create index rating_reports_reporter_idx on public.rating_reports (reporter_id);

create function public.rating_report_guard() returns trigger
language plpgsql set search_path = '' as $$
declare
  n int;
begin
  if public.is_editor() then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    raise exception 'Bildirim değiştirilemez.' using errcode = '42501';
  end if;
  new.reporter_id := auth.uid();
  new.status := 'open';
  new.created_at := now();
  if not exists (select 1 from public.public_reviews where rating_id = new.rating_id) then
    raise exception 'Bu değerlendirme bildirilemez.' using errcode = '42501';
  end if;
  if exists (select 1 from public.ratings where id = new.rating_id and user_id = auth.uid()) then
    raise exception 'Kendi değerlendirmeni bildiremezsin.' using errcode = '42501';
  end if;
  select count(*) into n from public.rating_reports where reporter_id = auth.uid() and created_at > now() - interval '24 hours';
  if n >= 20 then
    raise exception 'Günlük bildirim sınırına ulaştın.' using errcode = '54000';
  end if;
  return new;
end $$;
revoke all on function public.rating_report_guard() from public, anon, authenticated;
create trigger rating_reports_guard before insert or update on public.rating_reports for each row execute function public.rating_report_guard();

alter table public.rating_reports enable row level security;
create policy rating_reports_insert on public.rating_reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));
create policy rating_reports_read on public.rating_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or public.is_editor());
create policy rating_reports_moderate on public.rating_reports for update to authenticated
  using (public.is_editor()) with check (public.is_editor());
create policy rating_reports_delete on public.rating_reports for delete to authenticated
  using (public.is_editor());
revoke all on public.rating_reports from anon;
revoke truncate on public.rating_reports from authenticated;
