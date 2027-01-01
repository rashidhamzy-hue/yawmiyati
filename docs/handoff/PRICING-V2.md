# Pricing and delivery, version 2 (owner's decision of 26 December 2026)

> **History since 1 January 2027.** Delivery inside prices was removed completely (`SESSION-M2.md`, point 10). What stays of this file: how Taager may charge delivery (`TAAGER_DELIVERY`) and the G1 questions.

Everything here is built behind **one switch per store, off in all five**. Until a store is switched on, no shopper sees
any difference.

> **Changed the same day by the one offer system (`OFFERS-SYSTEM.md`), which wins where they differ:** Egypt has one delivery fee, 105 EGP, so there is no
> "difference for this governorate"; no product carries delivery inside its own price; the ladder's packs, sets and daily price cuts are the only offers
> besides the store's one free-delivery amount; the Pixel sends the price the shopper pays. Both migrations are applied before the code is merged.

## Final report (26 December 2026)

**Built, and off in every store.**
1. «شامل التوصيل» prices on cards, product pages, search, offers and feeds, one number everywhere, rounded up by at most 3%.
2. «التوصيل مرة واحدة: −X» in the cart and the order. The total is always the product prices plus one delivery fee.
3. The 1, 2 and 3 piece ladder, saved by the nightly step. Some featured products get only 1 or 2 steps, where a further step would break a rule.
4. The ad rule in `scripts/ad-candidates.ts`: at most 1.10× the cheapest shop, and the least earning per order that the owner set. Since 28 December the whole rule is in `supabase/functions/_shared/pricing/ad-rule.ts`, and "nothing found" is no longer a pass (`ADS-SOCIAL-2026-12-28.md`).
5. Both versions of the order sent to Taager (table below). Version (b) without Taager's free-shipping setting cannot show delivery-included prices; the code refuses it.
6. The nightly step keeps approved prices and their delivery setting. Pair prices count the delivery fee once and follow when delivery goes inside a price.
7. The G1 run sheet for the UAE: two different products, and what to check at the door and in Taager.

**Where it stands.** The storefront part is on `main`. The server part is a separate pull request, open and unmerged until 29 December, and its migration is not
applied. Nothing has been looked at live, because that reads Supabase.

**Tests.** 1,986 unit tests and 75 database tests pass on the complete work, server part included, and the five functions pass the type check. GitHub's checks passed on pull requests 796 and 797.

**The switch after the test order.** In `supabase/functions/_shared/pricing/switch.ts`, for the UAE:
`TAAGER_DELIVERY.ae` = the answer of the test order (`"order_total"` for (a), `"taager_free_shipping"` for (b) with free shipping), then
`DELIVERED_PRICING.ae` = `true`, and merge. If the answer is `"taager_adds"`, leave it off. First do steps 1 to 6 of "Switching a store on".

**From 29 December, in this order:** merge the server pull request; apply `20261230090000_pricing_ladder.sql` with Staging SQL; mark the approved
prices with `brain_owner_prices`; run the live QA sample.

**For the owner to decide:** a yes for the second test order, which is what separates (a) from (b), because Taager's UAE fee equals ours; and, before ads,
whether the Pixel should send the shown price instead of the price without delivery.

## Status

| Part | State on 26 Dec 2026 |
|---|---|
| 1. Delivery-included prices «شامل التوصيل» | built in the storefront, off |
| 2. Delivery once per order «التوصيل مرة واحدة: −X» | built in the cart and order page, off |
| 3. Quantity ladder 1 / 2 / 3 | built; the nightly step and its migration are in the server pull request |
| 4. Market rounding, always up | built, off |
| 5. Ad-product rule | built: `scripts/ad-candidates.ts` with `scripts/ad-candidates.sql` (first run from 29 December) |
| 6. The order sent to Taager, versions (a) and (b) | both built; the order function uses them after the server pull request |
| 7. G1 run sheets | UAE and Saudi Arabia: section 4 |

**The server pull request must not be merged before 29 December**: merging it deploys to Supabase and starts a live test there.
**No store may be switched on before it is merged.** If one were, the order page would answer "the price changed" and stop
the order: nothing wrong would be charged, but nobody could order.

## How it works

`supabase/functions/_shared/pricing/` is read by the storefront and the order server alike.

- **Shown price** = product price + the store's delivery fee, rounded up. **Base price** = shown price − that fee.
- The page readers turn every price into its base price once. Cart, offers and sets are then worked out as before; only what
  is printed adds the fee. The Worker and the browser can both read a price without raising it twice.
