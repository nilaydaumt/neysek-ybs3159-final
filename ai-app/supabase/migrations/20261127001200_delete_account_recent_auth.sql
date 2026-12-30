-- NEYSEK · 012 · Hesap silme yalnız YENİ şifre doğrulamasıyla (Supabase güvenlik denetçisi uyarısına yanıt)
-- DURUM: CANLI VERİTABANINA UYGULANDI (2026-11-27, kullanıcı onayıyla).
-- delete_own_account() REST üzerinden çağrılabildiği için, ele geçirilmiş eski bir jetonla şifre sorulmadan
-- hesap silinebilirdi. Artık jetonun son 5 dakika içinde ŞİFREYLE açılmış bir oturuma ait olması gerekir
-- (JWT "amr" alanı: method = password, timestamp). Sunucu, şifreyi doğrularken açtığı taze oturumun jetonuyla çağırır;
-- yenilenmiş (refresh) eski oturum jetonları bu koşulu sağlamaz.
create or replace function public.delete_own_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  fresh boolean;
begin
  if me is null then
    raise exception 'Oturum gerekli.' using errcode = '42501';
  end if;
  select exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) x
    where x ->> 'method' = 'password'
      and (x ->> 'timestamp') ~ '^[0-9]{1,12}$'
      and (x ->> 'timestamp')::bigint >= extract(epoch from now())::bigint - 300
  ) into fresh;
  if not fresh then
    raise exception 'Hesap silmek için şifre yeniden doğrulanmalı.' using errcode = '42501';
  end if;
  delete from auth.users where id = me;
end $$;
revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
