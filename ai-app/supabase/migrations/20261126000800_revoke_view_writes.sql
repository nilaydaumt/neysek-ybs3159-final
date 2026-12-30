-- NEYSEK · 008 · Supabase varsayılan yetkileri yeni görünüme anon/authenticated için yazma izni veriyordu.
-- Görünüm birleşim içerdiği için zaten güncellenemez ve RLS altındadır; yine de yetkiler açıkça kaldırılır (derinlemesine savunma).
revoke insert, update, delete, truncate on public.budget_dish_prices, public.current_dish_prices from anon, authenticated;
