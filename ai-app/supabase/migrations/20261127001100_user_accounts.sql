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
