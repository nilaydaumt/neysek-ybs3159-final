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
