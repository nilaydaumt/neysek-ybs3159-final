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
