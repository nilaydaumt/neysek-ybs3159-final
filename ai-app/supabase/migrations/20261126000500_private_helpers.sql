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
