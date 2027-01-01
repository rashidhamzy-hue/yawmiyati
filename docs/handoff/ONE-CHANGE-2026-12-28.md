# One change at Taager, in every place (28 December 2026)

Owner's request of 28 December (evening), pull request 833. Nothing here is live before the steps of `ADS-SOCIAL-2026-12-28.md`, section 7.

## 1. The test

`bun scripts/one-change-sim.ts --table` (about one minute; also on every pull request, job `ads-month`). In made-up stores of all five countries it changes one thing at Taager, runs the real import, the real work after a sync, the real snapshot and the real Worker copies, and reads every place the way a shopper, the order site or the owner reads it.

What a cell means: **new state** = the place shows exactly the new state; **gone** = the product is not there any more; **nothing old** = the product was not part of that shelf, and no old figure is there; **refused** = the order is not taken; **cannot be** = a product we do not list has no place there.

The table is the same in the five stores (where two results are given, they differ by store).

(Table of 1 January 2027, session M3: 24 changes, 18 places, five stores.)

| Change at Taager | What happened | product page | category | search | home | offers page | sets | recommendations | cart | order form total | order site | assistant | product feeds | structured data | admin | Telegram | deal list | ad list | ad stops |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Cost up | price raised | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state / nothing old | new state | may run |
| Cost down | sa: price unchanged; ae: price lowered; om: price unchanged; eg: price unchanged; iq: price unchanged | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Few pieces left | on sale, no ad | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | nothing old | new state | stopped: few left |
| Many pieces again | on sale | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Minimum price up | price raised | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Maximum price down | price lowered | new state | new state | new state | new state | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Quantity price | a price for 2 or 3 pieces appears | new state | new state | new state | new state | new state | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Quantity price ends | the price for 2 or 3 pieces is gone | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Sale starts | today's lower price | new state | new state | new state | new state | new state | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Sale ends | back to the normal price | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Second-product price | a pair with it appears | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Second-product price ends | its pairs are gone | new state | new state | new state | new state | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Stock to zero | hidden | out of stock, others shown | gone | gone | gone | gone | gone | gone | gone | refused | refused | gone | out of stock | gone | new state | new state | gone | gone | stopped |
| Stock back | on sale again | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| A bundle's piece runs out | bundle hidden | out of stock, others shown | gone | gone | gone | gone | gone | gone | gone | refused | refused | gone | out of stock | gone | new state | new state | gone | gone | stopped |
| The piece is back | bundle on sale again | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Bundle contents | hidden, page to correct | out of stock, others shown | gone | gone | gone | gone | gone | gone | gone | refused | refused | gone | out of stock | gone | new state | new state | gone | gone | stopped |
| New product | news only, until we list it | not shown | not shown | not shown | not shown | not shown | not shown | not shown | cannot be | cannot be | cannot be | not shown | not shown | not shown | counted as new | new state | cannot be | cannot be | may run |
| Product removed | hidden | gone, others shown | gone | gone | gone | gone | gone | gone | gone | refused | refused | gone | gone | gone | new state | new state | gone | gone | stopped |
| Product back at Taager | on sale again, same address | new state | new state | new state | new state | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Our own orders take the last piece | closed for now, no sync needed | out of stock, others shown | gone | gone | gone | gone | gone | gone | gone | refused | refused | gone | out of stock | gone | new state | new state | gone | gone | stopped |
| Those orders are cancelled | on sale again | new state | new state | new state | new state | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Taager charges a quantity price wrongly | no quantity prices in this store, the owner is told | new state | new state | new state | new state | nothing old | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |
| Taager charges a second product wrongly | no pairs in this store, the owner is told | new state | new state | new state | new state | nothing old | nothing old | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | new state | may run |

**Steps that fail.** The work after a sync is stopped at six different steps, the new copy is not built, and the database stops answering. After each, every place shows one and the same price: the last correct one or the new one. If a price would no longer be allowed, the product is hidden. Then the work runs again and all is new.

**What it found, now corrected**

1. The Worker's copies had different ages, so for up to a minute the list could show another price than the product page. Every copy now carries the store's version (`public_store_version`), and a copy of another version is not used. The whole store moves on together, normally within about a minute; until then it shows the last correct version.
2. On a day with a lower price, the product page's structured data still said the normal price. It now says the price the page shows.
3. The assistant kept its answers by age only; its cache now follows the version too.

