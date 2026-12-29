# Only Taager's offers, plus our free delivery (2 January 2027)

Owner's request of 28 December 2026. Built on the branch of pull request 833. **Nothing here is live.** Status: DATABASE-TESTED on a throw-away database; the storefront was looked at on made-up offers.

**The rule.** A store offers only what Taager lists: its sale, its quantity price, a second product at its second-product price, its own bundles. Ours is only free delivery from the fixed amounts. A price is crossed out only when it was charged for 30 days.

## 1. What a shopper sees

| Place | Before | Now |
|---|---|---|
| Product page, 2 or 3 pieces | our own prices, with or without a Taager price | only where Taager has a quantity price for that number; no other product shows 2 or 3 pieces |
| Product page, under the buttons | products that go with it | "Add it with this product for less": at most two second products, each with what it costs extra, its own price and one saving. Without such a pair: products that go with it, no claim |
| Cart | - | the same pairs for the products in it |
| Home and today's offers | daily cuts of ours | cuts only for products on sale at Taager that day; on a day without one, the pairs take the place |
| Offers page | themed sets of ours | pairs, then products with a quantity price |
| Free delivery | from 239 SAR, 159 AED, 24.900 OMR, 999 EGP, 59,000 IQD | the same |

All five stores work alike; how full each place is depends on what Taager lists there.

## 2. How many

The real number of each store cannot be known before the first night on the real database: it needs Taager's prices, which are not in this repository. `select public.taager_offer_counts_report('sa');` then gives it, without a supplier figure. What the titles of 26 December allow **at most**:

| Store | Products read | Could be the main product of a pair | Could be the second product | Bought several at a time |
|---|---|---|---|---|
| Saudi Arabia | 1,252 | 314 | 271 | 151 |
| UAE | 94 | 12 | 13 | 20 |
| Oman | 98 | 14 | 16 | 7 |
| Egypt | 278 | 33 | 35 | 36 |
| Iraq | 224 | 37 | 28 | 34 |

Only those with a Taager price for it, and that keep the money rules, become offers. Pairs: at most 60 a store, 2 for one main product, 12 a section.

## 3. The money

- Every offer is judged on the whole order: it keeps the profit floor and 12.5% after delivery and all costs, earns more than the main product alone, and never goes under Taager's lowest price for the order (`_shared/brain/pairs.ts`, the same sums in `store_offer_state_compute`).
- Which of the two products Taager treats as the second one is not known. When both have a second-product price, the worse way round counts.
- Even if Taager charged its ordinary price for every piece, an offer must still pay its part of a free delivery.
- `bun scripts/basket-sim.ts`: 200,000 baskets of made-up products through the real rules and the real order code (1 to 6 pieces, a pair several times, everything together, the thinnest products just over free delivery), three times with other numbers: none loses. A basket of only the thinnest products that just reaches free delivery earns less than 12.5%, never less than nothing. With `--input` it runs on a private export of the real products.
- **Not built:** a product that is sold only together with another one. A second product must be on sale on its own page too.

## 4. When ordering may open

`20270102090000_taager_offer_trust.sql`. While ordering is off, prices may use what Taager lists. `stores.checkout_enabled` can be switched on only when every kind of offer the store uses is confirmed (`taager_offers_not_confirmed` names the kinds that are not), in one of two ways:

- a test order: `taager_offer_tested(store, kind, expected, charged, note)`, once per kind (`sale`, `quantity`, `second_product`, `bundle`);
- where no test order is possible: `taager_offer_watch(store, kind, note)`; then each of the first five orders of that kind is compared with `taager_order_charged(store, order, charged, note)`. Until one of the five is compared, it counts as open; the sixth order gets no such offer.

A charge that differs by more than 0.5% switches that kind off in that store at once and writes to the owner. A new trigger on `store_orders` writes down what Taager should charge; the order code itself was not touched.

## 5. Market prices

`20270102091000_market_check_58.sql` holds the verdicts of the CSV (58 products: 37 Saudi, 21 Iraqi). 35 are too dear (27 and 8): last in every list, never on home, in offers or in ads. After each price change they are judged again and come back by themselves when the price is close enough. The CSV's "too dear" is followed for exact matches and look-alikes alike. For the prices the store sets each night only an exact match counts; a look-alike is a reference. An unknown delivery fee stays unknown. Saudi 17795 goes off sale.

## 6. Taager's own bundles

`20270102093000_taager_bundle_queue.sql` and `_shared/brain/taager-bundles.ts`: each night every bundle that can be ordered is looked at and ranked by demand, profit and market. Kept: cheaper than its pieces alone by 5% or more, and inside the money rules. `brain_bundle_queue` holds the proposed price, the contents, Taager's pictures and what is left to do. It publishes nothing. Each still needs a person to see that the picture shows everything in the box, and a written page.

## 7. Prepared, not applied (`docs/handoff/after-2027-01-02/`)

- `1-iraq-prices.sql`: 16026 at 107,500, 15419 at 109,500, 22683 at 113,500, all with free delivery. It checks every rule (`owner_price_check`) and sets all three or none. The rules could not be checked here: they need Taager's prices.
- **18568 at 107,500 is left out:** pull request 833 takes this pressure cooker off sale on 29 December, because no voltage is stated and the video shows another make. The CSV also found a look-alike at 45,000.
- `2-titles.sql`: Saudi 16279 loses "green clay" from its title; the tube names cica only. The text of its page may still say it: read the page then.
- `3-hide-21860-only-if-confirmed.sql`: only after a look at Taager's page.

