# Session 5 handoff — 29 Nov 2026 ("no language mistakes, daily offers, final design pass")

PRs #232–#235, all merged to `main` on green `verify` and `responsive`. Both session-5 migrations are applied to staging `skhtunkknshvolturqlm` with the `Staging SQL` workflow and `docs/daily-offers-test.sql` passed there rollback-only. Edge functions were deployed by `deploy-brain` after #232 and #233. **Money spent: $0. No paid AI call was made.** Taager was not contacted. Claude switched no flag.

Status words: VERIFIED LIVE (seen working on deployed staging), DATABASE-TESTED (rollback-only test passed on staging), CI-PASSED (unit tests and build), BROWSER-CHECKED (real browser on the local build with fixtures), FIXTURE-ONLY, SOURCE-ONLY, NOT BUILT.

| Step | PR | What | Status |
|---|---|---|---|
| 1 Style guide and guard | #232 | `docs/ARABIC-STYLE.md`: one clear, warm, simple Arabic for all five stores; only local facts differ (country, currency, phone word, delivery area word, fees, times). `scripts/check-market-dictionaries.ts` now fails the build on a banned dialect word (each with what to say instead), a spelling fault (hamza, ة/ه, ى/ي, tanween, punctuation, Arabic-Indic digits), a shopper pronoun without «كِ», a string that differs between markets without being a local fact, or Arabic typed straight into a component. Test: `src/test/language-rules.test.ts` | CI-PASSED |
| 2 Rewrite | #232 | Every customer string in every market: header, chooser, home, sections, product, sets, offers, cart, order form, search, assistant, story, policy and help pages, errors, alt texts, page titles and descriptions (now inside the guard). 655 strings per market | CI-PASSED |
| 3 Proofreading | #232 | A second, independent reading string by string (5 must-fix, 33 should-fix applied). `docs/ARABIC-REVIEW-2026-11-29.md`: old → new by page (470 lines changed, 43 new, 181 unchanged, 2 removed) | CI-PASSED |
| 3 Browser check | #234 | `scripts/design-qa.cjs`: 24 page states × 5 markets × 390 and 1280 px = 232 pages; checks sideways scroll, clipped Arabic, Arabic-Indic digits, a heading ending on a lonely word, numbers without direction isolation, emoji flags. Result after the fixes: 0 problems | BROWSER-CHECKED |
| 4 Brain prompts from the first real pages | #232 | Read the 10 Saudi pages of run `8c1f5ce1` (29 Nov, $1.12). Found: 9 of 10 written in Saudi dialect (the old prompt asked for it), answers that hedge about "sources", warranty promises, opinion "specifications", policy questions inside product FAQ. Fixed in the content prompt and in the validator, which now blocks each of these and sends the exact words back for one rewrite. Research was sound (19 of 20 products with cited prices) but mixed product pages with category pages and resellers of the same item: it now labels page kind and seller kind, caps the weight of a price read from a listing page, and stores the date seen. `/admin` shows all of it and the cost per product | CI-PASSED; **never run with paid AI** |
| 5 Daily offers | #233, #234 | Section near the top of the home page named after the day ("عروض الثلاثاء") and `/<market>/offers/today`. Details below | DATABASE-TESTED; storefront BROWSER-CHECKED with fixtures; brain proposals CI-PASSED |
| 6 Flags | #234 | One 4:3 shape, 2 px corner, hairline edge; 20 px in the header chip, 24 px in the country menu, 30 px on the chooser; aligned to the text | BROWSER-CHECKED |
| 7 Final design pass | #234 | Phone header fits from 320 px in five markets with the cart icon (it was clipped at the left edge at 390 px); rails keep the first card on the page margin; compact empty and error states; "لا توجد نتائج" instead of "0 نتيجة" | BROWSER-CHECKED |
| Docs | #235 | This file, `CLAUDE.md` note, tracker | — |

Tests: 139 files, 873 tests. Guards and `deno check` green.

## Daily offers: how it works
- **Database** (`20261202090000_daily_offers.sql`, `20261202100000_daily_offers_supplier_minimum.sql`). Each market has its own clock (`store_commerce_facts.time_zone`: Riyadh, Dubai, Muscat, Cairo, Baghdad; Egypt's clock changes are handled by the zone). `store_daily_offers` holds one offer per product per day. `store_daily_offer_state` re-checks every offer on every read with Taager's current cost:
  - never a loss; at least the $2 floor per delivered order; at least 15% of its own price; at full Taager cost unless "Taager discounts proven" is on;
  - never under Taager's minimum price (one piece: its minimum, or its sale minimum while the sale covers the day; several pieces: Taager's own quantity minimum, else minimum × quantity);
  - a Taager-sale offer needs the sale to run 3 days past the day; saves her at least 3%; cheaper than what the product costs on the store anyway (price, running sale or standing quantity offer);
  - not offered in the last 7 days; never on a product whose price includes delivery; never if it would make one of our sets dearer than its pieces.