**What the test cannot show:** the real Taager, the real Cloudflare and the real WooCommerce sites. "Order site" is the order our code sends, received by a pretend site. A page that is already open in a browser keeps its figures until it is loaded again; the order check then refuses an old price.

## 2. Stock of a bundle

A Taager bundle has no count of its own (`stockBucket` "not_available", `remainingQuantity` 0). So for a bundle: Taager's `orderable` and `availability`, and every piece in `bundleItems` orderable with enough stock for its quantity. The pieces left = the smallest number the pieces allow. A piece that is not in our catalogue: Taager's flag is trusted, the bundle is marked "pieces unknown" and is never advertised. A changed piece recalculates every bundle that holds it, in the same step. Unknown is said as "Pieces unknown" or "Quantity unknown", never as "None" and never as a number. A normal product keeps the present rule. Taager Add All never read stock, so it left no bundle out.

## 3. In sync with Taager

After each sync, and at most once an hour while nothing waits, `taager_in_sync` compares each store with Taager. `/admin` (Settings → "Taager sync" → More) and the Telegram message after a sync say "All in sync with Taager", or per store what is not and why: never read; sync older than 48 hours; a list or category not sure; the work after the sync still open; a product shown that Taager no longer has or cannot send; a price under Taager's minimum or over its maximum; a price older than the change; a sale that ended; a product not yet shown again; bundle contents that changed.

## 4. Every offer and set that is not Taager's

Owner's rule of 28 December: only what Taager lists may exist: sales, quantity prices, second-product prices and Taager's own bundles. **Nothing is deleted yet; the owner decides.** Amounts and rules are those of the code today.

| # | Offer | Is it Taager's? | What price it relies on | Where |
|---|---|---|---|---|
| 1 | Free delivery from 239 SAR, 159 AED, 24.900 OMR, 999 EGP, 59,000 IQD | No, ours | Our profit: every product keeps at least 12.5% of its price, and that must pay the delivery | `pricing/offer-rules.ts` |
| 2 | "2 pieces" and "3 pieces" on featured products people buy several of, **where Taager has no quantity price** | No, ours | Our single price less about 10% and 15%; never under 2 or 3 times Taager's single minimum; profit at the full cost of every piece | `pricing/ladder.ts`, `brain/offers.ts` |
| 3 | The same ladder **where Taager has a quantity price** | Partly | Our own price. Taager's minimum for that quantity is the lowest limit; Taager's lower cost is not counted while "Taager discounts proven" is off | the same |
| 4 | Our themed sets of 2 to 4 products (hair care, coffee, kitchen and others), at most 8 a store at a time | No, ours | The sum of the pieces' prices less 5% to 16%; never under the sum of Taager's single minimums; profit at the full cost of every piece. Taager's second-product price only when "proven" is on | `brain/bundles.ts` |
| 5 | Daily lower price **without** a Taager sale (10% to 20% off, one day, up to 12 a day) | No, ours | Our own profit, down to the profit floor; never under Taager's minimum | `brain/daily-offers.ts` |
| 6 | Daily lower price **because of** a Taager sale | Partly | The sale only chooses the product. The price is ours, paid from our profit, until "proven" is on | the same |
| 7 | Crossed-out price beside 5 and 6 | Ours | Only a price really charged for 30 days | the same |
| 8 | Taager's own packs folded into the single product's card as "2 pieces" or "3 pieces" | **Taager's** | The pack's own SKU, cost and minimum | `store_listing_families` |
| 9 | Post or video that names an offer | Repeats 3 to 6 | The live offer; stops when the offer ends | `_shared/ads/` |

Not offers, but prices of our own choice: the lower profit level (US$3 in Saudi Arabia, US$2 elsewhere) for at most 20% of the shown products, and "delivery inside the price" (off in every store).

Switched off or unused: the plain pair of two products (`bundleProposals`, never called), the older kinds "sale" and "delivery included" (the database accepts them only as rejected), and the sample offers of the preview build.

**Two facts for the decision**

- **Today no Taager offer reaches the shopper exactly as Taager lists it**, except Taager's own bundles. Taager's sale and quantity prices serve as limits and hints; its second-product price is not shown at all. This follows the earlier decision that Taager's discounts count only after a real order proves that Taager applies them to orders from our sites.
- If only Taager's offers may stay, lines 1, 2, 4 and 5 go, and 3 and 6 become Taager's own prices. Before the test order, those would have to earn the profit floor at the full cost, so many could not be shown.
