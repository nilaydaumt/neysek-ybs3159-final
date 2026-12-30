-- M57.3 · ONAY BEKLİYOR — canlı NEYSEK veritabanına UYGULANMADI.
-- Amaç: sipariş platformları listesinde "Uber Eats Trendyol Go" yerine "Getir Yemek" görünsün.
-- Yalnız iki satırın is_active/name alanı değişir; kayıt silinmez, restoran bağlantılarına dokunulmaz.
-- Geri almak için iki satırdaki true/false değerlerini ters çevirmek yeterlidir.
begin;
update public.delivery_platforms set is_active = false where id = 'trendyol-yemek';
update public.delivery_platforms set is_active = true, name = 'Getir Yemek' where id = 'getir-yemek';
select id, name, is_active, sort_order from public.delivery_platforms order by sort_order;
commit;
