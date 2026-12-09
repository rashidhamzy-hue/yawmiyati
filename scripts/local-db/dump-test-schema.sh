#!/usr/bin/env bash
# Writes src/test/helpers/brain-schema.json from the local database (scripts/local-db/run.sh up): for each table the unit
# tests fake, its columns, primary key and the columns an INSERT must supply (NOT NULL without a default).
# The fake database in the unit tests enforces exactly this, so "works in the test, fails on Postgres" cannot hide there.
set -euo pipefail
cd "$(dirname "$0")/../.."
TABLES="'brain_runs','brain_settings','brain_cost_ledger','brain_product_analysis','supplier_offers','supplier_capability_reports','taager_catalog','market_price_evidence','market_research_cache','brain_health','taager_stock_history','store_commerce_facts','brain_budget','brain_listings','listing_reviews','brain_session_requests'"
scripts/local-db/run.sh psql -At -c "
select jsonb_pretty(jsonb_object_agg(t.table_name, jsonb_build_object(
  'columns', (select jsonb_agg(c.column_name order by c.ordinal_position) from information_schema.columns c where c.table_schema='public' and c.table_name=t.table_name),
  'required', (select coalesce(jsonb_agg(c.column_name order by c.ordinal_position), '[]') from information_schema.columns c where c.table_schema='public' and c.table_name=t.table_name and c.is_nullable='NO' and c.column_default is null and c.is_identity='NO'),
  'not_null', (select coalesce(jsonb_agg(c.column_name order by c.ordinal_position), '[]') from information_schema.columns c where c.table_schema='public' and c.table_name=t.table_name and c.is_nullable='NO'),
  'pk', (select coalesce(jsonb_agg(a.attname order by array_position(i.indkey, a.attnum)), '[]') from pg_index i join pg_attribute a on a.attrelid=i.indrelid and a.attnum=any(i.indkey) where i.indrelid=('public.'||t.table_name)::regclass and i.indisprimary)
) order by t.table_name)) from information_schema.tables t where t.table_schema='public' and t.table_name in ($TABLES)" > src/test/helpers/brain-schema.json
echo "wrote src/test/helpers/brain-schema.json"
