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
