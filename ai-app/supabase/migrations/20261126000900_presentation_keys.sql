-- NEYSEK · 009 · Aşama 4.9: uygulamanın Supabase'den okuyabilmesi için kalıcı anahtarlar ve sunum alanları
-- branches.slug / dishes.slug: uygulamadaki kalıcı kimlikler (favoriler, harcamalar bunlara bağlı; yeniden aktarımda değişmez)
-- branch_label: aynı markanın şubesini ayırt eden kısa ad · student_priority: öğrenci önceliği sıralaması
-- cover_key / cover_needed: kalıcı TEMSİLİ kapak eşlemesi ya da eksik görsel türü
-- menu_sources.title / price_date: kaynağın başlığı ve KAYNAKTA yazan fiyat tarihi (yoksa null — erişim tarihi fiyat tarihi sayılmaz)

alter table public.branches
  add column slug text unique check (slug is null or (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80)),
  add column branch_label text check (branch_label is null or char_length(btrim(branch_label)) between 1 and 80),
  add column student_priority smallint not null default 2 check (student_priority between 1 and 3),
  add column cover_key text check (cover_key is null or cover_key ~ '^[a-z0-9-]+__[a-z0-9-]+$'),
  add column cover_needed text check (cover_needed is null or char_length(cover_needed) <= 80),
  add constraint branches_cover_one check (cover_key is null or cover_needed is null);

alter table public.menu_sources
  add column title text check (title is null or char_length(title) <= 200),
  add column price_date text check (price_date is null or price_date ~ '^\d{4}-\d{2}(-\d{2})?$');

alter table public.dishes
  add column slug text unique check (slug is null or (slug ~ '^[a-z0-9_-]+$' and char_length(slug) <= 160));
