-- ══════════════════════════════════════════════════════════════════════════════
-- NEYSEK? — Supabase (PostgreSQL) veritabanı şeması
-- ══════════════════════════════════════════════════════════════════════════════
-- Bu dosya, supabase/migrations/ klasöründeki 16 şema dosyasının sırasıyla birleştirilmiş hâlidir.
--
-- İçerik : tablolar, türler, görünümler, işlevler, tetikleyiciler, satır düzeyi güvenlik (RLS) kuralları.
-- İçermez: kullanıcı verisi, işletme/menü verisi, proje adresi, anahtar ya da şifre.
--
-- Kullanım: BOŞ bir Supabase projesinde SQL Editor'e yapıştırılıp bir kez çalıştırılır
--           (ya da dosyalar supabase/migrations/ klasöründen sırasıyla uygulanır).
--           Supabase'in hazır şemalarına (auth, storage) dayanır; düz PostgreSQL'de tek başına çalışmaz.
--
-- Tablolar (public): restaurants, branches, menu_sources, menu_categories, dishes, dish_prices, menu_fees,
--   media_assets, image_mappings, verification_sources, branch_verifications, profiles, favorites, ratings,
--   reviews, public_reviews, rating_reports, branch_rating_stats, day_plans, meal_plan_items, expenses,
--   consent_records, admin_audit_log, delivery_platforms, restaurant_delivery_links
-- ══════════════════════════════════════════════════════════════════════════════



-- ──────────────────────────────────────────────────────────────────────────────
-- 20261126000100_catalog.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- NEYSEK · 001 · Restoran kataloğu (restoranlar, şubeler, menü kaynakları, kategoriler, yemekler, fiyatlar, görseller)
-- DURUM: CANLI VERİ TABANINA UYGULANMADI. Uygulamak için kullanıcı onayı gerekir.
-- Bu dosyada proje URL'si, proje kimliği, anahtar veya gerçek kullanıcı verisi YOKTUR.
--
-- Veri kuralları:
--  * Fiyat bilinmiyorsa satır YOKTUR (tahmini fiyat girilmez). Her fiyat bir kaynağa ve gözlem tarihine bağlıdır.
--  * Alerjen bilgisi yoksa allergen_status = 'unknown' ve liste boştur. "Güvenli/içermez" durumu tanımlı DEĞİLDİR.
--  * Her menü kaydı bir bilgi kaynağına (menu_sources) bağlıdır; son doğrulama tarihi verified_at'tir.
--  * Görsel eşleştirmesi: kütüphanedeki temsili görsel ya da İZİNLİ gerçek fotoğraf. Temsili olan açıkça işaretlenir.

create type public.venue_category  as enum ('restaurant', 'cafe', 'fast_food', 'food_court');
create type public.record_status   as enum ('draft', 'published', 'archived');
-- restaurant: işletmenin kendi yayını · team: NEYSEK ekibinin doğrulaması · community: kullanıcı katkısı · municipal/news: belediye kararı / haber
create type public.source_kind     as enum ('restaurant', 'team', 'community', 'municipal', 'news', 'osm', 'gustu');
create type public.allergen_status as enum ('listed', 'unknown');
create type public.osm_element     as enum ('node', 'way', 'relation');

-- AB'nin 14 alerjeni (kaynaktaki sözlükle aynı anahtarlar)
create function public.valid_allergens(a text[]) returns boolean
language sql immutable set search_path = '' as $$
  select a <@ array['gluten','crustaceans','eggs','fish','peanuts','soybeans','milk','tree_nuts',
                    'celery','mustard','sesame','sulphites','lupin','molluscs']::text[]
