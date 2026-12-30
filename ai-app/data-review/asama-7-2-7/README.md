# Aşama 7.2.7 · Canlı Supabase için bekleyen değişiklik (ÇALIŞTIRILMADI)

Tahmini fiyat katmanı şu an **dosyada** yaşıyor (`server/data/estimated-menus.json`) ve sunucu tarafından, doğrulanmış menüsü
olmayan şubelere uygulanıyor. Canlı veritabanına hiçbir şey yazılmadı; uygulama bu hâliyle eksiksiz çalışır.

Katmanı veritabanına taşımak istenirse (ör. yönetim panelinden düzenlenebilsin diye) gereken değişiklik:

1. `015-taslak-tahmini-fiyat.sql` (bu klasörde, TASLAK): `dishes` tablosuna `price_estimated boolean not null default false` ve
   `data_status text not null default 'verified' check (data_status in ('verified','brand','sample'))` sütunları; doğrulanmış
   satırlar varsayılan değerle aynen kalır.
2. `supabaseCatalog.ts` içinde bu sütunların okunması ve `estimated.ts` dosya katmanının yerine geçmesi (kod değişikliği; yapılmadı).
3. 256 ürünün aktarımı için betik (yazılmadı; önce 1. adımın onayı gerekir).

Onaydan önce: taslak `supabase/migrations/` altına alınmalı ve `npm run db:verify` ile yerel PostgreSQL'de sınanmalı.
Geri alma: iki sütun `alter table ... drop column` ile kaldırılır; doğrulanmış veriye dokunulmaz.
