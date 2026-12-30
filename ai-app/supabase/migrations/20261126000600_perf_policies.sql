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
