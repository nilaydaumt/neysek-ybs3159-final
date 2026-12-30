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
