# Offers session, 26 December 2026: one system for prices, delivery, offers and sets

Log of the offers session. Branch `claude/trusting-rubin-qe3pg9`, started from pull request 801's branch
(`claude/elegant-pasteur-wntgt4`, efa7a99). Its pull request contains 801 and is merged in 801's place on 29 December.
Nothing here was merged, applied to the database or run against the live store.

Status words as in CLAUDE.md: everything below is CI-PASSED or DATABASE-TESTED on a local copy at best. Nothing is
VERIFIED LIVE before 29 December.

## The owner's decisions (26 December 2026) and where each one lives

| Decision | Where |
|---|---|
| Free delivery from 239 SAR, 159 AED, 24.900 OMR, 999 EGP, 59,000 IQD. Every product counts. Fixed: no step raises them | `FREE_DELIVERY_FROM` in `supabase/functions/_shared/pricing/offer-rules.ts`; `freeDeliveryPlan` in `brain/offers.ts` returns only this amount; migration `20261230100000` saves the five amounts |
| Every price, deal, set and daily offer keeps at least 12.5% of what the shopper pays | `ORDER_MIN_MARGIN_BPS = 1250`; read by `economics.ts` (the margin band), `ladder.ts`, `bundles.ts`, `daily-offers.ts`; `store_commerce_facts.margin_min_bps = 1250`; `brain_publish_prepared` |
| A product that cannot keep 12.5% is re-priced or hidden, the amount never moves | the nightly price step (`learn/daily.ts`, `proposeReprices`); `freeDeliveryPlan` only names the product (`under_share`) |
| Two levels per delivered order, normal and flexible (the owner's figures are `PROFIT_LEVEL_USD`) | `PROFIT_LEVEL_USD`; `floorUsd(market, level)` in `economics.ts`; column `store_commerce_facts.margin_floor_flexible_minor` |
| Flexible only to come closer to a known market price or to list a product that would stay out; at most 20% of the shown products; the reason saved; never an ad candidate | `pricing/profit-level.ts` (`flexibleReason`, `chooseFlexible`, `flexibleCap`); the night saves the choice with `brain_profit_levels_save(store, rows)` into `brain_listings.pricing.profit_level`; `ad-rule.ts` reason `flexible_profit_level` |
| A product that gets free delivery alone may earn less than its level, never a loss | the price audit flag `free_delivery_loses` and the database check `loss_on_thinnest_basket` now mean a real loss only |
| Quantity prices (2 and 3 pieces) only for products people buy several of | `pricing/quantity-type.ts` (`boughtInSeveral`): the product type is read from the first words of the title, a device or one-per-home word anywhere wins, and a single piece above `SEVERAL_MAX_SINGLE` never gets one. `ladderProposals` skips the rest |
| Sets, daily offers, wording | unchanged rules of `OFFERS-SYSTEM.md`, now at 12.5% |

Why 12.5% is enough: 12.5% of each store's amount is more than that store's delivery fee plus the cost of undelivered
orders, so an order that reaches the amount pays its own delivery from the smallest share any product keeps.
`src/test/offer-system.test.tsx` asserts this for every store and every delivery area of Egypt.

## Part A: the money

- `scripts/basket-sim.ts` reads a private export of the products on sale (kept outside the repository) and builds
  at least 20,000 baskets per store with the real rule functions: one product, two, three, a quantity deal, a set,
  a daily cut, baskets of the thinnest products only, and the thinnest products just over the free-delivery amount.
  It prints the lowest and the average profit per order of each kind and exits 1 if any basket loses.
- Result on the 1,947 products on sale on 26 December: 195,000 baskets, **no basket loses money in any store**.
  Every product on sale already keeps 12.5% of its price at its normal level, so the night has nothing to re-price or
  hide and chooses no flexible product today. The table of figures is in the owner's report, not in this repository.
- Oman has no product today that can carry a real daily cut; the daily offer row there stays empty rather than invented.

## Part B and C: the shopper's screens

Walked on the local shop (the real storefront on fixtures, `scripts/local-shop/walk-shots.cjs`), all five stores at 360,
390 and 1280 px: one cheap product; one product at or above the free amount; two products just under it, then a
suggestion; three pieces of a product with quantity prices; a set plus a product; a daily offer and the offers page;
Egypt with three delivery areas. 255 pictures per run; the repository keeps the 360 px product page, cart, order form
and quantity choice of each store, and Egypt's areas, in `docs/handoff/offers-final-shots/before/` and `after/`.
`after/walk.txt` is what each screen said. In every store the words and totals are the same at the three widths, and
the total at the door is the same on the product page, the cart and the order form.

### Hesitation moments, and what was done

| Where | What made a shopper stop | Now |
|---|---|---|
| Top strip | Three facts on two lines at 360 px, the fee among them | One line, two facts: «الدفع نقدًا عند الاستلام · توصيل مجاني من X». Measured at 360 px in all five stores: one line |
| Product page, under the price | «+ التوصيل 28 ر.س لكل طلب», the free amount only in the strip | One short line: the fee and «مجاني للطلبات من X»; a product that reaches the amount alone says «التوصيل مجاني لهذا الطلب» in a green label |
| Product page, quantity | «2 بـ X بدل Y» rows with a price per piece: four figures a row | «قطعة واحدة / قطعتان / 3 قطع», the price, «وفّر N» and the crossed total; one label «أقل سعر للقطعة»; the box under it states delivery and the total at the door for the choice |
| Product page, facts box | The delivery fee a third time | The fee is said under the price and in the total only |
| Product page, one-per-home product | Nothing to add to the order | One or two matching products (`MatchingProducts.tsx`) in place of quantity prices |
| Cart | Suggestions not tied to the missing amount | Amount left with a bar; up to 3 suggestions, only from the cart's own sections and never dearer than the dearest product in the cart (owner, 30 Dec 2026; it was paired sections and up to twice the gap); the one that closes the gap is marked; «طلبك مؤهّل للتوصيل المجاني» once when reached |
| Order form | Is this the same total as in the cart? | A folded summary with the total at the top, the form, then products, delivery and the total at the door: the cart's figures, checked by the walk |
| Daily offers, offers page, sets | A percentage chip on some cards and «وفّر» on others | One way everywhere: the crossed-out real price and «وفّر N» |
| Egypt | Would the total change with the area? | One fee for the whole country: the total does not move between Cairo, Alexandria and Minya |

### Still weak

- Just under the amount the total with delivery is already above it (Oman: products 22.400 plus delivery 3 is 25.400, and
  free delivery starts at 24.900). The bar says how much is missing and the first suggestion closes it; nothing more is said.
- The suggestions in the fixtures are often dearer than the gap (79 SAR for a gap of 31) because few cheap products
  match the cart. The rule prefers the closest price; the live catalogue has more to choose from.
- The order bar says «التوصيل مجاني», the line under the price «التوصيل مجاني لهذا الطلب»: same meaning, two lengths.
- `ProductRecommendations.tsx` hides "complete the set" when matching products are drawn by looking at the page; it
  works and is tested, but it depends on the order the parts are drawn in.
- No table rule stops another free-delivery amount being saved by hand; the code saves only the fixed five and
  `docs/offer-system-test.sql` compares the saved rows.
- A heated mug with a USB base counts as one-per-home (the word "USB" decides), so it gets no quantity price.
- The simulation's sets are pairs from one section, not the themed sets of `bundles.ts`; they are a harder case, not the real list.

## Checks run (26 December, on this branch, nothing live)

- `bun run build`: passes. `bunx vitest run`: 216 files, 2,021 tests, all pass.
- Guards: market dictionaries (830 strings per market), supplier figures, brand, contrast, style census, RTL, storefront
  truth, simulation boundary, offer fixture isolation: all pass.
- Database: a new local database built from all 389 migrations; the 77 rollback-only SQL tests of the `database` check
  pass, `offer-system` among them. Three other test files that are not in that check fail on the local copy
  (`assistant-budget` and `commercial-review-concurrency` stop at «Unauthorized» / «Access denied»; `order-site-check`
  stops in its own third step); none of them reads a function this branch changes, and they were not compared with `main`.
- `src/test/helpers/brain-schema.json` regenerated (the new column).
- Price audit rules: covered by `src/test/price-audit.test.ts`; the audit against the real database runs on 29 December
  after the migrations (it needs the service role, which a session does not have).
- Basket simulation on the products on sale: no basket loses.

## 29 December, in this order

The steps are in `OFFERS-SYSTEM.md`, "On 29 December, in this order" (updated): the migrations already on `main` first,
then `20261230090000`, then `20261230100000`, then merge pull request 818 in place of 801, then the night's run or a
snapshot refresh, then the price audit, the live QA sample and the shopping probe.