Already corrected in pull request 833: 21878, 22252, 19774, 21799, 13659, 20079, 21083, 15015, 16826, 19911, 15419, 16026, 10210, 22683, 22442, 11945, 21699 (its photos show white granules; the page now says so although the label prints POWER GEL).

**Need a look at Taager's page:** 21860 (IN STYLER on the box, Clara at Taager), 13665 (800 W, or 500 to 600 W), 21984 (warranty of 1 or 2 years), 20269 Iraq (for adults or children), 21583 Iraq (with a phone app or not).

## 8. Prices per piece

`_shared/pricing/per-piece.ts` and `src/lib/store/piece-price.ts` are the one place for a price per piece and a saving: whole dinars in steps the store uses, never "41,166.700". A price per piece is rounded up and a saving down, so neither promises too much. `src/test/piece-price.test.ts` covers the five currencies. Not touched, because another session works there: `src/lib/store/shop-assistant.ts:158` and `_shared/assistant/core.ts:183` write amounts with their own code and may show such decimals.

## 9. One change, everywhere

`bun scripts/one-change-sim.ts --table`: 18 changes and 8 failing steps in 5 stores, 17 places. New: a quantity price ends, a second-product price starts and ends, Taager charges one of them wrongly. Pairs are ordered through the real cart and order code.

| Change at Taager | What happened | product page | category | search | home | offers page | sets | recommendations | cart | order form total | order site | assistant | product feeds | structured data | admin | Telegram | deal list | ad list |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Cost up | price raised | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state / nothing old | new state |
| Minimum price up | price raised | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state |
| Maximum price down | price lowered | new state | new state | new state | new state | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state |
| Quantity price | a price for 2 or 3 pieces appears | new state | new state | new state | new state | new state | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state |
| Quantity price ends | the price for 2 or 3 pieces is gone | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state |
| Sale starts | today's lower price | new state | new state | new state | new state | new state | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state |
| Sale ends | back to the normal price | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state |
| Second-product price | a pair with it appears | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state |
| Second-product price ends | its pairs are gone | new state | new state | new state | new state | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state |
| Stock to zero | hidden | gone | gone | gone | gone | gone | gone | gone | gone | refused | refused | gone | gone | gone | new state | new state | gone | gone |
| Stock back | on sale again | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state |
| A bundle's piece runs out | bundle hidden | gone | gone | gone | gone | gone | gone | gone | gone | refused | refused | gone | gone | gone | new state | new state | gone | gone |
| The piece is back | bundle on sale again | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state |
| Bundle contents | hidden, page to correct | gone | gone | gone | gone | gone | gone | gone | gone | refused | refused | gone | gone | gone | new state | new state | gone | gone |
| New product | news only, until we list it | not shown | not shown | not shown | not shown | not shown | not shown | not shown | cannot be | cannot be | cannot be | not shown | not shown | not shown | counted as new | new state | cannot be | cannot be |
| Product removed | hidden | gone | gone | gone | gone | gone | gone | gone | gone | refused | refused | gone | gone | gone | new state | new state | gone | gone |
| Taager charges a quantity price wrongly | no quantity prices in this store, the owner is told | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state |
| Taager charges a second product wrongly | no pairs in this store, the owner is told | new state | new state | new state | new state | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state |

## 10. Not proven

1. That Taager really charges its sale, quantity and second-product prices for our orders, which product it takes as the second, what it does with 4 or more pieces, and whether two products leave in one parcel.
2. How many offers each store shows.
3. That the three Iraqi prices keep the rules.
4. The look with real offers, on the live site.

## 11. Go-live steps

After **all** steps of `ADS-SOCIAL-2026-12-28.md`, section 7, up to and including the first full Taager sync (step 22). Never between 03:15 and 04:05 UTC.

1. Owner: write that this may go live.
2. Claude: bring `main` into this pull request, wait for green checks, take it out of draft, merge. See that **Deploy Yawmiyati Brain** is green.
3. At once, with Staging SQL, in this order: `20270102090000`, `20270102091000`, `20270102092000`, `20270102093000`, `20270102094000`.
4. Staging SQL, `kind=test`: `taager-offer-trust-test.sql`, `market-check-58-test.sql`, `taager-only-offers-test.sql`, `owner-price-check-test.sql`.
5. Start the nightly work one store at a time (`brain_daily_rerun`), Saudi Arabia first. Then for each store: `taager_offer_counts_report` and the price audit, which must show 0 flags. **Stop if a store shows no offer at all or the audit has a flag.**
6. `bun scripts/basket-sim.ts --input <private export>` on the real products: none may lose.
7. Storefront QA (at most 30 pages a store), the shopping probe, Lighthouse.
8. Owner: yes to the three Iraqi prices, then `1-iraq-prices.sql`; then `2-titles.sql`. Look at the five products of section 7.
9. Later, before ordering opens in a store: test orders, or `taager_offer_watch`, for each kind of offer it uses.

If something is wrong: `taager_offer_trust_set(store, kind, 'off', note)` takes one kind of offer off in one store on the next copy, within about a minute.
