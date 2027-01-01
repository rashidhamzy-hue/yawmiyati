# Session M2 (1 January 2027): prices, offers and free delivery

Finished. Nothing opened, no sync, no ads, nothing spent, the catalogue pause untouched. No figure of Taager's stands in this file or in the code.

## State

| Item | State |
|---|---|
| Four migrations `20270201090000` to `20270201120000`, each with an undo file and a test | applied 1 January 2027, 15:48 to 15:50 UTC (VERIFIED LIVE) |
| Storefront, all edge functions, `/admin` | on main and deployed (pull request 1011) |
| Quantity prices that save too little | taken off: 3 in Saudi Arabia, 2 in the UAE (VERIFIED LIVE) |
| Smart pricing | OFF in all five stores; the first alignment is armed in all five and waits for the end of the pause (DATABASE-TESTED on a copy of the real catalogue) |
| The file of comparisons | private, never in the repository. Loaded on the owner's yes on 1 January 2027, 17:12 UTC, directly in the database by this session (the log says `session`, not the owner): 23 rows of real shops, 109 of similar stores (sa 58, iq 51); they count until 30 January. No price changed (VERIFIED LIVE) |
| The too-dear rule, run for the first time on the real store by that load | marked `not_featured`, still on sale: sa 152, eg 17, ae 3, om 1, iq 1. Most come from checks the store already had, not from the file. The marks go by themselves once a price or a check passes |

## What was built

1. **Two kinds of comparison, never mixed.** *Real shops* (Noon, Extra, Carrefour, Miswag…): `market_price_evidence`, read by `real_shop_doors`; a PASS or a FAIL by the 15% rule, and an ad needs a PASS not
   older than 14 days. *Similar stores* (souqwaffar, hayak, yousry…): `similar_store_prices`, read by `similar_store_doors`; never a PASS or FAIL. Each row has its date and link and how sure the match is. What
   follows from both for a product stands in `product_standing`. A row older than 30 days counts no more. The percentages are in the table `price_rules` only.
2. **Saudi Arabia follows similar stores**, Iraq and the others do not. Where the price cannot come near enough, or fails at a real shop, the product stays on sale but is marked `not_featured`: not on the home page, not first in a list, not in
   offers' shelves, not in an ad. The mark goes by itself when a later price or check passes; a mark somebody else set is never touched.
3. **Smart pricing is finished**: roles saved each night, offers by role, its card in `/admin` → Settings → "Prices and comparisons" (one switch a store, the proven payout rate, the import, the first alignment). In the cart
   the database chooses the product that completes free delivery (`public_cart_closer`): it weighs the whole order and answers one id, no figure. Without an answer in 0.7 seconds the cart keeps its own order.
4. **The dead zone.** No price may stand where a shopper pays more at the door than for a dearer product. It goes up to the free-delivery amount or down, whichever is allowed and cheaper at the door. The price audit
   has a line for it (`under_free_delivery`).
5. **Quantity prices that save under 3%** are refused on every save and every read, and taken off.
6. **One first alignment per store** (`price_alignment`): in the first good night after the pause ends, only on a fresh sync, only while the store is closed and never had an order. It switches smart pricing on for that store and moves every price
   straight to its place; the offers follow the same night. Afterwards 5% a night holds. A price never takes that one big step only because merely *similar* items cost more; there it climbs 5% a night. The owner can stop
   it per store ("Do not align") before the pause ends.
7. **One set of sentences**: `src/lib/store/price-copy.ts` holds every sentence about a price, a quantity, delivery and the total. `one-set-of-sentences.test.tsx` fails when two places show different figures for the same basket. One push on a screen: the
   quantity price, else one partner product.
8. **Three facts in the public row**: the smallest quantity with its price, the number of pieces in a set, the day Taager's list first showed the product. «وصل حديثًا» is in the menu and opens the list in that order. The stored public copy became
   smaller all the same, because empty values are left out (see "Measured").
9. **Pages**: sa 20708 and sa 21586 corrected from their own photos; sa 19893, sa 22969 and iq 14011 read again and found right (the figure is printed on the product or its box). The old name written with a vowel mark is gone from seven pages,
   and both name checks now ignore vowel marks.
10. **"Delivery inside prices" is removed** from the code, the database and the tests. "Taager discounts proven" and `TAAGER_DELIVERY` stay until the test orders.

## Measured

| | Before | After |
|---|---|---|
| Public copy of the catalogue on the real database (characters), Saudi Arabia | 581,621 | 375,072 |
| UAE | 53,604 | 34,318 |
| Oman | 51,892 | 32,989 |
| Egypt | 150,856 | 95,440 |
| Iraq | 132,862 | 81,260 |

The whole first night with the alignment ran on a private practice copy of the real catalogue, all five stores: each night green, price audit 0 faults, every proposed price accepted, and the next nights stood still except for a few slow
climbs. Found and corrected there: a wrong column name that would have stopped the Saudi prices in that night.

| Proof | Result |
|---|---|
| Unit tests | 2,962 and more, all pass (CI) |
| SQL tests, 158 files | all pass |
| Undo and in again, 58 files | pass |
| `basket-sim`, made-up and real catalogue | no losing basket in any store |
| `smart-pricing-sim`, made-up and real, slow nights and `--align` | no losing basket |
| `one-change-sim --table` | 31,726 checks |
| `stock-control-sim`, `order-never-lost-sim`, `order-journey-sim`, `one-order-sim`, `order-safety-sim` | all pass |
| `order-speed-sim --same`, `offers-same.sh` | the same answers |
| `first-night-sim` (now with the alignment in it), `pause-end-sim`, `launch-hour-sim`, `quiet-opening-sim`, `taager-deals-sim`, `held-files-sim` | all pass |
| `helper-exam`, `support-eval` | unsafe 0, untrue 0 |
| `in-app-walk` on the built shop, six apps, ordering on in a stand-in database | 1,504 checks, 0 problems (never run it beside other heavy work: it then says "the product she added is gone") |
| Lighthouse compare, main against the branch | 98 to 99 on five pages, before and after |
| `access-closed-test.sql` on the real database | pass |

## The owner's steps

1. Done 1 January 2027: the private file is in the database. A newer file goes in at `/admin` → Settings → "Prices and comparisons". If the pause ends after 30 January, a new file is needed first: the alignment reads only comparisons of the last 30 days.
2. Later: Taager sync, then "End the pause". The next night aligns each store by itself. Read the card the next morning.
3. Comparisons count for 30 days. New ones come in through the same card.

## For the next session

- After any change to prices run `bun scripts/smart-pricing-sim.ts` and the same with `--align`. With real figures: `scripts/smart-pricing-export.sql`, kept outside the repository.
- New sentences about money go only into `price-copy.ts`.
- `docs/handoff/undo/smart-finished-undo.sql` also switches smart pricing off in every store.

## The live check

"Staging storefront QA (live)" on 1 January 2027, 16:20 UTC, all five stores: 170 pages checked, 0 with problems (VERIFIED LIVE).

The database is free.
