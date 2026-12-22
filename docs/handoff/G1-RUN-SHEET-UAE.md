# G1 run sheet: the first real order, UAE (written 15 Dec, brought up to date 22 Dec 2026)

The first real cash-on-delivery order goes through the UAE store, placed by the owner's friend in the UAE ("the
tester"). It proves, for the UAE, what no fixture can: that an order from yawmiyati.shop/ae reaches WooCommerce on
`ops-ae.yawmiyati.shop`, that Taager's plugin takes it, that Taager calls, ships and collects, and what Taager charges
for 2 pieces and for a second product. **Nothing in this sheet is switched on until the owner says yes.**

## 0. Everything the owner must click, in order

**The day before (planned 26 Dec)**
1. Supabase dashboard → Organization → Billing → **Upgrade to Pro**. Tell Claude when it is done.
2. In Chrome, signed in to Taager's **UAE** account: run the bookmarklet **sync** and wait until it says it has finished.
3. Same account: run the bookmarklet **Taager add all**, so every UAE product is on the order site.
4. Ask the tester for a time when he can order within 30 minutes and answer Taager's call.

**On the day**

5. Tell Claude: **"Yes, switch UAE ordering on for the test."** Nothing is switched on without this sentence.
6. When Claude says ordering is on, send the tester section 3 and the word "now".
7. When Claude says the order arrived, ordering is switched off again: nothing to click.
8. Taager dashboard (UAE) → **Orders**: check that the order is there with the same products and pieces; send Claude a
   screenshot.

**After**

9. After the confirmation call, open that order in Taager: screenshot the price Taager charges for each product and the
   delivery fee.
10. After delivery, Taager dashboard → **Wallet**: screenshot the profit for this order.
11. Decide "Taager discounts proven" for the UAE, yes or no.

## 1. What is switched on, and for how long

| Switch | Now | During the test | How |
|---|---|---|---|
| UAE ordering (`stores.checkout_enabled`, code `ae`) | off | **on** | one migration (below), applied with Staging SQL |
| Ordering in sa, om, eg, iq | off | off | untouched |
| Indexing (`INDEXING_LIVE`) | off | off | untouched: the store stays out of search engines |
| WhatsApp confirmations | off | off | untouched: orders go straight to the order site |
| Paid AI | paused | paused | untouched |
| Taager discounts proven (UAE) | off | off | switched on only after the owner reads stage 5 |

**Window:** ordering is switched on only when the tester is ready with the page open, and **off again as soon as
his order is on the order site** (stage 2), normally within 30 minutes. Hard limit: **2 hours**. If he has not ordered
by then, switch off and pick another time. While the switch is on, anyone who opens /ae can order (the store is not
indexed, so few people will); every order in that window is real.

