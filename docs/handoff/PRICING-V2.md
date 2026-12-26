# Pricing and delivery, version 2 (owner's decision of 26 December 2026)

Everything here is built behind **one switch per store, off in all five**. Until a store is switched on, no shopper sees
any difference.

## Status

| Part | State on 26 Dec 2026 |
|---|---|
| 1. Delivery-included prices «شامل التوصيل» | built in the storefront, off |
| 2. Delivery once per order «التوصيل مرة واحدة: −X» | built in the cart and order page, off |
| 3. Quantity ladder 1 / 2 / 3 | rules built and tested; the nightly step that saves them is in the server pull request |
| 4. Market rounding, always up | built, off |
| 5. Ad-product rule | built: `scripts/ad-candidates.ts` with `scripts/ad-candidates.sql` (first run from 29 December) |
| 6. The order sent to Taager, versions (a) and (b) | both built; the order function uses them after the server pull request |
| 7. G1 run sheet | updated: section 4b |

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
- Price styles: Saudi 29/49/79/99 in every hundred; UAE 49/69/99; Egypt ends in 9; Oman ends in .900; Iraq whole thousands.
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

| Store | Products read | Average rise | Largest rise | Rise over 10% |
|---|---|---|---|---|
| Saudi Arabia | 200 | US$2.63 (6.6%) | 21% | 61 products |
| UAE | 94 | US$3.20 (12.2%) | 38% | 47 products |
| Oman | 98 | US$0.70 (1.8%) | 5% | none |
| Egypt | 100 | US$0.10 (0.7%) | 2% | none |
| Iraq | 100 | US$0.16 (0.5%) | 2% | none |

The UAE style has no price between 99 and 149, so a product at 100 AED delivered becomes 149. **The owner should decide** whether
to add 79, 89, 119 and 129 there before the UAE is switched on (one line, `STYLE` in `delivered.ts`).
Rounding up can also lift a product over the 1.30× market limit or over Taager's highest allowed price: see the checklist.

## Switching a store on

1. The two-product test order (G1 run sheet, section 4b) has answered (a) or (b) **for that store**.
2. The server pull request is merged and deployed.
3. The delivery fee Taager charges is still the one in `FEE_IN_PRICE` (`delivered.ts`), `FLAT_DELIVERY` (`price-order.ts`) and
   `flatDeliveryFee` (`delivery-fees.ts`).
4. No product of the store rises over Taager's highest allowed price or the market limit when rounded.
5. In Iraq: `session-22/iq-delivery-included.sql` is **not** applied as well, or delivery would be priced in twice for its ten products.
6. **The switch**: in `supabase/functions/_shared/pricing/switch.ts` set `TAAGER_DELIVERY.<store>` to the answer and
   `DELIVERED_PRICING.<store>` to `true`; merge. The storefront and the order function both deploy from that merge.
7. Read one product page, the cart with two products and the feed; run the live QA. To go back, set it to `false` and merge.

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
- **26 Dec, 9.** Owner's note from the products session. None of the 30 ad prices was changed, but the rounding changes 26 of the 30
  totals once a store is on (Iraq and Egypt at most 1%; Saudi Arabia 1 to 14%, for example 157 becomes 179). `market-check-ads-2026-12-26.md` now
  gives Duet that total to check.
- **For session 22 or the owner:** two migrations share the version `20261229080000` (`order_status_lookup` and
  `s22_owner_takes_13_off_sale`). Not made by this session and not touched.
