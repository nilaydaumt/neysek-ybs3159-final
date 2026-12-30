-- NEYSEK · 010 · Menü ürünlerinin ve doğrulama kaynaklarının kaynaktaki SIRASI
--
-- Sorun (Aşama 4.9): dishes ve verification_sources tablolarında sıra bilgisi yoktu. Kimlikler rastgele (gen_random_uuid)
-- olduğu için "kimliğe göre sırala" ürünleri kategori içinde karışık, doğrulama kaynaklarını da rastgele sırada
-- döndürüyordu (ör. şubenin ana kaynağı yerine OSM kaydı ilk sırada). İçerik doğruydu; yalnız sıra kayboluyordu.
--
-- Çözüm: işletmenin menüsündeki / doğrulama listesindeki sırayı saklayan `position` sütunu.
alter table public.dishes
  add column position smallint not null default 0 check (position >= 0);
alter table public.verification_sources
  add column position smallint not null default 0 check (position >= 0);

comment on column public.dishes.position is 'Ürünün işletme menüsündeki sırası (0 = ilk). Menü bu sırayla gösterilir.';
comment on column public.verification_sources.position is 'Kaynağın doğrulama listesindeki sırası (0 = ana kaynak).';
