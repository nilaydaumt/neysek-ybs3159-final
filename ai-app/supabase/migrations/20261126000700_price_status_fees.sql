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
