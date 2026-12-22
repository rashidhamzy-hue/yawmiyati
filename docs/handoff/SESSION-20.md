# Session 20 (22 Dec 2026)

Approvals (owner, 22 Dec 2026): merge own PRs once `verify` and `database` pass (and `responsive` when the storefront changed), and
run the Staging SQL runs that apply them. A failing Workers Build on a doc-only or migration-only branch does not block. Still
needs the owner's yes: ordering, spending, contacting Taager, launch switches, deleting data that can't be recreated. Ordering,
indexing and the daily task stay off. No every-product live check until the upgrade to Pro (planned about 26 Dec): at most 30 pages per store.

## Log

1. **Database measured, 17:00 UTC**: 496 MB (free plan: read-only at 500). `brain_product_analysis` 229 MB: 190,600 of its 198,000 rows are
   products a build left out, one row per Taager product per build. `supplier_offers` 75 MB: about 35 MB empty space and 17 MB a second
   copy of `taager_catalog`. `brain_session_requests` 48 MB: 31 MB prompts of finished builds.
2. **Owner's yes to three deletions (22 Dec)**, none of which can be recreated exactly: the repeated "left out" rows (about 175,000; the
   newest row of every different verdict stays, and so does every row researched, priced, written, decided or paid for), the prompts of
   finished session builds (answers stay), the scheduler's log older than 7 days.
   `20261222310000` prompts, log and the nightly job `yawmiyati-housekeeping` (04:41 UTC); `20261222320000` supplier_offers;
   `20261222330000` repeated verdicts. Test: `housekeeping`.
3. **Egress, what the code shows**: a Saudi build read the whole catalogue four times (about 73 MB of JSON before compression). The
   audit step no longer reads the raw copy and, in a build for chosen products, reads only those: about 33 MB less per Saudi build.
   The repository is public: no archive with Taager's costs may be put in it.

## 4. Diet applied (17:20–17:35 UTC, 22 Dec)

[PR 699](https://github.com/rashidhamzy-hue/yawmiyati/pull/699) merged (`verify`, `database` passed; edge functions deployed). Measured in the live database after each migration:

| Step | Database |
|---|---|
| Before | 497 MB |
| Page-writing prompts, scheduler log over 7 days, nightly housekeeping job | 456 MB |
| Second copy of Taager's raw data in `supplier_offers` (it stays in `taager_catalog`) | 404 MB |
| Repeated "left out" verdicts | **221 MB** |

All 7,486 page requests and all 7,036 supplier offers are still there; no build was open. `store_twin_candidates` answers 0 for ae, om, eg, iq
(Saudi Arabia not run). Not yet seen: a night's run on the smaller tables (first one 23 Dec, 03:20 UTC).

## 5. Ads readiness

- **Already there**: Pixel + Conversions API with one shared event id (waiting for the Pixel ID and token), order statuses read
  every night from the five order sites, hreflang and canonicals, sitemaps.
- **Fixed**: an ad's visitor who accepted the consent prompt after landing was never counted as a product view (the page's
  events now wait in memory and are sent once when they accept; refusing drops them); the click id is built from the ad's address when the Pixel has
  not written its cookie yet; "checkout started" carries products, value and pieces; Omani amounts keep three decimals;
  a refusal by Meta is logged (status only) instead of being reported as sent.
- **New**: `/admin` → "Orders by product" (`brain_order_report`): orders, confirmed, shipped, delivered, returned, refused, cancelled or no answer, profit
  per delivered order in USD. It names any Taager status we do not recognise. The status names are unproven until the first real order.
- **Product pages**: every live page has an FAQ. 39 of 1,722 had no "what's in the box": they now name the product itself.
  78 have no "how to use" (most in Saudi Arabia, 59).
- **Live checks**: "Staging storefront QA (live)" has a `sample` input (1 to 15 products per store, at 320 px and 1280 px, so 30 pages at most).

[PR 700](https://github.com/rashidhamzy-hue/yawmiyati/pull/700) merged 17:36 UTC (`verify`, `database`, `responsive` passed); migration `20261222340000` applied with Staging SQL;
main's checks and Cloudflare deploy passed; the five stores, a product page and `/admin` answer 200. Its "Workers Builds" check failed before the merge: Cloudflare's preview step
asks for a `previews` block in the Wrangler configuration, on every pull request branch, while main's own build passes.

## 6. Memory settings: left as they are

Postgres's memory settings can only be changed through Supabase's management API with a restart, and the Pro upgrade replaces the machine within days.
The pressure came from the large tables and the builds that read them, which steps 1 to 4 cut. Look again after the first night on Pro.

## 7. Ad candidates and the UAE test order

- Twenty candidates with four reserves: `market-check-ads-2026-12-22.md` (Duet's list). Profit figures went to the owner in chat only: this repository is public.
- `G1-RUN-SHEET-UAE.md` brought up to date: today's basket (2 mint sprays AED 89, 1 repair tape AED 59, delivery AED 19: about AED 167, US$45), the owner's
  clicks in order, and the switch-off migration merged in advance so that switching off never waits for checks. Ordering is still off in every store.
- **Open question for the owner**: some live products are priced more than 40% over Taager's minimum (ae 4, eg 13, iq 5, om 0, sa 28; two of the UAE ones have
  a Duet pass). Nearly all were published before the rule of 20/21 Dec. Nothing was changed; none is an ad candidate.
