-- NEYSEK · 002 · Kullanıcı katkıları: yorumlar, puanlar, puan özeti, favoriler
-- DURUM: CANLI VERİ TABANINA UYGULANMADI. Uydurma yorum/puan eklenmez; tablolar boş başlar.

create type public.review_status as enum ('pending', 'approved', 'rejected');

-- ───────── Yorumlar (moderasyonlu) ─────────
create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  branch_id   uuid not null references public.branches(id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body        text not null check (char_length(btrim(body)) between 10 and 1000),
  status      public.review_status not null default 'pending',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint reviews_one_per_user unique (branch_id, user_id)
);
create index reviews_branch_idx on public.reviews (branch_id) where status = 'approved';

-- Kullanıcı yorumunu düzenlerse tekrar moderasyona düşer; durumu yalnız editör değiştirebilir.
create function public.reviews_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not public.is_editor() then
    if tg_op = 'INSERT' then
      new.status := 'pending';
      new.user_id := auth.uid();
    else
      if new.user_id <> old.user_id or new.branch_id <> old.branch_id then
        raise exception 'Yorumun sahibi veya mekânı değiştirilemez.' using errcode = '42501';
      end if;
      new.status := 'pending';
    end if;
  end if;
  new.body := btrim(new.body);
  new.updated_at := now();
  return new;
end $$;

-- ───────── Puanlar (1–5; kullanıcı başına mekân başına bir kayıt) ─────────
create table public.ratings (
  id          uuid primary key default gen_random_uuid(),
  branch_id   uuid not null references public.branches(id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  overall     smallint not null check (overall between 1 and 5),
  taste       smallint check (taste between 1 and 5),
  price_value smallint check (price_value between 1 and 5),
  portion     smallint check (portion between 1 and 5),
  service     smallint check (service between 1 and 5),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint ratings_one_per_user unique (branch_id, user_id)
);

-- Herkese açık puan özeti (bireysel puanlar ve kullanıcı kimlikleri gizli kalır)
create table public.branch_rating_stats (
  branch_id    uuid primary key references public.branches(id) on delete cascade,
  rating_count integer not null default 0 check (rating_count >= 0),
  avg_overall  numeric(3,2) check (avg_overall is null or avg_overall between 1 and 5),
  updated_at   timestamptz not null default now()
);

create function public.ratings_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
  elsif new.user_id <> old.user_id or new.branch_id <> old.branch_id then
    raise exception 'Puanın sahibi veya mekânı değiştirilemez.' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;

-- Özet tabloyu güncel tutar. SECURITY DEFINER: kullanıcı yalnız kendi puanını görebildiği halde özet doğru hesaplanır.
create function public.refresh_branch_rating_stats() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  b uuid := coalesce(new.branch_id, old.branch_id);
begin
  insert into public.branch_rating_stats as s (branch_id, rating_count, avg_overall, updated_at)
  select b, count(*), round(avg(overall)::numeric, 2), now() from public.ratings where branch_id = b
  on conflict (branch_id) do update
    set rating_count = excluded.rating_count, avg_overall = excluded.avg_overall, updated_at = now();
  return null;
end $$;
revoke all on function public.refresh_branch_rating_stats() from public, anon, authenticated;

-- ───────── Favoriler (mekân ya da yemek) ─────────
create table public.favorites (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  branch_id   uuid references public.branches(id) on delete cascade,
  dish_id     uuid references public.dishes(id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint favorites_one_target check (num_nonnulls(branch_id, dish_id) = 1)
);
create unique index favorites_branch_unique on public.favorites (user_id, branch_id) where branch_id is not null;
create unique index favorites_dish_unique   on public.favorites (user_id, dish_id)   where dish_id is not null;

create trigger reviews_guard   before insert or update on public.reviews for each row execute function public.reviews_guard();
create trigger ratings_guard   before insert or update on public.ratings for each row execute function public.ratings_guard();
create trigger ratings_stats   after insert or update or delete on public.ratings for each row execute function public.refresh_branch_rating_stats();
