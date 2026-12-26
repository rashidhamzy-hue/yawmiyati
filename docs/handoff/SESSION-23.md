# Session 23 (website session, 25 December 2026)

The website lane only: no product rows, prices or pricing rules were touched. The full log, with every number, is
`docs/handoff/FABLE-SITE.md` (steps 1 to 27 and the daily reports). A products session ran in parallel (`SESSION-22.md`).

## What changed

| Area | Where to read | State |
|---|---|---|
| Phone menu, shorter home, footer, section page addresses, sitemaps, one indexing switch (off) | FABLE-SITE steps 9 to 13 | merged |
| Words pass and the owner's decisions of 25 Dec | `WORDS-AUDIT-2026-12-25.md` | merged |
| Style: one radius scale, one button set, tokens only | `docs/DESIGN-SYSTEM.md`, `scripts/style-census.mjs` | merged, guard in CI |
| Brand in one place | `BRAND-RENAME.md`, `supabase/functions/_shared/brand.ts` | merged, guard in CI |
| Ads: Meta and Snap, Pixel and Conversions API, one switch | `ADS-READINESS.md`, `src/lib/analytics/ads-switch.ts` | merged, **OFF** |
| Product page as a landing page | FABLE-SITE step 20, `StoreProductPage.tsx` | merged |
| Order-status tracking and owner report | `ORDER-STATUS.md` | merged, dark; **migration `20261229070000_order_status_tracking.sql` NOT applied** |
| Every other page polished | FABLE-SITE step 22, `PageParts.tsx` | merged |
| Accessibility and right-to-left | `ACCESSIBILITY-RTL-2026-12-26.md`, `scripts/check-rtl.mjs` | merged, guard in CI |
| Scale to 3,200 products per store | `SPEED-2026-12-25.md`, `src/lib/store/catalog-views.ts` | merged |
| Consistency review | `CONSISTENCY-REVIEW-2026-12-26.md` | merged |

## What was tested, and how far

- CI-PASSED: every pull request had `verify`, `database`, `responsive` green. 214 test files, 1,726 tests.
- DATABASE-TESTED (local database only): order-status tracking, 381 seeded orders.
- Local browser on fixtures: browser QA 25 of 25 after every piece; axe on 97 pages; Lighthouse on 41 pages.
- **Nothing is VERIFIED LIVE.** No live page, probe or Lighthouse was run (owner's instruction until 29 Dec), and
  Cloudflare's deploys cannot be read from a session.

## What still blocks launch

Unchanged from CLAUDE.md section 6. New from this session: the status names Taager reports are unknown until the G1
test (`ORDER-STATUS.md`); Snap's Pixel parameter names need checking with Snap's test tool (`ADS-READINESS.md`, 14 rows).

## What the owner must do

1. Answer the open questions in the end-of-day report of `FABLE-SITE.md`.
2. On or after 29 December say go for: reverting the egress saver, applying the order-status migration, the live checks.
3. Later: add the Pixel ids and tokens as settings (never in the repository); fill the status mapping after G1.

## For the next session

- Local shop: `scripts/local-shop/README.md` (stand-in, 3,200-product fixtures, `speed.mjs`). Block `*/media/photo-*` and
  `*/i/**` in browser runs: the Worker passes those on to outside hosts even locally.
- Helpers' worktrees live under `.claude/worktrees/` (git-ignored).
- CLAUDE.md was not edited by this session; section 4 needs rows for the brand config, catalogue views, `PageParts.tsx`,
  the order-status document and the new guards.

## Added 26 December

The owner answered the open questions; FABLE-SITE step 28 has what was applied (story removed, delivery "usually"
short form, hashed phone allowed with ads still OFF, top strip says cash, order status by number and phone). Two
migrations now wait for 29 December, in this order: `20261229070000_order_status_tracking.sql`,
`20261229080000_order_status_lookup.sql`. The owner said to stop until he gives the word on 29 December.