- **Honesty.** A crossed-out price is returned only if the product was on the visible store at that price for a full day before the offer's day; otherwise the card says "سعر اليوم". The offer ends at midnight in the market (the countdown runs to that instant). Fewer than 4 real offers: only those are shown; none: the section is not rendered. Nothing pads.
- **One price everywhere.** A one-piece offer becomes the listing's price of the day inside `store_listing_perks`, which the tiles, the product page, the cart and `order_catalog` (the server's order pricing) all read. An "N for X" offer joins the product's quantity offers the same way. A page left open past midnight cannot sell at yesterday's price: the server prices the order again and shows the new total.
- **Brain** (`_shared/brain/daily-offers.ts`, pure and unit-tested; runs in the daily loop). Proposes up to 12 for **tomorrow**: a Taager sale passed on in part, a quantity deal, or a one-day markdown of about 12% paid from the margin. Fresh first (new at Taager, fast-moving stock, running sale), at most 3 per section, no two near-identical products.
- **Approval.** `/admin` → Daily offers (Approve all per day, single decisions) and the morning brief's Approve all. The database refuses an unsafe offer. Autopilot approves the safe ones only when the owner has switched autopilot on.
- **Measurement.** Per day and market: seen and clicks (analytics counts for the placement `daily_offers`), add to cart of the offered products, orders and order value from our own table. In the morning brief and the panel.
- Public answer names no supplier: the kind is only `price` or `quantity`.

## State of staging (read 29 Nov, end of session)
- Migrations through `20261202100000`. Checkout, fulfilment, autopilot, "Taager discounts proven": off in all five markets. No daily offer exists yet.
- **Saudi "Show store to visitors" is ON** (switched by the owner at 14:31 UTC on 29 Nov; Claude did not touch it). 3 Saudi products are published. **Their pages were written by the old prompt, in Saudi dialect**: they do not meet the new language rule until they are rebuilt (step 1 below).
- Bundle taglines and other brain-written text already stored in the database keep their old wording until "Work out offers" / the next build writes them again.

## What the owner must do to test this session's work
1. **Test the brain fixes (paid, about $1.10–1.30, inside the $10/day cap).** `/admin` → Saudi → Yawmiyati Brain → **Build store → 5**. Research covers 25 products (about $0.033 each, less for products researched today) and 5 pages are written (about $0.045 each, up to twice that when the validator asks for a rewrite). Then read the 5 pages in Approvals: they must be in the new standard Arabic, with no "حسب المصادر", no warranty, no opinions under specifications, no delivery or payment question in the FAQ; each price must show its shop, page kind and date. Tell Claude what you see.
2. **Replace the 3 published Saudi pages**: after step 1 approve the rewritten pages and press Publish approved (or hide the store until then with "Show store to visitors").
3. **See daily offers (free).** `/admin` → Saudi → morning brief → **Run the daily loop now** → "Daily offers" shows tomorrow's proposals with profit in dollars → **Approve all**. They appear on `/sa` and `/sa/offers/today` at midnight Riyadh time. With only 3 products expect 0–3 offers; the section needs a real catalogue to reach 8–12.
4. Everything in the tracker's "What I must do" list still stands.

## Known issues
- **Standing offers (quantity discounts, sets, time-limited sales) do not yet enforce "never under Taager's minimum"** (owner rule #231). Daily offers do. First job next session: the same check in `store_offer_state`, with its test rewritten.
- `docs/store-offers-test.sql` assumes an empty Saudi store and now fails on staging at its rank check because real products are published there. It passes locally. Needs fixture ranks that do not depend on other listings.
- The brain's new prompts and validator have only seen the 10 real pages they were fixed from; the next paid run is the proof.
- The browser check ran on the local build with fixture products; hero and section photographs do not load there. Staging was not re-checked in a browser this session.
- `docs/daily-loop-test.sql` cannot run on the local database (no scheduler extension there); unchanged this session.
- Performance target (90) still open; not worked on this session.
- `claude/decisions-2026-11-29.md` was merged into the tracker at the end of the session, not as the first edit as asked.

## Improvements Claude added on its own initiative, and why
1. **"Only local facts differ" is a build rule**, not a habit: a string that differs between two markets must be a declared local fact, so dialect cannot creep back.
2. **Every banned word carries its replacement**, so a failing build says what to write.
3. **Arabic number agreement in one function** (`counted`): "قطعتان", "3 قطع", "11 قطعة" are right everywhere, including the countdown.
4. **Western digits in every market** through one number locale, so a price never mixes two digit systems.
5. **Page titles and descriptions moved into the dictionary** (closes a known issue from session 4).
6. **The assistant's paid answers pass the same language check** and use one fixed voice.
7. **Validator blocks warranty promises and source hedging** in product pages: both are honesty risks, not only style.
8. **Research records page kind, seller kind and date**, and a price read from a category page counts for less.
9. **Daily offers stay inside Taager's minimum**, keep sets cheaper than their pieces, and re-check free-delivery eligibility at the day's price: three ways a one-day price could have cost money.
10. **A minimum saving of 3%** so a token discount is never dressed up as an offer.
11. **The public answer never carries the supplier's name** (the first version returned the kind "taager_sale"; the test caught it).
12. **The page title does not name the day**, so a cached page can never show yesterday's name; the page itself does.
13. **The storefront refuses a "daily" answer that ends more than 25 hours away** and reloads the section at midnight.
14. **"سعر اليوم" on every tile** whose price ends within a day, wherever the product appears.
15. **A reusable browser harness** (`scripts/design-qa.cjs`) for language and design, with fixtures served only by request interception.
16. **Phone header rebuilt for 320 px**, found by the harness's screenshots.
17. **Stale standing-offers test corrected** for the pricing band.
