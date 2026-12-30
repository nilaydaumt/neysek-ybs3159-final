-- Aktarım sonrası veri bütünlüğü (yerelde scripts/verify-migrations.sh; canlıda aynı sorgu salt okunur çalıştırılır)
with c as (
  select
    (select count(*) from public.restaurants) as marka,
    (select count(*) from public.branches) as sube,
    (select count(*) from public.branch_verifications where status = 'verified') as dogrulama,
    (select count(*) from public.verification_sources) as dogrulama_kaynagi,
    (select count(*) from public.menu_sources) as menu_kaynagi,
    (select count(*) from public.menu_categories) as kategori,
    (select count(*) from public.dishes) as urun,
    (select count(*) from public.dish_prices) as fiyat,
    (select count(*) from public.budget_dish_prices) as butce_fiyati,
    (select count(*) from public.menu_fees) as ek_ucret,
    (select count(*) from public.menu_sources where price_status = 'unconfirmed') as teyitsiz_kaynak,
    (select count(*) from public.dishes d join public.menu_sources s on s.id = d.source_id where s.branch_id <> d.branch_id) as sube_kaynak_uyumsuz,
    (select count(*) from public.dish_prices p join public.dishes d on d.id = p.dish_id where p.source_id <> d.source_id) as fiyat_kaynak_uyumsuz,
    (select count(*) from public.dishes d join public.menu_categories k on k.id = d.category_id where k.branch_id <> d.branch_id) as kategori_sube_uyumsuz,
    (select count(*) from (select branch_id, name from public.dishes group by 1, 2 having count(*) > 1) x) as tekrar_urun,
    (select count(*) from (select restaurant_id, name from public.branches group by 1, 2 having count(*) > 1) x) as tekrar_sube,
    (select count(*) from public.dishes where slug is null) + (select count(*) from public.branches where slug is null) as kimliksiz,
    (select count(*) from public.dishes d where not exists (select 1 from public.dish_prices p where p.dish_id = d.id)) as fiyatsiz_urun,
    (select count(*) from public.budget_dish_prices b join public.dishes d on d.id = b.dish_id join public.branches br on br.id = d.branch_id where br.slug like 'bnd-kent-lokantasi%') as kent_butcede,
    (select count(*) from public.branches where name ~* 'öncü|noir|inegöl|şeyhmus|goldfingers|tostçu|iskenderci|starbucks') as bekleyen_yayinda,
    (select count(*) from public.menu_fees where per <> 'unspecified') as kesin_sanilan_ucret,
    (select count(*) from public.branches where branch_label is not null) as etiketli_sube,
    (select count(*) from public.restaurants r where (select count(*) from public.branches b where b.restaurant_id = r.id) > 1) as cok_subeli_marka,
    -- Kaynak sırası (migration 010): her şubede ürün ve doğrulama kaynağı sıraları 0..n-1, tekrarsız
    (select count(*) from (select branch_id from public.dishes group by 1 having count(distinct position) <> count(*) or max(position) <> count(*) - 1) x)
      + (select count(*) from (select branch_id from public.verification_sources group by 1 having count(distinct position) <> count(*) or max(position) <> count(*) - 1) x) as sira_hatali
)
select format('bütünlük: marka=%s şube=%s ürün=%s fiyat=%s bütçe=%s ek_ücret=%s teyitsiz=%s', marka, sube, urun, fiyat, butce_fiyati, ek_ucret, teyitsiz_kaynak) as ozet,
  (marka = 21 and sube = 22 and dogrulama = 22 and urun = 279 and fiyat = 279 and butce_fiyati = 277 and ek_ucret = 1 and teyitsiz_kaynak = 2
   and sube_kaynak_uyumsuz = 0 and fiyat_kaynak_uyumsuz = 0 and kategori_sube_uyumsuz = 0 and tekrar_urun = 0 and tekrar_sube = 0
   and kimliksiz = 0 and fiyatsiz_urun = 0 and kent_butcede = 0 and bekleyen_yayinda = 0 and kesin_sanilan_ucret = 0
   and etiketli_sube = 2 and cok_subeli_marka = 1 and sira_hatali = 0) as tamam,
  c.*
from c;