The switch-on migration (created only after the owner's yes; the file name carries the time it is made). The switch-off
file goes in the same pull request, merged but not applied, so that switching off never waits for checks:
```sql
-- G1, UAE: ordering on for the test order (owner's yes on <date>). Switched off again by the next migration.
update public.stores set checkout_enabled = true where code = 'ae';
select public.order_checkout_state('ae');
```
The switch-off migration (kept ready, applied the moment stage 2 passes or the window ends):
```sql
-- G1, UAE: ordering off again after the test order.
update public.stores set checkout_enabled = false where code = 'ae';
select public.order_checkout_state('ae');
```

## 2. The basket (chosen 15 Dec; checked on 22 Dec; checked again on the day)

| Line | Product (on /ae) | Pieces | Why |
|---|---|---|---|
| 1 | EELHOE mint breath freshener 30 ml (`/ae/p/eelhoe-mint-breath-freshener-30ml-14154`) | **2** | Taager has a 2-piece price for it: proves whether Taager charges its tier price on our order |
| 2 | Waterproof aluminium repair tape 10 m (`/ae/p/waterproof-butyl-aluminum-foil-repair-tape-10m-9245`) | **1** | a second product in the same order: proves how Taager prices it and whether both ship as one parcel |

On 22 Dec the store's pages show the 2 sprays at **AED 89** (AED 49 for one) and the tape at **AED 59**. With the AED 19
delivery fee the order is about **AED 167 (about US$45)**, paid by the tester in cash at the door. The nightly re-price can
move this by a few dirhams: the order page shows the exact total before he sends it, and that total is the one to compare.
Both are on sale and orderable in Taager's data of 22 Dec, with Taager stock in the ranges 60 to 70 (spray) and 80 to 90
(tape); the UAE order site is linked read/write. If either is out of stock or hidden on the day, Claude names a replacement with the same purpose.

## 3. What the tester does

1. On his phone, open **yawmiyati.shop/ae** when the owner says ordering is on. He must **not** be signed in to
   /admin (an owner's order is always a test that never reaches Taager).
2. Open the first product, choose **2**, add to cart. Open the second product, add **1**.
3. Open the cart → order. Fill in his real name, his **UAE mobile number**, his emirate, city and full address.
4. Check the total on the page, note it, and send the order. Take a screenshot of the thank-you page (it shows the
   order number).
5. **Answer Taager's confirmation call** (from a UAE number, usually within a day). Confirm the order. Write down:
   the total the caller says, whether the caller offers a second item or a discount (Taager's upsell), and the
   delivery day given.
6. When the parcel comes: pay the courier in cash, keep the receipt, and photograph the parcel, the label and the
   receipt. Note whether both products came in one parcel.
7. Send the owner: the thank-you screenshot, the notes from the call, the photos and the amount paid.

## 4. What is checked at each stage

| Stage | Who | Check | Pass |
|---|---|---|---|
| 0. The day before | Claude | UAE Taager read under 48 h old; the project is on Supabase Pro; both SKUs in stock, shown and on the order site; `woo_connections` for `ae` linked read/write; the nightly order-site check green; price audit 0 | all true, or a replacement basket named |
| 1. Switch on | Claude (owner's yes) | switch-on migration applied; `order_checkout_state('ae')` answers `checkout: true`; the /ae cart shows the order button | button visible |
| 2. Order sent | Claude | `store_orders` (ae) has his order: `status = 'sent'`, `gate_action = 'allow'`, a `connector_order_id`, total = the total he saw; the WooCommerce order on ops-ae is **processing**, cash on delivery, both SKUs, right pieces | all true → **switch off at once** |
| 2b. Switch off | Claude | switch-off migration applied; `order_checkout_state('ae')` answers `checkout: false`; the cart shows the "ordering opens soon" line again | off |
| 3. Taager takes it | owner | the order appears in the owner's Taager merchant dashboard (UAE) with the same SKUs and pieces; the WooCommerce order's status changes (Claude records the status names the plugin writes: the order-lifecycle reader needs them) | order in Taager within 24 h |
| 4. Confirmation call | tester → owner | the total said on the call equals the total on our page; any upsell offer noted | same total |
| 5. Taager's prices | owner, then Claude | in Taager's dashboard: the price Taager charges us for the **2 pieces** (tier or 2 × single?) and for the **second product** (regular or second-product price), and the delivery fee Taager counts. Claude compares with what /admin expected | recorded; the owner decides "Taager discounts proven" for the UAE |
| 6. Delivery | tester | parcel arrives, one or two parcels, amount paid at the door = our total | same amount |
| 7. Settlement | owner, then Claude | Taager's wallet shows the profit for this order; Claude compares it with the profit our pricing planned for it | within a few dirhams, or the difference explained |

If stage 2 fails (no `sent` row, a `failed` row, or no WooCommerce order): switch off at once, keep the tester's
screenshot, and Claude reads `store_orders.failure` and the order function's log. If the order is `on-hold`
(the quality filter held it): switch off, and the owner decides whether to release it in WooCommerce; whether Taager's
plugin takes on-hold orders is itself one of the G1 answers.

## 5. Switching back, and after

1. Switch off (stage 2b) as soon as stage 2 passes, or when the 2-hour window ends, whichever comes first.
2. Check: `select code, checkout_enabled from stores` shows every store `false`.
3. Claude writes the results into this file (a "Results" section: each stage, pass or fail, the numbers, the status
   names), updates `TAAGER-DISCOUNTS.md` with what Taager charged, and `CONNECTOR-SITES.md` with what the plugin did.
4. Then the owner decides, separately: "Taager discounts proven" for the UAE, and when ordering opens for good.

Not part of this test: any other store, indexing, WhatsApp, order tracking for shoppers.
