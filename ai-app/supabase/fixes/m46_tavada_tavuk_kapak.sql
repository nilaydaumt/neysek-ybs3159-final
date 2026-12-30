-- M46 · Tavada Tavuk (Liman AVM) kapak görseli — CANLIYA ONAYSIZ UYGULANMAZ.
-- Eski kapak (tavada sote) markanın ürününü yansıtmıyordu; yenisi soslu tavuk + makarna + salata tabağıdır (Pexels, temsili).
-- Yalnız bu şubenin kapak anahtarını, o da hâlâ eski değerdeyse değiştirir. Fiyat, menü ve başka satırlara dokunmaz.
-- Önce uygulamanın yeni sürümü (görsel dosyası) bilgisayarda olmalıdır; yoksa kapak ikon olarak görünür.
update public.branches b
   set cover_key = 'temsili__soslu-tavuk-makarna'
  from public.restaurants r
 where r.id = b.restaurant_id
   and r.slug = 'bnd-liman-avm-tavada-tavuk'
   and b.cover_key = 'temsili__kapak-tavuk-sote'
returning r.slug, b.cover_key;