- **Order total = base prices + one delivery fee.** This is today's model at the base price, to the last minor unit.
- Fee inside the price: 28 SAR, 19 AED, 3 OMR, 7,000 IQD, and in Egypt 105 EGP (the dearest governorate). In Egypt the cart takes
  the 5 or 10 EGP difference off once the governorate is chosen: «فرق التوصيل لهذه المحافظة».
- Price styles: Saudi Arabia, the UAE and Egypt end in 9 at every 10 (99, 109, 119 …); Oman ends in .500 or .900; Iraq in 500s and 1,000s.
- **Rounding never raises a price by more than 3%** (owner, 26 Dec 2026). When the next step is further away, the exact amount is shown.
- While a store is on: no crossed-out price anywhere, feeds carry one price with shipping 0, and the free-delivery basket
  rests (a basket that removes the fee would break "one fee in every order").
- A product approved as "delivery included" keeps its own price (rounded up); an order that holds one pays no fee, as today.

## The order sent to Taager

Made-up example: product P shown at 149 SAR and product Q shown at 99 SAR, one of each. Base prices 121 and 71, one fee of 28.
The cart shows 248 − 28 = **220 SAR**.

| | Line P | Line Q | Delivery line | Our order says | The shopper pays at the door |
|---|---|---|---|---|---|
| (a) Taager collects our order total | 121 | 71 | 28 | 220 | **220** |
| (b) Taager adds its own fee | 121 | 71 | 0 | 192 | 192 + **Taager's** fee: 220 only while its fee is also 28 |
| (b) with Taager's free-shipping setting | 149 | 71 | 0 | 220 | **220** |

One product alone (P): (a) 121 + 28; (b) 121 + 0, Taager adds its fee; free shipping 149 + 0. Several pieces of one product are one
line at that quantity's price. A set is split over its products in proportion to their prices, as today. In Egypt the delivery
line is the governorate's own fee.

**Flag on (b).** Without Taager's free-shipping setting, "delivery included" is impossible: it would only be something
our page says, while the call and the receipt name a product price plus a delivery fee, and any change of Taager's fee changes the
total. So the code refuses it: with `TAAGER_DELIVERY` = `"taager_adds"` a store's switch has no effect.

**Open question on free shipping.** Delivery then travels inside a product's price. Whether Taager counts that part as our
earnings, and in Saudi Arabia charges VAT on it, is not known. Ask before choosing it.

## Quantity ladder

`pricing/ladder.ts`. For 2 and 3 pieces it takes the price of the market's style nearest to 10% and 15% off, and keeps it only if:
one piece is cheaper than in the step before; the saving is 5% to 25%; it is not under Taager's lowest allowed price for that many;
it earns the store's floor and at least as much as selling one piece, with every piece at full cost. «بدلًا من Y»: Y is the same pieces
bought singly in one order, delivery counted once. A step that cannot keep every rule is left out with its reason, so
**some featured products will have only 1 and 2, or 1**. No ladder for a product that is not featured, that Taager charges
more per piece for several of, or on the singles-only list.

## What rounding up does to prices

Measured on the public prices in the test fixtures (product + delivery, before and after rounding):

| Store | Products read | Average rise | Largest rise |
|---|---|---|---|
| Saudi Arabia | 200 | US$0.53 (1.3%) | 2.1% |
| UAE | 94 | US$0.27 (1.0%) | 1.7% |
| Oman | 98 | none | none |
| Egypt | 100 | US$0.10 (0.7%) | 1.5% |
| Iraq | 100 | none | none |

Every one of these prices reached the store's style inside the 3%; none had to stay at an odd amount.
Rounding up can also lift a product over the 1.30× market limit or over Taager's highest allowed price: see the checklist.

## Prices the owner approved, and the nightly step

- `brain_owner_prices(store, rows)` sets a price and its mark (`pricing.owner_price`) together. It refuses a price outside Taager's limits or under the
  profit floor. A price approved by hand in /admin gets the mark too. `{"sku": "...", "release": true}` takes it off.
- The nightly price step never moves a marked price, nor its delivery setting, while it earns the floor inside Taager's limits. If
  Taager's own figures change so that it no longer does, the normal rules apply again.
- **A price approved before this existed has no mark.** Session 22 marks them with this function once the migration is applied.
- Pairs: a product whose own price holds delivery pays that one fee out of a pair's profit too, in the nightly step, the
  database's check and the price audit, whether or not the store is switched on. An ordinary product's fee is the order's one delivery line, so nothing is taken off.
