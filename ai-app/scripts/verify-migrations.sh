#!/usr/bin/env bash
# Migration'ları GEÇİCİ, boş, yerel bir Postgres kümesinde sınar ve siler. Canlı Supabase'e bağlanmaz.
# Gerekli: PostgreSQL 15+ (initdb, pg_ctl, psql). Kullanım: bash scripts/verify-migrations.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BIN="${PG_BIN:-$(dirname "$(command -v initdb || ls /usr/lib/postgresql/*/bin/initdb | tail -1)")}"
TMP="$(mktemp -d)"; PORT="${PG_PORT:-55432}"
cleanup() { "$BIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT
"$BIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
"$BIN/pg_ctl" -D "$TMP/data" -o "-p $PORT -k $TMP -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null
PSQL=("$BIN/psql" -h "$TMP" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -t -A)
"${PSQL[@]}" -f "$ROOT/supabase/tests/00_supabase_stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do echo "→ $(basename "$f")"; "${PSQL[@]}" -f "$f"; done
"${PSQL[@]}" -f "$ROOT/supabase/tests/10_rls_and_validation.sql"
"${PSQL[@]}" -f "$ROOT/supabase/tests/30_user_accounts.sql"
"${PSQL[@]}" -f "$ROOT/supabase/tests/40_reviews.sql"
"${PSQL[@]}" -f "$ROOT/supabase/tests/50_admin.sql"
"${PSQL[@]}" -f "$ROOT/supabase/tests/70_delivery.sql"
# M49.1: bağlantı aktarım dosyası boş tablolara uygulanır, ikinci kez çalıştırılınca hiçbir şeyi değiştirmez
# --drafts: uygulanmamış taslak şemaları da (yalnız yerelde) dene
if [[ "${1:-}" == "--drafts" ]]; then for f in "$ROOT"/supabase/drafts/*.sql; do echo "→ TASLAK $(basename "$f")"; "${PSQL[@]}" -f "$f"; done; fi
# Doğrulanmış veri aktarım dosyasını (canlıya uygulanmamış) yerel boş kümede dene
"${PSQL[@]}" -c "truncate public.restaurants cascade;"
"${PSQL[@]}" -f "${SEED_FILE:-$ROOT/supabase/seed/verified-bandirma.sql}"
"${PSQL[@]}" -c "select 'aktarım denemesi: ' || (select count(*) from public.restaurants) || ' marka, ' || (select count(*) from public.branches) || ' şube, ' || (select count(*) from public.branch_verifications where status='verified') || ' doğrulama, ' || (select count(*) from public.dish_prices) || ' fiyat, ' || (select count(*) from public.dish_prices where observed_precision='month') || ' ay-hassasiyetli fiyat';"
"${PSQL[@]}" -c "set role anon; select 'anon görünür şube: ' || count(*) || ' · bütçe fiyatı: ' || (select count(*) from public.budget_dish_prices) || ' · servis ücretli fiyat: ' || (select count(*) from public.budget_dish_prices where extra_fee_kurus > 0) || ' · teyitsiz kaynak: ' || (select count(*) from public.menu_sources where price_status = 'unconfirmed') from public.branches;"
# Aktarım dosyası bütünlüğü: beklenen sayılar ve tutarlılık (canlı aktarım sonrası aynı sorgu salt okunur çalıştırılır)
"${PSQL[@]}" -F ' | ' -f "$ROOT/supabase/tests/20_seed_integrity.sql" | cut -d'|' -f1-2
# İçerik parmak izi: iki aktarım dosyasının (tam / kompakt) aynı veriyi ürettiğini karşılaştırmak için
"${PSQL[@]}" -c "select 'parmak izi: ' || md5(string_agg(x, '|' order by x)) from (
  select concat_ws(';', b.slug, r.slug, r.name, r.brand, b.name, b.category, b.osm_type, b.osm_id, b.lat, b.lon, b.address, b.neighbourhood, b.cuisines::text, b.opening_hours, b.branch_label, b.student_priority, b.cover_key, b.cover_needed, v.basis, v.checked_at) x
    from public.branches b join public.restaurants r on r.id = b.restaurant_id join public.branch_verifications v on v.branch_id = b.id
  union all select concat_ws(';', b.slug, s.kind, s.url, s.title, s.note, s.accessed_at, s.published_at) from public.verification_sources s join public.branches b on b.id = s.branch_id
  union all select concat_ws(';', b.slug, m.kind, m.url, m.description, m.price_status, m.title, m.price_date, m.captured_at, m.verified_at) from public.menu_sources m join public.branches b on b.id = m.branch_id
  union all select concat_ws(';', b.slug, f.label, f.amount_kurus, f.per, f.note) from public.menu_fees f join public.branches b on b.id = f.branch_id
  union all select concat_ws(';', d.slug, b.slug, k.name, k.position, d.name, d.description, p.price_kurus, p.observed_at, p.observed_precision, p.verified_at)
    from public.dishes d join public.branches b on b.id = d.branch_id join public.menu_categories k on k.id = d.category_id join public.dish_prices p on p.dish_id = d.id
) q;"
