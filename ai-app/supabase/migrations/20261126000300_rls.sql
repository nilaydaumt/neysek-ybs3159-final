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