$$;

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Editör rolü YALNIZ app_metadata.roles alanından okunur (kullanıcı user_metadata'yı değiştirebilir, o kullanılmaz)
create function public.is_editor() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((auth.jwt() -> 'app_metadata' -> 'roles') ? 'editor', false)
$$;

-- Gelecek tarihli doğrulama / gözlem tarihi kabul edilmez
create function public.no_future_dates() returns trigger
language plpgsql set search_path = '' as $$
declare
  v timestamptz;
begin
  foreach v in array array[
    case when tg_table_name in ('menu_sources','dish_prices') then (to_jsonb(new)->>'verified_at')::timestamptz end,
    case when tg_table_name = 'menu_sources' then (to_jsonb(new)->>'captured_at')::timestamptz end,
    case when tg_table_name = 'dish_prices'  then (to_jsonb(new)->>'observed_at')::timestamptz end
  ] loop
    if v is not null and v > now() + interval '5 minutes' then
      raise exception 'Gelecek tarihli doğrulama/gözlem kaydı kabul edilmez (%).', tg_table_name using errcode = '22007';
    end if;
  end loop;
  return new;
end $$;

-- ───────── Restoranlar (işletme / marka) ─────────
create table public.restaurants (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  brand       text check (brand is null or char_length(brand) <= 120),
  website     text check (website is null or website ~ '^https://[^\s]+$'),
  status      public.record_status not null default 'draft',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ───────── Şubeler (fiziksel mekân; OSM ile eşleşir) ─────────
create table public.branches (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  uuid not null references public.restaurants(id) on delete cascade,
  name           text not null check (char_length(btrim(name)) between 1 and 120),
  category       public.venue_category not null,
  osm_type       public.osm_element,
  osm_id         bigint check (osm_id is null or osm_id > 0),
  osm_ref        text generated always as (
                   case osm_type when 'node' then 'node/' when 'way' then 'way/' when 'relation' then 'relation/' end || osm_id::text
                 ) stored,
  -- Koordinat yalnız doğrulanmış bir kaynaktan (OSM) geliyorsa; adres-only şubelerde NULL (uydurulmaz)
  lat            double precision check (lat between -90 and 90),
  lon            double precision check (lon between -180 and 180),
  address        text check (address is null or char_length(address) <= 300),
  neighbourhood  text check (neighbourhood is null or char_length(neighbourhood) <= 120),
  district       text check (district is null or char_length(district) <= 120),
  city           text check (city is null or char_length(city) <= 120),
  cuisines       text[] not null default '{}' check (cardinality(cuisines) <= 12),
  -- OSM opening_hours biçimi; bilinmiyorsa NULL (açık/kapalı iddiası yapılmaz)
  opening_hours  text check (opening_hours is null or char_length(opening_hours) <= 255),
  osm_synced_at  timestamptz,
  status         public.record_status not null default 'draft',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint branches_osm_pair check ((osm_type is null) = (osm_id is null)),
  constraint branches_latlon_pair check ((lat is null) = (lon is null)),
  constraint branches_osm_unique unique (osm_type, osm_id)
);
create index branches_restaurant_idx on public.branches (restaurant_id);
create index branches_geo_idx on public.branches (lat, lon);

-- ───────── Menü bilgi kaynakları ve son doğrulama ─────────
create table public.menu_sources (
  id           uuid primary key default gen_random_uuid(),
  branch_id    uuid not null references public.branches(id) on delete cascade,
  kind         public.source_kind not null,
  url          text check (url is null or url ~ '^https://[^\s]+$'),
  description  text check (description is null or char_length(description) <= 500),
  captured_at  timestamptz not null default now(),
  -- NULL = doğrulanmadı. Doğrulayan kişi yalnız iç kayıt içindir (dışarıya açılmaz).
  verified_at  timestamptz,
  verified_by  uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint menu_sources_verified_pair check (verified_at is not null or verified_by is null)
);
create index menu_sources_branch_idx on public.menu_sources (branch_id);

-- ───────── Menü kategorileri ─────────
create table public.menu_categories (
  id         uuid primary key default gen_random_uuid(),
  branch_id  uuid not null references public.branches(id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  position   smallint not null default 0 check (position between 0 and 999),
  constraint menu_categories_unique unique (branch_id, name)
);

-- ───────── Yemekler ─────────
create table public.dishes (
  id               uuid primary key default gen_random_uuid(),
  branch_id        uuid not null references public.branches(id) on delete cascade,
  category_id      uuid references public.menu_categories(id) on delete set null,
  source_id        uuid not null references public.menu_sources(id) on delete restrict,
  name             text not null check (char_length(btrim(name)) between 1 and 120),
  description      text check (description is null or char_length(description) <= 500),
  diet_tags        text[] not null default '{}' check (cardinality(diet_tags) <= 12),
  allergens        text[] not null default '{}' check (public.valid_allergens(allergens)),
  allergen_status  public.allergen_status not null default 'unknown',
  is_available     boolean not null default true,
  status           public.record_status not null default 'draft',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- "unknown" iken alerjen listesi boş olmak zorunda; "listed" iken en az bir alerjen olmalı
  constraint dishes_allergen_consistency check (
    (allergen_status = 'unknown' and cardinality(allergens) = 0) or
    (allergen_status = 'listed'  and cardinality(allergens) > 0)
  )
);
create index dishes_branch_idx on public.dishes (branch_id);

-- ───────── Fiyatlar (geçmişiyle; her fiyat kaynaklı ve tarihli) ─────────
create table public.dish_prices (
  id           uuid primary key default gen_random_uuid(),
  dish_id      uuid not null references public.dishes(id) on delete cascade,
  source_id    uuid not null references public.menu_sources(id) on delete restrict,
  -- kuruş; 0 < fiyat ≤ 100.000 ₺
  price_kurus  integer not null check (price_kurus > 0 and price_kurus <= 10000000),
  currency     char(3) not null default 'TRY' check (currency = 'TRY'),
  observed_at  timestamptz not null,
  verified_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index dish_prices_latest_idx on public.dish_prices (dish_id, observed_at desc);

-- ───────── Görsel eşleştirmeleri ─────────
create table public.image_mappings (
  id            uuid primary key default gen_random_uuid(),
  dish_id       uuid not null unique references public.dishes(id) on delete cascade,
  -- library: uygulamadaki temsili görsel anahtarı · licensed_photo: kullanım izni belgelenmiş gerçek fotoğraf
  kind          text not null check (kind in ('library', 'licensed_photo')),
  library_key   text check (library_key is null or library_key ~ '^[a-z0-9-]+__[a-z0-9-]+$'),
  photo_url     text check (photo_url is null or photo_url ~ '^https://[^\s]+$'),
  licensed      boolean not null default false,
  license_note  text check (license_note is null or char_length(license_note) <= 300),
  is_representative boolean generated always as (kind = 'library') stored,
  created_at    timestamptz not null default now(),
  constraint image_mappings_kind check (
    (kind = 'library' and library_key is not null and photo_url is null) or
    (kind = 'licensed_photo' and photo_url is not null and licensed and license_note is not null)
  )
);

-- Güncel fiyat (RLS'ye uyar: security_invoker)
create view public.current_dish_prices with (security_invoker = true) as
  select distinct on (dish_id) dish_id, price_kurus, currency, observed_at, verified_at, source_id
  from public.dish_prices
  order by dish_id, observed_at desc;

create trigger restaurants_updated before update on public.restaurants for each row execute function public.set_updated_at();
create trigger branches_updated    before update on public.branches    for each row execute function public.set_updated_at();
create trigger dishes_updated      before update on public.dishes      for each row execute function public.set_updated_at();
create trigger menu_sources_dates  before insert or update on public.menu_sources for each row execute function public.no_future_dates();
create trigger dish_prices_dates   before insert or update on public.dish_prices  for each row execute function public.no_future_dates();


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261126000200_community.sql
-- ──────────────────────────────────────────────────────────────────────────────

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


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261126000300_rls.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- NEYSEK · 003 · Satır düzeyi güvenlik (RLS) ve yetkiler
-- DURUM: CANLI VERİ TABANINA UYGULANMADI.
--
-- İlke: İstemci veri tabanına doğrudan bağlanmaz; NEYSEK backend'i bağlanır. RLS yine de her tabloda açıktır
-- (ikinci savunma hattı). Herkese açık okuma yalnız "published" kayıtlar içindir. Katalog yazma yalnız editör
-- rolüyle (app_metadata.roles ∋ 'editor'). Kullanıcı yalnız kendi yorum/puan/favori kayıtlarını yönetir.

alter table public.restaurants          enable row level security;
alter table public.branches             enable row level security;
alter table public.menu_sources         enable row level security;
alter table public.menu_categories      enable row level security;
alter table public.dishes               enable row level security;
alter table public.dish_prices          enable row level security;
alter table public.image_mappings       enable row level security;
alter table public.reviews              enable row level security;
alter table public.ratings              enable row level security;
alter table public.branch_rating_stats  enable row level security;
alter table public.favorites            enable row level security;

-- Yayındaki şube mi? (alt tablolar için ortak kontrol). SECURITY DEFINER: branches politikası içinden
-- çağrıldığında RLS özyinelemesine girmemesi için. Yalnız evet/hayır döner, veri açmaz.
create function public.branch_is_public(b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.branches br join public.restaurants r on r.id = br.restaurant_id
    where br.id = b and br.status = 'published' and r.status = 'published'
  )
$$;

-- ───────── Katalog: herkes yayındakini okur, editör yönetir ─────────
create policy restaurants_read on public.restaurants for select to anon, authenticated
  using (status = 'published' or public.is_editor());
create policy branches_read on public.branches for select to anon, authenticated
  using (public.branch_is_public(id) or public.is_editor());
create policy menu_sources_read on public.menu_sources for select to anon, authenticated
  using (public.branch_is_public(branch_id) or public.is_editor());
create policy menu_categories_read on public.menu_categories for select to anon, authenticated
  using (public.branch_is_public(branch_id) or public.is_editor());
create policy dishes_read on public.dishes for select to anon, authenticated
  using ((status = 'published' and public.branch_is_public(branch_id)) or public.is_editor());
create policy dish_prices_read on public.dish_prices for select to anon, authenticated
  using (exists (select 1 from public.dishes d where d.id = dish_id and d.status = 'published' and public.branch_is_public(d.branch_id)) or public.is_editor());
create policy image_mappings_read on public.image_mappings for select to anon, authenticated
  using (exists (select 1 from public.dishes d where d.id = dish_id and d.status = 'published' and public.branch_is_public(d.branch_id)) or public.is_editor());

create policy restaurants_edit     on public.restaurants     for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy branches_edit        on public.branches        for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy menu_sources_edit    on public.menu_sources    for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy menu_categories_edit on public.menu_categories for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy dishes_edit          on public.dishes          for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy dish_prices_edit     on public.dish_prices     for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy image_mappings_edit  on public.image_mappings  for all to authenticated using (public.is_editor()) with check (public.is_editor());

-- ───────── Yorumlar: onaylı olanları herkes, kendi yorumunu sahibi görür ─────────
create policy reviews_read on public.reviews for select to anon, authenticated
  using (status = 'approved' or user_id = (select auth.uid()) or public.is_editor());
create policy reviews_insert on public.reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and public.branch_is_public(branch_id));
create policy reviews_update on public.reviews for update to authenticated
  using (user_id = (select auth.uid()) or public.is_editor())
  with check (user_id = (select auth.uid()) or public.is_editor());
create policy reviews_delete on public.reviews for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_editor());

-- ───────── Puanlar: bireysel puanı yalnız sahibi görür; özet herkese açık ─────────
create policy ratings_own on public.ratings for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.branch_is_public(branch_id));
create policy rating_stats_read on public.branch_rating_stats for select to anon, authenticated
  using (public.branch_is_public(branch_id));

-- ───────── Favoriler: yalnız sahibi ─────────
create policy favorites_own on public.favorites for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ───────── Yetkiler: anon yalnız okur; yazma yetkisi tablo bazında ve RLS'ye tabidir ─────────
revoke insert, update, delete, truncate on all tables in schema public from anon;
revoke truncate on all tables in schema public from authenticated;
revoke insert, update, delete on public.branch_rating_stats from authenticated;
grant select on public.current_dish_prices to anon, authenticated;


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261126000400_verification.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- NEYSEK · 004 · İşletme doğrulama kayıtları (Aşama 4.4)
-- DURUM: CANLI VERİ TABANINA UYGULANMADI.
-- Her şube için doğrulama durumu, dayanağı, son kontrol tarihi ve kaynakları tutulur.
-- Arayüz yalnız status = 'verified' olan ve yayındaki şubeleri gösterir.

create type public.verification_status as enum ('verified', 'pending', 'rejected');
create type public.verification_basis  as enum ('official_site', 'municipal', 'delivery_platform', 'directory', 'osm_only', 'field_visit');

create table public.branch_verifications (
  branch_id    uuid primary key references public.branches(id) on delete cascade,
  status       public.verification_status not null default 'pending',
  basis        public.verification_basis not null,
  checked_at   date not null,
  -- elenen/bekleyen kayıtlar için gerekçe (ör. "adres çelişkisi", "bağımsız kaynak yok")
  reason       text check (reason is null or char_length(reason) <= 500),
  updated_at   timestamptz not null default now(),
  constraint branch_verifications_reason check (status = 'verified' or reason is not null),
  -- "yalnız OSM" dayanağıyla doğrulandı denemez
  constraint branch_verifications_basis check (status <> 'verified' or basis not in ('osm_only', 'directory'))
);

create table public.verification_sources (
  id           uuid primary key default gen_random_uuid(),
  branch_id    uuid not null references public.branches(id) on delete cascade,
  kind         text not null check (kind in ('official_site', 'municipal', 'news', 'delivery_platform', 'directory', 'osm')),
  url          text not null check (url ~ '^https://[^\s]+$'),
  title        text not null check (char_length(title) between 1 and 200),
  note         text check (note is null or char_length(note) <= 500),
  accessed_at  date not null,
  published_at text check (published_at is null or published_at ~ '^\d{4}-\d{2}(-\d{2})?$')
);
create index verification_sources_branch_idx on public.verification_sources (branch_id);

-- Kaynağın fiyat tarihi yalnız ay düzeyinde biliniyorsa gün uydurulmaz
alter table public.dish_prices add column observed_precision text not null default 'day' check (observed_precision in ('day', 'month'));

create trigger branch_verifications_updated before update on public.branch_verifications for each row execute function public.set_updated_at();
create function public.no_future_checked_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.checked_at > current_date then
    raise exception 'Gelecek tarihli kontrol kabul edilmez.' using errcode = '22007';
  end if;
  return new;
end $$;
create trigger branch_verifications_dates before insert or update on public.branch_verifications for each row execute function public.no_future_checked_at();

alter table public.branch_verifications enable row level security;
alter table public.verification_sources enable row level security;

-- Herkese açık okuma: yalnız doğrulanmış ve yayındaki şubeler
create policy branch_verifications_read on public.branch_verifications for select to anon, authenticated
  using ((status = 'verified' and public.branch_is_public(branch_id)) or public.is_editor());
create policy verification_sources_read on public.verification_sources for select to anon, authenticated
  using (exists (select 1 from public.branch_verifications v where v.branch_id = verification_sources.branch_id and v.status = 'verified')
         and public.branch_is_public(branch_id) or public.is_editor());
create policy branch_verifications_edit on public.branch_verifications for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy verification_sources_edit on public.verification_sources for all to authenticated using (public.is_editor()) with check (public.is_editor());
revoke insert, update, delete, truncate on public.branch_verifications, public.verification_sources from anon;


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261126000500_private_helpers.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- NEYSEK · 005 · Güvenlik denetimi düzeltmesi (Supabase linter 0028/0029)
-- branch_is_public SECURITY DEFINER olduğu için public şemada /rest/v1/rpc üzerinden çağrılabiliyordu.
-- API'ye açık olmayan "private" şemasına taşınır; politikalar yalnız oradan çağırır.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create function private.branch_is_public(b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.branches br join public.restaurants r on r.id = br.restaurant_id
    where br.id = b and br.status = 'published' and r.status = 'published'
  )
$$;
revoke all on function private.branch_is_public(uuid) from public;
grant execute on function private.branch_is_public(uuid) to anon, authenticated, service_role;

alter policy branches_read        on public.branches        using (private.branch_is_public(id) or public.is_editor());
alter policy menu_sources_read    on public.menu_sources    using (private.branch_is_public(branch_id) or public.is_editor());
alter policy menu_categories_read on public.menu_categories using (private.branch_is_public(branch_id) or public.is_editor());
alter policy dishes_read          on public.dishes          using ((status = 'published' and private.branch_is_public(branch_id)) or public.is_editor());
alter policy dish_prices_read     on public.dish_prices     using (exists (select 1 from public.dishes d where d.id = dish_id and d.status = 'published' and private.branch_is_public(d.branch_id)) or public.is_editor());
alter policy image_mappings_read  on public.image_mappings  using (exists (select 1 from public.dishes d where d.id = dish_id and d.status = 'published' and private.branch_is_public(d.branch_id)) or public.is_editor());
alter policy reviews_insert       on public.reviews         with check (user_id = (select auth.uid()) and private.branch_is_public(branch_id));
alter policy ratings_own          on public.ratings         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and private.branch_is_public(branch_id));
alter policy rating_stats_read    on public.branch_rating_stats using (private.branch_is_public(branch_id));
alter policy branch_verifications_read on public.branch_verifications using ((status = 'verified' and private.branch_is_public(branch_id)) or public.is_editor());
alter policy verification_sources_read on public.verification_sources using ((exists (select 1 from public.branch_verifications v where v.branch_id = verification_sources.branch_id and v.status = 'verified') and private.branch_is_public(branch_id)) or public.is_editor());

