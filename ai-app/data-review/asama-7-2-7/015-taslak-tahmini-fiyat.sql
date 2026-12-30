-- TASLAK — ÇALIŞTIRILMADI. Kullanıcı onayı ve yerel doğrulama (npm run db:verify) olmadan canlıya uygulanmaz.
-- Amaç: tahmini fiyatlı ürünleri veritabanında, doğrulanmış ürünlerden kesin olarak ayırarak tutabilmek.
begin;
alter table public.dishes
  add column if not exists price_estimated boolean not null default false,
  add column if not exists data_status text not null default 'verified'
    check (data_status in ('verified', 'brand', 'sample'));
comment on column public.dishes.price_estimated is 'true = fiyat tahminidir; doğrulanmış fiyat DEĞİLDİR (arayüzde "Tahmini")';
comment on column public.dishes.data_status is 'verified = işletmenin doğrulanmış menüsü · brand = markanın genel menüsü · sample = örnek ürün';
-- Tutarlılık: tahmini ürün doğrulanmış sayılamaz
alter table public.dishes
  add constraint dishes_estimated_not_verified check (not (price_estimated and data_status = 'verified'));
commit;
-- Geri alma:
--   alter table public.dishes drop constraint dishes_estimated_not_verified;
--   alter table public.dishes drop column data_status, drop column price_estimated;
