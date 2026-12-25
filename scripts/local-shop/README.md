# Local shop: the real storefront on fixtures

For screenshots, Lighthouse and layout work without touching the database (written 25 Dec 2026, when the Supabase
egress quota was nearly used up; it stays useful afterwards because it is repeatable).

```bash
# once per machine: a local certificate (the storefront only accepts an https database address)
D=/tmp/local-shop-tls; mkdir -p $D
openssl req -x509 -newkey rsa:2048 -nodes -keyout $D/key.pem -out $D/cert.pem -days 30 -subj "/CN=127.0.0.1" -addext "subjectAltName=IP:127.0.0.1"

TLS_KEY=$D/key.pem TLS_CERT=$D/cert.pem node scripts/local-shop/mock-supabase.mjs &    # the public functions, from fixtures/
NODE_EXTRA_CA_CERTS=$D/cert.pem NO_PROXY=127.0.0.1 no_proxy=127.0.0.1 \
  VITE_YAWMIYATI_SUPABASE_URL=https://127.0.0.1:54399 bun run dev --host 127.0.0.1 --port 4180
node scripts/local-shop/shots.cjs <name> /ae "/ae@[data-daily-offers]"   # 390 and 1280 px pictures into shots/<name>/
```

`path@selector` pictures one element; `FULL=1` pictures the whole page. The storefront keeps its copy of an answer for
30 minutes: restart it after changing the mock's settings.

- **Always set `VITE_YAWMIYATI_SUPABASE_URL`.** Without it the local storefront reads the real database (the staging
  address is the built-in default).
- `fixtures/` holds the public answers of each store as any visitor's browser gets them (catalogue page 1, offers, daily
  offers, delivery facts, two product pages). `fetch-fixtures.sh` refreshes them: about 0.5 MB, the only step that
  touches the database. Dates in them (an offer's end) are moved to "six hours from now" by the mock.
- `DAILY_COUNT='{"ae":1}'` trims the day's offers per store; `NOT_FEATURED='slug,slug'` marks products "not featured".
- Product pictures are fetched from the supplier's media host through the local `/media/p/` route, not from the database.