drop function public.branch_is_public(uuid);


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261126000600_perf_policies.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- NEYSEK · 006 · Performans denetimi düzeltmesi (Supabase linter 0001, 0006)
-- 1) Editör "FOR ALL" politikaları okuma politikasıyla çakışıyordu (iki izinli SELECT politikası).
--    Okuma zaten "or is_editor()" içerdiği için editör politikaları yalnız yazma işlemlerine bölünür.
-- 2) Yabancı anahtarlara eksik indeksler eklenir.

do $$
declare
  t text;
begin
  foreach t in array array['restaurants','branches','menu_sources','menu_categories','dishes',
                           'dish_prices','image_mappings','branch_verifications','verification_sources'] loop
    execute format('drop policy %I on public.%I', t || '_edit', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_editor())', t || '_ins', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.is_editor()) with check (public.is_editor())', t || '_upd', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_editor())', t || '_del', t);
  end loop;
end $$;

create index dish_prices_source_idx      on public.dish_prices (source_id);
create index dishes_category_idx         on public.dishes (category_id);
create index dishes_source_idx           on public.dishes (source_id);
create index favorites_branch_idx        on public.favorites (branch_id);
create index favorites_dish_idx          on public.favorites (dish_id);
create index menu_sources_verified_by_idx on public.menu_sources (verified_by);
create index ratings_user_idx            on public.ratings (user_id);
create index reviews_user_idx            on public.reviews (user_id);


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261126000700_price_status_fees.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- NEYSEK · 007 · Aşama 4.5 veri kalitesi
-- 1) Menü kaynağının fiyat durumu: 'current' = işletmenin kendi yayınladığı menüde erişim tarihinde görülen fiyat;
--    'unconfirmed' = işletmeden teyit edilmemiş (ör. haber) → bütçe önerilerinde kullanılmaz.
-- 2) İşletmenin yayınladığı ek ücretler (servis ücreti vb.) — bütçe hesabına eklenir.
-- 3) budget_dish_prices: bütçe hesabının kullanacağı tek görünüm (yalnız 'current' fiyatlar + ek ücret toplamı).

alter table public.menu_sources
  add column price_status text not null default 'unconfirmed' check (price_status in ('current', 'unconfirmed'));

create table public.menu_fees (
  id           uuid primary key default gen_random_uuid(),
  branch_id    uuid not null references public.branches(id) on delete cascade,
  source_id    uuid not null references public.menu_sources(id) on delete restrict,
  label        text not null check (char_length(btrim(label)) between 1 and 80),
  amount_kurus integer not null check (amount_kurus > 0 and amount_kurus <= 10000000),
  per          text not null check (per in ('item', 'person', 'order', 'unspecified')),
  note         text check (note is null or char_length(note) <= 500),
  created_at   timestamptz not null default now()
);
create index menu_fees_branch_idx on public.menu_fees (branch_id);
create index menu_fees_source_idx on public.menu_fees (source_id);

alter table public.menu_fees enable row level security;
create policy menu_fees_read on public.menu_fees for select to anon, authenticated
  using (private.branch_is_public(branch_id) or public.is_editor());
create policy menu_fees_ins on public.menu_fees for insert to authenticated with check (public.is_editor());
create policy menu_fees_upd on public.menu_fees for update to authenticated using (public.is_editor()) with check (public.is_editor());
create policy menu_fees_del on public.menu_fees for delete to authenticated using (public.is_editor());
revoke insert, update, delete, truncate on public.menu_fees from anon;
revoke truncate on public.menu_fees from authenticated;

create view public.budget_dish_prices with (security_invoker = true) as
  select p.dish_id, p.price_kurus,
         coalesce((select sum(f.amount_kurus) from public.menu_fees f
                    join public.dishes d2 on d2.id = p.dish_id
                   where f.branch_id = d2.branch_id), 0)::integer as extra_fee_kurus,
         p.observed_at, p.observed_precision, p.source_id
  from public.current_dish_prices c
  join public.dish_prices p on p.dish_id = c.dish_id and p.observed_at = c.observed_at and p.source_id = c.source_id
  join public.menu_sources s on s.id = p.source_id
  where s.price_status = 'current';
grant select on public.budget_dish_prices to anon, authenticated;


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261126000800_revoke_view_writes.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- NEYSEK · 008 · Supabase varsayılan yetkileri yeni görünüme anon/authenticated için yazma izni veriyordu.
-- Görünüm birleşim içerdiği için zaten güncellenemez ve RLS altındadır; yine de yetkiler açıkça kaldırılır (derinlemesine savunma).
revoke insert, update, delete, truncate on public.budget_dish_prices, public.current_dish_prices from anon, authenticated;


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261126000900_presentation_keys.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- NEYSEK · 009 · Aşama 4.9: uygulamanın Supabase'den okuyabilmesi için kalıcı anahtarlar ve sunum alanları
-- branches.slug / dishes.slug: uygulamadaki kalıcı kimlikler (favoriler, harcamalar bunlara bağlı; yeniden aktarımda değişmez)
-- branch_label: aynı markanın şubesini ayırt eden kısa ad · student_priority: öğrenci önceliği sıralaması
-- cover_key / cover_needed: kalıcı TEMSİLİ kapak eşlemesi ya da eksik görsel türü
-- menu_sources.title / price_date: kaynağın başlığı ve KAYNAKTA yazan fiyat tarihi (yoksa null — erişim tarihi fiyat tarihi sayılmaz)

alter table public.branches
  add column slug text unique check (slug is null or (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80)),
  add column branch_label text check (branch_label is null or char_length(btrim(branch_label)) between 1 and 80),
  add column student_priority smallint not null default 2 check (student_priority between 1 and 3),
  add column cover_key text check (cover_key is null or cover_key ~ '^[a-z0-9-]+__[a-z0-9-]+$'),
  add column cover_needed text check (cover_needed is null or char_length(cover_needed) <= 80),
  add constraint branches_cover_one check (cover_key is null or cover_needed is null);

alter table public.menu_sources
  add column title text check (title is null or char_length(title) <= 200),
  add column price_date text check (price_date is null or price_date ~ '^\d{4}-\d{2}(-\d{2})?$');

alter table public.dishes
  add column slug text unique check (slug is null or (slug ~ '^[a-z0-9_-]+$' and char_length(slug) <= 160));


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261126001000_item_positions.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- NEYSEK · 010 · Menü ürünlerinin ve doğrulama kaynaklarının kaynaktaki SIRASI
--
-- Sorun (Aşama 4.9): dishes ve verification_sources tablolarında sıra bilgisi yoktu. Kimlikler rastgele (gen_random_uuid)
-- olduğu için "kimliğe göre sırala" ürünleri kategori içinde karışık, doğrulama kaynaklarını da rastgele sırada
-- döndürüyordu (ör. şubenin ana kaynağı yerine OSM kaydı ilk sırada). İçerik doğruydu; yalnız sıra kayboluyordu.
--
-- Çözüm: işletmenin menüsündeki / doğrulama listesindeki sırayı saklayan `position` sütunu.
alter table public.dishes
  add column position smallint not null default 0 check (position >= 0);
