# Fable site session: log

Started 25 Dec 2026. Lane: the whole website except the products (no product rows, prices or pricing rules).
Approvals (owner, 25 Dec, question card): merge own PRs once `verify`, `database` and `responsive` pass, storefront deploys, and the
Staging SQL runs those PRs need. Still needs the owner's yes: ordering, spending, new paid services, contacting Taager, launch switches, deleting data.
Until 29 Dec: local builds and fixtures only. No live page checks, no Lighthouse on the live site, no load tests.

## Open question for the owner

- **Address form.** CLAUDE.md (owner, 10 Dec) says the general address («اطلب الآن», «يمكنك») and the guards fail a feminine form. The 25 Dec brief
  says "standard Arabic with the feminine forms". Until the owner says which, the general address stays (nothing is rewritten to the feminine).

## "Not featured" flag (for the products session, from 29 Dec)

Field name: **to be written here by the products session.** The storefront side is built against one function, `isFeatured(product)` in
`src/lib/store/featured.ts` (step planned below): the home page, daily offers, curated shelves and every "best" list ask it; section pages,
search and the product's own page do not.

## 1. Supabase egress (25 Dec, 04:10 to 04:50 UTC)

Quota: 4.55 of 5 GB used, resets 29 Dec. Read from the API gateway log of the last 24 hours (24 Dec 04:30 to 25 Dec 04:30 UTC; the log keeps one
day and has no response sizes, so bytes = rows returned x the average row size measured in the database, before compression).

| What | Requests | Rows returned | About (uncompressed) |
|---|---|---|---|
| **Product builds and order-site reruns** (edge functions, 05:00-08:00 and 12:00-13:00 UTC): `supplier_offers` | 250 | 72,000 | 430 MB |
| same: `taager_catalog` (whole catalogue of the store, each build) | 550 | 35,600 | 210 MB |
| same: `brain_product_analysis` | 190 | 44,500 | 80 MB |
| same: `brain_listings`, stock history, market evidence, research cache | 400 | 140,000 | 70 MB |
| Nightly loop, all five stores (03:20-03:40 UTC) | 520 | 13,000 | 20 MB |
| Storefront (Cloudflare Worker): `public_catalog` 446, product pages 438, offers 66 | 950 | | 25 MB |
| QA and probe runs from GitHub (browsers reading the catalogue, 3 runs) | 480 | | 10 MB |
| Owner pages (`owner_home`, `brain_analysis_page`) | 130 | | under 5 MB |
| Taager sync import (uploads: almost no egress) | 614 | | under 1 MB |
| Storage (pictures; mostly HEAD checks by the builds) | 915 | | under 10 MB |

**Finding: about 95% of the egress is the product builds, not the website.** Every build reads the store's whole Taager catalogue out of the database
into the edge function, writes it back as `supplier_offers`, and reads that back again (Saudi Arabia: 4,463 rows of about 6 KB, several times per
build). 24 Dec had about eight builds and three order-site reruns. The storefront, the snapshot rebuilds (they run inside the database and send
nothing out) and the nightly loop together are about 5%.

### Changes (each with its way back)

| # | Change | Where | Way back on 29 Dec |
|---|---|---|---|
| 1 | The Worker's copy of the catalogue, product pages, offers and facts is fresh for **30 minutes** (was 60 s) and may answer for 2 hours when the database fails (was 30 minutes) | `src/lib/store/public-edge.server.ts`: `FRESH_MS`, `STALE_MS` | `FRESH_MS=60_000`, `STALE_MS=30*60_000`; in `src/test/public-edge.test.ts` nothing needs changing (it uses the constants) |
| 2 | A fresh copy in the R2 bucket answers every isolate and every Cloudflare location, so the database is asked at most once per 30 minutes per page of data, whoever visits | same file, `readPublic` | Keep it (it is right for launch too); with `FRESH_MS` back at 60 s it costs one R2 read per cold isolate |
| 3 | An unchanged store's snapshot is rebuilt every **60 minutes** (was 20); a prepared copy answers up to 70 minutes (was 30). A change still rebuilds its store at the next minute | migration `20261225050000_egress_snapshot_every_60_minutes.sql` | `docs/handoff/revert-egress-2026-12-29.sql` (copy into `supabase/migrations/` with a new timestamp, apply; put line 87 of `docs/public-snapshot-test.sql` back to 31 minutes) |
| 4 | No live page checks, Lighthouse, shopping probe, integrity export or session export until 29 Dec | rule, nothing switched | none needed |

Not changed, on purpose: the nightly loop (order-site check, stock hiding, re-prices, offers, daily offers: about 20 MB a night for all five
stores, nothing in it is heavy) and the Taager sync import (uploads only).

What a visitor sees differently until 29 Dec: a price change or a product hidden for stock can take up to 30 minutes longer to show. Ordering is
off, and the order endpoint always prices from the live database, so nothing can be charged from a copy.

### Expected egress

- With **no product builds**: nightly loop 0.02 GB + storefront, owner pages and this session's own read-only SQL 0.01 to 0.02 GB =
  **about 0.03 to 0.04 GB a day**, so about 4.70 GB when the quota resets.
- **One day of builds like 24 Dec costs about 0.2 GB on its own.** Two such days before 29 Dec would pass 5 GB whatever the website does.
  So until 29 Dec: no product builds, no order-site reruns beyond the nightly one, no "integrity export". A Taager sync by the owner is fine
  (it uploads); the work that follows a sync (new products, builds) waits for the products session on 29 Dec.
- For the products session: the lasting fix is to do the catalogue ingest inside the database (one SQL function instead of reading 4,463 rows
  out and writing them back), and to ask only for the columns a step uses. That would cut a build from about 100 MB to a few MB.

## 2. Audit and plan

Follows the egress job (next step).

## Daily reports

(end of each day: what changed, screenshots, local Lighthouse numbers, egress, what is next)
