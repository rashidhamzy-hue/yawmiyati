#!/usr/bin/env bash
# One small read of the PUBLIC answers of each store (what any visitor's browser gets), saved as fixtures for the local
# shop (scripts/local-shop/README.md). About 0.5 MB in all. Run it by hand, rarely: it is the only step that touches the
# database. Nothing private is read: the publishable key only reaches the public functions.
set -euo pipefail
cd "$(dirname "$0")/fixtures"
ORIGIN=$(grep '^VITE_YAWMIYATI_SUPABASE_URL=' ../../../.env.production | cut -d= -f2-)
KEY=$(grep '^VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY=' ../../../.env.production | cut -d= -f2-)
rpc(){ curl --fail --silent --show-error --compressed -X POST "$ORIGIN/rest/v1/rpc/$1" -H "apikey: $KEY" -H "content-type: application/json" -d "$2"; }
for s in sa ae om eg iq; do
  rpc public_catalog "{\"p_store\":\"$s\",\"p_limit\":100,\"p_offset\":0}" > "public_catalog.$s.0.json"
  if [ "$s" = sa ]; then rpc public_catalog "{\"p_store\":\"$s\",\"p_limit\":100,\"p_offset\":100}" > "public_catalog.$s.100.json"; fi
  rpc public_store_offers "{\"p_store\":\"$s\"}" > "public_store_offers.$s.json"
  rpc public_daily_offers "{\"p_store\":\"$s\"}" > "public_daily_offers.$s.json"
  rpc public_market_facts "{\"p_store\":\"$s\"}" > "public_market_facts.$s.json"
  # Two product pages per store: the first product of the catalogue and the first with a running offer.
  for slug in $(node -e '
    const rows=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));
    const pick=[rows[0],rows.find(r=>r.offer||r.sale_price_minor)||rows[1]].filter(Boolean).map(r=>r.slug);
    console.log([...new Set(pick)].join(" "))' "public_catalog.$s.0.json"); do
    rpc public_product_page "{\"p_store\":\"$s\",\"p_slug\":\"$slug\"}" > "public_product_page.$s.$slug.json"
    rpc public_catalog_detail "{\"p_store\":\"$s\",\"p_slug\":\"$slug\"}" > "public_catalog_detail.$s.$slug.json"
  done
done
du -sh .
