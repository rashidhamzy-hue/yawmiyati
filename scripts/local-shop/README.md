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

`node scripts/local-shop/offers-shots.cjs <name>` pictures the offer system: product, set, cart and top strip in all five stores (`BASE`, `STORES`).

`path@selector` pictures one element; `FULL=1` pictures the whole page. The storefront keeps its copy of an answer for
30 minutes: restart it after changing the mock's settings.

- **Always set `VITE_YAWMIYATI_SUPABASE_URL`.** Without it the local storefront reads the real database (the staging
  address is the built-in default).
- `fixtures/` holds the public answers of each store as any visitor's browser gets them (catalogue page 1, offers, daily
  offers, delivery facts, two product pages). `fetch-fixtures.sh` refreshes them: about 0.5 MB, the only step that
  touches the database. Dates in them (an offer's end) are moved to "six hours from now" by the mock.
- `DAILY_COUNT='{"ae":1}'` trims the day's offers per store; `NOT_FEATURED='slug,slug'` marks products "not featured".
- Product pictures are fetched from the supplier's media host through the local `/media/p/` route, not from the database.

## Every kind of product page, and pages said twice (27 Dec 2026)

```bash
node scripts/local-shop/make-case-fixtures.mjs         # fixtures-cases/ (git-ignored): one picture, video, set, colours, quantity price, long title, no specs, above free delivery, out of stock, moved, gone
FIXTURES=fixtures-cases CHECKOUT_ON=1 TLS_KEY=$D/key.pem TLS_CERT=$D/cert.pem node scripts/local-shop/mock-supabase.mjs &
BASE=http://127.0.0.1:4180 PARALLEL=6 node scripts/local-shop/page-shots.cjs <out-folder>   # STORES, WIDTHS, ONLY narrow it
```

Pictures of every page type at 360, 390 and 1280 px in the five stores, and `measures.json`: where the price and the order button start,
page height, lines and links said twice, tap targets under 44 px.

## A big catalogue (scale work)

```bash
node scripts/local-shop/make-big-fixtures.mjs          # 3,200 products per store into fixtures-big/ (git-ignored); another size: add a number
FIXTURES=fixtures-big LOCAL_PICTURES=1 TLS_KEY=$D/key.pem TLS_CERT=$D/cert.pem node scripts/local-shop/mock-supabase.mjs &
```

- `make-big-fixtures.mjs` reads nothing but `fixtures/`: the real products stay (their pages and offers keep working) and
  the rest are generated, each with its own id, slug and Arabic title (the product type of a real title of the same
  section plus a use, material, size, colour or piece count), a price in the store's currency and steps, a rank, and the
  flags the storefront reads (`is_new`, `trending`, `offer`, a running lower price, free delivery, delivery in the price,
  `not_featured`, bundle). Three sections pass 500 products, `grooming` stays below 3 (not listed), `tools` and `car` are
  present. The same arguments always give the same files. `big.<store>.json` lists the counts and a few handy slugs.
  Commit the generator, never its output. Titles are for scale and layout, not for reading: some combinations are odd.
- `FIXTURES=<folder>` (a name beside the script, or a path) makes the stand-in answer from that folder. A folder that
  holds `public_catalog.<store>.json` (the whole catalogue in one file) is paged as the real `public_catalog` pages it:
  ordered by slug, `p_limit` 1 to 100 (50 when absent), `p_offset` 0 to 10,000. A product without a page file gets a page
  and a detail derived from one of the store's real pages (its own id, title, section, price flags and three placeholder
  pictures; the text under the title is the real page's). `public_catalog_search` is answered from the same files, in the
  migration's shape (listing_id, slug, title, price_minor, currency, relevance: 100 the title itself, 75 it starts with the
  words, 55 it holds them, 25 only the page's text holds them; best first, then slug; `p_limit` 1 to 60; a word under 2
  characters is refused). `SEARCH_FAIL=1` makes it fail, to try the storefront's fallback. The Worker's own views
  (`/api/public/view/<kind>`: home, section, search, related, rows, offers, sections, cart, assistant) are worked out by the storefront
  from the catalogue the stand-in sends; the stand-in knows nothing about them. Without `FIXTURES` nothing changes.