- When delivery goes inside a product's own price, or comes out again, its pair prices move by the same one fee (a database trigger, whoever
  makes the change), so we never end up paying the delivery on an old pair price.
- In a store that is on, the nightly step never changes a product's own delivery setting.
- An approved pair stays. A marked price without a pair gets the ladder like any other featured product.
- When a store is on, the nightly step stores prices whose shown price is in the market's style, never above Taager's maximum.
- The ten Iraqi prices need no file of their own: approve them **without** delivery (58,000, not 65,000) with this function; the switch shows the 7,000 inside.
  `session-22/iq-delivery-included.sql` is then not needed.

## Switching a store on

1. The two-product test order (G1 run sheets, section 4) has answered (a) or (b) **for that store**.
2. The server pull request is merged and deployed (from 29 December), **and** migration `20261230090000_pricing_ladder.sql` is applied with Staging SQL.
3. The approved prices of the store are marked (section above).
4. The delivery fee Taager charges is still the one in `FEE_IN_PRICE` (`delivered.ts`), `FLAT_DELIVERY` (`price-order.ts`) and
   `flatDeliveryFee` (`delivery-fees.ts`).
5. No product of the store rises over Taager's highest allowed price or the market limit when rounded.
6. In Iraq: `session-22/iq-delivery-included.sql` is **not** applied as well, or delivery would be priced in twice for its ten products.
7. **The switch**: in `supabase/functions/_shared/pricing/switch.ts` set `TAAGER_DELIVERY.<store>` to the answer and
   `DELIVERED_PRICING.<store>` to `true`; merge. The storefront and the functions both deploy from that merge.
8. Read one product page, the cart with two products and the feed; run the live QA. The quantity ladder appears after the next nightly
   run. To go back, set it to `false` and merge.

Analytics events still carry base prices. Before ads start, decide whether the Pixel should send the shown price (it is what the feed carries).

## Log

- **26 Dec, 1.** Read the four documents and every place that prints or works out a price. Clean start: 1,826 tests passed.
- **26 Dec, 2.** Built the shared price module, the switch, the rounding and the cart sums.
- **26 Dec, 3.** Connected the readers, cards, product page, search, offers, sets, cart, feeds, structured data, assistant and words.
- **26 Dec, 4.** Built the ladder, the ad rule with its tool, and both versions of Taager's order lines.
- **26 Dec, 5.** 92 new tests: every basket named in the request in all five stores, Egypt at all three fees.
- **26 Dec, 6.** Looked at product, section, cart, offers and delivery pages on fixtures with the switch on in a local copy.
  «وفّرت» stood among the cart's sums and read as a second deduction; it now stands under the total.
- **26 Dec, 7.** Updated the G1 run sheet. Found that a door total of AED 167 fits both (a) and (b), because Taager's UAE fee equals
  ours; the sheet now says how to tell them apart.
- **26 Dec, 8.** The storefront part is merged (pull request 796, `9b152e7`) after `verify`, `database` and `responsive` passed; the
  storefront built from it, every switch off. 1,921 tests. Not looked at live: that reads Supabase (from 29 December).
- **26 Dec, 9.** Owner's note from the products session: Duet's list (`market-check-ads-2026-12-26.md`) got a "Total to check" (pull request 797). Its
  first figures used the old, coarse steps and were replaced in step 12.
- **26 Dec, 10.** The server half, in its own pull request, open until 29 December: the order function, the two order versions, the
  nightly ladder and price style, the assistant's prices, approved prices, the fee in a pair's profit. The local database showed that its own rules
  would have refused most ladder steps (five sections and a price limit only); the migration opens them where the ladder is on.
- **26 Dec, 11.** Second note from the products session: the approved-price rule moved into `reprice()` itself, so the price audit agrees with
  the night; a pair price follows when delivery goes inside a product's price; a store that is on never flips a product's own setting. Tests: 1,974 unit
  tests and 75 database tests passed locally. SOURCE-ONLY until merged, deployed and the migration applied (from 29 December).
- **26 Dec, 12.** Owner's correction: never more than 3% up, with finer steps. `delivered.ts` changed, the 30 ad totals worked out again: none
  changed in Iraq, Saudi Arabia rises 0.8 to 1.5% (2 SAR each), Egypt at most 0.8%.
- **For session 22 or the owner:** two migrations share the version `20261229080000` (`order_status_lookup` and
  `s22_owner_takes_13_off_sale`). Not made by this session and not touched.
