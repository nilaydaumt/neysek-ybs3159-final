# NEYSEK? · Veri sözlüğü

Bu klasörde projenin iki veri yapısı bulunur:

| Bölüm | Kaynak | Ne için? |
|---|---|---|
| [1 · Yapay zekâ uygulaması ve back-end](#1--yapay-zekâ-uygulaması-ve-back-end) | [`supabase-semasi.sql`](supabase-semasi.sql) | Uygulamanın hesap, plan, katalog ve değerlendirme tabloları (25 tablo) |
| [2 · CRM](#2--crm) | [`crm-sentetik/schema.sql`](crm-sentetik/schema.sql) | CRM’nin 11 tablosu ve sentetik veri üreticisi |

Web sitesinin menü verisi ayrı bir veritabanında değil, `website/index.html` içindeki `const BV=[…]` dizisinde durur.

## 1 · Yapay zekâ uygulaması ve back-end


Bu belge `supabase-semasi.sql` dosyasındaki şemadan üretilmiştir: **25 tablo**, **276 sütun**, **2 görünüm**, **8 sayım türü**. Şema boş bir yerel PostgreSQL kümesine uygulanarak okunmuştur; canlı veritabanına bağlanılmamıştır.

**Genel kurallar**

- Parasal tutarlar kuruş cinsinden tam sayıdır (`*_kurus`).
- Bütün tablolarda satır düzeyi güvenlik (RLS) açıktır; kullanıcıya ait tablolarda her kullanıcı yalnız kendi satırlarına erişir.
- Kullanıcı kimlikleri Supabase'in `auth.users` tablosuna bağlıdır; e-posta ve şifre bu şemada tutulmaz.
- Kısaltmalar: **PK** birincil anahtar, **FK** yabancı anahtar, **UQ** tekil kısıt.

### Tablolar

| Grup | Tablo | Açıklama |
|---|---|---|
| Katalog | [`restaurants`](#restaurants) | Markalar ve işletmeler. Bir markanın birden çok şubesi olabilir. |
| Katalog | [`branches`](#branches) | Şubeler: ad, kategori, adres, konum, çalışma saati, yayın durumu. |
| Katalog | [`menu_sources`](#menu_sources) | Menü ve fiyat bilgisinin kaynağı: tür, bağlantı, fiyat durumu ve tarihi. |
| Katalog | [`menu_categories`](#menu_categories) | Bir şubenin menü kategorileri ve sıraları. |
| Katalog | [`dishes`](#dishes) | Ürünler (yemek ve içecekler): ad, açıklama, alerjenler, alerjen durumu, yayın durumu. |
| Katalog | [`dish_prices`](#dish_prices) | Ürünlerin fiyat gözlemleri. Tutarlar kuruş cinsindendir; her gözlem kaynağına ve tarihine bağlıdır. |
| Katalog | [`menu_fees`](#menu_fees) | Şubeye ait ek ücretler (servis, paket vb.). |
| Görseller | [`media_assets`](#media_assets) | Yüklenen görsel dosyalarının kayıtları: depolama yolu, boyut, lisans, atıf. |
| Görseller | [`image_mappings`](#image_mappings) | Ürün ile görsel eşleştirmeleri; görselin temsili olup olmadığı ve lisans notu. |
| Doğrulama | [`verification_sources`](#verification_sources) | Bir şubenin doğrulanmasında kullanılan kaynaklar (bağlantı, başlık, erişim tarihi). |
| Doğrulama | [`branch_verifications`](#branch_verifications) | Şubenin doğrulama durumu, dayanağı ve son kontrol zamanı. |
| Kullanıcı hesabı ve plan | [`profiles`](#profiles) | Kullanıcı profili: görünen ad, bölge, bütçe ayarları, tercihler, ilk kurulum durumu. |
| Kullanıcı hesabı ve plan | [`day_plans`](#day_plans) | Kullanıcının günlük bütçesi ve öğün dağılımı. |
| Kullanıcı hesabı ve plan | [`meal_plan_items`](#meal_plan_items) | Öğün planına eklenen yemekler: fiyat, ek ücret, durum. |
| Kullanıcı hesabı ve plan | [`expenses`](#expenses) | Kaydedilen harcamalar (gün, öğün, tutar). |
| Kullanıcı hesabı ve plan | [`favorites`](#favorites) | Kullanıcının favori şubeleri ve ürünleri. |
| Kullanıcı hesabı ve plan | [`consent_records`](#consent_records) | Kullanıcının belge onayları ve rıza kayıtları (belge, sürüm, işlem). |
| Değerlendirmeler | [`ratings`](#ratings) | Kullanıcı değerlendirmeleri: genel puan ve alt ölçütler, yorum, durum. is_synthetic örnek kayıtları ayırır. |
| Değerlendirmeler | [`reviews`](#reviews) | Yorum metinleri ve onay durumları. |
| Değerlendirmeler | [`public_reviews`](#public_reviews) | Yayımlanan değerlendirmelerin herkese açık, kullanıcı kimliği içermeyen kopyası. |
| Değerlendirmeler | [`rating_reports`](#rating_reports) | Değerlendirmeler için yapılan bildirimler ve sonuçları. |
| Değerlendirmeler | [`branch_rating_stats`](#branch_rating_stats) | Şube başına puan özetleri (sayı, ortalamalar, yıldız dağılımı). |
| Sipariş platformları | [`delivery_platforms`](#delivery_platforms) | Yemek sipariş platformları: ad, tür, bağlantılar, etkinlik durumu. |
| Sipariş platformları | [`restaurant_delivery_links`](#restaurant_delivery_links) | Markaların platformlardaki sayfa bağlantıları ve doğrulama durumu. |
| Yönetim | [`admin_audit_log`](#admin_audit_log) | Yönetim işlemlerinin denetim kaydı: kim, ne zaman, hangi satır, hangi değişiklik. |

### Görünümler

| Görünüm | Açıklama |
|---|---|
| `current_dish_prices` | Her ürünün en güncel fiyat gözlemi. |
| `budget_dish_prices` | Bütçe hesaplarında kullanılabilen fiyatlar. |

### Sayım türleri

| Tür | Değerler |
|---|---|
| `allergen_status` | listed, unknown |
| `osm_element` | node, way, relation |
| `record_status` | draft, published, archived |
| `review_status` | pending, approved, rejected |
| `source_kind` | restaurant, team, community, municipal, news, osm, gustu |
| `venue_category` | restaurant, cafe, fast_food, food_court |
| `verification_basis` | official_site, municipal, delivery_platform, directory, osm_only, field_visit |
| `verification_status` | verified, pending, rejected |

### Katalog

#### restaurants

Markalar ve işletmeler. Bir markanın birden çok şubesi olabilir.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `name` | text | hayır |  |  |
| `slug` | text | hayır |  | UQ |
| `brand` | text | evet |  |  |
| `website` | text | evet |  |  |
| `status` | record_status | hayır | `'draft'::record_status` |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |

#### branches

Şubeler: ad, kategori, adres, konum, çalışma saati, yayın durumu.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `restaurant_id` | uuid | hayır |  | FK → restaurants.id |
| `name` | text | hayır |  |  |
| `category` | venue_category | hayır |  |  |
| `osm_type` | osm_element | evet |  | UQ |
| `osm_id` | bigint | evet |  | UQ |
| `osm_ref` | text | evet |  |  |
| `lat` | double precision | evet |  |  |
| `lon` | double precision | evet |  |  |
| `address` | text | evet |  |  |
| `neighbourhood` | text | evet |  |  |
| `district` | text | evet |  |  |
| `city` | text | evet |  |  |
| `cuisines` | text[] | hayır | `'{}'::text[]` |  |
| `opening_hours` | text | evet |  |  |
| `osm_synced_at` | timestamp with time zone | evet |  |  |
| `status` | record_status | hayır | `'draft'::record_status` |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |
| `slug` | text | evet |  | UQ |
| `branch_label` | text | evet |  |  |
| `student_priority` | smallint | hayır | `2` |  |
| `cover_key` | text | evet |  |  |
| `cover_needed` | text | evet |  |  |
| `cover_media_id` | uuid | evet |  | FK → media_assets.id |

#### menu_sources

Menü ve fiyat bilgisinin kaynağı: tür, bağlantı, fiyat durumu ve tarihi.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `branch_id` | uuid | hayır |  | FK → branches.id |
| `kind` | source_kind | hayır |  |  |
| `url` | text | evet |  |  |
| `description` | text | evet |  |  |
| `captured_at` | timestamp with time zone | hayır | `now()` |  |
| `verified_at` | timestamp with time zone | evet |  |  |
| `verified_by` | uuid | evet |  | FK → users.id |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `price_status` | text | hayır | `'unconfirmed'::text` |  |
| `title` | text | evet |  |  |
| `price_date` | text | evet |  |  |

#### menu_categories

Bir şubenin menü kategorileri ve sıraları.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `branch_id` | uuid | hayır |  | UQ, FK → branches.id |
| `name` | text | hayır |  | UQ |
| `position` | smallint | hayır | `0` |  |

#### dishes

Ürünler (yemek ve içecekler): ad, açıklama, alerjenler, alerjen durumu, yayın durumu.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `branch_id` | uuid | hayır |  | FK → branches.id |
| `category_id` | uuid | evet |  | FK → menu_categories.id |
| `source_id` | uuid | hayır |  | FK → menu_sources.id |
| `name` | text | hayır |  |  |
| `description` | text | evet |  |  |
| `diet_tags` | text[] | hayır | `'{}'::text[]` |  |
| `allergens` | text[] | hayır | `'{}'::text[]` |  |
| `allergen_status` | allergen_status | hayır | `'unknown'::allergen_status` |  |
| `is_available` | boolean | hayır | `true` |  |
| `status` | record_status | hayır | `'draft'::record_status` |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |
| `slug` | text | evet |  | UQ |
| `position` | smallint | hayır | `0` |  |

#### dish_prices

Ürünlerin fiyat gözlemleri. Tutarlar kuruş cinsindendir; her gözlem kaynağına ve tarihine bağlıdır.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `dish_id` | uuid | hayır |  | FK → dishes.id |
| `source_id` | uuid | hayır |  | FK → menu_sources.id |
| `price_kurus` | integer | hayır |  |  |
| `currency` | character | hayır | `'TRY'::bpchar` |  |
| `observed_at` | timestamp with time zone | hayır |  |  |
| `verified_at` | timestamp with time zone | evet |  |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `observed_precision` | text | hayır | `'day'::text` |  |

#### menu_fees

Şubeye ait ek ücretler (servis, paket vb.).

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `branch_id` | uuid | hayır |  | FK → branches.id |
| `source_id` | uuid | hayır |  | FK → menu_sources.id |
| `label` | text | hayır |  |  |
| `amount_kurus` | integer | hayır |  |  |
| `per` | text | hayır |  |  |
| `note` | text | evet |  |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |

### Görseller

#### media_assets

Yüklenen görsel dosyalarının kayıtları: depolama yolu, boyut, lisans, atıf.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `kind` | text | hayır |  |  |
| `branch_id` | uuid | evet |  | FK → branches.id |
| `dish_id` | uuid | evet |  | FK → dishes.id |
| `storage_path` | text | hayır |  | UQ |
| `public_url` | text | hayır |  |  |
| `mime` | text | hayır |  |  |
| `bytes` | integer | hayır |  |  |
| `width` | integer | hayır |  |  |
| `height` | integer | hayır |  |  |
| `is_representative` | boolean | hayır |  |  |
| `license` | text | hayır |  |  |
| `source_url` | text | evet |  |  |
| `attribution` | text | evet |  |  |
| `status` | text | hayır | `'active'::text` |  |
| `created_by` | uuid | evet | `auth.uid()` | FK → users.id |
| `created_at` | timestamp with time zone | hayır | `now()` |  |

#### image_mappings

Ürün ile görsel eşleştirmeleri; görselin temsili olup olmadığı ve lisans notu.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `dish_id` | uuid | hayır |  | FK → dishes.id, UQ |
| `kind` | text | hayır |  |  |
| `library_key` | text | evet |  |  |
| `photo_url` | text | evet |  |  |
| `licensed` | boolean | hayır | `false` |  |
| `license_note` | text | evet |  |  |
| `is_representative` | boolean | evet |  |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `media_id` | uuid | evet |  | FK → media_assets.id |

### Doğrulama

#### verification_sources

Bir şubenin doğrulanmasında kullanılan kaynaklar (bağlantı, başlık, erişim tarihi).

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `branch_id` | uuid | hayır |  | FK → branches.id |
| `kind` | text | hayır |  |  |
| `url` | text | hayır |  |  |
| `title` | text | hayır |  |  |
| `note` | text | evet |  |  |
| `accessed_at` | date | hayır |  |  |
| `published_at` | text | evet |  |  |
| `position` | smallint | hayır | `0` |  |

#### branch_verifications

Şubenin doğrulama durumu, dayanağı ve son kontrol zamanı.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `branch_id` | uuid | hayır |  | FK → branches.id, PK |
| `status` | verification_status | hayır | `'pending'::verification_status` |  |
| `basis` | verification_basis | hayır |  |  |
| `checked_at` | date | hayır |  |  |
| `reason` | text | evet |  |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |

### Kullanıcı hesabı ve plan

#### profiles

Kullanıcı profili: görünen ad, bölge, bütçe ayarları, tercihler, ilk kurulum durumu.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `user_id` | uuid | hayır | `auth.uid()` | FK → users.id, PK |
| `display_name` | text | evet |  |  |
| `region` | text | evet |  |  |
| `budget_period` | text | hayır | `'daily'::text` |  |
| `daily_budget_kurus` | integer | evet |  |  |
| `weekly_budget_kurus` | integer | evet |  |  |
| `cuisines` | text[] | hayır | `'{}'::text[]` |  |
| `meal_template` | jsonb | hayır | `'[]'::jsonb` |  |
| `onboarding_step` | text | hayır | `'privacy'::text` |  |
| `onboarded_at` | timestamp with time zone | evet |  |  |
| `settings` | jsonb | hayır | `'{}'::jsonb` |  |
| `local_import` | text | evet |  |  |
| `local_import_at` | timestamp with time zone | evet |  |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |

#### day_plans

Kullanıcının günlük bütçesi ve öğün dağılımı.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `user_id` | uuid | hayır | `auth.uid()` | PK, FK → users.id |
| `day` | date | hayır |  | PK |
| `budget_kurus` | integer | hayır |  |  |
| `meals` | jsonb | hayır | `'[]'::jsonb` |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |

#### meal_plan_items

Öğün planına eklenen yemekler: fiyat, ek ücret, durum.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır |  | PK |
| `user_id` | uuid | hayır | `auth.uid()` | FK → users.id |
| `day` | date | hayır |  |  |
| `meal_key` | text | hayır |  |  |
| `dish_name` | text | hayır |  |  |
| `venue_name` | text | hayır |  |  |
| `venue_ref` | text | evet |  |  |
| `dish_ref` | text | evet |  |  |
| `addon_name` | text | evet |  |  |
| `addon_ref` | text | evet |  |  |
| `addon_price_kurus` | integer | evet |  |  |
| `price_kurus` | integer | hayır |  |  |
| `price_checked_at` | date | evet |  |  |
| `fee_label` | text | evet |  |  |
| `fee_kurus` | integer | evet |  |  |
| `source` | text | hayır | `'menu'::text` |  |
| `status` | text | hayır | `'planned'::text` |  |
| `expense_id` | uuid | evet |  | FK → expenses.id |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |

#### expenses

Kaydedilen harcamalar (gün, öğün, tutar).

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır |  | PK |
| `user_id` | uuid | hayır | `auth.uid()` | FK → users.id |
| `day` | date | hayır |  |  |
| `meal_key` | text | hayır |  |  |
| `amount_kurus` | integer | hayır |  |  |
| `label` | text | evet |  |  |
| `venue_ref` | text | evet |  |  |
| `dish_ref` | text | evet |  |  |
| `plan_item_id` | uuid | evet |  | FK → meal_plan_items.id |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |

#### favorites

Kullanıcının favori şubeleri ve ürünleri.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `user_id` | uuid | hayır | `auth.uid()` | FK → users.id |
| `branch_id` | uuid | evet |  | FK → branches.id |
| `dish_id` | uuid | evet |  | FK → dishes.id |
| `created_at` | timestamp with time zone | hayır | `now()` |  |

#### consent_records

Kullanıcının belge onayları ve rıza kayıtları (belge, sürüm, işlem).

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `user_id` | uuid | hayır | `auth.uid()` | FK → users.id |
| `document` | text | hayır |  |  |
| `version` | text | hayır |  |  |
| `action` | text | hayır |  |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |

### Değerlendirmeler

#### ratings

Kullanıcı değerlendirmeleri: genel puan ve alt ölçütler, yorum, durum. is_synthetic örnek kayıtları ayırır.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `branch_id` | uuid | hayır |  | FK → branches.id, UQ |
| `user_id` | uuid | hayır | `auth.uid()` | FK → users.id, UQ |
| `overall` | smallint | hayır |  |  |
| `taste` | smallint | evet |  |  |
| `price_value` | smallint | evet |  |  |
| `portion` | smallint | evet |  |  |
| `service` | smallint | evet |  |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |
| `student_friendly` | smallint | evet |  |  |
| `comment` | text | evet |  |  |
| `author_name` | text | hayır | `'NEYSEK kullanıcısı'::text` |  |
| `status` | text | hayır | `'visible'::text` |  |
| `hidden_reason` | text | evet |  |  |
| `is_synthetic` | boolean | hayır | `false` |  |

#### reviews

Yorum metinleri ve onay durumları.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `branch_id` | uuid | hayır |  | FK → branches.id, UQ |
| `user_id` | uuid | hayır | `auth.uid()` | UQ, FK → users.id |
| `body` | text | hayır |  |  |
| `status` | review_status | hayır | `'pending'::review_status` |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |

#### public_reviews

Yayımlanan değerlendirmelerin herkese açık, kullanıcı kimliği içermeyen kopyası.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `rating_id` | uuid | hayır |  | PK, FK → ratings.id |
| `branch_id` | uuid | hayır |  | FK → branches.id |
| `overall` | smallint | hayır |  |  |
| `taste` | smallint | evet |  |  |
| `price_value` | smallint | evet |  |  |
| `service` | smallint | evet |  |  |
| `student_friendly` | smallint | evet |  |  |
| `comment` | text | evet |  |  |
| `author_name` | text | hayır |  |  |
| `created_at` | timestamp with time zone | hayır |  |  |
| `updated_at` | timestamp with time zone | hayır |  |  |

#### rating_reports

Değerlendirmeler için yapılan bildirimler ve sonuçları.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | uuid | hayır | `gen_random_uuid()` | PK |
| `rating_id` | uuid | hayır |  | UQ, FK → ratings.id |
| `reporter_id` | uuid | hayır | `auth.uid()` | FK → users.id, UQ |
| `reason` | text | hayır |  |  |
| `note` | text | evet |  |  |
| `status` | text | hayır | `'open'::text` |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `resolution` | text | evet |  |  |
| `resolved_by` | uuid | evet |  | FK → users.id |
| `resolved_at` | timestamp with time zone | evet |  |  |

#### branch_rating_stats

Şube başına puan özetleri (sayı, ortalamalar, yıldız dağılımı).

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `branch_id` | uuid | hayır |  | FK → branches.id, PK |
| `rating_count` | integer | hayır | `0` |  |
| `avg_overall` | numeric | evet |  |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |
| `avg_taste` | numeric | evet |  |  |
| `avg_price_value` | numeric | evet |  |  |
| `avg_service` | numeric | evet |  |  |
| `avg_student` | numeric | evet |  |  |
| `student_count` | integer | hayır | `0` |  |
| `c1` | integer | hayır | `0` |  |
| `c2` | integer | hayır | `0` |  |
| `c3` | integer | hayır | `0` |  |
| `c4` | integer | hayır | `0` |  |
| `c5` | integer | hayır | `0` |  |

### Sipariş platformları

#### delivery_platforms

Yemek sipariş platformları: ad, tür, bağlantılar, etkinlik durumu.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | text | hayır |  | PK |
| `name` | text | hayır |  |  |
| `kind` | text | hayır | `'marketplace'::text` |  |
| `logo_key` | text | evet |  |  |
| `brand_color` | text | evet |  |  |
| `web_url` | text | evet |  |  |
| `app_links` | jsonb | hayır | `'{}'::jsonb` |  |
| `allowed_domains` | text[] | hayır | `'{}'::text[]` |  |
| `is_active` | boolean | hayır | `true` |  |
| `sort_order` | integer | hayır | `100` |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |

#### restaurant_delivery_links

Markaların platformlardaki sayfa bağlantıları ve doğrulama durumu.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `restaurant_id` | uuid | hayır |  | PK, FK → branches.id |
| `platform_id` | text | hayır |  | FK → delivery_platforms.id, PK |
| `restaurant_url` | text | evet |  |  |
| `deep_link` | text | evet |  |  |
| `branch_verified` | boolean | hayır | `false` |  |
| `is_active` | boolean | hayır | `true` |  |
| `last_verified_at` | date | evet |  |  |
| `verification_status` | text | hayır | `'unverified'::text` |  |
| `note` | text | evet |  |  |
| `created_at` | timestamp with time zone | hayır | `now()` |  |
| `updated_at` | timestamp with time zone | hayır | `now()` |  |

### Yönetim

#### admin_audit_log

Yönetim işlemlerinin denetim kaydı: kim, ne zaman, hangi satır, hangi değişiklik.

| Sütun | Tür | Boş olabilir | Varsayılan | Anahtar |
|---|---|---|---|---|
| `id` | bigint | hayır |  | PK |
| `at` | timestamp with time zone | hayır | `now()` |  |
| `actor` | uuid | evet |  |  |
| `actor_roles` | text[] | hayır | `'{}'::text[]` |  |
| `action` | text | hayır |  |  |
| `table_name` | text | hayır |  |  |
| `row_id` | text | evet |  |  |
| `changes` | jsonb | hayır | `'{}'::jsonb` |  |
| `reason` | text | evet |  |  |


## 2 · CRM


Bu sözlük CRM şemasındaki alanları ve üreticinin ilk açılışta oluşturduğu sentetik satırları gösterir. Her ilişki, kaynak alanın karşısında yazan tablonun birincil anahtarına gider. Opsiyonel alanlarda boş değer olanaklıdır.

| Tablo | İşlev | Birincil anahtar | Satır |
|---|---|---|---:|
| Customers | Müşteri türü, kayıt ve edinim bilgisi | `CustomerID` | 800 |
| BusinessPartners | İşletme müşterisine bağlı iş ortağı | `PartnerID` | 80 |
| Products | Menü ve güncel birim fiyat | `ProductID` | 20 |
| MealPlans | Günlük bütçe ve plan durumu | `MealPlanID` | 2 500 |
| MealPlanItems | Plan kalemi, indirim, kayıtlı tutar ve iade | `MealPlanItemID` | 6 533 |
| Interactions | Müşteri etkinliği ve yeniden planlama geçmişi | `InteractionID` | 1 200 |
| Tickets | Destek talebi, ilgili kayıtlar ve çözüm | `TicketID` | 120 |
| Campaigns | Hedef kitle, kanal ve bütçe | `CampaignID` | 6 |
| CampaignEvents | Müşterinin kampanyayla etkileşimi | `EventID` | 470 |
| Consents | Kanala göre tarihsel iletişim izinleri | `ConsentID` | 2 539 |
| PartnershipHistory | İş ortaklığının aşamaları ve olayları | `HistoryID` | 400 |

### Saklama ve doğrulama

Parasal tutarlar tam sayı kuruştur. Tarihler YYYY-MM-DD, zaman damgaları saat dilimli metindir. Mantıksal değerler SQLite kopyasında 0 veya 1 olur. Kod listesindeki seçenekler özgün yazımlarıyla verilmiştir.

Bir bireyin birden çok planı, her planın birden çok kalemi olabilir. İşletme kaydı müşteriye tekil bağlanır. Kampanya ve müşteri arasındaki olaylar CampaignEvents tablosundadır. İzin, plan ve zaman sırası gibi iş kurallarını CRM doğrulayıcısı denetler. Destek ve finans düzenlemelerinin tarayıcı katmanı bu başlangıç şemasına dahil değildir.

### Yeniden üretme

Depo kökünde Node.js 24 ile `node database/crm-sentetik/uret.mjs` çalıştırın. Betik, aynı üreticiyi iki kez çağırır ve veriyi [SQLite referans şemasına](crm-sentetik/schema.sql) bellekte yükler. Mevcut veritabanına bağlanmaz. İsteğe bağlı `node database/crm-sentetik/uret.mjs --json > database/crm-sentetik/sentetik.json` komutu yalnızca başlangıç verisini yazar. Bu geçici dosyayı depoya eklemeyin. Supabase şeması ekip tarafından ayrı yönetilir.

### Customers

| Alan | Tür | Zorunlu | Kural veya bağlantı |
|---|---|---|---|
| `CustomerID` | Metin | Evet | Birincil anahtar |
| `DisplayName` | Metin | Evet | — |
| `CustomerType` | Seçenek | Evet | Student / Traveler / Business |
| `City` | Metin | Evet | — |
| `CreatedAt` | Zaman | Evet | — |
| `AcquisitionChannel` | Seçenek | Evet | Instagram ve TikTok / Üniversite toplulukları / Arkadaş tavsiyesi / Google ve web sitesi / Restoran iş ortakları / Organik uygulama keşfi / Doğrudan işletme görüşmesi / İşletme tavsiyesi / Dijital tanıtım |
| `Status` | Seçenek | Evet | Enabled / Archived |

### BusinessPartners

| Alan | Tür | Zorunlu | Kural veya bağlantı |
|---|---|---|---|
| `PartnerID` | Metin | Evet | Birincil anahtar |
| `CustomerID` | Metin | Evet | Tekil · → Customers.CustomerID |
| `BusinessName` | Metin | Evet | — |
| `BusinessType` | Seçenek | Evet | Restaurant / Cafe |
| `City` | Metin | Evet | — |
| `District` | Metin | Evet | — |

### Products

| Alan | Tür | Zorunlu | Kural veya bağlantı |
|---|---|---|---|
| `ProductID` | Metin | Evet | Birincil anahtar |
| `PartnerID` | Metin | Hayır | → BusinessPartners.PartnerID |
| `ProductName` | Metin | Evet | — |
| `Category` | Seçenek | Evet | Ana yemekler / Kahvaltı ve atıştırmalık / Çorba ve salata / İçecekler / Tatlılar |
| `CurrentPriceKurus` | Kuruş ≥ 0 | Evet | — |
| `PriceUpdatedAt` | Zaman | Evet | — |
| `Active` | Mantıksal | Evet | — |

### MealPlans

| Alan | Tür | Zorunlu | Kural veya bağlantı |
|---|---|---|---|
| `MealPlanID` | Metin | Evet | Birincil anahtar |
| `CustomerID` | Metin | Evet | → Customers.CustomerID |
| `PlanDate` | Tarih | Evet | — |
| `CreatedAt` | Zaman | Evet | — |
| `UpdatedAt` | Zaman | Evet | — |
| `PlanStatus` | Seçenek | Evet | Draft / Saved / Completed / Cancelled |
| `UsageChannel` | Seçenek | Evet | Web / Mobile |
| `BudgetKurus` | Kuruş ≥ 0 | Evet | — |
| `ReserveKurus` | Kuruş ≥ 0 | Evet | — |
| `SpendingRecordComplete` | Mantıksal | Evet | — |

### MealPlanItems

| Alan | Tür | Zorunlu | Kural veya bağlantı |
|---|---|---|---|
| `MealPlanItemID` | Metin | Evet | Birincil anahtar |
| `MealPlanID` | Metin | Evet | → MealPlans.MealPlanID |
| `ProductID` | Metin | Hayır | → Products.ProductID |
| `CustomItemName` | Metin | Hayır | — |
| `Category` | Seçenek | Evet | Ana yemekler / Kahvaltı ve atıştırmalık / Çorba ve salata / İçecekler / Tatlılar |
| `MealType` | Seçenek | Evet | Breakfast / Lunch / Dinner / CoffeeDessert |
| `Quantity` | Pozitif tam sayı | Evet | — |
| `UnitPriceAtPlanKurus` | Kuruş ≥ 0 | Evet | — |
| `DiscountAmountKurus` | Kuruş ≥ 0 | Evet | — |
| `ActualAmountKurus` | Kuruş ≥ 0 | Hayır | — |
| `RefundAmountKurus` | Kuruş ≥ 0 | Evet | Varsayılan 0 |
| `ItemStatus` | Seçenek | Evet | Planned / Recorded / Voided |
| `RecordedAt` | Zaman | Hayır | — |

### Interactions

| Alan | Tür | Zorunlu | Kural veya bağlantı |
|---|---|---|---|
| `InteractionID` | Metin | Evet | Birincil anahtar |
| `CustomerID` | Metin | Evet | → Customers.CustomerID |
| `RelatedMealPlanID` | Metin | Hayır | → MealPlans.MealPlanID |
| `InteractionDate` | Zaman | Evet | — |
| `Channel` | Seçenek | Evet | Web / Mobile / Social / Support / Direct |
| `InteractionType` | Seçenek | Evet | AppOpen / MenuView / Favorite / RecommendationView / Replan / Feedback / BusinessContact |
| `Notes` | Metin | Evet | — |
| `ReplanReason` | Seçenek | Hayır | Beklenenden fazla harcama. / Restoranın fiyat değiştirmesi. / Yemek tercihinin değişmesi. / Günlük bütçenin değişmesi. / Restoranın kapalı olması. / Konum veya zaman koşullarının değişmesi. / Beklenenden az harcama. |
| `AffectedMealType` | Seçenek | Hayır | Breakfast / Lunch / Dinner / CoffeeDessert |
| `PreviousAmountKurus` | Kuruş ≥ 0 | Hayır | — |
| `NewAmountKurus` | Kuruş ≥ 0 | Hayır | — |
| `PreviousBudgetKurus` | Kuruş ≥ 0 | Hayır | — |
| `NewBudgetKurus` | Kuruş ≥ 0 | Hayır | — |

### Tickets

| Alan | Tür | Zorunlu | Kural veya bağlantı |
|---|---|---|---|
| `TicketID` | Metin | Evet | Birincil anahtar |
| `CustomerID` | Metin | Evet | → Customers.CustomerID |
| `RelatedMealPlanID` | Metin | Hayır | → MealPlans.MealPlanID |
| `RelatedProductID` | Metin | Hayır | → Products.ProductID |
| `CreatedAt` | Zaman | Evet | — |
| `Category` | Seçenek | Evet | PriceInfo / BudgetIssue / MenuInfo / Technical / Recommendation / BusinessInfoUpdate / Other |
| `Priority` | Seçenek | Evet | Low / Medium / High |
| `Status` | Seçenek | Evet | Open / InProgress / Resolved |
| `ResolvedAt` | Zaman | Hayır | — |
| `Description` | Metin | Evet | — |
| `ResolutionNotes` | Metin | Hayır | — |

### Campaigns

| Alan | Tür | Zorunlu | Kural veya bağlantı |
|---|---|---|---|
| `CampaignID` | Metin | Evet | Birincil anahtar |
| `CampaignName` | Metin | Evet | — |
| `TargetCustomerType` | Seçenek | Evet | Student / Traveler / Business / B2C |
| `TargetSegment` | Seçenek | Evet | All / ActivationPending / Existing / Potential / Listed / AtRisk |
| `StartDate` | Tarih | Evet | — |
| `EndDate` | Tarih | Evet | — |
| `Channel` | Seçenek | Evet | Email / Push / InApp |
| `BudgetKurus` | Kuruş ≥ 0 | Evet | — |
| `Status` | Seçenek | Evet | Planned / Active / Completed / Cancelled |

### CampaignEvents

| Alan | Tür | Zorunlu | Kural veya bağlantı |
|---|---|---|---|
| `EventID` | Metin | Evet | Birincil anahtar |
| `CampaignID` | Metin | Evet | → Campaigns.CampaignID |
| `CustomerID` | Metin | Evet | → Customers.CustomerID |
| `EventDate` | Zaman | Evet | — |
| `EventType` | Seçenek | Evet | Delivered / Opened / Clicked |

### Consents

| Alan | Tür | Zorunlu | Kural veya bağlantı |
|---|---|---|---|
| `ConsentID` | Metin | Evet | Birincil anahtar |
| `CustomerID` | Metin | Evet | → Customers.CustomerID |
| `Channel` | Seçenek | Evet | Email / Push / InApp |
| `PermissionStatus` | Seçenek | Evet | Granted / Denied |
| `UpdatedAt` | Zaman | Evet | — |

### PartnershipHistory

| Alan | Tür | Zorunlu | Kural veya bağlantı |
|---|---|---|---|
| `HistoryID` | Metin | Evet | Birincil anahtar |
| `PartnerID` | Metin | Evet | → BusinessPartners.PartnerID |
| `EventDate` | Zaman | Evet | — |
| `EventType` | Seçenek | Evet | Prospect / FirstContact / FreeListing / Suspended / Reactivated / MenuVerified / PriceUpdated / MeaningfulContact |
| `RelationshipStage` | Seçenek | Evet | Potential / Contacted / Listed / Suspended |
| `Notes` | Metin | Evet | — |
