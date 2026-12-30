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