alter table public.verification_sources
  add column position smallint not null default 0 check (position >= 0);

comment on column public.dishes.position is 'Ürünün işletme menüsündeki sırası (0 = ilk). Menü bu sırayla gösterilir.';
comment on column public.verification_sources.position is 'Kaynağın doğrulama listesindeki sırası (0 = ana kaynak).';


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261127001100_user_accounts.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- NEYSEK · 011 · Kullanıcı hesabı verileri (Aşama 6)
-- Kapsam: profil ve ayarlar, belge görüntüleme/kabul kayıtları, günlük plan, harcamalar, öğün planı kalemleri,
--         kendi hesabını silme. Mevcut tablolar korunur: favoriler için 002'deki public.favorites kullanılır.
--
-- Güvenlik ilkeleri
--  * Her tabloda RLS açık; yalnız sahibi okur/yazar: user_id = auth.uid() (istemcinin gönderdiği user_id'ye güvenilmez,
--    ekleme sırasında tetikleyici auth.uid() ile EZER, güncellemede değiştirilemez).
--  * anon rolü bu tablolara hiçbir şey yapamaz. Rol/yetki sütunu YOKTUR; editör yetkisi yalnız app_metadata'dan gelir.
--  * Şifre, jeton, telefon, T.C. kimlik no, doğum tarihi, adres, alerji/kaçınılan içerik SAKLANMAZ.
--  * Kayıt tarihleri (created_at) sunucu saatidir; istemci geçmişe/geleceğe tarih atamaz (aktarımda en fazla bugün).

-- ───────── Ortak yardımcılar ─────────
create function public.owner_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Yalnız uygulama rolleri için (PostgREST: anon/authenticated). Sistem işlemleri (ör. panelden kullanıcı silme
  -- sırasındaki zincirleme güncellemeler) etkilenmez.
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if auth.uid() is null then
    raise exception 'Oturum gerekli.' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
  elsif new.user_id is distinct from old.user_id then
    raise exception 'Kaydın sahibi değiştirilemez.' using errcode = '42501';
  end if;
  return new;
end $$;

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

-- ───────── Profil ve ayarlar (kullanıcı başına tek satır) ─────────
create table public.profiles (
  user_id          uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name     text check (display_name is null or char_length(btrim(display_name)) between 2 and 30),
  region           text check (region is null or region ~ '^[a-z0-9-]{1,40}$'),
  budget_period    text not null default 'daily' check (budget_period in ('daily', 'weekly')),
  daily_budget_kurus  integer check (daily_budget_kurus is null or daily_budget_kurus between 100 and 10000000),
  weekly_budget_kurus integer check (weekly_budget_kurus is null or weekly_budget_kurus between 700 and 70000000),
  cuisines         text[] not null default '{}'
                   check (cuisines <@ array['turkish','world','fastfood','vegetarian','chicken','meat','economic','homestyle','soup','cafe']::text[]),
  meal_template    jsonb not null default '[]'::jsonb,
  onboarding_step  text not null default 'privacy'
                   check (onboarding_step in ('privacy', 'location', 'budget', 'prefs', 'done')),
  onboarded_at     timestamptz,
  -- Uygulama tercihleri (ör. konumu yalnız cihazda kullan). Küçük, düz nesne; anahtarlar uygulamada sabittir.
  settings         jsonb not null default '{}'::jsonb
                   check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) <= 2048),
  -- Cihazdaki verilerin hesaba aktarımı: kullanıcı kararı ve zamanı (aktarım yalnız kullanıcı onayıyla yapılır)
  local_import     text check (local_import is null or local_import in ('imported', 'declined')),
  local_import_at  timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ───────── Gizlilik belgeleri: görüntüleme / kabul / açık rıza kayıtları (yalnız ekleme) ─────────