- `LOCAL_PICTURES=1`: every product picture in every answer becomes a placeholder the stand-in makes itself (eight tints,
  about 22 KB at 360 px and 90 KB full size, PNG), so a speed run asks neither the supplier's media host nor the real
  bucket for anything. `SLOW_MS=40` delays each answer; `QUIET=1` stops the per-request log lines;
  `GET /__counts` (add `?reset=1`) says how often each function was asked and the bytes sent.

## Speed runs

```bash
VITE_YAWMIYATI_SUPABASE_URL=https://127.0.0.1:54399 bun run build
(cd .output && NODE_EXTRA_CA_CERTS=$D/cert.pem NO_PROXY=127.0.0.1 no_proxy=127.0.0.1 npx -y wrangler@4 dev --ip 127.0.0.1 --port 8700) &
node scripts/local-shop/speed.mjs http://127.0.0.1:8700 --plan small --mock https://127.0.0.1:54399
node scripts/local-shop/speed.mjs http://127.0.0.1:8700 --plan big --fixtures scripts/local-shop/fixtures-big --mock https://127.0.0.1:54399
bun scripts/local-shop/catalog-cost.ts scripts/local-shop/fixtures-big sa     # what the store's own catalogue code costs at that size
```

- `speed.mjs` runs Lighthouse three times per page (`--runs`) and prints one table with the MEDIAN of performance,
  accessibility, best practices, SEO (the stores are `noindex` until launch, so "is-crawlable" fails on purpose), LCP, CLS, TBT, DOM nodes, total bytes and the HTML document's bytes, plus the catalogue
  requests the page made. Then a browser at 390 px records the page height, sideways scroll at 320/360/390/430, the
  pictures requested before any scroll, memory, and the time of a typed search, a sort change, a sub-section filter and
  "more" (CPU slowed 4x, `--cpu`). Every number is kept in `speed-out/<label>.json` (git-ignored).
  `--plan small` is every page type on today's fixtures; `--plan big` is the scale set (home, the largest section's page
  1, 2 and a deep page, a small section, a product, four searches) in Saudi Arabia and Egypt; `--pages '[{"name":…,"path":…}]'`
  is your own list. `--match text`, `--only lighthouse|browser`, `--resume 1`.
- It refuses any address that is not local. When you change the fixtures folder, stop the stand-in AND the storefront,
  delete `.wrangler/state/v3/cache` at the repository root (wrangler keeps its state there, not under `.output`), then
  start both: the Worker keeps its copy of an answer for 30 minutes, in memory and in that cache.
- Do nothing else on the machine while it runs: one busy core moved a phone score from 90 to 74 (25 Dec 2026). Before each
  Lighthouse run it waits until the machine is calm (`--calm 0.4` = under 40% busy, at most 3 minutes) and prints how busy
  it was; the table gives the best run beside the median.
- The Worker fetches the lifestyle photographs (`/media/photo-*`: heroes, section pictures) from a public photo host on
  every local request, because the local bucket is empty. To stay fully local add `--block '*/media/photo-*'`: the
  browser then never asks for them, and where such a photograph was the page's largest picture a product picture is measured instead.
- The page's analytics also leaves the machine: the build carries the public analytics key (`.env.production`), and the
  browser asks the Worker's own `/i/…` address, which passes the request on to the analytics host (seen in wrangler's log,
  25 Dec 2026: `/i/array/…/config`, `/i/static/…`). Block it too: `--block '*/media/photo-*,*/i/**'`.
- A page that answers 404 on purpose has `expect404: true` in the plan (Lighthouse refuses a 404 otherwise).
- These are local numbers: no network distance, a database that answers in a millisecond, placeholder pictures.
  They show what the page weighs and how the code behaves as the catalogue grows, not what a shopper in Riyadh sees.
