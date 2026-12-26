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

See "Hesitation moments" below and the pictures in `docs/handoff/offers-final-shots/` (`before/`, `after/`).

## Tests

See "Checks run" at the end of this file.