-- Aydınlatma ve gizlilik metni için "onay" istenmez; yalnız kullanıcıya gösterildiği kaydedilir (KVKK: aydınlatma
-- ilgili kişinin onayına bağlı değildir). Kullanım koşulları hesap sözleşmesidir: 'accepted'. Açık rıza ayrı belgedir,
-- isteğe bağlıdır, varsayılan olarak verilmez ve geri alınabilir: 'granted' / 'revoked'.
create table public.consent_records (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  document    text not null check (document in ('aydinlatma', 'gizlilik', 'kullanim_kosullari', 'acik_riza_yapay_zeka')),
  version     text not null check (version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(\.[0-9]{1,3})?$'),
  action      text not null check (action in ('shown', 'accepted', 'granted', 'revoked')),
  created_at  timestamptz not null default now(),
  constraint consent_action_fits_document check (
    (document in ('aydinlatma', 'gizlilik') and action = 'shown')
    or (document = 'kullanim_kosullari' and action = 'accepted')
    or (document = 'acik_riza_yapay_zeka' and action in ('granted', 'revoked'))
  )
);
create index consent_records_user_idx on public.consent_records (user_id, document, created_at desc);

create function public.consent_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.created_at := now();
  return new;
end $$;

-- ───────── Günlük plan: bütçe ve öğünlere ayrılan tutarlar ─────────
create table public.day_plans (
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day           date not null check (day >= date '2024-01-01'),
  budget_kurus  integer not null check (budget_kurus between 0 and 10000000),
  meals         jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (user_id, day)
);

-- Öğün listesi doğrulaması: en çok 12 öğün; her biri {id, name, kind, planned}
create function public.valid_meals(m jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  e jsonb;
begin
  if m is null or jsonb_typeof(m) <> 'array' or jsonb_array_length(m) > 12 then
    return false;
  end if;
  for e in select * from jsonb_array_elements(m) loop
    if jsonb_typeof(e) <> 'object'
       or (select count(*) from jsonb_object_keys(e) k where k not in ('id', 'name', 'kind', 'planned')) > 0
       or jsonb_typeof(e -> 'id') <> 'string' or char_length(e ->> 'id') not between 1 and 40
       or jsonb_typeof(e -> 'name') <> 'string' or char_length(btrim(e ->> 'name')) not between 1 and 40
       or coalesce(e ->> 'kind', '') not in ('breakfast', 'lunch', 'dinner', 'coffee', 'snack', 'reserve', 'custom')
       or jsonb_typeof(e -> 'planned') <> 'number'
       or (e ->> 'planned')::numeric <> trunc((e ->> 'planned')::numeric)
       or (e ->> 'planned')::numeric not between 0 and 10000000 then
      return false;
    end if;
  end loop;
  return true;
end $$;

alter table public.day_plans add constraint day_plans_meals_valid check (public.valid_meals(meals));
alter table public.profiles add constraint profiles_template_valid check (public.valid_meals(meal_template));

-- ───────── Öğün planı kalemleri: seçilen yemek (kayıt anındaki fiyatın anlık görüntüsü) ─────────
-- Plandaki kalem HARCAMA SAYILMAZ. Harcamaya dönüştürülünce status = 'eaten' ve expense_id dolar.
create table public.meal_plan_items (
  id                uuid primary key,
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day               date not null check (day >= date '2024-01-01'),
  meal_key          text not null check (char_length(meal_key) between 1 and 40),
  dish_name         text not null check (char_length(btrim(dish_name)) between 1 and 120),
  venue_name        text not null check (char_length(btrim(venue_name)) between 1 and 120),
  venue_ref         text check (venue_ref is null or venue_ref ~ '^[a-z0-9:_-]{1,120}$'),
  dish_ref          text check (dish_ref is null or char_length(dish_ref) between 1 and 160),
  addon_name        text check (addon_name is null or char_length(btrim(addon_name)) between 1 and 120),
  addon_ref         text check (addon_ref is null or char_length(addon_ref) between 1 and 160),
  addon_price_kurus integer check (addon_price_kurus is null or addon_price_kurus between 1 and 10000000),
  price_kurus       integer not null check (price_kurus between 1 and 10000000),
  price_checked_at  date,
  fee_label         text check (fee_label is null or char_length(fee_label) between 1 and 60),
  fee_kurus         integer check (fee_kurus is null or fee_kurus between 1 and 1000000),
  source            text not null default 'menu' check (source in ('assistant', 'menu', 'import')),
  status            text not null default 'planned' check (status in ('planned', 'eaten')),
  expense_id        uuid,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint meal_item_addon_complete check (num_nulls(addon_name, addon_price_kurus) in (0, 2)),
  constraint meal_item_fee_complete   check (num_nulls(fee_label, fee_kurus) in (0, 2)),
  constraint meal_item_eaten_has_expense check ((status = 'eaten') = (expense_id is not null))
);
create index meal_plan_items_user_day_idx on public.meal_plan_items (user_id, day);

-- ───────── Harcamalar ─────────
create table public.expenses (
  id            uuid primary key,              -- istemci üretir: aynı kayıt iki kez gönderilirse çoğalmaz
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day           date not null check (day >= date '2024-01-01'),
  meal_key      text not null check (char_length(meal_key) between 1 and 40),
  amount_kurus  integer not null check (amount_kurus between 1 and 10000000),
  label         text check (label is null or char_length(label) <= 120),
  venue_ref     text check (venue_ref is null or venue_ref ~ '^[a-z0-9:_-]{1,120}$'),
  dish_ref      text check (dish_ref is null or char_length(dish_ref) between 1 and 160),
  plan_item_id  uuid references public.meal_plan_items(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index expenses_user_day_idx on public.expenses (user_id, day desc);
create index expenses_plan_item_idx on public.expenses (plan_item_id);

alter table public.meal_plan_items
  add constraint meal_plan_items_expense_fk foreign key (expense_id) references public.expenses(id) on delete set null
  deferrable initially deferred;
create index meal_plan_items_expense_idx on public.meal_plan_items (expense_id);

-- Gelecek tarihli harcama yok (en çok yarın: saat dilimi farkı payı); plan kalemi en çok 60 gün ileri.
create function public.user_dates_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'expenses' and new.day > current_date + 1 then
    raise exception 'Gelecek tarihli harcama kaydedilemez.' using errcode = '22007';
  end if;
  if tg_table_name in ('meal_plan_items', 'day_plans') and new.day > current_date + 60 then
    raise exception 'En fazla 60 gün sonrası planlanabilir.' using errcode = '22007';
  end if;
  return new;
end $$;

-- Plan kalemi harcamaya dönüşünce ayrı bağlanmış harcama silinirse kalem tekrar "planlandı" olur
create function public.meal_item_expense_unlinked() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.expense_id is null and old.expense_id is not null then
    new.status := 'planned';
  end if;
  return new;
end $$;

-- ───────── Tetikleyiciler ─────────
create trigger profiles_owner        before insert or update on public.profiles        for each row execute function public.owner_guard();
create trigger profiles_touch        before insert or update on public.profiles        for each row execute function public.touch_updated_at();
create trigger consent_owner         before insert or update on public.consent_records for each row execute function public.owner_guard();
create trigger consent_time          before insert on public.consent_records           for each row execute function public.consent_guard();
create trigger day_plans_owner       before insert or update on public.day_plans       for each row execute function public.owner_guard();
create trigger day_plans_touch       before insert or update on public.day_plans       for each row execute function public.touch_updated_at();
create trigger day_plans_dates       before insert or update on public.day_plans       for each row execute function public.user_dates_guard();
create trigger meal_items_owner      before insert or update on public.meal_plan_items for each row execute function public.owner_guard();
create trigger meal_items_touch      before insert or update on public.meal_plan_items for each row execute function public.touch_updated_at();
create trigger meal_items_dates      before insert or update on public.meal_plan_items for each row execute function public.user_dates_guard();
create trigger meal_items_unlink     before update on public.meal_plan_items           for each row execute function public.meal_item_expense_unlinked();
create trigger expenses_owner        before insert or update on public.expenses        for each row execute function public.owner_guard();
create trigger expenses_touch        before insert or update on public.expenses        for each row execute function public.touch_updated_at();
create trigger expenses_dates        before insert or update on public.expenses        for each row execute function public.user_dates_guard();

-- ───────── RLS: yalnız sahibi ─────────
alter table public.profiles        enable row level security;
alter table public.consent_records enable row level security;
alter table public.day_plans       enable row level security;
alter table public.meal_plan_items enable row level security;
alter table public.expenses        enable row level security;

create policy profiles_own on public.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy day_plans_own on public.day_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy meal_items_own on public.meal_plan_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy expenses_own on public.expenses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Belge kayıtları geçmiştir: okunur ve eklenir; düzenlenmez/silinmez (hesap silinince birlikte silinir)
create policy consent_read on public.consent_records for select to authenticated
  using (user_id = (select auth.uid()));
create policy consent_insert on public.consent_records for insert to authenticated
  with check (user_id = (select auth.uid()));

revoke all on public.profiles, public.consent_records, public.day_plans, public.meal_plan_items, public.expenses from anon;
revoke truncate on public.profiles, public.consent_records, public.day_plans, public.meal_plan_items, public.expenses from authenticated;
revoke update, delete on public.consent_records from authenticated;
revoke all on function public.owner_guard(), public.touch_updated_at(), public.consent_guard(), public.user_dates_guard(),
  public.meal_item_expense_unlinked() from public, anon, authenticated;

-- ───────── Plan kalemini harcamaya dönüştür (tek işlem; RLS geçerli: SECURITY INVOKER) ─────────
create function public.meal_item_to_expense(p_item uuid, p_expense uuid, p_amount integer, p_day date, p_meal_key text, p_label text)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  it public.meal_plan_items;
begin
  select * into it from public.meal_plan_items where id = p_item for update;
  if not found then
    raise exception 'Plan kaydı bulunamadı.' using errcode = 'P0002';
  end if;
  if it.status = 'eaten' then
    return it.expense_id;   -- tekrar gönderim: yeni harcama OLUŞMAZ
  end if;
  insert into public.expenses (id, day, meal_key, amount_kurus, label, venue_ref, dish_ref, plan_item_id)
  values (p_expense, p_day, p_meal_key, p_amount, p_label, it.venue_ref, it.dish_ref, it.id);
  update public.meal_plan_items set status = 'eaten', expense_id = p_expense where id = it.id;
  return p_expense;
end $$;
revoke all on function public.meal_item_to_expense(uuid, uuid, integer, date, text, text) from public, anon;
grant execute on function public.meal_item_to_expense(uuid, uuid, integer, date, text, text) to authenticated;

-- ───────── Kendi hesabını silme ─────────
-- SECURITY DEFINER: yalnız çağıranın KENDİ auth kaydını siler (auth.uid()); başka kimlik parametresi almaz.
-- Bağlı tüm kişisel veriler (profil, belge kayıtları, plan, harcama, favori, puan, yorum) ON DELETE CASCADE ile silinir.
-- Sunucu bu işlevi çağırmadan önce kullanıcının şifresini yeniden doğrular. Yeni yönetim anahtarı gerektirmez.
create function public.delete_own_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Oturum gerekli.' using errcode = '42501';
  end if;
  delete from auth.users where id = me;
end $$;
revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261127001200_delete_account_recent_auth.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- NEYSEK · 012 · Hesap silme yalnız YENİ şifre doğrulamasıyla (Supabase güvenlik denetçisi uyarısına yanıt)
-- DURUM: CANLI VERİTABANINA UYGULANDI (2026-11-27, kullanıcı onayıyla).
-- delete_own_account() REST üzerinden çağrılabildiği için, ele geçirilmiş eski bir jetonla şifre sorulmadan
-- hesap silinebilirdi. Artık jetonun son 5 dakika içinde ŞİFREYLE açılmış bir oturuma ait olması gerekir
-- (JWT "amr" alanı: method = password, timestamp). Sunucu, şifreyi doğrularken açtığı taze oturumun jetonuyla çağırır;
-- yenilenmiş (refresh) eski oturum jetonları bu koşulu sağlamaz.
create or replace function public.delete_own_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  fresh boolean;
begin
  if me is null then
    raise exception 'Oturum gerekli.' using errcode = '42501';
  end if;
  select exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) x
    where x ->> 'method' = 'password'
      and (x ->> 'timestamp') ~ '^[0-9]{1,12}$'
      and (x ->> 'timestamp')::bigint >= extract(epoch from now())::bigint - 300
  ) into fresh;
  if not fresh then
    raise exception 'Hesap silmek için şifre yeniden doğrulanmalı.' using errcode = '42501';
  end if;
  delete from auth.users where id = me;
end $$;
revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261127001300_reviews.sql
-- ──────────────────────────────────────────────────────────────────────────────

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


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261127001400_admin.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- NEYSEK · 014 · Yönetim paneli (Aşama 6.3)
-- DURUM: CANLI VERİTABANINA UYGULANDI (2026-11-28, kullanıcı onayıyla).
--
-- İlke: Yetki YALNIZ app_metadata.roles alanından okunur (kullanıcı değiştiremez; yalnız Supabase panelinden/SQL ile atanır).
--   editor → katalog (işletme, şube, menü, fiyat, görsel) ve yorum moderasyonu
--   admin  → editor yetkilerinin tümü + kullanıcı özeti, işlem geçmişi, kalıcı silme
-- Her yazma işlemi yöneticinin KENDİ oturum jetonuyla yapılır; RLS ve tetikleyiciler burada ikinci kez denetler.
-- Yönetici işlemleri tetikleyiciyle kayda geçer (atlanamaz). Normal kullanıcının kendi işlemleri kaydedilmez.

-- ───────── Roller ─────────
create or replace function public.is_editor() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((auth.jwt() -> 'app_metadata' -> 'roles') ?| array['editor', 'admin'], false)
$$;
create function public.is_admin() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((auth.jwt() -> 'app_metadata' -> 'roles') ? 'admin', false)
$$;

-- ───────── İşlem geçmişi ─────────
create table public.admin_audit_log (
  id           bigint generated always as identity primary key,
  at           timestamptz not null default now(),
  actor        uuid,
  actor_roles  text[] not null default '{}',
  action       text not null check (action in ('insert', 'update', 'delete', 'note')),
  table_name   text not null check (char_length(table_name) <= 64),
  row_id       text check (row_id is null or char_length(row_id) <= 80),
  changes      jsonb not null default '{}',
  reason       text check (reason is null or char_length(reason) <= 300)
);
create index admin_audit_at_idx on public.admin_audit_log (at desc);
create index admin_audit_table_idx on public.admin_audit_log (table_name, at desc);
alter table public.admin_audit_log enable row level security;
create policy admin_audit_read on public.admin_audit_log for select to authenticated using (public.is_admin());
revoke insert, update, delete, truncate on public.admin_audit_log from anon, authenticated;

create function private.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  diff jsonb := '{}';
  k text;
begin
  -- Yalnız yetkili (editor/admin) işlemler; kullanıcının kendi değerlendirmesi gibi işlemler kaydedilmez
  if not public.is_editor() then
    return null;
  end if;
  if tg_table_name = 'ratings' and coalesce(n ->> 'user_id', o ->> 'user_id') = auth.uid()::text then
    return null;
  end if;
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      if k <> 'updated_at' and (o -> k) is distinct from (n -> k) then
        diff := diff || jsonb_build_object(k, jsonb_build_object('old', o -> k, 'new', n -> k));
      end if;
    end loop;
    if diff = '{}' then
      return null;
    end if;
  elsif tg_op = 'INSERT' then
    diff := n - 'created_at' - 'updated_at';
  else
    diff := o;
  end if;
  -- Değerlendirme kaydında yorum metni ve kullanıcı kimliği işlem geçmişine kopyalanmaz (gereksiz kişisel veri)
  if tg_table_name = 'ratings' then
    diff := diff - 'comment' - 'user_id' - 'author_name';
  end if;
  insert into public.admin_audit_log (actor, actor_roles, action, table_name, row_id, changes)
  values (
    auth.uid(),
    coalesce(array(select jsonb_array_elements_text(auth.jwt() -> 'app_metadata' -> 'roles')), '{}'),
    lower(tg_op), tg_table_name,
    coalesce(n ->> 'id', o ->> 'id', n ->> 'branch_id', o ->> 'branch_id'),
    diff
  );
  return null;
end $$;
revoke all on function private.audit_row() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['restaurants', 'branches', 'branch_verifications', 'verification_sources', 'menu_sources', 'menu_categories',
                           'dishes', 'dish_prices', 'menu_fees', 'image_mappings', 'ratings', 'rating_reports'] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_row()', t || '_audit', t);
  end loop;
end $$;

-- İşleme gerekçe notu (arşivleme, gizleme vb.). Veri değiştirmez; yalnız geçmişe not düşer.
create function public.admin_log_note(p_table text, p_row text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_editor() then
    raise exception 'Yetkisiz işlem.' using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 300 or p_table !~ '^[a-z_]{1,64}$' then
    raise exception 'Geçersiz gerekçe.' using errcode = '22023';
  end if;
  insert into public.admin_audit_log (actor, actor_roles, action, table_name, row_id, reason)
  values (auth.uid(), coalesce(array(select jsonb_array_elements_text(auth.jwt() -> 'app_metadata' -> 'roles')), '{}'), 'note', p_table, left(p_row, 80), btrim(p_reason));
end $$;
revoke all on function public.admin_log_note(text, text, text) from public, anon;
grant execute on function public.admin_log_note(text, text, text) to authenticated;

-- ───────── İşletme/şube: silme yalnız admin; arşivleme (geri alınabilir) editörde ─────────
-- (ekleme/güncelleme politikaları 006'da editöre açık; burada yalnız silme daraltılır)
alter policy restaurants_del on public.restaurants using (public.is_admin());
alter policy branches_del on public.branches using (public.is_admin());

-- Doğrulanmamış şube YAYINLANAMAZ (yalnız uygulama rollerinden gelen isteklerde; veri aktarım betikleri etkilenmez)
create function private.publish_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    if not exists (select 1 from public.branch_verifications v where v.branch_id = new.id and v.status = 'verified')
       or not exists (select 1 from public.verification_sources s where s.branch_id = new.id) then
      raise exception 'Doğrulanmamış şube yayınlanamaz: doğrulanmış kayıt ve en az bir kaynak gerekir.' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger branches_publish_guard before insert or update of status on public.branches for each row execute function private.publish_guard();

create function private.verification_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if new.status <> 'verified' and exists (select 1 from public.branches b where b.id = new.branch_id and b.status = 'published') then
    raise exception 'Yayındaki şubenin doğrulaması geri çekilemez; önce şubeyi arşivle.' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger branch_verifications_guard before update on public.branch_verifications for each row execute function private.verification_guard();

-- ───────── Değerlendirmeler: yönetici sahte "gerçek" değerlendirme oluşturamaz/değiştiremez ─────────
create or replace function public.ratings_guard() returns trigger
language plpgsql set search_path = '' as $$
declare
  nm text;
  n int;
  editor boolean := public.is_editor();
  moderating boolean;
begin
  if tg_op = 'INSERT' then
    -- Uygulama üzerinden herkes YALNIZ kendi adına yazar (yönetici dahil): başka bir kullanıcının adına kayıt açılamaz,
    -- böylece yönetici sahte "gerçek müşteri" değerlendirmesi oluşturamaz ve başkasının şube hakkını dolduramaz.
    -- (Yalnız doğrudan veritabanı rolleriyle çalışan veri betikleri bu kuralın dışındadır.)
    if current_user in ('anon', 'authenticated') then
      new.user_id := auth.uid();
    end if;
    -- Sentetik kayıt (yalnız editör; hiçbir listeye, özete ya da haftalık seçime girmez) dışında kurallar zorlanır
    if not (editor and new.is_synthetic) then
      new.user_id := auth.uid();
      new.status := 'visible';
      new.hidden_reason := null;
      new.is_synthetic := false;
      new.created_at := now();
      select count(*) into n from public.ratings where user_id = auth.uid() and created_at > now() - interval '24 hours';
      if n >= 20 then
        raise exception 'Günlük değerlendirme sınırına ulaştın.' using errcode = '54000';
      end if;
    end if;
    moderating := false;
  else
    if new.user_id <> old.user_id or new.branch_id <> old.branch_id then
      raise exception 'Puanın sahibi veya mekânı değiştirilemez.' using errcode = '42501';
    end if;
    new.is_synthetic := old.is_synthetic; -- sentetik işaret hiçbir zaman değişmez
    new.created_at := old.created_at;
    moderating := editor and old.user_id is distinct from auth.uid();
    if moderating then
      -- Moderasyon: YALNIZ görünürlük ve gerekçe değişir; puan, yorum ve ad korunur
      new.overall := old.overall; new.taste := old.taste; new.price_value := old.price_value; new.portion := old.portion;
      new.service := old.service; new.student_friendly := old.student_friendly; new.comment := old.comment;
      new.author_name := old.author_name; new.updated_at := old.updated_at;
      return new;
    end if;
    new.status := old.status;
    new.hidden_reason := old.hidden_reason;
  end if;

  if not (editor and new.is_synthetic) then
    select p.display_name into nm from public.profiles p where p.user_id = new.user_id;
    new.author_name := private.short_display_name(nm);
  end if;

  if new.comment is not null then
    new.comment := nullif(btrim(regexp_replace(regexp_replace(new.comment, '[ \t]+', ' ', 'g'), E'\n{3,}', E'\n\n', 'g')), '');
  end if;
  if new.comment is not null and not new.is_synthetic and (tg_op = 'INSERT' or new.comment is distinct from old.comment) then
    select count(*) into n from public.ratings
     where user_id = new.user_id and branch_id <> new.branch_id and comment = new.comment and updated_at > now() - interval '24 hours';
    if n >= 3 then
      raise exception 'Aynı yorumu kısa sürede birçok işletmeye gönderemezsin.' using errcode = '54000';
    end if;
  end if;

  if tg_op = 'INSERT'
     or (new.overall, new.taste, new.price_value, new.portion, new.service, new.student_friendly, new.comment)
        is distinct from (old.overall, old.taste, old.price_value, old.portion, old.service, old.student_friendly, old.comment) then
    new.updated_at := now();
  else
    new.updated_at := old.updated_at;
  end if;
  return new;
end $$;

-- Gizleme gerekçesiz yapılamaz
alter table public.ratings add constraint ratings_hidden_reason check (status = 'visible' or char_length(btrim(coalesce(hidden_reason, ''))) >= 3);

-- Silme yalnız sahibine (yönetici başkasının değerlendirmesini silemez; gizler)
drop policy ratings_own on public.ratings;
create policy ratings_select on public.ratings for select to authenticated using (user_id = (select auth.uid()) or public.is_editor());
create policy ratings_insert on public.ratings for insert to authenticated
  with check ((user_id = (select auth.uid()) and private.branch_is_public(branch_id)) or public.is_editor());
create policy ratings_update on public.ratings for update to authenticated
  using (user_id = (select auth.uid()) or public.is_editor()) with check (user_id = (select auth.uid()) or public.is_editor());
create policy ratings_delete on public.ratings for delete to authenticated using (user_id = (select auth.uid()));

-- Bildirim sonucu: kim, ne zaman, nasıl kapattı
alter table public.rating_reports
  add column resolution text check (resolution is null or resolution in ('hidden', 'kept')),
  add column resolved_by uuid references auth.users(id) on delete set null,
  add column resolved_at timestamptz;
create or replace function public.rating_report_guard() returns trigger
language plpgsql set search_path = '' as $$
declare
  n int;
begin
  if public.is_editor() then
    if tg_op = 'UPDATE' then
      -- Editör yalnız durumu ve sonucu değiştirir; bildiren, neden ve not korunur
      new.rating_id := old.rating_id; new.reporter_id := old.reporter_id; new.reason := old.reason; new.note := old.note; new.created_at := old.created_at;
      if new.status = 'reviewed' and old.status <> 'reviewed' then
        new.resolved_by := auth.uid();
        new.resolved_at := now();
      elsif new.status = 'open' then
        new.resolution := null; new.resolved_by := null; new.resolved_at := null;
      end if;
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    raise exception 'Bildirim değiştirilemez.' using errcode = '42501';
  end if;
  new.reporter_id := auth.uid();
  new.status := 'open';
  new.resolution := null; new.resolved_by := null; new.resolved_at := null;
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

-- ───────── Görseller (kapak ve ürün) ─────────
create table public.media_assets (
  id                 uuid primary key default gen_random_uuid(),
  kind               text not null check (kind in ('cover', 'dish')),
  branch_id          uuid references public.branches(id) on delete cascade,
  dish_id            uuid references public.dishes(id) on delete cascade,
  storage_path       text not null unique check (storage_path ~ '^(covers|dishes)/[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'),
  public_url         text not null check (public_url ~ '^https://[^\s]+$' and char_length(public_url) <= 500),
  mime               text not null check (mime = 'image/webp'),
  bytes              integer not null check (bytes > 0 and bytes <= 600000),
  width              integer not null check (width between 64 and 4096),
  height             integer not null check (height between 64 and 4096),
  -- true: temsili görsel (işletmeye ait değil) · false: işletmenin gerçek fotoğrafı (kaynak ve izin zorunlu)
  is_representative  boolean not null,
  license            text not null check (char_length(btrim(license)) between 3 and 200),
  source_url         text check (source_url is null or (source_url ~ '^https://[^\s]+$' and char_length(source_url) <= 500)),
  attribution        text check (attribution is null or char_length(attribution) <= 200),
  status             text not null default 'active' check (status in ('active', 'archived')),
  created_by         uuid default auth.uid() references auth.users(id) on delete set null,
  created_at         timestamptz not null default now(),
  constraint media_target check ((kind = 'cover' and branch_id is not null and dish_id is null) or (kind = 'dish' and dish_id is not null)),
  constraint media_real_source check (is_representative or source_url is not null)
);
create index media_assets_branch_idx on public.media_assets (branch_id);
create index media_assets_dish_idx on public.media_assets (dish_id);
alter table public.media_assets enable row level security;
create policy media_read on public.media_assets for select to anon, authenticated
  using ((status = 'active' and private.branch_is_public(coalesce(branch_id, (select d.branch_id from public.dishes d where d.id = dish_id)))) or public.is_editor());
create policy media_ins on public.media_assets for insert to authenticated with check (public.is_editor());
create policy media_upd on public.media_assets for update to authenticated using (public.is_editor()) with check (public.is_editor());
create policy media_del on public.media_assets for delete to authenticated using (public.is_admin());
revoke insert, update, delete, truncate on public.media_assets from anon;
create trigger media_assets_audit after insert or update or delete on public.media_assets for each row execute function private.audit_row();

alter table public.branches add column cover_media_id uuid references public.media_assets(id) on delete set null;
alter table public.image_mappings add column media_id uuid references public.media_assets(id) on delete cascade;
alter table public.image_mappings drop constraint image_mappings_kind_check;
alter table public.image_mappings drop constraint image_mappings_kind;
alter table public.image_mappings add constraint image_mappings_kind check (
  (kind = 'library' and library_key is not null and photo_url is null and media_id is null) or
  (kind = 'licensed_photo' and photo_url is not null and licensed and license_note is not null and media_id is null) or
  (kind = 'media' and media_id is not null and library_key is null and photo_url is null)
);

-- Depolama: herkese açık okuma (yalnız bilinen adresle), yükleme editör, silme admin. Dosya türü ve boyut kova düzeyinde de sınırlı.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('neysek-media', 'neysek-media', true, 600000, array['image/webp'])
on conflict (id) do nothing;
create policy neysek_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'neysek-media' and public.is_editor());
create policy neysek_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'neysek-media' and public.is_admin());

-- ───────── Bütçe: yalnız fiyatı doğrulanmış, aktif ürünler ─────────
create or replace view public.budget_dish_prices with (security_invoker = true) as
  select p.dish_id, p.price_kurus,
         coalesce((select sum(f.amount_kurus) from public.menu_fees f
                    join public.dishes d2 on d2.id = p.dish_id
                   where f.branch_id = d2.branch_id), 0)::integer as extra_fee_kurus,
         p.observed_at, p.observed_precision, p.source_id
  from public.current_dish_prices c
  join public.dish_prices p on p.dish_id = c.dish_id and p.observed_at = c.observed_at and p.source_id = c.source_id
  join public.menu_sources s on s.id = p.source_id
  join public.dishes d on d.id = p.dish_id
  where s.price_status = 'current' and p.verified_at is not null and d.is_available and d.status = 'published';

-- ───────── Toplu menü aktarımı: TEK işlem (hata olursa hiçbir satır yazılmaz) ─────────
-- p_source: {kind, url, title, price_status, price_date, observed_at}
-- p_rows:   [{category, name, description, price_kurus, active}]
create function public.admin_import_menu(p_branch uuid, p_source jsonb, p_rows jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  src uuid;
  r jsonb;
  cat uuid;
  d uuid;
  cur integer;
  pos integer := 0;
  current_price boolean := (p_source ->> 'price_status') = 'current';
  observed timestamptz := coalesce((p_source ->> 'observed_at')::timestamptz, now());
  ins integer := 0; upd integer := 0; prices integer := 0; same integer := 0;
begin
  if not public.is_editor() then
    raise exception 'Yetkisiz işlem.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 1000 then
    raise exception 'Aktarılacak satır yok ya da çok fazla.' using errcode = '22023';
  end if;
  insert into public.menu_sources (branch_id, kind, url, title, description, price_status, price_date, captured_at, verified_at, verified_by)
  values (p_branch, (p_source ->> 'kind')::public.source_kind, nullif(p_source ->> 'url', ''), nullif(p_source ->> 'title', ''),
          'Yönetim paneli toplu aktarımı', p_source ->> 'price_status', nullif(p_source ->> 'price_date', ''), now(),
          case when current_price then now() end, case when current_price then auth.uid() end)
  returning id into src;
  select coalesce(max(position), -1) + 1 into pos from public.dishes where branch_id = p_branch;
  for r in select value from jsonb_array_elements(p_rows) loop
    insert into public.menu_categories (branch_id, name, position)
    values (p_branch, btrim(r ->> 'category'), (select count(*) from public.menu_categories where branch_id = p_branch))
    on conflict (branch_id, name) do nothing;
    select id into cat from public.menu_categories where branch_id = p_branch and name = btrim(r ->> 'category');
    select id into d from public.dishes where branch_id = p_branch and lower(name) = lower(btrim(r ->> 'name')) order by created_at limit 1;
    if d is null then
      insert into public.dishes (branch_id, category_id, source_id, name, description, is_available, status, position)
      values (p_branch, cat, src, btrim(r ->> 'name'), nullif(btrim(coalesce(r ->> 'description', '')), ''), coalesce((r ->> 'active')::boolean, true), 'published', pos)
      returning id into d;
      pos := pos + 1;
      ins := ins + 1;
    else
      update public.dishes set category_id = cat, source_id = src,
             description = coalesce(nullif(btrim(coalesce(r ->> 'description', '')), ''), description),
             is_available = coalesce((r ->> 'active')::boolean, is_available)
       where id = d
         and (category_id is distinct from cat or is_available is distinct from coalesce((r ->> 'active')::boolean, is_available)
              or (nullif(btrim(coalesce(r ->> 'description', '')), '') is not null and description is distinct from btrim(r ->> 'description')));
      if found then upd := upd + 1; end if;
    end if;
    select price_kurus into cur from public.current_dish_prices where dish_id = d;
    if cur is distinct from (r ->> 'price_kurus')::integer then
      insert into public.dish_prices (dish_id, source_id, price_kurus, observed_at, observed_precision, verified_at)
      values (d, src, (r ->> 'price_kurus')::integer, observed, 'day', case when current_price then now() end);
      prices := prices + 1;
    else
      same := same + 1;
    end if;
  end loop;
  return jsonb_build_object('sourceId', src, 'inserted', ins, 'updated', upd, 'prices', prices, 'unchanged', same);
end $$;
revoke all on function public.admin_import_menu(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.admin_import_menu(uuid, jsonb, jsonb) to authenticated;

-- ───────── Genel bakış ve kullanıcı özeti ─────────
create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_editor() then
    raise exception 'Yetkisiz işlem.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'restaurants', (select jsonb_object_agg(status, n) from (select status, count(*) n from public.restaurants group by status) x),
    'branches', (select jsonb_object_agg(status, n) from (select status, count(*) n from public.branches group by status) x),
    'dishes', (select count(*) from public.dishes where status = 'published'),
    'inactiveDishes', (select count(*) from public.dishes where not is_available),
    'prices', (select count(*) from public.dish_prices),
    'unverifiedPrices', (select count(*) from public.current_dish_prices where verified_at is null),
    'unconfirmedSources', (select count(*) from public.menu_sources where price_status = 'unconfirmed'),
    'fees', (select count(*) from public.menu_fees),
    'ratings', (select count(*) from public.ratings where not is_synthetic),
    'hiddenRatings', (select count(*) from public.ratings where not is_synthetic and status = 'hidden'),
    'syntheticRatings', (select count(*) from public.ratings where is_synthetic),
    'openReports', (select count(*) from public.rating_reports where status = 'open'),
    'missingCovers', (select count(*) from public.branches where status = 'published' and cover_key is null and cover_media_id is null),
    'media', (select count(*) from public.media_assets where status = 'active'),
    'users', case when public.is_admin() then (select count(*) from auth.users) end
  );
end $$;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

-- Kullanıcı özeti (yalnız admin): e-posta maskeli; şifre, harcama ve plan bilgisi YOK
create function public.admin_users(p_limit integer default 50, p_offset integer default 0) returns table (
  id uuid, email_masked text, created_at timestamptz, last_sign_in_at timestamptz, confirmed boolean, roles text[],
  ratings bigint, hidden_ratings bigint, reports bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Yetkisiz işlem.' using errcode = '42501';
  end if;
  return query
    select u.id,
           case when u.email is null or position('@' in u.email) = 0 then null
                else left(u.email, 1) || '***@' || split_part(u.email, '@', 2) end,
           u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
           coalesce(array(select jsonb_array_elements_text(u.raw_app_meta_data -> 'roles')), '{}'),
           (select count(*) from public.ratings r where r.user_id = u.id and not r.is_synthetic),
           (select count(*) from public.ratings r where r.user_id = u.id and r.status = 'hidden'),
           (select count(*) from public.rating_reports p where p.reporter_id = u.id)
      from auth.users u
     order by u.created_at desc
     limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end $$;
revoke all on function public.admin_users(integer, integer) from public, anon;
grant execute on function public.admin_users(integer, integer) to authenticated;


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261224001500_crm_customers.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- CRM müşteri kayıtları entegrasyonu (24.12.2026)
-- Amaç: NEYSEK CRM'in, uygulamaya kayıt olan kullanıcıların YALNIZ görünen adını ve kayıt tarihini okuyabilmesi.
-- İlke:
--   * RLS kapatılmaz, hiçbir tabloya yeni okuma izni verilmez. Erişim tek bir SECURITY DEFINER fonksiyonla ve
--     yalnız app_metadata.roles alanında 'crm' (ya da 'admin') rolü olan oturuma açılır. Bu alanı kullanıcı kendisi
--     değiştiremez; rol yalnız Supabase panelinden / SQL ile atanır.
--   * Dönen alanlar: opak kayıt numarası, görünen ad, kayıt tarihi. E-posta, şifre, bütçe, plan, harcama, favori,
--     konum ve tercih bilgisi DÖNMEZ.
--   * Her kullanıcı auth.users'ta tek satırdır; tekrar giriş yeni satır üretmez → mükerrer kayıt oluşmaz.

create function public.is_crm() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((auth.jwt() -> 'app_metadata' -> 'roles') ?| array['crm', 'admin'], false)
$$;

create function public.crm_app_customers() returns table (
  ref text, display_name text, created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_crm() then
    raise exception 'Yetkisiz işlem.' using errcode = '42501';
  end if;
  return query
    select 'APP-' || upper(left(replace(u.id::text, '-', ''), 8)),
           coalesce(nullif(btrim(p.display_name), ''), nullif(left(btrim(u.raw_user_meta_data ->> 'display_name'), 30), '')),
           u.created_at
      from auth.users u
      left join public.profiles p on p.user_id = u.id
     -- CRM/yönetici hesapları müşteri değildir; misafir (anonim) oturumlar kayıtlı müşteri sayılmaz
     where not coalesce((u.raw_app_meta_data -> 'roles') ?| array['crm', 'admin', 'editor'], false)
       and not coalesce(u.is_anonymous, false)
     order by u.created_at desc
     limit 5000;
end $$;
revoke all on function public.crm_app_customers() from public, anon;
grant execute on function public.crm_app_customers() to authenticated;
revoke all on function public.is_crm() from public, anon;
grant execute on function public.is_crm() to authenticated;


-- ──────────────────────────────────────────────────────────────────────────────
-- 20261226001600_delivery_links.sql
-- ──────────────────────────────────────────────────────────────────────────────

-- M49.1 · Sipariş platformları ve restoran bağlantıları (26.12.2026)
-- Canlıya 26.12.2026'da kullanıcı onayıyla uygulandı. Yalnız YENİ nesneler ekler; mevcut tablo, satır ve kurala dokunmaz.
-- Geri alma: supabase/fixes/m49_1_geri_al.sql · Veri aktarımı: supabase/seed/delivery-links.sql
--
-- Yetki ilkesi:
--   * Ziyaretçi ve giriş yapmış kullanıcı YALNIZ aktif platformları ve aktif, "broken/unverified" olmayan bağlantıları okur.
--   * Ekleme, güncelleme ve silme YALNIZ yönetici (app_metadata.roles içinde 'admin') tarafından yapılır.
--   * Aynı restoran + platform eşleşmesi ikinci kez oluşturulamaz (birincil anahtar).
--   * Adresler https olmak zorundadır; restoran adresinin alan adı platformun izinli alan adlarından biri olmalıdır (tetikleyici).

create table public.delivery_platforms (
  id              text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(id) <= 40),
  name            text not null check (char_length(btrim(name)) between 1 and 60),
  kind            text not null default 'marketplace' check (kind in ('marketplace', 'own')),
  logo_key        text check (logo_key is null or char_length(logo_key) <= 120),
  brand_color     text check (brand_color is null or brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  web_url         text check (web_url is null or web_url ~ '^https://[^\s]+$'),
  app_links       jsonb not null default '{}'::jsonb check (jsonb_typeof(app_links) = 'object'),
  allowed_domains text[] not null default '{}',
  is_active       boolean not null default true,
  sort_order      integer not null default 100,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.restaurant_delivery_links (
  -- Uygulamadaki restoran kimliği şube kaydıdır (branches.slug = 'bnd-…'); bağlantı şubeye özeldir
  restaurant_id       uuid not null references public.branches(id) on delete cascade,
  platform_id         text not null references public.delivery_platforms(id) on delete cascade,
  restaurant_url      text check (restaurant_url is null or restaurant_url ~ '^https://[^\s]+$'),
  deep_link           text check (deep_link is null or deep_link ~ '^[a-z][a-z0-9+.-]*://[^\s]+$'),
  branch_verified     boolean not null default false,
  is_active           boolean not null default true,
  last_verified_at    date,
  verification_status text not null default 'unverified' check (verification_status in ('verified', 'listed', 'needs_review', 'broken', 'unverified')),
  note                text check (note is null or char_length(note) <= 500),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  primary key (restaurant_id, platform_id),
  -- Şube doğrulandı denmişse adres de olmalı
  check (not branch_verified or restaurant_url is not null)
);
create index restaurant_delivery_links_platform_idx on public.restaurant_delivery_links (platform_id);

create trigger delivery_platforms_updated before update on public.delivery_platforms for each row execute function public.set_updated_at();
create trigger restaurant_delivery_links_updated before update on public.restaurant_delivery_links for each row execute function public.set_updated_at();

-- Restoran adresinin alan adı platformun izinli alan adlarında olmalı (alt alan adı kabul edilir)
create function private.delivery_link_domain_check() returns trigger
language plpgsql set search_path = '' as $$
declare host text; ok boolean;
begin
  if new.restaurant_url is null then return new; end if;
  host := lower(substring(new.restaurant_url from '^https://([^/:?#]+)'));
  select exists (
    select 1 from public.delivery_platforms p, unnest(p.allowed_domains) d
     where p.id = new.platform_id and (host = lower(d) or host like '%.' || lower(d))
  ) into ok;
  if not ok then
    raise exception 'Adres platformun izinli alan adlarında değil: %', host using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function private.delivery_link_domain_check() from public, anon, authenticated;
create trigger restaurant_delivery_links_domain before insert or update of restaurant_url, platform_id on public.restaurant_delivery_links
  for each row execute function private.delivery_link_domain_check();

alter table public.delivery_platforms enable row level security;
alter table public.restaurant_delivery_links enable row level security;

create policy delivery_platforms_read on public.delivery_platforms for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy delivery_platforms_ins on public.delivery_platforms for insert to authenticated with check ((select public.is_admin()));
create policy delivery_platforms_upd on public.delivery_platforms for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy delivery_platforms_del on public.delivery_platforms for delete to authenticated using ((select public.is_admin()));

create policy restaurant_delivery_links_read on public.restaurant_delivery_links for select to anon, authenticated
  using (
    (is_active and verification_status not in ('broken', 'unverified')
      and exists (select 1 from public.delivery_platforms p where p.id = platform_id and p.is_active))
    or (select public.is_admin())
  );
create policy restaurant_delivery_links_ins on public.restaurant_delivery_links for insert to authenticated with check ((select public.is_admin()));
create policy restaurant_delivery_links_upd on public.restaurant_delivery_links for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy restaurant_delivery_links_del on public.restaurant_delivery_links for delete to authenticated using ((select public.is_admin()));

revoke insert, update, delete, truncate on public.delivery_platforms, public.restaurant_delivery_links from anon;
revoke truncate on public.delivery_platforms, public.restaurant_delivery_links from authenticated;
grant select on public.delivery_platforms, public.restaurant_delivery_links to anon, authenticated;
grant insert, update, delete on public.delivery_platforms, public.restaurant_delivery_links to authenticated;

-- Yönetici değişiklikleri mevcut işlem geçmişine yazılır
create trigger delivery_platforms_audit after insert or update or delete on public.delivery_platforms for each row execute function private.audit_row();
create trigger restaurant_delivery_links_audit after insert or update or delete on public.restaurant_delivery_links for each row execute function private.audit_row();
